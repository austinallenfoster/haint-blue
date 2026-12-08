// Haint Blue's report service: a Cloudflare Worker that files each "Report a problem" sent
// from the panel as an issue in a private GitHub repo.
//
// Settings (Worker → Settings → Variables and Secrets):
//   REPO          the repo, owner/name (a plain variable), e.g. austinallenfoster/haint-blue-reports
//   GITHUB_TOKEN  a fine-grained token for that one repo, Issues: read and write (a secret)
// Required binding (Worker → Settings → Bindings → KV namespace), named LIMITS: caps reports at
// PER_MAC a day from one address and PER_DAY in all, and files a report sent twice only once.
// Without it the Worker takes nothing (503: the Macs keep their reports and try again later),
// since its address and header are no gate on their own (QA, 1.81.6). Free KV allows 1,000
// writes a day; an accepted report takes 3.
//
// The Mac keeps a report until this answers {"ok": true}; 400 and 413 mean "never" (the Mac
// sets it aside), anything else "later".

const MAX_BODY = 60000;          // the Mac sends at most ~4 KB of words and ~48 KB of logs
const PER_MAC = 10;
const PER_DAY = 200;

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return reply({ ok: false, error: "POST a report" }, 405);
    if (request.headers.get("X-Haint-Blue") !== "1") return reply({ ok: false, error: "not from Haint Blue" }, 400);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply({ ok: false, error: "too large" }, 413);
    let r;
    try { r = JSON.parse(raw); } catch { return reply({ ok: false, error: "not JSON" }, 400); }
    if (!r || typeof r !== "object") return reply({ ok: false, error: "not a report" }, 400);
    const text = clip(r.text, 4000).trim();
    if (!text) return reply({ ok: false, error: "empty" }, 400);
    const id = clip(r.id, 40).replace(/[^0-9a-z-]/gi, "");
    const version = clip(r.version, 40), model = clip(r.model, 80), made = clip(r.made, 40);
    const logs = clip(r.logs, 50000);

    const kv = env.LIMITS;
    if (!kv) return reply({ ok: false, error: "not set up: no LIMITS binding" }, 503);
    if (id && (await kv.get("done:" + id))) return reply({ ok: true, again: true });
    if (!(await allowed(kv, request.headers.get("CF-Connecting-IP") || "unknown"))) {
      return reply({ ok: false, error: "too many reports today" }, 429);
    }

    const title = "Report: " + firstLine(text, 72).replace(/@/g, "@\u200b");
    const body = [
      `**Version:** ${md(version)} · **Mac:** ${md(model)} · **Written:** ${md(made)} · **ID:** ${md(id)}`,
      "",
      text.split("\n").map((l) => "> " + md(l)).join("\n"),
      "",
      "<details><summary>Haint Blue's recent logs</summary>",
      "",
      "~~~~text",
      logs.replace(/~~~~/g, "~ ~ ~ ~"),
      "~~~~",
      "</details>",
    ].join("\n");
    const res = await fetch(`https://api.github.com/repos/${env.REPO}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "haint-blue-reports",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, body }),
    });
    if (!res.ok) return reply({ ok: false, error: `GitHub said ${res.status}` }, 502);
    if (id) await kv.put("done:" + id, "1", { expirationTtl: 30 * 86400 }).catch(() => {});
    return reply({ ok: true });
  },
};

async function allowed(kv, ip) {
  const day = new Date().toISOString().slice(0, 10);
  const keys = [`mac:${day}:${ip}`, `all:${day}`];
  const [mac, all] = (await Promise.all(keys.map((k) => kv.get(k)))).map((v) => Number(v) || 0);
  if (mac >= PER_MAC || all >= PER_DAY) return false;
  // (KV takes one write a second per key: a burst may miss a count, never a report.)
  await Promise.all([kv.put(keys[0], String(mac + 1), { expirationTtl: 172800 }),
                     kv.put(keys[1], String(all + 1), { expirationTtl: 172800 })]).catch(() => {});
  return true;
}

function clip(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
function firstLine(t, n) { const l = t.split("\n")[0].trim(); return l.length > n ? l.slice(0, n - 1) + "…" : l; }
// Writing from a report is shown as written: no @-mentions (they'd notify people), no HTML.
function md(s) { return String(s).replace(/@/g, "@\u200b").replace(/</g, "&lt;"); }
function reply(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
}
