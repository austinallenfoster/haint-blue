# The look add-on (assets/paper-ext)

An MV3 Chromium extension, force-installed by the browser policy from the panel's local
update URL (`http://127.0.0.1:8099/paper-update.xml`). `@@PORT@@` in the sources becomes
8099 when it's packed. This file is left out of the add-on (`tools/pack-paper.sh`).

- **Any change: raise `"version"` in `manifest.json`.** CI fails otherwise, and installed
  Macs would keep the old add-on.
- Signing: `paper-ext.pem` (id `ehcgponipmpiacffpejjhfacobbbnkoi`) is never in the repo or
  read by tools. CI signs with the `PAPER_EXT_KEY` secret; without it, the committed
  `package/usr/lib/carrel/paper.crx` ships, so on a machine with the key run
  `tools/pack-paper.sh /path/to/paper-ext.pem` and commit `paper.crx` and `paper-update.xml`.
- Every script must parse: `node --check` (static checks it; 1.73 shipped a bg.js that
  didn't, and the add-on did nothing).
- Docs and Word run in separate browser profiles, so `chrome.storage` is per app.
- Chromium applies an add-on update on its next launch, not at once (see `STATUS.md`).
- `look.js` runs in Docs' and Word's pages (isolated world, Trusted Types: never build DOM
  from HTML strings). Its UI (ghost, menu, tour) lives in the page's top layer
  (`popover="manual"`) so the paper filter doesn't gray it.
- Docs focus mode is colours only plus Docs' own minimal editor (`/view?rm=minimal`);
  changing Docs' layout broke clicks and scrolling in 1.66. `docsGo`'s loop guard counts
  only hops nobody asked for.
- Tests: `bash tests/look-test.sh` (fake Docs pages in headless Chrome: focus, layout,
  toggles, the menu, the tour); `tests/look-real.py` runs on real Docs and Word in CI
  (`look-real.yml`) and pushes screenshots to the `look-results` branch.
