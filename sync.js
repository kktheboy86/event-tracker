(function syncPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");

  const els = {
    syncForm: document.getElementById("syncForm"),
    token: document.getElementById("token"),
    gistId: document.getElementById("gistId"),
    pushBtn: document.getElementById("pushBtn"),
    pullBtn: document.getElementById("pullBtn"),
    csvBtn: document.getElementById("csvBtn"),
    syncMeta: document.getElementById("syncMeta")
  };

  hydrate();

  els.syncForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const state = pb.getState();
    state.sync.githubToken = els.token.value.trim();
    state.sync.gistId = els.gistId.value.trim();
    pb.saveState();
    setMeta("Sync settings saved locally.");
  });

  els.pushBtn.addEventListener("click", async () => {
    try {
      setMeta("Pushing to cloud...");
      const result = await pb.pushToGist(els.token.value.trim(), els.gistId.value.trim());
      els.gistId.value = result.gistId;
      setMeta(`Push complete. Gist ${result.gistId}.`);
    } catch (error) {
      setMeta(`Push failed: ${error.message}`);
    }
  });

  els.pullBtn.addEventListener("click", async () => {
    try {
      setMeta("Pulling from cloud...");
      await pb.pullFromGist(els.token.value.trim(), els.gistId.value.trim());
      hydrate();
      setMeta("Pull complete.");
    } catch (error) {
      setMeta(`Pull failed: ${error.message}`);
    }
  });

  els.csvBtn.addEventListener("click", () => {
    pb.exportCsv();
  });

  function hydrate() {
    const sync = pb.getState().sync;
    els.token.value = sync.githubToken || "";
    els.gistId.value = sync.gistId || "";
    if (sync.lastSyncedAt) {
      setMeta(`Last sync: ${pb.formatDateTime(sync.lastSyncedAt)}`);
    } else {
      setMeta("Local-only mode active until cloud sync is configured.");
    }
  }

  function setMeta(message) {
    els.syncMeta.textContent = message;
  }
})();
