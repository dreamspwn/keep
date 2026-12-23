/* ==========================================================================
   keep. — local-first data layer
   Accounts, streaks, tasks, XP, ranks. Everything persists in localStorage.
   ========================================================================== */
(function () {
  "use strict";

  const USERS_KEY = "keep.users.v1";
  const SESSION_KEY = "keep.session.v1";
  const FLASH_KEY = "keep.flash.v1";

  const RANKS = [
    {
      key: "bronze",
      name: "Bronze",
      min: 0,
      color: "#c98b5e",
      deep: "#6e4526",
      chevrons: 1,
      blurb: "The first check-in. Every streak starts here.",
    },
    {
      key: "silver",
      name: "Silver",
      min: 300,
      color: "#cdd3db",
      deep: "#6f757d",
      chevrons: 2,
      blurb: "Consistency is becoming a reflex.",
    },
    {
      key: "gold",
      name: "Gold",
      min: 900,
      color: "#e7c67d",
      deep: "#a37a33",
      chevrons: 3,
      blurb: "You show up even when it's boring.",
    },
    {
      key: "platinum",
      name: "Platinum",
      min: 1800,
      color: "#9ff2dd",
      deep: "#3f8f7d",
      chevrons: 4,
      blurb: "Momentum is now part of your identity.",
    },
    {
      key: "diamond",
      name: "Diamond",
      min: 3200,
      color: "#a9cdff",
      deep: "#4b6bff",
      chevrons: 5,
      blurb: "Rare air. The habit runs itself.",
    },
    {
      key: "master",
      name: "Master",
      min: 5200,
      color: "#c083ff",
      deep: "#7b3ff2",
      chevrons: 6,
      blurb: "Weeks of proof, stacked into a run.",
    },
    {
      key: "grandmaster",
      name: "Grandmaster",
      min: 8000,
      color: "#ffd9a0",
      deep: "#c083ff",
      chevrons: 7,
      blurb: "The top of the ladder. Keep climbing.",
    },
  ];

  const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
  const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const BOTS = [
    { id: "bot-noah", name: "Noah Kim", handle: "noah.k", tint: "#8fb8ff", totalXp: 9440, weekly: 438, monthly: 1830 },
    { id: "bot-mina", name: "Mina Okafor", handle: "minao", tint: "#c083ff", totalXp: 7260, weekly: 396, monthly: 1610 },
    { id: "bot-theo", name: "Theo Marchetti", handle: "theo.m", tint: "#97fce4", totalXp: 5680, weekly: 352, monthly: 1470 },
    { id: "bot-sol", name: "Sol Nakamura", handle: "solstice", tint: "#e7c67d", totalXp: 4140, weekly: 309, monthly: 1260 },
    { id: "bot-june", name: "June Alvi", handle: "junealvi", tint: "#ffa6c9", totalXp: 2790, weekly: 258, monthly: 1080 },
    { id: "bot-ravi", name: "Ravi Shah", handle: "ravi.sh", tint: "#ff8a70", totalXp: 1520, weekly: 214, monthly: 870 },
    { id: "bot-kai", name: "Kai Lindqvist", handle: "kail", tint: "#9dc4ff", totalXp: 680, weekly: 168, monthly: 640 },
  ];

  const uid = (prefix) =>
    (prefix || "id") +
    "_" +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);

  /* ---------- dates ---------- */
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const addDays = (d, n) => {
    const copy = new Date(d);
    copy.setDate(copy.getDate() + n);
    return copy;
  };
  const dowMon = (d) => (d.getDay() + 6) % 7; // Monday = 0
  const startOfWeek = (d) => addDays(startOfDay(d), -dowMon(d));
  const endOfWeek = (d) => addDays(startOfWeek(d), 6);
  const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
  const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const daysInMonth = (d) => endOfMonth(d).getDate();
  const todayKey = () => dateKey(new Date());
  const sameDay = (a, b) => dateKey(a) === dateKey(b);
  const monthLabel = (d) =>
    d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const shortDate = (key) =>
    parseKey(key).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

  /* ---------- storage ---------- */
  function readUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      const data = raw ? JSON.parse(raw) : [];
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  function writeUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      if (window.Keep && window.Keep.onWrite) window.Keep.onWrite();
    } catch (e) {
      throw new Error("This browser's storage is full. Try a smaller profile photo.");
    }
  }
  function getSessionId() {
    try {
      return localStorage.getItem(SESSION_KEY) || null;
    } catch (e) {
      return null;
    }
  }
  function setSession(id) {
    localStorage.setItem(SESSION_KEY, id);
  }
  function signOut() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  function getSessionUser() {
    const id = getSessionId();
    if (!id) return null;
    return readUsers().find((u) => u.id === id) || null;
  }
  function saveUser(user) {
    if (!user) return;
    const users = readUsers();
    const i = users.findIndex((u) => u.id === user.id);
    if (i === -1) users.push(user);
    else users[i] = user;
    writeUsers(users);
  }
  function setFlash(payload) {
    try {
      sessionStorage.setItem(FLASH_KEY, JSON.stringify(payload));
    } catch (e) {}
  }
  function consumeFlash() {
    try {
      const raw = sessionStorage.getItem(FLASH_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(FLASH_KEY);
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  /* ---------- password hashing (local demo only) ---------- */
  async function hashPassword(password, salt) {
    const input = `${salt}::${password}`;
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = await window.crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(input)
        );
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch (e) {}
    let h1 = 0x811c9dc5;
    let h2 = 0x1000193;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ c, 0x85ebca6b);
    }
    return (
      (h1 >>> 0).toString(16).padStart(8, "0") +
      (h2 >>> 0).toString(16).padStart(8, "0")
    );
  }
  const randomSalt = () => {
    const bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  };

  /* ---------- validation / auth ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

  function validateEmail(email) {
    const value = String(email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(value)) throw fieldError("email", "Enter a valid email address.");
    return value;
  }

  async function signUp({ name, email, username, password, avatar }) {
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanUser = String(username || "").trim().toLowerCase();
    if (cleanName.length < 2) throw fieldError("name", "Tell us what to call you.");
    if (cleanName.length > 40) throw fieldError("name", "Keep your name under 40 characters.");
    if (!EMAIL_RE.test(cleanEmail)) throw fieldError("email", "Enter a valid email address.");
    if (!USERNAME_RE.test(cleanUser))
      throw fieldError("username", "3–20 characters: letters, numbers, dots or underscores.");
    if (String(password || "").length < 8)
      throw fieldError("password", "Use at least 8 characters.");

    const users = readUsers();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail))
      throw fieldError("email", "That email already has an account.");
    if (users.some((u) => u.username.toLowerCase() === cleanUser))
      throw fieldError("username", "That username is taken.");

    const salt = randomSalt();
    const hash = await hashPassword(password, salt);
    const now = new Date();
    const user = {
      id: uid("usr"),
      name: cleanName,
      email: cleanEmail,
      username: cleanUser,
      salt,
      hash,
      avatar: typeof avatar === "string" ? avatar : "",
      createdAt: now.toISOString(),
      xpLog: [],
      streaks: [],
      todos: [],
    };
    users.push(user);
    writeUsers(users);
    setSession(user.id);
    return user;
  }

  async function signIn(identifier, password) {
    const key = String(identifier || "").trim().toLowerCase();
    const users = readUsers();
    const user = users.find(
      (u) => u.email.toLowerCase() === key || u.username.toLowerCase() === key
    );
    if (!user) throw new Error("We couldn't find an account with that login.");
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.hash) throw new Error("That password doesn't match. Try again.");
    setSession(user.id);
    return user;
  }

  function updateAccount(user, patch) {
    const users = readUsers();
    const cleanName = String(patch.name || "").trim();
    const cleanEmail = String(patch.email || "").trim().toLowerCase();
    const cleanUser = String(patch.username || "").trim().toLowerCase();
    if (cleanName.length < 2) throw fieldError("name", "Tell us what to call you.");
    if (cleanName.length > 40) throw fieldError("name", "Keep your name under 40 characters.");
    if (!EMAIL_RE.test(cleanEmail)) throw fieldError("email", "Enter a valid email address.");
    if (!USERNAME_RE.test(cleanUser))
      throw fieldError("username", "3–20 characters: letters, numbers, dots or underscores.");
    if (users.some((u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail))
      throw fieldError("email", "Another account is using that email.");
    if (users.some((u) => u.id !== user.id && u.username.toLowerCase() === cleanUser))
      throw fieldError("username", "That username is taken.");

    user.name = cleanName;
    user.email = cleanEmail;
    user.username = cleanUser;
    if (typeof patch.avatar === "string") user.avatar = patch.avatar;
    saveUser(user);
    return user;
  }

  function deleteAccount(user) {
    const users = readUsers().filter((u) => u.id !== user.id);
    writeUsers(users);
    if (getSessionId() === user.id) signOut();
  }

  function fieldError(field, message) {
    const err = new Error(message);
    err.field = field;
    return err;
  }

  /* ---------- XP / levels / ranks ---------- */
  const xpTotal = (user) =>
    (user.xpLog || []).reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);

  function rankForXp(xp) {
    let index = 0;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].min) index = i;
    }
    const rank = RANKS[index];
    const next = RANKS[index + 1] || null;
    const span = next ? next.min - rank.min : 1;
    const into = Math.max(0, xp - rank.min);
    return {
      rank,
      index,
      next,
      pct: next ? Math.max(0, Math.min(100, (into / span) * 100)) : 100,
      toNext: next ? Math.max(0, next.min - xp) : 0,
    };
  }

  function levelForXp(xp) {
    const level = Math.floor(Math.sqrt(Math.max(0, xp) / 40)) + 1;
    const floor = 40 * Math.pow(level - 1, 2);
    const nextAt = 40 * Math.pow(level, 2);
    return {
      level,
      floor,
      nextAt,
      pct: Math.max(0, Math.min(100, ((xp - floor) / (nextAt - floor)) * 100)),
      toNext: Math.max(0, nextAt - xp),
    };
  }

  function addXp(user, amount, label, meta) {
    const value = Math.round(Number(amount) || 0);
    if (!value) return null;
    const entry = Object.assign(
      {
        id: uid("xp"),
        at: todayKey(),
        ts: new Date().toISOString(),
        amount: value,
        label: label || "XP",
      },
      meta || {}
    );
    user.xpLog.push(entry);
    return entry;
  }

  function xpInRange(user, startKey, endKey) {
    return (user.xpLog || []).reduce((sum, e) => {
      if (e.at >= startKey && e.at <= endKey) return sum + (Number(e.amount) || 0);
      return sum;
    }, 0);
  }

  function xpByDay(user) {
    const map = {};
    (user.xpLog || []).forEach((e) => {
      map[e.at] = (map[e.at] || 0) + (Number(e.amount) || 0);
    });
    return map;
  }

  function checkinsByDay(user) {
    const map = {};
    (user.streaks || []).forEach((s) => {
      (s.history || []).forEach((key) => {
        map[key] = (map[key] || 0) + 1;
      });
    });
    return map;
  }

  function sumMap(map, startKey, endKey) {
    return Object.keys(map).reduce((sum, key) => {
      if (key >= startKey && key <= endKey) return sum + map[key];
      return sum;
    }, 0);
  }

  /* ---------- streaks ---------- */
  function isScheduled(streak, date) {
    const dow = dowMon(date);
    if (streak.cadence === "weekdays") return dow <= 4;
    if (streak.cadence === "custom")
      return Array.isArray(streak.days) && streak.days.includes(dow);
    return true;
  }

  function latestScheduledOnOrBefore(streak, date) {
    let cursor = startOfDay(date);
    for (let i = 0; i < 8; i++) {
      if (isScheduled(streak, cursor)) return cursor;
      cursor = addDays(cursor, -1);
    }
    return null;
  }

  function streakCurrentAt(streak, now = new Date()) {
    const today = startOfDay(now);
    const set = new Set(streak.history || []);
    let cursor = latestScheduledOnOrBefore(streak, today);
    if (!cursor) return 0;
    if (sameDay(cursor, today) && !set.has(dateKey(cursor))) {
      cursor = latestScheduledOnOrBefore(streak, addDays(today, -1));
    }
    let count = 0;
    let guard = 0;
    while (cursor && set.has(dateKey(cursor)) && guard < 4000) {
      count++;
      cursor = latestScheduledOnOrBefore(streak, addDays(cursor, -1));
      guard++;
    }
    return count;
  }

  function checkedToday(streak) {
    return (streak.history || []).includes(todayKey());
  }

  function streakDueToday(streak) {
    return isScheduled(streak, new Date());
  }

  function streakXpFor(streak, day) {
    const base = 15 + Math.min(day, 30) * 2;
    const bonus = (day > 0 && day % 7 === 0 ? 30 : 0) + (day > 0 && day % 30 === 0 ? 120 : 0);
    return { base, bonus, total: base + bonus };
  }

  function createStreak(user, data) {
    const name = String(data.name || "").trim();
    if (name.length < 2) throw fieldError("name", "Give your streak a name.");
    if (name.length > 42) throw fieldError("name", "Keep the name under 42 characters.");
    const cadence = ["daily", "weekdays", "custom"].includes(data.cadence)
      ? data.cadence
      : "daily";
    const days =
      cadence === "custom"
        ? Array.from(new Set(data.days || []))
            .filter((d) => d >= 0 && d <= 6)
            .sort()
        : [];
    if (cadence === "custom" && days.length === 0)
      throw fieldError("days", "Pick at least one day.");
    const streak = {
      id: uid("str"),
      name,
      desc: String(data.desc || "").trim().slice(0, 160),
      emoji: String(data.emoji || "🔥").slice(0, 6),
      color: ["lav", "mint", "gold", "coral", "sky", "rose"].includes(data.color)
        ? data.color
        : "lav",
      cadence,
      days,
      createdAt: new Date().toISOString(),
      history: [],
      best: 0,
    };
    user.streaks.push(streak);
    saveUser(user);
    return streak;
  }

  function updateStreak(user, id, data) {
    const streak = user.streaks.find((s) => s.id === id);
    if (!streak) throw new Error("That streak no longer exists.");
    const name = String(data.name || "").trim();
    if (name.length < 2) throw fieldError("name", "Give your streak a name.");
    if (name.length > 42) throw fieldError("name", "Keep the name under 42 characters.");
    const cadence = ["daily", "weekdays", "custom"].includes(data.cadence)
      ? data.cadence
      : "daily";
    const days =
      cadence === "custom"
        ? Array.from(new Set(data.days || []))
            .filter((d) => d >= 0 && d <= 6)
            .sort()
        : [];
    if (cadence === "custom" && days.length === 0)
      throw fieldError("days", "Pick at least one day.");
    streak.name = name;
    streak.desc = String(data.desc || "").trim().slice(0, 160);
    streak.emoji = String(data.emoji || "🔥").slice(0, 6);
    streak.color = ["lav", "mint", "gold", "coral", "sky", "rose"].includes(data.color)
      ? data.color
      : "lav";
    streak.cadence = cadence;
    streak.days = days;
    streak.best = Math.max(streak.best || 0, streakCurrentAt(streak));
    saveUser(user);
    return streak;
  }

  function deleteStreak(user, id) {
    user.streaks = user.streaks.filter((s) => s.id !== id);
    saveUser(user);
  }

  function checkIn(user, id, now = new Date()) {
    const streak = user.streaks.find((s) => s.id === id);
    if (!streak) throw new Error("That streak no longer exists.");
    const key = dateKey(now);
    if ((streak.history || []).includes(key))
      throw new Error("Already checked in today.");
    if (!isScheduled(streak, now))
      throw new Error("That streak isn't scheduled today.");

    const beforeXp = xpTotal(user);
    const beforeRank = rankForXp(beforeXp);
    const beforeLevel = levelForXp(beforeXp);

    streak.history.push(key);
    streak.history.sort();
    const current = streakCurrentAt(streak, now);
    streak.best = Math.max(streak.best || 0, current);
    const xp = streakXpFor(streak, current);
    addXp(user, xp.total, `Check-in · ${streak.name}`, {
      source: "checkin",
      streakId: streak.id,
    });
    saveUser(user);

    const afterXp = xpTotal(user);
    const afterRank = rankForXp(afterXp);
    const afterLevel = levelForXp(afterXp);
    return {
      streak,
      current,
      base: xp.base,
      bonus: xp.bonus,
      xp: xp.total,
      totalXp: afterXp,
      rankUp: afterRank.index > beforeRank.index ? afterRank.rank : null,
      levelUp: afterLevel.level > beforeLevel.level ? afterLevel.level : null,
    };
  }

  function streakWeek(streak, anchor = new Date()) {
    const start = startOfWeek(anchor);
    const set = new Set(streak.history || []);
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      const key = dateKey(d);
      return {
        key,
        label: DAY_LABELS[i],
        scheduled: isScheduled(streak, d),
        done: set.has(key),
        future: key > todayKey(),
        today: key === todayKey(),
      };
    });
  }

  /* ---------- tasks ---------- */
  function addTodo(user, data) {
    const title = String(data.title || "").trim();
    if (!title) throw fieldError("title", "Write something to do.");
    if (title.length > 120) throw fieldError("title", "Keep it under 120 characters.");
    const priority = ["low", "med", "high"].includes(data.priority)
      ? data.priority
      : "med";
    const todo = {
      id: uid("todo"),
      title,
      due: data.due || null,
      priority,
      done: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    user.todos.push(todo);
    saveUser(user);
    return todo;
  }

  function toggleTodo(user, id) {
    const todo = user.todos.find((t) => t.id === id);
    if (!todo) throw new Error("That task no longer exists.");
    let xp = 0;
    let leveled = null;
    let ranked = null;
    if (!todo.done) {
      todo.done = true;
      todo.completedAt = new Date().toISOString();
      const beforeXp = xpTotal(user);
      const beforeRank = rankForXp(beforeXp);
      const beforeLevel = levelForXp(beforeXp);
      const existing = user.xpLog.find((e) => e.source === "todo" && e.todoId === todo.id);
      if (!existing) {
        addXp(user, 5, "Task completed", { source: "todo", todoId: todo.id });
        xp = 5;
      }
      const afterXp = xpTotal(user);
      const afterRank = rankForXp(afterXp);
      const afterLevel = levelForXp(afterXp);
      if (afterRank.index > beforeRank.index) ranked = afterRank.rank;
      if (afterLevel.level > beforeLevel.level) leveled = afterLevel.level;
    } else {
      todo.done = false;
      todo.completedAt = null;
      user.xpLog = user.xpLog.filter(
        (e) => !(e.source === "todo" && e.todoId === todo.id)
      );
    }
    saveUser(user);
    return { todo, xp, rankUp: ranked, levelUp: leveled };
  }

  function deleteTodo(user, id) {
    user.todos = user.todos.filter((t) => t.id !== id);
    user.xpLog = user.xpLog.filter((e) => !(e.source === "todo" && e.todoId === id));
    saveUser(user);
  }

  /* ---------- stats ---------- */
  function stats(user) {
    const xp = xpTotal(user);
    const rank = rankForXp(xp);
    const level = levelForXp(xp);
    const streakCurrents = (user.streaks || []).map((s) => streakCurrentAt(s));
    const bestCurrent = Math.max(0, ...streakCurrents);
    const record = Math.max(0, ...(user.streaks || []).map((s) => s.best || 0));
    const totalCheckins = (user.streaks || []).reduce(
      (sum, s) => sum + (s.history || []).length,
      0
    );
    const activeDays = new Set(
      (user.streaks || []).flatMap((s) => s.history || [])
    ).size;
    const today = startOfDay(new Date());
    let expected = 0;
    let completed = 0;
    (user.streaks || []).forEach((s) => {
      const created = new Date(s.createdAt || Date.now());
      for (let i = 0; i < 30; i++) {
        const d = addDays(today, -i);
        if (startOfDay(d) < startOfDay(created)) continue;
        if (!isScheduled(s, d)) continue;
        expected++;
        if ((s.history || []).includes(dateKey(d))) completed++;
      }
    });
    const due = (user.streaks || []).filter(
      (s) => streakDueToday(s) && !checkedToday(s)
    );
    const done = (user.streaks || []).filter(
      (s) => streakDueToday(s) && checkedToday(s)
    );
    const openTodos = (user.todos || []).filter((t) => !t.done);
    const dueTodos = openTodos.filter((t) => t.due && t.due <= todayKey());
    const weekStart = dateKey(startOfWeek(new Date()));
    const weekEnd = dateKey(endOfWeek(new Date()));
    return {
      xp,
      rank,
      level,
      bestCurrent,
      record,
      totalCheckins,
      activeDays,
      completion: expected ? Math.round((completed / expected) * 100) : 0,
      due,
      done,
      dueCount: due.length + done.length,
      streaks: user.streaks || [],
      openTodos: openTodos.length,
      dueTodos: dueTodos.length,
      weekXp: xpInRange(user, weekStart, weekEnd),
    };
  }

  /* ---------- leaderboard ---------- */
  function botPeriodValue(bot, index, range, now) {
    if (range === "all") return bot.totalXp;
    if (range === "month") {
      const variation = (now.getMonth() * 41 + index * 67) % 160 - 80;
      return Math.max(80, bot.monthly + variation);
    }
    const week = Math.floor(startOfWeek(now) / 604800000);
    const variation = (week * 37 + index * 53) % 120 - 60;
    return Math.max(40, bot.weekly + variation);
  }

  function leaderboard(user, range, now = new Date()) {
    const entries = BOTS.map((bot, i) => ({
      id: bot.id,
      name: bot.name,
      handle: bot.handle,
      avatar: "",
      tint: bot.tint,
      totalXp: bot.totalXp,
      value: botPeriodValue(bot, i, range, now),
      isUser: false,
    }));
    let value = xpTotal(user);
    if (range === "week") {
      value = xpInRange(
        user,
        dateKey(startOfWeek(now)),
        dateKey(endOfWeek(now))
      );
    } else if (range === "month") {
      value = xpInRange(
        user,
        dateKey(startOfMonth(now)),
        dateKey(endOfMonth(now))
      );
    }
    entries.push({
      id: user.id,
      name: user.name,
      handle: user.username,
      avatar: user.avatar || "",
      tint: "#c083ff",
      totalXp: xpTotal(user),
      value,
      isUser: true,
    });
    entries.sort((a, b) => b.value - a.value || b.totalXp - a.totalXp);
    entries.forEach((e, i) => (e.position = i + 1));
    return {
      entries,
      me: entries.find((e) => e.isUser),
      total: entries.length,
    };
  }

  /* ---------- demo account ---------- */
  function findDemo() {
    return readUsers().find((u) => u.email === "ava@gmail.com") || null;
  }

  function makeHistoryFor(def, now) {
    const keys = [];
    let cursor = def.includeToday ? startOfDay(now) : addDays(startOfDay(now), -1);
    let guard = 0;
    while (keys.length < def.count && guard < 500) {
      if (isScheduled(def, cursor)) keys.unshift(dateKey(cursor));
      cursor = addDays(cursor, -1);
      guard++;
    }
    return keys;
  }

  function buildDemoUser() {
    const now = new Date();
    const user = {
      id: "usr_demo_ava",
      name: "Ava Mercer",
      email: "ava@gmail.com",
      username: "ava",
      salt: "",
      hash: "",
      avatar: "",
      createdAt: addDays(now, -320).toISOString(),
      xpLog: [],
      streaks: [],
      todos: [],
      isDemo: true,
    };

    const defs = [
      {
        name: "Morning run",
        emoji: "🏃",
        color: "mint",
        cadence: "daily",
        days: [],
        desc: "Five kilometres before the city wakes up.",
        count: 15,
        includeToday: false,
        best: 21,
      },
      {
        name: "Read 20 pages",
        emoji: "📖",
        color: "gold",
        cadence: "daily",
        days: [],
        desc: "Paper books only. Phone goes face down.",
        count: 9,
        includeToday: false,
        best: 14,
      },
      {
        name: "Deep work block",
        emoji: "🧠",
        color: "lav",
        cadence: "weekdays",
        days: [0, 1, 2, 3, 4],
        desc: "One ninety-minute block with everything off.",
        count: 10,
        includeToday: false,
        best: 18,
      },
      {
        name: "Sketch something",
        emoji: "✏️",
        color: "rose",
        cadence: "daily",
        days: [],
        desc: "Ten minutes of bad drawings. That's the point.",
        count: 4,
        includeToday: true,
        best: 8,
      },
    ];

    defs.forEach((def) => {
      const history = makeHistoryFor(def, now);
      const streak = {
        id: uid("str"),
        name: def.name,
        desc: def.desc,
        emoji: def.emoji,
        color: def.color,
        cadence: def.cadence,
        days: def.days,
        createdAt: addDays(now, -95).toISOString(),
        history,
        best: def.best,
      };
      user.streaks.push(streak);
      history.forEach((key, i) => {
        const day = i + 1;
        const base = 15 + Math.min(day, 30) * 2;
        const bonus = (day % 7 === 0 ? 30 : 0) + (day % 30 === 0 ? 120 : 0);
        user.xpLog.push({
          id: uid("xp"),
          at: key,
          ts: new Date(parseKey(key).getTime() + 7 * 3600000).toISOString(),
          amount: base + bonus,
          label: `Check-in · ${def.name}`,
          source: "checkin",
          streakId: streak.id,
        });
      });
    });

    user.todos = [
      {
        id: uid("todo"),
        title: "Plan tomorrow's top three",
        due: dateKey(now),
        priority: "high",
        done: false,
        createdAt: now.toISOString(),
        completedAt: null,
      },
      {
        id: uid("todo"),
        title: "Stretch for ten minutes",
        due: dateKey(now),
        priority: "low",
        done: true,
        createdAt: now.toISOString(),
        completedAt: now.toISOString(),
      },
      {
        id: uid("todo"),
        title: "Ship the portfolio case study",
        due: dateKey(addDays(now, 2)),
        priority: "med",
        done: false,
        createdAt: now.toISOString(),
        completedAt: null,
      },
      {
        id: uid("todo"),
        title: "Book dentist appointment",
        due: dateKey(addDays(now, 4)),
        priority: "low",
        done: false,
        createdAt: now.toISOString(),
        completedAt: null,
      },
      {
        id: uid("todo"),
        title: "Call Mom",
        due: null,
        priority: "med",
        done: false,
        createdAt: now.toISOString(),
        completedAt: null,
      },
      {
        id: uid("todo"),
        title: "Clear the inbox",
        due: dateKey(addDays(now, -1)),
        priority: "med",
        done: true,
        createdAt: addDays(now, -2).toISOString(),
        completedAt: addDays(now, -1).toISOString(),
      },
    ];

    user.todos
      .filter((t) => t.done)
      .forEach((t) => {
        user.xpLog.push({
          id: uid("xp"),
          at: t.completedAt ? dateKey(new Date(t.completedAt)) : todayKey(),
          ts: t.completedAt || now.toISOString(),
          amount: 5,
          label: "Task completed",
          source: "todo",
          todoId: t.id,
        });
      });

    // Top up so the demo lands in Platinum with room to climb.
    const target = 2180;
    let gap = target - xpTotal(user);
    let i = 0;
    while (gap > 0 && i < 80) {
      const amount = Math.min(64, gap);
      const d = addDays(now, -(40 + i * 7));
      user.xpLog.push({
        id: uid("xp"),
        at: dateKey(d),
        ts: d.toISOString(),
        amount,
        label: "Earlier sessions",
        source: "archive",
      });
      gap -= amount;
      i++;
    }

    const salt = randomSalt();
    // Demo password is hashed synchronously with a stable salt for determinism.
    user.salt = salt;
    user.hash = "demo";
    return user;
  }

  async function ensureDemoUser() {
    let demo = findDemo();
    if (!demo) {
      demo = buildDemoUser();
      demo.hash = await hashPassword("demo1234", demo.salt);
      const users = readUsers();
      users.push(demo);
      writeUsers(users);
    }
    return demo;
  }

  async function signInDemo() {
    const demo = await ensureDemoUser();
    setSession(demo.id);
    return demo;
  }

  function resetDemo() {
    const users = readUsers().filter((u) => u.email !== "ava@gmail.com");
    writeUsers(users);
    signOut();
  }

  /* ---------- export ---------- */
  window.Keep = {
    RANKS,
    BOTS,
    DAY_LABELS,
    DAY_NAMES,
    dateKey,
    parseKey,
    addDays,
    startOfDay,
    startOfWeek,
    endOfWeek,
    startOfMonth,
    endOfMonth,
    daysInMonth,
    dowMon,
    todayKey,
    sameDay,
    monthLabel,
    shortDate,
    readUsers,
    getSessionUser,
    saveUser,
    setSession,
    signOut,
    signUp,
    signIn,
    signInDemo,
    ensureDemoUser,
    resetDemo,
    updateAccount,
    deleteAccount,
    xpTotal,
    xpInRange,
    xpByDay,
    checkinsByDay,
    sumMap,
    rankForXp,
    levelForXp,
    addXp,
    isScheduled,
    streakCurrentAt,
    checkedToday,
    streakDueToday,
    streakXpFor,
    streakWeek,
    createStreak,
    updateStreak,
    deleteStreak,
    checkIn,
    addTodo,
    toggleTodo,
    deleteTodo,
    stats,
    leaderboard,
    setFlash,
    consumeFlash,
    uid,
  };
})();
