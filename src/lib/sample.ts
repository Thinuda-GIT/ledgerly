import { addDays, monthOf, parts, shiftMonth } from "./dates";
import type { Recurring, Txn } from "./types";

/** A small seeded random generator, so the sample data is the same every time. */
function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Line = [
  categoryId: string,
  note: string,
  min: number,
  max: number,
  perMonth: number,
  account: string,
];

// Typical Sri Lankan household spending, in rupees.
const LINES: Line[] = [
  ["cat-food", "Groceries", 2500, 9000, 6, "acc-card"],
  ["cat-food", "Rice and curry lunch", 350, 900, 10, "acc-cash"],
  ["cat-food", "Kottu dinner", 900, 2200, 3, "acc-cash"],
  ["cat-transport", "Bus fare", 60, 250, 12, "acc-cash"],
  ["cat-transport", "Tuk-tuk ride", 450, 1800, 4, "acc-card"],
  ["cat-transport", "Fuel", 4000, 9000, 2, "acc-card"],
  ["cat-bills", "Electricity bill", 4500, 9500, 1, "acc-bank"],
  ["cat-bills", "Water bill", 900, 1900, 1, "acc-bank"],
  ["cat-bills", "Mobile reload", 500, 1500, 2, "acc-cash"],
  ["cat-education", "Tuition class fees", 3000, 6000, 1, "acc-cash"],
  ["cat-health", "Pharmacy", 600, 3500, 1, "acc-cash"],
  ["cat-entertainment", "Movie tickets", 1200, 3000, 1, "acc-card"],
  ["cat-family", "Gift for amma", 1500, 5000, 1, "acc-cash"],
  ["cat-other", "Stationery", 300, 1500, 1, "acc-cash"],
];

/** Three months of realistic transactions ending today, plus a monthly rent rule. */
export function sampleData(
  todayISO: string,
  newId: () => string,
  now = Date.now(),
): { txns: Txn[]; recurring: Recurring[]; budgets: Record<string, number> } {
  const rand = rng(20261217);
  const txns: Txn[] = [];
  const add = (t: Omit<Txn, "id" | "createdAt" | "updatedAt" | "currency" | "rateToHome">) =>
    txns.push({
      ...t,
      id: newId(),
      currency: "LKR",
      rateToHome: 1,
      createdAt: now,
      updatedAt: now,
    });
  const thisMonth = monthOf(todayISO);
  for (let back = 2; back >= 0; back--) {
    const month = shiftMonth(thisMonth, -back);
    const lastDay = back === 0 ? parts(todayISO)[2] : 28;
    const day = (n: number) => `${month}-${String(Math.min(n, lastDay)).padStart(2, "0")}`;
    add({
      type: "income",
      amount: 18500000,
      categoryId: "cat-salary",
      accountId: "acc-bank",
      date: day(1),
      note: "Salary",
    });
    for (const [categoryId, note, min, max, perMonth, accountId] of LINES) {
      const times = Math.max(1, Math.round(perMonth * (lastDay / 28)));
      for (let i = 0; i < times; i++) {
        const rupees = Math.round((min + rand() * (max - min)) / 10) * 10;
        add({
          type: "expense",
          amount: rupees * 100,
          categoryId,
          accountId,
          date: day(1 + Math.floor(rand() * lastDay)),
          note,
        });
      }
    }
    add({
      type: "transfer",
      amount: 3000000,
      categoryId: "",
      accountId: "acc-bank",
      toAccountId: "acc-cash",
      date: day(2),
      note: "ATM withdrawal",
    });
    if (lastDay >= 20) {
      add({
        type: "transfer",
        amount: 5000000,
        categoryId: "",
        accountId: "acc-bank",
        toAccountId: "acc-card",
        date: day(20),
        note: "Credit card payment",
      });
    }
  }
  const start = `${shiftMonth(thisMonth, -2)}-05`;
  const rent: Recurring = {
    id: newId(),
    type: "expense",
    amount: 4500000,
    currency: "LKR",
    rateToHome: 1,
    categoryId: "cat-bills",
    accountId: "acc-bank",
    note: "House rent",
    frequency: "monthly",
    startDate: start,
    nextDate: start,
    active: true,
    createdAt: now,
  };
  // Monthly budgets in cents, for categories that have none yet.
  const budgets = {
    "cat-food": 4000000,
    "cat-transport": 2000000,
    "cat-bills": 7000000,
    "cat-entertainment": 300000,
  };
  return {
    txns: txns.filter((t) => t.date <= todayISO && t.date >= addDays(todayISO, -120)),
    recurring: [rent],
    budgets,
  };
}
