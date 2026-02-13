(function trophiesPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");

  const els = {
    trackerSelect: document.getElementById("trackerSelect"),
    ruleForm: document.getElementById("ruleForm"),
    monthly: document.getElementById("monthly"),
    quarterly: document.getElementById("quarterly"),
    yearly: document.getElementById("yearly"),
    trophyList: document.getElementById("trophyList")
  };

  els.trackerSelect.addEventListener("change", () => {
    pb.setSelectedTracker(els.trackerSelect.value);
    render();
  });

  els.ruleForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const tracker = pb.getSelectedTracker();
    if (!tracker) {
      return;
    }

    pb.updateTrophyRules(tracker.id, {
      monthly: Number(els.monthly.value),
      quarterly: Number(els.quarterly.value),
      yearly: Number(els.yearly.value)
    });
    render();
  });

  render();

  function render() {
    fillTrackers();

    const tracker = pb.getSelectedTracker();
    if (!tracker) {
      els.trophyList.innerHTML = ui.emptyMessage("No tracker selected.");
      return;
    }

    els.monthly.value = tracker.trophyRules.monthly;
    els.quarterly.value = tracker.trophyRules.quarterly;
    els.yearly.value = tracker.trophyRules.yearly;

    const now = new Date();
    const monthValue = pb.totalForTrackerBetween(tracker.id, pb.startOfMonth(now), pb.addMonths(pb.startOfMonth(now), 1));
    const quarterValue = pb.totalForTrackerBetween(tracker.id, pb.startOfQuarter(now), pb.addQuarters(pb.startOfQuarter(now), 1));
    const yearValue = pb.totalForTrackerBetween(tracker.id, pb.startOfYear(now), pb.addYears(pb.startOfYear(now), 1));
    const weekActiveDays = pb.countActiveDaysForTrackerBetween(tracker.id, pb.startOfWeek(now), pb.addDays(pb.startOfWeek(now), 7));
    const quarterStreak = pb.computeQuarterGoalStreak(tracker.id, tracker.trophyRules.quarterly);

    const trophies = [
      makeTrophy("Monthly Custom", "🥉", monthValue, tracker.trophyRules.monthly, "This month versus your custom monthly target."),
      makeTrophy("Quarterly Custom", "🥈", quarterValue, tracker.trophyRules.quarterly, "This quarter versus your custom quarterly target."),
      makeTrophy("Yearly Custom", "🥇", yearValue, tracker.trophyRules.yearly, "This year versus your custom yearly target."),
      {
        name: "Consistency Crown",
        icon: "👑",
        description: "Log activity on all 7 days in the current Monday-start week.",
        unlocked: weekActiveDays >= 7,
        progress: `${weekActiveDays}/7 days`
      },
      {
        name: "Quarter Streak",
        icon: "🔥",
        description: "Meet your quarterly target for 3 consecutive quarters.",
        unlocked: quarterStreak >= 3,
        progress: `${quarterStreak}/3 quarters`
      }
    ];

    els.trophyList.innerHTML = trophies
      .map((trophy) => `
        <article class="trophy-item">
          <div class="trophy-head">
            <h3>${trophy.icon} ${trophy.name}</h3>
            <span class="badge ${trophy.unlocked ? "badge-on" : "badge-off"}">${trophy.unlocked ? "Unlocked" : "Locked"}</span>
          </div>
          <p class="muted">${trophy.description}</p>
          <p class="muted">${trophy.progress}</p>
        </article>
      `)
      .join("");
  }

  function fillTrackers() {
    const trackers = pb.getState().trackers;
    els.trackerSelect.innerHTML = "";

    if (trackers.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No trackers";
      els.trackerSelect.appendChild(option);
      els.trackerSelect.disabled = true;
      return;
    }

    els.trackerSelect.disabled = false;
    for (const tracker of trackers) {
      const option = document.createElement("option");
      option.value = tracker.id;
      option.textContent = `${tracker.emoji} ${tracker.name}`;
      option.selected = tracker.id === pb.getState().selectedTrackerId;
      els.trackerSelect.appendChild(option);
    }
  }

  function makeTrophy(name, icon, value, goal, description) {
    return {
      name,
      icon,
      description,
      unlocked: value >= goal,
      progress: `${value}/${goal}`
    };
  }
})();
