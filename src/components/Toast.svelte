<script lang="ts">
  import { store } from "../lib/store.svelte";
</script>

<div class="toast-area" role="status" aria-live="polite">
  {#if store.toast}
    {#key store.toast.id}
      <div class="toast">
        <span>{store.toast.text}</span>
        {#if store.toast.action}
          <button class="btn small ghost" onclick={store.toast.action.run}>
            {store.toast.action.label}
          </button>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .toast-area {
    position: fixed;
    z-index: 50;
    left: 50%;
    transform: translateX(-50%);
    bottom: calc(1.5rem + env(safe-area-inset-bottom));
    width: max-content;
    max-width: calc(100vw - 2rem);
  }
  .toast {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    padding: 0.6rem 0.6rem 0.6rem 1rem;
    border-radius: 12px;
    background: #222428;
    color: #f3f3f3;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  }
  .toast .btn {
    color: #8fe3d6;
  }
  @media (max-width: 760px) {
    .toast-area {
      bottom: calc(5.2rem + env(safe-area-inset-bottom));
    }
  }
</style>
