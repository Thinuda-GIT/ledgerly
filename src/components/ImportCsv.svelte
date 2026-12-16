<script lang="ts">
  import { onMount } from "svelte";
  import { store } from "../lib/store.svelte";
  import {
    DATE_FORMATS,
    detectDateFormat,
    duplicateKey,
    guessColumns,
    mapRows,
    parseCSV,
    type CsvMapping,
    type DateFormat,
  } from "../lib/csv";
  import { formatMoney, parseRate } from "../lib/money";
  import { COMMON_CURRENCIES, ALL_CURRENCIES } from "../lib/currencies";

  let { text, onclose }: { text: string; onclose: () => void } = $props();

  const t = $derived(store.t);
  let dialog: HTMLDialogElement;
  // The file is read once; the mapping below is what the user adjusts.
  // svelte-ignore state_referenced_locally
  const rows = parseCSV(text);
  const width = Math.max(0, ...rows.slice(0, 20).map((r) => r.length));
  const guess = guessColumns(rows[0] ?? []);
  const looksLikeHeader = guess.date >= 0 || (rows[0] ?? []).every((c) => !/\d/.test(c));

  let hasHeader = $state(looksLikeHeader);
  let date = $state(Math.max(0, guess.date));
  let twoColumns = $state(guess.amount < 0 && guess.debit >= 0);
  let amount = $state(guess.amount >= 0 ? guess.amount : Math.min(width - 1, 2));
  let debit = $state(Math.max(0, guess.debit));
  let credit = $state(Math.max(0, guess.credit));
  let negativeIs = $state<"expense" | "income">("expense");
  let note = $state(guess.note);
  let category = $state(guess.category);
  let decimalComma = $state(false);
  let accountId = $state(store.accounts[0]?.id ?? "");
  let currency = $state(store.accounts[0]?.currency ?? store.home);
  let rateText = $state("");
  let expenseCategoryId = $state(
    store.categories.find((c) => c.key === "other")?.id ?? store.categories[0]?.id ?? "",
  );
  let incomeCategoryId = $state(
    store.categories.find((c) => c.key === "otherIncome")?.id ??
      store.categories.find((c) => c.kind === "income")?.id ??
      "",
  );
  let skipDuplicates = $state(true);

  const samples = $derived(rows.slice(hasHeader ? 1 : 0, 30).map((r) => r[date] ?? ""));
  // Guessed from the file, and the user can still change it.
  let dateFormat = $derived<DateFormat>(detectDateFormat(samples) ?? "YYYY-MM-DD");

  const header = $derived(
    Array.from({ length: width }, (_, i) => (hasHeader && rows[0]?.[i]?.trim()) || `#${i + 1}`),
  );
  const rate = $derived(currency === store.home ? 1 : parseRate(rateText));
  const mapping = $derived<CsvMapping>({
    hasHeader,
    date,
    dateFormat,
    amount: twoColumns ? -1 : amount,
    debit: twoColumns ? debit : -1,
    credit: twoColumns ? credit : -1,
    negativeIs,
    note,
    category,
    decimalComma,
    accountId,
    currency,
    rateToHome: rate ?? 1,
    expenseCategoryId,
    incomeCategoryId,
  });
  const mapped = $derived(mapRows(rows, mapping, store.categories, store.home));
  const existing = $derived(new Set(store.txns.map(duplicateKey)));
  const ready = $derived(
    mapped.flatMap((r) =>
      r.txn && !(skipDuplicates && existing.has(duplicateKey(r.txn))) ? [r.txn] : [],
    ),
  );
  const problems = $derived(mapped.filter((r) => r.error));
  const duplicates = $derived(
    skipDuplicates ? mapped.filter((r) => r.txn && existing.has(duplicateKey(r.txn))).length : 0,
  );
  const preview = $derived(ready.slice(0, 5));

  async function go() {
    const n = await store.importTxns(ready);
    store.notify(t("imp.done", { n }));
    dialog.close();
  }
  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="imp-title">
  <div class="body">
    <header>
      <h2 id="imp-title">{t("imp.title")}</h2>
      <button class="btn ghost small" onclick={() => dialog.close()} aria-label={t("form.close")}>
        ✕
      </button>
    </header>
    <p class="muted small">{t("imp.rows", { n: rows.length })}</p>

    <label class="check">
      <input type="checkbox" bind:checked={hasHeader} />
      {t("imp.hasHeader")}
    </label>

    <div class="grid">
      <label class="field">
        <span>{t("imp.date")}</span>
        <select bind:value={date}>
          {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("imp.dateFormat")}</span>
        <select bind:value={dateFormat}>
          {#each DATE_FORMATS as f (f)}<option value={f}>{f}</option>{/each}
        </select>
      </label>
    </div>

    <label class="check">
      <input type="checkbox" bind:checked={twoColumns} />
      {t("imp.twoColumns")}
    </label>
    <div class="grid">
      {#if twoColumns}
        <label class="field">
          <span>{t("imp.debit")}</span>
          <select bind:value={debit}>
            {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
          </select>
        </label>
        <label class="field">
          <span>{t("imp.credit")}</span>
          <select bind:value={credit}>
            {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
          </select>
        </label>
      {:else}
        <label class="field">
          <span>{t("imp.amount")}</span>
          <select bind:value={amount}>
            {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
          </select>
        </label>
        <label class="field">
          <span>{t("imp.negativeIs")}</span>
          <select bind:value={negativeIs}>
            <option value="expense">{t("type.expense")}</option>
            <option value="income">{t("type.income")}</option>
          </select>
        </label>
      {/if}
      <label class="field">
        <span>{t("imp.note")}</span>
        <select bind:value={note}>
          <option value={-1}>{t("imp.none")}</option>
          {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("imp.category")}</span>
        <select bind:value={category}>
          <option value={-1}>{t("imp.none")}</option>
          {#each header as h, i (i)}<option value={i}>{h}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("imp.account")}</span>
        <select bind:value={accountId}>
          {#each store.accounts as a (a.id)}<option value={a.id}>{store.label(a)}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("form.currency")}</span>
        <select bind:value={currency}>
          {#each [...COMMON_CURRENCIES, ...ALL_CURRENCIES] as c (c)}<option value={c}>
              {c}
            </option>{/each}
        </select>
      </label>
      {#if currency !== store.home}
        <label class="field">
          <span>{t("form.rate", { cur: currency, home: store.home })}</span>
          <input bind:value={rateText} inputmode="decimal" />
        </label>
      {/if}
      <label class="field">
        <span>{t("imp.expenseCategory")}</span>
        <select bind:value={expenseCategoryId}>
          {#each store.categories.filter((c) => c.kind === "expense") as c (c.id)}<option
              value={c.id}
            >
              {c.emoji}
              {store.label(c)}
            </option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t("imp.incomeCategory")}</span>
        <select bind:value={incomeCategoryId}>
          {#each store.categories.filter((c) => c.kind === "income") as c (c.id)}<option
              value={c.id}
            >
              {c.emoji}
              {store.label(c)}
            </option>{/each}
        </select>
      </label>
    </div>
    <label class="check">
      <input type="checkbox" bind:checked={decimalComma} />
      {t("imp.decimalComma")}
    </label>
    <label class="check">
      <input type="checkbox" bind:checked={skipDuplicates} />
      {t("imp.skipDuplicates")}
    </label>

    <div class="result" aria-live="polite">
      <strong class="ok">✓ {t("imp.ready", { n: ready.length })}</strong>
      {#if duplicates}<span class="muted">· {t("imp.duplicates", { n: duplicates })}</span>{/if}
      {#if problems.length}<span class="warn">
          · ⚠️ {t("imp.problems", { n: problems.length })}
        </span>{/if}
    </div>
    {#if preview.length}
      <table>
        <tbody>
          {#each preview as p, i (i)}
            <tr>
              <td class="num">{p.date}</td>
              <td>{store.categoryById.get(p.categoryId)?.emoji} {p.note ?? ""}</td>
              <td class="num right" class:income={p.type === "income"}>
                {p.type === "income" ? "+" : "−"}{formatMoney(p.amount, p.currency, store.locale)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    {#if problems.length}
      <details>
        <summary class="muted">{t("imp.problems", { n: problems.length })}</summary>
        <ul class="small">
          {#each problems.slice(0, 20) as p (p.line)}<li>
              {t("imp.line", { line: p.line, error: p.error ?? "" })}
            </li>{/each}
        </ul>
      </details>
    {/if}

    <footer>
      <button class="btn" onclick={() => dialog.close()}>{t("form.cancel")}</button>
      <button class="btn primary" onclick={go} disabled={!ready.length || rate === null}>
        {t("imp.go")} ({ready.length})
      </button>
    </footer>
  </div>
</dialog>

<style>
  dialog {
    width: min(720px, calc(100vw - 1.5rem));
    max-height: calc(100dvh - 1.5rem);
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    padding: 0;
  }
  dialog::backdrop {
    background: rgba(10, 12, 14, 0.45);
  }
  .body {
    display: grid;
    gap: 0.7rem;
    padding: 1.2rem;
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  header h2 {
    flex: 1;
  }
  footer {
    justify-content: flex-end;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 0.6rem;
  }
  .small {
    font-size: 0.88rem;
    margin: 0;
  }
  .result {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    padding: 0.6rem 0.8rem;
    border-radius: 10px;
    background: var(--surface-2);
  }
  .ok {
    color: var(--good-text);
  }
  .warn {
    color: var(--warn-text);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
  }
  td {
    padding: 0.3rem 0.4rem;
    border-bottom: 1px solid var(--border);
  }
  .right {
    text-align: right;
  }
  .income {
    color: var(--income);
  }
</style>
