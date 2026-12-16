import { en, type MessageKey, type Messages } from "./en";
import { si } from "./si";
import type { Language } from "../lib/types";

/** All languages. To add one, copy en.ts, translate it, and list it here. */
export const LANGUAGES: Record<Language, Messages> = { en, si };

/**
 * Fill {name} placeholders in a message.
 * {n:one|other} picks a word by number: "{n} {n:row|rows}" gives "1 row" and "2 rows".
 */
export function format(message: string, vars: Record<string, string | number> = {}): string {
  return message
    .replace(/\{(\w+):([^|{}]*)\|([^{}]*)\}/g, (m, k: string, one: string, other: string) =>
      k in vars ? (Number(vars[k]) === 1 ? one : other) : m,
    )
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** A translator for one language. Unknown keys fall back to English. */
export function translator(lang: Language) {
  const messages = LANGUAGES[lang] ?? en;
  return (key: MessageKey, vars?: Record<string, string | number>): string =>
    format(messages[key] ?? en[key], vars);
}

export type Translate = ReturnType<typeof translator>;
export type { MessageKey };
