// Is a page the Haint Blue lock refused a school's or company's own sign-in page (single
// sign-on)? Google and Microsoft send those accounts from their sign-in pages to the
// organization's, which the lock refuses until the keyholder allows it. bg.js then shows
// signin.html, which names the site and lets the keyholder allow it.
// (A classic script: bg.js loads it with importScripts; tests/look-test.sh runs it in node.)

// Where those hops come from: Google's and Microsoft's sign-in pages.
const SIGNIN_FROM = ["accounts.google.com", "login.microsoftonline.com", "login.live.com",
                     "login.microsoft.com", "account.live.com"];
// Google's and Microsoft's own sites: a help or privacy link on their sign-in pages stays a
// plain refusal (and their sign-in sites are already in the apps' own lists).
const FIRST_PARTY = /(^|\.)(google\.com|google\.[a-z]{2,3}(\.[a-z]{2})?|youtube\.com|gstatic\.com|googleusercontent\.com|withgoogle\.com|microsoft\.com|microsoftonline\.com|live\.com|office\.com|office\.net|cloud\.microsoft|sharepoint\.com|msauth\.net|msftauth\.net|bing\.com|skype\.com)$/;
// What a sign-in hop carries, from anywhere (SAML, WS-Federation, OpenID Connect).
const SIGNIN_QUERY = /[?&](SAMLRequest|SAMLResponse|RelayState|wtrealm|wctx)=|[?&]wa=wsignin1\.0|(?=.*[?&]client_id=)(?=.*[?&]redirect_uri=)/i;

// The refused page's site name if it's a sign-in hop, or null.
//   url      the refused address
//   from     the address the tab was on before (the page it came from)
//   allowed  sign-in sites the keyholder already allowed (a hop from one of those, to its
//            second step, counts too)
function signinHop(url, from, allowed) {
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || /^[0-9.]+$/.test(host) || host.includes(":") || FIRST_PARTY.test(host)) return null;
  let fromHost = "";
  try { fromHost = new URL(from).hostname.toLowerCase(); } catch (e) { /* no page before */ }
  const fromSignin = SIGNIN_FROM.includes(fromHost) || (Array.isArray(allowed) && allowed.includes(fromHost));
  return fromSignin || SIGNIN_QUERY.test(u.search) ? host : null;
}

if (typeof module !== "undefined") module.exports = { signinHop };
