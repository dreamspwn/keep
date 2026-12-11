/* ==========================================================================
   keep. — auth behaviour
   ========================================================================== */
(function () {
  "use strict";
  const { $, $$, esc, compressImage, toast, initials } = window.KeepUI;

  /* ---------- static ---------- */
  $$("[data-emblem]").forEach((el) => {
    el.innerHTML = KeepUI.emblem(el.dataset.emblem, Number(el.dataset.size) || 54);
  });
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- password peeks ---------- */
  $$("[data-peek]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.peek);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.innerHTML = show ? KeepUI.icon("eyeOff", 17) : KeepUI.icon("eye", 17);
    });
  });

  /* ---------- error helpers ---------- */
  function clearFieldErrors(form) {
    $$(".field", form).forEach((field) => {
      field.classList.remove("has-error");
      const err = $(".field__error", field);
      if (err) err.textContent = "";
    });
    const general = $("#formError");
    if (general) general.hidden = true;
  }
  function setFieldError(name, message) {
    const field = document.querySelector(`[data-field="${name}"]`);
    if (!field) return;
    field.classList.add("has-error");
    const err = $(".field__error", field);
    if (err) err.textContent = message;
    const input = $("input", field);
    if (input) input.focus({ preventScroll: false });
  }
  function setFormError(message) {
    const box = $("#formError");
    const text = $("#formErrorText");
    if (box && text) {
      text.textContent = message;
      box.hidden = false;
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
  function setLoading(btn, loading, label) {
    if (!btn) return;
    if (loading) {
      btn.dataset.original = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> ${esc(label || "One moment…")}`;
    } else {
      btn.disabled = false;
      if (btn.dataset.original) btn.innerHTML = btn.dataset.original;
    }
  }

  /* ================= SIGN UP ================= */
  const signupForm = $("#signupForm");
  if (signupForm) {
    let avatarData = "";
    const avatarInput = $("#avatarInput");
    const avatarPreview = $("#avatarPreview");
    const avatarReset = $("#avatarReset");
    const nameInput = $("#name");
    const userInput = $("#username");
    const profileIcon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg>`;

    const renderAvatar = () => {
      if (!avatarPreview) return;
      if (avatarData) {
        avatarPreview.innerHTML = `<img src="${esc(avatarData)}" alt="">`;
        if (avatarReset) avatarReset.hidden = false;
        return;
      }
      if (avatarReset) avatarReset.hidden = true;
      const name = nameInput ? nameInput.value.trim() : "";
      avatarPreview.innerHTML = name ? esc(initials(name)) : profileIcon;
    };
    renderAvatar();

    if (avatarInput) {
      avatarInput.addEventListener("change", async () => {
        const file = avatarInput.files && avatarInput.files[0];
        if (!file) return;
        try {
          avatarData = await compressImage(file, 320);
          renderAvatar();
        } catch (err) {
          toast({ title: "Photo not added", message: err.message, icon: "alert" });
        }
        avatarInput.value = "";
      });
    }
    if (avatarReset) {
      avatarReset.addEventListener("click", () => {
        avatarData = "";
        renderAvatar();
      });
    }
    if (nameInput) nameInput.addEventListener("input", renderAvatar);

    if (userInput) {
      userInput.addEventListener("blur", () => {
        userInput.value = userInput.value.trim().toLowerCase();
      });
      userInput.addEventListener("input", () => {
        const pos = userInput.selectionStart;
        userInput.value = userInput.value.replace(/\s+/g, "");
        if (typeof pos === "number") userInput.setSelectionRange(pos, pos);
      });
    }

    signupForm.addEventListener("input", (e) => {
      const field = e.target.closest(".field");
      if (field) {
        field.classList.remove("has-error");
        const err = $(".field__error", field);
        if (err) err.textContent = "";
      }
      const general = $("#formError");
      if (general) general.hidden = true;
    });

    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(signupForm);
      const name = $("#name").value;
      const username = $("#username").value;
      const email = $("#email").value;
      const password = $("#password").value;
      const submit = $("#signupSubmit");
      if (!name.trim()) return setFieldError("name", "Tell us what to call you.");
      if (!username.trim()) return setFieldError("username", "Pick a username.");
      if (!email.trim()) return setFieldError("email", "Enter your email.");
      if (!password) return setFieldError("password", "Choose a password.");
      setLoading(submit, true, "Creating account…");
      try {
        const user = await Keep.signUp({ name, email, username, password, avatar: avatarData });
        Keep.setFlash({
          icon: "spark",
          title: "Account created",
          message: `Welcome, ${user.name.split(" ")[0]}. Day one starts now.`,
        });
        window.location.replace("app.html");
      } catch (err) {
        setLoading(submit, false);
        if (err.field) setFieldError(err.field, err.message);
        else setFormError(err.message || "Something went wrong. Try again.");
      }
    });
  }

  /* ================= SIGN IN ================= */
  const signinForm = $("#signinForm");
  if (signinForm) {
    const session = Keep.getSessionUser();
    const topline = $(".auth-topline");
    if (session && topline && !new URLSearchParams(location.search).has("demo")) {
      topline.innerHTML = `<span>Signed in as @${esc(session.username)}</span><a href="app.html">Open the app</a>`;
    }

    signinForm.addEventListener("input", (e) => {
      const field = e.target.closest(".field");
      if (field) {
        field.classList.remove("has-error");
        const err = $(".field__error", field);
        if (err) err.textContent = "";
      }
      const general = $("#formError");
      if (general) general.hidden = true;
    });

    const goDemo = async (btn) => {
      setLoading(btn, true, "Building demo…");
      try {
        const demo = await Keep.signInDemo();
        Keep.setFlash({
          icon: "spark",
          title: "Demo loaded",
          message: `Signed in as ${demo.name}. Poke at everything — it's a sandbox.`,
        });
        window.location.replace("app.html");
      } catch (err) {
        setLoading(btn, false);
        setFormError(err.message || "Couldn't open the demo. Try again.");
      }
    };

    const demoBtn = $("#demoBtn");
    if (demoBtn) demoBtn.addEventListener("click", () => goDemo(demoBtn));

    signinForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(signinForm);
      const identifier = $("#identifier").value;
      const password = $("#password").value;
      if (!identifier.trim()) return setFieldError("identifier", "Enter your email or username.");
      if (!password) return setFieldError("password", "Enter your password.");
      const submit = $("#signinSubmit");
      setLoading(submit, true, "Signing in…");
      try {
        const user = await Keep.signIn(identifier, password);
        Keep.setFlash({
          icon: "check",
          title: "Welcome back",
          message: `Good to see you, ${user.name.split(" ")[0]}.`,
        });
        window.location.replace("app.html");
      } catch (err) {
        setLoading(submit, false);
        setFormError(err.message || "Couldn't sign you in. Try again.");
      }
    });

    // one-click demo via /signin.html?demo=1
    if (new URLSearchParams(location.search).get("demo") === "1") {
      goDemo($("#demoBtn"));
    }
  }
})();
