import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { si } from "../src/i18n/si";
import { LANGUAGES, format, translator } from "../src/i18n";
import { defaultData, PALETTE } from "../src/lib/defaults";
import { newId } from "../src/lib/id";
import { sampleData } from "../src/lib/sample";
import { niceTicks, percentChange, topWithOthers } from "../src/lib/chart";

describe("i18n", () => {
  it("has every English key in every language, with the same placeholders", () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [lang, messages] of Object.entries(LANGUAGES)) {
      expect(Object.keys(messages).sort(), lang).toEqual(Object.keys(en).sort());
      for (const k of Object.keys(en) as (keyof typeof en)[]) {
        expect(vars(messages[k]), `${lang} ${k}`).toEqual(vars(en[k]));
      }
    }
  });
  it("has a name for every built-in category and account", () => {
    const d = defaultData();
    for (const x of [...d.categories, ...d.accounts]) {
      const key = `${x.id.startsWith("cat") ? "cat" : "acc"}.${x.key}` as keyof typeof en;
      expect(en[key], key).toBeTruthy();
      expect(si[key], key).toBeTruthy();
    }
  });
  it("fills placeholders and falls back to English", () => {
    expect(format("{n} of {m}", { n: 1 })).toBe("1 of {m}");
    expect(format("{n} {n:row|rows}", { n: 1 })).toBe("1 row");
    expect(format("{n} {n:row|rows}", { n: 3 })).toBe("3 rows");
    expect(format("{n:row|rows}", {})).toBe("{n:row|rows}");
    expect(translator("si")("tx.count", { n: 3 })).toBe("ගනුදෙනු 3");
    expect(translator("en")("tx.count", { n: 3 })).toBe("3 transactions");
    expect(translator("xx" as "en")("add")).toBe("Add");
  });
  it("writes Sinhala conjuncts with a zero width joiner", () => {
    expect(si["cat.transport"]).toBe("ප්" + "\u200D" + "රවාහනය");
  });
});

describe("defaults", () => {
  it("gives unique ids and a palette", () => {
    const d = defaultData();
    const ids = [...d.categories, ...d.accounts].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PALETTE.length).toBeGreaterThan(5);
  });
});

describe("sampleData", () => {
  it("makes realistic, repeatable transactions up to today", () => {
    let i = 0;
    const a = sampleData("2026-12-17", () => `s${i++}`, 1);
    i = 0;
    const b = sampleData("2026-12-17", () => `s${i++}`, 1);
    expect(a).toEqual(b);
    expect(a.txns.length).toBeGreaterThan(100);
    expect(a.txns.every((t) => t.date <= "2026-12-17" && t.date >= "2026-10-01")).toBe(true);
    expect(a.txns.every((t) => Number.isSafeInteger(t.amount) && t.amount > 0)).toBe(true);
    expect(a.recurring[0]).toMatchObject({ frequency: "monthly", nextDate: "2026-10-05" });
    const ids = new Set(defaultData().categories.map((c) => c.id));
    expect(Object.keys(a.budgets).every((id) => ids.has(id))).toBe(true);
  });
});

describe("newId", () => {
  it("is unique", () => {
    expect(newId()).not.toBe(newId());
  });
});

describe("chart helpers", () => {
  it("makes round axis ticks", () => {
    expect(niceTicks(87)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(100)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(9_400_000)).toEqual([0, 2_500_000, 5_000_000, 7_500_000, 10_000_000]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });
  it("folds small entries into others", () => {
    const e: [string, number][] = [
      ["a", 5],
      ["b", 1],
      ["c", 3],
      ["d", 0],
      ["e", 2],
    ];
    expect(topWithOthers(e, 2)).toEqual({
      top: [
        ["a", 5],
        ["c", 3],
      ],
      others: 3,
    });
    expect(topWithOthers(e, 3)).toEqual({
      top: [
        ["a", 5],
        ["c", 3],
        ["e", 2],
        ["b", 1],
      ],
      others: 0,
    });
  });
  it("computes percentage change", () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(5, 0)).toBeNull();
  });
});
