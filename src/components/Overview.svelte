<script lang="ts">
  import { store } from "../lib/store.svelte";
  import { budgetLines, balances, cumulative, monthlyTotals, summarizeMonth } from "../lib/stats";
  import { monthOf, parts, shiftMonth, today } from "../lib/dates";
  import { formatMoney } from "../lib/money";
  import { percentChange } from "../lib/chart";
  import { monthName } from "../lib/format";
  import { filterTxns } from "../lib/filter";
  import CategoryBars from "./charts/CategoryBars.svelte";
  import DailyChart from "./charts/DailyChart.svelte";
  import MonthBars from "./charts/MonthBars.svelte";
  import TxnRow from "./TxnRow.svelte";
  import type { Txn } from "../lib/types";

  let { onedit }: { onedit: (t: Txn) => void } = $props();

  const t = $derived(store.t);
  const now = today();
  let month = $state(monthOf(now));

  const summary = $derived(summarizeMonth(store.txns, month, store.home));
  const previous = $derived(summarizeMonth(store.txns, shiftMonth(month, -1), store.home));
  const lines = $derived(budgetLines(store.categories, summary));
  const totalBudget = $derived(lines.reduce((s, l) => s + l.budget, 0));
  const budgetedSpent = $derived(
    lines.filter((l) => l.budget > 0).reduce((s, l) => s + l.spent, 0),
  );
  const left = $derived(totalBudget - budgetedSpent);
  const alerts = $derived(lines.filter((l) => l.level === "warn" || l.level === "over"));
  const isCurrent = $derived(month === monthOf(now));
  const lastDay = $derived(isCurrent ? parts(now)[2] : summary.daily.length);
  // Halfway through a month, compare with the same days of last month, not the whole of it.
  const previousSoFar = $derived(
    isCurrent ? previous.daily.slice(0, lastDay).reduce((s, v) => s + v, 0) : previous.expense,
  );
  const change = $derived(percentChange(summary.expense, previousSoFar));
  // Six months that include the selected one, ending no later than this month.
  const windowEnd = $derived(
    shiftMonth(month, 2) > monthOf(now) ? monthOf(now) : shiftMonth(month, 2),
  );
  const months = $derived(monthlyTotals(store.txns, windowEnd, 6, store.home));
  const accountBalances = $derived(balances(store.txns));
  const recent = $derived(
    filterTxns(store.txns, { from: `${month}-01`, to: `${month}-31` }, store.home).slice(0, 5),
  );
  const money = (v: number) => formatMoney(v, store.home, store.locale);
</script>

<div class="month-nav">
  <button
    class="btn ghost"
    onclick={() => (month = shiftMonth(month, -1))}
    aria-label={t("ov.prev")}
  >
    ‹
  </button>
  <h1 aria-live="polite">{monthName(month, t)}</h1>
  <button
    class="btn ghost"
    onclick={() => (month = shiftMonth(month, 1))}
    aria-label={t("ov.next")}
    disabled={isCurrent}
  >
    ›
  </button>
</div>

<section class="tiles">
  <div class="card tile">
    <div class="label">{t("ov.spent")}</div>
    <div class="big">{money(summary.expense)}</div>
    {#if change !== null}
      <div class="delta" class:up={change > 0} class:down={change < 0}>
        <span aria-hidden="true">{change > 0 ? "▲" : change < 0 ? "▼" : "•"}</span>
        {t(isCurrent ? "ov.vsLastSoFar" : "ov.vsLast", {
          change: `${change > 0 ? "+" : ""}${change}%`,
        })}
      </div>
    {/if}
  </div>
  <div class="card tile">
    <div class="label">{t("ov.income")}</div>
    <div class="big income">{money(summary.income)}</div>
  </div>
  <div class="card tile">
    {#if totalBudget > 0}
      <div class="label">{left >= 0 ? t("ov.left") : t("ov.over")}</div>
      <div class="big" class:bad={left < 0}>{money(Math.abs(left))}</div>
      <div class="meter" aria-hidden="true">
        <span
          class="meter-fill"
          class:warn={budgetedSpent / totalBudget >= 0.8}
          class:over={budgetedSpent >= totalBudget}
          style:width="{Math.min(100, (budgetedSpent / totalBudget) * 100)}%"
        ></span>
      </div>
      <div class="muted small">
        {t("bud.of", { spent: money(budgetedSpent), budget: money(totalBudget) })}
      </div>
    {:else}
      <div class="label">{t("ov.left")}</div>
      <a class="muted" href="#/budgets">{t("ov.noBudget")} →</a>
    {/if}
  </div>
</section>

{#if summary.count === 0}
  <p class="card muted empty">{t("ov.empty")}</p>
{:else}
  <div class="grid">
    <section class="card">
      <h2>{t("ov.where")}</h2>
      <div class="body"><CategoryBars byCategory={summary.byCategory} /></div>
    </section>
    <section class="card">
      <h2>{t("ov.daily")}</h2>
      <div class="body">
        <DailyChart {month} cumulative={cumulative(summary.daily)} budget={totalBudget} {lastDay} />
      </div>
    </section>
  </div>
{/if}

<div class="grid">
  <section class="card">
    <h2>{t("ov.months")}</h2>
    <div class="body"><MonthBars rows={months} selected={month} onpick={(m) => (month = m)} /></div>
  </section>
  <section class="card side">
    {#if alerts.length}
      <h2>{t("ov.alerts")}</h2>
      <ul class="alerts">
        {#each alerts as a (a.category.id)}
          <li class={a.level}>
            <span class="status" aria-hidden="true">{a.level === "over" ? "⛔" : "⚠️"}</span>
            <span class="grow">
              <strong>{a.category.emoji} {store.label(a.category)}</strong>
              <span class="muted small">
                {a.level === "over" ? t("bud.over") : t("bud.warn")} · {Math.round(a.ratio * 100)}%
              </span>
            </span>
            <span class="num small">
              {t("bud.of", { spent: money(a.spent), budget: money(a.budget) })}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
    <h2>{t("ov.accounts")}</h2>
    <ul class="accounts">
      {#each store.accounts as a (a.id)}
        <li>
          <span>{store.label(a)}</span>
          <span class="num" class:bad={(accountBalances.get(a.id) ?? 0) < 0}>
            {formatMoney(accountBalances.get(a.id) ?? 0, a.currency, store.locale)}
          </span>
        </li>
      {/each}
    </ul>
  </section>
</div>

{#if recent.length}
  <section class="card">
    <h2><a href="#/transactions">{t("nav.transactions")} →</a></h2>
    <ul class="recent">
      {#each recent as txn (txn.id)}
        <TxnRow {txn} {onedit} showDate />
      {/each}
    </ul>
  </section>
{/if}

<style>
  .month-nav {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .month-nav h1 {
    font-size: 1.45rem;
    min-width: 12ch;
    text-align: center;
  }
  .month-nav .btn {
    font-size: 1.5rem;
    width: 44px;
    padding: 0;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }
  .tile {
    display: grid;
    gap: 0.2rem;
    align-content: start;
  }
  .big {
    font-size: 1.65rem;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .income {
    color: var(--income);
  }
  .bad {
    color: var(--bad-text);
  }
  .delta {
    font-size: 0.88rem;
    color: var(--text-2);
  }
  .delta.up {
    color: var(--bad-text);
  }
  .delta.down {
    color: var(--good-text);
  }
  .meter {
    height: 8px;
    border-radius: 4px;
    background: var(--surface-2);
    overflow: hidden;
    margin-top: 0.3rem;
  }
  .meter-fill {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: var(--good);
  }
  .meter-fill.warn {
    background: var(--warn);
  }
  .meter-fill.over {
    background: var(--bad);
  }
  .small {
    font-size: 0.85rem;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1rem;
  }
  .body {
    margin-top: 0.9rem;
  }
  .empty {
    text-align: center;
    padding: 2rem;
  }
  .side {
    display: grid;
    gap: 0.6rem;
    align-content: start;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .alerts li {
    display: flex;
    gap: 0.6rem;
    align-items: center;
    padding: 0.5rem 0.6rem;
    border-radius: 10px;
    background: var(--surface-2);
    margin-bottom: 0.4rem;
  }
  .alerts .grow {
    flex: 1;
    display: grid;
  }
  .alerts li.over {
    box-shadow: inset 3px 0 0 var(--bad);
  }
  .alerts li.warn {
    box-shadow: inset 3px 0 0 var(--warn);
  }
  .accounts li {
    display: flex;
    justify-content: space-between;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--border);
  }
  .accounts li:last-child {
    border-bottom: 0;
  }
  .recent {
    margin-top: 0.5rem;
  }
  h2 a {
    color: inherit;
    text-decoration: none;
  }
  @media (max-width: 860px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 620px) {
    .tiles {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
    .tiles .tile:first-child {
      grid-column: 1 / -1;
    }
    .big {
      font-size: 1.35rem;
    }
  }
</style>
