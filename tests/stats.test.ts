import { describe, expect, it } from "vitest";
import {
  balances,
  budgetLevel,
  budgetLines,
  cumulative,
  monthlyTotals,
  summarizeMonth,
} from "../src/lib/stats";
import { category, txn } from "./helpers";

const txns = [
  txn({ amount: 50000, date: "2026-12-01", categoryId: "cat-food" }),
  txn({ amount: 25000, date: "2026-12-01", categoryId: "cat-transport" }),
  txn({
    amount: 10000,
    date: "2026-12-31",
    categoryId: "cat-food",
    currency: "USD",
    rateToHome: 300,
  }),
  txn({
    type: "income",
    amount: 1000000,
    date: "2026-12-05",
    categoryId: "cat-salary",
    accountId: "acc-bank",
  }),
  txn({
    type: "transfer",
    amount: 200000,
    date: "2026-12-06",
    categoryId: "",
    accountId: "acc-bank",
    toAccountId: "acc-cash",
  }),
  txn({ amount: 99999, date: "2026-11-30", categoryId: "cat-food" }),
];

describe("summarizeMonth", () => {
  const s = summarizeMonth(txns, "2026-12", "LKR");
  it("adds income and expenses in home currency, without transfers", () => {
    expect(s.income).toBe(1000000);
    expect(s.expense).toBe(50000 + 25000 + 3000000);
    expect(s.count).toBe(4);
  });
  it("groups by category and day", () => {
    expect(s.byCategory.get("cat-food")).toBe(50000 + 3000000);
    expect(s.byCategory.get("cat-transport")).toBe(25000);
    expect(s.daily).toHaveLength(31);
    expect(s.daily[0]).toBe(75000);
    expect(s.daily[30]).toBe(3000000);
  });
});

describe("cumulative", () => {
  it("keeps a running total", () => {
    expect(cumulative([1, 2, 0, 3])).toEqual([1, 3, 3, 6]);
  });
});

describe("monthlyTotals", () => {
  it("covers the months in order, including empty ones", () => {
    const rows = monthlyTotals(txns, "2027-01", 3, "LKR");
    expect(rows.map((r) => r.month)).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(rows[0]).toEqual({ month: "2026-11", income: 0, expense: 99999 });
    expect(rows[1]!.income).toBe(1000000);
    expect(rows[2]).toEqual({ month: "2027-01", income: 0, expense: 0 });
  });
});

describe("budgets", () => {
  it("warns at 80% and flags 100%", () => {
    expect(budgetLevel(100, 0)).toBe("none");
    expect(budgetLevel(79, 100)).toBe("ok");
    expect(budgetLevel(80, 100)).toBe("warn");
    expect(budgetLevel(100, 100)).toBe("over");
    expect(budgetLevel(150, 100)).toBe("over");
  });
  it("lists expense categories with their progress", () => {
    const cats = [
      category({ id: "cat-transport", order: 2, budgetMinor: 25000 }),
      category({ id: "cat-food", order: 1, budgetMinor: 4000000 }),
      category({ id: "cat-salary", kind: "income", order: 3 }),
      category({ id: "cat-health", order: 4 }),
    ];
    const lines = budgetLines(cats, summarizeMonth(txns, "2026-12", "LKR"));
    expect(lines.map((l) => [l.category.id, l.level])).toEqual([
      ["cat-food", "ok"],
      ["cat-transport", "over"],
      ["cat-health", "none"],
    ]);
    expect(lines[0]!.ratio).toBeCloseTo(3050000 / 4000000);
    expect(lines[2]!.ratio).toBe(0);
  });
});

describe("balances", () => {
  it("follows money in, out and between accounts", () => {
    const b = balances(txns);
    expect(b.get("acc-bank")).toBe(1000000 - 200000);
    expect(b.get("acc-cash")).toBe(-50000 - 25000 - 10000 - 99999 + 200000);
  });
  it("handles a transfer without a destination", () => {
    expect(
      balances([txn({ type: "transfer", amount: 5, toAccountId: undefined })]).get("acc-cash"),
    ).toBe(-5);
  });
});
