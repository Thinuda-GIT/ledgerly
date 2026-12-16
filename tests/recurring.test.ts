import { describe, expect, it } from "vitest";
import { MAX_CATCH_UP, advance, dueTransactions, upcoming } from "../src/lib/recurring";
import type { Recurring } from "../src/lib/types";

const rule = (p: Partial<Recurring> = {}): Recurring => ({
  id: "r1",
  type: "expense",
  amount: 4500000,
  currency: "LKR",
  rateToHome: 1,
  categoryId: "cat-bills",
  accountId: "acc-bank",
  note: "Rent",
  frequency: "monthly",
  startDate: "2026-01-31",
  nextDate: "2026-01-31",
  active: true,
  createdAt: 0,
  ...p,
});

let id = 0;
const newId = () => `x${++id}`;

describe("advance", () => {
  it("keeps the start day for monthly rules", () => {
    expect(advance("2026-01-31", "monthly", "2026-01-31")).toBe("2026-02-28");
    expect(advance("2026-02-28", "monthly", "2026-01-31")).toBe("2026-03-31");
    expect(advance("2026-04-30", "monthly", "2026-01-31")).toBe("2026-05-31");
  });
  it("handles weeks and years", () => {
    expect(advance("2026-12-29", "weekly", "2026-12-29")).toBe("2027-01-05");
    expect(advance("2028-02-29", "yearly", "2028-02-29")).toBe("2029-02-28");
    expect(advance("2029-02-28", "yearly", "2028-02-29")).toBe("2030-02-28");
  });
});

describe("dueTransactions", () => {
  it("creates every missed occurrence up to today", () => {
    const { txns, rule: next } = dueTransactions(rule(), "2026-04-29", newId, 42);
    expect(txns.map((t) => t.date)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
    expect(next.nextDate).toBe("2026-04-30");
    expect(txns[0]).toMatchObject({
      recurringId: "r1",
      note: "Rent",
      amount: 4500000,
      createdAt: 42,
    });
  });
  it("includes today and is idempotent", () => {
    const first = dueTransactions(rule(), "2026-02-28", newId);
    expect(first.txns).toHaveLength(2);
    const again = dueTransactions(first.rule, "2026-02-28", newId);
    expect(again.txns).toHaveLength(0);
    expect(again.rule).toBe(first.rule);
  });
  it("respects the end date and paused rules", () => {
    expect(dueTransactions(rule({ endDate: "2026-02-28" }), "2026-12-31", newId).txns).toHaveLength(
      2,
    );
    expect(dueTransactions(rule({ active: false }), "2026-12-31", newId).txns).toHaveLength(0);
  });
  it("copies transfer details", () => {
    const { txns } = dueTransactions(
      rule({ type: "transfer", categoryId: "", toAccountId: "acc-cash", note: undefined }),
      "2026-01-31",
      newId,
    );
    expect(txns[0]).toMatchObject({ type: "transfer", toAccountId: "acc-cash" });
    expect(txns[0]).not.toHaveProperty("note");
  });
  it("never creates more than the catch-up limit at once", () => {
    const { txns } = dueTransactions(
      rule({ frequency: "weekly", startDate: "1990-01-01", nextDate: "1990-01-01" }),
      "2026-12-31",
      newId,
    );
    expect(txns).toHaveLength(MAX_CATCH_UP);
  });
});

describe("upcoming", () => {
  it("lists the next dates", () => {
    expect(upcoming(rule({ nextDate: "2026-11-30" }), 3)).toEqual([
      "2026-11-30",
      "2026-12-31",
      "2027-01-31",
    ]);
    expect(upcoming(rule({ endDate: "2026-02-01" }), 5)).toEqual(["2026-01-31"]);
  });
});
