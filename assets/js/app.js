/* ==========================================================================
   keep. — dashboard application
   ========================================================================== */
(function () {
  "use strict";

  const UI = window.KeepUI;
  const {
    $,
    $$,
    esc,
    fmt,
    emblem,
    tierChip,
    avatar,
    icon,
    toast,
    openModal,
    closeModal,
    compressImage,
    dueLabel,
    plural,
  } = UI;

  const state = {
    user: Keep.getSessionUser(),
    view: "overview",
    streakFilter: "all",
    taskFilter: "all",
    range: "week",
    anchor: new Date(),
    leaderRange: "week",
    editingStreakId: null,
    detailId: null,
    selectedEmoji: "🏃",
    selectedColor: "lav",
    selectedFreq: "daily",
    selectedDays: [0, 1, 2, 3, 4],
    settingsAvatar: "",
  };

  if (!state.user) {
    window.location.replace("signin.html");
    return;
  }

  const VIEW_META = {
    overview: "Overview",
    streaks: "Streaks",
    tasks: "Tasks",
    rankings: "Rankings",
  };
  const ALLOWED_VIEWS = Object.keys(VIEW_META);

  const ACCENTS = {
    lav: "#c083ff",
    mint: "#97fce4",
    gold: "#e7c67d",
    coral: "#ff8a70",
    sky: "#9dc4ff",
    rose: "#ffa6c9",
  };
  const COLORS = ["lav", "mint", "gold", "coral", "sky", "rose"];
  const EMOJIS = [
    "🏃",
    "📖",
    "🧠",
    "✏️",
    "💪",
    "🧘",
    "💧",
    "🥗",
    "🌙",
    "☀️",
    "🎸",
    "🎨",
    "💻",
    "🧹",
    "📝",
    "🚴",
    "🏊",
    "🗣️",
    "💸",
    "🌱",
  ];
  const PRIORITIES = { low: "Low", med: "Medium", high: "High" };

  /* ---------------------------------------------------------------- helpers */

  function syncUser() {
    state.user = Keep.getSessionUser();
    if (!state.user) {
      window.location.replace("signin.html");
      return false;
    }
    return true;
  }

  function accentOf(streak) {
    return ACCENTS[streak.color] || ACCENTS.lav;
  }

  function firstName(name) {
    return String(name || "").trim().split(/\s+/)[0] || "there";
  }

  function md(date) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function longDate(date) {
    return date
      .toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
      .toUpperCase();
  }

  function cadenceLabel(streak) {
    if (streak.cadence === "weekdays") return "Weekdays";
    if (streak.cadence === "custom") {
      const labels = (streak.days || []).map((d) => Keep.DAY_NAMES[d]).join(" · ");
      return labels || "Custom days";
    }
    return "Every day";
  }

  function nextScheduledLabel(streak) {
    for (let i = 1; i <= 7; i++) {
      const d = Keep.addDays(new Date(), i);
      if (Keep.isScheduled(streak, d)) return Keep.DAY_NAMES[Keep.dowMon(d)];
    }
    return "soon";
  }

  function earnedTodayFor(streak) {
    const key = Keep.todayKey();
    return (state.user.xpLog || []).reduce((sum, entry) => {
      if (entry.at === key && entry.source === "checkin" && entry.streakId === streak.id) {
        return sum + (Number(entry.amount) || 0);
      }
      return sum;
    }, 0);
  }

  function xpEarnedToday() {
    const key = Keep.todayKey();
    return (state.user.xpLog || []).reduce((sum, entry) => {
      if (entry.at === key) return sum + (Number(entry.amount) || 0);
      return sum;
    }, 0);
  }

  function dueStreakIds() {
    return new Set(Keep.stats(state.user).due.map((s) => s.id));
  }

  function sortStreaks(a, b) {
    const weight = (streak) => {
      if (Keep.streakDueToday(streak) && !Keep.checkedToday(streak)) return 0;
      if (!Keep.streakDueToday(streak)) return 1;
      return 2;
    };
    return (
      weight(a) - weight(b) ||
      Keep.streakCurrentAt(b) - Keep.streakCurrentAt(a) ||
      a.name.localeCompare(b.name)
    );
  }

  function sortOpenTodos(a, b) {
    const ad = a.due || "9999-12-31";
    const bd = b.due || "9999-12-31";
    if (ad !== bd) return ad.localeCompare(bd);
    const w = { high: 0, med: 1, low: 2 };
    return (w[a.priority] ?? 1) - (w[b.priority] ?? 1) || String(a.createdAt).localeCompare(String(b.createdAt));
  }

  function sortDoneTodos(a, b) {
    return String(b.completedAt || "").localeCompare(String(a.completedAt || ""));
  }

  function emptyStreakMarkup(title, copy, cta) {
    return `<div class="streak-empty-state" style="grid-column:1/-1">
      <div class="empty">
        <span class="empty__icon">${icon("flame", 20)}</span>
        <h4>${esc(title)}</h4>
        <p>${esc(copy)}</p>
        ${cta ? `<button class="btn btn--primary btn--sm" type="button" data-new-streak>${esc(cta)}</button>` : ""}
      </div>
    </div>`;
  }

  function emptyTaskMarkup(title, copy, filter) {
    return `<div class="streak-empty-state">
      <div class="empty">
        <span class="empty__icon">${icon(filter === "done" ? "trophy" : "list", 20)}</span>
        <h4>${esc(title)}</h4>
        <p>${esc(copy)}</p>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------- refresh */

  function refresh() {
    if (!syncUser()) return;
    renderShell();
    renderOverview();
    renderStreaksView();
    renderTasksView();
    renderRankingsView();
    const detail = $("#streakDetailModal");
    if (state.detailId) {
      if (detail && !detail.hidden) renderStreakDetail(state.detailId);
      else state.detailId = null;
    }
  }

  /* ------------------------------------------------------------ app chrome */

  function renderShell() {
    const user = state.user;
    const standing = Keep.stats(user);
    const rank = standing.rank;
    const level = standing.level;

    const today = new Date()
      .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
      .toUpperCase()
      .replace(",", " ·");
    $("#topDate").textContent = today;

    $("#userCardAvatar").innerHTML = avatar(user);
    $("#userCardName").textContent = user.name;
    $("#userCardHandle").textContent = "@" + user.username;
    $("#topAvatar").innerHTML = avatar(user);

    $("#navStreakCount").textContent = standing.streaks.length;
    $("#navTaskCount").textContent = standing.openTodos;

    $("#sideRank").innerHTML = `
      <div class="side-rank__top"><span>Your rank</span><b>Lvl ${level.level}</b></div>
      <div class="side-rank__row">
        ${emblem(rank.rank.key, 26)}
        <div>
          <div class="side-rank__name">${esc(rank.rank.name)}</div>
          <div class="side-rank__xp">${fmt(standing.xp)} XP</div>
        </div>
      </div>
      <div class="xpbar" style="--bar-from:${rank.rank.deep};--bar-to:${rank.rank.color}">
        <span class="xpbar__fill" style="--pct:${rank.pct}%"></span>
      </div>`;
  }

  /* --------------------------------------------------------------- overview */

  function renderOverview() {
    const standing = Keep.stats(state.user);
    const hour = new Date().getHours();
    const greeting =
      hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

    $("#overviewDate").innerHTML = `<i class="sq"></i> ${esc(longDate(new Date()))}`;
    $("#greeting").textContent = `${greeting}, ${firstName(state.user.name)}.`;

    const scheduled = standing.streaks.filter((s) => Keep.streakDueToday(s));
    const due = standing.due;
    const done = standing.done;
    let sub = "Small check-ins, stacked daily.";
    if (!standing.streaks.length) {
      sub = "Create your first streak and put day one on the board.";
    } else if (!scheduled.length) {
      sub = "No rituals scheduled today. Rest is part of the system.";
    } else if (!due.length) {
      sub = `${plural(scheduled.length, "check-in")} done today. The chain holds.`;
    } else if (done.length) {
      sub = `${done.length} in, ${due.length} to go. Keep the chain warm.`;
    } else {
      sub = `${plural(due.length, "check-in")} waiting today. Small taps compound.`;
    }
    $("#greetingSub").textContent = sub;

    renderRankPanel(standing);
    renderTodayPanel(standing);
    renderStatStrip(standing);
    renderActivity();
    renderOverviewStreaks(standing);
    renderOverviewTodos(standing);
  }

  function renderRankPanel(standing) {
    const rank = standing.rank;
    const level = standing.level;
    const leader = Keep.leaderboard(state.user, "week");
    const nextLabel = rank.next
      ? `${fmt(rank.toNext)} XP to ${rank.next.name}`
      : "Peak tier reached";

    $("#rankPanel").innerHTML = `
      <div class="rank-panel__head">
        <span>Your standing</span>
        ${tierChip(rank.rank.key)}
      </div>
      <div class="rank-panel__body">
        <div class="rank-panel__emblem">${emblem(rank.rank.key, 116)}</div>
        <div class="rank-panel__info">
          <div class="rank-panel__eyebrow">CURRENT RANK · LEVEL ${level.level}</div>
          <div class="rank-panel__name">${esc(rank.rank.name)}</div>
          <div class="rank-panel__xprow">
            <span><b>${fmt(standing.xp)} XP</b> total</span>
            <span>${esc(nextLabel)}</span>
          </div>
          <div class="rank-panel__xp">
            <div class="xpbar" style="--bar-from:${rank.rank.deep};--bar-to:${rank.rank.color}">
              <span class="xpbar__fill" style="--pct:${rank.pct}%"></span>
            </div>
          </div>
          <div class="rank-panel__level"><i></i> LEVEL ${level.level} · ${fmt(level.toNext)} XP TO LEVEL ${level.level + 1}</div>
        </div>
      </div>
      <div class="rank-panel__foot">
        <div class="rank-panel__stat"><b>${fmt(standing.record)}</b><span>Record streak</span></div>
        <div class="rank-panel__stat"><b>${fmt(standing.weekXp)}</b><span>XP this week</span></div>
        <div class="rank-panel__stat"><b>#${leader.me.position}</b><span>Weekly rank</span></div>
      </div>`;
  }

  function renderTodayPanel(standing) {
    const scheduled = standing.streaks.filter((s) => Keep.streakDueToday(s));
    const ordered = [...scheduled].sort((a, b) => {
      const ad = Keep.checkedToday(a) ? 1 : 0;
      const bd = Keep.checkedToday(b) ? 1 : 0;
      return ad - bd || Keep.streakCurrentAt(b) - Keep.streakCurrentAt(a);
    });
    const done = scheduled.filter((s) => Keep.checkedToday(s));
    const pct = scheduled.length ? Math.round((done.length / scheduled.length) * 100) : 0;
    const dateText = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });

    let body;
    if (!standing.streaks.length) {
      body = `<div class="today-list">
        <div class="today-empty">
          <span class="today-empty__icon">${icon("spark", 16)}</span>
          <b>The board is empty.</b>
          <p>Start with one small ritual. Tomorrow you'll have a chain.</p>
          <button class="btn btn--primary btn--sm" type="button" data-new-streak>Create a streak</button>
        </div>
      </div>`;
    } else if (!ordered.length) {
      body = `<div class="today-list">
        <div class="today-empty">
          <span class="today-empty__icon">${icon("spark", 16)}</span>
          <b>Rest day.</b>
          <p>Nothing scheduled today. Recovery is part of keeping a streak.</p>
          <button class="btn btn--ghost btn--sm" type="button" data-view-link="streaks">Browse streaks</button>
        </div>
      </div>`;
    } else {
      body = `<div class="today-list">
        ${ordered
          .map((streak) => {
            const isDone = Keep.checkedToday(streak);
            const current = Keep.streakCurrentAt(streak);
            const readyXp = Keep.streakXpFor(streak, current + 1).total;
            const earned = isDone ? earnedTodayFor(streak) : 0;
            const meta = isDone
              ? `Done today · +${earned} XP`
              : `+${readyXp} XP ready${current ? ` · ${current} day streak` : ""}`;
            return `<div class="today-row${isDone ? " is-done" : ""}">
              <span class="today-row__icon" style="--accent:${accentOf(streak)}">${esc(streak.emoji)}</span>
              <div class="today-row__main">
                <div class="today-row__name">${esc(streak.name)}</div>
                <div class="today-row__meta">${meta}</div>
              </div>
              <button class="today-check" type="button" ${
                isDone
                  ? 'disabled aria-label="Already checked in today"'
                  : `data-checkin="${streak.id}" aria-label="Check in to ${esc(streak.name)}"`
              }>${icon("check", 12, 2.2)}</button>
            </div>`;
          })
          .join("")}
      </div>`;
    }

    const foot = ordered.length
      ? `<div class="today-panel__foot">
          <span>${fmt(xpEarnedToday())} XP earned today</span>
          <button class="block-link" type="button" data-view-link="streaks">All streaks →</button>
        </div>`
      : "";

    $("#todayPanel").innerHTML = `
      <div class="today-panel__head">
        <div class="today-panel__headcopy">
          <p class="panel-label">Today</p>
          <div class="today-panel__date">${esc(dateText)}</div>
        </div>
        <div class="today-ring" aria-label="${done.length} of ${scheduled.length} check-ins complete">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle class="track" cx="20" cy="20" r="16.5"></circle>
            <circle class="bar" cx="20" cy="20" r="16.5" pathLength="100" stroke-dasharray="${pct} 100"></circle>
          </svg>
          <span>${done.length}/${scheduled.length}</span>
        </div>
      </div>
      ${body}
      ${foot}`;
  }

  function renderStatStrip(standing) {
    const doneToday = (state.user.todos || []).filter(
      (t) => t.done && t.completedAt && Keep.dateKey(new Date(t.completedAt)) === Keep.todayKey()
    ).length;
    const cells = [
      {
        label: "Record streak",
        value: fmt(standing.record),
        unit: "days",
        note: `Best current · ${fmt(standing.bestCurrent)} days`,
        icon: "flame",
      },
      {
        label: "Total check-ins",
        value: fmt(standing.totalCheckins),
        unit: "",
        note: `${fmt(standing.activeDays)} active days`,
        icon: "check",
      },
      {
        label: "30-day completion",
        value: `${standing.completion}%`,
        unit: "",
        note: standing.streaks.length ? `Across ${plural(standing.streaks.length, "streak")}` : "No streaks yet",
        icon: "target",
      },
      {
        label: "Open tasks",
        value: fmt(standing.openTodos),
        unit: "",
        note: `${doneToday} done today · ${standing.dueTodos} due`,
        icon: "list",
      },
    ];
    $("#statStrip").innerHTML = cells
      .map(
        (cell) => `<div class="stat-cell">
          <div class="stat-cell__top"><span>${cell.label}</span>${icon(cell.icon, 13)}</div>
          <div class="stat-cell__value"><b>${cell.value}</b>${cell.unit ? `<small>${cell.unit}</small>` : ""}</div>
          <div class="stat-cell__note">${esc(cell.note)}</div>
        </div>`
      )
      .join("");
  }

  /* -------------------------------------------------------------- overview cards */

  function renderOverviewStreaks(standing) {
    const all = standing.streaks || [];
    const shown = [...all].sort(sortStreaks).slice(0, 4);
    const dueCount = standing.due.length;
    $("#overviewStreakCount").textContent = all.length
      ? `${all.length} active · ${dueCount} due`
      : "None yet";

    const grid = $("#overviewStreaks");
    if (!all.length) {
      grid.innerHTML = emptyStreakMarkup(
        "No streaks yet.",
        "Pick one small ritual and put day one on the board.",
        "Create your first streak"
      );
      return;
    }
    grid.innerHTML = shown.map((streak) => streakCardHTML(streak)).join("");
  }

  function renderOverviewTodos(standing) {
    const open = (state.user.todos || []).filter((t) => !t.done).sort(sortOpenTodos);
    const doneToday = (state.user.todos || []).filter(
      (t) => t.done && t.completedAt && Keep.dateKey(new Date(t.completedAt)) === Keep.todayKey()
    ).length;
    $("#overviewTaskCount").textContent = open.length ? `${open.length} open` : "Clear";
    $("#overviewTodoFoot").innerHTML = `<b>${open.length} open</b> · ${doneToday} done today`;
    $("#overviewTodos").innerHTML = open.length
      ? open.slice(0, 5).map((todo) => todoRowHTML(todo)).join("")
      : `<div class="empty" style="padding:26px 18px">
          <span class="empty__icon">${icon("check", 18)}</span>
          <h4>List clear.</h4>
          <p>Add something above, or enjoy the quiet.</p>
        </div>`;
  }


  /* ---------------------------------------------------------------- activity */

  function atCurrentPeriod(anchor, range) {
    const now = new Date();
    if (range === "week") {
      return Keep.dateKey(Keep.startOfWeek(anchor)) === Keep.dateKey(Keep.startOfWeek(now));
    }
    if (range === "month") {
      return anchor.getFullYear() === now.getFullYear() && anchor.getMonth() === now.getMonth();
    }
    return anchor.getFullYear() === now.getFullYear();
  }

  function shiftAnchor(delta) {
    if (state.range === "week") {
      state.anchor = Keep.addDays(state.anchor, delta * 7);
    } else if (state.range === "month") {
      state.anchor = new Date(state.anchor.getFullYear(), state.anchor.getMonth() + delta, 1);
    } else {
      state.anchor = new Date(state.anchor.getFullYear() + delta, 0, 1);
    }
  }

  function rangeLabel(range, anchor, chartLabel) {
    if (range === "week") {
      const start = Keep.startOfWeek(anchor);
      const end = Keep.addDays(start, 6);
      return `${md(start)} – ${md(end)}`;
    }
    return chartLabel;
  }

  function renderActivity() {
    const xp = Keep.xpByDay(state.user);
    const checkins = Keep.checkinsByDay(state.user);
    const result = KeepCharts[state.range]({
      xp,
      checkins,
      anchor: state.anchor,
      compact: false,
    });

    $$("#rangeTabs button").forEach((btn) => {
      const on = btn.dataset.range === state.range;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });

    const thisPeriod = atCurrentPeriod(state.anchor, state.range);
    $("#rangeNav").innerHTML = `
      <button type="button" data-range-prev aria-label="Previous ${state.range}">${icon("chevL", 11, 2)}</button>
      <span>${esc(rangeLabel(state.range, state.anchor, result.label))}</span>
      <button type="button" data-range-next aria-label="Next ${state.range}" ${thisPeriod ? "disabled" : ""}>${icon(
      "chevR",
      11,
      2
    )}</button>`;

    const best = result.best && result.best.key
      ? `<span class="dot"></span><span>Best day <b>${fmt(result.best.value)} XP</b></span>`
      : "";
    $("#rangeStats").innerHTML = `
      <span><b>${fmt(result.totalXp)}</b> XP</span>
      <span class="dot"></span>
      <span><b>${fmt(result.totalCheckins)}</b> check-ins</span>
      <span class="dot"></span>
      <span><b>${fmt(result.activeDays)}</b> active days</span>
      ${best}`;
    $("#activityChart").innerHTML = result.html;

    const scale = `<span class="legend-scale"><span>Less</span>${[0, 1, 2, 3, 4]
      .map((level) => `<span class="heat lvl-${level}"></span>`)
      .join("")}<span>More</span></span>`;
    $("#chartLegend").innerHTML = `
      <span class="legend-title">${
        state.range === "week" ? "XP per day · hover a bar" : "Daily intensity · hover a cell"
      }</span>
      ${state.range === "week" ? "" : scale}`;
  }

  /* ------------------------------------------------------------ streak cards */

  function streakCardHTML(streak) {
    const current = Keep.streakCurrentAt(streak);
    const best = Math.max(streak.best || 0, current);
    const isDue = Keep.streakDueToday(streak);
    const isDone = Keep.checkedToday(streak);
    const week = Keep.streakWeek(streak);
    const readyXp = Keep.streakXpFor(streak, current + 1).total;

    let status;
    let action;
    if (isDone) {
      status = `<b>+${fmt(earnedTodayFor(streak))} XP</b> earned today`;
      action = `<button class="btn btn--ghost btn--sm streak-check is-done" type="button" disabled>${icon(
        "check",
        12,
        2.2
      )}Done</button>`;
    } else if (isDue) {
      status = `<b>+${fmt(readyXp)} XP</b> ready today`;
      action = `<button class="btn btn--primary btn--sm streak-check" type="button" data-checkin="${streak.id}">Check in</button>`;
    } else {
      status = `Rest day · next ${esc(nextScheduledLabel(streak))}`;
      action = `<button class="btn btn--ghost btn--sm streak-check" type="button" disabled>Rest day</button>`;
    }

    const dots = week
      .map((day) => {
        const cls = [
          "streak-day",
          day.done ? "is-done" : "",
          day.scheduled && !day.done ? "" : "is-rest",
          day.today ? "is-today" : "",
          day.future ? "is-future" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<span class="${cls}"><i></i><em>${day.label}</em></span>`;
      })
      .join("");

    return `<article class="streak-card" style="--accent:${accentOf(streak)}" data-open-streak="${streak.id}">
      <div class="streak-card__top">
        <span class="streak-icon">${esc(streak.emoji)}</span>
        <div class="streak-card__name">
          <h3>${esc(streak.name)}</h3>
          <p>${esc(cadenceLabel(streak))}</p>
        </div>
        <button class="streak-menu" type="button" data-open-streak="${streak.id}" aria-label="Open ${esc(
      streak.name
    )}">${icon("dots", 14)}</button>
      </div>
      <div class="streak-card__mid">
        <div class="streak-current"><b>${fmt(current)}</b><span>day${current === 1 ? "" : "s"} kept</span></div>
        <div class="streak-best">Best<b>${fmt(best)}</b></div>
      </div>
      <div class="streak-week" aria-label="This week">${dots}</div>
      <div class="streak-card__foot">
        <div class="streak-status">${status}</div>
        ${action}
      </div>
    </article>`;
  }

  /* --------------------------------------------------------------- streaks */

  function renderStreaksView() {
    const all = state.user.streaks || [];
    const due = all.filter((s) => Keep.streakDueToday(s) && !Keep.checkedToday(s));
    const done = all.filter((s) => Keep.streakDueToday(s) && Keep.checkedToday(s));
    const rest = all.filter((s) => !Keep.streakDueToday(s));
    const counts = { all: all.length, due: due.length, done: done.length, rest: rest.length };

    $$("#streakFilters [data-filter-count]").forEach((el) => {
      el.textContent = counts[el.dataset.filterCount] ?? 0;
    });
    $$("#streakFilters [data-streak-filter]").forEach((btn) => {
      const on = btn.dataset.streakFilter === state.streakFilter;
      btn.classList.toggle("is-active", on);
    });

    const pool =
      state.streakFilter === "due"
        ? due
        : state.streakFilter === "done"
        ? done
        : state.streakFilter === "rest"
        ? rest
        : all;
    const shown = [...pool].sort(sortStreaks);
    const totalCurrent = all.reduce((sum, s) => sum + Keep.streakCurrentAt(s), 0);

    $("#streakSummary").innerHTML = `
      <span><b>${all.length}</b> active</span>
      <span class="dot"></span>
      <span><b>${due.length}</b> due today</span>
      <span class="dot"></span>
      <span><b>${fmt(totalCurrent)}</b> days currently kept</span>`;

    const grid = $("#streakGrid");
    if (!writtenEmpty(shown, grid)) {
      grid.innerHTML = shown.map((streak) => streakCardHTML(streak)).join("");
    }
  }

  function writtenEmpty(shown, grid) {
    if (shown.length) return false;
    const all = (state.user.streaks || []).length;
    if (!all) {
      grid.innerHTML = emptyStreakMarkup(
        "No streaks yet.",
        "A streak can be one push-up, one page, one line. Start smaller than feels impressive.",
        "Create your first streak"
      );
    } else if (state.streakFilter === "done") {
      grid.innerHTML = emptyStreakMarkup(
        "Nothing checked in yet.",
        "Today's chain is still waiting. The first tap is the hardest one.",
        "Create another streak"
      );
    } else if (state.streakFilter === "due") {
      grid.innerHTML = emptyStreakMarkup(
        "Nothing due today.",
        "All scheduled check-ins are done, or today is a rest day. Either way, the chain holds.",
        "Create another streak"
      );
    } else if (state.streakFilter === "rest") {
      grid.innerHTML = emptyStreakMarkup(
        "No rest days.",
        "Every active streak is scheduled today. Rest days will show up here when they arrive.",
        "Create another streak"
      );
    } else {
      grid.innerHTML = emptyStreakMarkup(
        "Quiet in here.",
        "No streaks match this filter. Try another view or start a new ritual.",
        "New streak"
      );
    }
    return true;
  }

  /* ------------------------------------------------------------- task rows */

  function todoRowHTML(todo) {
    const open = !todo.done;
    const overdue = open && todo.due && todo.due < Keep.todayKey();
    const priority = PRIORITIES[todo.priority] || "Medium";
    const meta = [];
    meta.push(`<span class="priority priority--${esc(todo.priority || "med")}"><i></i>${priority}</span>`);
    if (todo.due) {
      meta.push(
        `<span class="${overdue ? "due-overdue" : ""}">${esc(dueLabel(todo.due))}${
          overdue ? " · overdue" : ""
        }</span>`
      );
    } else {
      meta.push("<span>Someday</span>");
    }

    return `<div class="todo-row${todo.done ? " is-done" : ""}">
      <button class="todo-check" type="button" data-toggle-todo="${todo.id}" aria-pressed="${
      todo.done
    }" aria-label="${todo.done ? "Mark incomplete" : "Complete"}: ${esc(todo.title)}">${icon(
      "check",
      9,
      2.6
    )}</button>
      <div class="todo-main">
        <div class="todo-title">${esc(todo.title)}</div>
        <div class="todo-meta">${meta.join("")}</div>
      </div>
      <button class="todo-del" type="button" data-del-todo="${todo.id}" aria-label="Delete task: ${esc(
      todo.title
    )}">${icon("trash", 12)}</button>
    </div>`;
  }

  function taskListHTML(todos) {
    return `<div class="task-list">${todos.map((todo) => todoRowHTML(todo)).join("")}</div>`;
  }

  function taskGroupHTML(label, todos) {
    if (!todos.length) return "";
    return `<div class="task-group">
      <div class="task-group__head"><span>${esc(label)}</span><span class="tag">${todos.length}</span><span class="line"></span></div>
      ${taskListHTML(todos)}
    </div>`;
  }

  /* ----------------------------------------------------------------- tasks */

  function renderTasksView() {
    const todos = state.user.todos || [];
    const open = todos.filter((t) => !t.done);
    const done = todos.filter((t) => t.done);
    const todayKey = Keep.todayKey();
    const overdue = open.filter((t) => t.due && t.due < todayKey).sort(sortOpenTodos);
    const dueToday = open.filter((t) => t.due === todayKey).sort(sortOpenTodos);
    const upcoming = open.filter((t) => t.due && t.due > todayKey).sort(sortOpenTodos);
    const someday = open.filter((t) => !t.due).sort(sortOpenTodos);
    const doneSorted = [...done].sort(sortDoneTodos);

    $$("#taskFilters [data-task-filter]").forEach((btn) => {
      const on = btn.dataset.taskFilter === state.taskFilter;
      btn.classList.toggle("is-active", on);
    });

    $("#taskSummary").innerHTML = `
      <span><b>${open.length}</b> open</span>
      <span class="dot"></span>
      <span><b>${dueToday.length + overdue.length}</b> due now</span>
      <span class="dot"></span>
      <span><b>${overdue.length}</b> overdue</span>
      <span class="dot"></span>
      <span><b>${done.length}</b> done</span>`;

    let html = "";
    if (state.taskFilter === "all") {
      html =
        taskGroupHTML("Overdue", overdue) +
        taskGroupHTML("Today", dueToday) +
        taskGroupHTML("Upcoming", upcoming) +
        taskGroupHTML("Someday", someday) +
        taskGroupHTML("Done", doneSorted);
    } else if (state.taskFilter === "today") {
      html = taskGroupHTML("Overdue", overdue) + taskGroupHTML("Today", dueToday);
    } else if (state.taskFilter === "upcoming") {
      html = taskGroupHTML("Upcoming", upcoming);
    } else {
      html = taskGroupHTML("Done", doneSorted);
    }

    if (!html) {
      if (!todos.length) {
        html = emptyTaskMarkup(
          "The list is clear.",
          "Add a task above. Completing one is worth 5 XP; reopening it takes the XP back.",
          state.taskFilter
        );
      } else if (state.taskFilter === "today") {
        html = emptyTaskMarkup(
          "Nothing due now.",
          "No overdue or same-day tasks. Use the space to get ahead on something upcoming.",
          state.taskFilter
        );
      } else if (state.taskFilter === "upcoming") {
        html = emptyTaskMarkup(
          "Nothing upcoming.",
          "Everything on the list is due today, overdue, or undated.",
          state.taskFilter
        );
      } else {
        html = emptyTaskMarkup(
          "No completed tasks yet.",
          "Check something off and it will appear here with the XP it earned.",
          state.taskFilter
        );
      }
    }
    $("#taskGroups").innerHTML = html;
  }

  /* -------------------------------------------------------------- rankings */

  function renderRankingsView() {
    const standing = Keep.stats(state.user);
    const leader = Keep.leaderboard(state.user, state.leaderRange);
    const top = leader.entries.slice(0, 3);
    const rest = leader.entries.slice(3);
    const rangeName =
      state.leaderRange === "week" ? "this week" : state.leaderRange === "month" ? "this month" : "all time";

    $$("#leaderTabs button").forEach((btn) => {
      const on = btn.dataset.leader === state.leaderRange;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });

    $("#leaderTitle").textContent =
      state.leaderRange === "week"
        ? "This week's leaders."
        : state.leaderRange === "month"
        ? "This month's leaders."
        : "All-time leaders.";

    const order = [top[1], top[0], top[2]].filter(Boolean);
    $("#podium").innerHTML = order
      .map((entry) => {
        const rank = Keep.rankForXp(entry.totalXp).rank;
        return `<div class="podium-card podium-card--${entry.position}${
          entry.isUser ? " podium-card--me" : ""
        }">
          <span class="podium__place">0${entry.position}</span>
          <div class="podium__avatar">
            ${avatar(entry)}
            <span class="podium__emblem">${emblem(rank.key, 26)}</span>
          </div>
          <div class="podium__name">${esc(entry.name)}${entry.isUser ? " · you" : ""}</div>
          <div class="podium__handle">@${esc(entry.handle)}</div>
          <div class="podium__value">${fmt(entry.value)}<small>XP</small></div>
        </div>`;
      })
      .join("");

    $("#leaderList").innerHTML = rest
      .map((entry) => {
        const rank = Keep.rankForXp(entry.totalXp).rank;
        return `<div class="leader-row${entry.isUser ? " is-me" : ""}">
          <span class="leader-pos">${String(entry.position).padStart(2, "0")}</span>
          <div class="leader-user">
            ${avatar(entry)}
            <div class="leader-name">
              <b>${esc(entry.name)}${entry.isUser ? '<span class="leader-you">You</span>' : ""}</b>
              <span>@${esc(entry.handle)}</span>
            </div>
          </div>
          <span class="leader-tier">${tierChip(rank.key)}</span>
          <span class="leader-value">${fmt(entry.value)}<small>XP</small></span>
        </div>`;
      })
      .join("");

    $("#leaderboardNote").textContent = `You're #${leader.me.position} of ${leader.total} for ${rangeName} · demo rivals only`;

    const rank = standing.rank;
    const level = standing.level;
    const nextText = rank.next ? `${fmt(rank.toNext)} to ${rank.next.name}` : "peak tier";
    $("#ladderCurrent").innerHTML = `
      ${emblem(rank.rank.key, 52)}
      <div class="ladder-current__info">
        <div class="ladder-current__name">${esc(rank.rank.name)}</div>
        <div class="ladder-current__meta">Level ${level.level} · ${fmt(standing.xp)} XP · ${esc(nextText)}</div>
        <div class="xpbar" style="--bar-from:${rank.rank.deep};--bar-to:${rank.rank.color}">
          <span class="xpbar__fill" style="--pct:${rank.pct}%"></span>
        </div>
      </div>`;

    $("#ladderList").innerHTML = Keep.RANKS.map((tier, index) => {
      const passed = standing.xp >= tier.min;
      const current = index === rank.index;
      return `<div class="ladder-row${passed ? " is-passed" : ""}${current ? " is-current" : ""}">
        ${emblem(tier.key, 24)}
        <span class="ladder-name">${esc(tier.name)}</span>
        ${
          current
            ? '<span class="ladder-current-chip">You</span>'
            : passed
            ? `<span class="lock" style="color:${tier.color}">${icon("check", 10, 2.4)}</span>`
            : `<span class="lock">${icon("lock", 10)}</span>`
        }
        <span class="ladder-xp">${fmt(tier.min)} XP</span>
      </div>`;
    }).join("");
  }


  /* --------------------------------------------------------- streak detail */

  function renderStreakDetail(id) {
    const streak = (state.user.streaks || []).find((s) => s.id === id);
    if (!streak) {
      state.detailId = null;
      closeModal("streakDetailModal");
      return;
    }
    state.detailId = id;
    const current = Keep.streakCurrentAt(streak);
    const best = Math.max(streak.best || 0, current);
    const history = new Set(streak.history || []);
    const today = new Date();
    const todayKey = Keep.todayKey();
    const start = Keep.addDays(Keep.startOfWeek(today), -77);
    const isDone = Keep.checkedToday(streak);
    const isDue = Keep.streakDueToday(streak);
    const readyXp = Keep.streakXpFor(streak, current + 1).total;
    const created = new Date(streak.createdAt || Date.now());
    const age = Math.max(1, Math.floor((Keep.startOfDay(today) - Keep.startOfDay(created)) / 86400000) + 1);

    const cells = Array.from({ length: 84 }, (_, i) => {
      const date = Keep.addDays(start, i);
      const key = Keep.dateKey(date);
      const done = history.has(key);
      const scheduled = Keep.isScheduled(streak, date);
      const future = key > todayKey;
      const cls = [
        "heat-cell",
        !scheduled ? "is-rest" : "",
        done ? "is-done" : "",
        key === todayKey ? "is-today" : "",
        future ? "is-future" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const title = `${date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      })} · ${done ? "kept" : future ? "upcoming" : scheduled ? "missed" : "rest day"}`;
      return `<i class="${cls}" title="${esc(title)}"></i>`;
    }).join("");

    let checkBtn;
    if (isDone) {
      checkBtn = `<button class="btn btn--ghost btn--sm detail-check-large" type="button" disabled>${icon(
        "check",
        13,
        2.2
      )}Done today · +${fmt(earnedTodayFor(streak))} XP</button>`;
    } else if (isDue) {
      checkBtn = `<button class="btn btn--primary btn--sm detail-check-large" type="button" data-checkin="${streak.id}">Check in · +${fmt(
        readyXp
      )} XP</button>`;
    } else {
      checkBtn = `<button class="btn btn--ghost btn--sm detail-check-large" type="button" disabled>Rest day · next ${esc(
        nextScheduledLabel(streak)
      )}</button>`;
    }

    $("#streakDetailContent").innerHTML = `
      <div class="detail-head">
        <span class="streak-icon" style="--accent:${accentOf(streak)}">${esc(streak.emoji)}</span>
        <div>
          <h2 id="detailTitle">${esc(streak.name)}</h2>
          <p>${esc(cadenceLabel(streak))} · since ${created.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}</p>
        </div>
      </div>
      ${streak.desc ? `<p class="detail-desc">${esc(streak.desc)}</p>` : ""}
      <div class="detail-stats">
        <div class="detail-stat"><b>${fmt(current)}</b><span>Current streak</span></div>
        <div class="detail-stat"><b>${fmt(best)}</b><span>Personal best</span></div>
        <div class="detail-stat"><b>${fmt((streak.history || []).length)}</b><span>Total check-ins</span></div>
        <div class="detail-stat"><b>${fmt(age)}</b><span>Days on the board</span></div>
      </div>
      <div class="detail-heat-wrap" style="--accent:${accentOf(streak)}">
        <div class="detail-heat-head">
          <span>Last 12 weeks</span>
          <span class="legend-scale"><span class="heat lvl-4"></span> kept <span class="heat"></span> rest / missed</span>
        </div>
        <div class="detail-heat">${cells}</div>
      </div>
      <div class="detail-actions">
        <div>${checkBtn}<div class="detail-date" style="margin-top:7px;text-align:center">${esc(
      cadenceLabel(streak)
    )} · best ${fmt(best)}</div></div>
        <div class="detail-actions__right">
          <button class="btn btn--line btn--sm" type="button" data-detail-edit="${streak.id}">${icon(
      "edit",
      12
    )}Edit</button>
          <button class="btn btn--danger btn--sm" type="button" data-detail-delete="${streak.id}">${icon(
      "trash",
      12
    )}Delete</button>
        </div>
      </div>`;
  }

  function openStreakDetail(id) {
    const streak = (state.user.streaks || []).find((s) => s.id === id);
    if (!streak) return;
    state.detailId = id;
    renderStreakDetail(id);
    openModal("streakDetailModal");
  }

  /* --------------------------------------------------------------- settings */

  function setFieldError(fieldId, message) {
    const field = document.querySelector(`[data-field="${fieldId}"]`);
    if (!field) return;
    field.classList.toggle("has-error", Boolean(message));
    const err = field.querySelector(".field__error");
    if (err) err.textContent = message || "";
  }

  function clearSettingsErrors() {
    ["settingsName", "settingsUsername", "settingsEmail"].forEach((id) => setFieldError(id, ""));
    $("#settingsError").hidden = true;
    $("#settingsErrorText").textContent = "";
  }

  function renderSettingsProfile() {
    const standing = Keep.stats(state.user);
    $("#settingsProfile").innerHTML = `
      ${avatar({ ...state.user, avatar: state.settingsAvatar || "" })}
      <div class="settings-profile__info">
        <div class="settings-profile__name">${esc(state.user.name)}</div>
        <div class="settings-profile__meta">${esc(standing.rank.rank.name)} · Level ${standing.level.level} · ${fmt(
      standing.xp
    )} XP</div>
      </div>
      ${tierChip(standing.rank.rank.key)}`;
    const joined = new Date(state.user.createdAt || Date.now());
    $("#settingsMember").textContent = `Member since ${joined.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    })}`;
  }

  function renderSettingsAvatar() {
    $("#settingsAvatarPreview").innerHTML = avatar({ ...state.user, avatar: state.settingsAvatar || "" });
    $("#settingsAvatarRemove").hidden = !state.settingsAvatar;
  }

  function openSettings() {
    state.settingsAvatar = state.user.avatar || "";
    clearSettingsErrors();
    renderSettingsProfile();
    renderSettingsAvatar();
    $("#settingsName").value = state.user.name;
    $("#settingsUsername").value = state.user.username;
    $("#settingsEmail").value = state.user.email;
    openModal("settingsModal");
  }

  /* ------------------------------------------------------------ rank up modal */

  let rankupOpen = false;
  let rankupTimer = null;

  function showRankUp(rank, fromName) {
    const overlay = $("#rankup");
    if (!overlay) return;
    window.clearTimeout(rankupTimer);
    $("#rankupEmblem").innerHTML = emblem(rank.key, 132);
    $("#rankupTitle").textContent = `${rank.name}.`;
    $("#rankupFrom").innerHTML = `<span>${fromName ? "From " + esc(fromName) : "New tier"}</span><i></i><span>${fmt(
      rank.min
    )} XP</span>`;
    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    rankupOpen = true;
    requestAnimationFrame(() => overlay.classList.add("is-open"));
    window.setTimeout(() => {
      const close = $("#rankupClose");
      if (close) close.focus({ preventScroll: true });
    }, 200);
  }

  function closeRankUp() {
    if (!rankupOpen) return;
    rankupOpen = false;
    const overlay = $("#rankup");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    rankupTimer = window.setTimeout(() => {
      overlay.hidden = true;
      if (!document.querySelector(".modal.is-open")) {
        document.body.classList.remove("no-scroll");
      }
    }, 350);
  }

  /* --------------------------------------------------------------- confirm */

  function askConfirm(opts) {
    const options = opts || {};
    return new Promise((resolve) => {
      const modal = $("#confirmModal");
      if (!modal || !modal.hidden) {
        resolve(false);
        return;
      }
      $("#confirmEyebrow").textContent = options.eyebrow || "Please confirm";
      $("#confirmTitle").textContent = options.title || "Are you sure?";
      $("#confirmCopy").textContent = options.copy || "This can't be undone.";
      const ok = $("#confirmOk");
      ok.textContent = options.confirmLabel || "Confirm";
      ok.className = `btn ${options.danger === false ? "btn--primary" : "btn--danger"} btn--sm`;

      let settled = false;
      const cleanup = () => {
        document.removeEventListener("keydown", onKey);
        ok.onclick = null;
        $("#confirmCancel").onclick = null;
        $("#confirmScrim").onclick = null;
      };
      const finish = (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        closeModal("confirmModal");
        resolve(value);
      };
      const onKey = (event) => {
        if (event.key === "Escape") finish(false);
      };
      ok.onclick = () => finish(true);
      $("#confirmCancel").onclick = () => finish(false);
      $("#confirmScrim").onclick = () => finish(false);
      document.addEventListener("keydown", onKey);
      openModal("confirmModal");
    });
  }


  /* -------------------------------------------------------------- pickers */

  function initPickers() {
    $("#emojiPicker").innerHTML = EMOJIS.map(
      (emoji, i) =>
        `<button class="emoji-btn" type="button" data-emoji="${emoji}" aria-label="Icon ${i + 1}" aria-pressed="false">${emoji}</button>`
    ).join("");
    $("#colorPicks").innerHTML = COLORS.map(
      (color) =>
        `<button class="color-pick" type="button" data-color="${color}" style="--swatch:${ACCENTS[color]}" aria-label="${color} accent" aria-pressed="false"></button>`
    ).join("");
  }

  function updatePickerUI() {
    $$("#emojiPicker .emoji-btn").forEach((btn) => {
      const on = btn.dataset.emoji === state.selectedEmoji;
      btn.classList.toggle("is-selected", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    $$("#colorPicks .color-pick").forEach((btn) => {
      const on = btn.dataset.color === state.selectedColor;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    $$("#freqTabs button").forEach((btn) => {
      const on = btn.dataset.freq === state.selectedFreq;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    $$("#customDays .day-pick").forEach((btn) => {
      const on = state.selectedDays.includes(Number(btn.dataset.day));
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    $("#customDays").classList.toggle("is-shown", state.selectedFreq === "custom");
  }

  function clearStreakErrors() {
    const nameField = document.querySelector('#streakForm [data-field="name"]');
    if (nameField) {
      nameField.classList.remove("has-error");
      const err = nameField.querySelector(".field__error");
      if (err) err.textContent = "";
    }
    $("#freqError").textContent = "";
    $("#streakFormError").hidden = true;
    $("#streakFormErrorText").textContent = "";
  }

  function showStreakFormError(message) {
    $("#streakFormError").hidden = false;
    $("#streakFormErrorText").textContent = message;
  }

  function resetStreakForm(streak) {
    state.editingStreakId = streak ? streak.id : null;
    state.selectedEmoji = (streak && streak.emoji) || "🏃";
    state.selectedColor = (streak && streak.color) || "lav";
    state.selectedFreq = (streak && streak.cadence) || "daily";
    state.selectedDays =
      streak && streak.cadence === "custom" ? [...(streak.days || [])] : [0, 1, 2, 3, 4];

    $("#streakFormEyebrow").textContent = streak ? "Edit streak" : "New streak";
    $("#streakFormTitle").textContent = streak ? "Fine-tune the ritual." : "Name the ritual.";
    $("#streakSubmit").textContent = streak ? "Save changes" : "Create streak";
    $("#streakName").value = streak ? streak.name : "";
    $("#streakDesc").value = (streak && streak.desc) || "";
    clearStreakErrors();
    updatePickerUI();
  }

  function openStreakForm(streak) {
    if (streak) {
      state.detailId = null;
      closeModal("streakDetailModal");
    }
    resetStreakForm(streak);
    openModal("streakFormModal");
    window.setTimeout(() => {
      const name = $("#streakName");
      if (name) name.focus({ preventScroll: true });
    }, 80);
  }

  /* --------------------------------------------------------------- actions */

  function handleCheckIn(id) {
    const before = Keep.rankForXp(Keep.xpTotal(state.user));
    try {
      const result = Keep.checkIn(state.user, id);
      if (!syncUser()) return;
      refresh();
      const milestone = result.bonus ? ` Milestone bonus: +${result.bonus} XP.` : "";
      toast({
        xp: result.xp,
        title: result.streak.name,
        message: `Day ${result.current} kept.${milestone}`,
      });
      if (result.rankUp) {
        window.setTimeout(() => showRankUp(result.rankUp, before.rank.name), 520);
      } else if (result.levelUp) {
        toast({
          title: `Level ${result.levelUp} reached`,
          message: "The curve keeps bending upward.",
          icon: "bolt",
        });
      }
    } catch (err) {
      toast({ title: "Couldn't check in", message: err.message, icon: "alert" });
    }
  }

  function handleTodoToggle(id) {
    const before = Keep.rankForXp(Keep.xpTotal(state.user));
    try {
      const result = Keep.toggleTodo(state.user, id);
      if (!syncUser()) return;
      refresh();
      if (result.xp) {
        toast({ xp: result.xp, title: "Task complete", message: result.todo.title });
      } else {
        toast({
          title: "Task reopened",
          message: "The 5 XP went back into the pool.",
          icon: "refresh",
        });
      }
      if (result.rankUp) {
        window.setTimeout(() => showRankUp(result.rankUp, before.rank.name), 520);
      } else if (result.levelUp) {
        toast({
          title: `Level ${result.levelUp} reached`,
          message: "The curve keeps bending upward.",
          icon: "bolt",
        });
      }
    } catch (err) {
      toast({ title: "Couldn't update task", message: err.message, icon: "alert" });
    }
  }

  function handleDeleteTodo(id) {
    try {
      const todo = (state.user.todos || []).find((t) => t.id === id);
      Keep.deleteTodo(state.user, id);
      if (!syncUser()) return;
      refresh();
      toast({
        title: "Task deleted",
        message: todo ? todo.title : "It's off the list.",
        icon: "trash",
      });
    } catch (err) {
      toast({ title: "Couldn't delete task", message: err.message, icon: "alert" });
    }
  }

  function createTodoAction(title, due, priority, source) {
    const clean = String(title || "").trim();
    if (!clean) {
      toast({ title: "Add a title first", message: "Even one word is a start.", icon: "alert" });
      return false;
    }
    try {
      const todo = Keep.addTodo(state.user, { title: clean, due: due || null, priority });
      if (!syncUser()) return false;
      if (state.taskFilter === "done") state.taskFilter = "all";
      refresh();
      toast({ title: "Task added", message: todo.title, icon: "check" });
      return true;
    } catch (err) {
      toast({ title: "Couldn't add task", message: err.message, icon: "alert" });
      return false;
    }
  }

  async function deleteStreakAction(id) {
    const streak = (state.user.streaks || []).find((s) => s.id === id);
    if (!streak) return;
    const ok = await askConfirm({
      eyebrow: "Delete streak",
      title: `Delete “${streak.name}”?`,
      copy: "The chain and its check-in history will be removed. XP already earned is yours to keep.",
      confirmLabel: "Delete streak",
    });
    if (!ok) return;
    try {
      Keep.deleteStreak(state.user, id);
      if (!syncUser()) return;
      state.detailId = null;
      closeModal("streakDetailModal");
      refresh();
      toast({ title: "Streak deleted", message: streak.name, icon: "trash" });
    } catch (err) {
      toast({ title: "Couldn't delete streak", message: err.message, icon: "alert" });
    }
  }

  function handleStreakSubmit(event) {
    event.preventDefault();
    clearStreakErrors();
    const name = $("#streakName").value.trim();
    const desc = $("#streakDesc").value.trim();
    if (name.length < 2) {
      const field = document.querySelector('#streakForm [data-field="name"]');
      if (field) {
        field.classList.add("has-error");
        const err = field.querySelector(".field__error");
        if (err) err.textContent = "Give your streak a name.";
      }
      $("#streakName").focus();
      return;
    }
    if (state.selectedFreq === "custom" && !state.selectedDays.length) {
      $("#freqError").textContent = "Pick at least one day.";
      return;
    }
    const payload = {
      name,
      desc,
      emoji: state.selectedEmoji,
      color: state.selectedColor,
      cadence: state.selectedFreq,
      days: state.selectedDays,
    };
    try {
      const editing = Boolean(state.editingStreakId);
      if (editing) Keep.updateStreak(state.user, state.editingStreakId, payload);
      else Keep.createStreak(state.user, payload);
      if (!syncUser()) return;
      closeModal("streakFormModal");
      refresh();
      toast({
        title: editing ? "Streak updated" : "Streak created",
        message: editing ? name : "Day one starts whenever you do.",
        icon: "flame",
      });
      state.editingStreakId = null;
    } catch (err) {
      if (err.field === "name") {
        const field = document.querySelector('#streakForm [data-field="name"]');
        if (field) {
          field.classList.add("has-error");
          const errorEl = field.querySelector(".field__error");
          if (errorEl) errorEl.textContent = err.message;
        }
        $("#streakName").focus();
      } else if (err.field === "days") {
        $("#freqError").textContent = err.message;
      } else {
        showStreakFormError(err.message);
      }
    }
  }

  function handleQuickAdd(event) {
    event.preventDefault();
    const input = $("#quickAddInput");
    const value = input.value;
    if (createTodoAction(value, Keep.todayKey(), "med", "quick")) {
      input.value = "";
      input.focus();
    }
  }

  function handleTaskAdd(event) {
    event.preventDefault();
    const title = $("#taskTitle");
    const due = $("#taskDue").value || null;
    const priority = $("#taskPriority").value || "med";
    if (createTodoAction(title.value, due, priority, "full")) {
      title.value = "";
      $("#taskDue").value = "";
      title.focus();
    }
  }

  /* -------------------------------------------------------- settings actions */

  function handleSettingsSave(event) {
    event.preventDefault();
    clearSettingsErrors();
    const name = $("#settingsName").value.trim();
    const username = $("#settingsUsername").value.trim().toLowerCase();
    const email = $("#settingsEmail").value.trim();
    try {
      Keep.updateAccount(state.user, {
        name,
        username,
        email,
        avatar: state.settingsAvatar || "",
      });
      if (!syncUser()) return;
      closeModal("settingsModal");
      refresh();
      toast({ title: "Account updated", message: "Looking sharp.", icon: "check" });
    } catch (err) {
      if (err.field === "name") setFieldError("settingsName", err.message);
      else if (err.field === "username") setFieldError("settingsUsername", err.message);
      else if (err.field === "email") setFieldError("settingsEmail", err.message);
      else {
        $("#settingsError").hidden = false;
        $("#settingsErrorText").textContent = err.message;
      }
    }
  }

  async function handleDeleteAccount() {
    const ok = await askConfirm({
      eyebrow: "Delete account",
      title: `Delete ${state.user.name}?`,
      copy: "Your profile, streaks, tasks and XP will be removed from this browser permanently. There is no recovery.",
      confirmLabel: "Delete everything",
    });
    if (!ok) return;
    Promise.resolve(Keep.deleteAccount(state.user)).then(() => window.location.replace("index.html"));
  }

  function handleAvatarUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    compressImage(file, 320)
      .then((dataUrl) => {
        state.settingsAvatar = dataUrl;
        renderSettingsAvatar();
        renderSettingsProfile();
        toast({ title: "Photo ready", message: "Save changes to keep it.", icon: "check" });
      })
      .catch((err) => {
        toast({ title: "Couldn't use that image", message: err.message, icon: "alert" });
      })
      .finally(() => {
        event.target.value = "";
      });
  }

  /* ------------------------------------------------------------------ views */

  function showView(view, opts) {
    const options = opts || {};
    if (!ALLOWED_VIEWS.includes(view)) view = "overview";
    state.view = view;
    $$(".view").forEach((section) => {
      section.hidden = section.getAttribute("data-view") !== view;
    });
    $$(".side-link").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-view-link") === view);
    });
    $$(".mobile-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-view-link") === view);
    });
    $("#topTitle").textContent = VIEW_META[view];
    if (options.push !== false) {
      try {
        history.pushState({ view }, "", "#" + view);
      } catch (e) {}
    }
    if (options.scroll !== false) window.scrollTo({ top: 0, behavior: "auto" });
    if (options.focusTask) {
      window.setTimeout(() => {
        const title = $("#taskTitle");
        if (title) title.focus({ preventScroll: false });
      }, 60);
    }
  }


  /* ---------------------------------------------------------------- events */

  function onDocumentClick(event) {
    const check = event.target.closest("[data-checkin]");
    if (check) {
      event.preventDefault();
      handleCheckIn(check.getAttribute("data-checkin"));
      return;
    }

    const todoToggle = event.target.closest("[data-toggle-todo]");
    if (todoToggle) {
      event.preventDefault();
      handleTodoToggle(todoToggle.getAttribute("data-toggle-todo"));
      return;
    }

    const todoDelete = event.target.closest("[data-del-todo]");
    if (todoDelete) {
      event.preventDefault();
      handleDeleteTodo(todoDelete.getAttribute("data-del-todo"));
      return;
    }

    const detailDelete = event.target.closest("[data-detail-delete]");
    if (detailDelete) {
      event.preventDefault();
      deleteStreakAction(detailDelete.getAttribute("data-detail-delete"));
      return;
    }

    const detailEdit = event.target.closest("[data-detail-edit]");
    if (detailEdit) {
      event.preventDefault();
      const streak = (state.user.streaks || []).find((s) => s.id === detailEdit.getAttribute("data-detail-edit"));
      if (streak) openStreakForm(streak);
      return;
    }

    const viewLink = event.target.closest("[data-view-link]");
    if (viewLink) {
      event.preventDefault();
      showView(viewLink.getAttribute("data-view-link"));
      return;
    }

    const newStreak = event.target.closest("[data-new-streak]");
    if (newStreak) {
      event.preventDefault();
      openStreakForm();
      return;
    }

    const openStreak = event.target.closest("[data-open-streak]");
    if (openStreak) {
      event.preventDefault();
      openStreakDetail(openStreak.getAttribute("data-open-streak"));
      return;
    }

    const streakFilter = event.target.closest("[data-streak-filter]");
    if (streakFilter) {
      state.streakFilter = streakFilter.getAttribute("data-streak-filter");
      renderStreaksView();
      return;
    }

    const taskFilter = event.target.closest("[data-task-filter]");
    if (taskFilter) {
      state.taskFilter = taskFilter.getAttribute("data-task-filter");
      renderTasksView();
      return;
    }

    const rangeTab = event.target.closest("#rangeTabs [data-range]");
    if (rangeTab) {
      state.range = rangeTab.getAttribute("data-range");
      state.anchor = new Date();
      renderActivity();
      return;
    }

    const rangePrev = event.target.closest("[data-range-prev]");
    if (rangePrev) {
      shiftAnchor(-1);
      renderActivity();
      return;
    }

    const rangeNext = event.target.closest("[data-range-next]");
    if (rangeNext) {
      if (!rangeNext.disabled) shiftAnchor(1);
      renderActivity();
      return;
    }

    const leaderTab = event.target.closest("#leaderTabs [data-leader]");
    if (leaderTab) {
      state.leaderRange = leaderTab.getAttribute("data-leader");
      renderRankingsView();
      return;
    }

    const rankupClose = event.target.closest("[data-rankup-close]");
    if (rankupClose) {
      closeRankUp();
    }
  }

  function initEvents() {
    document.addEventListener("click", onDocumentClick);

    $("#quickAddForm").addEventListener("submit", handleQuickAdd);
    $("#taskAddForm").addEventListener("submit", handleTaskAdd);
    $("#streakForm").addEventListener("submit", handleStreakSubmit);
    $("#settingsForm").addEventListener("submit", handleSettingsSave);

    $("#userCard").addEventListener("click", openSettings);
    $("#topAvatar").addEventListener("click", openSettings);
    $("#settingsSignout").addEventListener("click", () => {
      Promise.resolve(Keep.signOut()).then(() => window.location.replace("index.html"));
    });
    $("#settingsDelete").addEventListener("click", handleDeleteAccount);
    $("#settingsAvatarInput").addEventListener("change", handleAvatarUpload);
    $("#settingsAvatarRemove").addEventListener("click", () => {
      state.settingsAvatar = "";
      renderSettingsAvatar();
      renderSettingsProfile();
    });
    $("#settingsUsername").addEventListener("blur", (event) => {
      event.target.value = event.target.value.trim().toLowerCase();
    });

    $("#emojiPicker").addEventListener("click", (event) => {
      const btn = event.target.closest(".emoji-btn");
      if (!btn) return;
      state.selectedEmoji = btn.getAttribute("data-emoji") || "🏃";
      updatePickerUI();
    });
    $("#colorPicks").addEventListener("click", (event) => {
      const btn = event.target.closest(".color-pick");
      if (!btn) return;
      state.selectedColor = btn.getAttribute("data-color") || "lav";
      updatePickerUI();
    });
    $("#freqTabs").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-freq]");
      if (!btn) return;
      state.selectedFreq = btn.getAttribute("data-freq");
      $("#freqError").textContent = "";
      updatePickerUI();
    });
    $("#customDays").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-day]");
      if (!btn) return;
      const day = Number(btn.getAttribute("data-day"));
      if (state.selectedDays.includes(day)) {
        state.selectedDays = state.selectedDays.filter((d) => d !== day);
      } else {
        state.selectedDays = [...state.selectedDays, day].sort((a, b) => a - b);
      }
      $("#freqError").textContent = "";
      updatePickerUI();
    });

    $("#streakName").addEventListener("input", () => {
      const field = document.querySelector('#streakForm [data-field="name"]');
      if (!field) return;
      field.classList.remove("has-error");
      const err = field.querySelector(".field__error");
      if (err) err.textContent = "";
    });

    $$(".settings-form .field").forEach((field) => {
      const input = field.querySelector("input");
      if (!input) return;
      input.addEventListener("input", () => {
        field.classList.remove("has-error");
        const err = field.querySelector(".field__error");
        if (err) err.textContent = "";
        $("#settingsError").hidden = true;
      });
    });

    $("#taskTitle").addEventListener("input", () => {
      $("#taskTitle").classList.remove("is-invalid");
    });

    $("#taskFocusBtn").addEventListener("click", () => {
      showView("tasks", { focusTask: true });
    });

    $("#rankingsInfoBtn").addEventListener("click", () => {
      const notes = $(".xp-notes");
      if (notes) notes.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    $("#rankupClose").addEventListener("click", closeRankUp);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && rankupOpen) {
        event.preventDefault();
        closeRankUp();
      }
    });

    window.addEventListener("popstate", handleLocation);
    window.addEventListener("hashchange", handleLocation);

    window.addEventListener("storage", (event) => {
      if (!event.key || !event.key.startsWith("keep.")) return;
      const user = Keep.getSessionUser();
      if (!user) {
        window.location.replace("signin.html");
        return;
      }
      state.user = user;
      refresh();
    });
  }

  function handleLocation() {
    const view = window.location.hash.replace("#", "");
    if (ALLOWED_VIEWS.includes(view) && view !== state.view) {
      showView(view, { push: false });
    } else if (!view && state.view !== "overview") {
      showView("overview", { push: false });
    }
  }

  /* ------------------------------------------------------------------ boot */

  function boot() {
    initPickers();
    initEvents();
    refresh();
    UI.initTooltips();
    const hash = window.location.hash.replace("#", "");
    const initial = ALLOWED_VIEWS.includes(hash) ? hash : "overview";
    showView(initial, { push: false, scroll: false });

    const flash = Keep.consumeFlash();
    if (flash) {
      window.setTimeout(() => {
        toast({
          title: flash.title,
          message: flash.message,
          icon: flash.icon || "spark",
          xp: flash.xp,
        });
      }, 550);
    }
  }

  boot();
})();
