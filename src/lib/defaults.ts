import type { Account, Category, LedgerData, Settings } from "./types";

/** Settings for a new install. */
export const DEFAULT_SETTINGS: Settings = {
  homeCurrency: "LKR",
  language: "en",
  theme: "system",
  welcomed: false,
};

type Seed = [key: string, emoji: string, color: string];

// Colours come from a palette checked for colour-blind separation (see docs/design.md).
// "Other" is a neutral grey on purpose.
const EXPENSE: Seed[] = [
  ["food", "🍛", "#257de0"],
  ["transport", "🚌", "#f47230"],
  ["bills", "💡", "#00b894"],
  ["education", "📚", "#f2a600"],
  ["health", "🩺", "#ee7fac"],
  ["family", "👪", "#008a17"],
  ["entertainment", "🎬", "#6a4ce2"],
  ["other", "📦", "#8a8f98"],
];

const INCOME: Seed[] = [
  ["salary", "💼", "#008a17"],
  ["gifts", "🎁", "#ee7fac"],
  ["otherIncome", "💰", "#00b894"],
];

/** Built-in categories and accounts for a new install, in the home currency. */
export function defaultData(
  home: string = DEFAULT_SETTINGS.homeCurrency,
): Omit<LedgerData, "settings"> {
  const categories: Category[] = [
    ...EXPENSE.map(([key, emoji, color], i): Category => ({
      id: `cat-${key}`,
      name: "",
      key,
      emoji,
      color,
      kind: "expense",
      order: i,
    })),
    ...INCOME.map(([key, emoji, color], i): Category => ({
      id: `cat-${key}`,
      name: "",
      key,
      emoji,
      color,
      kind: "income",
      order: 100 + i,
    })),
  ];
  const accounts: Account[] = ["cash", "bank", "card"].map((key, i) => ({
    id: `acc-${key}`,
    name: "",
    key,
    currency: home,
    order: i,
  }));
  return { categories, accounts, txns: [], recurring: [] };
}

/** Colours offered for new categories, in a fixed order. */
export const PALETTE = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
  "#8a8f98",
];

/** The same hues stepped for dark backgrounds. Colours people picked themselves stay as they are. */
export const DARK_STEP: Record<string, string> = {
  "#257de0": "#338ced",
  "#f47230": "#e76624",
  "#00b894": "#00a888",
  "#f2a600": "#d28e05",
  "#ee7fac": "#e24d8b",
  "#008a17": "#0aac23",
  "#6a4ce2": "#9887ef",
  "#ec4647": "#eb6263",
};
