import { translator, type MessageKey } from "../i18n";
import { makeBackup } from "./backup";
import { exportCSV } from "./csv";
import { today } from "./dates";
import { Ledger } from "./db";
import { DEFAULT_SETTINGS, PALETTE, defaultData } from "./defaults";
import { newId } from "./id";
import { advance, dueTransactions } from "./recurring";
import { sampleData } from "./sample";
import type {
  Account,
  Category,
  CategoryKind,
  Frequency,
  LedgerData,
  Recurring,
  Settings,
  Txn,
} from "./types";

export type TxnInput = Omit<Txn, "id" | "createdAt" | "updatedAt">;

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

/**
 * The app's state. Lists are replaced, never changed in place, so Svelte can track them
 * cheaply even with tens of thousands of transactions. Every change is saved to IndexedDB.
 */
class Store {
  ready = $state(false);
  /** False when the browser refuses storage (some private modes); the app still works in memory. */
  persistent = $state(true);
  settings = $state.raw<Settings>({ ...DEFAULT_SETTINGS });
  accounts = $state.raw<Account[]>([]);
  categories = $state.raw<Category[]>([]);
  txns = $state.raw<Txn[]>([]);
  recurring = $state.raw<Recurring[]>([]);
  toast = $state.raw<Toast | null>(null);

  t = $derived(translator(this.settings.language));
  locale = $derived(this.t("locale"));
  home = $derived(this.settings.homeCurrency);
  categoryById = $derived(new Map(this.categories.map((c) => [c.id, c])));
  accountById = $derived(new Map(this.accounts.map((a) => [a.id, a])));

  private db: Ledger | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  async init(): Promise<void> {
    let data: LedgerData;
    try {
      this.db = await Ledger.open();
      data = await this.db.load();
    } catch {
      this.db = null;
      this.persistent = false;
      data = { settings: { ...DEFAULT_SETTINGS }, ...defaultData() };
    }
    this.apply(data);
    await this.runRecurring();
    this.ready = true;
  }

  private apply(d: LedgerData): void {
    this.settings = d.settings;
    this.accounts = d.accounts;
    this.categories = d.categories;
    this.txns = d.txns;
    this.recurring = d.recurring;
  }

  /** Everything, as stored. */
  snapshot(): LedgerData {
    return {
      settings: this.settings,
      accounts: this.accounts,
      categories: this.categories,
      txns: this.txns,
      recurring: this.recurring,
    };
  }

  /** A category's or account's display name. */
  label = (x: Category | Account | undefined): string => {
    if (!x) return "?";
    if (x.name) return x.name;
    const prefix = "kind" in x ? "cat" : "acc";
    return this.t(`${prefix}.${x.key}` as MessageKey);
  };

  notify(text: string, action?: Toast["action"]): void {
    clearTimeout(this.toastTimer);
    this.toast = { id: Date.now(), text, action };
    this.toastTimer = setTimeout(() => (this.toast = null), action ? 7000 : 3500);
  }

  private async save(fn: (db: Ledger) => Promise<void>): Promise<void> {
    if (!this.db) return;
    try {
      await fn(this.db);
    } catch (e) {
      this.notify(this.t("msg.error", { msg: e instanceof Error ? e.message : String(e) }));
    }
  }

  /* ------------------------------------------------------------ transactions */

  /** Create recurring transactions that are due. Returns how many were added. */
  async runRecurring(on: string = today()): Promise<number> {
    const created: Txn[] = [];
    const changed: Recurring[] = [];
    const rules = this.recurring.map((r) => {
      const { txns, rule } = dueTransactions(r, on, newId);
      if (rule !== r) changed.push(rule);
      created.push(...txns);
      return rule;
    });
    if (!created.length && !changed.length) return 0;
    this.recurring = rules;
    this.txns = [...this.txns, ...created];
    await this.save((db) => db.putTxns(created, changed));
    if (created.length) this.notify(this.t("msg.recurringAdded", { n: created.length }));
    return created.length;
  }

  /** Add or update a transaction. With `repeat`, a new rule repeats it from its date. */
  async saveTxn(input: TxnInput, id?: string, repeat?: Frequency): Promise<void> {
    const now = Date.now();
    const old = id ? this.txns.find((t) => t.id === id) : undefined;
    const txn: Txn = {
      ...input,
      id: old?.id ?? newId(),
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    };
    if (!txn.note) delete txn.note;
    if (txn.type !== "transfer") delete txn.toAccountId;
    const rules: Recurring[] = [];
    if (repeat && !old) {
      const rule: Recurring = {
        id: newId(),
        type: txn.type,
        amount: txn.amount,
        currency: txn.currency,
        rateToHome: txn.rateToHome,
        categoryId: txn.categoryId,
        accountId: txn.accountId,
        ...(txn.toAccountId ? { toAccountId: txn.toAccountId } : {}),
        ...(txn.note ? { note: txn.note } : {}),
        frequency: repeat,
        startDate: txn.date,
        nextDate: advance(txn.date, repeat, txn.date),
        active: true,
        createdAt: now,
      };
      txn.recurringId = rule.id;
      rules.push(rule);
      this.recurring = [...this.recurring, rule];
    }
    this.txns = old ? this.txns.map((t) => (t.id === txn.id ? txn : t)) : [...this.txns, txn];
    await this.save((db) => db.putTxns([txn], rules));
    this.notify(this.t("msg.saved"));
    if (rules.length) await this.runRecurring();
  }

  async deleteTxn(id: string): Promise<void> {
    const txn = this.txns.find((t) => t.id === id);
    if (!txn) return;
    this.txns = this.txns.filter((t) => t.id !== id);
    await this.save((db) => db.deleteTxn(id));
    this.notify(this.t("msg.deleted"), {
      label: this.t("msg.undo"),
      run: () => {
        this.txns = [...this.txns, txn];
        void this.save((db) => db.putTxns([txn]));
        this.toast = null;
      },
    });
  }

  async importTxns(inputs: TxnInput[]): Promise<number> {
    const now = Date.now();
    const created = inputs.map((t, i) => ({
      ...t,
      id: newId(),
      createdAt: now + i,
      updatedAt: now,
    }));
    this.txns = [...this.txns, ...created];
    await this.save((db) => db.putTxns(created));
    return created.length;
  }

  /* ------------------------------------------------------------ settings */

  async updateSettings(patch: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...patch };
    const s = this.settings;
    await this.save((db) => db.saveSettings(s));
  }

  /* ------------------------------------------------------------ categories and accounts */

  async saveCategory(c: Category): Promise<void> {
    const exists = this.categories.some((x) => x.id === c.id);
    this.categories = exists
      ? this.categories.map((x) => (x.id === c.id ? c : x))
      : [...this.categories, c];
    await this.save((db) => db.putCategory(c));
  }

  newCategory(kind: CategoryKind): Category {
    const order =
      Math.max(0, ...this.categories.filter((c) => c.kind === kind).map((c) => c.order)) + 1;
    const used = new Set(this.categories.map((c) => c.color));
    return {
      id: newId(),
      name: this.t("set.newCategory"),
      emoji: kind === "expense" ? "🏷️" : "💵",
      color: PALETTE.find((p) => !used.has(p)) ?? PALETTE[0]!,
      kind,
      order,
    };
  }

  /** How many transactions use a category or account. */
  usage(id: string): number {
    return (
      this.txns.filter((t) => t.categoryId === id || t.accountId === id || t.toAccountId === id)
        .length +
      this.recurring.filter(
        (r) => r.categoryId === id || r.accountId === id || r.toAccountId === id,
      ).length
    );
  }

  async deleteCategory(id: string): Promise<void> {
    this.categories = this.categories.filter((c) => c.id !== id);
    await this.save((db) => db.deleteCategory(id));
  }

  async saveAccount(a: Account): Promise<void> {
    const exists = this.accounts.some((x) => x.id === a.id);
    this.accounts = exists
      ? this.accounts.map((x) => (x.id === a.id ? a : x))
      : [...this.accounts, a];
    await this.save((db) => db.putAccount(a));
  }

  newAccount(): Account {
    return {
      id: newId(),
      name: this.t("set.newAccount"),
      currency: this.home,
      order: Math.max(0, ...this.accounts.map((a) => a.order)) + 1,
    };
  }

  async deleteAccount(id: string): Promise<void> {
    this.accounts = this.accounts.filter((a) => a.id !== id);
    await this.save((db) => db.deleteAccount(id));
  }

  /* ------------------------------------------------------------ recurring */

  async setRecurringActive(id: string, active: boolean): Promise<void> {
    const r = this.recurring.find((x) => x.id === id);
    if (!r) return;
    // Resuming does not back-fill the paused time.
    const next = active && r.nextDate < today() ? today() : r.nextDate;
    const rule = { ...r, active, nextDate: next };
    this.recurring = this.recurring.map((x) => (x.id === id ? rule : x));
    await this.save((db) => db.putRecurring(rule));
    if (active) await this.runRecurring();
  }

  async deleteRecurring(id: string): Promise<void> {
    this.recurring = this.recurring.filter((r) => r.id !== id);
    await this.save((db) => db.deleteRecurring(id));
  }

  /* ------------------------------------------------------------ whole data */

  async addSample(): Promise<void> {
    const { txns, recurring, budgets } = sampleData(today(), newId);
    this.txns = [...this.txns, ...txns];
    this.recurring = [...this.recurring, ...recurring];
    await this.save((db) => db.putTxns(txns, recurring));
    for (const c of this.categories) {
      const budget = budgets[c.id];
      if (budget && !c.budgetMinor) await this.saveCategory({ ...c, budgetMinor: budget });
    }
    await this.runRecurring();
    this.notify(this.t("msg.sample"));
  }

  async replaceAll(data: LedgerData): Promise<void> {
    this.apply(data);
    await this.save((db) => db.replaceAll(data));
    await this.runRecurring();
  }

  async clearAll(): Promise<void> {
    const language = this.settings.language;
    if (this.db) {
      await this.save((db) => db.clearAll());
      await this.save(async (db) => this.apply(await db.load()));
    } else {
      this.apply({ settings: { ...DEFAULT_SETTINGS }, ...defaultData() });
    }
    await this.updateSettings({ language, welcomed: true });
  }

  backupText(): string {
    return makeBackup(this.snapshot());
  }

  csvText(): string {
    return exportCSV(this.txns, this.categories, this.accounts, this.home, this.label);
  }
}

export const store = new Store();
