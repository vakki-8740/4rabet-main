/* ==========================================
   4R BET &mdash; Support Site  |  main.js
   ========================================== */

(function () {
  "use strict";

  /* ---------- Panel preferences (set from the admin settings page) ---------- */

  function uiPrefs() {
    try {
      var raw = localStorage.getItem("4rbet_ui");
      var d = raw ? JSON.parse(raw) : {};
      return {
        splash: d.splash !== false,
        showPassword: d.showPassword === true
      };
    } catch (e) {
      return { splash: true, showPassword: false };
    }
  }

  /* ---------- Opening animation (splash) ---------- */
  var splash = document.getElementById("splash");

  if (splash && !uiPrefs().splash) {
    splash.parentNode.removeChild(splash);
  } else if (splash) {
    var reduceMotion = window.matchMedia &&
                       window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var SPLASH_MS = reduceMotion ? 120 : 2000;

    document.body.classList.add("is-splash");

    var dismissSplash = function () {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
      document.body.classList.remove("is-splash");
    };

    setTimeout(dismissSplash, SPLASH_MS);

    // safety net - in case the tab was sitting in the background
    window.addEventListener("load", function () {
      setTimeout(dismissSplash, SPLASH_MS + 1500);
    });
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll("#year, .year").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- Card click / keyboard -> open page ---------- */
  document.querySelectorAll(".card[data-href]").forEach(function (card) {
    function open() {
      window.location.href = card.getAttribute("data-href");
    }
    card.addEventListener("click", open);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
  });

  /* ---------- LEFT SIDE DRAWER MENU ----------
     Tapping the menu button slides the full menu in from the left.
     Four ways to close it: the X button, a backdrop tap, Escape, any link. */

  var menuBtn      = document.getElementById("menuBtn");
  var menuDrop     = document.getElementById("menuDrop");
  var menuCloseBtn = document.getElementById("menuClose");
  var menuBackdrop = null;

  if (menuBtn && menuDrop) {

    /* Move the drawer into <body>. Otherwise it stays inside the header's
       stacking context (z-index: 100) and the backdrop ends up covering it. */
    document.body.appendChild(menuDrop);

    menuBackdrop = document.createElement("div");
    menuBackdrop.className = "menu-backdrop";
    menuBackdrop.setAttribute("aria-hidden", "true");
    document.body.appendChild(menuBackdrop);

    var isMenuOpen = function () {
      return menuDrop.classList.contains("is-open");
    };

    var openMenu = function () {
      menuDrop.classList.add("is-open");
      menuBackdrop.classList.add("is-open");
      menuBtn.classList.add("is-open");
      menuBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("is-menu-open");

      var first = menuDrop.querySelector(".menu-item");
      if (first) {
        window.setTimeout(function () {
          try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
        }, 280);
      }
    };

    var closeMenu = function (refocus) {
      if (!isMenuOpen()) return;
      menuDrop.classList.remove("is-open");
      menuBackdrop.classList.remove("is-open");
      menuBtn.classList.remove("is-open");
      menuBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("is-menu-open");
      if (refocus) {
        try { menuBtn.focus({ preventScroll: true }); } catch (err) { menuBtn.focus(); }
      }
    };

    menuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (isMenuOpen()) closeMenu(true);
      else openMenu();
    });

    if (menuCloseBtn) {
      menuCloseBtn.addEventListener("click", function () { closeMenu(true); });
    }

    menuBackdrop.addEventListener("click", function () { closeMenu(true); });

    /* link tap -> close the drawer, then open the page */
    menuDrop.addEventListener("click", function (e) {
      if (e.target.closest(".menu-item")) closeMenu(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu(true);
    });

    /* also closes on browser back */
    window.addEventListener("popstate", function () { closeMenu(false); });

    /* close the drawer when the desktop layout is back */
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) closeMenu(false);
    });

    /* highlight the current page in the menu */
    var currentPage = (window.location.pathname.split("/").pop() || "").toLowerCase();
    if (!currentPage) currentPage = "index.html";

    menuDrop.querySelectorAll(".menu-item").forEach(function (link) {
      var href = (link.getAttribute("href") || "").split("/").pop().toLowerCase();
      if (href && href === currentPage) link.classList.add("is-active");
    });
  }

  /* ---------- Simple validation ---------- */
  function showError(input, message) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.add("has-error");
    input.classList.add("is-error");
    var err = field.querySelector(".err");
    if (!err) {
      err = document.createElement("span");
      err.className = "err";
      field.appendChild(err);
    }
    err.textContent = message;
  }

  function clearError(input) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.remove("has-error");
    input.classList.remove("is-error");
    var err = field.querySelector(".err");
    if (err) err.classList.remove("is-show");
  }

  function alertBox(type, text) {
    var box = document.createElement("div");
    box.className = "alert alert--" + type;
    box.textContent = text;
    return box;
  }

  /* ---------- Popup / Modal ---------- */

  /* Where "the chat" is: the link the admin set in Admin > Settings,
     or the built-in chat page when no link is set. */
  function openChat(ref) {
    if (window.FourRLiveChat && typeof window.FourRLiveChat.go === "function") {
      window.FourRLiveChat.go(ref || "");
      return;
    }
    window.location.href = "online-chat.html" + (ref ? "?ref=" + encodeURIComponent(ref) : "");
  }

  var REDIRECT_SECONDS = 3; /* auto-open the chat page after this many seconds */
  var currentRef = "";      /* the complaint id carried into the chat */
  var MODAL_TITLE = "Your Complaint Sent";
  var MODAL_TEXT = "Your complaint has been sent. Please wait up to 30 minutes and your problem will be fixed automatically. You can track the status in your Mailbox.";

  function buildModal() {
    var back = document.createElement("div");
    back.className = "modal-backdrop";
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");

    var box = document.createElement("div");
    box.className = "modal";

    var icon = document.createElement("div");
    icon.className = "modal-icon";
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 6L9 17l-5-5"></path></svg>';

    var h = document.createElement("h3");
    h.className = "modal-title";
    h.textContent = MODAL_TITLE;

    var p = document.createElement("p");
    p.className = "modal-text";
    p.textContent = MODAL_TEXT;

    /* Primary action: continue in the live chat so an agent can pick it up */
    var chat = document.createElement("a");
    chat.className = "btn btn--block modal-chat";
    chat.href = "online-chat.html";
    chat.textContent = "Continue to Chat";

    var ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn btn--ghost btn--block modal-stay";
    ok.textContent = "Stay on this page";

    /* Countdown line - the popup moves to the chat on its own */
    var cd = document.createElement("p");
    cd.className = "modal-redirect";
    cd.hidden = true;

    box.appendChild(icon);
    box.appendChild(h);
    box.appendChild(p);
    box.appendChild(chat);
    box.appendChild(ok);
    box.appendChild(cd);
    back.appendChild(box);

    var timer = null;

    function stopCountdown() {
      if (timer) { clearInterval(timer); timer = null; }
      cd.hidden = true;
    }

    function startCountdown(seconds, ref) {
      if (ref !== undefined) currentRef = ref;
      stopCountdown();
      var left = Math.max(1, seconds || 5);
      cd.hidden = false;
      cd.textContent = "Opening the chat in " + left + " seconds...";
      timer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          stopCountdown();
          openChat(currentRef);
          return;
        }
        cd.textContent = "Opening the chat in " + left + (left === 1 ? " second..." : " seconds...");
      }, 1000);
    }

    function close() {
      stopCountdown();
      back.classList.remove("is-open");
    }

    ok.addEventListener("click", close);
    back.addEventListener("click", function (e) {
      if (e.target === back) close();
    });

    return {
      backdrop: back,
      close: close,
      setRef: function (id) {
        /* carry the complaint ID into the chat page */
        currentRef = id || "";
        chat.href = "online-chat.html" + (id ? "?ref=" + encodeURIComponent(id) : "");
      },
      startCountdown: startCountdown
    };
  }

  var modal = buildModal();
  document.body.appendChild(modal.backdrop);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modal.backdrop.classList.contains("is-open")) modal.close();
  });

  function openModal(refId) {
    if (modal.setRef) modal.setRef(refId);
    modal.backdrop.classList.add("is-open");
  }

  /* ==========================================
     COMPLAINT STORE  (browser localStorage)
     ========================================== */

  var STORE_KEY = "4rbet_complaints";

  /* Firebase loads from above; if it fails to load or the rules do not
     allow it, the localStorage backup takes over. */
  var DB = window.FourR;

  function readStore() {
    if (DB) return DB.cacheRead();
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function writeStore(list) {
    if (DB) { DB.cacheWrite(list); return true; }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  var CATEGORY = {
    depositForm: "Deposit Problem",
    withdrawalForm: "Withdrawal Problem",
    emailForm: "Email Verification",
    identityForm: "Identity Verification"
  };

  function loadComplaints() {
    return readStore();
  }

  function persist(list) {
    return writeStore(list);
  }

  /* Images are lightly compressed and stored as base64 so the localStorage
     5MB limit is not hit, while keeping the quality close to the original -
     the image looks the same in the admin panel. */
  function compressImage(file, maxSize, quality) {
    return new Promise(function (resolve) {
      if (!/^image\//.test(file.type)) { resolve(null); return; }

      var reader = new FileReader();
      reader.onerror = function () { resolve(null); };

      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { resolve(null); };

        img.onload = function () {
          var scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));

          var cv = document.createElement("canvas");
          cv.width = w;
          cv.height = h;
          cv.getContext("2d").drawImage(img, 0, 0, w, h);

          try { resolve(cv.toDataURL("image/jpeg", quality)); }
          catch (e) { resolve(null); }
        };

        img.src = reader.result;
      };

      reader.readAsDataURL(file);
    });
  }

  function collectImages(form) {
    var inputs = Array.prototype.slice.call(form.querySelectorAll('input[type="file"]'));

    return Promise.all(inputs.map(function (input) {
      var file = input.files && input.files[0];
      if (!file) return Promise.resolve(null);

      /* 1400px + 0.88 quality -> keeps the uploaded image looking crisp */
      return compressImage(file, 1400, 0.88).then(function (dataUrl) {
        if (!dataUrl) return null;
        return { field: input.name, name: file.name, dataUrl: dataUrl };
      });
    })).then(function (list) {
      return list.filter(Boolean);
    });
  }

  function buildRecord(form, images) {
    var data = {};

    form.querySelectorAll("input, textarea, select").forEach(function (el) {
      if (!el.name || el.type === "file" || el.type === "submit") return;
      if (el.tagName === "SELECT") {
        var opt = el.options[el.selectedIndex];
        data[el.name] = opt && opt.value !== "" ? opt.text.trim() : "";
        return;
      }
      data[el.name] = el.value;
    });

    return {
      id: "CM-" + Date.now().toString().slice(-8),
      category: CATEGORY[form.id] || "Complaint",
      formId: form.id,
      data: data,
      images: images,
      status: "pending",
      submittedAt: new Date().toISOString()
    };
  }

  function addComplaint(record) {
    /* put it in the cache right away (works offline too) */
    var saved = persist([record].concat(
      loadComplaints().filter(function (r) { return r.id !== record.id; })
    ));

    /* send it to Firestore - even if that fails the complaint is not lost */
    if (DB) {
      DB.saveComplaint(record).then(function (res) {
        if (res.ok && res.shrunk) {
          console.info("Image size was slightly reduced for cloud storage.");
        }
        if (!res.ok) console.warn("Could not save to Firestore: " + res.error);
      });
    }

    return saved;
  }

  function formatDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "-";
    var pad = function (n) { return n < 10 ? "0" + n : "" + n; };
    var h = d.getHours();
    var h12 = h % 12 || 12;
    return d.getDate() + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() +
           ", " + h12 + ":" + pad(d.getMinutes()) + " " + (h >= 12 ? "PM" : "AM");
  }

  /* ---------- Image viewer ---------- */

  var viewer = document.createElement("div");
  viewer.className = "viewer";
  viewer.innerHTML =
    '<div class="viewer-box">' +
      '<button type="button" class="viewer-close" aria-label="Close">&times;</button>' +
      '<img alt="Complaint image">' +
      '<p class="viewer-name"></p>' +
    '</div>';
  document.body.appendChild(viewer);

  var viewerImg = viewer.querySelector("img");
  var viewerName = viewer.querySelector(".viewer-name");

  function openViewer(src, name) {
    viewerImg.src = src;
    viewerName.textContent = name || "";
    viewer.classList.add("is-open");
  }

  function closeViewer() {
    viewer.classList.remove("is-open");
    viewerImg.removeAttribute("src");
  }

  viewer.querySelector(".viewer-close").addEventListener("click", closeViewer);
  viewer.addEventListener("click", function (e) {
    if (e.target === viewer) closeViewer();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && viewer.classList.contains("is-open")) closeViewer();
  });

  /* ---------- Mailbox render ---------- */

  var mailList = document.getElementById("mailList");
  var renderMailbox = null;

  function paintMailbox() {
    if (!mailList) return;

    if (renderMailbox) renderMailbox();
  }

  if (mailList) {
    renderMailbox = function () {
    var records = loadComplaints();

    /* The 3 complaint statuses - same in the user panel and the admin panel */
    var STATUS = {
      pending:    "Pending",
      previewing: "Previewing",
      successful: "Successful"
    };

    function statusOf(rec) {
      return STATUS[rec.status] ? rec.status : "pending";
    }

    function setStat(id, value) {
      var el = document.getElementById(id);
      if (el) el.textContent = value;
    }

    var total = records.length;
    var pending    = records.filter(function (r) { return statusOf(r) === "pending"; }).length;
    var previewing = records.filter(function (r) { return statusOf(r) === "previewing"; }).length;
    var done       = records.filter(function (r) { return statusOf(r) === "successful"; }).length;

    setStat("statTotal", total);
    setStat("statPending", pending);
    setStat("statPreviewing", previewing);
    setStat("statDone", done);

    if (!total) {
      mailList.innerHTML =
        '<div class="empty-state">' +
          '<h3>No complaints found</h3>' +
          '<p>Complaints you submit will appear here.</p>' +
          '<a class="btn" href="index.html">Send Complaint</a>' +
        '</div>';
    } else {
      var VIEW_ICON =
        '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
        'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"></path>' +
        '<circle cx="12" cy="12" r="3"></circle></svg>';

      function row(label, value, isPass) {
        return '<div class="mail-item">' +
                 '<span class="mail-k">' + label + '</span>' +
                 '<span class="mail-v' + (isPass ? ' mail-pass' : '') + '">' + value + '</span>' +
               '</div>';
      }

      /* Password: fully visible when "show password" is on in admin settings, otherwise only 20% */
      var revealPassword = uiPrefs().showPassword;

      function maskPassword(pw) {
        pw = String(pw || "");
        if (revealPassword) return pw;
        var visible = Math.max(1, Math.ceil(pw.length * 0.2));
        return pw.slice(0, visible) + "*".repeat(pw.length - visible);
      }

      /* Show only the fields that were filled in this complaint */
      var MAIL_FIELDS = [
        { key: "userName",   label: "User Name" },
        { key: "mobile",     label: "Mobile Number" },
        { key: "email",      label: "Email ID" },
        { key: "password",   label: "Game Account Password", isPass: true },
        { key: "problem",    label: "Problem" },
        { key: "amount",     label: "Amount" },
        { key: "verifyEmail", label: "Verify Email" },
        { key: "docType",    label: "Document Type" },
        { key: "docNo",      label: "Document No." },
        { key: "accountNo",  label: "Account Number" },
        { key: "utr",        label: "Transaction / UTR No." },
        { key: "detail",     label: "Detail" }
      ];

      function esc(s) {
        return String(s === undefined || s === null ? "" : s)
          .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      }

      mailList.innerHTML = records.map(function (r) {
        var d = r.data || {};
        var status = statusOf(r);
        var statusTxt = STATUS[status];

        var rowsHtml = MAIL_FIELDS.map(function (f) {
          var val = d[f.key];
          if (val === undefined || val === null || String(val).trim() === "") return "";
          var shown = f.isPass ? maskPassword(val) : esc(val);
          return row(f.label, shown, f.isPass);
        }).join("");

        var html =
          '<article class="mail-card">' +
            '<div class="mail-top">' +
              '<div>' +
                '<span class="mail-cat">' + esc(r.category) + '</span>' +
                '<span class="mail-id">' + esc(r.id) + ' &middot; ' + formatDateTime(r.submittedAt) + '</span>' +
              '</div>' +
              '<span class="badge badge--' + status + '">' + statusTxt + '</span>' +
            '</div>' +
            '<div class="mail-body">' +
              '<div class="mail-grid">' + rowsHtml + '</div>';

        if (r.images && r.images.length) {
          html += '<div class="mail-images">' +
            r.images.map(function (im, i) {
              return '<button type="button" class="img-btn" data-img="' + i + '">' +
                       VIEW_ICON + 'View Image</button>';
            }).join("") + '</div>';
        }

        html += '</div></article>';

        return html;
      }).join("");

      // image buttons -> open viewer
      mailList.querySelectorAll(".mail-card").forEach(function (cardEl, ci) {
        var rec = records[ci];
        cardEl.querySelectorAll(".img-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var im = rec.images[Number(btn.getAttribute("data-img"))];
            if (im && im.dataUrl) openViewer(im.dataUrl, im.name);
          });
        });
      });
    }   // end of else

    };  // end of renderMailbox
  }     // end of if (mailList)

  /* ---------- Firestore se fresh data + live update ---------- */
  if (DB) {
    DB.onSync(paintMailbox);
    DB.listComplaints().then(paintMailbox);

    /* Cloud reads are admin-only, so the user has to be told about it */
    var cloudNote = document.getElementById("cloudNote");
    if (cloudNote) {
      window.setTimeout(function () {
        var e = DB.lastError();
        if (e && /permission|rules/i.test(e)) cloudNote.hidden = false;
      }, 2500);
    }
  }

  /* ==========================================
     COMPLAINT LIMIT  (per device)
     ----------------------------------------------------------
     One device may send up to 30 complaints a day.
     The moment the 30th is sent, complaints are blocked for
     24 hours - the counter only starts again after that block.
     The log lives in localStorage, so it is counted per browser
     and works offline. Clearing the browser data resets it -
     with no user accounts there is no way to lock it harder.
     ========================================== */

  var LIMIT_PER_DAY = 30;
  var BLOCK_HOURS   = 24;
  var LIMIT_KEY     = "4rbet_complaint_limit";

  function dayKey() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();

    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  /* { count, day, blockedUntil } */
  function limitState() {
    var blank = { count: 0, day: dayKey(), blockedUntil: 0 };
    var obj = null;

    try {
      var raw = localStorage.getItem(LIMIT_KEY);
      obj = raw ? JSON.parse(raw) : null;
    } catch (e) {
      obj = null;
    }

    if (!obj || typeof obj !== "object") return blank;

    var st = {
      count:        Number(obj.count) || 0,
      day:          obj.day || dayKey(),
      blockedUntil: Number(obj.blockedUntil) || 0
    };

    var now = Date.now();

    /* the 24 hour block is over -> start fresh */
    if (st.blockedUntil && st.blockedUntil <= now) return blank;

    /* a new day and no running block -> the daily counter starts again */
    if (!st.blockedUntil && st.day !== dayKey()) return blank;

    return st;
  }

  function limitBlocked() {
    return limitState().blockedUntil > Date.now();
  }

  function limitLeft() {
    var left = LIMIT_PER_DAY - limitState().count;
    return left > 0 ? left : 0;
  }

  function limitAdd() {
    var st = limitState();

    st.count += 1;
    st.day = dayKey();

    /* the last allowed complaint starts the 24 hour block */
    if (st.count >= LIMIT_PER_DAY) {
      st.blockedUntil = Date.now() + BLOCK_HOURS * 60 * 60 * 1000;
    }

    try {
      localStorage.setItem(LIMIT_KEY, JSON.stringify(st));
    } catch (e) { /* private mode - the limit simply cannot be counted */ }
  }

  function leftText(ms) {
    var mins = Math.max(0, Math.ceil(ms / 60000));
    var h = Math.floor(mins / 60);
    var m = mins % 60;

    if (h && m) return h + "h " + m + "m";
    if (h) return h + "h";
    return m + "m";
  }

  /* the small line above the Send button */
  function paintLimit(form) {
    if (!form || !form.querySelector('button[type="submit"]')) return LIMIT_PER_DAY;

    var note = form.querySelector(".limit-note");
    var btn  = form.querySelector('button[type="submit"]');

    if (!note) {
      note = document.createElement("p");
      note.className = "limit-note";
      btn.parentNode.insertBefore(note, btn);
    }

    var st  = limitState();
    var now = Date.now();

    if (st.blockedUntil > now) {
      note.className = "limit-note is-blocked";
      note.textContent = "Limit reached \u2014 one device can send " + LIMIT_PER_DAY +
        " complaints per day. New complaints are blocked for " + BLOCK_HOURS +
        " hours; you can send again in " + leftText(st.blockedUntil - now) + ".";
      btn.setAttribute("disabled", "disabled");
      btn.classList.add("is-disabled");
      return 0;
    }

    var left = LIMIT_PER_DAY - st.count;

    note.className = "limit-note";
    note.textContent = left + " of " + LIMIT_PER_DAY + " complaints left today.";
    btn.removeAttribute("disabled");
    btn.classList.remove("is-disabled");

    return left;
  }

  /* ==========================================
     FORM SUBMIT
     ========================================== */

  document.querySelectorAll("form[id]").forEach(function (form) {
    if (form.id === "chatForm") return; // chat alag se handle

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      /* per device limit + the 24 hour block */
      if (limitBlocked() || limitLeft() <= 0) {
        paintLimit(form);
        return;
      }

      var firstBad = null;
      var old = form.querySelector(".alert");
      if (old) old.remove();

      form.querySelectorAll("input, textarea, select").forEach(function (input) {
        clearError(input);
        var val = (input.value || "").trim();

        if (input.type === "file") {
          if (input.required && !input.files.length) {
            showError(input, "Please upload an image.");
            if (!firstBad) firstBad = input;
          }
          return;
        }

        if (input.hasAttribute("required") && val === "") {
          showError(input, "This field is required.");
          if (!firstBad) firstBad = input;
        } else if (input.type === "number" && val !== "" && Number(val) <= 0) {
          showError(input, "Amount must be greater than 0.");
          if (!firstBad) firstBad = input;
        } else if (input.type === "tel" && val !== "" && !/^[0-9+\-\s]{10,15}$/.test(val)) {
          showError(input, "Please enter a valid mobile number.");
          if (!firstBad) firstBad = input;
        } else if (input.type === "email" && val !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
          showError(input, "Please enter a valid email ID.");
          if (!firstBad) firstBad = input;
        } else if (input.type === "password" && val !== "" && val.length < 4) {
          showError(input, "Password must be at least 4 characters long.");
          if (!firstBad) firstBad = input;
        } else if (input.type === "text" && input.required && val.length < 3) {
          showError(input, "Please enter at least 3 characters.");
          if (!firstBad) firstBad = input;
        }
      });

      if (firstBad) {
        firstBad.focus();
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.classList.add("is-loading");

      var started = Date.now();

      collectImages(form).then(function (images) {
        var record = buildRecord(form, images);
        var saved  = addComplaint(record);
        limitAdd();

        /* ---------- visitor stats: this browser now counts as "complained" ---------- */
        if (window.FourRVisitor) {
          window.FourRVisitor.markComplaint(record.data ? record.data.userName : "");
        }

        /* ---------- Telegram alert (in the background - the user does not wait) ---------- */
        if (window.FourRTelegram) {
          window.FourRTelegram.notifyComplaint(record).then(function (res) {
            if (res && res.skipped) {
              console.info("Telegram alerts are off - set the bot token and chat id in Admin Panel > Settings.");
            } else if (res && !res.ok) {
              console.warn("Telegram alert was not delivered: " + res.error);
            }
            return window.FourRTelegram.flushQueue();
          });
        }

        var wait = Math.max(0, 3000 - (Date.now() - started));

        setTimeout(function () {
          if (submitBtn) submitBtn.classList.remove("is-loading");

          form.reset();
          hidePreview(form);
          paintLimit(form);
          openModal(record.id);
          if (modal.startCountdown) modal.startCountdown(REDIRECT_SECONDS, record.id);

          if (!saved) {
            console.warn("Complaint was not saved - storage may be full.");
          }
        }, wait);
      });
    });

    form.addEventListener("input", function (e) {
      if (e.target.classList && e.target.classList.contains("is-error")) clearError(e.target);
    });

    paintLimit(form);
  });

  if (document.querySelector("form[id]")) {
    window.setInterval(function () {
      document.querySelectorAll("form[id]").forEach(function (f) { paintLimit(f); });
    }, 30000);
  }

  /* ---------- Image upload: name + preview ---------- */

  function hidePreview(scope) {
    if (!scope) return;
    scope.querySelectorAll(".file-box").forEach(function (b) { b.classList.remove("is-done"); });
    scope.querySelectorAll(".file-name").forEach(function (n) {
      n.textContent = "";
      n.classList.remove("is-done");
    });
    scope.querySelectorAll(".field").forEach(function (f) { f.classList.remove("is-uploaded"); });
  }

  document.querySelectorAll('input[type="file"]').forEach(function (input) {
    var field   = input.closest(".field");
    var fileBox = input.closest(".file-box");
    var nameEl  = field ? field.querySelector(".file-name") : null;

    function reset() {
      if (fileBox) fileBox.classList.remove("is-done");
      if (nameEl) {
        nameEl.textContent = "";
        nameEl.classList.remove("is-done");
      }
      if (field) field.classList.remove("is-uploaded");
    }

    input.addEventListener("change", function () {
      clearError(input);

      var file = input.files && input.files[0];
      if (!file) {
        reset();
        return;
      }

      // The image is not shown here - only the green "uploaded" state
      if (fileBox) fileBox.classList.add("is-done");
      if (field) field.classList.add("is-uploaded");
      if (nameEl) {
        nameEl.textContent = file.name;
        nameEl.classList.add("is-done");
      }
    });

    input.addEventListener("click", function (e) {
      e.stopPropagation();
    });
  });

})();
