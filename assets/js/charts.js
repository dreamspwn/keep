/* ==========================================================================
   keep. — weekly / monthly / yearly activity charts
   ========================================================================== */
(function () {
  "use strict";

  const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
  const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  const dayTitle = (key) =>
    Keep.parseKey(key).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

  function tipFor(key, xp, checkins) {
    const bits = [];
    if (xp) bits.push(`${xp} XP`);
    if (checkins) bits.push(`${checkins} check-in${checkins === 1 ? "" : "s"}`);
    return `<b>${dayTitle(key)}</b>${bits.length ? " · " + bits.join(" · ") : " · No activity"}`;
  }

  function rangeTotals(xpMap, checkinMap, startKey, endKey) {
    let totalXp = 0;
    let totalCheckins = 0;
    let activeDays = 0;
    let best = { key: null, value: 0 };
    Object.keys(xpMap).forEach((key) => {
      if (key < startKey || key > endKey) return;
      const v = xpMap[key] || 0;
      totalXp += v;
      if (v > 0) activeDays++;
      if (v > best.value) best = { key, value: v };
    });
    Object.keys(checkinMap).forEach((key) => {
      if (key < startKey || key > endKey) return;
      totalCheckins += checkinMap[key] || 0;
    });
    return { totalXp, totalCheckins, activeDays, best };
  }

  function intensity(value, max) {
    if (!value) return 0;
    const r = max ? value / max : 0;
    if (r <= 0.25) return 1;
    if (r <= 0.5) return 2;
    if (r <= 0.75) return 3;
    return 4;
  }

  /* ---------- week ---------- */
  function week(opts) {
    const xpMap = opts.xp || {};
    const checkinMap = opts.checkins || {};
    const anchor = opts.anchor || new Date();
    const start = Keep.startOfWeek(anchor);
    const startKey = Keep.dateKey(start);
    const endKey = Keep.dateKey(Keep.addDays(start, 6));
    const today = Keep.todayKey();
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = Keep.addDays(start, i);
      const key = Keep.dateKey(date);
      return {
        key,
        label: DAY_LETTERS[i],
        date: date.getDate(),
        xp: xpMap[key] || 0,
        checkins: checkinMap[key] || 0,
        isToday: key === today,
        future: key > today,
      };
    });
    const max = Math.max(40, ...days.map((d) => d.xp));
    const total = rangeTotals(xpMap, checkinMap, startKey, endKey);
    const html = `<div class="weekchart ${opts.compact ? "weekchart--compact" : ""}">
      <div class="weekchart__grid">
        ${days
          .map((d) => {
            const height = d.xp ? Math.max(6, (d.xp / max) * 100) : 0;
            return `<div class="weekcol${d.isToday ? " is-today" : ""}${d.future ? " is-future" : ""}" data-tip="${tipFor(
              d.key,
              d.xp,
              d.checkins
            )}" tabindex="0" role="img" aria-label="${dayTitle(d.key)}: ${d.xp} XP">
              <span class="weekcol__value">${d.future ? "" : d.xp ? d.xp : "·"}</span>
              <span class="weekcol__track"><i style="--h:${height}%"></i></span>
              <span class="weekcol__day">${d.label}</span>
              <span class="weekcol__date">${d.date}</span>
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
    return Object.assign(
      { html, startKey, endKey, label: "This week" },
      total
    );
  }

  /* ---------- month ---------- */
  function month(opts) {
    const xpMap = opts.xp || {};
    const checkinMap = opts.checkins || {};
    const anchor = opts.anchor || new Date();
    const year = anchor.getFullYear();
    const m = anchor.getMonth();
    const days = Keep.daysInMonth(anchor);
    const first = new Date(year, m, 1);
    const offset = Keep.dowMon(first);
    const today = Keep.todayKey();
    const startKey = Keep.dateKey(first);
    const endKey = Keep.dateKey(new Date(year, m, days));
    const values = [];
    for (let d = 1; d <= days; d++) {
      const key = Keep.dateKey(new Date(year, m, d));
      values.push(xpMap[key] || 0);
    }
    const max = Math.max(20, ...values);
    const total = rangeTotals(xpMap, checkinMap, startKey, endKey);
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(`<div class="calday is-out" aria-hidden="true"></div>`);
    for (let d = 1; d <= days; d++) {
      const date = new Date(year, m, d);
      const key = Keep.dateKey(date);
      const xp = xpMap[key] || 0;
      const checkins = checkinMap[key] || 0;
      const future = key > today;
      cells.push(`<div class="calday heat lvl-${intensity(xp, max)}${key === today ? " is-today" : ""}${future ? " is-future" : ""}" data-tip="${tipFor(
        key,
        xp,
        checkins
      )}" tabindex="0" role="img" aria-label="${dayTitle(key)}: ${xp} XP">
        <span class="calday__num">${d}</span>
        ${xp ? `<span class="calday__xp">${xp}</span>` : ""}
      </div>`);
    }
    const trailing = (7 - ((offset + days) % 7)) % 7;
    for (let i = 0; i < trailing; i++) cells.push(`<div class="calday is-out" aria-hidden="true"></div>`);
    const html = `<div class="monthchart ${opts.compact ? "monthchart--compact" : ""}">
      <div class="monthchart__head">${DAY_LETTERS.map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="monthchart__grid">${cells.join("")}</div>
    </div>`;
    return Object.assign(
      {
        html,
        startKey,
        endKey,
        label: anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      },
      total
    );
  }

  /* ---------- year ---------- */
  function year(opts) {
    const xpMap = opts.xp || {};
    const checkinMap = opts.checkins || {};
    const year = (opts.anchor || new Date()).getFullYear();
    const today = Keep.todayKey();
    const first = new Date(year, 0, 1);
    const last = new Date(year, 11, 31);
    const gridStart = Keep.startOfWeek(first);
    const totalDays = Math.round((last - gridStart) / 86400000) + 1;
    const weeks = Math.ceil(totalDays / 7);
    const startKey = Keep.dateKey(first);
    const endKey = Keep.dateKey(last);
    const total = rangeTotals(xpMap, checkinMap, startKey, endKey);
    const values = [];
    Object.keys(xpMap).forEach((key) => {
      if (key >= startKey && key <= endKey) values.push(xpMap[key] || 0);
    });
    const max = Math.max(40, ...values);

    let monthLabels = "";
    for (let m = 0; m < 12; m++) {
      const mStart = new Date(year, m, 1);
      const weekIndex = Math.floor((mStart - gridStart) / 86400000 / 7);
      monthLabels += `<span style="left:${weekIndex * 14}px">${MONTH_SHORT[m]}</span>`;
    }

    const cells = [];
    for (let w = 0; w < weeks; w++) {
      for (let d = 0; d < 7; d++) {
        const date = Keep.addDays(gridStart, w * 7 + d);
        if (date.getFullYear() !== year) {
          cells.push(`<div class="yearchart__cell is-out" aria-hidden="true"></div>`);
          continue;
        }
        const key = Keep.dateKey(date);
        const xp = xpMap[key] || 0;
        const checkins = checkinMap[key] || 0;
        cells.push(`<div class="yearchart__cell heat lvl-${intensity(xp, max)}${
          key === today ? " is-today" : ""
        }" data-tip="${tipFor(key, xp, checkins)}" tabindex="0" role="img" aria-label="${dayTitle(
          key
        )}: ${xp} XP"></div>`);
      }
    }

    const html = `<div class="yearchart ${opts.compact ? "yearchart--compact" : ""}">
      <div class="yearchart__scroll">
        <div class="yearchart__inner" style="width:${weeks * 14}px">
          <div class="yearchart__months" style="height:14px">${monthLabels}</div>
          <div class="yearchart__grid" style="grid-template-rows:repeat(7,11px);grid-auto-columns:11px;grid-auto-flow:column;gap:3px">${cells.join(
            ""
          )}</div>
        </div>
      </div>
    </div>`;
    return Object.assign(
      { html, startKey, endKey, label: String(year) },
      total
    );
  }

  window.KeepCharts = { week, month, year, intensity };
})();
