#!/usr/bin/env node
// The look add-on's background part (bg.js), loaded for real with a stand-in browser API and
// panel: what it hands the page. look-test.sh fakes these replies, which is how 2.3 dropped
// the panel's `tour` (the tour never showed) past every offline test.
//   node tests/addon-bg-test.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "assets/paper-ext/bg.js"), "utf8").replace(/@@PORT@@/g, "8099")
  .replace("const START_CHECK_MS = 10000;", "const START_CHECK_MS = 50;");
const look = fs.readFileSync(path.join(ROOT, "assets/paper-ext/look.js"), "utf8");

let fail = 0;
const check = (ok, what) => { console.log((ok ? "ok    " : "FAIL  ") + what); if (!ok) fail = 1; };

// The panel's answers, and what the add-on asked of it.
const PANEL = {
  "/api/look": { look: "paper", focus: true, looks: ["paper", "color"], addon: "9.9", tour: "new", probe: true, stamp: "paper/on" },
  "/api/apps": { apps: [{ id: "docs" }, { id: "writer", local: true }] },
  "/api/switch": { ok: true },
  "/api/tour": { ok: true },
};
const asked = [];
// An ask that names the look the panel last gave (?wait=) is held until the look changes.
let waiting = [];
function changeLook(look) {
  PANEL["/api/look"] = { ...PANEL["/api/look"], look, stamp: look + "/on" };
  const w = waiting; waiting = []; for (const f of w) f();
}
const bodies = [], allBodies = [];      // what the add-on posted, read
function fetch(url, opts = {}) {
  const u = new URL(url), p = u.pathname;
  asked.push([opts.method || "GET", p + u.search]);
  if (opts.body) try { bodies.push(JSON.parse(opts.body)); allBodies.push(JSON.parse(opts.body)); } catch (e) { /* */ }
  const answer = () => ({ json: () => Promise.resolve(PANEL[p] || {}) });
  if (p === "/api/look" && u.searchParams.get("wait") === PANEL[p].stamp) return new Promise((ok) => waiting.push(() => ok(answer())));
  return Promise.resolve(answer());
}
const told = [];

// A stand-in browser API: every event takes listeners; the calls bg.js makes are recorded.
const listeners = {};
const event = (name) => ({ addListener: (f) => { (listeners[name] = listeners[name] || []).push(f); } });
const store = () => { const d = {}; return {
  get: async (k) => (typeof k === "string" ? { [k]: d[k] } : { ...d }),
  set: async (o) => { Object.assign(d, o); }, remove: async (k) => { delete d[k]; } }; };
const chrome = {
  runtime: {
    getManifest: () => ({ version: "2.5" }), lastError: undefined, reload: () => {}, requestUpdateCheck: () => {},
    onMessage: event("onMessage"), onInstalled: event("onInstalled"), onStartup: event("onStartup"),
    onUpdateAvailable: event("onUpdateAvailable"),
  },
  tabs: { query: async () => [{ id: 7 }, { id: 8 }], get: async () => null, reload: async () => {}, onRemoved: event("tabs.onRemoved"),
          sendMessage: async (id, m) => { told.push([id, m && m.q]); } },
  scripting: { executeScript: async () => [], ...registry() },
  webNavigation: Object.fromEntries(["onBeforeNavigate", "onCommitted", "onCompleted", "onErrorOccurred", "onHistoryStateUpdated",
                                     "onCreatedNavigationTarget"].map((n) => [n, event(n)])),
  storage: { session: store(), local: store() },
};
// Registered content scripts as Chrome keeps them: ids must be new to register and known to
// unregister, and every file must exist in the add-on (Chrome refuses the call otherwise).
function registry() {
  const reg = new Map();
  const files = (s) => (s.css || []).concat(s.js || []).every((f) => fs.existsSync(path.join(ROOT, "assets/paper-ext", f)));
  return {
    reg,
    getRegisteredContentScripts: async (f) => [...reg.values()].filter((s) => !f || !f.ids || f.ids.includes(s.id)).map((s) => JSON.parse(JSON.stringify(s))),
    registerContentScripts: async (list) => {
      for (const s of list) if (reg.has(s.id) || !files(s)) throw new Error("can't register " + s.id);
      for (const s of list) reg.set(s.id, JSON.parse(JSON.stringify(s)));
    },
    unregisterContentScripts: async (f) => {
      for (const id of f.ids) if (!reg.has(id)) throw new Error("not registered: " + id);
      for (const id of f.ids) reg.delete(id);
    },
  };
}
// (This worker starts after its session's first start: the start note comes from onStartup below.)
chrome.storage.session.set({ sessionT0: Date.now() });
vm.runInNewContext(src, { chrome, fetch, console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
const lines = () => allBodies.filter((b) => b.event === "worker").map((b) => b.line);
const registered = () => Object.fromEntries([...chrome.scripting.reg.values()].map((s) => [s.id, s]));

function ask(msg) {
  return new Promise((resolve) => {
    let answered = false;
    for (const f of listeners.onMessage || []) {
      const r = f(msg, { tab: { id: 7 } }, (v) => { answered = true; resolve(v); });
      if (r !== true && !answered) continue;
    }
    setTimeout(() => resolve(undefined), 1000);
  });
}

(async () => {
  const reply = await ask({ q: "look" });
  check(reply && reply.look === "paper" && reply.focus === true && reply.toolbar === false,
    `the look reply: look, focus and toolbar (${JSON.stringify(reply)})`);
  check(reply && reply.tour === "new", "the look reply carries the panel's tour state (2.3 dropped it)");
  check(reply && reply.probe === true, "the look reply carries the keyholder's probe setting");
  // Every field look.js reads off the panel's settings (`last.<field>`) is in the reply.
  const read = [...new Set([...look.matchAll(/\blast\.(\w+)/g)].map((m) => m[1]))];
  const missing = read.filter((f) => !(reply && f in reply));
  check(missing.length === 0, `every field look.js reads is in the reply: ${read.join(", ")}` + (missing.length ? ` (missing: ${missing})` : ""));
  check((await ask("paper?")) === true, "a page still running 1.2's script gets its yes/no");
  const apps = await ask({ q: "apps" });
  check(apps && Array.isArray(apps.apps) && apps.apps.length === 2, "the apps reply lists the panel's apps");
  const sw = await ask({ q: "switch", app: "writer" });
  check(sw && sw.ok === true && asked.some(([m, p]) => m === "POST" && p === "/api/switch"), "switching asks the panel");
  await ask({ q: "tour-seen" });
  check(asked.some(([m, p]) => m === "POST" && p === "/api/tour"), "the tour seen: the panel is told");
  await ask({ q: "layout", snap: { at: 3, covered: false } });
  check(asked.some(([m, p]) => m === "POST" && p === "/api/layout"), "a page's layout snapshot goes to the panel");
  // A look change reaches the open pages at once, not at their next two-second check (QA, 1.81.18).
  // (The background starts waiting a second after a page's first ask.)
  await new Promise((ok) => setTimeout(ok, 1300));
  check(asked.some(([, p]) => p === "/api/look?wait=paper%2Fon"), "the background waits on the panel for a look change");
  check(told.length === 0, "and tells the pages nothing while the look stays");
  changeLook("dark");
  await new Promise((ok) => setTimeout(ok, 100));
  check(told.filter(([, q]) => q === "look-changed").map(([id]) => id).join() === "7,8", `a look change: every app page told at once (${JSON.stringify(told)})`);
  check(asked.some(([, p]) => p === "/api/look?wait=dark%2Fon"), "and it waits again for the next one");

  // The look's colour from a page's first frame (QA, 1.81.20): a pre-paint file for the look in
  // use, registered as the look changes; the focus desk on Docs' document pages in focus mode.
  await new Promise((ok) => setTimeout(ok, 100));
  let r = registered();
  check(r["pre-top"] && r["pre-top"].css.join() === "pre/dark.css" && r["pre-doc"] && r["pre-doc"].css.join() === "pre/dark-desk.css"
        && r["pre-frame"] && r["pre-frame"].css.join() === "pre/dark.css",
        `Dark, focus on: the look's white, the desk on documents (${Object.values(r).map((s) => s.id + "=" + s.css).join(" ")})`);
  check(r["pre-top"] && !r["pre-top"].allFrames && r["pre-top"].matches.includes("https://docs.google.com/*")
        && r["pre-top"].excludeMatches.includes("https://docs.google.com/document/d/*") && !r["pre-top"].matches.some((m) => m.includes("officeapps"))
        && r["pre-frame"].allFrames && r["pre-frame"].matches.join() === "https://*.officeapps.live.com/*" && r["pre-doc"].persistAcrossSessions,
        "top pages only, except Word's editor frames (every frame there), kept across restarts");
  PANEL["/api/look"] = { ...PANEL["/api/look"], look: "paper", focus: false, stamp: "paper/off" };
  await ask({ q: "look" });
  await new Promise((ok) => setTimeout(ok, 100));
  r = registered();
  check(Object.keys(r).sort().join() === "pre-frame,pre-top" && r["pre-top"].css.join() === "pre/paper.css" && !r["pre-top"].excludeMatches,
        `Paper, focus off: Paper's white everywhere, no desk (${Object.keys(r)})`);
  PANEL["/api/look"] = { ...PANEL["/api/look"], look: null, stamp: "None/off" };
  await ask({ q: "look" });
  await new Promise((ok) => setTimeout(ok, 100));
  check(Object.keys(registered()).sort().join() === "pre-frame,pre-top", "an answer without a look changes nothing");

  // Soon after the browser starts: which app pages run no add-on script, to the journal (QA, 1.81.20).
  bodies.length = 0;
  chrome.tabs.query = async () => [{ id: 7, url: "https://docs.google.com/document/d/x/edit" }, { id: 8, url: "https://word.cloud.microsoft/" }];
  chrome.tabs.get = async (id) => ({ id, status: "complete" });
  chrome.scripting.executeScript = async ({ target }) => [{ result: [1000, target.tabId === 7 ? "2.18" : undefined] }];
  for (const f of listeners.onStartup || []) f();
  await new Promise((ok) => setTimeout(ok, 300));
  const note = bodies.find((b) => b.event === "start-pages");
  check(note && note.count === 2 && JSON.stringify(note.pages) === '["word.cloud.microsoft"]',
        `soon after a start: the pages without the add-on's script are noted, sites only (${JSON.stringify(note)})`);

  check(lines().includes("browser start: onStartup fired"), "onStartup firing is reported (QA, AD)");

  // The worker's state as journal lines (QA, AD on 1.81.24). Each pre-paint registration's result,
  // with the ids Chrome then has.
  check(lines().includes("pre-paint dark/on: registered: pre-doc, pre-frame, pre-top")
        && lines().includes("pre-paint paper/off: registered: pre-frame, pre-top"),
        `each pre-paint result reported with Chrome's ids (${JSON.stringify(lines().filter((l) => l.startsWith("pre-paint")))})`);
  // A failing registration: its error text, once, though it's tried again at every answer.
  const realRegister = chrome.scripting.registerContentScripts;
  chrome.scripting.registerContentScripts = async () => { throw new Error("Invalid value for 'content_scripts[0].matches[0]'"); };
  for (let i = 0; i < 3; i++) {
    PANEL["/api/look"] = { ...PANEL["/api/look"], look: "dark", focus: true, stamp: "dark/on" };
    await ask({ q: "look" });
    await new Promise((ok) => setTimeout(ok, 50));
  }
  const failed = lines().filter((l) => l.startsWith("pre-paint dark/on: failed"));
  check(failed.length === 1 && failed[0].includes("Invalid value for 'content_scripts[0].matches[0]'"),
        `a failing registration is reported once, with Chrome's error (${JSON.stringify(failed)})`);
  chrome.scripting.registerContentScripts = realRegister;
  await ask({ q: "look" });
  await new Promise((ok) => setTimeout(ok, 50));

  // Each main-frame navigation's chain soon after a start: sites and path shapes (no ids, no
  // query values), the transition, the pre-paint file the page commits to, the times.
  const nav = (name, d) => { for (const f of listeners[name] || []) f({ frameId: 0, tabId: 7, ...d }); };
  const t = Date.now();
  nav("onBeforeNavigate", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/edit?usp=sharing&tab=t.0", timeStamp: t });
  nav("onCommitted", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/edit?usp=sharing&tab=t.0", timeStamp: t + 120,
                       transitionType: "link", transitionQualifiers: [] });
  nav("onCompleted", { timeStamp: t + 900 });
  nav("onBeforeNavigate", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/view?rm=minimal", timeStamp: t + 1000 });
  nav("onCommitted", { url: "https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdocs.google.com%2Fsecret", timeStamp: t + 1300,
                       transitionType: "link", transitionQualifiers: ["client_redirect", "server_redirect"] });
  nav("onCompleted", { timeStamp: t + 1500 });
  nav("onHistoryStateUpdated", { url: "https://docs.google.com/document/u/0/?tgif=d", timeStamp: t + 1600 });
  // Focus mode's hop as /edit still loads: /edit's line ends at the next navigation; an error from
  // another navigation doesn't take the one under way with it (1.81.25's VM).
  nav("onBeforeNavigate", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/edit", timeStamp: t + 2000 });
  nav("onCommitted", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/edit", timeStamp: t + 2100, transitionType: "typed", transitionQualifiers: [] });
  nav("onBeforeNavigate", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/view?rm=minimal", timeStamp: t + 2400 });
  nav("onErrorOccurred", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/edit", timeStamp: t + 2410, error: "net::ERR_ABORTED" });
  nav("onCommitted", { url: "https://docs.google.com/document/d/1AbCdEfGhIjK_secret-id9/view?rm=minimal", timeStamp: t + 2600, transitionType: "link", transitionQualifiers: ["client_redirect"] });
  nav("onCompleted", { timeStamp: t + 3000 });
  await new Promise((ok) => setTimeout(ok, 50));
  const navLines = lines().filter((l) => l.startsWith("nav "));
  check(navLines[0] === "nav tab 7: docs.google.com/document/d/*/edit?usp&tab (link) pre: pre-doc; start->commit 120 ms, commit->complete 780 ms",
        `a document's navigation: shape, transition, its pre-paint file, times (${navLines[0]})`);
  check(navLines[1] === "nav tab 7: docs.google.com/document/d/*/view?rm=minimal -> accounts.google.com/ServiceLogin?continue (link; client_redirect,server_redirect) pre: pre-top; start->commit 300 ms, commit->complete 200 ms",
        `a redirect to another page: both ends and the qualifiers (${navLines[1]})`);
  check(navLines[2] === "nav tab 7: same page, history -> docs.google.com/document/u/*/?tgif", `a same-page change (${navLines[2]})`);
  check(navLines[3] === "nav tab 7: docs.google.com/document/d/*/edit (typed) pre: pre-doc; start->commit 100 ms, commit->next navigation 300 ms"
        && navLines[4] === "nav tab 7: docs.google.com/document/d/*/edit error net::ERR_ABORTED"
        && navLines[5] === "nav tab 7: docs.google.com/document/d/*/view?rm=minimal (link; client_redirect) pre: pre-doc; start->commit 200 ms, commit->complete 400 ms",
        `a hop while /edit loads: both pages' lines (${JSON.stringify(navLines.slice(3))})`);
  check(!navLines.join(" ").match(/secret|1AbC|sharing|t\.0/), "no document id or query value in any line");
  // Path detail only on Google's own pages (QA, AE: letter-only parts elsewhere can be names).
  nav("onBeforeNavigate", { url: "https://contoso-my.sharepoint.com/personal/jo_smith_outlook_com/Documents/Novel?web=1", timeStamp: t + 3100 });
  nav("onCommitted", { url: "https://contoso-my.sharepoint.com/personal/jo_smith_outlook_com/Documents/Novel?web=1", timeStamp: t + 3200, transitionType: "link", transitionQualifiers: [] });
  nav("onCompleted", { timeStamp: t + 3300 });
  nav("onHistoryStateUpdated", { url: "https://www.google.com/search?q=jo", timeStamp: t + 3400 });
  await new Promise((ok) => setTimeout(ok, 50));
  const navMore = lines().filter((l) => l.startsWith("nav ")).slice(6);
  check(navMore[0] === "nav tab 7: contoso-my.sharepoint.com/... (link) pre: pre-top; start->commit 100 ms, commit->complete 100 ms"
        && navMore[1] === "nav tab 7: same page, history -> www.google.com/search?q",
        `another host: its name only; Google's pages keep their shape (${JSON.stringify(navMore)})`);
  // look.js's start-of-page probe (QA, AD on 1.81.26): inside the first minutes, its line goes to the
  // journal with the tab, and look.js is told to sample.
  const win = await ask({ q: "probe-window" });
  check(win && win.on === true, `the probe window is open in a session's first minutes (${JSON.stringify(win)})`);
  await ask({ q: "probe", line: "minimal: pre dark-desk, html #343434; light: none in 9 frames\n" });
  await new Promise((ok) => setTimeout(ok, 50));
  check(lines().includes("probe tab 7: minimal: pre dark-desk, html #343434; light: none in 9 frames?"),
        `the probe's line, one printable line, with its tab (${JSON.stringify(lines().filter((l) => l.startsWith("probe")))})`);
  // Later in the session: nothing.
  nav("onBeforeNavigate", { url: "https://docs.google.com/", timeStamp: t + 200000 });
  nav("onCommitted", { url: "https://docs.google.com/", timeStamp: t + 200100, transitionType: "link", transitionQualifiers: [] });
  nav("onCompleted", { timeStamp: t + 200200 });
  await new Promise((ok) => setTimeout(ok, 50));
  check(lines().filter((l) => l.startsWith("nav ")).length === 8, "navigations after the first minutes aren't logged");

  // A browser session where onStartup never comes (QA, AD: no start-pages line on the 11"): the
  // worker's first start in the session still notes the pages, says so, and a panel not up yet
  // gets the notes once it answers.
  {
    const sent = [];
    let down = 2;
    const fetch3 = (url, opts = {}) => {
      if (opts.method === "POST" && down-- > 0) return Promise.reject(new Error("refused"));
      if (opts.method !== "POST") return new Promise(() => {});          // (the look: no answer here)
      sent.push(JSON.parse(opts.body));
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
    };
    const chrome3 = { ...chrome, storage: { session: store(), local: store() }, scripting: { ...chrome.scripting, ...registry() } };
    vm.runInNewContext(src.replace("const START_CHECK_MS = 50;", "const START_CHECK_MS = 30;").replaceAll("setTimeout(ok, 2000)", "setTimeout(ok, 20)"),
      { chrome: chrome3, fetch: fetch3, console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
    await new Promise((ok) => setTimeout(ok, 400));
    const n3 = sent.find((b) => b.event === "start-pages"), l3 = sent.filter((b) => b.event === "worker").map((b) => b.line);
    check(n3 && n3.count === 2, `no onStartup: the start note comes anyway, after the panel came up (${JSON.stringify(n3)})`);
    check(l3.some((l) => l.startsWith("worker: first start in this browser session")) && l3.some((l) => l.startsWith("browser start: no onStartup")),
          `and says onStartup didn't come (${JSON.stringify(l3)})`);
    check(sent.filter((b) => b.event === "start-pages").length === 1, "one start note a session");
  }

  // Past the session's first minutes: the probe window is shut and a probe line is dropped.
  {
    const sent = [], mine = [], session4 = store();
    await session4.set({ sessionT0: Date.now() - 200000 });
    const chrome4 = { ...chrome, runtime: { ...chrome.runtime, onMessage: { addListener: (f) => mine.push(f) } },
                      storage: { session: session4, local: store() }, scripting: { ...chrome.scripting, ...registry() } };
    vm.runInNewContext(src, { chrome: chrome4, console, setTimeout, clearTimeout, URL, Date, JSON, Promise,
      fetch: (url, opts = {}) => { if (opts.body) sent.push(JSON.parse(opts.body)); return opts.method === "POST" ? Promise.resolve({ ok: true }) : new Promise(() => {}); } });
    const ask4 = (m) => new Promise((ok) => { for (const f of mine) f(m, { tab: { id: 9 } }, ok); setTimeout(() => ok(undefined), 300); });
    const w4 = await ask4({ q: "probe-window" });
    await ask4({ q: "probe", line: "edit: late" });
    await new Promise((ok) => setTimeout(ok, 50));
    check(w4 && w4.on === false && !sent.some((b) => b.event === "worker" && /^probe/.test(b.line)),
          `later in a session: the probe window is shut and its lines dropped (${JSON.stringify(w4)})`);
  }

  // An add-on update clears what it registered (Chrome): the new one registers the last look
  // again as it starts, before any panel answer.
  const reg2 = registry(), local2 = store();
  await local2.set({ preLook: "dark/on" });
  const chrome2 = { ...chrome, scripting: { executeScript: async () => [], ...reg2 }, storage: { session: store(), local: local2 } };
  vm.runInNewContext(src, { chrome: chrome2, fetch: () => new Promise(() => {}), console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
  await new Promise((ok) => setTimeout(ok, 100));
  check([...reg2.reg.keys()].sort().join() === "pre-doc,pre-frame,pre-top" && reg2.reg.get("pre-doc").css.join() === "pre/dark-desk.css",
        "after an update: the last look registered again at the add-on's start");
  process.exit(fail);
})();
