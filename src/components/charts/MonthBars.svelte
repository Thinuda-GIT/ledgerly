<script lang="ts">
  import { store } from "../../lib/store.svelte";
  import { formatMoney } from "../../lib/money";
  import { niceTicks } from "../../lib/chart";
  import { monthName, shortMonth } from "../../lib/format";
  import type { MonthTotal } from "../../lib/stats";

  let {
    rows,
    selected,
    onpick,
  }: { rows: MonthTotal[]; selected: string; onpick: (month: string) => void } = $props();

  const t = $derived(store.t);
  const H = 200;
  const pad = { top: 22, right: 8, bottom: 26, left: 56 };
  let width = $state(400);
  let hover = $state<number | null>(null);

  const ticks = $derived(niceTicks(Math.max(1, ...rows.map((r) => r.expense))));
  const top = $derived(ticks.at(-1) ?? 1);
  const plotW = $derived(Math.max(10, width - pad.left - pad.right));
  const plotH = H - pad.top - pad.bottom;
  const band = $derived(plotW / Math.max(1, rows.length));
  const barW = $derived(Math.min(24, band * 0.6));
  const cx = (i: number) => pad.left + band * i + band / 2;
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const compact = (v: number) => formatMoney(v, store.home, store.locale, { compact: true });
  const money = (v: number) => formatMoney(v, store.home, store.locale);

  /** A column with a 4px rounded top and a square base. */
  function column(i: number, v: number): string {
    const x0 = cx(i) - barW / 2;
    const h = Math.max(0, y(0) - y(v));
    const r = Math.min(4, h, barW / 2);
    const yTop = y(0) - h;
    return `M${x0},${y(0)}V${yTop + r}Q${x0},${yTop} ${x0 + r},${yTop}H${x0 + barW - r}Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r}V${y(0)}Z`;
  }
  const sel = $derived(rows.findIndex((r) => r.month === selected));
</script>

<div class="wrap" bind:clientWidth={width}>
  <svg
    {width}
    height={H}
    role="img"
    aria-label={t("ov.chartMonths", {
      list: rows.map((r) => `${monthName(r.month, t)} ${money(r.expense)}`).join(", "),
    })}
  >
    {#each ticks as v (v)}
      <line class="grid" x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} />
      <text class="tick" x={pad.left - 8} y={y(v)} dy="0.32em" text-anchor="end">{compact(v)}</text>
    {/each}
    {#each rows as r, i (r.month)}
      <path class="bar" class:on={i === sel} d={column(i, r.expense)} />
      <text class="tick" class:strong={i === sel} x={cx(i)} y={H - 8} text-anchor="middle">
        {shortMonth(r.month, t)}
      </text>
      {#if i === sel && r.expense > 0}
        <text class="cap" x={cx(i)} y={y(r.expense) - 7} text-anchor="middle">
          {compact(r.expense)}
        </text>
      {/if}
      <!-- A hit area bigger than the bar, for pointer, keyboard and touch. -->
      <rect
        class="hit"
        x={cx(i) - band / 2}
        y={pad.top}
        width={band}
        height={plotH}
        role="button"
        tabindex="0"
        aria-label="{monthName(r.month, t)}: {money(r.expense)}"
        onpointerenter={() => (hover = i)}
        onpointerleave={() => (hover = null)}
        onfocus={() => (hover = i)}
        onblur={() => (hover = null)}
        onclick={() => onpick(r.month)}
        onkeydown={(e) =>
          (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onpick(r.month))}
      />
    {/each}
    <line class="axis" x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} />
  </svg>
  {#if hover !== null && rows[hover]}
    {@const r = rows[hover]!}
    <div
      class="tip"
      style:left="{Math.min(cx(hover), width - 180)}px"
      style:top="{Math.max(0, y(r.expense) - 70)}px"
    >
      <div><strong>{monthName(r.month, t)}</strong></div>
      <div>{t("ov.spent")}: <span class="num">{money(r.expense)}</span></div>
      <div class="muted">{t("ov.income")}: <span class="num">{money(r.income)}</span></div>
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
    width: 100%;
    min-width: 0;
    overflow: hidden;
  }
  svg {
    display: block;
    width: 100%;
  }
  .grid {
    stroke: var(--grid);
  }
  .axis {
    stroke: var(--axis);
  }
  .tick {
    fill: var(--text-2);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .tick.strong {
    fill: var(--text);
    font-weight: 700;
  }
  .cap {
    fill: var(--text);
    font-size: 11.5px;
    font-weight: 650;
  }
  .bar {
    fill: color-mix(in srgb, var(--brand) 38%, var(--surface));
  }
  .bar.on {
    fill: var(--brand);
  }
  .hit {
    fill: transparent;
    cursor: pointer;
    outline: none;
  }
  .hit:focus-visible {
    stroke: var(--focus);
    stroke-width: 2;
  }
  .tip {
    position: absolute;
    pointer-events: none;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.4rem 0.65rem;
    font-size: 0.85rem;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
    white-space: nowrap;
  }
</style>
