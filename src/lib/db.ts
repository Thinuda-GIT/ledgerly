import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { DEFAULT_SETTINGS, defaultData } from "./defaults";
import type { Account, Category, LedgerData, Recurring, Settings, Txn } from "./types";

export const DB_NAME = "ledgerly";
/** Bump this and add a step to MIGRATIONS whenever the stores or data shape change. */
export const DB_VERSION = 1;

interface LedgerDB extends DBSchema {
  txns: {
    key: string;
    value: Txn;
    indexes: { date: string; categoryId: string; accountId: string };
  };
  categories: { key: string; value: Category };
  accounts: { key: string; value: Account };
  recurring: { key: string; value: Recurring };
  settings: { key: string; value: Settings };
}

type Store = "txns" | "categories" | "accounts" | "recurring" | "settings";
const STORES: Store[] = ["txns", "categories", "accounts", "recurring", "settings"];
type UpgradeTx = IDBPTransaction<LedgerDB, Store[], "versionchange">;

/**
 * Schema migrations, one per version. MIGRATIONS[n] upgrades a database from version
 * n - 1 to n. They run in order, so a database several versions old catches up step by step.
 */
export const MIGRATIONS: Record<number, (db: IDBPDatabase<LedgerDB>, tx: UpgradeTx) => void> = {
  1: (db) => {
    const txns = db.createObjectStore("txns", { keyPath: "id" });
    txns.createIndex("date", "date");
    txns.createIndex("categoryId", "categoryId");
    txns.createIndex("accountId", "accountId");
    db.createObjectStore("categories", { keyPath: "id" });
    db.createObjectStore("accounts", { keyPath: "id" });
    db.createObjectStore("recurring", { keyPath: "id" });
    db.createObjectStore("settings");
  },
};

/** The ledger database: everything is stored here, on this device only. */
export class Ledger {
  private constructor(private db: IDBPDatabase<LedgerDB>) {}

  /** Open (and create or upgrade) the database. */
  static async open(name = DB_NAME): Promise<Ledger> {
    const db = await openDB<LedgerDB>(name, DB_VERSION, {
      upgrade(db, oldVersion, newVersion, tx) {
        for (let v = oldVersion + 1; v <= (newVersion ?? DB_VERSION); v++) MIGRATIONS[v]?.(db, tx);
      },
    });
    return new Ledger(db);
  }

  close(): void {
    this.db.close();
  }

  /** Load everything. A new database gets the default categories and accounts first. */
  async load(): Promise<LedgerData> {
    let settings = await this.db.get("settings", "settings");
    if (!settings) {
      settings = { ...DEFAULT_SETTINGS };
      await this.replaceAll({ settings, ...defaultData(settings.homeCurrency) });
    }
    const [accounts, categories, txns, recurring] = await Promise.all([
      this.db.getAll("accounts"),
      this.db.getAll("categories"),
      this.db.getAll("txns"),
      this.db.getAll("recurring"),
    ]);
    accounts.sort((a, b) => a.order - b.order);
    categories.sort((a, b) => a.order - b.order);
    return {
      settings: { ...DEFAULT_SETTINGS, ...settings },
      accounts,
      categories,
      txns,
      recurring,
    };
  }

  async saveSettings(s: Settings): Promise<void> {
    await this.db.put("settings", s, "settings");
  }

  /** Save transactions and, in the same transaction, updated recurring rules. */
  async putTxns(txns: readonly Txn[], rules: readonly Recurring[] = []): Promise<void> {
    const tx = this.db.transaction(["txns", "recurring"], "readwrite");
    await Promise.all([
      ...txns.map((t) => tx.objectStore("txns").put(t)),
      ...rules.map((r) => tx.objectStore("recurring").put(r)),
      tx.done,
    ]);
  }

  async deleteTxn(id: string): Promise<void> {
    await this.db.delete("txns", id);
  }

  async putCategory(c: Category): Promise<void> {
    await this.db.put("categories", c);
  }

  async deleteCategory(id: string): Promise<void> {
    await this.db.delete("categories", id);
  }

  async putAccount(a: Account): Promise<void> {
    await this.db.put("accounts", a);
  }

  async deleteAccount(id: string): Promise<void> {
    await this.db.delete("accounts", id);
  }

  async putRecurring(r: Recurring): Promise<void> {
    await this.db.put("recurring", r);
  }

  async deleteRecurring(id: string): Promise<void> {
    await this.db.delete("recurring", id);
  }

  /** Replace all data at once, as when restoring a backup. All or nothing. */
  async replaceAll(data: LedgerData): Promise<void> {
    const tx = this.db.transaction(STORES, "readwrite");
    await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
    await Promise.all([
      tx.objectStore("settings").put(data.settings, "settings"),
      ...data.accounts.map((a) => tx.objectStore("accounts").put(a)),
      ...data.categories.map((c) => tx.objectStore("categories").put(c)),
      ...data.txns.map((t) => tx.objectStore("txns").put(t)),
      ...data.recurring.map((r) => tx.objectStore("recurring").put(r)),
      tx.done,
    ]);
  }

  /** Delete everything; the next load starts fresh with the defaults. */
  async clearAll(): Promise<void> {
    const tx = this.db.transaction(STORES, "readwrite");
    await Promise.all([...STORES.map((s) => tx.objectStore(s).clear()), tx.done]);
  }
}
