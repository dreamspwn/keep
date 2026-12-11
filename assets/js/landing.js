/* ==========================================================================
   keep. — landing page behaviour
   ========================================================================== */
(function () {
  "use strict";
  const { $, $$, esc, fmt, emblem, initTooltips } = window.KeepUI;

  /* ---------- emblems ---------- */
  $$("[data-emblem]").forEach((el) => {
    el.innerHTML = emblem(el.dataset.emblem, Number(el.dataset.size) || 62);
  });

  initTooltips();

  /* ---------- header ---------- */
  const head = $("#siteHead");
  const onScroll = () => head.classList.toggle("is-scrolled", window.scrollY > 20);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const navToggle = $("#navToggle");
  const nav = $("#siteNav");
  if (navToggle && nav) {
    const closeNav = () => {
      nav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "Open menu");
    };
    navToggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    $$("a", nav).forEach((a) => a.addEventListener("click", closeNav));
    document.addEventListener("click", (e) => {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(e.target) || navToggle.contains(e.target)) return;
      closeNav();
    });
  }

  /* ---------- auth-aware links ---------- */
  const sessionUser = Keep.getSessionUser();
  if (sessionUser) {
    const relabel = (el, text) => {
      for (const node of el.childNodes) {
        if (node.nodeType === 3 && node.textContent.trim()) {
          node.textContent = " " + text + " ";
          return;
        }
      }
      el.append(text);
    };
    $$("[data-auth-cta]").forEach((el) => {
      el.setAttribute("href", "app.html");
      relabel(el, "Open dashboard");
    });
    $$("[data-auth-link]").forEach((el) => {
      el.setAttribute("href", "app.html");
      relabel(el, "Open app");
    });
  }

  /* ---------- reveal ---------- */
  const revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -50px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- demo chart data ---------- */
  const today = new Date();
  const todayKey = Keep.dateKey(today);
  const xpMap = {};
  const checkinMap = {};
  const hash = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const yearStart = new Date(today.getFullYear(), 0, 1);
  for (let d = new Date(yearStart); d <= today; d = Keep.addDays(d, 1)) {
    const key = Keep.dateKey(d);
    const h = hash(key);
    if (h % 100 < 78) {
      xpMap[key] = 18 + (h % 84);
      checkinMap[key] = 1 + (h % 3);
    }
  }
  // make the current week feel alive, up to today
  const weekStart = Keep.startOfWeek(today);
  const weekValues = [54, 71, 38, 86, 63, 44, 28];
  for (let i = 0; i < 7; i++) {
    const d = Keep.addDays(weekStart, i);
    const key = Keep.dateKey(d);
    if (key > todayKey) continue;
    xpMap[key] = weekValues[i];
    checkinMap[key] = 1 + ((i * 3) % 3);
  }
  // ensure the month has a few standout days
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  for (let i = 0; i < 4; i++) {
    const d = Keep.addDays(monthStart, (i * 7 + 3) % Math.max(1, today.getDate()));
    if (Keep.dateKey(d) <= todayKey) xpMap[Keep.dateKey(d)] = 96 + i * 14;
  }

  const chartEl = $("#landingChart");
  const metaEl = $("#landingChartMeta");
  const rangeEl = $("#landingChartRange");
  const tabs = $("#landingTabs");
  let chartRange = "week";

  function renderChart(range) {
    chartRange = range;
    let result;
    if (range === "month") {
      result = KeepCharts.month({ xp: xpMap, checkins: checkinMap, anchor: today, compact: true });
    } else if (range === "year") {
      result = KeepCharts.year({ xp: xpMap, checkins: checkinMap, anchor: today, compact: true });
    } else {
      result = KeepCharts.week({ xp: xpMap, checkins: checkinMap, anchor: today, compact: true });
    }
    chartEl.innerHTML = result.html;
    const label =
      range === "week" ? "This week" : range === "month" ? result.label : String(today.getFullYear());
    metaEl.innerHTML = `<span>${esc(label)}</span><span class="dot"></span><b>${fmt(
      result.totalXp
    )} XP</b><span class="dot"></span><b>${fmt(result.totalCheckins)} check-ins</b>`;
    rangeEl.textContent =
      range === "week" ? "demo data · 7 days" : range === "month" ? "demo data · month" : "demo data · 365 days";
  }

  if (tabs) {
    tabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-chart-tab]");
      if (!btn) return;
      KeepUI.setPressedGroup(tabs, btn);
      renderChart(btn.dataset.chartTab);
    });
  }
  renderChart("week");

  /* ---------- accordion ---------- */
  const accordion = $("#accordion");
  if (accordion) {
    accordion.addEventListener("click", (e) => {
      const btn = e.target.closest(".acc__q");
      if (!btn) return;
      const item = btn.closest(".acc__item");
      const wasOpen = item.classList.contains("is-open");
      $$(".acc__item", accordion).forEach((it) => {
        it.classList.remove("is-open");
        it.querySelector(".acc__q").setAttribute("aria-expanded", "false");
      });
      if (!wasOpen) {
        item.classList.add("is-open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  }

  /* ---------- footer ---------- */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
