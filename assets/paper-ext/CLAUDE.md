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
- Never one filter over a whole Docs document page (`html { filter }`): on the Macs (Chromium on
  their graphics chip, under sway) Docs' full editor came out half drawn after focus mode went
  off, both looks (report #1, 1.81.13). Docs' document page takes the look on body's children
  (1.81.14); cc can't clip a url() filter's surface tightly (`HasFilterThatMovesPixels`), so keep
  the visible filtered parts few. A filter makes its element the containing block and stacking
  context of everything inside (only the root is exempt): 1.81.14 left Docs' toolbar unclickable
  right of the zoom list on the 11" (a later part painted over it) and would move pop-ups kept
  in empty static wrappers. Since 1.81.15: empty static wrappers hand the look to their children
  (`data-haint-parts`, marked by script and a MutationObserver; checked again every time, never
  kept: 1.81.15 kept the mark, and Docs' writing area, empty for a moment as it loaded, stayed
  unfiltered, bright in Dark; and 1.81.15–1.81.18 cleared only the outer mark of nested wrappers
  once they filled, so the inner one's children were filtered inside a filtered part: Dark twice,
  light grey, reports #2, #3, #5, #8. Now a non-wrapper clears every mark inside it and the
  selector is anchored to chains from body: `look-test.sh`'s `nested-dark-*` cases), `#docs-chrome` is lifted (only raised if Docs ever positions it)
  (`position: relative; z-index: 1`), html and body take the look's colours (white, the focus
  desk) directly, and Docs' home page and every other docs.google.com page keep `html { filter }`
  (never Word's frame handling: a big frame there flipped it). CI's Chromium is signed out (no
  toolbar row) and draws either way right: `tests/look-tabs.py` (a click grid over
  `#docs-chrome`, pop-ups against Color) and `look-test.sh`'s parts cases check what CI can.
- The keyholder's probe, for Austin's testing on a Mac: `sudo touch /var/lib/carrel/look-probe`
  (the panel says `probe`), then Alt+click anywhere in Docs or Word shows what's there (element,
  ancestors, its part's position, z-index and filter) and holds the click back; `sudo rm` it
  after. Temporary (QA, 1.81.14): take it out once the toolbar is confirmed.
- The look's colour from the first frame (1.81.21, QA on 1.81.20: one white frame opening a
  document from Docs' home page in Dark; with focus mode on, look.js hopped /edit to the minimal
  editor without colouring it). `bg.js` registers `pre/<look>.css` (and `pre/<look>-desk.css` on
  Docs' document pages with focus on) with `chrome.scripting.registerContentScripts`: content
  script CSS goes in before anything of a page is built or shown. Only top pages, plus every
  frame of `*.officeapps.live.com` (where look.js draws its look). The files colour html and body
  only until look.js marks html (`data-haint-look`), in the same task as its own style: left on,
  a page under one filter (Docs' home page) filters the colour again (#bdbdbd in Dark). Never in
  the manifest (a fixed colour is wrong for the other look). Registered scripts survive browser
  restarts but not an add-on update or reload: the last look is kept in `storage.local`
  (`preLook`) and registered again as the add-on starts. A new pre-paint file goes in
  `static.sh`'s signed-add-on check by itself (`pre/*.css`). Match patterns match the query too
  (`GURL::PathForRequest`). `tests/look-film.py` films it on real Docs in CI at 60 fps, CPU
  slowed 4x (2.16 as the control: 19 white frames from a document into another; 2.17 none). From
  Google's sign-in page (another origin) into a document, 2.17 still showed 19 white frames:
  very likely the browser's own background between two renderers (QA: find where Chromium paints
  it, in its source, before any browser-level change). Reported there, not failed. The film's V
  experiments (1.81.23, CI): a real mouse click: no white (cross-origin paint holding needs user
  activation; the film's script navigation has none); the sign-in page's html/body #1f1f1f first:
  no white, the run turns #1f1f1f (the old page's background colour is carried over); the
  browser's dark mode: no white, a lighter grey run instead.
- Html and body's colour on a Docs document page has one owner at a time (2.19, QA's T and U on
  1.81.22): the pre-paint file until look.js marks html, then look.js's `paint(look, bg)` alone
  (bg from `pageBg`: the desk while focus mode is wanted here, else the look's white); focus mode's
  style reads it from `--haint-page`. 2.18 had the look's style give white and focus mode's style
  (which waits for `#docs-editor`) the desk: the minimal editor went desk → white → desk. Before a
  hop between /edit and the minimal editor, `hold(look, bg)` keeps the whole look on the page left
  behind (2.18 swapped it for the colour alone: a drawn /edit page showed Docs unfiltered until the
  next page came; and the hop out had no hold at all), in the colour the next page starts in (the
  desk while focus is on: bg.js picks the pre-paint file by focus alone, so /edit with the toolbar
  shown starts in the desk and turns white at the mark: accepted, QA). Docs' writing area
  (`.kix-appview-editor`, `#docs-editor`, its container) takes the desk with it: in the look's style
  whenever bg is the desk, and in the `-desk` pre-paint files before the mark (2.20; 1.81.23's film:
  Docs drew its own grey there, 49 frames, until focus mode's style came at the next check).
  `look-test.sh` `desk-*` (html's colour over time, the writing area's just after Docs draws it).
  If look.js never runs on a page (Q), the pre file stays: Dark's colours behind unfiltered UI
  (QA, X: acceptable; the start-pages journal line shows it).
- Docs' wrappers: the observer starts again (body plus the wrappers still marked) whenever a
  pass unmarks one: an observer can't let go of one element, and 2.16 ran a pass, with a forced
  layout, on every change inside Docs' filled writing area (`look-test.sh` `busy-writing`). The
  first change after a frame gets a pass at once (marked before it's drawn, even when Docs adds
  a wrapper in its own animation step); more in the same frame, one pass at the next frame's
  `requestAnimationFrame`.
- Layout snapshots (1.81.16): a Docs document page sends its layout (boxes and element names,
  never words; what's at the toolbar's middle, `covered` if it isn't the toolbar's) 3 s and
  10 s after it starts; the panel keeps the last six in memory and a report carries them. For
  signed-in faults CI can't see. A synthetic `resize` doesn't re-lay Docs out (Closure's
  ViewportSizeMonitor drops same-size events: QA): fix layout with CSS, not by poking Docs.
- 10 s after a browser's start, `bg.js` notes through the panel (`/api/addon-note`,
  `start-pages`) how many app pages are open and which run none of its script: CI's update test
  twice found the page a browser opened at its start with no add-on script (1.81.19's first run,
  Chrome 159; 1.81.21's second; never locally on 158). QA (Q): find out from these lines before
  changing more. The update test prints the notes when a case fails.
- The worker reports its own state through the panel (`/api/addon-note`, event `worker`; QA, AD
  on 1.81.24): `carrel-panel: look add-on <v> worker: …` lines. Its first start in a browser
  session, onStartup firing (or not within 10 s), each pre-paint registration's result with the
  ids `getRegisteredContentScripts` then gives or Chrome's error (once per worker; a success that
  changes nothing only in a session's first minutes), and for 3 minutes after the session's first
  start every main-frame navigation: host and path shape (path and query keys only on
  docs.google.com, accounts.google.com and www.google.com, segments with digits or longer than 24
  characters becoming `*`, `rm=` kept; every other host is `host/...`: a letters-only part there can
  be a name, QA's AE), transition and qualifiers, which pre-paint
  file the page it commits to gets, ms start→commit→complete. Never ids, titles or query values
  (`addon-bg-test.js` checks). Notes queue and retry ~30 s (the panel can be late at power-on);
  the start note runs from onStartup or, if that never comes, from the session's first start. The
  panel takes 400 worker lines a run. In the same window look.js's start-of-page probe adds one
  `probe tab N: edit|minimal: …` line per Docs document page load (QA, AD on 1.81.26): the
  pre-paint file in at document_start (`--haint-pre` in each pre file), html's colour, ms to the
  first frame, the mark, the filter on body's parts and Docs' content, and the first frame where
  one of 5 points would show light in Dark (element shapes, marked or not, filtered or not). `vm-test.sh`'s `check_addon_worker` reads them on the real
  image.
- Opening a document with focus mode on is one navigation (2.25, QA's AD on 1.81.28: ~380 ms of
  featureless white on the 11", Docs' home page → a document, Dark). Verified in Chromium 156's source:
  RenderDocument is on for every frame, so each committed page gets a new view, which shows the page
  before it until its own first frame (`RenderFrameHostManager::CommitPending` →
  `TakeFallbackContentFrom`, same-origin paint holding, 4 s cap). A page replaced before its first
  frame hands on only its own empty frame sink (`DelegatedFrameHost::TakeFallbackContentFrom` takes the
  old view's primary when its fallback is another frame sink's), so the next view shows nothing but
  the background colour copied down the chain (`CopyBackgroundColorIfPresentFrom`): the first page's
  root background as Blink reports it (`LocalFrameView::DocumentBackgroundColor`, before any CSS
  filter). On Docs' home page and Google's sign-in page that's white, which Dark's one filter on html
  shows dark: the white, and V's carried-over colour. `bg.js` (`docRules`) redirects /edit with a
  session rule (an internal 307 at onBeforeRequest, `WebRequestProxyingURLLoaderFactory`; /edit never
  commits) to the address `docsGo` hops to; the redirect drops the #fragment unless the rule carries
  it (`copy_fragment=false`), so it does. `tests/docs-open-test.py` films it on a stand-in Docs (2.24:
  ~830 ms of white; 2.25: none). A dark default for app windows exists only as the browser's colour
  mode (`ContentsWebView` → `kColorWebContentsBackground`), and a page's own colour wins over it
  (`GetBackgroundColor`): it can't cover this; only a page with no colour yet (a new window's first
  page) would show it.
- H, the hover-lag baseline (2.26, QA on 1.81.29; temporary: out in the cleanup version with the
  probes). The panel's `hover` (`/var/lib/carrel/hover-test`: off, none, a); look.js takes it from a
  home page's first answer. `off` on Docs' home page: `leaveAlone` (no look, no-AI, tidy or focus
  style, no ghost, no checks; html marked `off` so the pre-paint file steps aside); `none`: no look
  filter there (`lookFilterCss`); `a`: as now. On Docs' and Word's home pages, while the pointer moved
  in the last 5 s, a rAF loop (stopped when idle) and two PerformanceObservers (`event` at 16 ms for
  pointerover/mouseover; `long-animation-frame`) make one line per 5 s, 30 a page: `hover <docs|word>
  <mode>: raf n p50 p95 max >33 k | event n p50 p95 max | loaf n style+layout ms script ms | look
  html|parts|none` (the last field answers QA: Word's home page takes one filter on html unless a
  frame over 300 x 300 is there when the look goes in: `bigFrame`). bg.js relays (`event: "hover"`),
  the panel logs `carrel-panel: look add-on <v> hover …`. `look-test.sh` `hover-*`.
  2.27 (QA on 1.81.30: Austin's first run measured `a` throughout, though he set the file three
  times; the page took the mode once and nothing showed it): the panel's stamp ends `/hover-<mode>`
  while the file sets it (`hoverSet`), so a change wakes bg.js's held ask and the pages hear at once;
  a home page whose mode differs from an answer's reloads once (`haintHoverReload` in
  sessionStorage: not again into the same mode within 30 s, so flipping answers can't loop); a page
  left alone (`off`) still asks every 2 s, for the mode only (a message, nothing on the page: the
  worker may have slept). While the file sets the mode, Docs' and Word's home pages show
  `Hover test: <mode>` at the top left (top layer, plain colours, no pointer events), and each sends
  `hover <docs|word> <mode>: page start | look html|parts|none` as it starts. `look-test.sh`
  `follow-*`, `panel-look-test.py`.
- One focus setting, the panel's (2.26, Austin's decision, QA's AQ on 1.81.29: a ghost's choice per
  tab outlived the panel's and the next document opened with menus while the panel said on). Every
  ghost always shows and writes it (`{q: "focus"}` → bg.js → POST `/api/look {focus}`); bg.js applies
  the answer (pre-paint, the redirect) before the page hears back and tells the other pages; the
  freshest answer wins (`settled`: an ask counts from when it was sent, a write's answer and a held
  `?wait=` ask from when they came back), so an older answer can't put the rule back. No
  `haintToolbar`, `toolbarShown` or `excludedTabIds` any more. `addon-bg-test.js`, `look-test.sh`
  `one-*`, `docs-open-test.py` 3 and 6.
- A new document (2.26, QA's AP on 1.81.29): Docs commits it at `/document/(u/N/)create` and swaps
  in `/d/ID/edit` by history (no request: neither the redirect nor a hop saw it; look.js read the
  address once: one filter on html, report #1's bright blocks on the 11"). `/create` is a document
  page from its start (`DOCS`, parts, the desk, `pre-doc`); where a document opens after commit reads
  the address now (`curPath`, `docsPage`); bg.js's `onHistoryStateUpdated` tells the page
  (`{q: "address"}`), which goes to the minimal editor if focus is on (with focus off it is already
  right). A docs.google.com page set up as another kind whose address becomes a document's: one
  replace to it (templates' route unverified, CI is signed out). `look-test.sh` `create-*`,
  `docs-open-test.py` 5.
- The hop at a new document's swap (2.27, QA's AS on 1.81.30: on the 11" it came ~557 ms after
  /create committed, a reload under a writer who may have started typing): a `/create` page that has
  had a trusted keydown, input or pointerdown stays at /edit, in focus mode's style (bars put away,
  the desk), until the focus setting changes (`stay`; a change is someone asking: then the usual
  hop). Docs types into a same-origin frame of its own (its text event target): keys there never
  reach the top window, and focus going in gives the window a blur but no focusin (Chromium, tested
  with Playwright), so that frame's window is watched from the blur, and by a 200 ms check until the
  swap (10 s at most). One worker line per new document, any time (not only the first minutes):
  `create tab N: swap <ms> ms after start, hop|stayed (key|input|pointer)|focus off: stayed` (ms
  from look.js's start, just after commit). `docs-open-test.py` 5 and 7 (real keys, Playwright).
- One hop at a time (2.27, QA's AY on 1.81.30: focus on with a document open started the hop twice
  on the 11", `…rm=minimal` ERR_ABORTED then client_redirect): `docsGo` does nothing while a hop to
  the same address from this page is pending (10 s at most, so a hop that never left can be tried
  again), and it counts once toward `haintHops`. `look-test.sh` `twice`.
- look.js's start-of-page probe sends two lines per page (times, then light), each under 250
  characters (bg.js keeps 280 with "probe tab N: "; element names 32 at most); a canvas, picture,
  frame or video on top is named ("opaque"), never read; filters that aren't the look's count as
  unfiltered; the probe's setup can't stop the look (try/catch). `look-test.sh` `start-*`.
- Updates and an open tab: the downloaded add-on waits for the next start; if it does switch in
  (within a minute of a start), `bg.js` reloads pages still on the old script, so a page never
  runs half one and half the other (`tests/addon-update-e2e.py`). The panel's update says
  "Restart to finish" with "Restart now".
