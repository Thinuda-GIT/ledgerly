import { describe, expect, it } from "vitest";
import {
  currencyDecimals,
  formatMoney,
  isCurrency,
  minorToInput,
  parseAmount,
  parseRate,
  toHome,
} from "../src/lib/money";

describe("currencyDecimals", () => {
  it("knows common currencies", () => {
    expect(currencyDecimals("LKR")).toBe(2);
    expect(currencyDecimals("USD")).toBe(2);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("KWD")).toBe(3);
  });
  it("falls back to 2 for unknown codes", () => {
    expect(currencyDecimals("not a code")).toBe(2);
  });
});

describe("isCurrency", () => {
  it("accepts ISO codes and rejects the rest", () => {
    expect(isCurrency("LKR")).toBe(true);
    expect(isCurrency("lkr")).toBe(false);
    expect(isCurrency("LK")).toBe(false);
  });
});

describe("parseAmount", () => {
  it.each([
    ["1250.50", 2, 125050],
    ["1,250.5", 2, 125050],
    ["1 250", 2, 125000],
    [".5", 2, 50],
    ["7.", 2, 700],
    ["0", 2, 0],
    ["Rs. 300", 2, 30000],
    ["රු.300", 2, 30000],
    ["$12.34", 2, 1234],
    ["LKR 2,000", 2, 200000],
    ["1500", 0, 1500],
    ["1.005", 3, 1005],
  ])("%s with %i decimals → %i", (input, decimals, want) => {
    expect(parseAmount(input, decimals)).toBe(want);
  });
  it.each(["", "abc", "-5", "1.234", "1.2.3", ".", "1e5", "99999999999999999999"])(
    "rejects %s",
    (input) => {
      expect(parseAmount(input, 2)).toBeNull();
    },
  );
});

describe("minorToInput", () => {
  it("writes minor units back as text", () => {
    expect(minorToInput(125050, 2)).toBe("1250.50");
    expect(minorToInput(5, 2)).toBe("0.05");
    expect(minorToInput(1500, 0)).toBe("1500");
    expect(minorToInput(-250, 2)).toBe("-2.50");
  });
  it("round-trips with parseAmount", () => {
    for (const n of [0, 1, 99, 100, 123456789]) expect(parseAmount(minorToInput(n, 2), 2)).toBe(n);
  });
});

describe("formatMoney", () => {
  it("formats rupees for English and Sinhala", () => {
    expect(formatMoney(125050, "LKR", "en-LK").replace(/\s/g, " ")).toBe("Rs 1,250.50");
    expect(formatMoney(125050, "LKR", "si-LK")).toContain("1,250.50");
    expect(formatMoney(1500, "JPY", "en-LK")).toContain("1,500");
    expect(formatMoney(-500, "USD", "en-LK")).toContain("5.00");
  });
  it("has a compact form for charts", () => {
    expect(formatMoney(12500000, "LKR", "en-LK", { compact: true }).replace(/\s/g, " ")).toBe(
      "Rs 125K",
    );
    expect(formatMoney(12550000, "LKR", "en-LK", { compact: true }).replace(/\s/g, " ")).toBe(
      "Rs 125.5K",
    );
  });
});

describe("toHome", () => {
  it("leaves home currency alone", () => {
    expect(toHome(12345, "LKR", 1, "LKR")).toBe(12345);
  });
  it("converts with a rate and rounds to whole minor units", () => {
    expect(toHome(1000, "USD", 300.5, "LKR")).toBe(300500); // $10 → Rs 3,005
    expect(toHome(1, "USD", 300.555, "LKR")).toBe(301); // $0.01 → Rs 3.01
    expect(toHome(1000, "JPY", 2.05, "LKR")).toBe(205000); // ¥1,000 → Rs 2,050
    expect(toHome(100000, "LKR", 0.0033, "USD")).toBe(330); // Rs 1,000 → $3.30
    expect(toHome(-1000, "USD", 300, "LKR")).toBe(-300000);
  });
});

describe("parseRate", () => {
  it("reads positive numbers only", () => {
    expect(parseRate("300.25")).toBe(300.25);
    expect(parseRate("1,000")).toBe(1000);
    expect(parseRate(".5")).toBe(0.5);
    expect(parseRate("0")).toBeNull();
    expect(parseRate("-3")).toBeNull();
    expect(parseRate("abc")).toBeNull();
  });
});
