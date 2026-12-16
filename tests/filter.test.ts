import { describe, expect, it } from "vitest";
import { byNewest, filterTxns, groupByDate } from "../src/lib/filter";
import { txn } from "./helpers";

const a = txn({ date: "2026-12-01", note: "Kottu at night", amount: 150000 });
const b = txn({ date: "2026-12-03", note: "Bus", categoryId: "cat-transport", amount: 6000 });
const c = txn({
  date: "2026-12-03",
  type: "income",
  note: "Salary",
  categoryId: "cat-salary",
  accountId: "acc-bank",
  amount: 1000000,
});
const d = txn({
  date: "2026-11-20",
  type: "transfer",
  categoryId: "",
  accountId: "acc-bank",
  toAccountId: "acc-cash",
  amount: 50000,
});
const all = [a, b, c, d];

describe("filterTxns", () => {
  it("sorts newest first, then most recently added", () => {
    expect(filterTxns(all, {}, "LKR").map((t) => t.id)).toEqual([c.id, b.id, a.id, d.id]);
    expect(byNewest(a, a)).toBe(0);
  });
  it("filters by date range, type, category and account", () => {
    expect(filterTxns(all, { from: "2026-12-02" }, "LKR")).toEqual([c, b]);
    expect(filterTxns(all, { to: "2026-12-01" }, "LKR")).toEqual([a, d]);
    expect(filterTxns(all, { type: "income" }, "LKR")).toEqual([c]);
    expect(filterTxns(all, { categoryId: "cat-transport" }, "LKR")).toEqual([b]);
    expect(filterTxns(all, { accountId: "acc-cash" }, "LKR")).toEqual([b, a, d]);
  });
  it("filters by amount in home currency", () => {
    expect(filterTxns(all, { min: 50000, max: 150000 }, "LKR")).toEqual([a, d]);
    expect(filterTxns(all, { min: 1000000 }, "LKR")).toEqual([c]);
    expect(filterTxns(all, { max: 6000 }, "LKR")).toEqual([b]);
  });
  it("searches notes and names, every word, any case", () => {
    expect(filterTxns(all, { text: "kottu NIGHT" }, "LKR")).toEqual([a]);
    expect(filterTxns(all, { text: "kottu bus" }, "LKR")).toEqual([]);
    const names = (t: typeof a) => (t.categoryId === "cat-transport" ? "Transport" : "");
    expect(filterTxns(all, { text: "transport" }, "LKR", names)).toEqual([b]);
  });
  it("filters 10,000 transactions quickly", () => {
    const many = Array.from({ length: 10000 }, (_, i) =>
      txn({
        date: `2026-${String((i % 12) + 1).padStart(2, "0")}-15`,
        note: `item ${i}`,
        amount: i,
      }),
    );
    const start = performance.now();
    const out = filterTxns(many, { text: "item 99", from: "2026-03-01", min: 100 }, "LKR");
    expect(performance.now() - start).toBeLessThan(200);
    expect(out.length).toBeGreaterThan(0);
  });
});

describe("groupByDate", () => {
  it("groups consecutive days", () => {
    const groups = groupByDate(filterTxns(all, {}, "LKR"));
    expect(groups.map((g) => [g.date, g.txns.length])).toEqual([
      ["2026-12-03", 2],
      ["2026-12-01", 1],
      ["2026-11-20", 1],
    ]);
  });
});
