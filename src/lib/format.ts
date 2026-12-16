import type { Translate, MessageKey } from "../i18n";
import { parts } from "./dates";

/** "16 December 2026" or, in Sinhala, "2026 දෙසැම්බර් 16". */
export function longDate(
  date: string,
  t: Translate,
  todayISO?: string,
  yesterdayISO?: string,
): string {
  if (date === todayISO) return t("date.today");
  if (date === yesterdayISO) return t("date.yesterday");
  const [y, m, d] = parts(date);
  const month = t(`month.${m}` as MessageKey);
  return t("locale") === "si-LK" ? `${y} ${month} ${d}` : `${d} ${month} ${y}`;
}

/** "December 2026" for a "YYYY-MM" month. */
export function monthName(month: string, t: Translate): string {
  const m = Number(month.slice(5, 7));
  const name = t(`month.${m}` as MessageKey);
  return t("locale") === "si-LK" ? `${month.slice(0, 4)} ${name}` : `${name} ${month.slice(0, 4)}`;
}

/** Short month name for chart axes: "Dec" or "දෙසැ". */
export function shortMonth(month: string, t: Translate): string {
  const name = t(`month.${Number(month.slice(5, 7))}` as MessageKey);
  // Count letters as people see them, so Sinhala conjuncts are never cut in half.
  const letters = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name)];
  return letters
    .slice(0, 3)
    .map((s) => s.segment)
    .join("");
}

/** Save text as a file through the browser's download. */
export function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** CSS custom properties for a category colour, with its dark-mode step when there is one. */
export function seriesStyle(hex: string, dark: Record<string, string>): string {
  const d = dark[hex.toLowerCase()];
  return d ? `--c-l:${hex};--c-d:${d}` : `--c-l:${hex}`;
}
