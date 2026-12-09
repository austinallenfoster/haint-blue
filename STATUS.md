# Status

Updated 2026-12-09. Short and current: what's released, verified, open, waiting.

**Before finishing any task, update this file:**
- [ ] Versions: what's on `test/next` and `main`, and whether CI is green.
- [ ] Verified: what's now known to work, and how (Austin's Macs, CI, or a local test).
- [ ] Open: new blockers or gotchas (lasting lessons go in the right `CLAUDE.md` instead).
- [ ] Next: the next 1–3 concrete steps, at the top of "Open".
- [ ] Remove what's done or no longer true.

## Versions

- `main`: **1.66** (official, on R2 `latest/`).
- `test/next`: **1.81.14** (pushed 2026-12-09; CI running): report #1. Docs' pages take the
  look on their parts (body's children), not as one filter over the whole window, as Word's
  pages always have (add-on 2.11). New check: `tests/look-tabs.py` in look-real (Austin's
  test document, focus off with the tabs panel open: the look in parts, one load, File menu
  and Docs' fixed parts where they are without the look, Dark dark). The Mac's fault itself
  doesn't happen in CI, so only his 11" can say it's fixed.
  1.81.13 (CI green: both VMs, both installers; look-real green; Writer lab
  green with its Switch-to check corrected on `writer-dev`, landed without a rerun; test
  release): QA's review of 1.81.7–1.81.12. Writer's ghost hands the keys back to the page on
  "Switch to…" and when Writer's screen shows with it focused; one ghost at a time; its card
  reads the toolbars' state in the background. The shutdown close leaves LibreOffice's
  Document Recovery alone (closing it meant "Discard"; the close waited 15 s), and logs counts,
  not names. Report logs: names with apostrophes or colons taken out whole. No AI: the
  catch-alls only in toolbars and menu bars (add-on 2.10). Tests: VM types on Writer's screen,
  catches a stall with LibreOffice's stacks, restarts from Docs' screen; Writer lab: Switch
  to… then typing, Dark chosen with Docs showing, the recovery at shutdown, the close with
  Docs showing.
  1.81.12 (CI green after a rerun of the migrate VM, which first stalled
  typing into Writer through its pipe with Docs' screen showing, the known stall below; Writer
  lab and look-real green; test release): Writer's ghost stays on Writer's screen (Austin, 1.81.11: it went onto Word's and
  Docs' screens, Writer's had none; it moves only while Writer's screen shows, unseen and
  unclickable until placed; a stray one goes back; Writer's tab bar opens only on Writer's
  screen); no AI: Gemini's places in Docs and Copilot's in Word hidden, Docs' Gemini requests
  blocked (add-on 2.9); in Dark the window's own scrollbar dark (Word's home page).
  1.81.11 (CI green, Writer lab and look-real green; test release; Austin: "the dark mode works
  with the haint blue colors. Looks very nice."): Austin's last three for 2.0. Two looks, Paper and Dark (Color gone; a Mac on Color
  gets Paper); Dark is Paper light for dark (Docs and Word: grays and Haint Blue only, add-on
  2.8); in Dark the screen around the apps goes dark (sway's background and edges) and so do
  the startup and shut-down screens (each look's picture from carrel-boot-screen; the shut-down
  screen follows a change at once through sway's new `startup_cover picture`, the startup ones
  from the next start); the startup progress in dark colors; Writer's ghost opens in its corner
  (it showed in the middle for a second first). 1.81.10 (CI green, test release): the lid sleeps when closed just after a wake (logind's hold-off 5 s, not 30; takes
  effect at the next restart after the update). 1.81.9 (CI green, Writer lab green): the open Writer follows the panel's look and focus mode (Austin on the 11", 1.81.8:
  Dark to Paper changed Docs and Word, Writer only at its next start); no forced GTK theme.
  1.81.8 (CI green, confirmed on Austin's Mac but for that; Writer lab green with two fixes to the lab itself, run on
  `writer-dev` and landed here without a rerun: its own profile for the pasted-text
  conversion, a bar that really takes the top 22 px): Writer's ghost's label on Debian 13's sway (a popup there: sway 1.10 clips a
  window's subsurfaces to its size). 1.81.7 (test release; main CI and look-real green; Writer lab: the
  label didn't show, and its tab and toolbar checks met a recovery window the dark picture
  left): QA's review of 1.81.2–1.81.6. Writer's ghost rebuilt to match the Docs/Word ghost
  (rows, hints, switch, card, instant label, second click closes, focus back only if the
  ghost has it); Dark shows all of Writer's text light; Dark in Word fills what its frame
  doesn't cover (add-on 2.7); the shutdown close bounded by a thread (15 s even with
  LibreOffice frozen) and closes Writer's dialogs if one blocks it; reports leave out
  document names and the session's log, keep a draft, and one stuck report doesn't hold up
  the rest; the report service requires its KV limits.
  1.81.6 (CI green, Writer lab green, test release): Writer's Dark page, second try: LibreOffice 26.x also keeps the page white in dark
  colors unless `Appearance/UseOnlyWhiteDocBackground` is off (its default is on).
  1.81.5 (test release; main CI green: both VMs, both installers; Writer lab: the setting
  reads back 2, the page still white): the dark setting where LibreOffice 25.2+ reads it.
  1.81.4 (test release; Writer lab failed on that, the rest below): Dark, a third look (Docs,
  Word, Writer; the warm tint stays on); "Report a problem" in the panel (kept on the Mac,
  sent when online; add-on 2.6).
  1.81.3 (CI green, test release): 2.0's first batch: the panel closes when you click away or switch
  apps; the keyholder's terminal follows across apps until `exit`; a brightness meter in the
  bar (the sun and the volume's meter); Writer's ghost bottom right, with Focus mode switching
  live. New dependency: `python3-gi-cairo`.
  1.81.2 (CI green, test release; confirmed on Austin's Macs): Writer saved before every
  shutdown. Versions are 1.81.x until 2.0. `main` waits: Austin wants everything released
  together as 2.0 after testing the small things.

## Verified

- On Austin's 11" (1.81.13, 2026-12-09): a report from the panel reached the reports repo as
  issue #1 two seconds after it was written (the Worker with `LIMITS`); no document names in
  its logs.
- In CI (1.81.13): both VMs: typed on Writer's screen, then the panel's Restart from Docs'
  screen: the named and the untitled documents saved. Writer lab (Debian 13, sway 1.10,
  LibreOffice 26.8.3): with the ghost's card open sway's focus is the ghost; "Switch to
  Microsoft Word", then back: the focus is the document (read from sway: a virtual keyboard
  types nothing into GTK windows in a headless sway, there or here, so the first lab run's
  typing check failed for that, not the fix). Dark chosen with Docs' screen showing: Writer's
  page dark (10%) when its screen shows. After a crash, Writer behind Docs: the close returns
  at once (0 s), the recovery window stays, and the next start offers the recovery again. The
  close with Docs showing: both documents saved, LibreOffice exits 0. look-real green.
- Locally (1.81.13): the same Switch-to flow in headless sway 1.9 with a real click and
  1.81.12's ghost as the control: back on Writer's screen the focus was the ghost; with
  1.81.13's, the document.
- Locally (1.81.13; sway 1.9 headless, GTK on Python 3.12): the ghost focused (as by a click),
  Writer's screen left and shown again: the document has the keys; `back_to_writing()` (as
  "Switch to…" calls it): the document; with a floating LibreOffice window up: that window; a
  second ghost started: the first goes, one left. The close's recovery check and dialog closing
  against sample window lists (recovery alone: nothing closed). `report-test.py`: names with an
  apostrophe or a colon taken out whole. `look-test.sh`: No AI hides Gemini and Copilot, not
  a tab named "Gemini notes" or a spelling suggestion "Gemini".
- Locally (1.81.12): Writer's ghost in headless sway 1.9: 1.81.11's, started with Docs'
  screen showing, ended on Docs' screen; 1.81.12's stays on Writer's (unseen on Docs'), is in
  its corner when Writer's shows, stays there through an output change while Word's shows, and
  one moved onto Word's by hand goes back at the next switch; started with Writer's showing,
  filmed: never in the middle. `look-test.sh`: Gemini's places hidden in Docs (Paper and Dark),
  Copilot's in Word, other buttons and the page left; the add-on loads with its new network
  rule (the sign-in case).
- In CI (1.81.11): main CI green (both VMs, both installers; sway built with the new
  `startup_cover picture`). Both VMs: Dark chosen in the panel after sway started, then the
  shut-down screen is the logo on dark gray; the startup progress in its dark colors.
  look-real, on real Docs and Word in Dark: 0.00% of the screen in a colour other than gray
  or Haint Blue (Docs' page 13% bright, Word's 19%, no white). Writer lab: the ghost, started
  again while filmed (50 frames), never in the middle, in its corner at the end.
- Locally (1.81.11): the add-on's Dark in headless Chrome, read back pixel by pixel: white
  #1f1f1f, black #d1d1d1, Docs' link blue #6c94a0, its selection blue #354c52, red #979797,
  green #8b8b8b (Paper: #ffffff, #141414, #457989, #b0cfd7, #616161, #717171); a page
  shorter than the window dark to the bottom; `look-test.sh` all ok. `carrel-paper` in headless
  sway 1.9: the background goes from the paper logo page to the dark one and back (Color reads
  as Paper), once per change. The sway patch applies to sway 1.10.1 (`patch -F0`; CI builds
  it). carrel-splash picks `logo-screen-dark.rgb` only for "dark" with the picture there
  (compiled with -Werror). Writer's ghost filmed starting in headless sway 1.9: in the middle
  for 7 frames, then the corner, without carrel-panel-place's rule; in the corner from its
  first frame with it.
- In CI (1.81.10): main CI green; both VMs read logind's `HoldoffTimeoutUSec` as 5 s.
- In CI (1.81.9): main CI green (both VMs, both installers).
- In CI (1.81.9, Writer lab, LibreOffice 26.8.3): the open Writer follows the panel's look
  (its page 100% bright in Paper, 10% in Dark, 100% in Paper again) and focus mode (off: the
  toolbars, no ghost; on: no toolbars, the ghost back).
- On Austin's 11" (1.81.8, 2026-12-08): "everything works except" Writer not following a
  change of look while open (fixed in 1.81.9).
- Locally (1.81.9; LibreOffice 24.2): focus mode off from the panel with Writer open brings
  its toolbars at once. The look's live change can't be seen here: 24.2 lacks 26.8's
  ChangeTheme behaviour; the Writer lab (26.8) checks it.
- In CI (1.81.8, Writer lab on Debian 13: sway 1.10, LibreOffice 26.8.3, real clicks from a
  wlrctl pointer): hovering Writer's ghost shows its label beside it at once; a click opens the
  card above it, a second click closes it; its Focus mode row brings the toolbars back; the
  bar takes the top 22 px and two documents sit below the tab bar. Main CI: both VMs, both
  installer routes.
- In CI (1.81.7): both VMs: the panel stays open, then closes on a switch (now checked open
  just before it); "LibreOffice closed cleanly" read with the recovery pattern that can match;
  both installer routes. look-real, on the real apps: Dark on Docs (the page's middle 13% bright, 99%
  in Color) and on Word's viewer (19%, no white: 0.0% of the screen near white). Writer lab
  (Debian 13, LibreOffice 26.8.3): text set in black shows light in Dark; the ghost's card
  opens on a real click and a second click closes it; Format > Character and Save As open at
  the shutdown: saved, LibreOffice exits by itself in 1 s; the VM test's new recovery pattern
  finds nothing after a clean close and finds the document after SIGTERM.
- Locally (1.81.7; sway 1.9 headless, LibreOffice 24.2, GTK 3.24 on Python 3.12, a wlrctl
  virtual pointer): Writer's ghost hovered (the label beside it, at once), clicked (the card:
  Focus mode with its switch and hint, All documents, the other apps from a stand-in
  /api/apps), a second click closes it, Focus mode picked (the toolbars back, focus on the
  page), All documents picked (LibreOffice's Open dialog in Writing, holding the focus).
  Dark with text set in black: light on the dark page. The shutdown close: Format >
  Character open (closed through sway, LibreOffice exits 0 in ~1 s), Save As open (the same),
  LibreOffice SIGSTOPped (gives up at 15 s). Reports: names out, draft kept, stuck report
  skipped (`report-test.py`); the Worker refuses without LIMITS (`test.mjs`). `look-test.sh`:
  Dark behind Word's frame, Paper unchanged.
- Locally (1.81.4): the add-on's dark look in headless Chrome (`look-test.sh`, a dark case);
  Writer's dark look by screenshot (LibreOffice 24.2: dark menus, bars and page, light text);
  the panel's Report a problem page and three looks rendered; reports kept, sent when online,
  oldest first, refused ones set aside (`report-test.py`); the report service with a stand-in
  GitHub (`tools/report-worker/test.mjs`: an issue each, no mentions, 10 a day per Mac).

- In CI (1.81.6, Writer lab, Debian 13's LibreOffice 26.8.3): Dark reads back
  `ApplicationAppearance` 2 and `UseOnlyWhiteDocBackground` false; the dark picture's page is
  10% bright (dark bars, dark page), Color's 100%. 1.81.4's and 1.81.5's were white (100%).
  `tests/ci-apt.sh` (1.81.5's run): two jobs' first apt try stalled and was cut at ~8 min; the
  second took 3–5 min.

- In CI (1.81.3): both VMs (the panel closes on a switch to another app's screen; the
  keyholder's terminal is sticky) and both installer routes; Writer lab: the ghost's place
  and its live Focus mode switch. (The USB installer job sat ~50 min in its tool-install step,
  on GitHub's side, then passed.)

- On the 2017 13" Air (1.74): starts in about 3 s, no long Apple logo (stale "Mac OS X"
  start entries removed). Startup splash, backlight and installer screen good since
  1.64–1.66.
- On both Airs (1.74, once the new add-on runs): focus mode clicks land where clicked,
  scrolling works; the ghost's menu (Home in Docs and Word, switching between them, focus
  off) works.
- On both Airs (1.77): Word opens from the ghost menu and after a long-press power-off; the
  first start after the update ran add-on 2.3 (no click offset); the tour didn't come back.
  Writer opens on the 2017.
- In CI (1.80, `look-real`): on real Google Docs the first-run tour shows once, three cards,
  and goes; the add-on update test (from main's add-on, Playwright's Chromium) passes all
  cases: the first start after the upgrade runs only the new add-on, with no reload.
- In CI (1.80): both VMs and both installer routes pass; the Writer lab passes (1.79).
- In CI (1.77): both VMs install add-on 2.3 for Docs and Word.
- In CI (1.76): in both VMs (fresh, and updated from the 1.4 script), Writer opens on its
  own screen from the ghost menu's switch (the panel's `/api/switch`), and `carrel-app`
  started outside the session refuses.
- In CI (1.74): the pretend-Mac install removes the seeded "Mac OS X" entries (0080, 0081),
  sets the startup disk and mutes the chime; the first start keeps it that way.
- Locally (sway 1.9 headless, LibreOffice 24.2, GTK on Python 3.12): the panel stays open
  when opened, closes on focus moving to another window or screen (sway's events), the
  welcome stays; Writer's ghost sits 18 px from the bottom right on Writer's screen, the page
  keeps the focus, and its switch shows and hides the toolbars, ruler and status bar live;
  the bar's brightness meter (sound-test.py).
- On Austin's Macs (1.81.2, 2026-12-08): "all worked" (the save before Restart and Shut down).
- In CI (1.81.2): in both VMs, typed into a named and an untitled Writer document (unsaved),
  then the panel's Restart (through logind): after the restart both are saved (the untitled
  one into Writing) and no recovery is pending. Writer lab: the close saves both, LibreOffice
  exits 0, no recovery window next time; the control (SIGTERM alone) brings it.
- On the 11" (1.81.1): a Writer crash with Docs showing: nothing flashed, the recovery window
  waited on Writer's screen (sway's rule caught it: no "off Writer" log line). A power cut
  brought no lock question.
- Locally (sway 1.9 headless, LibreOffice 24.2, 1.81.2's scripts): typed into a named and an
  untitled document, `carrel-writer-close` saved both (the untitled one as "Untitled <date>
  <time>.docx" in Writing) and LibreOffice exited on its own (status 0) in 0.6 s; no recovery
  window at the next start; the control (SIGTERM alone) brings it. LibreOffice's pipe is a
  file in /tmp, reachable from outside Writer's network space (`unshare --net`).
- In CI (1.81.1): Writer lab: with empty lock files, the document opens, editable, no
  question; `UseDocumentOOoLockFile` reads back false. `look-real`: QA's control (an update
  5 s after a start switches in) and the mid-session case. Main CI: both VMs, both installers.
- Locally (sway 1.9 headless, LibreOffice 24.2): with empty lock files (a power cut), 1.81's
  Writer stops on LibreOffice's "another instance" question (`soffice` window) and never opens
  the document; 1.81.1's opens it, editable, no question (the Writer lab's new case).
- Locally, `addon-update-e2e.py`: all cases pass, with case 2's profile started once first
  and QA's control (an update 5 s after a start switches in, reloads once).
- In CI (1.81): Writer lab (Debian 13, sway headless): after a crash with another screen
  showing, the recovery window (`soffice`) opens on Writer's screen and stays, and the other
  screen keeps showing. `look-real`: the mid-session update case passes (no reload); the tour
  shows once on real Docs. Main CI: both VMs, both installer routes.
- Locally (sway 1.9 headless, LibreOffice 24.2 with gtk3): after a crash, LibreOffice's
  recovery window is app id `soffice`, floating, on whatever screen shows; with 1.81's rule
  it opens on Writer's screen and stays (16 samples, same window); the lab's crash case fails
  with the old rule. In 1.80 the window flickered on Austin's 11" (real hardware).
- Locally, `addon-update-e2e.py` on 2.5: all five cases pass; the new one (an update 3 s after
  opening another document mid-session) fails with 2.4's `bg.js` (reloaded), as QA found.
- Locally, in a real browser (Chrome for Testing 153, headless) under a real force-install
  policy (`tests/addon-update-e2e.py`): the cause of item 2, and its
  fixes. All three cases pass; each fails without its fix.

## Open, in this order

0. **Report #1** (Austin, 1.81.13, the 11", Docs, Dark): "The show tabs and outline button
   opening on docs absolutely wrecks the page when you leave focus mode." His photo (Dark,
   just after focus mode went off, i.e. the reload from /view?rm=minimal to /edit, Tabs &
   outlines open as Docs remembers it): most of the window white; only the tabs panel and the
   top-right buttons dark; no menus or toolbar; the page blank; the title light gray on white
   (filtered text over the unfiltered canvas). So Docs' editor didn't draw; Dark only makes the
   bare canvas show. Causes not told apart: Docs stalling when the editor opens with the tabs
   panel open (fits the scroll freeze, also outside focus mode with tabs in play), or the
   Gemini request block (1.81.12) stopping part of Docs' load. Can't reproduce here (no Docs
   from this workspace; look-real is signed out: no tabs panel). Asked Austin: does it clear
   if he waits; the same in Paper; the same with the tabs panel closed before focus mode.
   Austin: never fixes itself; moving the pointer (no click) turns white areas Haint-Blue as
   if all selected; a reload or closing the tabs panel fixes it (closing still leaves parts
   missing); focus mode again fixes all. So a drawing problem, not loading (the page is there,
   bits come back on a redraw): lead suspect Chrome redrawing Docs' full editor under the
   look's whole-page SVG filter with the tabs panel open; the Gemini block now less likely.
   Austin, more: hovering Docs' scrollbar mends it while the pointer shows, broken again once
   sway hides the pointer; the title bar's parts piled up, the title can't be edited, the
   ghost comes and goes (all fit stale painting); every time: a document in focus mode, focus
   off, the tabs panel opens by itself, then haywire. His test document (public, two tabs):
   https://docs.google.com/document/d/1-Dj6nBYTn94UlgpoX1nPRrCkaLAhZtQwAr_mo9puHsk/edit.
   Not reproduced in CI (`tests/look-tabs.py` on `look-dev`, run 48332998348; Playwright's
   Chromium under xvfb, no GPU, signed out so view-only: no toolbar): at 1366 x 746, focus off
   from the ghost's menu, the tabs panel opens by itself, one page load, no resizes, the root
   never scrolls, ghost and filter present throughout; Dark draws right (0% near white), Paper
   and Color too. So likely the Mac's own drawing (Chromium on its GPU under sway), or the
   signed-in editor. Asked Austin: Paper too? his test document too? and, as keeper, Chromium's
   GPU messages (`sudo journalctl -b -u greetd | grep -iE "gpu|viz|egl|memory|tile"`).
   Austin: only Docs; Word and Writer never. Docs (and its home page, item 4's hover lag) is
   the one app the look filters as one piece (`html { filter }`); Word's pages filter body's
   children apart from its frame. Fix direction if it holds: Docs in parts, as Word (mind:
   a filter on a non-root element holds its fixed-position children).
   Austin: Paper too; his test document too (signed in on the Mac; he set its headings from
   his phone: the top bar took no clicks). CI again (run 48338122647): GPU compositing and
   raster (SwiftShader through ANGLE; chrome://gpu: hardware accelerated), alone and with
   `--force-gpu-mem-available-mb=256` and `=96`, the screen as presented (X capture, not
   Chrome's own fresh frame): Dark, Paper and Color all draw right. Left: the Mac's own stack
   (Intel GPU, Wayland under sway, Debian's Chromium) or the signed-in editor. Next test for
   Austin, as keeper: Chromium without its GPU through Debian's /etc/chromium.d (a file
   adding `--disable-gpu` to CHROMIUM_FLAGS; restart; try; remove it, restart).
   The fix tried, 1.81.14: Docs in parts (`body > * { filter }`, html and body the look's white),
   as Word. On look-dev (runs 48347335205, 48347991377), real Docs signed out: draws right in
   Paper and Dark; the File menu opens at the same place as in Color and takes clicks; Docs'
   fixed parts (`nextChapterBottomFabView`, `kix-scrollbararea`) render where they do in Color
   (Docs sets their top by script and follows the new containing block). Next: Austin on the
   11" with 1.81.14 (and the GPU-off test if still useful).
   Its logs say nothing about Docs:
   a report carries the journal and Writer's log, not the browser's. Austin's idea, not
   started: the report asks before adding a screenshot (preview, off by default; the Worker
   stores it in the private reports repo, which needs the token's Contents: write). Also seen in
   its logs: the name scrubber takes "saved and closed before…" for a document name (two unit
   lines read "Writer saved <a document>"): minor, logs only.
1. **Next:** QA on 1.81.13. QA's notes to
   watch: Docs' Gemini requests blocked on docs.google.com (the list blocks them for Drive
   only): error banners in Docs? Austin on 1.81.12/13: does Docs still stop
   scrolling after focus mode goes off from the ghost? (His report, 1.81.11, both looks: it
   scrolls while the page loads, then neither the trackpad nor the scrollbar moves it, typing
   works; opening Tabs & outlines lets the scrollbar drag; focus mode again fixes it. Like
   something invisible over the page once Docs has loaded, outside focus mode only: likely
   Gemini's bottom bar, `.kixWizBarkickWrapper`, which 1.81.12 hides. look-real, on a public
   document signed out (no Gemini, no tabs): the wheel scrolls in focus mode and just after it
   goes off, in Dark and Paper, run on `look-dev`.) Which version showed Writer's ghost on
   Docs' screen after his ghost-menu focus off and on (1.81.11's bug)? Austin: in Docs, focus
   mode on, Dark: is the gray beside the page dark now (on 1.81.10 it stayed light: his
   photos)? Then on 1.81.12: Writer's ghost only on Writer's screen (switch apps,
   focus mode on from the panel over Docs, a wake); no Gemini in Docs (its bottom bar, buttons,
   menus) or Copilot in Word; Word's home page scrollbar dark in Dark.
   Earlier: Austin on a Mac with 1.81.11, after the update and a restart: the panel shows Paper and Dark only, ⌘⌥E switches
   them; Dark in Docs, Word and Writer (grays, Haint Blue links and selections); the
   background behind the apps dark; Shut down or Restart in Dark: the logo on dark gray going
   down and coming up (from the splash on); Writer's ghost straight in its corner at Writer's
   first open. Then QA, then Austin's okay to merge 2.0. Austin (2026-12-09): "Those two
   changes would make this ready to release". Known, not done: Plymouth's theme (Macs with
   gmux only) stays on paper (it lives in the startup image); pictures inside a document show
   as negatives in Dark (as before; Docs draws its page as one picture).
   Also 1.81.10 on the 11", after the update and a restart: close the lid a few seconds after
   a wake: asleep within 5 s (the Apple logo goes dark). Austin: "Click to wake is fine for
   now as long as the 5 second sleeping works" (lid-open wake parked, under Later).
   Reports: `LIMITS` bound (KV namespace `haint-blue-reports`, Standard; 2026-12-09); Austin
   pasted the new `worker.js`; the first report arrived (#1, below). A scheduled task ("Haint Blue
   reports summary", every other day at 7:03 Central, from 2026-12-11) reads new reports
   (read-only) and sends Austin a summary. The reports
   repo (`austinallenfoster/haint-blue-reports`, empty so far) reads through `gh api` (REST;
   GraphQL is refused here). Issues are opened as Austin (his token), so GitHub doesn't email
   him about them unless "Include your own updates" is on. Austin: tell him what the bugs are
   before starting any work on them. Then Austin on the Macs: Dark in all three apps (Writer's after it reopens); a
   report, online and offline (it goes once back on Wi-Fi). And 1.81.3's: the panel closes
   on a click outside it and on ⌘-Tab; the terminal follows across apps; the brightness keys
   show the sun and a meter; Writer's ghost bottom right (in focus mode), its Focus mode
   switch live, and lifted over the status bar while it shows; Writer's ghost now as Docs' (hover,
  card, second click, Escape and arrows). The report service is set up (Worker deployed with
  `REPO` and `GITHUB_TOKEN`; `LIMITS` bound). On a Mac: Dark in Word, not
  in focus mode (the top page around Word's frame), and a sent report's logs (no document
  names; QA asked what the journal brings in). Then QA on 1.81.7.
2. **CI to watch:**
   - The runners' package installs stalled 30–40 min on Ubuntu's mirrors (1.81.3's
     USB installer job, 1.81.4's VM jobs). 1.81.5 bounds each try in `tests/ci-apt.sh` (7–8
     min, then retry); its log says how long the install took.
   - Typing into Writer through its pipe in the VM test stalled twice: 1.81.2's first run
     (fresh VM) and 1.81.12's migrate VM, both with Docs' screen showing. 1.81.12's evidence:
     the second new document's window was there ("Untitled 2" on Writer's screen), but
     `loadComponentFromURL` never returned (75 s). Cause not known (QA: no stall in 11 runs on
     sway 1.9/LO 24.2 with Docs showing). 1.81.13's test types on Writer's screen; on a stall it
     saves LibreOffice's stacks (eu-stack, the kernel's) and whether the call returns once
     Writer's screen shows again; then it restarts from Docs' screen. The shutdown close opens
     no windows (saves only; capped at 15 s, and recovery catches it).
3. **The first-run tour once in total**: the panel keeps the mark (`/api/tour`, `tour` in
   `/api/look`); 2.3 never showed it (`bg.js` dropped `tour`), fixed in 2.4; on real Docs in
   `look-real` since 1.80; `tests/addon-bg-test.js` now checks the replies offline. Not yet
   seen on a Mac by someone new (Austin has seen it).
4. **Hover highlights lag on Docs' home page** (Word's are fine). The test planned (does it
   go away in Color?) can't be done since Color went (1.81.11). Likely the looks' full-page
   filter on a page of thumbnails; if Austin still sees it, give Docs' home page a lighter look.
- Not yet ruled out: stale profile locks after a long-press power-off (Chromium's
  `SingletonLock`). LibreOffice takes over its own well-formed leftover locks, not empty
  ones (what a power cut leaves): handled in 1.81.1.
- Austin's two Macs only (1.80 → 1.81, QA note): if add-on 2.5 arrived mid-session with every
  app page under a minute old, 2.4 switched itself and 2.5 reloaded nothing: the page kept
  2.4's script until the next restart. Customers come from 1.7; nothing to change.

## Waiting on Austin

- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- **Waking on lid open** (Austin, 2026-12-09: click to wake is fine for now). A click or
  key wakes it (s2idle; `/proc/acpi/wakeup`'s XHC1 and LID0 enabled). Opening the lid
  can't, in s2idle, on the 11" (kernel 6.12.118): with `/sys/power/pm_debug_messages` on, a
  17 s sleep with the lid opened partway through logged a single SCI wake (IRQ 9, "ACPI non-EC GPE wakeup": the
  click's USB PME, gpe6D). The EC's GPE (0x4e) is armed for wake in s2idle (ec.c
  `acpi_ec_set_gpe_wake_mask`, `ec_no_wakeup` off by default), and any SCI while asleep
  logs "Triggering wakeup from IRQ 9" then "ACPI EC GPE status set" or "Rearming ACPI SCI
  for wakeup" (sleep.c `acpi_s2idle_wake`, 6.12): none. So Apple's controller sends no lid
  event while the Mac is in s2idle; nothing on our side can catch it. The way left is deep
  sleep (S3, what macOS uses). 1.1 chose s2idle on reports that MacBooks wake from S3 only
  with the power button (`grub.d/carrel.cfg`); reports on 2013–2015 Airs (Launchpad
  1483054, 1559882) have the lid waking them from S3, but resuming at once after a close
  unless XHC1 wake is off (then no click or key wake). Untested: whether the 11" wakes on
  lid open from S3 (`echo deep > /sys/power/mem_sleep`, until the next restart; then with
  `echo XHC1 > /proc/acpi/wakeup`) and resumes cleanly (screen, brightness, trackpad, Wi-Fi).

- **CI speed-ups** (QA, measured on run 47700101035: push to results ~20 min; the long pole is
  `iso-test usb`, 13.5 min, mostly fixed sleeps). When Austin says go: end each wait as soon
  as the screen shows what it waits for, keeping each current maximum as the deadline; change
  no check, film, screenshot or pass/fail rule. (1) iso-test first start: a test-only
  journald drop-in (`/etc/systemd/journald.conf.d/90-ci.conf`, `SyncIntervalSec=5s`, written
  with `debugfs -w` before firstboot; say so in the report); replace `sleep 70` + `sleep 80`
  with a poll for the top bar (the #1C1B19 row), deadline 150 s, keep 5-first-start.png, then
  hold at least 60 s and past any delayed first-start service, then ~15 s. (2) Boot-menu
  start: `sleep 90` before 8-started-from-menu -> the same poll, deadline 90 s. (3) Installer
  start: poll for the erase question instead of `sleep 25/8/92`, deadline 125 s. (4) vm-test:
  the same for fixed sleeps that wait on something checkable. Report per-job times
  before/after from three runs.

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branches `test/installer` and `hold/addon-2.3` on GitHub.
