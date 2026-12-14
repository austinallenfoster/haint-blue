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
  "/api/look": { look: "paper", focus: true, looks: ["paper", "color"], addon: "9.9", tour: "new", probe: true, hoverSet: true, stamp: "paper/on" },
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
  declarativeNetRequest: dnr(),
};
// Session rules as Chrome keeps them (ids unique; tabIds/excludedTabIds are session-only, which
// these are), and which one a main-frame request in a tab meets: the highest priority, allow before
// redirect at equal priority; regexSubstitution's \1-\9 (RE2 here is plain enough for JS's RegExp).
function dnr() {
  const rules = new Map();
  const api = {
    rules, fail: null,
    getSessionRules: async () => [...rules.values()].map((r) => JSON.parse(JSON.stringify(r))),
    updateSessionRules: async ({ removeRuleIds = [], addRules = [] }) => {
      if (api.fail && addRules.length) throw new Error(api.fail);
      const next = new Map(rules);
      for (const id of removeRuleIds) next.delete(id);
      for (const r of addRules) {
        if (next.has(r.id)) throw new Error("Rule with id " + r.id + " already exists");
        if (r.condition.excludedTabIds && !r.condition.excludedTabIds.length) throw new Error("empty excludedTabIds");
        new RegExp(r.condition.regexFilter);
        next.set(r.id, JSON.parse(JSON.stringify(r)));
      }
      rules.clear(); for (const [k, v] of next) rules.set(k, v);
    },
    // Where a top-level request for `url` in `tab` goes (null: untouched).
    route(url, tab) {
      const hits = [...rules.values()].filter((r) => r.condition.resourceTypes.includes("main_frame")
        && !(r.condition.excludedTabIds || []).includes(tab)
        && new RegExp(r.condition.regexFilter, r.condition.isUrlFilterCaseSensitive ? "" : "i").test(url));
      hits.sort((a, b) => (b.priority - a.priority) || ((a.action.type === "allow" ? 0 : 1) - (b.action.type === "allow" ? 0 : 1)));
      const r = hits[0];
      if (!r || r.action.type !== "redirect") return null;
      const m = new RegExp(r.condition.regexFilter).exec(url);
      return url.slice(0, m.index) + r.action.redirect.regexSubstitution.replace(/\\(\d)/g, (_, i) => m[+i] || "") + url.slice(m.index + m[0].length);
    },
  };
  return api;
}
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
  check(reply && reply.look === "paper" && reply.focus === true && !("toolbar" in reply),
    `the look reply: look and focus, no toolbar of a tab's own (one focus setting: AQ) (${JSON.stringify(reply)})`);
  check(reply && reply.tour === "new", "the look reply carries the panel's tour state (2.3 dropped it)");
  check(reply && reply.probe === true, "the look reply carries the keyholder's probe setting");
  check(reply && reply.hover === "a", `the look reply carries the hover test's mode, "a" when the panel has none (QA, H) (${reply && reply.hover})`);
  check(reply && reply.hoverSet === true, "the look reply says whether the hover-test file sets the mode (the home pages' tag: QA on 1.81.30)");
  await ask({ q: "hover", line: "hover docs off: raf 1 p50 17 p95 17 max 17 >33 0 | event 0 p50 0 p95 0 max 0 | loaf 0 style+layout 0 ms script 0 ms | look none" });
  check(allBodies.some((b) => b.event === "hover" && b.version === "2.5" && /^hover docs off: raf 1 /.test(b.line)), "a hover line goes to the panel as its own note (QA, H)");
  await ask({ q: "create", line: "swap 557 ms after start, stayed (key)" });
  for (let i = 0; i < 50 && !lines().includes("create tab 7: swap 557 ms after start, stayed (key)"); i++) await new Promise((ok) => setTimeout(ok, 100));
  check(allBodies.some((b) => b.event === "worker" && b.line === "create tab 7: swap 557 ms after start, stayed (key)"),
    "a new document's swap line goes to the panel as a worker line, with its tab (QA, AS)");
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
  await ask({ q: "homesnap", kind: "menu", text: "home snapshot menu\n0 div.x block @0,0,1,1" });
  await ask({ q: "homesnap", kind: "other", text: "x" });
  check(asked.filter(([m, p]) => m === "POST" && p === "/api/home-snap").length === 1,
        "the home page's snapshot goes to the panel, only for its three moments (QA on 1.81.33, A1)");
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
  // A new document (QA, AP on 1.81.29): Docs' home page -> /create (a Docs document page: the desk's
  // pre-paint file while focus is on), then Docs swaps in /d/ID/edit by history: the page is told
  // (look.js then goes to the minimal editor). Other pages' history changes tell nothing.
  told.length = 0;
  nav("onBeforeNavigate", { url: "https://docs.google.com/document/u/0/create?usp=docs_home&ths=true", timeStamp: t + 3500 });
  nav("onCommitted", { url: "https://docs.google.com/document/u/0/create?usp=docs_home&ths=true", timeStamp: t + 3600, transitionType: "link", transitionQualifiers: [] });
  nav("onCompleted", { timeStamp: t + 3700 });
  nav("onHistoryStateUpdated", { url: "https://docs.google.com/document/d/1NewDoc_secret9/edit?tab=t.0", timeStamp: t + 3800 });
  nav("onHistoryStateUpdated", { url: "https://www.google.com/search?q=x", timeStamp: t + 3900 });
  await new Promise((ok) => setTimeout(ok, 50));
  const navNew = lines().filter((l) => l.startsWith("nav ")).slice(8);
  check(navNew[0] === "nav tab 7: docs.google.com/document/u/*/create?usp&ths (link) pre: pre-doc; start->commit 100 ms, commit->complete 100 ms",
        `a new document's /create page gets the desk's pre-paint file, as a document does (${navNew[0]})`);
  check(JSON.stringify(told) === '[[7,"address"]]', `Docs' address swap to /d/ID/edit: that tab is told, nothing else (${JSON.stringify(told)})`);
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
  check(lines().filter((l) => l.startsWith("nav ")).length === 11, "navigations after the first minutes aren't logged");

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

  // Docs documents straight into the minimal editor while focus mode is on (QA, AD on 1.81.28): a
  // session rule redirects /edit before it commits, to the address docsGo hops to; the rule is in
  // before a look answer or a look-changed note goes out. One focus setting (AQ): no tab left out;
  // a ghost's switch writes the panel's setting and the rule follows before the page hears back.
  {
    const d5 = dnr(), sent5 = [], told5 = [], mine = [], local5 = store();
    let panel = { look: "dark", focus: true, stamp: "dark/on" }, wait5 = [], slow = null;
    const fetch5 = (url, opts = {}) => {
      const u = new URL(url);
      if (opts.body) sent5.push(JSON.parse(opts.body));
      if (u.pathname === "/api/look" && opts.method === "POST") {         // set_look: the setting, then its state
        const b = JSON.parse(opts.body);
        if ("focus" in b) panel = { ...panel, focus: !!b.focus, stamp: panel.look + "/" + (b.focus ? "on" : "off") };
        const w = wait5; wait5 = []; for (const f of w) f();
        return Promise.resolve({ json: () => Promise.resolve({ ...panel, ok: true }) });
      }
      if (u.pathname !== "/api/look") return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
      const then = { ...panel }, answer = () => ({ json: () => Promise.resolve({ ...panel }) });
      if (u.searchParams.get("wait") === panel.stamp) return new Promise((ok) => wait5.push(() => ok(answer())));
      // (slow: an ask answered later with the state as it was when it was sent)
      if (slow) return new Promise((ok) => slow.push(() => ok({ json: () => Promise.resolve(then) })));
      return Promise.resolve(answer());
    };
    const on5 = {};
    const chrome5 = { ...chrome, declarativeNetRequest: d5, storage: { session: store(), local: local5 },
      scripting: { executeScript: async () => [], ...registry() },
      runtime: { ...chrome.runtime, onMessage: { addListener: (f) => mine.push(f) } },
      tabs: { ...chrome.tabs, query: async () => [{ id: 7 }, { id: 8 }], onRemoved: { addListener: (f) => { on5.removed = f; } },
              sendMessage: async (id, m) => { told5.push([id, m && m.q, d5.rules.size]); } } };
    vm.runInNewContext(src, { chrome: chrome5, fetch: fetch5, console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
    const ask5 = (m, tab) => new Promise((ok) => { for (const f of mine) f(m, { tab: { id: tab } }, (v) => ok([v, d5.rules.size, [...d5.rules.values()]])); setTimeout(() => ok([undefined]), 500); });
    const [r5, size5] = await ask5({ q: "look" }, 7);
    check(r5 && r5.focus === true && size5 === 3, `focus on: the redirect is in before the look answer goes to the page (${size5} rules)`);
    // Where documents go: the same address as look.js's docsGo, from every way into /edit.
    const docsGo = (href) => { const u = new URL(href); u.pathname = u.pathname.replace(/\/edit$/, "/view"); u.searchParams.set("rm", "minimal"); return u.href; };
    const D = "https://docs.google.com/document/";
    for (const url of [D + "d/1AbC-x_9/edit", D + "d/1AbC-x_9/edit?usp=drive_web", D + "u/1/d/1AbC-x_9/edit?tab=t.0",
                       D + "d/1AbC-x_9/edit?usp=drive_web&ouid=123&tab=t.0", D + "d/1AbC-x_9/edit?form=1"]) {
      const got = d5.route(url, 8);
      check(got === docsGo(url), `${url.slice(34)} -> ${got && got.slice(34)} (docsGo: ${docsGo(url).slice(34)})`);
    }
    check(d5.route(D + "u/1/d/1AbC-x_9/edit?tab=t.0#heading=h.abc", 8) === D + "u/1/d/1AbC-x_9/view?tab=t.0&rm=minimal#heading=h.abc",
          "a heading link keeps its place (a redirect drops the fragment unless the rule carries it: copy_fragment=false)");
    for (const url of [D + "u/0/", D + "d/1AbC-x_9/edit?rm=demo", D + "d/1AbC-x_9/edit?usp=x&rm=embedded", D + "d/1AbC-x_9/editor",
                       D + "d/1AbC-x_9/view?rm=minimal", D + "d/1AbC-x_9/view", "https://docs.google.com/spreadsheets/d/1AbC/edit", D + "d/1AbC-x_9/EDIT",
                       "https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdocs.google.com%2Fdocument%2Fd%2Fx%2Fedit"])
      check(d5.route(url, 8) === null, `left alone: ${url.replace("https://", "")}`);
    check([...d5.rules.values()].every((r) => !r.condition.excludedTabIds && !r.condition.tabIds), "no tab of its own in the rules (one setting: AQ)");
    // A ghost's Focus mode off in tab 7 (a Docs document): the panel's setting is written, the rule is
    // out before tab 7 hears back, and the other app pages are told at once (QA, AQ).
    told5.length = 0;
    const [g5, gsize] = await ask5({ q: "focus", on: false }, 7);
    await new Promise((ok) => setTimeout(ok, 50));
    check(sent5.some((b) => JSON.stringify(b) === '{"focus":false}') && panel.focus === false,
          `the ghost's switch writes the panel's setting: POST /api/look {focus: false} (${JSON.stringify(sent5.filter((b) => "focus" in b))})`);
    check(g5 && g5.ok && g5.focus === false && gsize === 0, `and the page hears back only once the redirect is out (${JSON.stringify(g5)}, ${gsize} rules)`);
    check(told5.some(([id, q, n]) => id === 8 && q === "look-changed" && n === 0) && !told5.some(([id]) => id === 7),
          `the other pages are told at once, after the rule left (${JSON.stringify(told5)})`);
    // An ask sent before that write, answered after it with the old state (focus on), mustn't put the
    // redirect back or tell a page focus is on (QA, AQ: no page hops on an old state).
    const [on5r, onSize] = await ask5({ q: "focus", on: true }, 7);
    check(on5r && on5r.focus === true && onSize === 3, "the ghost's switch on: the redirect back in before the page hears back");
    const queue = [];
    slow = queue;
    const late = ask5({ q: "look" }, 8);                                // sent with focus on
    await new Promise((ok) => setTimeout(ok, 20));
    slow = null;
    await ask5({ q: "focus", on: false }, 7);                          // then written off
    for (const f of queue) f();                                        // the old answer comes back now
    const [lr, lsize] = await late;
    await new Promise((ok) => setTimeout(ok, 20));
    check(lr && lr.focus === false && lsize === 0 && d5.rules.size === 0,
          `an answer sent before the write, back after it, changes nothing (${JSON.stringify(lr)}, ${lsize} rules)`);
    // Focus off from the panel: the rule leaves before any page is told the look changed.
    await ask5({ q: "focus", on: true }, 7);                           // (on first, from a ghost)
    await new Promise((ok) => setTimeout(ok, 1200));                    // (the watch starts after a second)
    told5.length = 0;
    panel = { look: "dark", focus: false, stamp: "dark/off" };
    const w = wait5; wait5 = []; for (const f of w) f();
    await new Promise((ok) => setTimeout(ok, 100));
    check(told5.length > 0 && told5.every(([, q, n]) => q === "look-changed" && n === 0), `focus off: the redirect is out before pages are told (${JSON.stringify(told5)})`);
    const [r6, size6] = await ask5({ q: "look" }, 7);
    check(r6 && r6.focus === false && size6 === 0, "and a look answer with focus off finds no redirect");
    // A failure takes the rule out (docsGo alone, as before) and says so.
    d5.fail = "Rule with id 1002 specifies an incorrect value for the \"regexFilter\" key.";
    panel = { look: "dark", focus: true, stamp: "dark/on2" };
    const [, size7] = await ask5({ q: "look" }, 7);
    check(size7 === 0 && sent5.some((b) => b.event === "worker" && /^docs redirect: failed, left out: Rule with id 1002/.test(b.line)),
          `a rule Chrome refuses: none in, and the journal says why (${JSON.stringify(sent5.filter((b) => b.event === "worker" && /^docs/.test(b.line)).map((b) => b.line))})`);
    d5.fail = null;
    const [, size8] = await ask5({ q: "look" }, 7);
    check(size8 === 3, "and in again at the next answer once Chrome takes it");
    // A browser restart or an add-on update (session rules gone): in from the last look at the start.
    const d6 = dnr(), local6 = store();
    await local6.set({ preLook: "dark/on" });
    vm.runInNewContext(src, { chrome: { ...chrome, declarativeNetRequest: d6, storage: { session: store(), local: local6 }, scripting: { executeScript: async () => [], ...registry() } },
      fetch: () => new Promise(() => {}), console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
    await new Promise((ok) => setTimeout(ok, 100));
    check(d6.rules.size === 3, "after a restart or an update: the redirect in at the add-on's start, before any panel answer");
    const d7 = dnr(), local7 = store();
    await local7.set({ preLook: "dark/off" });
    vm.runInNewContext(src, { chrome: { ...chrome, declarativeNetRequest: d7, storage: { session: store(), local: local7 }, scripting: { executeScript: async () => [], ...registry() } },
      fetch: () => new Promise(() => {}), console, setTimeout, clearTimeout, URL, Date, JSON, Promise });
    await new Promise((ok) => setTimeout(ok, 100));
    check(d7.rules.size === 0, "and none when focus mode was off");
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
