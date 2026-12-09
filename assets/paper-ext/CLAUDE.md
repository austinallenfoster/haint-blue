# The look add-on (assets/paper-ext)

An MV3 Chromium extension, force-installed by the browser policy from the panel's local
update URL (`http://127.0.0.1:8099/paper-update.xml`). `@@PORT@@` in the sources becomes
8099 when it's packed. This file is left out of the add-on (`tools/pack-paper.sh`).

- **Any change: raise `"version"` in `manifest.json`.** CI fails otherwise, and installed
  Macs would keep the old add-on.
- Signing: `paper-ext.pem` (id `ehcgponipmpiacffpejjhfacobbbnkoi`) is never in the repo or
  read by tools. CI signs with the `PAPER_EXT_KEY` secret; without it, the committed
  `package/usr/lib/carrel/paper.crx` ships, and CI fails if it doesn't match the sources:
  Austin runs `tools/pack-paper.sh /path/to/paper-ext.pem` on his machine and commits
  `paper.crx` and `paper-update.xml`. Claude's tools never use the key (the auto-mode guard
  refuses it, rightly): an add-on change waits for the secret or for Austin.
- Every script must parse: `node --check` (static checks it; 1.73 shipped a bg.js that
  didn't, and the add-on did nothing).
- Docs and Word run in separate browser profiles, so `chrome.storage` is per app.
- Updates: Chromium won't switch add-ons while the old one is in use (any open app page),
  and a page keeps the script it started with. `carrel-addon-ready` and `bg.js` handle it
  (docs/ARCHITECTURE.md, section 5); `tests/addon-update-e2e.py` tests it with a real
  browser and policy (needs sudo; CI runs it in `look-real.yml`). A new add-on switches in
  only within a minute of the browser's start (`browserStart` in session storage), never
  because a page is young: a document opened mid-session is young too (QA, 1.80).
- Anything look.js reads from bg.js's replies must be in them: `tests/addon-bg-test.js`. Keep `look.js`'s
  `window.__haintLook = <version>` line: `bg.js` and that test read it.
- `look.js` runs in Docs' and Word's pages (isolated world, Trusted Types: never build DOM
  from HTML strings). Its UI (ghost, menu, tour) lives in the page's top layer
  (`popover="manual"`) so the paper filter doesn't gray it.
- Docs focus mode is colours only plus Docs' own minimal editor (`/view?rm=minimal`);
  changing Docs' layout broke clicks and scrolling in 1.66. `docsGo`'s loop guard counts
  only hops nobody asked for.
- Tests: `bash tests/look-test.sh` (fake Docs pages in headless Chrome: focus, layout,
  toggles, the menu, the tour); `tests/look-real.py` runs on real Docs and Word in CI
  (`look-real.yml`) and pushes screenshots to the `look-results` branch.
- No AI: `look.js` hides Gemini's places in Docs and Copilot's in Word (`NO_AI`, one rule per
  selector; from Stevo's AI Blocklist, MIT, plus a button naming them inside a toolbar or menu
  bar only: never where the writer's own words show, a tab's name or a spelling suggestion),
  and `noai-rules.json` blocks Docs' Gemini requests (`appsgenaiserver-pa.clients6.google.com/v1/genai/`;
  the list blocks it for Drive, Docs is ours: watch for error banners).
  Google and Microsoft rename things: when Austin sees AI again, check the list's latest rules.
  Docs draws some prompts on its page canvas, where no style reaches.
- The window's own scrollbar and the space outside the root element take no CSS filter: Dark
  colours them directly (`SCROLLBAR`, `min-height: 100vh`).
- Never one filter over a whole Docs page (`html { filter }`): on the Macs (Chromium on their
  graphics chip, under sway) Docs' full editor came out half drawn after focus mode went off,
  both looks (report #1, 1.81.13). Docs' pages take the look on body's children, as Word's
  do (1.81.14); CI's Chromium draws either way right, so `tests/look-tabs.py` checks the
  look is in parts and that nothing moved, not the Mac's fault itself. A filter makes its
  element hold its fixed-position children: Docs places those by script and they stayed put.
