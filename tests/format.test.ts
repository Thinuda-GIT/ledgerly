import { describe, expect, it } from "vitest";
import { translator } from "../src/i18n";
import { ALL_CURRENCIES, COMMON_CURRENCIES } from "../src/lib/currencies";
import { longDate, monthName, seriesStyle, shortMonth } from "../src/lib/format";
import { isCurrency } from "../src/lib/money";

const en = translator("en");
const si = translator("si");

describe("dates for people", () => {
  it("writes a long date in each language's order", () => {
    expect(longDate("2026-12-16", en)).toBe("16 December 2026");
    expect(longDate("2026-12-16", si)).toMatch(/^2026 .+ 16$/);
  });
  it("says today and yesterday", () => {
    expect(longDate("2026-12-16", en, "2026-12-16", "2026-12-15")).toBe(en("date.today"));
    expect(longDate("2026-12-15", en, "2026-12-16", "2026-12-15")).toBe(en("date.yesterday"));
  });
  it("names a month", () => {
    expect(monthName("2026-01", en)).toBe("January 2026");
    expect(monthName("2026-01", si)).toMatch(/^2026 /);
  });
  it("shortens a month without cutting a Sinhala letter in half", () => {
    expect(shortMonth("2026-12", en)).toBe("Dec");
    const short = shortMonth("2026-12", si);
    expect(si("month.12").startsWith(short)).toBe(true);
    const graphemes = [
      ...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(short),
    ];
    expect(graphemes).toHaveLength(3);
  });
});

describe("series colours", () => {
  it("adds the dark step when there is one", () => {
    expect(seriesStyle("#257DE0", { "#257de0": "#338ced" })).toBe("--c-l:#257DE0;--c-d:#338ced");
    expect(seriesStyle("#123456", {})).toBe("--c-l:#123456");
  });
});

describe("currencies", () => {
  it("lists LKR first and every code is real", () => {
    expect(COMMON_CURRENCIES[0]).toBe("LKR");
    for (const c of [...COMMON_CURRENCIES, ...ALL_CURRENCIES]) expect(isCurrency(c), c).toBe(true);
  });
  it("does not repeat the common ones in the full list", () => {
    expect(ALL_CURRENCIES.some((c) => COMMON_CURRENCIES.includes(c))).toBe(false);
    expect(ALL_CURRENCIES.length).toBeGreaterThan(100);
  });
});
