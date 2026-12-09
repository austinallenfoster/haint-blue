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
const src = fs.readFileSync(path.join(ROOT, "assets/paper-ext/bg.js"), "utf8").replace(/@@PORT@@/g, "8099");
const look = fs.readFileSync(path.join(ROOT, "assets/paper-ext/look.js"), "utf8");

let fail = 0;
const check = (ok, what) => { console.log((ok ? "ok    " : "FAIL  ") + what); if (!ok) fail = 1; };

// The panel's answers, and what the add-on asked of it.
const PANEL = {
  "/api/look": { look: "paper", focus: true, looks: ["paper", "color"], addon: "9.9", tour: "new", probe: true },
  "/api/apps": { apps: [{ id: "docs" }, { id: "writer", local: true }] },
  "/api/switch": { ok: true },
  "/api/tour": { ok: true },
};
const asked = [];
function fetch(url, opts = {}) {
  const p = new URL(url).pathname;
  asked.push([opts.method || "GET", p]);
  return Promise.resolve({ json: () => Promise.resolve(PANEL[p] || {}) });
}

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
  tabs: { query: async () => [], get: async () => null, reload: async () => {}, onRemoved: event("tabs.onRemoved") },
  scripting: { executeScript: async () => [] },
  webNavigation: { onCommitted: event("onCommitted"), onErrorOccurred: event("onErrorOccurred") },
  storage: { session: store(), local: store() },
};
vm.runInNewContext(src, { chrome, fetch, console, setTimeout, clearTimeout, URL, Date, JSON, Promise });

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
  process.exit(fail);
})();
