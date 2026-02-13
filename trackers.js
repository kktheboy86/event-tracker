(function trackersPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");

  const els = {
    form: document.getElementById("trackerForm"),
    name: document.getElementById("name"),
    emoji: document.getElementById("emoji"),
    weekly: document.getElementById("weekly"),
    monthly: document.getElementById("monthly"),
    quarterly: document.getElementById("quarterly"),
    yearly: document.getElementById("yearly"),
    trackerCount: document.getElementById("trackerCount"),
    trackerList: document.getElementById("trackerList")
  };

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();

    pb.addTracker({
      name: els.name.value,
      emoji: els.emoji.value,
      weeklyGoal: Number(els.weekly.value),
      monthly: Number(els.monthly.value),
      quarterly: Number(els.quarterly.value),
      yearly: Number(els.yearly.value)
    });

    els.form.reset();
    els.emoji.value = "✨";
    els.weekly.value = "10";
    els.monthly.value = "80";
    els.quarterly.value = "250";
    els.yearly.value = "1000";
    render();
  });

  render();

  function render() {
    const state = pb.getState();
    els.trackerCount.textContent = `${state.trackers.length} total`;
    els.trackerList.innerHTML = "";

    if (state.trackers.length === 0) {
      els.trackerList.innerHTML = ui.emptyMessage("No trackers yet.");
      return;
    }

    for (const tracker of state.trackers) {
      const month = pb.totalForTrackerBetween(tracker.id, pb.startOfMonth(new Date()), pb.addMonths(pb.startOfMonth(new Date()), 1));
      const quarter = pb.totalForTrackerBetween(tracker.id, pb.startOfQuarter(new Date()), pb.addQuarters(pb.startOfQuarter(new Date()), 1));
      const year = pb.totalForTrackerBetween(tracker.id, pb.startOfYear(new Date()), pb.addYears(pb.startOfYear(new Date()), 1));

      const card = document.createElement("article");
      card.className = "tracker-item";
      card.innerHTML = `
        <div class="tracker-head">
          <h3>${tracker.emoji} ${pb.escapeHtml(tracker.name)}</h3>
          <div class="inline-actions">
            <button class="ghost-btn" data-select="${tracker.id}" type="button">Set Active</button>
            <button class="danger-btn" data-delete="${tracker.id}" type="button">Delete</button>
          </div>
        </div>
        <p class="muted">Weekly goal: ${tracker.weeklyGoal}</p>
        <p class="muted">Trophies M/Q/Y: ${tracker.trophyRules.monthly}/${tracker.trophyRules.quarterly}/${tracker.trophyRules.yearly}</p>
        <p class="muted">Current totals M/Q/Y: ${month}/${quarter}/${year}</p>
      `;
      els.trackerList.appendChild(card);
    }

    els.trackerList.querySelectorAll("button[data-select]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pb.setSelectedTracker(btn.getAttribute("data-select"));
        render();
      });
    });

    els.trackerList.querySelectorAll("button[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete");
        const tracker = pb.getState().trackers.find((item) => item.id === id);
        if (!tracker) {
          return;
        }
        if (!window.confirm(`Delete ${tracker.name} and all events?`)) {
          return;
        }
        pb.deleteTracker(id);
        render();
      });
    });
  }
})();
