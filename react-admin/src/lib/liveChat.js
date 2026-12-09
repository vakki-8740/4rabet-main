import { getDb, setLastError } from "./fb.js";

/* one Firestore document holds the link the user panel sends visitors to */
export const DOC_PATH = "settings/livechat";
export const LOCAL_KEY = "4rbet_live_chat";

/* the admin's own browser caches it too, so the user panel on the same
   device picks the new link up immediately */
export function cacheLiveChat(url) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ url: String(url || ""), at: new Date().toISOString() }));
  } catch (e) {
    /* storage full - the cloud value still works */
  }
}

export function cachedLiveChat() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return "";
    const data = JSON.parse(raw);
    return typeof data === "string" ? data : String((data && data.url) || "");
  } catch (e) {
    return "";
  }
}

export function getLiveChat() {
  const D = getDb();
  if (!D) return Promise.resolve({ ok: false, url: cachedLiveChat(), offline: true });

  return D.doc(DOC_PATH)
    .get()
    .then((snap) => {
      const data = (snap.exists && snap.data()) || {};
      const url = String(data.url || "");
      cacheLiveChat(url);
      return { ok: true, url, updatedAt: data.updatedAt || "" };
    })
    .catch((err) => {
      setLastError(err);
      return { ok: false, url: cachedLiveChat(), offline: true, error: err.message };
    });
}

export function saveLiveChat(url) {
  const D = getDb();
  const value = String(url || "").trim();

  if (!D) return Promise.resolve({ ok: false, offline: true });

  if (value && !/^https?:\/\//i.test(value) && !/^tg:\/\//i.test(value)) {
    return Promise.resolve({ ok: false, error: "The link must start with https://" });
  }

  const at = new Date().toISOString();

  return D.doc(DOC_PATH)
    .set({ url: value, updatedAt: at }, { merge: true })
    .then(() => {
      cacheLiveChat(value);
      return { ok: true, url: value, updatedAt: at };
    })
    .catch((err) => {
      setLastError(err);
      return { ok: false, error: err.message };
    });
}
