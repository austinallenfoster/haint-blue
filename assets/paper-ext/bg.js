// Haint Blue look add-on, background part.
importScripts("signin-hop.js");   // signinHop(): is a refused page a school's or company's sign-in?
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
    .then((d) => {
      if (msg === "paper?") return reply(d.look === "paper");   // a page still running 1.2's script
      reply({ look: d.look, focus: !!d.focus, toolbar: toolbarShown.has(tab) });
    })
    .catch(() => reply(msg === "paper?" ? false : { look: "color", focus: false, toolbar: false }));
  return true; // reply comes later
});

// Each tab's page (its address), for the sign-in check below: where a refused page came from.
// Kept in the session's storage, so it outlives the background part's naps.
chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId !== 0) return;
  toolbarShown.delete(d.tabId);
  if (/^https?:/.test(d.url)) chrome.storage.session.set({ ["page" + d.tabId]: d.url }).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tab) => {
  toolbarShown.delete(tab);
  chrome.storage.session.remove("page" + tab).catch(() => {});
});

// First install (or an update) happens while the app is already open: attach the look to
// every page and frame already open, without a reload.
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: PAGES });
  for (const tab of tabs) {
    chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["look.js"] }).catch(() => {});
  }
});

// Blocked-sites log: tell the panel about every page or frame the Haint Blue lock refused,
// so a test session shows exactly which addresses an app still needs.
chrome.webNavigation.onErrorOccurred.addListener((d) => {
  if (!String(d.error).includes("BLOCKED_BY_ADMINISTRATOR")) return;
  if (d.frameId !== 0 && d.url.includes("haintProbe=")) return;   // signin.js asking if the lock has a change yet
  fetch(PANEL + "/api/blocked", { method: "POST", headers: HEADERS,
                                  body: JSON.stringify({ url: d.url, frame: d.frameId !== 0 }) }).catch(() => {});
  if (d.frameId === 0) signinRefused(d.tabId, d.url);
});

// A school's or company's own sign-in page, refused: instead of the browser's "This page is
// blocked", a page that names the site and lets the keyholder allow it (signin.html).
async function signinRefused(tabId, url) {
  const key = "page" + tabId;
  const from = (await chrome.storage.session.get(key).catch(() => ({})))[key] || "";
  const st = await fetch(PANEL + "/api/signin", { headers: HEADERS, cache: "no-store" })
    .then((r) => r.json()).catch(() => ({}));
  const site = signinHop(url, from, st.sites);
  if (!site) return;
  const page = chrome.runtime.getURL("signin.html") + "?" + new URLSearchParams({ site, to: url, from });
  chrome.tabs.update(tabId, { url: page }).catch(() => {});
}
