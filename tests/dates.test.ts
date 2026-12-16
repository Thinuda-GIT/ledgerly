import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  daysInMonth,
  isISODate,
  makeDate,
  monthOf,
  monthRange,
  shiftMonth,
  toISODate,
  today,
} from "../src/lib/dates";

describe("dates", () => {
  it("formats local dates", () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(today(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
  it("validates dates", () => {
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("2026-1-01")).toBe(false);
    expect(isISODate("hello")).toBe(false);
  });
  it("knows month lengths", () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it("clamps days and wraps months", () => {
    expect(makeDate(2026, 2, 31)).toBe("2026-02-28");
    expect(makeDate(2026, 13, 1)).toBe("2027-01-01");
    expect(makeDate(2026, 0, 15)).toBe("2025-12-15");
  });
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("adds months and keeps the anchor day", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-02-28", 1, 31)).toBe("2026-03-31");
    expect(addMonths("2026-11-15", 2)).toBe("2027-01-15");
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28");
  });
  it("works with month keys", () => {
    expect(monthOf("2026-12-17")).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthRange("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29", days: 29 });
  });
});
