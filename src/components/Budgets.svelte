<script lang="ts">
  import { store } from "../lib/store.svelte";
  import { budgetLevel, budgetLines, summarizeMonth } from "../lib/stats";
  import { monthOf, today } from "../lib/dates";
  import { currencyDecimals, formatMoney, minorToInput, parseAmount } from "../lib/money";
  import { monthName } from "../lib/format";
  import type { Category } from "../lib/types";

  const t = $derived(store.t);
  const month = monthOf(today());
  const summary = $derived(summarizeMonth(store.txns, month, store.home));
  const lines = $derived(budgetLines(store.categories, summary));
  const total = $derived(lines.reduce((s, l) => s + l.budget, 0));
  const spent = $derived(lines.filter((l) => l.budget > 0).reduce((s, l) => s + l.spent, 0));
  const dec = $derived(currencyDecimals(store.home));
  const money = (v: number) => formatMoney(v, store.home, store.locale);

  async function setBudget(c: Category, text: string) {
    const v = text.trim() === "" ? 0 : parseAmount(text, dec);
    if (v === null) return;
    const next = { ...c };
    if (v > 0) next.budgetMinor = v;
    else delete next.budgetMinor;
    if (next.budgetMinor !== c.budgetMinor) await store.saveCategory(next);
  }
  const STATUS = { none: "", ok: "✓", warn: "⚠️", over: "⛔" } as const;
</script>

<section class="card">
  <h1>{t("bud.title")} · {monthName(month, t)}</h1>
  <p class="muted">{t("bud.help")}</p>

  {#if total > 0}
    {@const level = budgetLevel(spent, total)}
    <div class="line total">
      <div class="head">
        <strong>{t("bud.total")}</strong>
        <span class="num">{t("bud.of", { spent: money(spent), budget: money(total) })}</span>
      </div>
      <div class="bar">
        <span class="fill {level}" style:width="{Math.min(100, (spent / total) * 100)}%"></span>
      </div>
    </div>
  {/if}

  <ul>
    {#each lines as l (l.category.id)}
      <li class="line">
        <div class="head">
          <span class="name">
            <span aria-hidden="true">{l.category.emoji}</span>
            {store.label(l.category)}
          </span>
          {#if l.level === "warn" || l.level === "over"}
            <span class="status {l.level}">
              <span aria-hidden="true">{STATUS[l.level]}</span>
              {l.level === "over" ? t("bud.over") : t("bud.warn")}
            </span>
          {/if}
          <label class="budget">
            <span class="sr-only">{t("bud.input", { name: store.label(l.category) })}</span>
            <input
              inputmode="decimal"
              placeholder={t("bud.none")}
              value={l.budget ? minorToInput(l.budget, dec) : ""}
              onchange={(e) => setBudget(l.category, e.currentTarget.value)}
            />
          </label>
        </div>
        {#if l.budget > 0}
          <div
            class="bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(l.ratio * 100)}
            aria-label={store.label(l.category)}
          >
            <span class="fill {l.level}" style:width="{Math.min(100, l.ratio * 100)}%"></span>
          </div>
          <div class="muted small num">
            {t("bud.of", { spent: money(l.spent), budget: money(l.budget) })} · {Math.round(
              l.ratio * 100,
            )}%
          </div>
        {:else if l.spent > 0}
          <div class="muted small num">{money(l.spent)}</div>
        {/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  h1 {
    font-size: 1.3rem;
  }
  p {
    margin: 0.3rem 0 1rem;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .line {
    display: grid;
    gap: 0.35rem;
    padding: 0.8rem 0;
    border-top: 1px solid var(--border);
  }
  .total {
    border-top: 0;
    padding-top: 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .name {
    font-weight: 600;
    flex: 1;
  }
  .total .head strong {
    flex: 1;
  }
  .budget input {
    width: 9.5rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .status {
    font-size: 0.85rem;
    font-weight: 600;
  }
  .status.warn {
    color: var(--warn-text);
  }
  .status.over {
    color: var(--bad-text);
  }
  .bar {
    height: 10px;
    border-radius: 5px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 5px;
    background: var(--good);
  }
  .fill.warn {
    background: var(--warn);
  }
  .fill.over {
    background: var(--bad);
  }
  .small {
    font-size: 0.85rem;
  }
</style>
