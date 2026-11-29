let asked = false;

export async function requestPersist() {
  if (asked || typeof navigator === "undefined" || !navigator.storage?.persist)
    return;
  asked = true;
  try {
    if (!(await navigator.storage.persisted()))
      await navigator.storage.persist();
  } catch {}
}
