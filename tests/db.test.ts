import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { DB_VERSION, Ledger, MIGRATIONS } from "../src/lib/db";
import { DEFAULT_SETTINGS, defaultData } from "../src/lib/defaults";
import { txn } from "./helpers";

let n = 0;
const fresh = () => Ledger.open(`test-${++n}`);

describe("Ledger", () => {
  it("has a migration for every version", () => {
    for (let v = 1; v <= DB_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf("function");
  });

  it("starts with default settings, categories and accounts", async () => {
    const db = await fresh();
    const data = await db.load();
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
    expect(data.categories.map((c) => c.key)).toEqual(defaultData().categories.map((c) => c.key));
    expect(data.accounts.map((a) => a.key)).toEqual(["cash", "bank", "card"]);
    expect(data.txns).toEqual([]);
    db.close();
  });

  it("saves and loads everything, surviving a reopen", async () => {
    const name = `test-${++n}`;
    let db = await Ledger.open(name);
    await db.load();
    const t1 = txn({ amount: 123 });
    const rule = {
      id: "r1",
      type: "expense" as const,
      amount: 5,
      currency: "LKR",
      rateToHome: 1,
      categoryId: "cat-bills",
      accountId: "acc-bank",
      frequency: "monthly" as const,
      startDate: "2026-01-01",
      nextDate: "2026-02-01",
      active: true,
      createdAt: 0,
    };
    await db.putTxns([t1, txn()], [rule]);
    await db.saveSettings({ ...DEFAULT_SETTINGS, homeCurrency: "USD" });
    await db.putCategory({
      id: "cat-pets",
      name: "Pets",
      emoji: "🐶",
      color: "#000",
      kind: "expense",
      order: 50,
    });
    await db.putAccount({ id: "acc-usd", name: "Wise", currency: "USD", order: 9 });
    db.close();

    db = await Ledger.open(name);
    const data = await db.load();
    expect(data.txns).toHaveLength(2);
    expect(data.txns.find((t) => t.id === t1.id)?.amount).toBe(123);
    expect(data.recurring).toEqual([rule]);
    expect(data.settings.homeCurrency).toBe("USD");
    expect(data.categories.find((c) => c.id === "cat-pets")?.name).toBe("Pets");
    expect(data.accounts.at(-1)?.name).toBe("Wise");

    await db.deleteTxn(t1.id);
    await db.deleteCategory("cat-pets");
    await db.deleteAccount("acc-usd");
    await db.deleteRecurring("r1");
    await db.putRecurring({ ...rule, id: "r2" });
    const after = await db.load();
    expect(after.txns).toHaveLength(1);
    expect(after.categories.find((c) => c.id === "cat-pets")).toBeUndefined();
    expect(after.accounts.find((a) => a.id === "acc-usd")).toBeUndefined();
    expect(after.recurring.map((r) => r.id)).toEqual(["r2"]);
    db.close();
  });

  it("replaces all data at once and clears back to defaults", async () => {
    const db = await fresh();
    await db.load();
    await db.putTxns([txn(), txn()]);
    const restored = {
      settings: { ...DEFAULT_SETTINGS, language: "si" as const },
      ...defaultData("USD"),
      txns: [txn({ note: "restored" })],
    };
    await db.replaceAll(restored);
    const data = await db.load();
    expect(data.txns.map((t) => t.note)).toEqual(["restored"]);
    expect(data.settings.language).toBe("si");
    expect(data.accounts[0]?.currency).toBe("USD");

    await db.clearAll();
    const cleared = await db.load();
    expect(cleared.txns).toEqual([]);
    expect(cleared.settings).toEqual(DEFAULT_SETTINGS);
    db.close();
  });
});
