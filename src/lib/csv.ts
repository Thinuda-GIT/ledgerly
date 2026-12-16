import { currencyDecimals, toHome } from "./money";
import { isISODate, makeDate } from "./dates";
import type { Account, Category, Txn } from "./types";

/* ------------------------------------------------------------------ parsing */

/** Guess the delimiter from the first lines: comma, semicolon, tab or pipe. */
export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 10).join("\n");
  let best = ",";
  let bestCount = 0;
  for (const d of [",", ";", "\t", "|"]) {
    // Count delimiters outside quotes.
    let count = 0;
    let quoted = false;
    for (const ch of sample) {
      if (ch === '"') quoted = !quoted;
      else if (ch === d && !quoted) count++;
    }
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Parse CSV text (RFC 4180): quoted fields, doubled quotes, delimiters and line breaks
 * inside quotes, CRLF or LF line ends, and a leading byte order mark. Blank lines are dropped.
 */
export function parseCSV(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const endRow = () => {
    row.push(field);
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
    field = "";
  };
  for (; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n") endRow();
    else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      endRow();
    } else field += ch;
  }
  if (field !== "" || row.length) endRow();
  return rows;
}

/* ------------------------------------------------------------------ writing */

/**
 * Make one CSV line. Text that a spreadsheet would run as a formula (starting with
 * = + - @ or a tab) gets a leading apostrophe; numbers are written as they are.
 */
export function csvLine(cells: readonly (string | number)[]): string {
  return cells
    .map((c) => {
      if (typeof c === "number") return String(c);
      let s = c;
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(",");
}

/** Export transactions as CSV, newest first, with amounts as plain decimal numbers. */
export function exportCSV(
  txns: readonly Txn[],
  categories: readonly Category[],
  accounts: readonly Account[],
  home: string,
  label: (c: Category | Account) => string,
): string {
  const cat = new Map(categories.map((c) => [c.id, c]));
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const name = (m: Map<string, Category | Account>, id?: string) => {
    const x = id ? m.get(id) : undefined;
    return x ? label(x) : "";
  };
  const dec = (minor: number, currency: string) =>
    (minor / 10 ** currencyDecimals(currency)).toFixed(currencyDecimals(currency));
  const lines = [
    csvLine([
      "date",
      "type",
      "amount",
      "currency",
      "rate_to_home",
      `amount_${home}`,
      "category",
      "account",
      "to_account",
      "note",
    ]),
  ];
  const sorted = [...txns].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const t of sorted) {
    lines.push(
      csvLine([
        t.date,
        t.type,
        dec(t.amount, t.currency),
        t.currency,
        t.rateToHome,
        dec(toHome(t.amount, t.currency, t.rateToHome, home), home),
        name(cat, t.categoryId),
        name(acc, t.accountId),
        name(acc, t.toAccountId),
        t.note ?? "",
      ]),
    );
  }
  return lines.join("\r\n") + "\r\n";
}

/* ------------------------------------------------------------------ dates */

export const DATE_FORMATS = [
  "YYYY-MM-DD",
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "DD-MM-YYYY",
  "DD.MM.YYYY",
  "YYYY/MM/DD",
  "DD MMM YYYY",
] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Read a date in the given format into YYYY-MM-DD, or null. Two-digit years mean 20xx. */
export function parseDate(input: string, format: DateFormat): string | null {
  const s = input.trim().replace(/[T ]\d{1,2}:\d{2}(:\d{2})?.*$/, ""); // drop a time part
  let y: number, m: number, d: number;
  if (format === "DD MMM YYYY") {
    const r = /^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s,-]+(\d{2}|\d{4})$/.exec(s);
    if (!r) return null;
    d = Number(r[1]);
    m = MONTHS.indexOf(r[2]!.toLowerCase()) + 1;
    y = Number(r[3]);
  } else {
    const sep = format[2] === "/" || format[4] === "/" ? "/" : format.includes(".") ? "." : "-";
    const bits = s.split(sep);
    if (bits.length !== 3 || !bits.every((b) => /^\d{1,4}$/.test(b))) return null;
    const n = bits.map(Number) as [number, number, number];
    if (format.startsWith("YYYY")) [y, m, d] = n;
    else if (format.startsWith("DD")) [d, m, y] = n;
    else [m, d, y] = n;
    if (format.startsWith("YYYY") && bits[0]!.length !== 4) return null;
  }
  if (y < 100) y += 2000;
  if (m < 1 || m > 12) return null;
  const iso = makeDate(y, m, d);
  return isISODate(iso) && Number(iso.slice(8)) === d ? iso : null;
}

/**
 * Pick the first format that reads every sample. Day-first comes before month-first,
 * as in Sri Lanka and most of the world, so 03/04/2026 is read as 3 April.
 */
export function detectDateFormat(samples: readonly string[]): DateFormat | null {
  const values = samples.map((s) => s.trim()).filter(Boolean);
  if (!values.length) return null;
  return DATE_FORMATS.find((f) => values.every((v) => parseDate(v, f) !== null)) ?? null;
}

/* ------------------------------------------------------------------ amounts */

/**
 * Read a bank-statement amount into signed minor units. Understands "1,234.50", "-12",
 * "(12.00)" and "12.00-" as negative, "500 DR" as negative and "500 CR" as positive,
 * currency words like "Rs." or "LKR", and "1.234,56" when `decimalComma` is set.
 */
export function parseSignedAmount(
  input: string,
  decimals: number,
  decimalComma = false,
): number | null {
  let s = input.trim();
  if (!s) return null;
  let negative = false;
  const crdr = /\b(CR|DR)\.?$/i.exec(s);
  if (crdr) {
    negative = crdr[1]!.toUpperCase() === "DR";
    s = s.slice(0, crdr.index).trim();
  }
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/^(?:[A-Za-z\u0D80-\u0DFF]+\.?|[$€£¥₹])\s*/, "").trim();
  if (s.startsWith("-") || s.startsWith("\u2212")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith("+")) s = s.slice(1);
  if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  s = s.replace(/^(?:[A-Za-z\u0D80-\u0DFF]+\.?|[$€£¥₹])\s*/, "").replace(/\s/g, "");
  if (decimalComma) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s) ?? /^()\.(\d+)$/.exec(s);
  if (!m) return null;
  let frac = m[2] ?? "";
  // Round extra decimals half up rather than rejecting the row.
  let roundUp = false;
  if (frac.length > decimals) {
    roundUp = Number(frac[decimals]) >= 5;
    frac = frac.slice(0, decimals);
  }
  let minor = Number((m[1] || "0") + frac.padEnd(decimals, "0")) + (roundUp ? 1 : 0);
  if (!Number.isSafeInteger(minor)) return null;
  if (negative) minor = -minor;
  return minor;
}

/* ------------------------------------------------------------------ mapping */

/** How the columns of a bank export become transactions. Columns are 0-based; -1 is unused. */
export interface CsvMapping {
  hasHeader: boolean;
  date: number;
  dateFormat: DateFormat;
  /** One signed amount column... */
  amount: number;
  /** ...or separate money-out and money-in columns. */
  debit: number;
  credit: number;
  /** For a single amount column: what a negative number means. */
  negativeIs: "expense" | "income";
  note: number;
  category: number;
  decimalComma: boolean;
  accountId: string;
  currency: string;
  rateToHome: number;
  expenseCategoryId: string;
  incomeCategoryId: string;
}

const HEADER_HINTS: Record<"date" | "amount" | "debit" | "credit" | "note" | "category", RegExp> = {
  date: /date|දිනය|txn ?date|posting|value date/i,
  amount: /^(amount|amt|value|මුදල|transaction amount)$/i,
  debit: /debit|withdraw|money out|paid out|dr\b|out/i,
  credit: /credit|deposit|money in|paid in|cr\b|\bin\b/i,
  note: /desc|narration|details|particulars|memo|note|payee|remarks|reference|විස්තර/i,
  category: /categ|කාණ්ඩ/i,
};

/** Guess which column is which from a header row. */
export function guessColumns(
  header: readonly string[],
): Pick<CsvMapping, "date" | "amount" | "debit" | "credit" | "note" | "category"> {
  const find = (re: RegExp, taken: number[] = []) =>
    header.findIndex((h, i) => !taken.includes(i) && re.test(h.trim()));
  const date = find(HEADER_HINTS.date);
  const amount = find(HEADER_HINTS.amount, [date]);
  const debit = amount >= 0 ? -1 : find(HEADER_HINTS.debit, [date]);
  const credit = amount >= 0 ? -1 : find(HEADER_HINTS.credit, [date, debit]);
  const note = find(HEADER_HINTS.note, [date, amount, debit, credit]);
  const category = find(HEADER_HINTS.category, [date, amount, debit, credit, note]);
  return { date, amount, debit, credit, note, category };
}

export interface ImportRow {
  /** Line number in the file, 1-based, for error messages. */
  line: number;
  txn?: Omit<Txn, "id" | "createdAt" | "updatedAt">;
  error?: string;
}

/**
 * Turn CSV rows into transactions. Rows that cannot be read get an error and no
 * transaction; rows with an amount of zero are skipped with an error too.
 */
export function mapRows(
  rows: readonly string[][],
  map: CsvMapping,
  categories: readonly Category[],
  home: string,
): ImportRow[] {
  const decimals = currencyDecimals(map.currency);
  const byName = new Map<string, Category>();
  for (const c of categories) {
    if (c.name) byName.set(`${c.kind}:${c.name.toLocaleLowerCase()}`, c);
    if (c.key) byName.set(`${c.kind}:${c.key}`, c);
  }
  const out: ImportRow[] = [];
  const start = map.hasHeader ? 1 : 0;
  for (let r = start; r < rows.length; r++) {
    const row = rows[r]!;
    const line = r + 1;
    const cell = (i: number) => (i >= 0 ? (row[i] ?? "").trim() : "");
    const date = parseDate(cell(map.date), map.dateFormat);
    if (!date) {
      out.push({ line, error: `date "${cell(map.date)}" is not ${map.dateFormat}` });
      continue;
    }
    let signed: number | null;
    if (map.amount >= 0) {
      signed = parseSignedAmount(cell(map.amount), decimals, map.decimalComma);
      if (signed !== null && map.negativeIs === "income") signed = -signed;
    } else {
      // Separate columns: money in minus money out, so money out comes out negative.
      const read = (i: number) =>
        cell(i) ? parseSignedAmount(cell(i), decimals, map.decimalComma) : 0;
      const moneyOut = read(map.debit);
      const moneyIn = read(map.credit);
      signed =
        moneyOut === null || moneyIn === null ? null : Math.abs(moneyIn) - Math.abs(moneyOut);
    }
    if (signed === null) {
      out.push({ line, error: "the amount is not a number" });
      continue;
    }
    if (signed === 0) {
      out.push({ line, error: "the amount is zero" });
      continue;
    }
    const type = signed < 0 ? "expense" : "income";
    const named = cell(map.category).toLocaleLowerCase();
    const category =
      (named && byName.get(`${type}:${named}`)?.id) ||
      (type === "expense" ? map.expenseCategoryId : map.incomeCategoryId);
    const note = cell(map.note);
    out.push({
      line,
      txn: {
        type,
        amount: Math.abs(signed),
        currency: map.currency,
        rateToHome: map.currency === home ? 1 : map.rateToHome,
        categoryId: category,
        accountId: map.accountId,
        date,
        ...(note ? { note } : {}),
      },
    });
  }
  return out;
}

/** A key that is the same for transactions that look like the same bank line. */
export function duplicateKey(t: Pick<Txn, "date" | "amount" | "type" | "note">): string {
  return `${t.date}|${t.type}|${t.amount}|${(t.note ?? "").trim().toLocaleLowerCase()}`;
}
