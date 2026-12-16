/** Currencies most people in Sri Lanka deal with, shown first. */
export const COMMON_CURRENCIES = [
  "LKR",
  "USD",
  "EUR",
  "GBP",
  "INR",
  "AUD",
  "CAD",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "SGD",
  "JPY",
  "MVR",
];

/** Every currency this browser knows, A to Z. */
export const ALL_CURRENCIES: string[] = (() => {
  try {
    return Intl.supportedValuesOf("currency").filter((c) => !COMMON_CURRENCIES.includes(c));
  } catch {
    return [];
  }
})();
