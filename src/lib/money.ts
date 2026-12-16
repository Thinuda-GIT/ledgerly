/**
 * Money helpers. Amounts are integers in minor units (cents) so sums never drift.
 */

const decimalsCache = new Map<string, number>();

/** How many decimal places a currency uses: 2 for LKR and USD, 0 for JPY, 3 for KWD. */
export function currencyDecimals(currency: string): number {
  let d = decimalsCache.get(currency);
  if (d === undefined) {
    try {
      d =
        new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
          .maximumFractionDigits ?? 2;
    } catch {
      d = 2;
    }
    decimalsCache.set(currency, d);
  }
  return d;
}

/** True when `code` is a currency code this browser knows. */
export function isCurrency(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat("en", { style: "currency", currency: code });
    return true;
  } catch {
    return false;
  }
}

/**
 * Read an amount typed by a person, such as "1,250.50", "Rs. 300" or ".5", into minor
 * units. Commas and spaces are thousands separators. Returns null when it is not a
 * positive or zero amount, or has more decimals than the currency allows.
 */
export function parseAmount(input: string, decimals: number): number | null {
  // Drop spaces, thousands commas and a leading currency sign such as "Rs.", "රු." or "$".
  const s = input.replace(/[\s,]/g, "").replace(/^(?:[A-Za-z\u0D80-\u0DFF]+\.?|[$€£¥₹])/, "");
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[1] === "" && (m[2] ?? "") === "")) return null;
  const whole = m[1] || "0";
  const frac = m[2] ?? "";
  if (frac.length > decimals) return null;
  const minor = Number(whole + frac.padEnd(decimals, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Minor units back to plain text for an input box: 125050 → "1250.50". */
export function minorToInput(minor: number, decimals: number): string {
  const sign = minor < 0 ? "-" : "";
  const digits = String(Math.abs(minor)).padStart(decimals + 1, "0");
  if (decimals === 0) return sign + digits;
  return `${sign}${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** Format minor units for people: 125050 LKR → "Rs 1,250.50" (or "රු. 1,250.50" in Sinhala). */
export function formatMoney(
  minor: number,
  currency: string,
  locale = "en-LK",
  opts: { compact?: boolean } = {},
): string {
  const key = `${locale}|${currency}|${opts.compact ? 1 : 0}`;
  let f = formatters.get(key);
  if (!f) {
    const decimals = currencyDecimals(currency);
    f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      ...(opts.compact
        ? { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }
        : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    });
    formatters.set(key, f);
  }
  return f.format(minor / 10 ** currencyDecimals(currency));
}

/**
 * Convert minor units of `currency` to minor units of the home currency with a rate
 * (home units per one unit of `currency`). Rounds half away from zero to whole minor units.
 */
export function toHome(minor: number, currency: string, rate: number, home: string): number {
  if (currency === home) return minor;
  const scale = 10 ** (currencyDecimals(home) - currencyDecimals(currency));
  const value = minor * rate * scale;
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** Read an exchange rate typed by a person. Returns null unless it is a positive number. */
export function parseRate(input: string): number | null {
  const s = input.replace(/[\s,]/g, "");
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && Number.isFinite(n) ? n : null;
}
