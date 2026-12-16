import { describe, expect, it } from "vitest";
import {
  BackupError,
  PBKDF2_ITERATIONS,
  decryptBackup,
  encryptBackup,
  isEncrypted,
  makeBackup,
  parseBackup,
} from "../src/lib/backup";
import { DEFAULT_SETTINGS, defaultData } from "../src/lib/defaults";
import type { LedgerData } from "../src/lib/types";
import { txn } from "./helpers";

const data = (): LedgerData => ({
  settings: { ...DEFAULT_SETTINGS, language: "si", welcomed: true },
  ...defaultData(),
  txns: [txn({ note: "සිංහල සටහන 🍛" }), txn({ type: "income", amount: 5 })],
  recurring: [
    {
      id: "r1",
      type: "expense",
      amount: 100,
      currency: "LKR",
      rateToHome: 1,
      categoryId: "cat-bills",
      accountId: "acc-bank",
      frequency: "monthly",
      startDate: "2026-01-01",
      nextDate: "2026-02-01",
      active: true,
      createdAt: 1,
    },
  ],
});

describe("plain backups", () => {
  it("round-trip everything", () => {
    const d = data();
    const text = makeBackup(d, new Date("2026-12-17T00:00:00Z"));
    expect(JSON.parse(text)).toMatchObject({
      app: "ledgerly",
      schema: 1,
      exportedAt: "2026-12-17T00:00:00.000Z",
    });
    expect(parseBackup(text)).toEqual(d);
  });

  it("explains what is wrong with a bad file", () => {
    const bad = (mutate: (b: Record<string, unknown>) => void) => {
      const b = JSON.parse(makeBackup(data())) as Record<string, unknown>;
      mutate(b);
      return () => parseBackup(JSON.stringify(b));
    };
    expect(() => parseBackup("not json")).toThrow(/not JSON/);
    expect(() => parseBackup("[]")).toThrow(BackupError);
    expect(bad((b) => (b.app = "other"))).toThrow(/not made by ledgerly/);
    expect(bad((b) => (b.schema = 99))).toThrow(/newer version/);
    expect(bad((b) => delete b.txns)).toThrow(/txns are missing/);
    expect(bad((b) => ((b.txns as Record<string, unknown>[])[0]!.amount = 1.5))).toThrow(
      /transaction 1 has a bad amount/,
    );
    expect(bad((b) => ((b.txns as Record<string, unknown>[])[1]!.date = "2026-02-30"))).toThrow(
      /transaction 2 has a bad date/,
    );
    expect(bad((b) => ((b.txns as Record<string, unknown>[])[0]!.currency = "XYZW"))).toThrow(
      /unknown currency/,
    );
    expect(bad((b) => ((b.txns as unknown[])[0] = 5))).toThrow(/not an object/);
    expect(bad((b) => ((b.categories as Record<string, unknown>[])[0]!.kind = "x"))).toThrow(
      /category 1/,
    );
    expect(bad((b) => ((b.accounts as Record<string, unknown>[])[0]!.currency = "??"))).toThrow(
      /account 1/,
    );
    expect(
      bad((b) => ((b.recurring as Record<string, unknown>[])[0]!.frequency = "daily")),
    ).toThrow(/repeating transaction 1/);
    expect(bad((b) => ((b.settings as Record<string, unknown>).homeCurrency = "nope"))).toThrow(
      /home currency/,
    );
    expect(bad((b) => ((b.txns as Record<string, unknown>[])[1]!.id = "cat-food"))).toThrow(
      /used twice/,
    );
  });

  it("fills in missing optional settings", () => {
    const b = JSON.parse(makeBackup(data())) as Record<string, unknown>;
    b.settings = { homeCurrency: "USD" };
    expect(parseBackup(JSON.stringify(b)).settings).toEqual({
      homeCurrency: "USD",
      language: "en",
      theme: "system",
      welcomed: false,
    });
  });
});

describe("encrypted backups", () => {
  it("use at least 600,000 PBKDF2 iterations by default", () => {
    expect(PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(600_000);
  });

  it("round-trip with the right passphrase", async () => {
    const plain = makeBackup(data());
    const enc = await encryptBackup(plain, "correct horse ස්තූතියි");
    expect(isEncrypted(enc)).toBe(true);
    expect(isEncrypted(plain)).toBe(false);
    expect(isEncrypted("nope")).toBe(false);
    expect(enc).not.toContain("සිංහල");
    const f = JSON.parse(enc) as {
      kdf: { iterations: number; salt: string };
      cipher: { iv: string };
    };
    expect(f.kdf.iterations).toBe(PBKDF2_ITERATIONS);
    expect(await decryptBackup(enc, "correct horse ස්තූතියි")).toBe(plain);
  });

  it("use a fresh salt and IV every time", async () => {
    const a = JSON.parse(await encryptBackup("x", "pw", 100_000)) as {
      kdf: { salt: string };
      cipher: { iv: string };
    };
    const b = JSON.parse(await encryptBackup("x", "pw", 100_000)) as {
      kdf: { salt: string };
      cipher: { iv: string };
    };
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
  });

  it("refuse a wrong passphrase or a changed file", async () => {
    const enc = await encryptBackup("secret", "right", 100_000);
    await expect(decryptBackup(enc, "wrong")).rejects.toThrow(/Wrong passphrase/);
    const f = JSON.parse(enc) as { data: string };
    const flipped = f.data[0] === "A" ? "B" : "A";
    await expect(
      decryptBackup(JSON.stringify({ ...f, data: flipped + f.data.slice(1) }), "right"),
    ).rejects.toThrow(BackupError);
  });

  it("refuse files that are not encrypted backups", async () => {
    await expect(encryptBackup("x", "")).rejects.toThrow(/passphrase/);
    await expect(decryptBackup("not json", "x")).rejects.toThrow(/not a ledgerly backup/);
    await expect(decryptBackup('{"app":"ledgerly"}', "x")).rejects.toThrow(/not an encrypted/);
    const enc = JSON.parse(await encryptBackup("x", "pw", 100_000)) as Record<
      string,
      Record<string, unknown>
    >;
    await expect(
      decryptBackup(JSON.stringify({ ...enc, kdf: { ...enc.kdf, iterations: 10 } }), "pw"),
    ).rejects.toThrow(/not supported/);
    await expect(decryptBackup(JSON.stringify({ ...enc, data: "%%%" }), "pw")).rejects.toThrow(
      /not readable/,
    );
  });
});
