<script lang="ts">
  import { store } from "../../lib/store.svelte";
  import { formatMoney } from "../../lib/money";
  import { niceTicks } from "../../lib/chart";
  import { longDate } from "../../lib/format";

  let {
    month,
    cumulative,
    budget,
    lastDay,
  }: {
    month: string;
    /** Running total per day of the month. */
    cumulative: number[];
    /** Total monthly budget, 0 for none. */
    budget: number;
    /** The last day to draw (today for the current month). */
    lastDay: number;
  } = $props();

  const t = $derived(store.t);
  const H = 220;
  const pad = { top: 16, right: 18, bottom: 28, left: 56 };
  let width = $state(600);
  let hover = $state<number | null>(null);

  const days = $derived(cumulative.length);
  const shown = $derived(cumulative.slice(0, lastDay));
  const ticks = $derived(niceTicks(Math.max(budget, shown.at(-1) ?? 0, 1)));
  const top = $derived(ticks.at(-1) ?? 1);
  const plotW = $derived(Math.max(10, width - pad.left - pad.right));
  const plotH = H - pad.top - pad.bottom;
  const x = (day: number) => pad.left + ((day - 1) / Math.max(1, days - 1)) * plotW;
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const line = $derived(
    shown.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(""),
  );
  const area = $derived(shown.length ? `${line}L${x(shown.length)},${y(0)}L${x(1)},${y(0)}Z` : "");
  const xTicks = $derived(
    [1, 8, 15, 22, days].filter((d, i, a) => d <= days && a.indexOf(d) === i),
  );
  const compact = (v: number) => formatMoney(v, store.home, store.locale, { compact: true });
  const money = (v: number) => formatMoney(v, store.home, store.locale);
  const dayDate = (d: number) => `${month}-${String(d).padStart(2, "0")}`;

  function move(e: PointerEvent) {
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const day = Math.round(((e.clientX - rect.left) / plotW) * (days - 1)) + 1;
    hover = Math.min(Math.max(day, 1), shown.length) || null;
  }
</script>

<div class="wrap" bind:clientWidth={width}>
  <svg
    {width}
    height={H}
    role="img"
    aria-label={t("ov.chartDaily", { spent: money(shown.at(-1) ?? 0), day: shown.length, days })}
  >
    {#each ticks as v (v)}
      <line class="grid" x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} />
      <text class="tick" x={pad.left - 8} y={y(v)} dy="0.32em" text-anchor="end">{compact(v)}</text>
    {/each}
    <line class="axis" x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} />
    {#each xTicks as d (d)}
      <text class="tick" x={x(d)} y={H - 8} text-anchor="middle">{d}</text>
    {/each}

    {#if area}<path class="area" d={area} />{/if}
    {#if budget > 0}
      <line class="ref" x1={pad.left} x2={width - pad.right} y1={y(budget)} y2={y(budget)} />
      <text class="ref-label" x={width - pad.right} y={y(budget) - 6} text-anchor="end">
        {t("ov.budget")}
        {compact(budget)}
      </text>
    {/if}
    {#if line}<path class="line" d={line} />{/if}
    {#if shown.length}
      <circle class="end" cx={x(shown.length)} cy={y(shown.at(-1) ?? 0)} r="4.5" />
    {/if}

    <!-- Hover layer: the whole plot is the target, not just the thin line. -->
    <rect
      class="hit"
      x={pad.left}
      y={pad.top}
      width={plotW}
      height={plotH}
      aria-hidden="true"
      onpointermove={move}
      onpointerleave={() => (hover = null)}
    />
    {#if hover}
      <line class="cross" x1={x(hover)} x2={x(hover)} y1={pad.top} y2={y(0)} />
      <circle class="end" cx={x(hover)} cy={y(shown[hover - 1] ?? 0)} r="5" />
    {/if}
  </svg>
  {#if hover}
    <div
      class="tip"
      style:left="{Math.min(x(hover), width - 170)}px"
      style:top="{Math.max(0, y(shown[hover - 1] ?? 0) - 64)}px"
    >
      <div class="muted">{longDate(dayDate(hover), t)}</div>
      <div>
        <strong class="num">{money(shown[hover - 1] ?? 0)}</strong>
        <span class="muted">{t("ov.spentSoFar")}</span>
      </div>
    </div>
  {/if}
  <table class="sr-only">
    <thead><tr><th>{t("form.date")}</th><th>{t("ov.spentSoFar")}</th></tr></thead>
    <tbody>
      {#each shown as v, i (i)}<tr><td>{dayDate(i + 1)}</td><td>{money(v)}</td></tr>{/each}
    </tbody>
  </table>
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
    touch-action: pan-y;
    cursor: crosshair;
  }
  .grid {
    stroke: var(--grid);
    stroke-width: 1;
  }
  .axis {
    stroke: var(--axis);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-2);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .area {
    fill: var(--brand);
    opacity: 0.1;
  }
  .line {
    fill: none;
    stroke: var(--brand);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .end {
    fill: var(--brand);
    stroke: var(--surface);
    stroke-width: 2;
  }
  .ref {
    stroke: var(--text-2);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
  .ref-label {
    fill: var(--text-2);
    font-size: 11.5px;
    font-weight: 600;
  }
  .hit {
    fill: transparent;
  }
  .cross {
    stroke: var(--axis);
    stroke-width: 1;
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
