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
  fetch(PANEL + "/api/look", { headers: HEADERS, cache: "no-store" })
    .then((r) => r.json())
    .then((d) => { freshen(d && d.addon); return d; })
    .then((d) => {
      if (msg === "paper?") return reply(d.look === "paper");   // a page still running 1.2's script
      reply({ look: d.look, focus: !!d.focus, toolbar: toolbarShown.has(tab), tour: d.tour });
    })
    .catch(() => reply(msg === "paper?" ? false : { look: "color", focus: false, toolbar: false }));
  return true; // reply comes later
});

chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId === 0) toolbarShown.delete(d.tabId);
});
chrome.tabs.onRemoved.addListener((tab) => toolbarShown.delete(tab));

// How long after a page opened a new add-on may still reload it: right after the browser
// starts, before the writer has settled in. Later, a new add-on waits for the next start.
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
// already open, without a reload. An update instead reloads the pages that only just opened
// and still run the old add-on's script: the new one can't take over a page the old one is
// in (1.75's first start ran 1.66's focus mode, which misplaced clicks).
chrome.runtime.onInstalled.addListener(async (details) => {
  const update = details && details.reason === "update";
  for (const { tab, age, look } of await appPages()) {
    if (!update) {
      chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["look.js"] }).catch(() => {});
    } else if (age < FRESH_PAGE_MS && look !== RUNNING) {
      chrome.tabs.reload(tab.id).catch(() => {});
    }
  }
});

// A newer add-on is downloaded. At a start (the pages only just opened), switch to it now.
// While the writer is at work, it waits: Chromium installs it at the next start, before the
// app's pages open, so the new look is there from the first moment.
chrome.runtime.onUpdateAvailable.addListener(async () => {
  const pages = await appPages();
  if (pages.every((p) => p.age < FRESH_PAGE_MS)) chrome.runtime.reload();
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
chrome.runtime.onStartup.addListener(() => freshenAtLaunch(8));

// Blocked-sites log: tell the panel about every page or frame the Haint Blue lock refused,
// so a test session shows exactly which addresses an app still needs.
chrome.webNavigation.onErrorOccurred.addListener((d) => {
  if (!String(d.error).includes("BLOCKED_BY_ADMINISTRATOR")) return;
  fetch(PANEL + "/api/blocked", { method: "POST", headers: HEADERS,
                                  body: JSON.stringify({ url: d.url, frame: d.frameId !== 0 }) }).catch(() => {});
});
