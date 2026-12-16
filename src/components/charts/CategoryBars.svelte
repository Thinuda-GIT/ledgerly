<script lang="ts">
  import { store } from "../../lib/store.svelte";
  import { formatMoney } from "../../lib/money";
  import { topWithOthers } from "../../lib/chart";
  import { seriesStyle } from "../../lib/format";
  import { DARK_STEP } from "../../lib/defaults";

  let { byCategory }: { byCategory: Map<string, number> } = $props();

  const t = $derived(store.t);
  const total = $derived([...byCategory.values()].reduce((a, b) => a + b, 0));
  const folded = $derived(topWithOthers([...byCategory.entries()], 6));
  const rows = $derived([
    ...folded.top.map(([id, value]) => {
      const c = store.categoryById.get(id);
      return {
        id,
        value,
        name: store.label(c),
        emoji: c?.emoji ?? "",
        color: c?.color ?? "#8a8f98",
      };
    }),
    ...(folded.others
      ? [{ id: "others", value: folded.others, name: t("ov.others"), emoji: "", color: "#8a8f98" }]
      : []),
  ]);
  const max = $derived(Math.max(1, ...rows.map((r) => r.value)));
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const money = (v: number) => formatMoney(v, store.home, store.locale);
</script>

<ul
  class="bars"
  aria-label={t("ov.chartDonut", {
    list: rows.map((r) => `${r.name} ${money(r.value)}`).join(", "),
  })}
>
  {#each rows as r (r.id)}
    <li
      data-series
      style={seriesStyle(r.color, DARK_STEP)}
      title="{r.name}: {money(r.value)} ({pct(r.value)}%)"
    >
      <span class="name"><span aria-hidden="true">{r.emoji}</span> {r.name}</span>
      <span class="track" aria-hidden="true">
        <span class="fill" style:width="{Math.max(1.5, (r.value / max) * 100)}%"></span>
      </span>
      <span class="value num">{money(r.value)}</span>
      <span class="share num muted">{pct(r.value)}%</span>
    </li>
  {/each}
</ul>

<style>
  .bars {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.55rem;
  }
  li {
    display: grid;
    grid-template-columns: minmax(7rem, 11rem) 1fr auto 3rem;
    align-items: center;
    gap: 0.7rem;
    font-size: 0.93rem;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .track {
    height: 12px;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--c);
    border-radius: 0 4px 4px 0;
  }
  .value {
    text-align: right;
    font-weight: 600;
  }
  .share {
    text-align: right;
    font-size: 0.85rem;
  }
  @media (max-width: 520px) {
    li {
      grid-template-columns: minmax(0, 1fr) auto 2.6rem;
      row-gap: 0.2rem;
    }
    .track {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
</style>
