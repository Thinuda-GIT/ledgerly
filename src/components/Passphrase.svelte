<script lang="ts">
  import { onMount } from "svelte";
  import { store } from "../lib/store.svelte";

  let { mode, onclose }: { mode: "new" | "open"; onclose: (pw: string | null) => void } = $props();

  const t = $derived(store.t);
  let dialog: HTMLDialogElement;
  let value = $state("");
  let show = $state(false);
  let error = $state("");
  let result: string | null = null;

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (mode === "new" && value.length < 8) {
      error = t("set.passphraseShort");
      return;
    }
    if (!value) return;
    result = value;
    dialog.close();
  }
  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} onclose={() => onclose(result)} aria-labelledby="pw-title">
  <form onsubmit={submit}>
    <h2 id="pw-title">{mode === "new" ? t("set.passphraseNew") : t("set.passphraseOpen")}</h2>
    <label class="field">
      <span>{t("set.passphrase")}</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input
        type={show ? "text" : "password"}
        bind:value
        autocomplete={mode === "new" ? "new-password" : "current-password"}
        autofocus
        aria-describedby="pw-help"
      />
    </label>
    <label class="check">
      <input type="checkbox" bind:checked={show} />
      {t("set.showPassphrase")}
    </label>
    <p class="muted small" id="pw-help">{t("set.passphraseHelp")}</p>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <footer>
      <button type="button" class="btn" onclick={() => dialog.close()}>{t("form.cancel")}</button>
      <button type="submit" class="btn primary">OK</button>
    </footer>
  </form>
</dialog>

<style>
  dialog {
    width: min(440px, calc(100vw - 1.5rem));
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    padding: 0;
  }
  dialog::backdrop {
    background: rgba(10, 12, 14, 0.45);
  }
  form {
    display: grid;
    gap: 0.8rem;
    padding: 1.2rem;
  }
  .small {
    font-size: 0.88rem;
    margin: 0;
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
</style>
