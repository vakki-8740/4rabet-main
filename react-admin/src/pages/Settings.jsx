import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getUI, saveUI, storageKB } from "../lib/admin.js";
import { cacheRead, cacheWrite, deleteAll, isOnline, listComplaints } from "../lib/complaints.js";
import { getLastError } from "../lib/fb.js";
import { getLiveChat, saveLiveChat } from "../lib/liveChat.js";
import { useComplaints } from "../lib/useComplaints.js";
import Shell from "../ui/Shell.jsx";
import LoginHistory from "../ui/LoginHistory.jsx";
import { useToast } from "../ui/Toast.jsx";
import { IconBack, IconDown } from "../ui/icons.jsx";

function T() {
  return window.FourRTelegram;
}

export default function Settings() {
  const toast = useToast();
  const { list, refresh: refreshCount } = useComplaints();
  const [count, setCount] = useState(list.length);

  useEffect(() => {
    setCount(list.length);
  }, [list]);

  /* ---------------- PWA ---------------- */
  const [pwa, setPwa] = useState({ state: "CHECKING", color: "#6b7280", note: "", canInstall: false });

  const paintPwa = () => {
    const P = window.FourRPwa;
    if (!P) return;

    if (P.installed()) {
      P.showInstallButtons(false);
      setPwa({
        state: "INSTALLED",
        color: "#157a4d",
        note:
          "The app is already installed on this phone. Open it from the app icon from now on &mdash; you stay signed in.",
        canInstall: false
      });
      return;
    }

    if (P.canInstall()) {
      setPwa({
        state: "READY",
        color: "#4f6bed",
        note:
          "Press <b>Install App on Phone</b> below, then choose <b>Install</b> / <b>Add</b> from your phone menu.",
        canInstall: true
      });
    } else if (P.isIOS()) {
      setPwa({
        state: "MANUAL",
        color: "#c2740a",
        note: "On iPhone: press the <b>Share</b> button in Chrome, then choose <b>Add to Home Screen</b>.",
        canInstall: false
      });
    } else if (location.protocol === "file:") {
      setPwa({
        state: "NEEDS HTTPS",
        color: "#e5484d",
        note:
          "Install only works on <b>https://</b> or a live server. Put the project on hosting (for example GitHub Pages) and open it from there.",
        canInstall: false
      });
    } else {
      setPwa({
        state: "NOT AVAILABLE",
        color: "#c2740a",
        note:
          "Open the Chrome menu (3 dots) and choose <b>Install app</b> or <b>Add to Home screen</b>.",
        canInstall: false
      });
    }
  };

  useEffect(() => {
    const P = window.FourRPwa;
    if (!P) return;
    P.init();
    paintPwa();
    const t = setTimeout(paintPwa, 2000);
    return () => clearTimeout(t);
  }, []);

  /* ---------------- Firebase ---------------- */
  const [fb, setFb] = useState({ online: false, error: "", count: 0 });

  const paintFirebase = (listNow) => {
    setFb({
      online: isOnline(),
      error: getLastError(),
      count: (listNow || cacheRead()).length
    });
  };

  useEffect(() => {
    paintFirebase();
    listComplaints().then((l) => paintFirebase(l));
    const onSync = () => paintFirebase();
    window.addEventListener("4r-sync", onSync);
    return () => window.removeEventListener("4r-sync", onSync);
  }, []);

  const syncNow = async (e) => {
    const btn = e.currentTarget;
    btn.classList.add("is-loading");
    const l = await listComplaints();
    paintFirebase(l);
    btn.classList.remove("is-loading");
    toast(getLastError() ? "Cloud error \u2014 check the rules" : "Sync done \u00b7 " + l.length + " complaints", !!getLastError());
  };

  /* ---------------- Telegram ---------------- */
  const [tg, setTg] = useState({ botToken: "", chatId: "", enabled: true });
  const [queue, setQueue] = useState(0);
  const [testBusy, setTestBusy] = useState(false);

  const paintTelegram = () => {
    const t = T();
    if (!t) return;
    const s = t.getSettings();
    setTg(s);
    setQueue(t.queueSize());
  };

  useEffect(() => {
    paintTelegram();
  }, []);

  const saveTg = (e) => {
    e.preventDefault();
    const t = T();
    if (!t) return;

    if (String(tg.botToken || "").trim() && !t.tokenLooksValid(tg.botToken)) {
      toast(
        "The Bot Token looks wrong - it should look like 1234567890:AAH... Copy it again from @BotFather.",
        true
      );
      return;
    }

    if (String(tg.chatId || "").trim() && tg.chatId.trim().toLowerCase() === "@channelusername") {
      toast("Enter your own group chat ID, not the example text.", true);
      return;
    }

    const ok = t.saveSettings({
      botToken: tg.botToken.trim(),
      chatId: tg.chatId.trim()
    });

    if (!ok) {
      toast("Could not save \u2014 storage is full", true);
      return;
    }

    paintTelegram();
    toast("Update Successful");
    t.flushQueue();
  };

  const testTg = () => {
    const t = T();
    if (!t) return;
    if (!t.isReady()) {
      toast("Set the Bot Token and Chat ID first", true);
      return;
    }

    setTestBusy(true);

    /* 1) is the token a real bot?   2) can it post in this chat? */
    t.check()
      .then((me) => {
        toast("Bot verified: @" + ((me && me.username) || "ok") + " - sending the test message...");
        return t.sendText(
          "\u2705 <b>4R-ADMIN</b> connection test\n" +
            "\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n" +
            "Telegram alerts are <b>ON</b>.\n" +
            "Every new complaint will now arrive here."
        );
      })
      .then(() => toast("Test Message Sent"))
      .catch((err) => toast(err.message || "Could not send the test message", true))
      .then(() => setTestBusy(false));
  };

  const toggleTg = () => {
    const t = T();
    if (!t) return;
    const s = t.getSettings();
    t.saveSettings({ enabled: !s.enabled });
    paintTelegram();
    if (!s.enabled) t.flushQueue();
  };

  const retryTg = () => {
    const t = T();
    if (!t) return;
    if (!t.queueSize()) {
      toast("There are no pending messages");
      return;
    }
    setTestBusy(true);
    t.flushQueue()
      .then((n) => toast(n ? n + " message(s) sent" : "Still not delivered \u2014 check the settings", !n))
      .then(() => {
        setTestBusy(false);
        paintTelegram();
      });
  };

  /* ---------------- Live chat page link ---------------- */
  const [live, setLive] = useState("");
  const [liveSaved, setLiveSaved] = useState("");
  const [liveBusy, setLiveBusy] = useState(false);

  useEffect(() => {
    let alive = true;

    getLiveChat().then((res) => {
      if (!alive) return;
      setLive(res.url || "");
      setLiveSaved(res.url || "");
    });

    return () => {
      alive = false;
    };
  }, []);

  const saveLive = (e) => {
    if (e) e.preventDefault();
    if (liveBusy) return;

    const value = live.trim();
    if (value && !/^https?:\/\//i.test(value)) {
      toast("The link must start with https://", true);
      return;
    }

    setLiveBusy(true);
    saveLiveChat(value).then((res) => {
      setLiveBusy(false);
      if (res.ok) {
        setLiveSaved(value);
        toast(value ? "Live chat link saved" : "Built-in chat page is back");
      } else if (/permission|insufficient|rules/i.test(String(res.error || ""))) {
        toast(
          "The link was not saved. Publish the latest firestore.rules in Firebase Console, then try again.",
          true
        );
      } else {
        toast(res.error || "Could not save the link", true);
      }
    });
  };

  const testLive = () => {
    const value = (live || liveSaved).trim();
    if (!value) {
      toast("No link set - users get the built-in chat page", true);
      return;
    }
    window.open(value, "_blank", "noopener");
  };

  const clearLive = () => {
    setLive("");
    setLiveBusy(true);
    saveLiveChat("").then((res) => {
      setLiveBusy(false);
      if (res.ok) {
        setLiveSaved("");
        toast("Cleared - the built-in chat page will open");
      } else {
        toast(res.error || "Could not clear the link", true);
      }
    });
  };

  /* ---------------- Preferences ---------------- */
  const [ui, setUi] = useState(getUI());
  const [kb, setKb] = useState(storageKB());

  useEffect(() => {
    setKb(storageKB());
  }, [list]);

  const togglePass = () => {
    saveUI({ showPassword: !getUI().showPassword });
    setUi(getUI());
    setKb(storageKB());
    toast("Update Successful");
  };

  /* ---------------- Backup ---------------- */
  const fileRef = useRef(null);

  const exportBackup = () => {
    const t = T();
    const payload = {
      app: "4R-ADMIN",
      version: 1,
      exportedAt: new Date().toISOString(),
      complaints: cacheRead(),
      telegram: t ? t.getSettings() : {},
      ui: getUI()
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    const d = new Date();
    const pad = (n) => (n < 10 ? "0" + n : "" + n);
    a.href = url;
    a.download =
      "4r-admin-backup-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importBackup = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.complaints)) throw new Error("bad file");

        cacheWrite(data.complaints);
        const t = T();
        if (data.telegram && t) t.saveSettings(data.telegram);
        if (data.ui) saveUI(data.ui);

        paintTelegram();
        setUi(getUI());
        setKb(storageKB());
        setCount(data.complaints.length);
        refreshCount && refreshCount();
        toast("Update Successful");
      } catch (err) {
        toast("The file is not valid", true);
      }
      e.target.value = "";
    };
    reader.readAsText(f);
  };

  const wipe = () => {
    if (!window.confirm("ALL complaints will be permanently deleted (Firestore and the browser cache). Are you sure?")) return;

    deleteAll().then(() => {
      refreshCount && refreshCount();
      paintFirebase([]);
      setKb(storageKB());
      toast("All Complaints Deleted");
    });
  };

  const tgOn = tg.enabled && tg.botToken && tg.chatId;

  return (
    <Shell>
      <main className="adm adm-grid">
        <div className="adm-top">
          <Link className="adm-back" to="/">
            <IconBack />
            Home
          </Link>
        </div>

        <div className="adm-head">
          <h1>Settings</h1>
          <p>Update Telegram alerts and the panel's basic settings here.</p>
        </div>

        {/* INSTALL APP */}
        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Install App</h2>
            <span style={{ color: pwa.color }}>{pwa.state}</span>
          </div>

          <div className="adm-hint">
            Installing the app on your phone opens 4R-ADMIN with its own icon &mdash; no browser
            bar, and it runs full screen.
          </div>

          <div className="adm-form">
            {pwa.canInstall && (
              <button
                type="button"
                className="btn btn--block"
                onClick={() => {
                  const P = window.FourRPwa;
                  if (P) P.promptInstall().then(paintPwa);
                }}
              >
                <IconDown />
                Install App on Phone
              </button>
            )}
            <p
              className="adm-note"
              style={{ border: "1px solid var(--line)", borderRadius: 8 }}
              dangerouslySetInnerHTML={{ __html: pwa.note }}
            />
          </div>
        </section>

        {/* FIREBASE */}
        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Cloud Database</h2>
            <span style={{ color: fb.error ? "#e5484d" : fb.online ? "#157a4d" : "#c2740a" }}>
              {fb.error ? "RULES ERROR" : fb.online ? "ONLINE" : "OFFLINE"}
            </span>
          </div>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Firebase (Firestore)
              <small>
                {fb.error
                  ? fb.error
                  : fb.online
                  ? "Connected \u00b7 collection: complaints"
                  : "SDK failed to load (check your internet)"}
              </small>
            </span>
            <span className="adm-set-val">{count}</span>
          </div>

          <div className="adm-form">
            <button type="button" className="btn btn--ghost" style={{ width: "100%" }} onClick={syncNow}>
              Sync Now
            </button>
          </div>

          <div className="adm-note" style={{ borderTop: "1px solid var(--line)" }}>
            {fb.error ? (
              <>
                <b style={{ color: "#e5484d" }}>Cloud save is not working.</b>
                <br />
                The rules are not published for project{" "}
                <b>{(window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.projectId) || "your project"}</b>.
                Open Firebase Console &gt; Firestore Database &gt; Rules, paste this project's{" "}
                <b>firestore.rules</b> and press <b>Publish</b>. Until then the complaint is only
                saved in this browser.
              </>
            ) : (
              <>
                Complaints are now stored in Firebase, so the admin panel can see all of them from
                any device. Without internet the data stays in the browser.
              </>
            )}
          </div>
        </section>

        {/* TELEGRAM */}
        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Telegram Alerts</h2>
            <span style={{ color: tgOn ? "#157a4d" : "#c2740a" }}>{tgOn ? "ON" : "OFF"}</span>
          </div>

          <div className="adm-hint">
            <b>How to set it up:</b>
            <br />
            1. Open <b>@BotFather</b> on Telegram and create a bot with <b>/newbot</b>.
            <br />
            2. Copy the bot token and paste it below.
            <br />
            3. Create your notification group and add the bot to it.
            <br />
            4. Paste the group&apos;s <b>chat ID</b> below.
          </div>

          <div className="adm-hint" style={{ background: "rgba(79,107,237,.07)" }}>
            <b>Where the alerts are sent from:</b> this device. The token is saved in this
            browser only, so keep the admin panel open (or installed as an app) to receive a
            message the moment a complaint arrives. Alerts already sent are never repeated.
          </div>

          <form className="adm-form" onSubmit={saveTg}>
            <div className="field">
              <label className="label" htmlFor="botToken">Bot Token</label>
              <input
                type="text"
                id="botToken"
                placeholder="1234567890:AAExxxxxxxxxxxxxxxxxxxxx"
                autoComplete="off"
                spellCheck="false"
                value={tg.botToken}
                onChange={(e) => setTg({ ...tg, botToken: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="chatId">Chat ID</label>
              <input
                type="text"
                id="chatId"
                placeholder="-1001234567890"
                autoComplete="off"
                spellCheck="false"
                value={tg.chatId}
                onChange={(e) => setTg({ ...tg, chatId: e.target.value })}
              />
            </div>

            <div className="adm-btn-row">
              <button type="submit" className="btn btn--block">
                <span className="btn-text">Update</span>
              </button>
              <button
                type="button"
                className={"btn btn--ghost" + (testBusy ? " is-loading" : "")}
                onClick={testTg}
                disabled={testBusy}
              >
                Test
              </button>
            </div>
          </form>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Telegram Alerts
              <small>Send a message for every new complaint</small>
            </span>
            <button
              type="button"
              className={"adm-switch" + (tg.enabled ? " is-on" : "")}
              role="switch"
              aria-checked={tg.enabled}
              onClick={toggleTg}
            />
          </div>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Pending Messages
              <small>{queue ? queue + " message waiting" : "All messages sent"}</small>
            </span>
            <button
              type="button"
              className={"btn btn--ghost" + (testBusy ? " is-loading" : "")}
              style={{ margin: 0, padding: "9px 14px", fontSize: 13.5, flex: "0 0 auto" }}
              onClick={retryTg}
              disabled={testBusy}
            >
              Retry
            </button>
          </div>
        </section>

        {/* LIVE CHAT LINK */}
        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Live Chat Page</h2>
            <span style={{ color: liveSaved ? "#157a4d" : "#c2740a" }}>
              {liveSaved ? "CUSTOM LINK" : "BUILT-IN"}
            </span>
          </div>

          <div className="adm-hint">
            When a visitor taps <b>Online Chat</b> in the user panel, this page opens instead of
            the built-in chat. Leave it empty to keep the built-in chat page.
          </div>

          <form className="adm-form" onSubmit={saveLive}>
            <label htmlFor="liveChatUrl">Chat page link</label>
            <input
              id="liveChatUrl"
              type="url"
              inputMode="url"
              placeholder="https://t.me/yourchannel"
              value={live}
              onChange={(e) => setLive(e.target.value)}
            />
            <button className="btn btn--block" type="submit" disabled={liveBusy}>
              {liveBusy ? "Saving..." : "Save Link"}
            </button>
          </form>

          <div className="adm-form" style={{ display: "flex", flexDirection: "row", gap: 8, paddingTop: 0 }}>
            <button type="button" className="btn btn--ghost" style={{ flex: 1 }} onClick={testLive}>
              Open Link
            </button>
            <button type="button" className="btn btn--ghost" style={{ flex: 1 }} onClick={clearLive}>
              Clear
            </button>
          </div>

          <div className="adm-note">
            Current link: <b>{liveSaved || "(none - the built-in chat page opens)"}</b>
            <br />
            The user panel reads this from Firestore, so it works on every phone. Publish the
            latest <b>firestore.rules</b> once, otherwise only this browser keeps the link.
          </div>
        </section>

        {/* PREFERENCES */}
        {/* ---------------- Login History ---------------- */}
        <LoginHistory />

        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Panel Preferences</h2>
            <span>Working</span>
          </div>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Show Password in User Mailbox
              <small>When off, the password stays hidden</small>
            </span>
            <button
              type="button"
              className={"adm-switch" + (ui.showPassword ? " is-on" : "")}
              role="switch"
              aria-checked={ui.showPassword}
              onClick={togglePass}
            />
          </div>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Storage Used
              <small>Browser me saved data</small>
            </span>
            <span className="adm-set-val">{kb} KB</span>
          </div>

          <div className="adm-set-row">
            <span className="adm-row-k">
              Total Complaints
              <small>Panel me saved</small>
            </span>
            <span className="adm-set-val">{count}</span>
          </div>
        </section>

        {/* BACKUP */}
        <section className="adm-box" style={{ marginBottom: 14 }}>
          <div className="adm-box-head">
            <h2>Backup &amp; Restore</h2>
            <span>JSON</span>
          </div>

          <div className="adm-form">
            <div className="adm-btn-row">
              <button type="button" className="btn btn--block" onClick={exportBackup}>
                <span className="btn-text">Export Backup</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => fileRef.current && fileRef.current.click()}
              >
                Import
              </button>
            </div>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importBackup} />
            <p className="adm-note" style={{ border: "1px solid var(--line)", borderRadius: 8 }}>
              Export gives you all complaint data and images in a single file.
            </p>
          </div>
        </section>

        <section className="adm-box adm-danger">
          <div className="adm-box-head">
            <h2>Danger Zone</h2>
            <span>Careful</span>
          </div>
          <div className="adm-form">
            <button type="button" className="btn btn--block" onClick={wipe}>
              Delete All Complaints
            </button>
          </div>
        </section>
      </main>
    </Shell>
  );
}
