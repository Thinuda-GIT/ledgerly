<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { store } from "../lib/store.svelte";
  import {
    currencyDecimals,
    formatMoney,
    minorToInput,
    parseAmount,
    parseRate,
    toHome,
  } from "../lib/money";
  import { today } from "../lib/dates";
  import { COMMON_CURRENCIES, ALL_CURRENCIES } from "../lib/currencies";
  import type { Frequency, Txn, TxnType } from "../lib/types";

  let { txn: initial, onclose }: { txn: Txn | null; onclose: () => void } = $props();
  // The form edits a copy of the transaction it was opened with.
  const txn = untrack(() => initial);

  const t = $derived(store.t);
  let dialog: HTMLDialogElement;
  let amountInput: HTMLInputElement;

  const firstExpense = store.categories.find((c) => c.kind === "expense")?.id ?? "";
  const firstIncome = store.categories.find((c) => c.kind === "income")?.id ?? "";

  let type = $state<TxnType>(txn?.type ?? "expense");
  let currency = $state(txn?.currency ?? store.accounts[0]?.currency ?? store.home);
  let amountText = $state(txn ? minorToInput(txn.amount, currencyDecimals(txn.currency)) : "");
  let rateText = $state(txn && txn.currency !== store.home ? String(txn.rateToHome) : "");
  let categoryId = $state(txn?.categoryId || firstExpense);
  let accountId = $state(txn?.accountId ?? store.accounts[0]?.id ?? "");
  let toAccountId = $state(
    txn?.toAccountId ?? store.accounts.find((a) => a.id !== accountId)?.id ?? "",
  );
  let date = $state(txn?.date ?? today());
  let note = $state(txn?.note ?? "");
  let repeat = $state<Frequency | "">("");
  let submitted = $state(false);

  const foreign = $derived(currency !== store.home);
  const amount = $derived(parseAmount(amountText, currencyDecimals(currency)));
  const rate = $derived(foreign ? parseRate(rateText) : 1);
  const kindCategories = $derived(
    store.categories.filter((c) => c.kind === (type === "income" ? "income" : "expense")),
  );
  const amountError = $derived(amount === null || amount <= 0 ? t("form.errAmount") : "");
  const rateError = $derived(
    foreign && rate === null ? t("form.errRate", { cur: currency, home: store.home }) : "",
  );
  const accountError = $derived(
    type === "transfer" && accountId === toAccountId ? t("form.errSameAccount") : "",
  );
  const preview = $derived(
    foreign && amount && rate
      ? formatMoney(toHome(amount, currency, rate, store.home), store.home, store.locale)
      : "",
  );

  // Keep the category in step with the type.
  $effect(() => {
    if (type !== "transfer" && !kindCategories.some((c) => c.id === categoryId)) {
      categoryId = type === "income" ? firstIncome : firstExpense;
    }
  });

  // Suggest the last rate used for a foreign currency.
  $effect(() => {
    if (foreign && !rateText) {
      const last = [...store.txns]
        .filter((x) => x.currency === currency)
        .sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (last) rateText = String(last.rateToHome);
    }
  });

  function pickAccount(id: string) {
    const prev = store.accountById.get(accountId);
    accountId = id;
    const acc = store.accountById.get(id);
    // Follow the account's currency unless the user chose another one.
    if (acc && (!prev || currency === prev.currency)) currency = acc.currency;
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    submitted = true;
    if (amountError || rateError || accountError || amount === null || rate === null) return;
    await store.saveTxn(
      {
        type,
        amount,
        currency,
        rateToHome: foreign ? rate : 1,
        categoryId: type === "transfer" ? "" : categoryId,
        accountId,
        ...(type === "transfer" ? { toAccountId } : {}),
        date,
        note: note.trim(),
        ...(txn?.recurringId ? { recurringId: txn.recurringId } : {}),
      },
      txn?.id,
      repeat || undefined,
    );
    dialog.close();
  }

  async function remove() {
    if (!txn || !confirm(t("form.deleteConfirm"))) return;
    await store.deleteTxn(txn.id);
    dialog.close();
  }

  onMount(() => {
    dialog.showModal();
    amountInput.focus();
  });
</script>

<dialog
  bind:this={dialog}
  {onclose}
  aria-labelledby="txn-title"
  onclick={(e) => e.target === dialog && dialog.close()}
>
  <form onsubmit={save} novalidate>
    <header>
      <h2 id="txn-title">{txn ? t("form.edit") : t("form.new")}</h2>
      <button
        type="button"
        class="btn ghost small"
        onclick={() => dialog.close()}
        aria-label={t("form.close")}
      >
        ✕
      </button>
    </header>

    <div class="segmented" role="radiogroup" aria-label={t("form.type")}>
      {#each ["expense", "income", "transfer"] as const as k (k)}
        <label>
          <input type="radio" name="type" value={k} bind:group={type} /><span>
            {t(`type.${k}`)}
          </span>
        </label>
      {/each}
    </div>

    <div class="row amount-row">
      <label class="field grow">
        <span>{t("form.amount")}</span>
        <input
          bind:this={amountInput}
          bind:value={amountText}
          inputmode="decimal"
          autocomplete="off"
          placeholder="0.00"
          class="amount"
          aria-invalid={submitted && !!amountError}
          aria-describedby="amount-error"
        />
      </label>
      <label class="field">
        <span>{t("form.currency")}</span>
        <select bind:value={currency}>
          <optgroup label="★">
            {#each COMMON_CURRENCIES as c (c)}<option value={c}>{c}</option>{/each}
          </optgroup>
          <optgroup label="A–Z">
            {#each ALL_CURRENCIES as c (c)}<option value={c}>{c}</option>{/each}
          </optgroup>
        </select>
      </label>
    </div>
    {#if submitted && amountError}<p class="error" id="amount-error">{amountError}</p>{/if}

    {#if foreign}
      <label class="field">
        <span>{t("form.rate", { cur: currency, home: store.home })}</span>
        <input
          bind:value={rateText}
          inputmode="decimal"
          autocomplete="off"
          aria-invalid={submitted && !!rateError}
        />
      </label>
      {#if preview}<p class="muted hint">{t("form.inHome", { amount: preview })}</p>{/if}
      {#if submitted && rateError}<p class="error">{rateError}</p>{/if}
    {/if}

    {#if type !== "transfer"}
      <fieldset>
        <legend class="label">{t("form.category")}</legend>
        <div class="chips">
          {#each kindCategories as c (c.id)}
            <label class="chip" style:--c={c.color}>
              <input type="radio" name="category" value={c.id} bind:group={categoryId} />
              <span><span aria-hidden="true">{c.emoji}</span> {store.label(c)}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}

    <div class="row">
      <label class="field grow">
        <span>{type === "transfer" ? t("form.from") : t("form.account")}</span>
        <select value={accountId} onchange={(e) => pickAccount(e.currentTarget.value)}>
          {#each store.accounts as a (a.id)}<option value={a.id}>{store.label(a)}</option>{/each}
        </select>
      </label>
      {#if type === "transfer"}
        <label class="field grow">
          <span>{t("form.to")}</span>
          <select bind:value={toAccountId}>
            {#each store.accounts as a (a.id)}<option value={a.id}>{store.label(a)}</option>{/each}
          </select>
        </label>
      {/if}
      <label class="field">
        <span>{t("form.date")}</span>
        <input type="date" bind:value={date} required />
      </label>
    </div>
    {#if submitted && accountError}<p class="error">{accountError}</p>{/if}

    <label class="field">
      <span>{t("form.note")}</span>
      <input bind:value={note} placeholder={t("form.notePlaceholder")} maxlength="200" />
    </label>

    {#if !txn}
      <label class="field">
        <span>{t("form.repeat")}</span>
        <select bind:value={repeat}>
          <option value="">{t("repeat.none")}</option>
          <option value="weekly">{t("repeat.weekly")}</option>
          <option value="monthly">{t("repeat.monthly")}</option>
          <option value="yearly">{t("repeat.yearly")}</option>
        </select>
      </label>
    {/if}

    <footer>
      {#if txn}
        <button type="button" class="btn danger ghost" onclick={remove}>{t("form.delete")}</button>
      {/if}
      <span class="muted keys">{t("form.keys")}</span>
      <button type="button" class="btn" onclick={() => dialog.close()}>{t("form.cancel")}</button>
      <button type="submit" class="btn primary">{t("form.save")}</button>
    </footer>
  </form>
</dialog>

<style>
  dialog {
    width: min(560px, calc(100vw - 1.5rem));
    max-height: calc(100dvh - 1.5rem);
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  }
  dialog::backdrop {
    background: rgba(10, 12, 14, 0.45);
  }
  form {
    display: grid;
    gap: 0.9rem;
    padding: 1.1rem 1.2rem 1.2rem;
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  header h2 {
    flex: 1;
    font-size: 1.15rem;
  }
  footer {
    flex-wrap: wrap;
    justify-content: flex-end;
    position: sticky;
    bottom: -1.2rem;
    margin: 0 -1.2rem -1.2rem;
    padding: 0.8rem 1.2rem calc(1.2rem + env(safe-area-inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--border);
  }
  .keys {
    font-size: 0.8rem;
    margin-right: auto;
  }
  .row {
    display: flex;
    gap: 0.7rem;
    flex-wrap: wrap;
  }
  .grow {
    flex: 1;
    min-width: 140px;
  }
  .amount {
    font-size: 1.5rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
  .amount-row select {
    min-height: 52px;
  }
  .hint {
    margin: -0.5rem 0 0;
    font-size: 0.9rem;
  }
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.4rem;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .chip {
    position: relative;
  }
  .chip input {
    position: absolute;
    opacity: 0;
    inset: 0;
    cursor: pointer;
  }
  .chip > span {
    display: inline-block;
    padding: 0.4rem 0.75rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    font-size: 0.92rem;
  }
  .chip input:checked + span {
    border-color: var(--c);
    box-shadow: inset 0 0 0 1.5px var(--c);
    background: color-mix(in srgb, var(--c) 12%, var(--surface));
    font-weight: 600;
  }
  .chip input:focus-visible + span {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  @media (max-width: 760px) {
    dialog {
      margin: auto 0 0;
      width: 100vw;
      max-width: 100vw;
      border-radius: 18px 18px 0 0;
    }
    .keys {
      display: none;
    }
  }
</style>
