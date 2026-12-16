<script lang="ts">
  import { store } from "../lib/store.svelte";
  import { filterTxns, groupByDate, type TxnFilter } from "../lib/filter";
  import { currencyDecimals, formatMoney, parseAmount } from "../lib/money";
  import { addDays, today } from "../lib/dates";
  import { longDate } from "../lib/format";
  import { homeAmount } from "../lib/stats";
  import TxnRow from "./TxnRow.svelte";
  import type { Txn, TxnType } from "../lib/types";

  let { onedit }: { onedit: (t: Txn) => void } = $props();

  const t = $derived(store.t);
  const PAGE = 150;
  let text = $state("");
  let from = $state("");
  let to = $state("");
  let type = $state<TxnType | "">("");
  let categoryId = $state("");
  let accountId = $state("");
  let minText = $state("");
  let maxText = $state("");
  let limit = $state(PAGE);

  const dec = $derived(currencyDecimals(store.home));
  const filter = $derived<TxnFilter>({
    text,
    from,
    to,
    type,
    categoryId,
    accountId,
    min: minText ? parseAmount(minText, dec) : null,
    max: maxText ? parseAmount(maxText, dec) : null,
  });
  const names = (x: Txn) =>
    `${store.label(store.categoryById.get(x.categoryId))} ${store.label(store.accountById.get(x.accountId))}`;
  const results = $derived(filterTxns(store.txns, filter, store.home, names));
  const groups = $derived(groupByDate(results.slice(0, limit)));
  const active = $derived(
    !!(text || from || to || type || categoryId || accountId || minText || maxText),
  );
  const now = today();
  const yesterday = addDays(now, -1);

  function dayTotal(txns: Txn[]): number {
    return txns.reduce(
      (s, x) =>
        s + (x.type === "income" ? 1 : x.type === "expense" ? -1 : 0) * homeAmount(x, store.home),
      0,
    );
  }
  function clear() {
    text = from = to = type = categoryId = accountId = minText = maxText = "";
  }
  $effect(() => {
    void filter;
    limit = PAGE;
  });
</script>

<h1 class="sr-only">{t("nav.transactions")}</h1>

<section class="card filters" aria-label={t("tx.searchLabel")}>
  <label class="field search">
    <span class="sr-only">{t("tx.searchLabel")}</span>
    <input id="search" type="search" bind:value={text} placeholder="🔍 {t('tx.search')}" />
  </label>
  <div class="row">
    <label class="field"><span>{t("tx.from")}</span><input type="date" bind:value={from} /></label>
    <label class="field"><span>{t("tx.to")}</span><input type="date" bind:value={to} /></label>
    <label class="field">
      <span>{t("form.type")}</span>
      <select bind:value={type}>
        <option value="">{t("tx.allTypes")}</option>
        <option value="expense">{t("type.expense")}</option>
        <option value="income">{t("type.income")}</option>
        <option value="transfer">{t("type.transfer")}</option>
      </select>
    </label>
    <label class="field">
      <span>{t("form.category")}</span>
      <select bind:value={categoryId}>
        <option value="">{t("tx.allCategories")}</option>
        {#each store.categories as c (c.id)}<option value={c.id}>
            {c.emoji}
            {store.label(c)}
          </option>{/each}
      </select>
    </label>
    <label class="field">
      <span>{t("form.account")}</span>
      <select bind:value={accountId}>
        <option value="">{t("tx.allAccounts")}</option>
        {#each store.accounts as a (a.id)}<option value={a.id}>{store.label(a)}</option>{/each}
      </select>
    </label>
    <label class="field small">
      <span>{t("tx.min")}</span><input bind:value={minText} inputmode="decimal" />
    </label>
    <label class="field small">
      <span>{t("tx.max")}</span><input bind:value={maxText} inputmode="decimal" />
    </label>
  </div>
  <div class="summary">
    <span class="muted" aria-live="polite">{t("tx.count", { n: results.length })}</span>
    {#if active}<button class="btn small ghost" onclick={clear}>{t("tx.clear")}</button>{/if}
  </div>
</section>

{#if results.length === 0}
  <p class="card muted empty">{t("tx.none")}</p>
{:else}
  <section class="card list">
    {#each groups as g (g.date)}
      {@const total = dayTotal(g.txns)}
      <h2 class="day">
        <span>{longDate(g.date, t, now, yesterday)}</span>
        <span class="num muted">
          {total > 0 ? "+" : total < 0 ? "−" : ""}{formatMoney(
            Math.abs(total),
            store.home,
            store.locale,
          )}
        </span>
      </h2>
      <ul>
        {#each g.txns as txn (txn.id)}<TxnRow {txn} {onedit} />{/each}
      </ul>
    {/each}
    {#if results.length > limit}
      <button class="btn more" onclick={() => (limit += PAGE * 2)}>
        {t("tx.more")} ({results.length - limit})
      </button>
    {/if}
  </section>
{/if}

<style>
  .filters {
    display: grid;
    gap: 0.7rem;
  }
  .search input {
    font-size: 1.05rem;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 0.6rem;
  }
  .summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 36px;
  }
  .empty {
    text-align: center;
    padding: 2rem;
  }
  .list {
    padding-top: 0.4rem;
  }
  ul {
    margin: 0;
    padding: 0;
  }
  .day {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
    font-weight: 650;
    color: var(--text-2);
    padding: 0.9rem 0.4rem 0.3rem;
    border-bottom: 1px solid var(--border);
    margin-bottom: 0.2rem;
  }
  .more {
    width: 100%;
    margin-top: 0.8rem;
  }
</style>
