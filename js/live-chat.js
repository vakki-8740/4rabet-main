/* ==========================================
   4R BET  |  Live Chat Redirect  (live-chat.js)
   --------------------------------------------------------------
   The admin sets ONE link in Admin Panel > Settings > Live Chat.
   Whenever a visitor taps the Online Chat card (or any other link
   to the built-in chat page), the browser opens that link instead.

   If no link is set, the built-in page (online-chat.html) opens
   exactly like before, so nothing ever breaks.
   ========================================== */

window.FourRLiveChat = (function () {
  "use strict";

  var CACHE_KEY = "4rbet_live_chat";
  var INTERNAL = "online-chat.html";
  var DOC_PATH = "settings/livechat";

  var ready = null; /* the in-flight fetch, so a fast tap can wait for it */

  /* ---------- cache (instant, works offline) ---------- */

  function getCached() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return "";
      var data = JSON.parse(raw);
      return typeof data === "string" ? data : String(data.url || "");
    } catch (e) {
      return "";
    }
  }

  function setCache(url) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ url: String(url || ""), at: new Date().toISOString() }));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- read the link from Firestore (REST, no SDK needed) ---------- */

  function fetchRemote() {
    var cfg = window.FIREBASE_CONFIG || {};
    if (!cfg.projectId || !cfg.apiKey) return Promise.resolve("");

    var url =
      "https://firestore.googleapis.com/v1/projects/" + cfg.projectId +
      "/databases/(default)/documents/" + DOC_PATH + "?key=" + cfg.apiKey;

    return fetch(url, { method: "GET", cache: "no-store" })
      .then(function (res) {
        /* 404 = the admin never set a link: keep whatever we already have */
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (json) {
        if (!json || !json.fields) return getCached(); /* rules not published yet */
        var f = json.fields;
        var val = (f.url && f.url.stringValue) || "";
        setCache(val);
        return val;
      })
      .catch(function () {
        return getCached();
      });
  }

  /* start the request as soon as the script loads */
  function load() {
    if (!ready) ready = fetchRemote();
    return ready;
  }

  /* ---------- the target ---------- */

  function withRef(base, ref) {
    if (!ref) return base;
    var glue = base.indexOf("?") === -1 ? "?" : "&";
    return base + glue + "ref=" + encodeURIComponent(ref);
  }

  /* cached value first, otherwise wait (max 1.5s) for the network */
  function resolve() {
    var cached = getCached();
    if (cached) return Promise.resolve(cached);
    if (!ready) load();

    return Promise.race([
      ready,
      new Promise(function (resolveTimeout) {
        setTimeout(function () { resolveTimeout(""); }, 1500);
      })
    ]);
  }

  function target(ref) {
    return resolve().then(function (url) {
      return withRef(url || INTERNAL, url ? ref : "");
    });
  }

  function go(ref) {
    target(ref).then(function (url) {
      window.location.href = url;
    });
  }

  /* ---------- catch every tap that points at the chat page ---------- */

  function refFrom(value) {
    var m = String(value || "").match(/[?&]ref=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function chatTargetOf(el) {
    if (!el || el.nodeType !== 1) return null;

    var card = el.closest ? el.closest("[data-href]") : null;
    if (card) {
      var href = card.getAttribute("data-href") || "";
      if (href.indexOf(INTERNAL) === 0) return { ref: refFrom(href) };
    }

    var link = el.closest ? el.closest('a[href*="' + INTERNAL + '"]') : null;
    if (link) return { ref: refFrom(link.getAttribute("href")) };

    return null;
  }

  function onClick(e) {
    /* ignore new-tab / middle clicks and modifier keys */
    if (e.defaultPrevented || e.button === 1 || e.button === 2) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    var hit = chatTargetOf(e.target);
    if (!hit) return;

    e.preventDefault();
    e.stopPropagation();
    go(hit.ref);
  }

  function intercept() {
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var hit = chatTargetOf(e.target);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      go(hit.ref);
    }, true);
  }

  /* ---------- boot ---------- */

  load();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", intercept);
  } else {
    intercept();
  }

  return {
    load: load,
    get: getCached,
    set: setCache,
    target: target,
    go: go
  };
})();
