// The report service (worker.js) with a stand-in GitHub and KV: node tools/report-worker/test.mjs
import worker from "./worker.js";
let fail = 0;
const check = (ok, what) => { console.log((ok ? "ok    " : "FAIL  ") + what); if (!ok) fail = 1; };
const calls = [];
globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response("{}", { status: 201 }); };
const store = new Map();
const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
const env = { REPO: "o/r", GITHUB_TOKEN: "t", LIMITS: kv };
const post = (b, h = { "X-Haint-Blue": "1" }) =>
  worker.fetch(new Request("https://x/", { method: "POST", headers: h, body: JSON.stringify(b) }), env);
const rep = { id: "1-abc", text: "Writer froze @austin <b>\nsecond line", version: "1.81.4", model: "MacBookAir7,2", made: "now", logs: "a ~~~~ b" };

let r = await post(rep);
check(r.status === 200 && (await r.json()).ok && calls.length === 1, "a report becomes an issue");
check(calls[0].url === "https://api.github.com/repos/o/r/issues" && calls[0].init.headers.Authorization === "Bearer t", "in the repo set, with the token");
const issue = JSON.parse(calls[0].init.body);
check(issue.title.startsWith("Report: Writer froze") && !issue.title.includes("@a"), "titled by its first line, no @-mention");
check(issue.body.includes("1.81.4") && issue.body.includes("MacBookAir7,2"), "the version and the Mac's model");
check(issue.body.includes("> Writer froze @​austin &lt;b>") && issue.body.includes("> second line"), "the words quoted as written: no mentions, no HTML");
check(issue.body.includes("~~~~text\na ~ ~ ~ ~ b\n~~~~"), "the logs in a block they can't close");
r = await post(rep);
check(r.status === 200 && calls.length === 1, "the same report sent twice files once");
check((await post(rep, {})).status === 400, "refused without Haint Blue's header");
check((await post({ text: " " })).status === 400, "an empty report: 400");
check((await worker.fetch(new Request("https://x/", { method: "POST", headers: { "X-Haint-Blue": "1" }, body: "x".repeat(70000) }), env)).status === 413, "too large: 413");
for (let i = 0; i < 9; i++) await post({ ...rep, id: "n" + i });
check(calls.length === 10 && (await post({ ...rep, id: "z" })).status === 429, "at most 10 a day from one Mac, then 429");
globalThis.fetch = async () => new Response("{}", { status: 500 });
store.clear();
check((await post({ ...rep, id: "q" })).status === 502, "GitHub failing: not ok, so the Mac tries again");
const noKv = { REPO: "o/r", GITHUB_TOKEN: "t" };
globalThis.fetch = async () => new Response("{}", { status: 201 });
check((await worker.fetch(new Request("https://x/", { method: "POST", headers: { "X-Haint-Blue": "1" }, body: JSON.stringify(rep) }), noKv)).status === 503, "without the LIMITS binding: takes nothing (503, the Mac tries later)");
const busy = { get: kv.get, put: async () => { throw new Error("429 too many writes"); } };
store.clear();
check((await worker.fetch(new Request("https://x/", { method: "POST", headers: { "X-Haint-Blue": "1" }, body: JSON.stringify({ ...rep, id: "b" }) }), { ...env, LIMITS: busy })).status === 200, "a KV write refused: the report still goes");
process.exit(fail);
