(function dashboardPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");
  ui.mountSectionButtons("sectionButtons");

  const els = {
    trackerSelect: document.getElementById("homeTrackerSelect"),
    intervalSelect: document.getElementById("homeIntervalSelect"),
    quickEventTracker: document.getElementById("quickEventTracker"),
    quickEventForm: document.getElementById("quickEventForm"),
    quickEventCount: document.getElementById("quickEventCount"),
    quickEventTime: document.getElementById("quickEventTime"),
    quickEventNote: document.getElementById("quickEventNote"),
    trendCanvas: document.getElementById("trendCanvas"),
    weeklyMeta: document.getElementById("weeklyMeta"),
    homeTrophyEarns: document.getElementById("homeTrophyEarns"),
    homeCsvBtn: document.getElementById("homeCsvBtn")
  };

  els.quickEventTime.value = pb.toDatetimeLocalValue(new Date());

  bind();
  render();
  window.addEventListener("resize", ui.debounce(drawCharts, 120));

  function bind() {
    els.trackerSelect.addEventListener("change", () => {
      pb.setSelectedTracker(els.trackerSelect.value);
      syncSelects();
      drawCharts();
    });

    els.intervalSelect.addEventListener("change", () => {
      drawCharts();
    });

    els.trendCanvas.addEventListener("dblclick", () => {
      const selected = els.trackerSelect.value || pb.getState().selectedTrackerId;
      if (selected) {
        pb.setSelectedTracker(selected);
      }
      window.location.href = "drilldown.html";
    });

    els.quickEventForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const trackerId = els.quickEventTracker.value;
      if (!trackerId) {
        return;
      }

      pb.addEvent({
        trackerId,
        count: Number(els.quickEventCount.value),
        timestamp: pb.parseDatetimeLocal(els.quickEventTime.value) || new Date(),
        note: els.quickEventNote.value
      });

      pb.setSelectedTracker(trackerId);
      els.quickEventCount.value = "1";
      els.quickEventNote.value = "";
      els.quickEventTime.value = pb.toDatetimeLocalValue(new Date());
      render();
    });

    els.homeCsvBtn.addEventListener("click", () => {
      pb.exportCsv();
    });
  }

  function render() {
    fillTrackerOptions(els.trackerSelect);
    fillTrackerOptions(els.quickEventTracker);
    syncSelects();
    drawCharts();
    renderMonthlyTrophyEarns();
  }

  function fillTrackerOptions(select) {
    const state = pb.getState();
    select.innerHTML = "";

    if (state.trackers.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No trackers";
      select.appendChild(option);
      select.disabled = true;
      return;
    }

    select.disabled = false;
    for (const tracker of state.trackers) {
      const option = document.createElement("option");
      option.value = tracker.id;
      option.textContent = `${tracker.emoji} ${tracker.name}`;
      select.appendChild(option);
    }
  }

  function syncSelects() {
    const selected = pb.getState().selectedTrackerId || "";
    if (selected) {
      els.trackerSelect.value = selected;
      els.quickEventTracker.value = selected;
    }
  }

  function drawCharts() {
    const tracker = pb.getSelectedTracker();
    const interval = els.intervalSelect.value || "week";

    if (!tracker) {
      const trend = els.trendCanvas.getContext("2d");
      pb.drawMessage(trend, els.trendCanvas.clientWidth || 400, 220, "Create a tracker to start.");
      els.weeklyMeta.textContent = "";
      return;
    }

    let series = [];
    let color = "rgba(20,184,166,0.32)";
    let durationLabel = "12 weeks";

    if (interval === "month") {
      series = pb.buildPeriodSeries("month", 12, tracker.id);
      color = "rgba(20,184,166,0.32)";
      durationLabel = "12 months";
    } else if (interval === "quarter") {
      series = pb.buildPeriodSeries("quarter", 12, tracker.id);
      color = "rgba(20,184,166,0.32)";
      durationLabel = "12 quarters";
    } else if (interval === "year") {
      series = pb.buildPeriodSeries("year", 8, tracker.id);
      color = "rgba(20,184,166,0.32)";
      durationLabel = "8 years";
    } else {
      series = pb.buildWeeklySeries(tracker.id, 12);
    }

    pb.drawLineChart(els.trendCanvas, series, color, 230);

    const totals = series.map((item) => item.value);
    const total = totals.reduce((sum, value) => sum + value, 0);
    const best = Math.max(...totals, 0);
    const avg = Math.round((total / Math.max(totals.length, 1)) * 10) / 10;
    els.weeklyMeta.textContent = `${durationLabel}: ${total} total, best ${best}, avg ${avg}`;
  }

  function renderMonthlyTrophyEarns() {
    const state = pb.getState();
    if (state.trackers.length === 0) {
      els.homeTrophyEarns.innerHTML = '<div class="empty">Create a tracker to view trophies.</div>';
      return;
    }

    const earns = [];
    for (const tracker of state.trackers) {
      earns.push({
        period: "weekly",
        label: `${pb.escapeHtml(tracker.name)}(weekly)`,
        count: countAllTimeEarnsForTracker(tracker, "week")
      });
      earns.push({
        period: "monthly",
        label: `${pb.escapeHtml(tracker.name)}(monthly)`,
        count: countAllTimeEarnsForTracker(tracker, "month")
      });
      earns.push({
        period: "quarterly",
        label: `${pb.escapeHtml(tracker.name)}(quarterly)`,
        count: countAllTimeEarnsForTracker(tracker, "quarter")
      });
      earns.push({
        period: "yearly",
        label: `${pb.escapeHtml(tracker.name)}(yearly)`,
        count: countAllTimeEarnsForTracker(tracker, "year")
      });
    }

    const earnedItems = earns.filter((item) => item.count > 0);
    if (earnedItems.length === 0) {
      els.homeTrophyEarns.innerHTML = '<div class="empty">No trophies earned yet. Keep logging.</div>';
      return;
    }

    els.homeTrophyEarns.innerHTML = earnedItems
      .map((item) => `\n        <article class="trophy-earn-item trophy-${item.period}">\n          <div class="trophy-earn-top">\n            <span class="trophy-icon">${iconForPeriod(item.period)}</span>\n            <p class="trophy-earn-main">${item.label}</p>\n          </div>\n          <p class="trophy-earn-count">x${item.count}</p>\n        </article>\n      `)
      .join("");
  }

  function iconForPeriod(period) {
    if (period === "yearly") {
      return "🏆";
    }
    if (period === "quarterly") {
      return "🥈";
    }
    if (period === "monthly") {
      return "🥉";
    }
    return "🪙";
  }

  function countAllTimeEarnsForTracker(tracker, period) {
    const now = new Date();
    const trackerEvents = pb
      .getState()
      .events.filter((event) => event.trackerId === tracker.id)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    if (trackerEvents.length === 0) {
      return 0;
    }

    const firstDate = new Date(trackerEvents[0].timestamp);
    let cursor;
    let goal;
    let nextCursor;

    if (period === "week") {
      cursor = pb.startOfWeek(firstDate);
      goal = Math.max(1, tracker.weeklyGoal);
      nextCursor = (date) => pb.addDays(date, 7);
    } else if (period === "month") {
      cursor = pb.startOfMonth(firstDate);
      goal = Math.max(1, tracker.trophyRules.monthly);
      nextCursor = (date) => pb.addMonths(date, 1);
    } else if (period === "quarter") {
      cursor = pb.startOfQuarter(firstDate);
      goal = Math.max(1, tracker.trophyRules.quarterly);
      nextCursor = (date) => pb.addQuarters(date, 1);
    } else {
      cursor = pb.startOfYear(firstDate);
      goal = Math.max(1, tracker.trophyRules.yearly);
      nextCursor = (date) => pb.addYears(date, 1);
    }

    let totalEarns = 0;
    while (cursor <= now) {
      const end = nextCursor(cursor);
      const bucketTotal = pb.totalForTrackerBetween(tracker.id, cursor, end);
      totalEarns += Math.floor(bucketTotal / goal);
      cursor = end;
    }

    return totalEarns;
  }
})();
