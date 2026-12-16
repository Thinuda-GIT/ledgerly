<script lang="ts">
  import { store } from "../lib/store.svelte";
  import { formatMoney, toHome } from "../lib/money";
  import { longDate, seriesStyle } from "../lib/format";
  import { DARK_STEP } from "../lib/defaults";
  import type { Txn } from "../lib/types";

  let {
    txn,
    onedit,
    showDate = false,
  }: { txn: Txn; onedit: (t: Txn) => void; showDate?: boolean } = $props();

  const t = $derived(store.t);
  const cat = $derived(store.categoryById.get(txn.categoryId));
  const title = $derived(
    txn.type === "transfer"
      ? `${store.label(store.accountById.get(txn.accountId))} → ${store.label(store.accountById.get(txn.toAccountId ?? ""))}`
      : store.label(cat),
  );
  const sign = $derived(txn.type === "income" ? "+" : txn.type === "expense" ? "−" : "");
</script>

<li>
  <button class="row" onclick={() => onedit(txn)}>
    <span
      class="icon"
      data-series
      style={seriesStyle(cat?.color ?? "#8a8f98", DARK_STEP)}
      aria-hidden="true"
    >
      {txn.type === "transfer" ? "⇄" : (cat?.emoji ?? "•")}
    </span>
    <span class="main">
      <span class="title">{title}</span>
      <span class="sub muted">
        {#if showDate}{longDate(txn.date, t)} ·
        {/if}{txn.note ??
          (txn.type === "transfer"
            ? t("type.transfer")
            : store.label(store.accountById.get(txn.accountId)))}
        {#if txn.recurringId}<span class="badge" title={t("tx.repeats")}>↻</span>{/if}
      </span>
    </span>
    <span class="amount num" class:income={txn.type === "income"}>
      {sign}{formatMoney(txn.amount, txn.currency, store.locale)}
      {#if txn.currency !== store.home}
        <span class="sub muted">
          ≈ {formatMoney(
            toHome(txn.amount, txn.currency, txn.rateToHome, store.home),
            store.home,
            store.locale,
          )}
        </span>
      {/if}
    </span>
  </button>
</li>

<style>
  li {
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.55rem 0.4rem;
    border: 0;
    border-radius: 10px;
    background: none;
    text-align: left;
    cursor: pointer;
    min-height: 52px;
  }
  .row:hover {
    background: var(--surface-2);
  }
  .icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 12px;
    background: color-mix(in srgb, var(--c) 16%, var(--surface));
    font-size: 1.1rem;
  }
  .main {
    flex: 1;
    min-width: 0;
    display: grid;
  }
  .title {
    font-weight: 600;
  }
  .sub {
    font-size: 0.85rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .amount {
    display: grid;
    text-align: right;
    font-weight: 650;
  }
  .income {
    color: var(--income);
  }
  .badge {
    margin-left: 0.25rem;
  }
</style>
