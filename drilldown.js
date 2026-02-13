(function drilldownPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");

  const els = {
    trackerSelect: document.getElementById("trackerSelect"),
    drillTiles: document.getElementById("drillTiles"),
    trackerMonthCanvas: document.getElementById("trackerMonthCanvas"),
    trackerWeekCanvas: document.getElementById("trackerWeekCanvas"),
    trackerDailyCanvas: document.getElementById("trackerDailyCanvas"),
    trackerQuarterCanvas: document.getElementById("trackerQuarterCanvas"),
    trackerYearCanvas: document.getElementById("trackerYearCanvas"),
    eventForm: document.getElementById("eventForm"),
    count: document.getElementById("count"),
    time: document.getElementById("time"),
    note: document.getElementById("note"),
    eventTable: document.getElementById("eventTable")
  };

  els.time.value = pb.toDatetimeLocalValue(new Date());

  els.trackerSelect.addEventListener("change", () => {
    pb.setSelectedTracker(els.trackerSelect.value);
    render();
  });

  els.eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const tracker = pb.getSelectedTracker();
    if (!tracker) {
      return;
    }

    pb.addEvent({
      trackerId: tracker.id,
      count: Number(els.count.value),
      timestamp: pb.parseDatetimeLocal(els.time.value) || new Date(),
      note: els.note.value
    });

    els.count.value = "1";
    els.time.value = pb.toDatetimeLocalValue(new Date());
    els.note.value = "";
    render();
  });

  render();
  window.addEventListener("resize", ui.debounce(drawCharts, 120));

  function render() {
    fillTrackers();
    renderTiles();
    drawCharts();
    renderEvents();
  }

  function fillTrackers() {
    const state = pb.getState();
    els.trackerSelect.innerHTML = "";

    if (state.trackers.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No trackers";
      els.trackerSelect.appendChild(option);
      els.trackerSelect.disabled = true;
      return;
    }

    els.trackerSelect.disabled = false;
    for (const tracker of state.trackers) {
      const option = document.createElement("option");
      option.value = tracker.id;
      option.textContent = `${tracker.emoji} ${tracker.name}`;
      option.selected = tracker.id === state.selectedTrackerId;
      els.trackerSelect.appendChild(option);
    }
  }

  function renderTiles() {
    const tracker = pb.getSelectedTracker();
    if (!tracker) {
      els.drillTiles.innerHTML = ui.emptyMessage("No tracker selected.");
      return;
    }

    const now = new Date();
    const weekStart = pb.startOfWeek(now);
    const monthStart = pb.startOfMonth(now);
    const quarterStart = pb.startOfQuarter(now);
    const yearStart = pb.startOfYear(now);

    const tiles = [
      { name: "Week", value: pb.totalForTrackerBetween(tracker.id, weekStart, pb.addDays(weekStart, 7)) },
      { name: "Month", value: pb.totalForTrackerBetween(tracker.id, monthStart, pb.addMonths(monthStart, 1)) },
      { name: "Quarter", value: pb.totalForTrackerBetween(tracker.id, quarterStart, pb.addQuarters(quarterStart, 1)) },
      { name: "Year", value: pb.totalForTrackerBetween(tracker.id, yearStart, pb.addYears(yearStart, 1)) }
    ];

    els.drillTiles.innerHTML = tiles
      .map((tile) => `<article class="tile"><p class="kicker">${tile.name}</p><p class="value">${tile.value}</p></article>`)
      .join("");
  }

  function drawCharts() {
    const tracker = pb.getSelectedTracker();
    if (!tracker) {
      drawNoTrackerMessage(els.trackerMonthCanvas);
      drawNoTrackerMessage(els.trackerWeekCanvas);
      drawNoTrackerMessage(els.trackerDailyCanvas);
      drawNoTrackerMessage(els.trackerQuarterCanvas);
      drawNoTrackerMessage(els.trackerYearCanvas);
      return;
    }

    pb.drawLineChart(els.trackerMonthCanvas, pb.buildPeriodSeries("month", 12, tracker.id), "#14b8a6", 230);
    pb.drawLineChart(els.trackerWeekCanvas, pb.buildWeeklySeries(tracker.id, 16), "#8b5cf6", 230);
    pb.drawLineChart(els.trackerDailyCanvas, buildDailySeries(tracker.id, 30), "#22d3ee", 230);
    pb.drawLineChart(els.trackerQuarterCanvas, pb.buildPeriodSeries("quarter", 12, tracker.id), "#a78bfa", 230);
    pb.drawLineChart(els.trackerYearCanvas, pb.buildPeriodSeries("year", 8, tracker.id), "#14b8a6", 230);
  }

  function drawNoTrackerMessage(canvas) {
    const ctx = canvas.getContext("2d");
    pb.drawMessage(ctx, canvas.clientWidth || 400, 220, "No tracker selected.");
  }

  function buildDailySeries(trackerId, days) {
    const series = [];
    const todayStart = pb.startOfDay(new Date());

    for (let i = days - 1; i >= 0; i -= 1) {
      const dayStart = pb.addDays(todayStart, -i);
      const next = pb.addDays(dayStart, 1);
      series.push({
        label: `${pb.MONTHS[dayStart.getMonth()]} ${String(dayStart.getDate()).padStart(2, "0")}`,
        value: pb.totalForTrackerBetween(trackerId, dayStart, next)
      });
    }

    return series;
  }

  function renderEvents() {
    const tracker = pb.getSelectedTracker();
    els.eventTable.innerHTML = "";

    if (!tracker) {
      els.eventTable.innerHTML = '<tr><td colspan="4">No tracker selected.</td></tr>';
      return;
    }

    const events = pb.getState().events
      .filter((event) => event.trackerId === tracker.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);

    if (events.length === 0) {
      els.eventTable.innerHTML = '<tr><td colspan="4">No events yet.</td></tr>';
      return;
    }

    els.eventTable.innerHTML = events
      .map((event) => `
        <tr>
          <td>${pb.formatDateTime(event.timestamp)}</td>
          <td>${event.count}</td>
          <td>${pb.escapeHtml(event.note || "-")}</td>
          <td><button class="danger-btn" data-id="${event.id}" type="button">Delete</button></td>
        </tr>
      `)
      .join("");

    els.eventTable.querySelectorAll("button[data-id]").forEach((button) => {
      button.addEventListener("click", () => {
        pb.deleteEvent(button.getAttribute("data-id"));
        render();
      });
    });
  }
})();
