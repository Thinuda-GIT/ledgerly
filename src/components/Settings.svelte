<script lang="ts">
  import { store } from "../lib/store.svelte";
  import { LANGUAGES } from "../i18n";
  import { COMMON_CURRENCIES, ALL_CURRENCIES } from "../lib/currencies";
  import { DARK_STEP, PALETTE } from "../lib/defaults";
  import { download, longDate, seriesStyle } from "../lib/format";
  import { formatMoney } from "../lib/money";
  import { today } from "../lib/dates";
  import {
    BackupError,
    decryptBackup,
    encryptBackup,
    isEncrypted,
    parseBackup,
  } from "../lib/backup";
  import Passphrase from "./Passphrase.svelte";
  import ImportCsv from "./ImportCsv.svelte";
  import type { Account, Category, CategoryKind, Language, Theme } from "../lib/types";

  const t = $derived(store.t);
  let busy = $state(false);
  let error = $state("");
  let fileInput: HTMLInputElement;
  let csvText = $state<string | null>(null);
  let ask = $state<null | { mode: "new" | "open"; resolve: (pw: string | null) => void }>(null);

  const passphrase = (mode: "new" | "open") =>
    new Promise<string | null>((resolve) => (ask = { mode, resolve }));

  const stamp = () => today();

  function exportCsv() {
    download(`ledgerly-${stamp()}.csv`, "\uFEFF" + store.csvText(), "text/csv;charset=utf-8");
  }
  function exportJson() {
    download(`ledgerly-backup-${stamp()}.json`, store.backupText(), "application/json");
  }
  async function exportEncrypted() {
    const pw = await passphrase("new");
    if (!pw) return;
    busy = true;
    try {
      download(
        `ledgerly-backup-${stamp()}.ledgerly`,
        await encryptBackup(store.backupText(), pw),
        "application/json",
      );
    } finally {
      busy = false;
    }
  }

  async function importFile(file: File) {
    error = "";
    const text = await file.text();
    try {
      if (isEncrypted(text)) {
        const pw = await passphrase("open");
        if (!pw) return;
        busy = true;
        await restore(await decryptBackup(text, pw));
      } else if (/^\s*\{/.test(text)) {
        await restore(text);
      } else if (text.includes(",") || text.includes(";") || text.includes("\t")) {
        csvText = text;
      } else {
        error = t("imp.unknown");
      }
    } catch (e) {
      error = e instanceof BackupError ? e.message : t("msg.error", { msg: String(e) });
    } finally {
      busy = false;
      fileInput.value = "";
    }
  }

  async function restore(text: string) {
    const data = parseBackup(text);
    const exported = (JSON.parse(text) as { exportedAt?: string }).exportedAt?.slice(0, 10) ?? "?";
    if (!confirm(t("set.restoreConfirm", { date: exported, n: data.txns.length }))) return;
    await store.replaceAll(data);
    store.notify(t("set.restored"));
  }

  async function clearAll() {
    if (!confirm(t("set.clearConfirm"))) return;
    await store.clearAll();
    store.notify(t("set.cleared"));
  }

  async function removeCategory(c: Category) {
    const n = store.usage(c.id);
    if (n) return alert(t("set.inUse", { name: store.label(c), n }));
    if (store.categories.filter((x) => x.kind === c.kind).length <= 1)
      return alert(t("set.lastOne"));
    if (confirm(`${t("set.delete", { name: store.label(c) })}?`)) await store.deleteCategory(c.id);
  }
  async function removeAccount(a: Account) {
    const n = store.usage(a.id);
    if (n) return alert(t("set.inUse", { name: store.label(a), n }));
    if (store.accounts.length <= 1) return alert(t("set.lastOne"));
    if (confirm(`${t("set.delete", { name: store.label(a) })}?`)) await store.deleteAccount(a.id);
  }
  const addCategory = (kind: CategoryKind) => store.saveCategory(store.newCategory(kind));
  const rename = <T extends Category | Account>(x: T, name: string) => ({
    ...x,
    name: name.trim(),
  });
  const version = __APP_VERSION__;
</script>

<h1 class="sr-only">{t("nav.settings")}</h1>

<section class="card">
  <h2>{t("set.general")}</h2>
  <div class="grid3">
    <label class="field">
      <span>{t("set.homeCurrency")}</span>
      <select
        value={store.home}
        onchange={(e) => store.updateSettings({ homeCurrency: e.currentTarget.value })}
      >
        {#each [...COMMON_CURRENCIES, ...ALL_CURRENCIES] as c (c)}<option value={c}>
            {c}
          </option>{/each}
      </select>
    </label>
    <label class="field">
      <span>{t("set.language")}</span>
      <select
        value={store.settings.language}
        onchange={(e) => store.updateSettings({ language: e.currentTarget.value as Language })}
      >
        {#each Object.entries(LANGUAGES) as [code, m] (code)}<option value={code}>
            {m.languageName}
          </option>{/each}
      </select>
    </label>
    <label class="field">
      <span>{t("set.theme")}</span>
      <select
        value={store.settings.theme}
        onchange={(e) => store.updateSettings({ theme: e.currentTarget.value as Theme })}
      >
        <option value="system">{t("theme.system")}</option>
        <option value="light">{t("theme.light")}</option>
        <option value="dark">{t("theme.dark")}</option>
      </select>
    </label>
  </div>
  <p class="muted small">{t("set.homeHelp")}</p>
</section>

<section class="card">
  <h2>{t("set.categories")}</h2>
  {#each ["expense", "income"] as const as kind (kind)}
    <h3 class="label sub">{t(`type.${kind}`)}</h3>
    <ul class="items">
      {#each store.categories.filter((c) => c.kind === kind) as c (c.id)}
        <li data-series style={seriesStyle(c.color, DARK_STEP)}>
          <input
            class="emoji"
            aria-label={t("set.emoji")}
            value={c.emoji}
            maxlength="4"
            onchange={(e) => store.saveCategory({ ...c, emoji: e.currentTarget.value || c.emoji })}
          />
          <input
            aria-label={t("set.name")}
            value={store.label(c)}
            onchange={(e) => store.saveCategory(rename(c, e.currentTarget.value))}
          />
          <select
            class="color"
            aria-label={t("set.color")}
            value={c.color}
            onchange={(e) => store.saveCategory({ ...c, color: e.currentTarget.value })}
          >
            {#each PALETTE.includes(c.color) ? PALETTE : [c.color, ...PALETTE] as p (p)}<option
                value={p}
                style:background={p}
              >
                ■ {p}
              </option>{/each}
          </select>
          <span class="dot" aria-hidden="true"></span>
          <button
            class="btn ghost small"
            onclick={() => removeCategory(c)}
            aria-label={t("set.delete", { name: store.label(c) })}
          >
            🗑
          </button>
        </li>
      {/each}
    </ul>
    <button class="btn small" onclick={() => addCategory(kind)}>＋ {t("set.addCategory")}</button>
  {/each}
</section>

<section class="card">
  <h2>{t("set.accounts")}</h2>
  <ul class="items">
    {#each store.accounts as a (a.id)}
      <li>
        <input
          aria-label={t("set.name")}
          value={store.label(a)}
          onchange={(e) => store.saveAccount(rename(a, e.currentTarget.value))}
        />
        <select
          class="cur"
          aria-label={t("form.currency")}
          value={a.currency}
          onchange={(e) => store.saveAccount({ ...a, currency: e.currentTarget.value })}
        >
          {#each [...COMMON_CURRENCIES, ...ALL_CURRENCIES] as c (c)}<option value={c}>
              {c}
            </option>{/each}
        </select>
        <button
          class="btn ghost small"
          onclick={() => removeAccount(a)}
          aria-label={t("set.delete", { name: store.label(a) })}
        >
          🗑
        </button>
      </li>
    {/each}
  </ul>
  <button class="btn small" onclick={() => store.saveAccount(store.newAccount())}>
    ＋ {t("set.addAccount")}
  </button>
</section>

<section class="card">
  <h2>{t("set.recurring")}</h2>
  {#if store.recurring.length === 0}
    <p class="muted">{t("set.noRecurring")}</p>
  {:else}
    <ul class="items">
      {#each store.recurring as r (r.id)}
        {@const c = store.categoryById.get(r.categoryId)}
        <li class="rule">
          <span class="grow">
            <strong>{r.note || store.label(c)}</strong>
            <span class="muted small">
              {formatMoney(r.amount, r.currency, store.locale)} · {t(`repeat.${r.frequency}`)} ·
              {r.active ? t("set.next", { date: longDate(r.nextDate, t) }) : t("set.paused")}
            </span>
          </span>
          <button class="btn small" onclick={() => store.setRecurringActive(r.id, !r.active)}>
            {r.active ? t("set.pause") : t("set.resume")}
          </button>
          <button
            class="btn small ghost danger"
            onclick={() => confirm(t("set.stopConfirm")) && store.deleteRecurring(r.id)}
          >
            {t("set.stop")}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<section class="card">
  <h2>{t("set.data")}</h2>
  <p class="muted small">🔒 {t("privacy.title")} {t("set.stats", { n: store.txns.length })}</p>
  <div class="buttons">
    <button class="btn" onclick={exportCsv}>{t("set.exportCsv")}</button>
    <button class="btn" onclick={exportJson}>{t("set.exportJson")}</button>
    <button class="btn" onclick={exportEncrypted} disabled={busy}>🔐 {t("set.exportEnc")}</button>
  </div>
  <div class="import">
    <label class="btn primary">
      {t("set.import")}
      <input
        bind:this={fileInput}
        type="file"
        accept=".json,.ledgerly,.csv,.txt,text/csv,application/json"
        class="sr-only"
        onchange={(e) => e.currentTarget.files?.[0] && importFile(e.currentTarget.files[0])}
      />
    </label>
    <span class="muted small">{t("set.importHelp")}</span>
  </div>
  {#if busy}<p class="muted" role="status">{t("set.working")}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <button class="btn danger clear" onclick={clearAll}>{t("set.clear")}</button>
</section>

<section class="card">
  <h2>{t("set.about")}</h2>
  <p class="muted small">
    ledgerly · {t("set.version", { v: version })} · MIT ·
    <a href="https://github.com/Thinuda-GIT/ledgerly" rel="noopener">{t("set.source")}</a>
  </p>
</section>

{#if ask}
  <Passphrase
    mode={ask.mode}
    onclose={(pw) => {
      ask?.resolve(pw);
      ask = null;
    }}
  />
{/if}

{#if csvText !== null}
  <ImportCsv text={csvText} onclose={() => (csvText = null)} />
{/if}

<style>
  section {
    display: grid;
    gap: 0.7rem;
  }
  .grid3 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.7rem;
  }
  .small {
    font-size: 0.88rem;
    margin: 0;
  }
  .sub {
    margin-top: 0.4rem;
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.45rem;
  }
  .items li {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .emoji {
    width: 3.4rem !important;
    text-align: center;
    font-size: 1.2rem;
  }
  .color {
    width: 7.5rem !important;
  }
  .cur {
    width: 6.5rem !important;
  }
  .rule .grow {
    flex: 1;
    display: grid;
  }
  .buttons,
  .import {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }
  .clear {
    justify-self: start;
    margin-top: 0.5rem;
  }
  @media (max-width: 520px) {
    .color {
      width: 4.2rem !important;
    }
  }
</style>
