(function initPulseboard() {
  const STORAGE_KEY = "pulseboard.v3";
  const HARDCODED_GITHUB_TOKEN = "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";
  const HARDCODED_GIST_ID = "c23884c389daf0f1296dfc74ab2151d3";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const state = loadState();
  ensureTrackerDefaults();
  ensureSelectedTracker();
  saveState();

  const api = {
    MONTHS,
    getState: () => state,
    saveState,
    ensureSelectedTracker,
    setSelectedTracker,
    getSelectedTracker,
    addTracker,
    deleteTracker,
    addEvent,
    deleteEvent,
    updateTrophyRules,
    exportCsv,
    pushToGist,
    pullFromGist,
    formatDateTime,
    toDatetimeLocalValue,
    parseDatetimeLocal,
    totalForAllBetween,
    totalForTrackerBetween,
    countActiveDaysForTrackerBetween,
    computeQuarterGoalStreak,
    buildWeeklySeries,
    buildPeriodSeries,
    getTopTrackerForRange,
    startOfDay,
    startOfWeek,
    startOfMonth,
    startOfQuarter,
    startOfYear,
    addDays,
    addMonths,
    addQuarters,
    addYears,
    drawLineChart,
    drawMessage,
    escapeHtml,
    quarterNumber,
    makeId,
    clampNum
  };

  window.Pulseboard = api;

  function addTracker(payload) {
    const tracker = {
      id: makeId(),
      name: String(payload.name || "Tracker").trim(),
      emoji: sanitizeEmoji(payload.emoji) || "✨",
      weeklyGoal: clampNum(Number(payload.weeklyGoal), 1, 100000000),
      trophyRules: {
        monthly: clampNum(Number(payload.monthly), 1, 100000000),
        quarterly: clampNum(Number(payload.quarterly), 1, 100000000),
        yearly: clampNum(Number(payload.yearly), 1, 100000000)
      },
      createdAt: new Date().toISOString()
    };

    if (!tracker.name) {
      throw new Error("Tracker name is required");
    }

    state.trackers.push(tracker);
    state.selectedTrackerId = tracker.id;
    saveState();
    return tracker;
  }

  function deleteTracker(trackerId) {
    state.trackers = state.trackers.filter((item) => item.id !== trackerId);
    state.events = state.events.filter((event) => event.trackerId !== trackerId);
    ensureSelectedTracker();
    saveState();
  }

  function addEvent(payload) {
    const trackerId = payload.trackerId;
    if (!state.trackers.some((item) => item.id === trackerId)) {
      throw new Error("Invalid tracker");
    }

    const timestampDate = payload.timestamp instanceof Date
      ? payload.timestamp
      : parseDatetimeLocal(payload.timestamp) || new Date();

    const event = {
      id: makeId(),
      trackerId,
      count: clampNum(Number(payload.count), 1, 100000000),
      note: String(payload.note || "").trim(),
      timestamp: timestampDate.toISOString(),
      createdAt: new Date().toISOString()
    };

    state.events.push(event);
    saveState();
    return event;
  }

  function deleteEvent(eventId) {
    state.events = state.events.filter((item) => item.id !== eventId);
    saveState();
  }

  function updateTrophyRules(trackerId, rules) {
    const tracker = state.trackers.find((item) => item.id === trackerId);
    if (!tracker) {
      throw new Error("Tracker not found");
    }

    tracker.trophyRules = {
      monthly: clampNum(Number(rules.monthly), 1, 100000000),
      quarterly: clampNum(Number(rules.quarterly), 1, 100000000),
      yearly: clampNum(Number(rules.yearly), 1, 100000000)
    };

    saveState();
  }

  function setSelectedTracker(trackerId) {
    state.selectedTrackerId = trackerId;
    ensureSelectedTracker();
    saveState();
  }

  function getSelectedTracker() {
    return state.trackers.find((item) => item.id === state.selectedTrackerId) || null;
  }

  function ensureSelectedTracker() {
    if (state.trackers.length === 0) {
      state.selectedTrackerId = null;
      return;
    }

    const exists = state.trackers.some((item) => item.id === state.selectedTrackerId);
    if (!exists) {
      state.selectedTrackerId = state.trackers[0].id;
    }
  }

  function ensureTrackerDefaults() {
    for (const tracker of state.trackers) {
      tracker.name = String(tracker.name || "Tracker").trim() || "Tracker";
      tracker.emoji = sanitizeEmoji(tracker.emoji) || "✨";
      tracker.weeklyGoal = clampNum(Number(tracker.weeklyGoal), 1, 100000000);
      if (!tracker.trophyRules || typeof tracker.trophyRules !== "object") {
        tracker.trophyRules = { monthly: 80, quarterly: 250, yearly: 1000 };
      }
      tracker.trophyRules.monthly = clampNum(Number(tracker.trophyRules.monthly), 1, 100000000);
      tracker.trophyRules.quarterly = clampNum(Number(tracker.trophyRules.quarterly), 1, 100000000);
      tracker.trophyRules.yearly = clampNum(Number(tracker.trophyRules.yearly), 1, 100000000);
    }

    state.events = state.events
      .filter((event) => event && event.trackerId && Number(event.count) > 0 && event.timestamp)
      .map((event) => {
        const ts = new Date(event.timestamp);
        return {
          id: event.id || makeId(),
          trackerId: event.trackerId,
          count: clampNum(Number(event.count), 1, 100000000),
          note: String(event.note || ""),
          timestamp: Number.isFinite(ts.getTime()) ? ts.toISOString() : new Date().toISOString(),
          createdAt: event.createdAt || new Date().toISOString()
        };
      })
      .filter((event) => state.trackers.some((tracker) => tracker.id === event.trackerId));
  }

  function buildWeeklySeries(trackerId, weeks) {
    const result = [];
    const current = startOfWeek(new Date());

    for (let i = weeks - 1; i >= 0; i -= 1) {
      const weekStart = addDays(current, -i * 7);
      const next = addDays(weekStart, 7);
      result.push({
        label: `${MONTHS[weekStart.getMonth()]} ${String(weekStart.getDate()).padStart(2, "0")}`,
        value: totalForTrackerBetween(trackerId, weekStart, next)
      });
    }

    return result;
  }

  function buildPeriodSeries(period, count, trackerId) {
    const now = new Date();
    const series = [];

    for (let i = count - 1; i >= 0; i -= 1) {
      let start;
      let end;
      let label;

      if (period === "month") {
        start = addMonths(startOfMonth(now), -i);
        end = addMonths(start, 1);
        label = `${MONTHS[start.getMonth()]} ${String(start.getFullYear()).slice(2)}`;
      } else if (period === "quarter") {
        start = addQuarters(startOfQuarter(now), -i);
        end = addQuarters(start, 1);
        label = `Q${quarterNumber(start)} ${String(start.getFullYear()).slice(2)}`;
      } else {
        start = addYears(startOfYear(now), -i);
        end = addYears(start, 1);
        label = String(start.getFullYear());
      }

      const value = trackerId
        ? totalForTrackerBetween(trackerId, start, end)
        : totalForAllBetween(start, end);

      series.push({ label, value, start, end });
    }

    return series;
  }

  function totalForAllBetween(start, end) {
    return state.trackers.reduce((sum, tracker) => sum + totalForTrackerBetween(tracker.id, start, end), 0);
  }

  function totalForTrackerBetween(trackerId, start, end) {
    const from = start.getTime();
    const to = end.getTime();
    let sum = 0;

    for (const event of state.events) {
      if (event.trackerId !== trackerId) {
        continue;
      }
      const ts = new Date(event.timestamp).getTime();
      if (!Number.isFinite(ts)) {
        continue;
      }
      if (ts >= from && ts < to) {
        sum += Number(event.count) || 0;
      }
    }

    return sum;
  }

  function countActiveDaysForTrackerBetween(trackerId, start, end) {
    const seen = new Set();
    const from = start.getTime();
    const to = end.getTime();

    for (const event of state.events) {
      if (event.trackerId !== trackerId) {
        continue;
      }

      const date = new Date(event.timestamp);
      const ts = date.getTime();
      if (!Number.isFinite(ts) || ts < from || ts >= to) {
        continue;
      }

      seen.add(toDateKey(date));
    }

    return seen.size;
  }

  function computeQuarterGoalStreak(trackerId, goal) {
    let streak = 0;

    for (let i = 0; i < 20; i += 1) {
      const start = addQuarters(startOfQuarter(new Date()), -i);
      const end = addQuarters(start, 1);
      if (totalForTrackerBetween(trackerId, start, end) >= goal) {
        streak += 1;
      } else {
        break;
      }
    }

    return streak;
  }

  function getTopTrackerForRange(start, end) {
    let best = null;
    for (const tracker of state.trackers) {
      const total = totalForTrackerBetween(tracker.id, start, end);
      if (!best || total > best.total) {
        best = { ...tracker, total };
      }
    }

    if (!best || best.total <= 0) {
      return null;
    }

    return best;
  }

  function exportCsv() {
    const rows = [["event_id", "tracker_id", "tracker_name", "timestamp", "count", "note"]];

    for (const event of state.events) {
      const tracker = state.trackers.find((item) => item.id === event.trackerId);
      rows.push([
        event.id,
        event.trackerId,
        tracker ? tracker.name : "",
        event.timestamp,
        String(event.count),
        event.note || ""
      ]);
    }

    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulseboard-events-${dateStamp(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function pushToGist(token, gistId) {
    const finalToken = String(token || state.sync.githubToken || "").trim();
    let finalGistId = String(gistId || state.sync.gistId || "").trim();
    if (!finalToken) {
      throw new Error("Missing GitHub token");
    }

    const body = {
      description: "Pulseboard cloud backup",
      public: false,
      files: {
        "pulseboard-data.json": {
          content: JSON.stringify(
            {
              version: 2,
              exportedAt: new Date().toISOString(),
              data: {
                trackers: state.trackers,
                events: state.events,
                selectedTrackerId: state.selectedTrackerId,
                sync: {
                  gistId: finalGistId || ""
                }
              }
            },
            null,
            2
          )
        }
      }
    };

    const url = finalGistId
      ? `https://api.github.com/gists/${finalGistId}`
      : "https://api.github.com/gists";

    const response = await fetch(url, {
      method: finalGistId ? "PATCH" : "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${finalToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      throw new Error(`GitHub API ${response.status}`);
    }

    const json = await response.json();
    finalGistId = json.id || finalGistId;

    state.sync.githubToken = finalToken;
    state.sync.gistId = finalGistId;
    state.sync.lastSyncedAt = new Date().toISOString();
    saveState();

    return { gistId: finalGistId, syncedAt: state.sync.lastSyncedAt };
  }

  async function pullFromGist(token, gistId) {
    const finalToken = String(token || state.sync.githubToken || "").trim();
    const finalGistId = String(gistId || state.sync.gistId || "").trim();
    if (!finalToken || !finalGistId) {
      throw new Error("Missing token or gist id");
    }

    const response = await fetch(`https://api.github.com/gists/${finalGistId}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${finalToken}`
      }
    });

    if (!response.ok) {
      throw new Error(`GitHub API ${response.status}`);
    }

    const json = await response.json();
    const file = json.files && json.files["pulseboard-data.json"];
    if (!file || !file.content) {
      throw new Error("pulseboard-data.json missing in gist");
    }

    const parsed = JSON.parse(file.content);
    if (!parsed?.data?.trackers || !parsed?.data?.events) {
      throw new Error("Invalid backup content");
    }

    state.trackers = Array.isArray(parsed.data.trackers) ? parsed.data.trackers : [];
    state.events = Array.isArray(parsed.data.events) ? parsed.data.events : [];
    state.selectedTrackerId = parsed.data.selectedTrackerId || null;

    state.sync.githubToken = finalToken;
    state.sync.gistId = finalGistId;
    state.sync.lastSyncedAt = new Date().toISOString();

    ensureTrackerDefaults();
    ensureSelectedTracker();
    saveState();

    return { syncedAt: state.sync.lastSyncedAt };
  }

  function drawLineChart(canvas, series, color, targetHeight) {
    const { ctx, width, height } = setupCanvas(canvas, targetHeight || 230);

    if (!Array.isArray(series) || series.length === 0) {
      canvas.__pbLineState = null;
      drawMessage(ctx, width, height, "No data");
      return;
    }

    const max = Math.max(...series.map((item) => item.value), 1);
    const pad = { left: 52, right: 16, top: 20, bottom: 34 };
    const chartWidth = width - pad.left - pad.right;
    const chartHeight = height - pad.top - pad.bottom;
    const xStep = chartWidth / Math.max(series.length - 1, 1);
    const lineColor = color || "rgba(20,184,166,0.82)";

    const points = series.map((item, index) => ({
      x: pad.left + index * xStep,
      y: pad.top + chartHeight - (item.value / max) * chartHeight,
      label: item.label,
      value: item.value
    }));

    const render = (hoverIndex) => {
      ctx.clearRect(0, 0, width, height);
      drawGrid(ctx, width, height, pad, max);

      const gradient = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
      gradient.addColorStop(0, "rgba(20, 184, 166, 0.2)");
      gradient.addColorStop(1, "rgba(20, 184, 166, 0.02)");

      ctx.beginPath();
      ctx.moveTo(points[0].x, height - pad.bottom);
      for (const point of points) {
        ctx.lineTo(point.x, point.y);
      }
      ctx.lineTo(points[points.length - 1].x, height - pad.bottom);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.beginPath();
      points.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y);
        } else {
          ctx.lineTo(point.x, point.y);
        }
      });
      ctx.shadowColor = "rgba(59,130,246,0.42)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;

      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        const isHovered = i === hoverIndex;
        ctx.beginPath();
        ctx.arc(point.x, point.y, isHovered ? 5 : 3.6, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = isHovered ? 2.5 : 2;
        ctx.stroke();
      }

      ctx.fillStyle = "#5e6788";
      ctx.font = "11px Manrope";
      const stride = series.length > 10 ? 2 : 1;
      for (let i = 0; i < points.length; i += stride) {
        ctx.fillText(points[i].label, points[i].x - 14, height - 10);
      }

      if (hoverIndex != null && points[hoverIndex]) {
        const hovered = points[hoverIndex];
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(hovered.x, pad.top);
        ctx.lineTo(hovered.x, height - pad.bottom);
        ctx.strokeStyle = "#5eead4";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);

        const text = `${hovered.label}: ${hovered.value}`;
        ctx.font = "12px Manrope";
        const textWidth = ctx.measureText(text).width;
        const boxWidth = textWidth + 14;
        const boxHeight = 24;
        const boxX = Math.min(width - pad.right - boxWidth, Math.max(pad.left, hovered.x + 8));
        const boxY = Math.max(6, hovered.y - 34);

        ctx.fillStyle = "rgba(17, 22, 42, 0.9)";
        ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(text, boxX + 7, boxY + 16);
      }
    };

    const currentHover = canvas.__pbHoverIndex != null && canvas.__pbHoverIndex < points.length
      ? canvas.__pbHoverIndex
      : null;
    render(currentHover);
    bindLineHover(canvas, { points, pad, width, height, render });
  }

  function drawGrid(ctx, width, height, pad, max) {
    const rows = 4;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#7180a9";
    ctx.font = "11px Manrope";
    ctx.textAlign = "right";

    for (let i = 0; i <= rows; i += 1) {
      const y = pad.top + ((height - pad.top - pad.bottom) * i) / rows;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();

      const value = Math.round((((rows - i) / rows) * max) * 10) / 10;
      const label = Number.isInteger(value) ? String(value) : value.toFixed(1);
      ctx.fillText(label, pad.left - 8, y + 4);
    }
    ctx.textAlign = "start";
  }

  function bindLineHover(canvas, stateRef) {
    canvas.__pbLineState = stateRef;

    if (canvas.__pbLineBound) {
      return;
    }

    canvas.__pbLineBound = true;

    canvas.addEventListener("mousemove", (event) => {
      const state = canvas.__pbLineState;
      if (!state) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (
        x < state.pad.left ||
        x > state.width - state.pad.right ||
        y < state.pad.top ||
        y > state.height - state.pad.bottom
      ) {
        if (canvas.__pbHoverIndex != null) {
          canvas.__pbHoverIndex = null;
          state.render(null);
        }
        return;
      }

      let bestIndex = 0;
      let bestDistance = Math.abs(state.points[0].x - x);
      for (let i = 1; i < state.points.length; i += 1) {
        const distance = Math.abs(state.points[i].x - x);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = i;
        }
      }

      if (canvas.__pbHoverIndex !== bestIndex) {
        canvas.__pbHoverIndex = bestIndex;
        state.render(bestIndex);
      }
    });

    canvas.addEventListener("mouseleave", () => {
      const state = canvas.__pbLineState;
      if (!state || canvas.__pbHoverIndex == null) {
        return;
      }
      canvas.__pbHoverIndex = null;
      state.render(null);
    });
  }

  function setupCanvas(canvas, targetHeight) {
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 480;
    const height = targetHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    return { ctx, width, height };
  }

  function drawMessage(ctx, width, height, message) {
    ctx.fillStyle = "#657096";
    ctx.font = "14px Manrope";
    ctx.textAlign = "center";
    ctx.fillText(message, width / 2, height / 2);
    ctx.textAlign = "start";
  }

  function loadState() {
    const empty = {
      trackers: [],
      events: [],
      selectedTrackerId: null,
      sync: { githubToken: HARDCODED_GITHUB_TOKEN, gistId: HARDCODED_GIST_ID, lastSyncedAt: null }
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return sanitizeState(JSON.parse(raw), empty);
      }
    } catch (error) {
      return empty;
    }

    return empty;
  }

  function sanitizeState(parsed, fallback) {
    if (!parsed || typeof parsed !== "object") {
      return fallback;
    }

    return {
      trackers: Array.isArray(parsed.trackers) ? parsed.trackers : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      selectedTrackerId: parsed.selectedTrackerId || null,
      sync: {
        githubToken: parsed.sync?.githubToken || HARDCODED_GITHUB_TOKEN,
        gistId: parsed.sync?.gistId || HARDCODED_GIST_ID,
        lastSyncedAt: parsed.sync?.lastSyncedAt || null
      }
    };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      return "-";
    }

    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function toDatetimeLocalValue(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    const h = String(date.getHours()).padStart(2, "0");
    const min = String(date.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${d}T${h}:${min}`;
  }

  function parseDatetimeLocal(value) {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      return null;
    }
    return date;
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function startOfWeek(date) {
    const d = startOfDay(date);
    const offset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offset);
    return d;
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function startOfQuarter(date) {
    const month = Math.floor(date.getMonth() / 3) * 3;
    return new Date(date.getFullYear(), month, 1);
  }

  function quarterNumber(date) {
    return Math.floor(date.getMonth() / 3) + 1;
  }

  function startOfYear(date) {
    return new Date(date.getFullYear(), 0, 1);
  }

  function addDays(date, n) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + n);
    return d;
  }

  function addMonths(date, n) {
    return new Date(date.getFullYear(), date.getMonth() + n, 1, date.getHours(), date.getMinutes(), date.getSeconds());
  }

  function addQuarters(date, n) {
    return addMonths(date, n * 3);
  }

  function addYears(date, n) {
    return new Date(date.getFullYear() + n, date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds());
  }

  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function dateStamp(date) {
    return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  }

  function csvEscape(value) {
    const str = String(value == null ? "" : value);
    if (str.includes(",") || str.includes("\n") || str.includes('"')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeEmoji(value) {
    if (!value) {
      return "";
    }
    return Array.from(String(value).trim())[0] || "";
  }

  function clampNum(value, min, max) {
    if (!Number.isFinite(value)) {
      return min;
    }
    return Math.max(min, Math.min(max, Math.round(value)));
  }

  function makeId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  }
})();
