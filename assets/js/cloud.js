/* keep. — Supabase accounts and sync. Load after store.js. The demo stays local. */
(function () {
  "use strict";
  const sb = window.supabase && window.supabase.createClient(
    "https://dprfaowjueqwcboxbzbt.supabase.co",
    "sb_publishable_BW_mK9YFsEfMw9SBkl7EkA_dfKuT8eP"
  );
  const K = window.Keep;
  const local = { signIn: K.signIn, signOut: K.signOut, update: K.updateAccount, remove: K.deleteAccount };
  const need = () => { if (!sb) throw new Error("Can't reach the server. Check your connection and reload."); };
  const dirtyKey = (id) => "keep.dirty." + id;
  const pendingKey = (email) => "keep.pendingAvatar." + email;
  // The server version lives in its own key: app.js keeps older user objects in memory.
  const revKey = (id) => "keep.rev." + id;
  const setRev = (id, rev) => localStorage.setItem(revKey(id), rev);
  let queue = Promise.resolve();
  let applying = false;

  function cache(user) {
    applying = true;
    try { K.saveUser(user); } finally { applying = false; }
  }
  const clean = (u) => { const d = Object.assign({}, u); delete d.rev; delete d.salt; delete d.hash; return d; };

  async function fetchRow(id) {
    const { data, error } = await sb.from("profiles").select("data, updated_at").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  }

  /* Upload only if nobody else has saved since we last read; otherwise take theirs. */
  async function push(id) {
    const user = K.readUsers().find((u) => u.id === id);
    if (!sb || !user || !localStorage.getItem(dirtyKey(id))) return;
    const stamp = localStorage.getItem(dirtyKey(id));
    const now = new Date().toISOString();
    const { data, error } = await sb.from("profiles")
      .update({ data: clean(user), updated_at: now })
      .eq("id", id).eq("updated_at", localStorage.getItem(revKey(id))).select("updated_at");
    if (error) throw error;
    if (!data.length) {
      const row = await fetchRow(id);
      localStorage.removeItem(dirtyKey(id));
      if (row) { cache(row.data); setRev(id, row.updated_at); }
      alert("This account was changed on another device. Loading that version; please redo your last change.");
      location.reload();
      return;
    }
    setRev(id, data[0].updated_at);
    if (localStorage.getItem(dirtyKey(id)) === stamp) localStorage.removeItem(dirtyKey(id));
  }
  const sync = (id) => (queue = queue.then(() => push(id)).catch((e) => console.warn("keep sync:", e.message)));

  /* Called by store.js after every local write. */
  K.onWrite = () => {
    const user = K.getSessionUser();
    if (applying || !user || !user.cloud) return;
    localStorage.setItem(dirtyKey(user.id), String(Date.now()) + Math.random());
    sync(user.id);
  };

  /* Put the signed-in cloud account into this browser's cache. */
  async function load(authUser) {
    await sync(authUser.id); // send any unsent changes before reading
    if (localStorage.getItem(dirtyKey(authUser.id))) throw new Error("Couldn't upload your latest changes. Try again.");
    let row = await fetchRow(authUser.id);
    if (!row) {
      const meta = authUser.user_metadata || {};
      const email = authUser.email.toLowerCase();
      // Carry over an older browser-only account with the same email.
      const old = K.readUsers().find((u) => !u.cloud && !u.isDemo && u.email === email) || {};
      const data = {
        id: authUser.id, cloud: true, email,
        name: meta.name || old.name || email.split("@")[0],
        username: meta.username || old.username || "keeper",
        avatar: localStorage.getItem(pendingKey(email)) || old.avatar || "",
        createdAt: old.createdAt || new Date().toISOString(),
        xpLog: old.xpLog || [], streaks: old.streaks || [], todos: old.todos || [],
      };
      const res = await sb.from("profiles").insert({ id: authUser.id, data }).select("data, updated_at").single();
      if (res.error) throw res.error;
      row = res.data;
      localStorage.removeItem(pendingKey(email));
    }
    const user = row.data;
    cache(user);
    setRev(user.id, row.updated_at);
    K.setSession(user.id);
    return user;
  }

  K.signUp = async ({ name, email, username, password, avatar }) => {
    need();
    const fail = (field, message) => { throw Object.assign(new Error(message), { field }); };
    name = String(name).trim(); email = String(email).trim().toLowerCase(); username = String(username).trim().toLowerCase();
    if (name.length < 2 || name.length > 40) fail("name", "Use 2–40 characters.");
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) fail("username", "3–20 characters: letters, numbers, dots or underscores.");
    if (String(password).length < 8) fail("password", "Use at least 8 characters.");
    if (avatar) localStorage.setItem(pendingKey(email), avatar);
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { name, username }, emailRedirectTo: new URL("signin.html", location.href).href },
    });
    if (error) throw error;
    if (!data.session) throw new Error("Check your email, click the confirmation link, then sign in.");
    return load(data.user);
  };

  K.signIn = async (identifier, password) => {
    const email = String(identifier).trim().toLowerCase();
    if (email === "ava" || email === "ava@gmail.com") return local.signIn(identifier, password);
    need();
    if (!email.includes("@")) throw new Error("Sign in with your email address.");
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return load(data.user);
  };

  K.signOut = async () => {
    const user = K.getSessionUser();
    if (user && user.cloud) {
      await sync(user.id);
      if (sb) await sb.auth.signOut({ scope: "local" });
    }
    local.signOut();
  };

  K.updateAccount = (user, patch) => {
    if (user.cloud && String(patch.email).trim().toLowerCase() !== user.email)
      throw Object.assign(new Error("Changing your email isn't supported yet."), { field: "email" });
    return local.update(user, patch);
  };

  K.deleteAccount = async (user) => {
    if (user.cloud) {
      need();
      const { error } = await sb.rpc("delete_me");
      if (error) { alert("Couldn't delete the account: " + error.message); throw error; }
      await sb.auth.signOut({ scope: "local" });
      localStorage.removeItem(dirtyKey(user.id));
    }
    local.remove(user);
  };

  /* On each visit: send unsent changes, then pick up changes from other devices. */
  async function refresh() {
    const user = K.getSessionUser();
    if (!sb || !user || !user.cloud) return;
    const { data } = await sb.auth.getSession();
    if (!data.session || data.session.user.id !== user.id) {
      local.signOut();
      return location.reload();
    }
    await sync(user.id);
    if (localStorage.getItem(dirtyKey(user.id))) return;
    const row = await fetchRow(user.id);
    if (row && row.updated_at !== localStorage.getItem(revKey(user.id))) {
      cache(row.data);
      setRev(user.id, row.updated_at);
      location.reload();
    }
  }

  // Old browser-only sessions must sign in again so they move to the cloud.
  const current = K.getSessionUser();
  if (current && !current.cloud && !current.isDemo) local.signOut();

  if (document.getElementById("signinForm") || document.getElementById("signupForm")) return;
  const run = () => refresh().catch((e) => console.warn("keep refresh:", e.message));
  run();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
  window.addEventListener("online", run);
})();
