// The page a refused school or work sign-in comes to (bg.js sends it here, with the site's
// name, the refused address and the page it came from). It names the site and lets the
// keyholder allow it with their password: the panel service runs `carrel allow-signin`. Then
// back to the sign-in, once the browser has read the change (a few seconds).
// Nothing here is built from HTML text.
const PANEL = "http://127.0.0.1:@@PORT@@";
const HEADERS = { "X-Writerdeck": "1", "Content-Type": "application/json" };
const q = new URLSearchParams(location.search);
const site = (q.get("site") || "").toLowerCase();
const to = q.get("to") || "";
const from = q.get("from") || "";
const $ = (id) => document.getElementById(id);
const hostOf = (u) => { try { return new URL(u).hostname; } catch (e) { return ""; } };
const MICROSOFT = /(^|\.)(microsoftonline\.com|live\.com|microsoft\.com|cloud\.microsoft|office\.com|sharepoint\.com)$/;
const microsoft = MICROSOFT.test(hostOf(from));
const HOME = microsoft ? "https://word.cloud.microsoft/" : "https://docs.google.com/document/u/0/";
// "Use a different account": Google's account chooser (then Docs), or Word's start.
const OTHER = microsoft ? HOME : "https://accounts.google.com/AccountChooser?continue=" + encodeURIComponent(HOME);
// Once allowed: the refused sign-in again (the organization's page, with its request).
const AGAIN = /^https?:\/\//.test(to) ? to : HOME;

function say(text, kind, spinning) {
  const m = $("msg");
  m.textContent = "";
  m.className = "msg" + (kind ? " " + kind : "");
  if (spinning) { const s = document.createElement("span"); s.className = "spin"; s.setAttribute("aria-hidden", "true"); m.appendChild(s); }
  m.appendChild(document.createTextNode(text));
}
function busy(on) { $("go").disabled = on; $("password").disabled = on; }
async function api(path, body) {
  const r = await fetch(PANEL + path, body ? { method: "POST", headers: HEADERS, body: JSON.stringify(body) }
                                           : { headers: HEADERS, cache: "no-store" });
  return r.json();
}
// The browser reads a changed lock a few seconds late (6 to 12 here). Rather than guess,
// open the site in a hidden frame every second and a half: while the lock still refuses it,
// the frame's error says so (BLOCKED_BY_ADMINISTRATOR); once it loads (or the site itself
// refuses to be framed, another error), the lock has the change: then the sign-in again.
// Past 45 seconds, something else is wrong: say so.
async function reopen(text) {
  busy(true);
  say(text, "good", true);
  let origin = "";
  try { origin = new URL(AGAIN).origin; } catch (e) { /* */ }
  const me = await new Promise((r) => { try { chrome.tabs.getCurrent((t) => r(t ? t.id : -1)); } catch (e) { r(-1); } });
  if (!origin || me < 0 || !chrome.webNavigation) return setTimeout(() => location.replace(AGAIN), 10000);
  let n = 0, frame = null, done = false;
  const PROBE = "haintProbe";
  const go = () => { if (!done) { done = true; location.replace(AGAIN); } };
  const mine = (d) => d.tabId === me && d.frameId !== 0 && d.url.includes(PROBE + "=");
  chrome.webNavigation.onCommitted.addListener((d) => { if (mine(d)) go(); });
  chrome.webNavigation.onErrorOccurred.addListener((d) => {
    if (mine(d) && !String(d.error).includes("BLOCKED_BY_ADMINISTRATOR")) go();
  });
  const started = Date.now();
  const probe = () => {
    if (done) return;
    if (Date.now() - started > 45000) {
      busy(false);
      say(`${site} is allowed, but the browser hasn't caught up. Restart Haint Blue, then sign in again.`, "err");
      return;
    }
    if (frame) frame.remove();
    frame = document.createElement("iframe");
    frame.hidden = true;
    frame.setAttribute("aria-hidden", "true");
    frame.src = `${origin}/?${PROBE}=${++n}`;
    document.body.appendChild(frame);
    setTimeout(probe, 1500);
  };
  setTimeout(probe, 1000);
}

$("site").textContent = site || "This site";
$("cmd").textContent = "sudo carrel allow-signin " + (site || "SITE");
$("go").textContent = site ? "Allow " + site : "Allow";
$("other").onclick = () => location.replace(OTHER);
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const locked = !$("password").hidden;
  if (locked && !$("password").value) { say("Type the keyholder's password first.", "err"); $("password").focus(); return; }
  busy(true);
  say("Checking…", "", true);
  let r;
  try { r = await api("/api/signin/allow", { host: site, password: $("password").value }); }
  catch (err) { r = { ok: false, error: "Haint Blue's panel isn't answering. Try again in a moment." }; }
  $("password").value = "";
  if (r.ok) return reopen(`${site} is allowed. Taking you back to sign in…`);
  busy(false);
  say(r.error || "That didn't work.", "err");
  $("password").focus();
};

(async () => {
  if (!site) {
    $("allow").hidden = true; $("terminal").hidden = true;
    return;
  }
  busy(true);
  let st;
  try { st = await api("/api/signin"); } catch (e) { st = null; }
  if (!st || !Array.isArray(st.sites)) {
    say("Haint Blue's panel isn't answering. Restart, then sign in again.", "err");
    return;
  }
  if (st.sites.includes(site)) return reopen(`${site} is allowed. Opening it…`);
  if (!st.locked) {
    $("who").textContent = "No keyholder yet";
    $("needs").textContent = "this one needs allowing, once";
    $("password").hidden = true;
    say("Haint Blue has no keyholder yet, so you can allow it yourself.");
  } else if (st.wait > 0) {
    say(`Too many wrong passwords. Try again in ${Math.max(1, Math.round(st.wait / 60))} minute(s).`, "err");
    return;
  }
  busy(false);
  if (st.locked) $("password").focus(); else $("go").focus();
})();
