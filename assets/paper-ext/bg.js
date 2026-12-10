// Haint Blue look add-on, background part.
const PANEL = "http://127.0.0.1:@@PORT@@";
const HEADERS = { "X-Writerdeck": "1", "Content-Type": "application/json" };
const PAGES = ["https://docs.google.com/*", "https://word.cloud.microsoft/*", "https://*.officeapps.live.com/*",
               "https://onedrive.live.com/*", "https://*.sharepoint.com/*",
               // sign-in pages
               "https://login.live.com/*", "https://login.microsoftonline.com/*", "https://login.microsoft.com/*",
               "https://account.live.com/*", "https://accounts.google.com/*"];

// Tabs where the writer brought the toolbar back (the ghost button), until the page reloads.
const toolbarShown = new Set();

// The look and focus mode, from the Haint Blue panel service; and the ghost button's choice.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tab = sender.tab ? sender.tab.id : -1;
  if (msg && msg.q === "toolbar") {
    if (msg.show) toolbarShown.add(tab); else toolbarShown.delete(tab);
    reply({ ok: true });
    return false;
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
  fetch(PANEL + "/api/look", { headers: HEADERS, cache: "no-store" })
    .then((r) => r.json())
    .then((d) => { freshen(d && d.addon); prepaint(d); return d; })
    .then((d) => {
      if (msg === "paper?") return reply(d.look === "paper");   // a page still running 1.2's script
      reply({ look: d.look, focus: !!d.focus, toolbar: toolbarShown.has(tab), tour: d.tour, probe: !!d.probe });
    })
    // (No answer from the panel: no look, so the page keeps the one it has and asks again,
    // never a look of its own; look.js. Focus left off, as before.)
    .catch(() => reply(msg === "paper?" ? false : { look: null, focus: false, toolbar: false }));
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
        d = await r.json();
      } catch (e) { /* the panel restarting */ }
      if (!d) { await new Promise((ok) => setTimeout(ok, 2000)); continue; }
      prepaint(d);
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
const DOC_PAGES = ["https://docs.google.com/document/d/*", "https://docs.google.com/document/u/*/d/*"];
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
  preChain = preChain.then(() => preRegister(key)).catch(() => { preDone = null; });
}
async function preRegister(key) {
  try { await chrome.storage.local.set({ preLook: key }); } catch (e) { /* registered all the same */ }
  const want = preWanted(key);
  const have = await chrome.scripting.getRegisteredContentScripts({ ids: PRE_IDS });
  const ok = have.length === want.length && want.every((w) => {
    const h = have.find((x) => x.id === w.id);
    return h && same(h.css, w.css) && same(h.matches, w.matches) && same(h.excludeMatches, w.excludeMatches) && !!h.allFrames === w.allFrames;
  });
  if (ok) return;                                                    // (already so: after a restart)
  if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have.map((h) => h.id) });
  if (want.length) await chrome.scripting.registerContentScripts(want);
}
async function prepaintFromStore() {
  try {
    const { preLook } = await chrome.storage.local.get("preLook");
    if (typeof preLook === "string" && preDone === null) {
      const [look, focus] = preLook.split("/");
      prepaint({ look, focus: focus === "on" });
    }
  } catch (e) { /* the panel's first answer registers it */ }
}
prepaintFromStore();

chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId === 0) toolbarShown.delete(d.tabId);
});
chrome.tabs.onRemoved.addListener((tab) => toolbarShown.delete(tab));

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
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id }, injectImmediately: true, func: () => [performance.now(), window.__haintLook] });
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
function note(event, pages) {
  fetch(PANEL + "/api/addon-note", { method: "POST", headers: HEADERS,
    body: JSON.stringify({ event, version: RUNNING, pages: pages || [] }) }).catch(() => {});
}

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
  chrome.storage.session.set({ browserStart: Date.now() }).catch(() => {});
  freshenAtLaunch(8);
  setTimeout(startPages, START_CHECK_MS);
});

// Whether the app's pages run this add-on's script, 10 s after the browser starts: a journal
// line through the panel (QA, 1.81.20: CI's add-on update test has twice found the page a
// browser opened at its start running no add-on script; on a Mac that would be Docs without its
// look or focus mode until a reload). Sites only.
const START_CHECK_MS = 10000;
async function startPages() {
  try {
    const pages = await appPages();
    const without = pages.filter((p) => !p.look).map((p) => host(p.tab.url));
    fetch(PANEL + "/api/addon-note", { method: "POST", headers: HEADERS,
      body: JSON.stringify({ event: "start-pages", version: RUNNING, count: pages.length, pages: without }) }).catch(() => {});
  } catch (e) { /* no note */ }
}

// Blocked-sites log: tell the panel about every page or frame the Haint Blue lock refused,
// so a test session shows exactly which addresses an app still needs.
chrome.webNavigation.onErrorOccurred.addListener((d) => {
  if (!String(d.error).includes("BLOCKED_BY_ADMINISTRATOR")) return;
  fetch(PANEL + "/api/blocked", { method: "POST", headers: HEADERS,
                                  body: JSON.stringify({ url: d.url, frame: d.frameId !== 0 }) }).catch(() => {});
});
