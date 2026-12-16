<script lang="ts">
  import { store } from "../lib/store.svelte";

  const t = $derived(store.t);
  const empty = $derived(store.txns.length === 0);
  let busy = $state(false);

  async function sample() {
    busy = true;
    await store.addSample();
    await store.updateSettings({ welcomed: true });
  }
</script>

<section class="card welcome" aria-labelledby="welcome-title">
  <div class="lock" aria-hidden="true">🔒</div>
  <div class="text">
    <h2 id="welcome-title">{t("privacy.title")}</h2>
    <p class="muted">{t("privacy.body")}</p>
    <div class="actions">
      <button class="btn primary" onclick={() => store.updateSettings({ welcomed: true })}>
        {t("welcome.dismiss")}
      </button>
      {#if empty}
        <button class="btn" onclick={sample} disabled={busy}>{t("welcome.sample")}</button>
      {/if}
    </div>
  </div>
</section>

<style>
  .welcome {
    display: flex;
    gap: 1rem;
    align-items: flex-start;
    border-color: var(--brand);
    background: linear-gradient(135deg, var(--brand-soft), var(--surface) 70%);
  }
  .lock {
    font-size: 1.8rem;
    line-height: 1;
  }
  p {
    margin: 0.35rem 0 0.8rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
