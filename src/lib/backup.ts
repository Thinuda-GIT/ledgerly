import { isISODate } from "./dates";
import { isCurrency } from "./money";
import type { Account, Category, LedgerData, Recurring, Settings, Txn } from "./types";

/** The current backup format. Bump it with the database schema. */
export const BACKUP_SCHEMA = 1;

/** PBKDF2 rounds for encrypted backups (OWASP 2023 guidance for PBKDF2-HMAC-SHA256). */
export const PBKDF2_ITERATIONS = 600_000;

export interface BackupFile extends LedgerData {
  app: "ledgerly";
  schema: number;
  exportedAt: string;
}

/** Make a plain JSON backup of everything. */
export function makeBackup(data: LedgerData, now: Date = new Date()): string {
  const file: BackupFile = {
    app: "ledgerly",
    schema: BACKUP_SCHEMA,
    exportedAt: now.toISOString(),
    ...data,
  };
  return JSON.stringify(file, null, 1);
}

/** Thrown when a file is not a ledgerly backup or is damaged. */
export class BackupError extends Error {
  override name = "BackupError";
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => typeof v === "string";
const optStr = (v: unknown) => v === undefined || typeof v === "string";
const int = (v: unknown) => Number.isSafeInteger(v);
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);

function check(ok: boolean, what: string): void {
  if (!ok) throw new BackupError(`This backup is damaged: ${what}.`);
}

function checkTxn(t: unknown, i: number): Txn {
  const w = `transaction ${i + 1}`;
  check(isObj(t), `${w} is not an object`);
  const x = t as Record<string, unknown>;
  check(str(x.id) && (x.id as string).length > 0, `${w} has no id`);
  check(
    x.type === "expense" || x.type === "income" || x.type === "transfer",
    `${w} has an unknown type`,
  );
  check(int(x.amount) && (x.amount as number) >= 0, `${w} has a bad amount`);
  check(str(x.currency) && isCurrency(x.currency as string), `${w} has an unknown currency`);
  check(num(x.rateToHome) && (x.rateToHome as number) > 0, `${w} has a bad exchange rate`);
  check(str(x.categoryId) && str(x.accountId), `${w} has no category or account`);
  check(str(x.date) && isISODate(x.date as string), `${w} has a bad date`);
  check(
    optStr(x.note) && optStr(x.toAccountId) && optStr(x.recurringId),
    `${w} has bad text fields`,
  );
  check(num(x.createdAt) && num(x.updatedAt), `${w} has bad timestamps`);
  return x as unknown as Txn;
}

function checkCategory(c: unknown, i: number): Category {
  const w = `category ${i + 1}`;
  check(isObj(c), `${w} is not an object`);
  const x = c as Record<string, unknown>;
  check(str(x.id) && str(x.name) && str(x.emoji) && str(x.color), `${w} is missing fields`);
  check(x.kind === "expense" || x.kind === "income", `${w} has an unknown kind`);
  check(
    x.budgetMinor === undefined || (int(x.budgetMinor) && (x.budgetMinor as number) >= 0),
    `${w} has a bad budget`,
  );
  check(num(x.order) && optStr(x.key), `${w} has bad fields`);
  return x as unknown as Category;
}

function checkAccount(a: unknown, i: number): Account {
  const w = `account ${i + 1}`;
  check(isObj(a), `${w} is not an object`);
  const x = a as Record<string, unknown>;
  check(str(x.id) && str(x.name) && num(x.order) && optStr(x.key), `${w} is missing fields`);
  check(str(x.currency) && isCurrency(x.currency as string), `${w} has an unknown currency`);
  return x as unknown as Account;
}

function checkRecurring(r: unknown, i: number): Recurring {
  const w = `repeating transaction ${i + 1}`;
  check(isObj(r), `${w} is not an object`);
  const x = r as Record<string, unknown>;
  check(
    str(x.id) && int(x.amount) && str(x.currency) && num(x.rateToHome),
    `${w} is missing fields`,
  );
  check(
    x.type === "expense" || x.type === "income" || x.type === "transfer",
    `${w} has an unknown type`,
  );
  check(
    x.frequency === "weekly" || x.frequency === "monthly" || x.frequency === "yearly",
    `${w} has an unknown frequency`,
  );
  check(
    str(x.startDate) &&
      isISODate(x.startDate as string) &&
      str(x.nextDate) &&
      isISODate(x.nextDate as string),
    `${w} has bad dates`,
  );
  check(
    x.endDate === undefined || (str(x.endDate) && isISODate(x.endDate as string)),
    `${w} has a bad end date`,
  );
  check(
    typeof x.active === "boolean" && str(x.categoryId) && str(x.accountId),
    `${w} has bad fields`,
  );
  return x as unknown as Recurring;
}

function checkSettings(s: unknown): Settings {
  check(isObj(s), "settings are missing");
  const x = s as Record<string, unknown>;
  check(
    str(x.homeCurrency) && isCurrency(x.homeCurrency as string),
    "the home currency is unknown",
  );
  return {
    homeCurrency: x.homeCurrency as string,
    language: x.language === "si" ? "si" : "en",
    theme: x.theme === "light" || x.theme === "dark" ? x.theme : "system",
    welcomed: x.welcomed === true,
  };
}

/** Read and check a plain backup. Throws BackupError with a readable message. */
export function parseBackup(text: string): LedgerData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError("This file is not a ledgerly backup (it is not JSON).");
  }
  check(isObj(raw) && raw.app === "ledgerly", "it was not made by ledgerly");
  const b = raw as Record<string, unknown>;
  if (typeof b.schema !== "number" || b.schema > BACKUP_SCHEMA) {
    throw new BackupError(
      "This backup comes from a newer version of ledgerly. Update the app and try again.",
    );
  }
  for (const k of ["accounts", "categories", "txns", "recurring"])
    check(Array.isArray(b[k]), `${k} are missing`);
  const data: LedgerData = {
    settings: checkSettings(b.settings),
    accounts: (b.accounts as unknown[]).map(checkAccount),
    categories: (b.categories as unknown[]).map(checkCategory),
    txns: (b.txns as unknown[]).map(checkTxn),
    recurring: (b.recurring as unknown[]).map(checkRecurring),
  };
  const ids = new Set<string>();
  for (const list of [data.accounts, data.categories, data.txns, data.recurring]) {
    for (const item of list) {
      check(!ids.has(item.id), `the id ${item.id} is used twice`);
      ids.add(item.id);
    }
  }
  return data;
}

/* ------------------------------------------------------------------ encryption */

interface EncryptedFile {
  app: "ledgerly";
  format: "encrypted";
  v: 1;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; iv: string };
  data: string;
}

const b64 = (bytes: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
};
const unb64 = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** True when the text is an encrypted ledgerly backup. */
export function isEncrypted(text: string): boolean {
  try {
    const x = JSON.parse(text) as Record<string, unknown>;
    return x.app === "ledgerly" && x.format === "encrypted";
  } catch {
    return false;
  }
}

/**
 * Encrypt a backup with a passphrase: PBKDF2-SHA-256 derives an AES-256-GCM key from the
 * passphrase and a random salt. The passphrase itself is never stored anywhere.
 */
export async function encryptBackup(
  plain: string,
  passphrase: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<string> {
  if (!passphrase) throw new BackupError("Enter a passphrase.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, iterations);
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain)),
  );
  const file: EncryptedFile = {
    app: "ledgerly",
    format: "encrypted",
    v: 1,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: b64(salt) },
    cipher: { name: "AES-GCM", iv: b64(iv) },
    data: b64(data),
  };
  return JSON.stringify(file);
}

/** Decrypt an encrypted backup. A wrong passphrase throws a BackupError that says so. */
export async function decryptBackup(text: string, passphrase: string): Promise<string> {
  let f: EncryptedFile;
  try {
    f = JSON.parse(text) as EncryptedFile;
  } catch {
    throw new BackupError("This file is not a ledgerly backup.");
  }
  check(
    f.app === "ledgerly" && f.format === "encrypted" && f.v === 1,
    "it is not an encrypted ledgerly backup",
  );
  check(
    isObj(f.kdf) &&
      f.kdf.name === "PBKDF2" &&
      f.kdf.hash === "SHA-256" &&
      int(f.kdf.iterations) &&
      f.kdf.iterations >= 100_000 &&
      f.kdf.iterations <= 10_000_000,
    "the key settings are not supported",
  );
  check(
    isObj(f.cipher) && f.cipher.name === "AES-GCM" && str(f.cipher.iv) && str(f.data),
    "the encrypted data is missing",
  );
  let salt: Uint8Array<ArrayBuffer>, iv: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>;
  try {
    [salt, iv, data] = [unb64(f.kdf.salt), unb64(f.cipher.iv), unb64(f.data)];
  } catch {
    throw new BackupError("This backup is damaged: the encrypted data is not readable.");
  }
  const key = await deriveKey(passphrase, salt, f.kdf.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return new TextDecoder().decode(plain);
  } catch {
    throw new BackupError("Wrong passphrase, or the file was changed.");
  }
}
