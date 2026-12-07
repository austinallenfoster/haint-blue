# Status

Updated 2026-12-07. Keep this short and current: what's released, what's open, what's
waiting on whom.

## Versions

- `main`: **1.66** (official, on R2 `latest/`).
- `test/next`: **1.74** (CI green). Look add-on **2.2**. Don't offer 1.73: its add-on's
  background script didn't parse.

## Verified on Austin's Macs (1.74)

- 2017 13" Air: starts in about 3 s, no long Apple logo (stale "Mac OS X" start entries
  removed). Startup splash, backlight and installer screen good since 1.64–1.66.
- Focus mode: clicks land where clicked, scrolling works, the ghost's menu (Home in Docs
  and Word, switching between Docs and Word, focus off) works, once the new add-on is
  running (see open item 2).

## Open, in this order

1. **Word and Writer stop opening** (both Airs). Most likely the ghost menu's "Switch to…":
   the panel service runs `carrel-switch` from outside the sway session (`runuser` with only
   `SWAYSOCK`). If the app isn't open yet, `carrel-switch` starts `carrel-app` there, which
   can't reach the screen but holds the app's lock (`$XDG_RUNTIME_DIR/carrel-app-<app>.lock`),
   so every later way of opening it does nothing. Fix: have sway run it (`swaymsg exec`), as
   the status bar does. Reproduce first in the VM test (menu switch to an app that isn't
   open; its window must appear), and keep that test. Also rule out stale profile locks
   after a long-press power-off (Chromium's `SingletonLock`, LibreOffice's user-profile
   lock); the 11" showed LibreOffice's crash-recovery dialog after an update restart.
2. **The first start after an update runs the old add-on** (Chromium installs the new one in
   the background and uses it from the next launch; Austin saw 1.66's click offset and the
   old ghost until a second restart; ⌘W reopening Word fixed it on the 11"). Make the new
   add-on take effect on the first start after an update.
3. **The first-run tour once in total**, not once per app (its "seen" mark is in each
   browser profile's add-on storage; opening the ghost menu also marks it seen). Keep the
   mark machine-wide (the panel service).
4. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
   go away with the panel's look set to Color? If so, it's the paper look's full-page
   filter on a page of thumbnails; give Docs' home page a lighter look.

## Waiting on Austin

- The Color-look test for item 4.
- Adding the `PAPER_EXT_KEY` secret (the add-on signing key) to the repo's Actions secrets.
- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Dark mode. Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branch `test/installer` on GitHub (the proxy refused).
