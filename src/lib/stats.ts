import { toHome } from "./money";
import { monthOf, monthRange, parts, shiftMonth } from "./dates";
import type { Category, Txn } from "./types";

/** A transaction's amount in home currency minor units. */
export function homeAmount(t: Txn, home: string): number {
  return toHome(t.amount, t.currency, t.rateToHome, home);
}

export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  /** Expense per category id, home minor units. */
  byCategory: Map<string, number>;
  /** Expense per day of the month; index 0 is the 1st. */
  daily: number[];
  count: number;
}

/** Totals for one "YYYY-MM" month. Transfers do not count as income or expense. */
export function summarizeMonth(txns: readonly Txn[], month: string, home: string): MonthSummary {
  const { days } = monthRange(month);
  const out: MonthSummary = {
    month,
    income: 0,
    expense: 0,
    byCategory: new Map(),
    daily: new Array<number>(days).fill(0),
    count: 0,
  };
  for (const t of txns) {
    if (monthOf(t.date) !== month || t.type === "transfer") continue;
    out.count++;
    const v = homeAmount(t, home);
    if (t.type === "income") {
      out.income += v;
      continue;
    }
    out.expense += v;
    out.byCategory.set(t.categoryId, (out.byCategory.get(t.categoryId) ?? 0) + v);
    const day = parts(t.date)[2];
    out.daily[day - 1] = (out.daily[day - 1] ?? 0) + v;
  }
  return out;
}

/** Running total of daily values: [1, 2, 3] → [1, 3, 6]. */
export function cumulative(values: readonly number[]): number[] {
  let sum = 0;
  return values.map((v) => (sum += v));
}

export interface MonthTotal {
  month: string;
  income: number;
  expense: number;
}

/** Income and expense for `count` months ending with `lastMonth`, oldest first. */
export function monthlyTotals(
  txns: readonly Txn[],
  lastMonth: string,
  count: number,
  home: string,
): MonthTotal[] {
  const months = Array.from({ length: count }, (_, i) => shiftMonth(lastMonth, i - count + 1));
  const index = new Map(months.map((m, i) => [m, i]));
  const out = months.map((month) => ({ month, income: 0, expense: 0 }));
  for (const t of txns) {
    const i = index.get(monthOf(t.date));
    if (i === undefined || t.type === "transfer") continue;
    const row = out[i]!;
    if (t.type === "income") row.income += homeAmount(t, home);
    else row.expense += homeAmount(t, home);
  }
  return out;
}

export type BudgetLevel = "none" | "ok" | "warn" | "over";

export interface BudgetLine {
  category: Category;
  spent: number;
  budget: number;
  /** spent / budget, 0 when there is no budget. */
  ratio: number;
  level: BudgetLevel;
}

/** Warn at 80% of a budget; "over" at 100% or more. */
export function budgetLevel(spent: number, budget: number): BudgetLevel {
  if (!budget || budget <= 0) return "none";
  const ratio = spent / budget;
  if (ratio >= 1) return "over";
  if (ratio >= 0.8) return "warn";
  return "ok";
}

/** Budget progress for every expense category, in category order. */
export function budgetLines(categories: readonly Category[], summary: MonthSummary): BudgetLine[] {
  return categories
    .filter((c) => c.kind === "expense")
    .sort((a, b) => a.order - b.order)
    .map((category) => {
      const spent = summary.byCategory.get(category.id) ?? 0;
      const budget = category.budgetMinor ?? 0;
      return {
        category,
        spent,
        budget,
        ratio: budget > 0 ? spent / budget : 0,
        level: budgetLevel(spent, budget),
      };
    });
}

/** Account balances in each account's own currency, from all transactions. */
export function balances(txns: readonly Txn[]): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string, v: number) => out.set(id, (out.get(id) ?? 0) + v);
  for (const t of txns) {
    if (t.type === "income") add(t.accountId, t.amount);
    else if (t.type === "expense") add(t.accountId, -t.amount);
    else {
      add(t.accountId, -t.amount);
      if (t.toAccountId) add(t.toAccountId, t.amount);
    }
  }
  return out;
}
