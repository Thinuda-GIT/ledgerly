import { addDays, addMonths, parts } from "./dates";
import type { Frequency, Recurring, Txn } from "./types";

/** Most occurrences created in one go, so a rule left for years cannot flood the app. */
export const MAX_CATCH_UP = 400;

/** The date after `date` for a rule that started on `startDate`. */
export function advance(date: string, frequency: Frequency, startDate: string): string {
  const anchorDay = parts(startDate)[2];
  switch (frequency) {
    case "weekly":
      return addDays(date, 7);
    case "monthly":
      return addMonths(date, 1, anchorDay);
    case "yearly":
      return addMonths(date, 12, anchorDay);
  }
}

/**
 * Create the transactions a rule owes up to and including `today`, and return them with
 * the rule's new next date. Running it again with the updated rule creates nothing new.
 */
export function dueTransactions(
  rule: Recurring,
  today: string,
  newId: () => string,
  now: number = Date.now(),
): { txns: Txn[]; rule: Recurring } {
  const txns: Txn[] = [];
  let next = rule.nextDate;
  if (rule.active) {
    while (next <= today && (!rule.endDate || next <= rule.endDate) && txns.length < MAX_CATCH_UP) {
      txns.push({
        id: newId(),
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        rateToHome: rule.rateToHome,
        categoryId: rule.categoryId,
        accountId: rule.accountId,
        ...(rule.toAccountId ? { toAccountId: rule.toAccountId } : {}),
        date: next,
        ...(rule.note ? { note: rule.note } : {}),
        recurringId: rule.id,
        createdAt: now,
        updatedAt: now,
      });
      next = advance(next, rule.frequency, rule.startDate);
    }
  }
  return { txns, rule: next === rule.nextDate ? rule : { ...rule, nextDate: next } };
}

/** The next few dates a rule will create, for showing in the settings. */
export function upcoming(rule: Recurring, count: number): string[] {
  const out: string[] = [];
  let next = rule.nextDate;
  while (out.length < count && (!rule.endDate || next <= rule.endDate)) {
    out.push(next);
    next = advance(next, rule.frequency, rule.startDate);
  }
  return out;
}
