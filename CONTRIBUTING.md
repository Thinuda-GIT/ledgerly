# Contributing to ledgerly

Thanks for wanting to help! Bug reports, translations, docs fixes and code are all welcome.

## Set up

You need [Node.js](https://nodejs.org/) 20 or newer.

```sh
git clone https://github.com/Thinuda-GIT/ledgerly.git
cd ledgerly
npm ci
npm run dev
```

Useful commands:

| Command             | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run dev`       | Start the app with live reload                                            |
| `npm test`          | Unit tests                                                                |
| `npm run coverage`  | Unit tests with coverage (fails under 90% of lines)                       |
| `npm run typecheck` | TypeScript and Svelte checks                                              |
| `npm run lint`      | ESLint and Prettier checks                                                |
| `npm run format`    | Fix formatting                                                            |
| `npm run build`     | Build the app into `dist/`                                                |
| `npm run e2e`       | Browser tests on a desktop and a phone screen (run `npm run build` first) |
| `npm run check`     | Everything CI runs except the browser tests                               |

Before the first browser test run, install the browser once with `npx playwright install chromium`. To use the Chrome you already have instead, set `PW_CHANNEL=chrome`.

## Layout

| Path                      | What is in it                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/`                | Everything that is not screen code: money maths, dates, totals, filters, repeating rules, CSV, backups, the database. All of it has unit tests. |
| `src/lib/store.svelte.ts` | The app state, and the only place that writes to the database.                                                                                  |
| `src/components/`         | Screens and forms. `charts/` holds the three SVG charts.                                                                                        |
| `src/i18n/`               | One file per language.                                                                                                                          |
| `tests/`                  | Unit tests (Vitest). The database tests use `fake-indexeddb`.                                                                                   |
| `e2e/`                    | Browser tests (Playwright).                                                                                                                     |
| `docs/design.md`          | Why the colours, charts and money handling are the way they are.                                                                                |

## Add a language

1. Copy `src/i18n/si.ts` to a new file named after the language code, for example `ta.ts` for Tamil.
2. Change `locale` (for example `ta-LK`) and `languageName`, and translate every value. Keep each `{placeholder}` exactly as it is. `{n:one|other}` in English picks a word by number; your language can drop it if it does not need it.
3. Add the code to `Language` in `src/lib/types.ts`, and the file to `LANGUAGES` in `src/i18n/index.ts`.
4. Run `npm test`. A test fails if any key or placeholder is missing.

## Rules for changes

- **No network calls.** ledgerly must work with no connection and must never send anyone's data anywhere. No analytics, fonts from other sites, or exchange-rate services. The browser tests fail if the page contacts another host.
- **Money is integers.** Store and add amounts in minor units (cents). Convert to text only for display.
- **Changing what is stored?** Add a step to `MIGRATIONS` in `src/lib/db.ts` and a test that opens an old database. Never edit an old step.
- **Text goes in `src/i18n/`**, in English and Sinhala. If you cannot write the Sinhala, use the English text in `si.ts` and say so in the pull request.
- **Colour is never the only signal.** Pair it with a label, an icon or a pattern (see `docs/design.md`).
- Error messages say what went wrong and what to do next.

## Pull requests

1. Create a branch: `git checkout -b feat/my-change`.
2. Make your change with tests.
3. Run `npm run check`, then `npm run e2e` if you changed a screen.
4. Add a line to `CHANGELOG.md` under "Unreleased".
5. Open a pull request and fill in the template.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
