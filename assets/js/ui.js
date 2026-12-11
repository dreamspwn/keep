/* ==========================================================================
   keep. — shared UI helpers
   ========================================================================== */
(function () {
  "use strict";

  const ICONS = {
    check: '<path d="M4.5 12.5l4.8 4.8L19.5 6.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M7 17L17 7M8 7h9v9"/>',
    arrowRight: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    chevL: '<path d="M15 5l-7 7 7 7"/>',
    chevR: '<path d="M9 5l7 7-7 7"/>',
    chevD: '<path d="M5 9l7 7 7-7"/>',
    flame: '<path d="M12 3c1.5 4.2 6 6.2 6 11a6 6 0 0 1-12 0c0-2.6 1.4-4 3-5.5.4 2.2 1.6 3 3 3.5C11.2 9.2 10.8 5.8 12 3z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.4"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H4.5v2A3.5 3.5 0 0 0 8 11.5M16 6h3.5v2A3.5 3.5 0 0 1 16 11.5M12 13v4M8.5 21h7M9.5 17h5"/>',
    chart: '<path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    trash: '<path d="M3.5 6.5h17M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    bolt: '<path d="M13 2L4.5 13H11l-1 9L19.5 10H13l0-8z"/>',
    dots: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8s-4.5.2-5.5-2C5.7 4.2 8.4 3.2 10 4.8c1.2 1.2 2 3.2 2 3.2zM12 8s4.5.2 5.5-2c.8-1.8-1.9-2.8-3.5-1.2C12.8 6 12 8 12 8z"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 6.1A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a18.4 18.4 0 0 1-3 3.7M6.2 6.2A18 18 0 0 0 2 12s3.6 6 10 6a10.7 10.7 0 0 0 4.1-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    alert: '<path d="M12 3l9.5 17h-19L12 3z"/><path d="M12 9v5M12 17.5h.01"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    spark: '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="M20.5 20.5L16 16"/>',
    home: '<path d="M4 10.5L12 3l8 7.5V21h-6v-6H10v6H4V10.5z"/>',
    rose: '<circle cx="12" cy="8" r="4"/><path d="M12 12v9M8 17c0 2 1.8 3.5 4 3.5s4-1.5 4-3.5"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>',
  };

  function icon(name, size, stroke) {
    const path = ICONS[name] || ICONS.spark;
    return `<svg width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${
      stroke || 1.6
    }" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (c) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });

  const fmt = (n) => Number(n || 0).toLocaleString("en-US");

  let emblemSeq = 0;
  function emblem(key, size, extraClass) {
    const rank = (window.Keep && Keep.RANKS.find((r) => r.key === key)) || Keep.RANKS[0];
    const s = size || 64;
    const id = `em${++emblemSeq}`;
    const n = rank.chevrons;
    const chevrons = [];
    const top = 43 - (n - 1) * 4.6;
    for (let i = 0; i < n; i++) {
      const y = top + i * 4.6;
      chevrons.push(
        `<path d="M19.5 ${y.toFixed(1)} L32 ${(y + 7.2).toFixed(
          1
        )} L44.5 ${y.toFixed(1)}" fill="none" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
      );
    }
    const stops =
      rank.key === "grandmaster"
        ? `<stop offset="0" stop-color="#ffd9a0"/><stop offset=".5" stop-color="#c083ff"/><stop offset="1" stop-color="#97fce4"/>`
        : `<stop offset="0" stop-color="${rank.deep}"/><stop offset="1" stop-color="${rank.color}"/>`;
    return `<span class="rank-emblem ${extraClass || ""}" style="--rank-color:${
      rank.color
    };width:${s}px" aria-hidden="true">
      <svg viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="${id}" x1="8" y1="8" x2="56" y2="64" gradientUnits="userSpaceOnUse">${stops}</linearGradient></defs>
        <path d="M32 2.4 L60.6 17.8 V43.2 L32 70.2 L3.4 43.2 V17.8 Z" fill="url(#${id})"/>
        <path d="M32 8.2 L55 20.6 V41.2 L32 63.2 L9 41.2 V20.6 Z" fill="#121311"/>
        <path d="M32 8.2 L55 20.6 V41.2 L32 63.2 L9 41.2 V20.6 Z" stroke="rgba(255,255,255,.09)" stroke-width=".8"/>
        ${chevrons.join("")}
        <path d="M32 51.6 l1.9 2.3 -1.9 2.3 -1.9 -2.3 z" fill="url(#${id})" opacity=".8"/>
      </svg>
    </span>`;
  }

  function tierChip(key, plain) {
    const rank = Keep.RANKS.find((r) => r.key === key) || Keep.RANKS[0];
    return `<span class="tier-chip${plain ? " tier-chip--plain" : ""}" style="--tier:${
      rank.color
    }"><i></i>${rank.name}</span>`;
  }

  const AV_GRADIENTS = [
    "linear-gradient(135deg,#6a4a7a,#2b2433)",
    "linear-gradient(135deg,#37595b,#1c2c2c)",
    "linear-gradient(135deg,#6b5638,#2d271e)",
    "linear-gradient(135deg,#4b5577,#232734)",
    "linear-gradient(135deg,#77454f,#302126)",
    "linear-gradient(135deg,#4c6a4e,#222e23)",
    "linear-gradient(135deg,#6a4f45,#2c2320)",
  ];

  function initials(name) {
    const parts = String(name || "?")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function avatar(user, sizeClass) {
    const name = typeof user === "string" ? user : user && user.name;
    const img = user && user.avatar;
    const tint = (user && user.tint) || "";
    let hash = 0;
    const str = String((user && (user.id || user.username)) || name || "x");
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    const grad = tint
      ? `linear-gradient(135deg, ${tint}, #1d1c22)`
      : AV_GRADIENTS[hash % AV_GRADIENTS.length];
    return `<span class="avatar ${sizeClass || ""}" style="--av-grad:${grad}" aria-hidden="true">${
      img ? `<img src="${esc(img)}" alt="">` : esc(initials(name))
    }</span>`;
  }

  function plural(n, singular, pluralWord) {
    return `${n} ${n === 1 ? singular : pluralWord || singular + "s"}`;
  }

  function dueLabel(key) {
    if (!key) return "Someday";
    const today = Keep.todayKey();
    if (key === today) return "Today";
    if (key === Keep.dateKey(Keep.addDays(new Date(), 1))) return "Tomorrow";
    if (key === Keep.dateKey(Keep.addDays(new Date(), -1))) return "Yesterday";
    return Keep.shortDate(key).replace(/^[A-Za-z]+, /, "");
  }

  /* ---------- charts tooltip ---------- */
  let tipEl = null;
  let tipBound = false;
  function initTooltips() {
    if (tipBound) return;
    tipBound = true;
    tipEl = document.createElement("div");
    tipEl.className = "chart-tip";
    tipEl.setAttribute("role", "presentation");
    document.body.appendChild(tipEl);

    const show = (el, x, y) => {
      if (!el || !el.dataset.tip) return;
      tipEl.innerHTML = el.dataset.tip;
      const w = tipEl.offsetWidth;
      const h = tipEl.offsetHeight;
      const left = Math.max(12, Math.min(window.innerWidth - w / 2 - 12, x));
      const top = Math.max(h + 12, y - 10);
      tipEl.style.left = left + "px";
      tipEl.style.top = top + "px";
      tipEl.classList.add("is-on");
    };
    const hide = () => tipEl && tipEl.classList.remove("is-on");

    document.addEventListener("pointerover", (e) => {
      const el = e.target.closest("[data-tip]");
      if (el) show(el, e.clientX, e.clientY);
    });
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest("[data-tip]");
      if (el && tipEl.classList.contains("is-on")) show(el, e.clientX, e.clientY);
    });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest("[data-tip]");
      if (el) hide();
    });
    document.addEventListener("focusin", (e) => {
      const el = e.target.closest("[data-tip]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      show(el, r.left + r.width / 2, r.top);
    });
    document.addEventListener("focusout", hide);
    window.addEventListener("scroll", hide, { passive: true });
  }

  /* ---------- modals ---------- */
  let scrollLocks = 0;
  let lastFocused = null;
  function lockBody(on) {
    if (on) {
      scrollLocks++;
      document.body.classList.add("no-scroll");
    } else {
      scrollLocks = Math.max(0, scrollLocks - 1);
      if (!scrollLocks) document.body.classList.remove("no-scroll");
    }
  }
  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    lastFocused = document.activeElement;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      modal.classList.add("is-open");
      const focusable = modal.querySelector(
        "input:not([type=hidden]), textarea, select, button:not([disabled]), [href]"
      );
      if (focusable) focusable.focus({ preventScroll: true });
    });
    lockBody(true);
  }
  function closeModal(id) {
    const modal = typeof id === "string" ? document.getElementById(id) : id;
    if (!modal || modal.hidden) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    lockBody(false);
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240;
    window.setTimeout(() => {
      modal.hidden = true;
    }, delay);
    if (lastFocused && typeof lastFocused.focus === "function") {
      try {
        lastFocused.focus({ preventScroll: true });
      } catch (e) {}
    }
  }
  document.addEventListener("click", (e) => {
    const closable = e.target.closest("[data-close]");
    if (closable) {
      const id = closable.getAttribute("data-close");
      closeModal(id || closable.closest(".modal").id);
    }
  });
  document.addEventListener("keydown", (e) => {
    const open = Array.from(document.querySelectorAll(".modal.is-open")).pop();
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeModal(open);
      return;
    }
    if (e.key === "Tab") {
      const focusables = Array.from(
        open.querySelectorAll(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* ---------- toasts ---------- */
  function toast(opts) {
    const options = opts || {};
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = "toast";
    const iconHtml =
      options.xp != null
        ? `<span class="toast__icon toast__icon--xp">+${esc(options.xp)}</span>`
        : `<span class="toast__icon">${icon(options.icon || "check", 15, 2)}</span>`;
    el.innerHTML = `${iconHtml}
      <div class="toast__body">
        <div class="toast__title">${esc(options.title || "")}</div>
        ${options.message ? `<div class="toast__msg">${esc(options.message)}</div>` : ""}
      </div>
      <button class="toast__close" type="button" aria-label="Dismiss">${icon("x", 14)}</button>
      <span class="toast__bar"></span>`;
    stack.appendChild(el);
    while (stack.children.length > 3) stack.firstElementChild.remove();
    const dismiss = () => {
      if (!el.isConnected) return;
      el.classList.add("is-out");
      window.setTimeout(() => el.remove(), 300);
    };
    const timer = window.setTimeout(dismiss, 4600);
    el.querySelector(".toast__close").addEventListener("click", () => {
      window.clearTimeout(timer);
      dismiss();
    });
  }

  /* ---------- images ---------- */
  function compressImage(file, maxSize) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("No file selected."));
      if (!/^image\//.test(file.type)) return reject(new Error("Choose an image file."));
      if (file.size > 8 * 1024 * 1024)
        return reject(new Error("That image is over 8 MB. Pick a smaller one."));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Couldn't read that image."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("That image couldn't be loaded."));
        img.onload = () => {
          const size = maxSize || 320;
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#1a1b1a";
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          let out = canvas.toDataURL("image/webp", 0.86);
          if (!/^data:image\/webp/.test(out)) out = canvas.toDataURL("image/jpeg", 0.86);
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- tiny DOM utils ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function setPressedGroup(root, activeEl) {
    if (!root) return;
    root.querySelectorAll("button").forEach((btn) => {
      const on = btn === activeEl;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
  }

  window.KeepUI = {
    icon,
    esc,
    fmt,
    emblem,
    tierChip,
    avatar,
    initials,
    plural,
    dueLabel,
    initTooltips,
    openModal,
    closeModal,
    toast,
    compressImage,
    $,
    $$,
    setPressedGroup,
  };
})();
