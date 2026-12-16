import type { Category, Txn } from "../src/lib/types";

let n = 0;
/** A transaction with sensible defaults. */
export function txn(p: Partial<Txn> = {}): Txn {
  n++;
  return {
    id: `t${n}`,
    type: "expense",
    amount: 1000,
    currency: "LKR",
    rateToHome: 1,
    categoryId: "cat-food",
    accountId: "acc-cash",
    date: "2026-12-10",
    createdAt: n,
    updatedAt: n,
    ...p,
  };
}

export function category(p: Partial<Category> = {}): Category {
  return { id: "cat-x", name: "", emoji: "x", color: "#000", kind: "expense", order: 0, ...p };
}
