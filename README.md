# ledgerly

**Track your spending and budgets in your browser, with no account and no server. Your data never leaves your device.**

[![CI](https://github.com/Thinuda-GIT/ledgerly/actions/workflows/ci.yml/badge.svg)](https://github.com/Thinuda-GIT/ledgerly/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Thinuda-GIT/ledgerly)](https://github.com/Thinuda-GIT/ledgerly/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Open the app](https://thinuda-git.github.io/ledgerly/)** (works offline after the first visit)

![ledgerly overview on a laptop in light mode and on a phone in dark mode, with sample data in Sri Lankan rupees](docs/demo.png)

## Why

Most expense apps want an account, send your spending to their servers, and show ads. Many people would rather keep their money records to themselves, and many have patchy internet. ledgerly is a small web app that stores everything in your own browser, works with no connection at all, and can be installed on a phone like a normal app.

## Features

- **Add a transaction in seconds.** Amount, category, account and date (today by default). Press <kbd>N</kbd> on a computer, or the big **+** button on a phone.
- **Budgets that warn you.** Set a monthly limit for any category. The bar turns amber at 80% and red at 100%, with a warning on the overview.
- **See where the money went.** Spending by category, a running total through the month against your budget, and the last six months side by side.
- **Any currency, rupees first.** Your home currency is LKR by default. Record a purchase in dollars or dirhams with the rate you actually paid; there is no exchange-rate service to call.
- **Repeating transactions.** Rent, fees and subscriptions are added for you when they fall due, weekly, monthly or yearly.
- **Bring your bank statement.** Import a CSV with a screen to pick which column is the date, the amount and the note. Debit and credit columns, `(1,250.00)`, `CR`/`DR` and day-first dates all work, and duplicates are skipped.
- **Back up and move devices.** Download a full backup, optionally encrypted with a passphrase (AES-GCM, key from PBKDF2 with 600,000 rounds). The passphrase is never stored.
- **English and Sinhala**, dark mode, works offline, and installs on Android, iPhone and desktop.

## Quick start

Open **https://thinuda-git.github.io/ledgerly/** and press **Try it with sample data** to look around, or just add your first expense.

To install it:

| Device                                 | How                                                |
| -------------------------------------- | -------------------------------------------------- |
| Android (Chrome)                       | Menu ⋮ → **Install app** or **Add to Home screen** |
| iPhone or iPad (Safari)                | Share → **Add to Home Screen**                     |
| Windows, macOS, Linux (Chrome or Edge) | The install icon at the right of the address bar   |

To run it on your own computer instead, you need [Node.js](https://nodejs.org/) 20 or newer:

```sh
git clone https://github.com/Thinuda-GIT/ledgerly.git
cd ledgerly
npm ci
npm run dev
```

Then open the address it prints, usually http://localhost:5173/.

## Usage

### Keyboard

| Key              | What it does                |
| ---------------- | --------------------------- |
| <kbd>N</kbd>     | Add a transaction           |
| <kbd>/</kbd>     | Search transactions         |
| <kbd>Enter</kbd> | Save the transaction form   |
| <kbd>Esc</kbd>   | Close a form without saving |

### Screens

| Screen           | What you can do                                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**     | This month's spending, income and budget left; spending by category; a running total through the month; the last six months; account balances; recent transactions. Use ‹ › to look at other months. |
| **Transactions** | Search by words, filter by date range, type, category, account and amount. Tap a row to edit it.                                                                                                     |
| **Budgets**      | Type a monthly limit for each category. Leave it empty for no limit.                                                                                                                                 |
| **Settings**     | Home currency, language, theme; edit categories (name, emoji, colour) and accounts; pause or stop repeating transactions; export, import, back up or delete your data.                               |

### Files

| File                                  | Made by                                  | Opened by                                                                                                                          |
| ------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ledgerly-backup-YYYY-MM-DD.json`     | Settings → **Download backup**           | Settings → **Import a file** (replaces what is on the device, after asking)                                                        |
| `ledgerly-backup-YYYY-MM-DD.ledgerly` | Settings → **Download encrypted backup** | Settings → **Import a file**, then the passphrase                                                                                  |
| `ledgerly-YYYY-MM-DD.csv`             | Settings → **Export CSV**                | Any spreadsheet. Text cells that start with `=`, `+`, `-` or `@` get a leading `'` so a spreadsheet will not run them as formulas. |
| A bank statement `.csv`               | Your bank                                | Settings → **Import a file**, then the column mapping screen (adds to what is there)                                               |

CSV dates can be `YYYY-MM-DD`, `DD/MM/YYYY`, `MM/DD/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, `YYYY/MM/DD` or `DD MMM YYYY`. ledgerly guesses the format from the file, and you can change it.

## How it works

```
 your browser
┌──────────────────────────────────────────────────────────┐
│  Svelte app ──► store ──► IndexedDB (on this device only)│
│      ▲                                                   │
│      └── service worker: caches the app for offline use  │
└──────────────────────────────────────────────────────────┘
       no server, no account, no analytics, no ads
```

- Money is stored as whole numbers of cents (or the currency's smallest unit), never as floating point, so totals never drift.
- Each transaction keeps its own currency and the rate you entered, and totals are worked out in your home currency.
- The database schema has a version number and a list of migrations, so future versions can change it without losing data.
- The app is about 54 KB of JavaScript after compression, with no chart library: the charts are plain SVG. The colours were checked for colour-blind separation; see [docs/design.md](docs/design.md).
- The browser tests check that the app makes no request to any other host while you add, export, delete and restore data.

Measured with Lighthouse 12 (mobile, December 2026): performance 99, accessibility 100, best practices 100.

## FAQ

**Where exactly is my data?**
In your browser's IndexedDB storage for this site, on this device. Clearing your browser's site data deletes it, so download a backup now and then.

**Can I use it on my phone and my laptop together?**
Not automatically yet, because there is no server. Download a backup on one device and import it on the other. File-based sync is on the [roadmap](#roadmap).

**I forgot my backup passphrase.**
It cannot be recovered; that is the point of encryption. Keep an unencrypted backup somewhere safe as well if you are worried.

**Why do I have to type the exchange rate?**
Fetching rates would need a network service, and the rate your bank or card charged is usually different anyway.

**The app shows an old version.**
Close every tab of it and open it again. The service worker updates itself in the background.

**My bank's CSV does not import.**
Please [open an issue](https://github.com/Thinuda-GIT/ledgerly/issues/new/choose) with the header row and one made-up row in the same format. Never paste real account numbers.

## Roadmap

Ideas being considered are tracked in [issues labelled `roadmap`](https://github.com/Thinuda-GIT/ledgerly/issues?q=is%3Aissue+label%3Aroadmap), including Tamil, sync through a file in your own cloud drive, receipt photos kept on the device, and shared family budgets.

## Contributing

Bug reports, translations and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md); adding a language takes one file.

## License

[MIT](LICENSE). Emoji are your system's own. Interface font: your system's default.
