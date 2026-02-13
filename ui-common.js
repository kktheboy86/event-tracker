(function initUiCommon() {
  const pages = [
    { href: "index.html", label: "Home" },
    { href: "trackers.html", label: "Create Tracker" },
    { href: "aggregations.html", label: "Detailed Aggregations" },
    { href: "drilldown.html", label: "Deep Down" },
    { href: "trophies.html", label: "Customize Trophies" },
    { href: "sync.html", label: "Cloud Sync" }
  ];

  window.PulseboardUI = {
    mountNav,
    mountSectionButtons,
    emptyMessage,
    debounce
  };

  function mountNav(containerId) {
    const root = document.getElementById(containerId);
    if (!root) {
      return;
    }

    const current = location.pathname.split("/").pop() || "index.html";
    root.innerHTML = pages
      .map((page) => {
        const active = current === page.href ? "active" : "";
        return `<a class="nav-link ${active}" href="${page.href}">${page.label}</a>`;
      })
      .join("");
  }

  function mountSectionButtons(containerId) {
    const root = document.getElementById(containerId);
    if (!root) {
      return;
    }

    root.innerHTML = pages
      .slice(1)
      .map((page) => `<a class="section-btn" href="${page.href}">${page.label}</a>`)
      .join("");
  }

  function emptyMessage(message) {
    return `<div class="empty">${message}</div>`;
  }

  function debounce(fn, wait) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }
})();
