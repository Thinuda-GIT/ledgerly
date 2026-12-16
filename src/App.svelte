<script lang="ts">
  import { onMount } from "svelte";
  import { store } from "./lib/store.svelte";
  import Overview from "./components/Overview.svelte";
  import Transactions from "./components/Transactions.svelte";
  import Budgets from "./components/Budgets.svelte";
  import Settings from "./components/Settings.svelte";
  import TxnForm from "./components/TxnForm.svelte";
  import Toast from "./components/Toast.svelte";
  import Welcome from "./components/Welcome.svelte";
  import type { Txn } from "./lib/types";

  const PAGES = ["overview", "transactions", "budgets", "settings"] as const;
  type Page = (typeof PAGES)[number];
  const ICONS: Record<Page, string> = {
    overview: "M4 13h4v7H4zM10 4h4v16h-4zM16 9h4v11h-4z",
    transactions: "M4 6h16M4 12h16M4 18h10",
    budgets: "M12 3a9 9 0 1 0 9 9h-9z M14 2.5V10h7.5A8 8 0 0 0 14 2.5z",
    settings:
      "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4z",
  };

  const pageFromHash = (): Page => {
    const h = location.hash.replace(/^#\/?/, "") as Page;
    return PAGES.includes(h) ? h : "overview";
  };

  let page = $state<Page>(pageFromHash());
  let editing = $state<Txn | null>(null);
  let formOpen = $state(false);
  const t = $derived(store.t);

  function openNew() {
    editing = null;
    formOpen = true;
  }
  function openEdit(txn: Txn) {
    editing = txn;
    formOpen = true;
  }

  onMount(() => {
    void store.init();
    const onHash = () => (page = pageFromHash());
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable]");
      if (typing || e.metaKey || e.ctrlKey || e.altKey || formOpen) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        openNew();
      } else if (e.key === "/") {
        e.preventDefault();
        location.hash = "#/transactions";
        setTimeout(() => document.getElementById("search")?.focus(), 0);
      }
    };
    addEventListener("hashchange", onHash);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("hashchange", onHash);
      removeEventListener("keydown", onKey);
    };
  });

  $effect(() => {
    const theme = store.settings.theme;
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  });
  $effect(() => {
    document.documentElement.lang = store.settings.language;
  });
</script>

<div class="shell">
  <header class="top">
    <a class="brand" href="#/overview" aria-label="ledgerly">
      <img src="./icon.svg" alt="" width="32" height="32" />
      <span>ledgerly</span>
    </a>
    <nav aria-label={t("nav.main")}>
      {#each PAGES as p (p)}
        <a href="#/{p}" aria-current={page === p ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[p]} /></svg>
          <span>{t(`nav.${p}`)}</span>
        </a>
      {/each}
    </nav>
    <button class="btn primary add-top" onclick={openNew} title={t("add.long")}>
      <span aria-hidden="true">＋</span>
      {t("add")}
    </button>
  </header>

  <main>
    {#if !store.persistent}
      <p class="card storage" role="alert">{t("msg.storage")}</p>
    {/if}
    {#if store.ready}
      {#if !store.settings.welcomed}
        <Welcome />
      {/if}
      {#if page === "overview"}
        <Overview onedit={openEdit} />
      {:else if page === "transactions"}
        <Transactions onedit={openEdit} />
      {:else if page === "budgets"}
        <Budgets />
      {:else}
        <Settings />
      {/if}
    {/if}
  </main>

  <footer class="muted">
    <span aria-hidden="true">🔒</span>
    {t("footer.offline")}
  </footer>
</div>

<button class="fab" onclick={openNew} aria-label={t("add.long")}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
</button>

{#if formOpen}
  <TxnForm txn={editing} onclose={() => (formOpen = false)} />
{/if}

<Toast />

<style>
  .shell {
    max-width: 1080px;
    margin: 0 auto;
    padding: 0 1rem calc(6rem + env(safe-area-inset-bottom));
  }
  .top {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.9rem 0;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    font-weight: 750;
    font-size: 1.2rem;
    color: var(--text);
    text-decoration: none;
    letter-spacing: -0.01em;
  }
  .brand img {
    border-radius: 8px;
  }
  nav {
    display: flex;
    gap: 0.25rem;
    margin-left: auto;
  }
  nav a {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.5rem 0.8rem;
    border-radius: 10px;
    color: var(--text-2);
    text-decoration: none;
    font-weight: 600;
    min-height: 44px;
  }
  nav a:hover {
    background: var(--surface-2);
    color: var(--text);
  }
  nav a[aria-current="page"] {
    background: var(--brand-soft);
    color: var(--brand-text);
  }
  nav svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }
  .storage {
    border-color: var(--warn);
  }
  footer {
    text-align: center;
    font-size: 0.85rem;
    padding: 2rem 0 0;
  }
  .fab {
    display: none;
  }

  @media (max-width: 760px) {
    .top {
      padding: 0.7rem 0;
    }
    .add-top {
      display: none;
    }
    nav {
      position: fixed;
      z-index: 20;
      left: 0;
      right: 0;
      bottom: 0;
      margin: 0;
      justify-content: space-around;
      padding: 0.35rem 0.5rem calc(0.35rem + env(safe-area-inset-bottom));
      background: var(--surface);
      border-top: 1px solid var(--border);
    }
    nav a {
      flex-direction: column;
      gap: 0.1rem;
      font-size: 0.72rem;
      padding: 0.35rem 0.5rem;
      flex: 1;
      text-align: center;
    }
    .fab {
      display: grid;
      place-items: center;
      position: fixed;
      z-index: 21;
      right: 1rem;
      bottom: calc(4.9rem + env(safe-area-inset-bottom));
      width: 60px;
      height: 60px;
      border-radius: 50%;
      border: none;
      background: var(--brand);
      color: var(--on-brand);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
      cursor: pointer;
    }
    .fab svg {
      width: 28px;
      height: 28px;
      stroke: currentColor;
      stroke-width: 2.5;
      stroke-linecap: round;
    }
  }
</style>
