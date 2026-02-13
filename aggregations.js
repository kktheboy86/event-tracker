(function aggregationsPage() {
  const pb = window.Pulseboard;
  const ui = window.PulseboardUI;

  ui.mountNav("topNav");

  const els = {
    summaryTiles: document.getElementById("summaryTiles"),
    monthCanvas: document.getElementById("monthCanvas"),
    quarterCanvas: document.getElementById("quarterCanvas"),
    yearCanvas: document.getElementById("yearCanvas"),
    periodTable: document.getElementById("periodTable")
  };

  render();
  window.addEventListener("resize", ui.debounce(drawCharts, 120));

  function render() {
    renderSummary();
    drawCharts();
    renderTable();
  }

  function renderSummary() {
    const now = new Date();
    const monthStart = pb.startOfMonth(now);
    const quarterStart = pb.startOfQuarter(now);
    const yearStart = pb.startOfYear(now);

    const monthTotal = pb.totalForAllBetween(monthStart, pb.addMonths(monthStart, 1));
    const quarterTotal = pb.totalForAllBetween(quarterStart, pb.addQuarters(quarterStart, 1));
    const yearTotal = pb.totalForAllBetween(yearStart, pb.addYears(yearStart, 1));

    const prevMonthStart = pb.addMonths(monthStart, -1);
    const prevMonthTotal = pb.totalForAllBetween(prevMonthStart, pb.addMonths(prevMonthStart, 1));
    const delta = prevMonthTotal === 0 ? (monthTotal > 0 ? 100 : 0) : ((monthTotal - prevMonthTotal) / prevMonthTotal) * 100;

    const top = pb.getTopTrackerForRange(monthStart, pb.addMonths(monthStart, 1));

    const tiles = [
      { kicker: "This month", value: monthTotal },
      { kicker: "This quarter", value: quarterTotal },
      { kicker: "This year", value: yearTotal },
      { kicker: "Month momentum", value: `${delta >= 0 ? "+" : ""}${Math.round(delta)}%`, className: delta >= 0 ? "value-up" : "value-down", extra: top ? `${top.emoji} ${top.name}` : "-" }
    ];

    els.summaryTiles.innerHTML = tiles
      .map((tile) => `
        <article class="tile">
          <p class="kicker">${tile.kicker}</p>
          <p class="value ${tile.className || ""}">${tile.value}</p>
          ${tile.extra ? `<p class="kicker">${pb.escapeHtml(tile.extra)}</p>` : ""}
        </article>
      `)
      .join("");
  }

  function drawCharts() {
    pb.drawLineChart(els.monthCanvas, pb.buildPeriodSeries("month", 12), "#14b8a6", 230);
    pb.drawLineChart(els.quarterCanvas, pb.buildPeriodSeries("quarter", 12), "#14b8a6", 230);
    pb.drawLineChart(els.yearCanvas, pb.buildPeriodSeries("year", 8), "#14b8a6", 230);
  }

  function renderTable() {
    const monthSeries = pb.buildPeriodSeries("month", 6);
    const quarterSeries = pb.buildPeriodSeries("quarter", 6);
    const yearSeries = pb.buildPeriodSeries("year", 4);

    const rows = [];
    rows.push(...monthSeries.map((item) => ({ period: "Month", ...item })));
    rows.push(...quarterSeries.map((item) => ({ period: "Quarter", ...item })));
    rows.push(...yearSeries.map((item) => ({ period: "Year", ...item })));

    els.periodTable.innerHTML = rows
      .map((row) => {
        const top = pb.getTopTrackerForRange(row.start, row.end);
        return `
          <tr>
            <td>${row.period}</td>
            <td>${row.label}</td>
            <td>${row.value}</td>
            <td>${top ? `${top.emoji} ${pb.escapeHtml(top.name)} (${top.total})` : "-"}</td>
          </tr>
        `;
      })
      .join("");
  }
})();
