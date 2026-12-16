/** Kinds of transaction. Transfers move money between your own accounts. */
export type TxnType = "expense" | "income" | "transfer";

/** One money movement. Amounts are integer minor units (cents), never floats. */
export interface Txn {
  id: string;
  type: TxnType;
  /** Always positive, in minor units of `currency`. */
  amount: number;
  /** ISO 4217 code, such as "LKR" or "USD". */
  currency: string;
  /** Home currency units for one unit of `currency`. 1 when it is the home currency. */
  rateToHome: number;
  /** Empty for transfers. */
  categoryId: string;
  accountId: string;
  /** For transfers: the account the money goes to. */
  toAccountId?: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  note?: string;
  /** Set when a recurring rule created this transaction. */
  recurringId?: string;
  createdAt: number;
  updatedAt: number;
}

export type CategoryKind = "expense" | "income";

export interface Category {
  id: string;
  /** What the user typed. Empty for built-in categories that were never renamed. */
  name: string;
  /** Translation key of a built-in category, such as "food". */
  key?: string;
  emoji: string;
  color: string;
  kind: CategoryKind;
  /** Monthly budget in home currency minor units. */
  budgetMinor?: number;
  order: number;
}

export interface Account {
  id: string;
  name: string;
  key?: string;
  currency: string;
  order: number;
}

export type Frequency = "weekly" | "monthly" | "yearly";

/** A rule that creates the same transaction again and again, such as monthly rent. */
export interface Recurring {
  id: string;
  type: TxnType;
  amount: number;
  currency: string;
  rateToHome: number;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  note?: string;
  frequency: Frequency;
  /** The first date; also fixes the day of the month for monthly rules. */
  startDate: string;
  /** The next date a transaction is due. */
  nextDate: string;
  /** Optional last date, inclusive. */
  endDate?: string;
  active: boolean;
  createdAt: number;
}

export type Language = "en" | "si";
export type Theme = "system" | "light" | "dark";

export interface Settings {
  homeCurrency: string;
  language: Language;
  theme: Theme;
  /** The welcome card was dismissed. */
  welcomed: boolean;
}

/** Everything ledgerly stores. This is also the shape of a backup file. */
export interface LedgerData {
  settings: Settings;
  accounts: Account[];
  categories: Category[];
  txns: Txn[];
  recurring: Recurring[];
}
