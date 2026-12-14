// Haint Blue look add-on, background part.
const PANEL = "http://127.0.0.1:@@PORT@@";
const HEADERS = { "X-Writerdeck": "1", "Content-Type": "application/json" };
const PAGES = ["https://docs.google.com/*", "https://word.cloud.microsoft/*", "https://*.officeapps.live.com/*",
               "https://onedrive.live.com/*", "https://*.sharepoint.com/*",
               // sign-in pages
               "https://login.live.com/*", "https://login.microsoftonline.com/*", "https://login.microsoft.com/*",
               "https://account.live.com/*", "https://accounts.google.com/*"];

// The panel's look and focus setting as this worker last heard it, the freshest answer winning
// (QA, AQ on 1.81.29: one focus mode everywhere, so a ghost writes the panel's setting, and an
// answer to an ask sent before that write mustn't undo it here: the rule or a page's hop). An ask
// that returns at once counts from when it was sent; a write's answer, and an ask the panel held
// until the setting changed, from when they came back (the state then).
let panelSeq = 0, nowSeq = -1, now = null;
function settled(d, seq) {
  if (!d || typeof d.look !== "string" || !("focus" in d)) return d;    // (no look known: as it is)
  if (seq > nowSeq) { now = d; nowSeq = seq; }
  return now;
}
const lookReply = (d) => ({ look: d.look, focus: !!d.focus, tour: d.tour, probe: !!d.probe, hover: d.hover || "a",
                            hoverSet: !!d.hoverSet });

// The look and focus mode, from the Haint Blue panel service; and the ghosts' focus switch.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tab = sender.tab ? sender.tab.id : -1;
  // A ghost's Focus mode switch (Docs' home page, a document, Word): the panel's one setting, for
  // every app (Austin, AQ). The redirect follows (docFocus) before the page hears back, so it never
  // hops on the old state; the other pages are told at once (and by the watch below).
  if (msg && msg.q === "focus" && typeof msg.on === "boolean") {
    fetch(PANEL + "/api/look", { method: "POST", headers: HEADERS, body: JSON.stringify({ focus: msg.on }) })
      .then((r) => r.json())
      .then((d0) => {
        const d = settled(d0, ++panelSeq);
        if (!d || d.ok === false || typeof d.look !== "string") throw new Error("not saved");
        prepaint(d);
        return docFocus(d).then(() => d);
      })
      .then((d) => {
        reply(Object.assign({ ok: true }, lookReply(d)));
        chrome.tabs.query({ url: PAGES }).then((tabs) => {
          for (const t of tabs) if (t.id !== tab) chrome.tabs.sendMessage(t.id, { q: "look-changed" }).catch(() => {});
        }).catch(() => {});
      })
      .catch(() => reply({ ok: false }));
    return true;
  }
  // The focus-mode tour was shown: the panel remembers it for every app.
  if (msg && msg.q === "tour-seen") {
    fetch(PANEL + "/api/tour", { method: "POST", headers: HEADERS, body: "{}" }).catch(() => {});
    reply({ ok: true });
    return false;
  }
  // Docs' layout as a page saw it (QA, 1.81.14): the panel keeps the last few for a report.
  if (msg && msg.q === "layout" && msg.snap && typeof msg.snap === "object") {
    fetch(PANEL + "/api/layout", { method: "POST", headers: HEADERS, body: JSON.stringify({ snap: msg.snap }) }).catch(() => {});
    reply({ ok: true });
    return false;
  }
  // Docs' home page's structure in "b" at three moments (QA on 1.81.33, A1): names and numbers
  // only (look.js); the panel keeps the newest of each for a report.
  if (msg && msg.q === "homesnap" && ["rest", "hover", "menu"].includes(msg.kind) && typeof msg.text === "string") {
    const text = msg.text.replace(/[^\x20-\x7e\n]/g, "?").slice(0, 40000);
    fetch(PANEL + "/api/home-snap", { method: "POST", headers: HEADERS, body: JSON.stringify({ kind: msg.kind, text }) }).catch(() => {});
    reply({ ok: true });
    return false;
  }
  // look.js's start-of-page probe on Docs' document pages (QA, AD on 1.81.26): kept only in the
  // window the navigation lines use (the first minutes of a browser session), one line a page.
  if (msg && msg.q === "probe-window") {
    sessionReady.then(() => reply({ on: probeWindow() }));
    return true;
  }
  if (msg && msg.q === "probe" && typeof msg.line === "string") {
    sessionReady.then(() => { if (probeWindow()) diag("probe tab " + tab + ": " + msg.line.replace(/[^\x20-\x7e]/g, "?")); });
    reply({ ok: true });
    return false;
  }
  // A new document's address swap (/create -> /d/ID/edit) and whether the page hopped to the
  // minimal editor or stayed (QA, AS on 1.81.30): numbers and words only, one line a document.
  if (msg && msg.q === "create" && typeof msg.line === "string") {
    diag("create tab " + tab + ": " + msg.line.replace(/[^\x20-\x7e]/g, "?").slice(0, 120));
    reply({ ok: true });
    return false;
  }
  // The hover-lag test's lines from Docs' and Word's home pages (QA, H; temporary): numbers only,
  // look.js's own cap per page; the panel keeps a cap per run of its own.
  if (msg && msg.q === "hover" && typeof msg.line === "string") {
    send({ event: "hover", version: RUNNING, line: msg.line.replace(/[^\x20-\x7e]/g, "?").slice(0, 264) });
    reply({ ok: true });
    return false;
  }
  // The ghost button's menu: the writing apps (to switch to another), and switching.
  if (msg && msg.q === "apps") {
    fetch(PANEL + "/api/apps", { headers: HEADERS, cache: "no-store" })
      .then((r) => r.json()).then((d) => reply({ apps: Array.isArray(d.apps) ? d.apps : [] }))
      .catch(() => reply({ apps: [] }));
    return true;
  }
  if (msg && msg.q === "switch" && typeof msg.app === "string") {
    fetch(PANEL + "/api/switch", { method: "POST", headers: HEADERS, body: JSON.stringify({ app: msg.app }) })
      .then((r) => r.json()).then((d) => reply(d)).catch(() => reply({ ok: false }));
    return true;
  }
  if (!(msg && msg.q === "look") && msg !== "paper?") return false;
  setTimeout(watchLook, 1000);
  const seq = ++panelSeq;
  fetch(PANEL + "/api/look", { headers: HEADERS, cache: "no-store" })
    .then((r) => r.json())
    .then((d0) => { const d = settled(d0, seq); freshen(d && d.addon); prepaint(d); return docFocus(d).then(() => d); })
    .then((d) => {
      if (msg === "paper?") return reply(d.look === "paper");   // a page still running 1.2's script
      reply(lookReply(d));
    })
    // (No answer from the panel: no look, so the page keeps the one it has and asks again,
    // never a look of its own; look.js. Focus left off, as before.)
    .catch(() => reply(msg === "paper?" ? false : { look: null, focus: false }));
  return true; // reply comes later
});

// The look as soon as it changes (Cmd+Option+E, the panel), not at each page's next two-second
// check (QA, 1.81.18): the panel holds an ask that names the look it last gave ("wait") until the
// look or focus setting changes (or 25 s), and every app page is told to ask again at once. One
// loop per browser, started by a page's ask (not as the background loads: the browser's start
// stays as it was; 1.81.19's first CI run, a used profile's page at times ran no add-on script),
// and restarted by them.
let watching = false;
async function watchLook() {
  if (watching) return;
  watching = true;
  let stamp = null;
  try {
    for (;;) {
      let d = null;
      try {
        const r = await fetch(PANEL + "/api/look" + (stamp ? "?wait=" + encodeURIComponent(stamp) : ""), { headers: HEADERS, cache: "no-store" });
        d = settled(await r.json(), ++panelSeq);          // (held until it changed: the state now)
      } catch (e) { /* the panel restarting */ }
      if (!d) { await new Promise((ok) => setTimeout(ok, 2000)); continue; }
      prepaint(d);
      await docFocus(d);                                // (in before the pages are told: docRule)
      if (typeof d.stamp !== "string") return;          // a panel from before 1.81.19: the checks do
      if (stamp !== null && d.stamp !== stamp) {
        const tabs = await chrome.tabs.query({ url: PAGES }).catch(() => []);
        for (const t of tabs) chrome.tabs.sendMessage(t.id, { q: "look-changed" }).catch(() => {});
      }
      stamp = d.stamp;
    }
  } finally { watching = false; }
}

// The look's colour from a page's first frame (QA, 1.81.20: opening a document from Docs' home
// page in Dark showed one frame of pure white, filmed on the 11"). look.js puts the look in
// once the panel answers, after the page may have drawn; and with focus mode on, Docs' /edit
// page hopped to the minimal editor without its look at all. Content-script CSS goes in before
// any of a page is built or shown (scripting.RegisteredContentScript.css), so the look in use
// gets a small file of its colours: the look's white, or the focus desk on Docs' document
// pages when focus mode is on (they open in Docs' minimal editor). look.js marks html as its
// own look goes in, and the file steps aside (pre/*.css). Only where look.js draws the look:
// the apps' top pages, and every frame of Word's editor host (it filters itself). Nothing in
// the manifest: a fixed colour would be wrong for the other look. Registered scripts last
// across browser restarts, not across an add-on update or reload: the last look is kept in
// local storage and registered again as soon as this add-on starts.
const PRE_IDS = ["pre-top", "pre-doc", "pre-frame"];
const WORD_FRAMES = ["https://*.officeapps.live.com/*"];
// (A new document opens at /create, the same editor, its address swapped by history: QA, AP.)
const DOC_PAGES = ["https://docs.google.com/document/d/*", "https://docs.google.com/document/u/*/d/*",
                   "https://docs.google.com/document/create*", "https://docs.google.com/document/u/*/create*"];
function preWanted(key) {
  const [look, focus] = String(key).split("/");
  if (look !== "paper" && look !== "dark") return [];
  const css = ["pre/" + look + ".css"], top = PAGES.filter((p) => !WORD_FRAMES.includes(p));
  const want = [{ id: "pre-top", matches: top, css, allFrames: false },
                { id: "pre-frame", matches: WORD_FRAMES, css, allFrames: true }];
  if (focus === "on") {
    want[0].excludeMatches = DOC_PAGES;
    want.push({ id: "pre-doc", matches: DOC_PAGES, css: ["pre/" + look + "-desk.css"], allFrames: false });
  }
  return want.map((s) => Object.assign({ runAt: "document_start", persistAcrossSessions: true }, s));
}
const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
let preDone = null, preChain = Promise.resolve();
function prepaint(d) {
  if (!d || typeof d.look !== "string") return;                      // no look known: keep what's there
  const key = d.look + "/" + (d.focus ? "on" : "off");
  if (key === preDone) return;
  preDone = key;
  preChain = preChain.then(() => preRegister(key))
    // (Nothing new to say later in a session, as the worker comes and goes.)
    .then((r) => { if (!r.startsWith("already") || sessionT0 === null || Date.now() - sessionT0 < NAV_MS) diag("pre-paint " + key + ": " + r, true); })
    .catch((e) => { preDone = null; diag("pre-paint " + key + ": failed: " + errText(e), true); });
}
// Returns what happened, for the journal (QA, AD on 1.81.24: no way to tell from the Mac whether
// registering ever worked; this chain used to swallow its errors and retry silently).
async function preRegister(key) {
  let stored = "";
  try { await chrome.storage.local.set({ preLook: key }); } catch (e) { stored = " (not stored: " + errText(e) + ")"; }
  const want = preWanted(key);
  const have = await chrome.scripting.getRegisteredContentScripts({ ids: PRE_IDS });
  const ok = have.length === want.length && want.every((w) => {
    const h = have.find((x) => x.id === w.id);
    return h && same(h.css, w.css) && same(h.matches, w.matches) && same(h.excludeMatches, w.excludeMatches) && !!h.allFrames === w.allFrames;
  });
  if (ok) { preHave = have.map((h) => h.id); return "already registered: " + idList(preHave) + stored; }   // (after a restart)
  if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have.map((h) => h.id) });
  if (want.length) await chrome.scripting.registerContentScripts(want);
  preHave = (await chrome.scripting.getRegisteredContentScripts({ ids: PRE_IDS })).map((h) => h.id);
  return "registered: " + idList(preHave) + stored;
}
const idList = (ids) => (ids.length ? ids.slice().sort().join(", ") : "none");
let preHave = null;                                                  // ids Chrome last said it has
async function prepaintFromStore() {
  try {
    const { preLook } = await chrome.storage.local.get("preLook");
    if (typeof preLook === "string" && preDone === null) {
      const [look, focus] = preLook.split("/");
      prepaint({ look, focus: focus === "on" });
      if (docWant === null) docFocus({ focus: focus === "on" });
    }
  } catch (e) { /* the panel's first answer registers it */ }
}

// Docs documents open straight in Docs' minimal editor while focus mode is on (QA, AD on 1.81.28).
// The 11"'s white, opening a document from Docs' home page in Dark: /edit committed, never drew a
// frame, and focus mode's hop replaced it. Chromium (156, RenderDocument for every frame) gives each
// committed page a new view that shows the page before it until its own first frame (paint holding:
// RenderFrameHostManager::CommitPending -> TakeFallbackContentFrom). A page replaced before its first
// frame hands on only its own empty frame sink, so the minimal editor's view showed nothing but the
// background colour carried over from Docs' home page: its root background as Blink reports it,
// before any CSS filter (white, which Dark's one filter on html shows dark). One navigation keeps the
// home page on screen until the minimal editor draws. A session rule redirects the /edit request
// itself (an internal 307 at onBeforeRequest: /edit never commits) to the same /view?…&rm=minimal
// address docsGo hops to; docsGo stays for anything the rule misses (the rule not in yet).
// One owner for which address a document opens at: this rule before commit, docsGo after, both by
// the panel's one focus setting (no tab or app of its own since AQ). The rule changes before bg.js
// answers a look ask, a ghost's switch, or tells pages the look changed (docFocus), so no page hops
// on a focus state the rule hasn't caught up with. Session rules: Chrome clears them at a browser
// restart and an add-on update; this worker adds them again from preLook as it starts. Any failure
// takes the rule out (docsGo alone, as before).
const DOC_RULES = [1001, 1002, 1003];
const DOC_RE = "^https://docs\\.google\\.com/document/((?:u/[0-9]+/)?d/[^/?#]+)/edit";
function docRules() {
  const cond = (re) => ({ regexFilter: re, isUrlFilterCaseSensitive: true, resourceTypes: ["main_frame"] });
  return [
    // A link that already names a mode (rm=) is left as it is.
    { id: 1001, priority: 2, action: { type: "allow" }, condition: cond(DOC_RE + "\\?(?:[^#]*&)?rm=") },
    { id: 1002, priority: 1, action: { type: "redirect", redirect: { regexSubstitution: "https://docs.google.com/document/\\1/view?rm=minimal\\2" } },
      condition: cond(DOC_RE + "(#.*)?$") },
    { id: 1003, priority: 1, action: { type: "redirect", redirect: { regexSubstitution: "https://docs.google.com/document/\\1/view?\\2&rm=minimal\\3" } },
      condition: cond(DOC_RE + "\\?([^#]*)(#.*)?$") },
  ];
}
let docWant = null, docDone = null;                // focus as last known; the rules last put in
let docChain = Promise.resolve();
function docFocus(d) {
  if (!d || typeof d !== "object" || !("focus" in d)) return docChain;
  docWant = !!d.focus;
  return docRule();
}
// Puts the rules in line with focus; resolves once Chrome has them.
function docRule() {
  docChain = docChain.then(async () => {
    if (docWant === null) return;
    const add = docWant ? docRules() : [];
    const key = JSON.stringify(add);
    if (key === docDone) return;
    try {
      await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: DOC_RULES, addRules: add });
      docDone = key;
      diag("docs redirect: " + (add.length ? "on" : "off"));
    } catch (e) {
      docDone = null;
      try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: DOC_RULES }); } catch (e2) { /* */ }
      diag("docs redirect: failed, left out: " + errText(e), true);
    }
  });
  return docChain;
}
prepaintFromStore();

chrome.tabs.onRemoved.addListener((tab) => { navs.delete(tab); });

// This add-on's first start in a browser session (session storage is new at a browser's start,
// and after an add-on update or reload). Not onStartup's word alone: QA, AD.
let sessionT0 = null;
const sessionReady = (async () => {
  try {
    const { sessionT0: t } = await chrome.storage.session.get("sessionT0");
    if (typeof t === "number") { sessionT0 = t; return; }
    sessionT0 = Date.now();
    await chrome.storage.session.set({ sessionT0 });
    diag("worker: first start in this browser session (a browser start, or the add-on updated)");
    setTimeout(startPages, START_CHECK_MS);
  } catch (e) { sessionT0 = Date.now(); }
})();

// For a few minutes after that: each main-frame navigation's chain as a journal line (QA, AD:
// does Docs' home page -> a document pass through a page the pre-paint files don't cover?). Sites
// and path shapes only (ids, titles and query values left out), the transition, which pre-paint
// file matches the page it commits to, and the time between the browser's steps.
const NAV_MS = 180000;
const navs = new Map();                                              // tab -> the navigation under way
// Path detail only on Google's own pages, whose path parts are app names: elsewhere a letters-only
// part can be a name (QA, AE: …sharepoint.com/personal/jo_smith_outlook_com/…), and these lines go
// into reports. Other hosts: the host and "/...".
const SHAPE_HOSTS = ["docs.google.com", "accounts.google.com", "www.google.com"];
function shape(url) {
  try {
    const u = new URL(url);
    if (!SHAPE_HOSTS.includes(u.hostname)) return (u.protocol === "https:" ? "" : u.protocol) + u.hostname + "/...";   // (ASCII: the panel turns anything else into ?)
    const path = u.pathname.split("/").map((p) => (!p || (/^[A-Za-z][A-Za-z_.-]{0,23}$/.test(p)) ? p : "*")).join("/");
    const keys = [...new Set(u.searchParams.keys())].filter((k) => /^[A-Za-z_]{1,20}$/.test(k)).slice(0, 6)
      .map((k) => (k === "rm" && /^[a-z]{1,12}$/.test(u.searchParams.get(k)) ? "rm=" + u.searchParams.get(k) : k));
    return (u.protocol === "https:" ? "" : u.protocol) + u.hostname + path + (keys.length ? "?" + keys.join("&") : "");
  } catch (e) { return "?"; }
}
// Chrome's match patterns (scheme://host/path; the path matches path and query together).
function patternMatches(pattern, url) {
  const m = /^(\*|https?):\/\/([^/]+)(\/.*)$/.exec(pattern);
  let u;
  try { u = new URL(url); } catch (e) { return false; }
  if (!m || (m[1] === "*" ? !/^https?:$/.test(u.protocol) : u.protocol !== m[1] + ":")) return false;
  const h = m[2];
  if (h.startsWith("*.") ? !(u.hostname === h.slice(2) || u.hostname.endsWith(h.slice(1))) : (h !== "*" && u.hostname !== h)) return false;
  const re = new RegExp("^" + m[3].split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
  return re.test(u.pathname + u.search);
}
// The pre-paint files a top page at this address gets (registered ones only, as Chrome last said).
function preFor(url) {
  if (!preDone) return "no look yet";
  const ids = preWanted(preDone).filter((s) => s.matches.some((p) => patternMatches(p, url))
    && !(s.excludeMatches || []).some((p) => patternMatches(p, url))).map((s) => s.id);
  if (!ids.length) return "none";
  const missing = preHave ? ids.filter((id) => !preHave.includes(id)) : [];
  return ids.join(",") + (missing.length ? " (not registered: " + missing.join(",") + ")" : "");
}
const probeWindow = () => sessionT0 !== null && Date.now() - sessionT0 < NAV_MS;
async function navOn(d) {
  if (d.frameId !== 0) return false;
  await sessionReady;
  return sessionT0 !== null && d.timeStamp - sessionT0 < NAV_MS;
}
const ms = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.round(b - a) + " ms" : "?");
function navLine(tab, n, end) {
  const from = n.from && n.from !== n.to ? n.from + " -> " : "";
  return "nav tab " + tab + ": " + from + (n.to || "?") + " (" + (n.type || "?") + (n.quals && n.quals.length ? "; " + n.quals.join(",") : "")
    + ") pre: " + (n.pre || "?") + "; start->commit " + ms(n.t0, n.commit) + ", commit->" + end;
}
// A navigation that starts before the last one completed (focus mode's hop from /edit, as the
// /edit page is still loading) ends the last one's line there, not silently (1.81.25's VM).
chrome.webNavigation.onBeforeNavigate.addListener(async (d) => {
  if (!(await navOn(d))) return;
  const n = navs.get(d.tabId);
  if (n) diag(navLine(d.tabId, n, "next navigation " + ms(n.commit !== undefined ? n.commit : n.t0, d.timeStamp)));
  navs.set(d.tabId, { from: shape(d.url), t0: d.timeStamp });
});
chrome.webNavigation.onCommitted.addListener(async (d) => {
  if (!(await navOn(d))) return;
  const n = navs.get(d.tabId) || {};
  Object.assign(n, { to: shape(d.url), commit: d.timeStamp, type: d.transitionType, quals: d.transitionQualifiers, pre: preFor(d.url) });
  navs.set(d.tabId, n);
});
chrome.webNavigation.onCompleted.addListener(async (d) => {
  if (!(await navOn(d))) return;
  const n = navs.get(d.tabId);
  if (!n) return;
  navs.delete(d.tabId);
  diag(navLine(d.tabId, n, "complete " + ms(n.commit, d.timeStamp)));
});
// An error ends the line of the navigation it belongs to (same address), else its own line.
chrome.webNavigation.onErrorOccurred.addListener(async (d) => {
  if (!(await navOn(d))) return;
  const n = navs.get(d.tabId), at = shape(d.url), err = String(d.error).slice(0, 60);
  if (n && (n.from === at || n.to === at)) {
    navs.delete(d.tabId);
    diag(navLine(d.tabId, n, "error " + err));
  } else diag("nav tab " + d.tabId + ": " + at + " error " + err);
});
chrome.webNavigation.onHistoryStateUpdated.addListener(async (d) => {
  if (await navOn(d)) diag("nav tab " + d.tabId + ": same page, history -> " + shape(d.url));
});
// Docs changed a page's address without a new page (a new document: /create, then /d/ID/edit by
// history; QA, AP on 1.81.29): the page is told, and look.js (docsGo, the one owner of where a
// document opens after commit) goes to the minimal editor if focus mode is on. look.js's own
// two-second check finds it too, if this note is lost.
chrome.webNavigation.onHistoryStateUpdated.addListener((d) => {
  if (d.frameId === 0 && /^https:\/\/docs\.google\.com\/document\//.test(d.url))
    chrome.tabs.sendMessage(d.tabId, { q: "address" }, { frameId: 0 }).catch(() => {});
}, { url: [{ hostEquals: "docs.google.com", pathPrefix: "/document/" }] });
chrome.webNavigation.onCreatedNavigationTarget.addListener(async (d) => {
  if (await navOn({ frameId: 0, timeStamp: d.timeStamp })) diag("nav tab " + d.sourceTabId + ": opens tab " + d.tabId + " at " + shape(d.url));
});

// How long after the browser starts a new add-on may still switch in and reload the app's
// pages that run the old one: before the writer has settled in. Later (even for a document
// opened a moment ago), a new add-on waits for the next start.
const FRESH_PAGE_MS = 60000;
const RUNNING = chrome.runtime.getManifest().version;     // this add-on's version

// The app's open pages: how long ago each one opened, and which add-on's script runs in it.
// A page still loading is asked again (up to 5 s) until its script has started, so a page that
// already runs this add-on isn't reloaded for nothing.
async function pageState(tab) {
  for (let i = 0; i < 20; i++) {
    let age, look;
    try {
      // Bounded: a page that never answers (QA, AD) mustn't hold the start note forever.
      const [r] = await Promise.race([chrome.scripting.executeScript({
        target: { tabId: tab.id }, injectImmediately: true, func: () => [performance.now(), window.__haintLook] }),
        new Promise((no, nay) => setTimeout(() => nay(new Error("no answer")), 1500))]);
      [age, look] = (r && r.result) || [];
    } catch (e) { /* not ready yet, or not a page we can reach */ }
    const now = await chrome.tabs.get(tab.id).catch(() => null);
    if (!now) return { tab, age: Infinity };
    if (look || now.status !== "loading") return { tab, age: typeof age === "number" ? age : (now.status === "loading" ? 0 : Infinity), look };
    await new Promise((done) => setTimeout(done, 250));
  }
  return { tab, age: 0 };
}
async function appPages() {
  const tabs = await chrome.tabs.query({ url: PAGES });
  return Promise.all(tabs.map(pageState));
}

// First install while the app is already open: attach the look to every page and frame
// already open, without a reload. An update this add-on switched in at a start (below) reloads
// the pages that only just opened and still run the old add-on's script: the new one can't take
// over a page the old one is in (1.75's first start ran 1.66's focus mode, which misplaced
// clicks). An update Chromium installs on its own (at launch, before any page; or when the
// add-on is idle) leaves no mark, and reloads nothing under the writer.
chrome.runtime.onInstalled.addListener(async (details) => {
  const update = details && details.reason === "update";
  let switched = false;
  if (update) {
    try {
      const { switchedAtStart } = await chrome.storage.local.get("switchedAtStart");
      const dt = Date.now() - switchedAtStart;
      switched = typeof switchedAtStart === "number" && dt >= 0 && dt < 30000;
      await chrome.storage.local.remove("switchedAtStart");
    } catch (e) { /* no mark: not switched at a start */ }
  }
  const reloaded = [];
  for (const { tab, age, look } of await appPages()) {
    if (!update) {
      chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["look.js"] }).catch(() => {});
    } else if (switched && age < FRESH_PAGE_MS && look !== RUNNING) {
      chrome.tabs.reload(tab.id).catch(() => {});
      reloaded.push(host(tab.url));
    }
  }
  if (switched) note("switched", reloaded);
});

// A line in Haint Blue's journal (through the panel) when the add-on switches at a start, and
// which pages it reloads: sites only, never a document's address (QA, 1.81.18: the toolbar that
// took no clicks once after an update, 1.81.14).
function host(url) { try { return new URL(url).hostname; } catch (e) { return "?"; } }
function note(event, pages) { send({ event, version: RUNNING, pages: pages || [] }); }

// Notes to the panel, in order, each tried for about 30 s: at a power-on the browser can be up
// before the panel answers, and a note sent once into nothing was lost (QA, AD).
const outbox = [];
let sending = false;
function send(body) { if (outbox.length < 200) outbox.push(body); flush(); }
async function flush() {
  if (sending) return;
  sending = true;
  try {
    while (outbox.length) {
      for (let i = 0; i < 15; i++) {
        try {
          const r = await fetch(PANEL + "/api/addon-note", { method: "POST", headers: HEADERS, body: JSON.stringify(outbox[0]) });
          if (!r || r.ok !== false) break;
        } catch (e) { /* the panel not up yet */ }
        await new Promise((ok) => setTimeout(ok, 2000));
      }
      outbox.shift();
    }
  } finally { sending = false; }
}

// The worker's own state as journal lines (QA, AD on 1.81.24). `once`: a line said once per
// worker (a failing registration retries at every look answer).
const said = new Set();
function diag(line, once) {
  if (once) { if (said.has(line)) return; said.add(line); }
  send({ event: "worker", version: RUNNING, line: String(line).slice(0, 280) });
}
function errText(e) { return String((e && e.message) || e || "?").replace(/\s+/g, " ").slice(0, 160); }

// Whether the browser started under a minute ago. The time is kept in session storage, which
// the browser clears when it restarts and when the add-on is reloaded or updated: only an
// add-on that started with the browser has it. (A clock that stepped back: not a start.)
async function atStart() {
  try {
    const { browserStart } = await chrome.storage.session.get("browserStart");
    const dt = Date.now() - browserStart;
    return typeof browserStart === "number" && dt >= 0 && dt < FRESH_PAGE_MS;
  } catch (e) {
    return false;
  }
}

// A newer add-on is downloaded. At a start, switch to it now (marked, so the new one reloads
// the pages that just opened). While the writer is at work, it waits: Chromium installs it at
// the next start, before the app's pages open, so the new look is there from the first moment.
chrome.runtime.onUpdateAvailable.addListener(async () => {
  if (!(await atStart())) return;
  try { await chrome.storage.local.set({ switchedAtStart: Date.now() }); } catch (e) { /* reloads nothing */ }
  note("switching");
  chrome.runtime.reload();
});

// Fetch a newer add-on as soon as Haint Blue ships one: the panel says which add-on it ships.
// After an update installed while the writer works, it's downloaded then and waits for the
// restart; at a start, it's switched to within seconds, even if the panel answers late (the
// browser's own check at launch then fails, and it waits hours to try again).
let askedForUpdate = false;
function newer(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
function freshen(shipped) {
  if (askedForUpdate || !shipped || !newer(shipped, RUNNING)) return;
  askedForUpdate = true;
  try { chrome.runtime.requestUpdateCheck(() => void chrome.runtime.lastError); } catch (e) { askedForUpdate = false; }
}
function freshenAtLaunch(tries) {
  fetch(PANEL + "/api/look", { headers: HEADERS, cache: "no-store" })
    .then((r) => r.json()).then((d) => freshen(d && d.addon))
    .catch(() => { if (tries > 0) setTimeout(() => freshenAtLaunch(tries - 1), 3000); });
}
chrome.runtime.onStartup.addListener(() => {
  startupFired = true;
  chrome.storage.session.set({ browserStart: Date.now() }).catch(() => {});
  diag("browser start: onStartup fired");
  freshenAtLaunch(8);
  setTimeout(startPages, START_CHECK_MS);
});

// Whether the app's pages run this add-on's script, 10 s after the browser starts: a journal
// line through the panel (QA, 1.81.20: CI's add-on update test has twice found the page a
// browser opened at its start running no add-on script; on a Mac that would be Docs without its
// look or focus mode until a reload). Sites only.
// Run from onStartup, and from this add-on's first start in a browser session in case
// onStartup never comes (QA, AD: on the 11" no start-pages line in any boot): once a session.
const START_CHECK_MS = 10000;
let startupFired = false, startNoted = false;
async function startPages() {
  if (startNoted) return;
  startNoted = true;
  try {
    const { startNoted: done } = await chrome.storage.session.get("startNoted");
    if (done) return;
    await chrome.storage.session.set({ startNoted: Date.now() });
  } catch (e) { /* noted all the same */ }
  try {
    const pages = await appPages();
    const without = pages.filter((p) => !p.look).map((p) => host(p.tab.url));
    send({ event: "start-pages", version: RUNNING, count: pages.length, pages: without });
    if (!startupFired) diag("browser start: no onStartup within " + START_CHECK_MS / 1000 + " s of this session's first start");
  } catch (e) { diag("start-pages: failed: " + errText(e)); }
}

// Blocked-sites log: tell the panel about every page or frame the Haint Blue lock refused,
// so a test session shows exactly which addresses an app still needs.
chrome.webNavigation.onErrorOccurred.addListener((d) => {
  if (!String(d.error).includes("BLOCKED_BY_ADMINISTRATOR")) return;
  fetch(PANEL + "/api/blocked", { method: "POST", headers: HEADERS,
                                  body: JSON.stringify({ url: d.url, frame: d.frameId !== 0 }) }).catch(() => {});
});
