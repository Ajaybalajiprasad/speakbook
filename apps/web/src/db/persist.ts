let asked = false;

/** Asks once per page load for persistent storage so IndexedDB is not evicted. */
export async function requestPersist() {
  if (asked || typeof navigator === "undefined" || !navigator.storage?.persist)
    return;
  asked = true;
  try {
    if (!(await navigator.storage.persisted()))
      await navigator.storage.persist();
  } catch {
    /* not granted or unsupported: records still save */
  }
}
