import { homeAmount } from "./stats";
import type { Txn, TxnType } from "./types";

export interface TxnFilter {
  /** Words that must all appear in the note, category or account name. */
  text?: string;
  /** Inclusive YYYY-MM-DD bounds. */
  from?: string;
  to?: string;
  type?: TxnType | "";
  categoryId?: string;
  accountId?: string;
  /** Inclusive bounds on the home currency amount, minor units. */
  min?: number | null;
  max?: number | null;
}

/** Newest first; same day: most recently added first. */
export function byNewest(a: Txn, b: Txn): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt;
}

/**
 * Filter transactions. `names` gives the words searched for each transaction besides its
 * note, such as its category and account names.
 */
export function filterTxns(
  txns: readonly Txn[],
  f: TxnFilter,
  home: string,
  names: (t: Txn) => string = () => "",
): Txn[] {
  const words = (f.text ?? "").toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const out = txns.filter((t) => {
    if (f.from && t.date < f.from) return false;
    if (f.to && t.date > f.to) return false;
    if (f.type && t.type !== f.type) return false;
    if (f.categoryId && t.categoryId !== f.categoryId) return false;
    if (f.accountId && t.accountId !== f.accountId && t.toAccountId !== f.accountId) return false;
    if (f.min != null || f.max != null) {
      const v = homeAmount(t, home);
      if (f.min != null && v < f.min) return false;
      if (f.max != null && v > f.max) return false;
    }
    if (words.length) {
      const hay = `${t.note ?? ""} ${names(t)}`.toLocaleLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  return out.sort(byNewest);
}

/** Group sorted transactions by date, keeping order. */
export function groupByDate(txns: readonly Txn[]): { date: string; txns: Txn[] }[] {
  const groups: { date: string; txns: Txn[] }[] = [];
  for (const t of txns) {
    const last = groups[groups.length - 1];
    if (last && last.date === t.date) last.txns.push(t);
    else groups.push({ date: t.date, txns: [t] });
  }
  return groups;
}
