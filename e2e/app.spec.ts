import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Every request the page makes to a host other than the local server. */
function watchNetwork(page: Page): string[] {
  const outside: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      !["localhost", "127.0.0.1"].includes(url.hostname) &&
      !url.protocol.startsWith("blob") &&
      !url.protocol.startsWith("data")
    ) {
      outside.push(r.url());
    }
  });
  return outside;
}

async function addExpense(page: Page, amount: string, note: string) {
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Amount").fill(amount);
  await dialog.getByRole("radio", { name: /Transport/ }).check();
  await dialog.getByLabel("Note").fill(note);
  await dialog.getByLabel("Note").press("Enter");
  await expect(dialog).toBeHidden();
}

test("add, reload, export, clear, import: the data survives and never leaves the device", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "keyboard shortcut flow is for desktop");
  const outside = watchNetwork(page);
  await page.goto("./");
  await expect(page.getByText("Your data never leaves this device.")).toBeVisible();
  await page.getByRole("button", { name: "Got it" }).click();

  await addExpense(page, "1,250.50", "Bus to Kandy");
  await page.reload();
  await page.goto("./#/transactions");
  await expect(page.getByText("Bus to Kandy")).toBeVisible();
  await expect(page.getByRole("button", { name: /Bus to Kandy/ })).toContainText("−Rs 1,250.50");

  // Download a backup.
  await page.goto("./#/settings");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download backup", exact: true }).click(),
  ]);
  const backupPath = await download.path();
  const backup = await readFile(backupPath, "utf8");
  expect(JSON.parse(backup)).toMatchObject({
    app: "ledgerly",
    txns: [{ note: "Bus to Kandy", amount: 125050 }],
  });

  // Delete everything.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.goto("./#/transactions");
  await expect(page.getByText("No transactions match these filters.")).toBeVisible();

  // Restore the backup.
  await page.goto("./#/settings");
  page.once("dialog", (d) => d.accept());
  await page.locator('input[type="file"]').setInputFiles(backupPath);
  await expect(page.getByText("Backup restored.")).toBeVisible();
  await page.goto("./#/transactions");
  await expect(page.getByText("Bus to Kandy")).toBeVisible();

  expect(outside, "requests to other hosts").toEqual([]);
});

test("works offline after the first visit", async ({ page, context }) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload once so the service worker controls the page, then cut the network.
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /\d{4}/ })).toBeVisible();
  await context.setOffline(false);
});

test("sample data fills the overview, and Sinhala works", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await expect(page.getByText("Where the money went")).toBeVisible();
  await expect(page.getByRole("list", { name: /Spending by category/ })).toBeVisible();
  await page.goto("./#/settings");
  await page.getByLabel("Language").selectOption("si");
  await page.goto("./#/overview");
  await expect(page.getByText("මුදල් ගිය තැන්")).toBeVisible();
});

test("encrypted backup needs the passphrase", async ({ page }) => {
  await page.goto("./#/settings");
  await page.getByRole("button", { name: "Got it" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    (async () => {
      await page.getByRole("button", { name: /Download encrypted backup/ }).click();
      await page.getByLabel("Passphrase", { exact: true }).fill("short");
      await page.getByRole("button", { name: "OK" }).click();
      await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
      await page.getByLabel("Passphrase", { exact: true }).fill("a long passphrase");
      await page.getByRole("button", { name: "OK" }).click();
    })(),
  ]);
  const path = await download.path();
  const text = await readFile(path, "utf8");
  expect(JSON.parse(text)).toMatchObject({ format: "encrypted", kdf: { iterations: 600000 } });

  await page.locator('input[type="file"]').setInputFiles(path);
  await page.getByLabel("Passphrase", { exact: true }).fill("wrong passphrase");
  await page.getByRole("button", { name: "OK" }).click();
  await expect(page.getByText("Wrong passphrase, or the file was changed.")).toBeVisible();
});

test("imports a bank CSV with the column mapping screen", async ({ page }) => {
  await page.goto("./#/settings");
  const csv = [
    "Txn Date,Narration,Withdrawals,Deposits,Balance",
    '01/12/2026,ATM CASH,"5,000.00",,10000.00',
    '02/12/2026,"SALARY, DEC",,"150,000.00",160000.00',
    "03/12/2026,BAD ROW,abc,,1",
  ].join("\n");
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Import from CSV")).toBeVisible();
  await expect(dialog.getByText("2 ready to import")).toBeVisible();
  await expect(dialog.getByText("1 row cannot be read").first()).toBeVisible();
  await dialog.getByRole("button", { name: /^Import/ }).click();
  await expect(page.getByText("Imported 2 transactions.")).toBeVisible();
  await page.goto("./#/transactions");
  await expect(page.getByText("SALARY, DEC")).toBeVisible();
});

test("phone layout has the add button and bottom navigation", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await page.goto("./");
  await page.getByRole("button", { name: "Got it" }).click();
  await page.getByRole("button", { name: "Add transaction (N)" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount").fill("300");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Transactions", exact: true }).click();
  await expect(page.getByRole("button", { name: /300\.00/ })).toContainText("−Rs 300.00");
});
