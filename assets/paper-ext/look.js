// Haint Blue's look for Google Docs and Word (and their sign-in pages), asked of the panel
// service every two seconds through the add-on's background part:
//   paper  (the default) grayscale, like e-ink, except whatever the app colors blue (links,
//          selections, its blue buttons), which comes out in Haint Blue; the screen also
//          goes warm (carrel-paper)
//   dark   Paper turned light for dark: light gray words on a dark gray page, Haint Blue
//          where the app uses blue, every other color gray; the screen goes warm too
//   color  as the app comes (no longer offered by the panel since 1.81.11; kept for its tests)
// The look is a color filter over the page (and Word's editor frame), so nothing inside the
// app has to be restyled. ("haint", the old default, is the paper look now.)
// Focus mode: just the page, on a quiet gray desk. In Google Docs that's Docs' own minimal
// editor (see docsGo); in Word the app's menus, toolbars and side panels are hidden. A small
// ghost button at the bottom right opens a menu: focus mode on or off (the panel's one setting,
// for every app: Austin, AQ), all your documents (Docs' or Word's home), and the other writing
// apps. The first time focus
// mode is on, a three-step tour shows the way around (once). It only hides what it finds; if
// the writing area would end up hidden, it leaves the app as it is.
// Nothing here is built from HTML text: Google's signed-in pages only accept elements made
// one by one (their Trusted Types rule), and one string of HTML stopped the whole add-on.
(() => {
  if (window.__haintLook) return;            // injected twice (install, then page load)
  // Which add-on runs in this page (an update that finds its own already here doesn't reload it).
  window.__haintLook = (() => { try { return chrome.runtime.getManifest().version; } catch (e) { return "?"; } })();
  const TOP = window.top === window;
  const HOST = window.__haintHost || location.host;       // (__haint*: tests/look-test.sh)
  const PATH = window.__haintPath || location.pathname;
  // The address now: Docs changes it without a new page (a new document opens at /create, then
  // Docs swaps in /d/ID/edit by history: QA, AP on 1.81.29). PATH is the page's start.
  const curPath = () => window.__haintPath || location.pathname;
  // A Docs document page, from its start: /d/ID/…, or a new document's /create (the same editor,
  // its address swapped by history once Docs has made it: AP).
  const DOCS = HOST === "docs.google.com" && /^\/document\/(u\/\d+\/)?(d\/|create$)/.test(PATH);
  // Docs' home page (the list of documents): the ghost is there too, as on Word's home page;
  // it sets whether documents open in focus mode (the panel's setting, as everywhere: AQ).
  const DOCS_HOME = HOST === "docs.google.com" && /^\/document\/(u\/\d+\/)?$/.test(PATH);
  const WORD_TOP = HOST === "word.cloud.microsoft" || HOST === "onedrive.live.com" || HOST.endsWith(".sharepoint.com");
  const WORD_FRAME = HOST.endsWith(".officeapps.live.com");
  const INK = "#1d1c1a", HAINT = "#7fb6bb", DESK = "#e3e0da";
  const GHOST = "M86 5 C108 5 123 21 122 44 C121 58 119 67 121 79 C125 101 131 124 137 146 C141 161 144 173 147 183 C139 177 131 177 125 185 C117 175 105 175 97 187 C89 177 75 177 65 189 C55 181 41 181 27 189 C19 185 11 185 3 191 C17 172 31 150 41 122 C49 100 53 84 54 71 C55 61 53 54 53 44 C53 21 66 5 86 5 Z";
  const SVGNS = "http://www.w3.org/2000/svg";

  // What focus mode hides, per app. Anything not on the page is simply skipped. On top of
  // these, whatever sits wholly above (or below) the writing area is put away too, so a
  // renamed toolbar doesn't bring focus mode down.
  const FOCUS_HIDE = DOCS ? [
    "#docs-chrome",                                   // title, menus and toolbar
    ".left-sidebar-container", ".navigation-widget", ".navigation-widget-hat",  // outline, tabs
    "#docs-side-toolbar", ".companion-app-switcher-container", "#docs-companion-app-switcher",
    ".docs-companion-app-switcher-container", ".docs-explore-widget", "#docs-explore-widget",
    "#kix-horizontal-ruler", ".kix-horizontal-ruler-container", ".kix-vertical-ruler",
    ".docs-instant-button-bubble", ".docs-instant-docos-entrypoint", "#docs-instant-button-bubble",
  ] : WORD_TOP ? [
    "#O365_NavHeader", "#officeHeader", "#HeaderContainer", "[data-automation-id='officeHeader']",
  ] : WORD_FRAME ? [
    "#RibbonContainer", "#Ribbon", "#ribbon", ".ms-Ribbon", "[data-automation-id='Ribbon']",
    "#SimplifiedRibbonContainer", "#Fluent-Ribbon", "#AppHeaderPanel", "#StatusBarContainer",
    "#WACRibbonPanel", "#HeaderTopBars", "#WACStatusBarContainer",
  ] : [];
  // The writing area that must stay visible (in Word's outer page: the frame Word is in).
  const WRITING = DOCS ? "#docs-editor"
    : WORD_FRAME ? "#WACViewPanel, #PageContentContainer, #WACViewPanel_EditingElement, [role='document']"
    : WORD_TOP ? "iframe" : null;
  const FOCUS_APP = DOCS || WORD_TOP || WORD_FRAME;

  // The paper filter: brightness becomes a gray ramp, ink to white; how blue a color is
  // decides how much of a second ramp, deep to pale Haint Blue, shows through instead.
  // (Its area is fixed and large, not the page's box: some pages, Word's, are only as tall as
  // their header, with the app in a frame that hangs below it.)
  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // Dark is the same filter, then turned light for dark: one more step, the matrix of CSS's
  // invert(0.88) then hue-rotate(180deg) (Filter Effects' own formulas, worked out once): the
  // gray ramp becomes light ink (#d1d1d1) on a dark page (#1f1f1f), and Haint Blue stays Haint
  // Blue with its lightness turned over (links a soft Haint Blue, a selection a deep one).
  // The looks' matrices (feColorMatrix rows), shared by the filters below and the colours worked
  // out from them (the hover test's "b", the probe).
  const M_GRAY = [0.1959, 0.6591, 0.0665, 0, 0.0784, 0.1959, 0.6591, 0.0665, 0, 0.0784, 0.1959, 0.6591, 0.0665, 0, 0.0784, 0, 0, 0, 1, 0];
  const M_BLUE = [0.1351, 0.4544, 0.0459, 0, 0.0745, 0.1251, 0.4207, 0.0425, 0, 0.2902, 0.1167, 0.3927, 0.0396, 0, 0.3686, -2, -2, 4, 0, 0];
  const M_DARK = [0.4362, -1.0868, -0.1094, 0, 0.88, -0.3238, -0.3268, -0.1094, 0, 0.88, -0.3238, -1.0868, 0.6506, 0, 0.88, 0, 0, 0, 1, 0];
  const filters = svgEl("svg", { "aria-hidden": "true", style: "position:absolute;width:0;height:0;overflow:hidden" });
  for (const id of ["haint-paper", "haint-dark"]) {
    const flt = svgEl("filter", { id, "color-interpolation-filters": "sRGB", filterUnits: "userSpaceOnUse",
                                  x: "-100", y: "-100", width: "8000", height: "6000" }, filters);
    svgEl("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "gray", values: M_GRAY.join(" ") }, flt);
    svgEl("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "blue", values: M_BLUE.join(" ") }, flt);
    svgEl("feComposite", { in: "blue", in2: "gray", operator: "over", result: "both" }, flt);
    svgEl("feComposite", { in: "both", in2: "SourceGraphic", operator: "in", result: "paper" }, flt);
    if (id === "haint-dark") {
      svgEl("feColorMatrix", { in: "paper", type: "matrix", values: M_DARK.join(" ") }, flt);
    }
  }

  const lookStyle = document.createElement("style");
  const LOOKS = { paper: "url(#haint-paper)", dark: "url(#haint-dark)" };
  // Where the filter goes. A page that holds the app in a big frame (Word, both its outer
  // page and the Office page around the editor) can't color that frame through its own
  // filter (the frame is laid out outside it), so the page filters everything but the frame,
  // and the frame filters itself. Any other page: the whole page at once.
  function bigFrame() {
    for (const f of document.querySelectorAll("iframe")) {
      const r = f.getBoundingClientRect();
      if (r.width > 300 && r.height > 300) return f;
    }
    return null;
  }
  // What white becomes under a look's filter, for the elements holding the big frame: they
  // can't be filtered (the frame inside would be too), so in Dark their own white showed as a
  // band wherever the frame doesn't reach (QA, 1.81.6). Paper keeps white white.
  const LOOK_WHITE = { dark: "#1f1f1f" };      // white under the dark filter: 255 × 0.12
  // The window's own scrollbar isn't the page's and takes no filter: in Dark it stood light
  // beside a dark page (Word's home page, Austin, 1.81.11). Its colours are set as they're to
  // look; scrollbars inside the page keep their own (filtered) colours.
  const SCROLLBAR = { dark: "html { scrollbar-color: #5f5f5f #1f1f1f !important; } :where(body) { scrollbar-color: auto; }" };
  function lookCss(look, bg) {
    const v = LOOKS[look];
    if (!v) return "";
    return lookFilterCss(look, v, bg) + (SCROLLBAR[look] ? "\n" + SCROLLBAR[look] : "");
  }
  // Docs' document page takes the look in parts, not as one filter over the whole window: on
  // the Macs (Chromium on their graphics chip, under sway) that left Docs' full editor half
  // drawn after focus mode went off: white where it should be dark, the title bar's parts piled
  // up, clicks missing what they showed (Austin, 1.81.13, both looks; never in Word, whose
  // pages always took it in parts). Chromium can't clip a url() filter's surface tightly
  // (cc's HasFilterThatMovesPixels: QA, 1.81.14), so the visible filtered parts stay few: body's
  // children. What no part covers is the look's white. Docs' home page keeps the one filter: its
  // window scrolls, and a bar fixed inside a filtered part would scroll away with it (QA).
  const DOCS_PARTS = TOP && DOCS;
  // A filter makes its element the containing block and stacking context of everything inside
  // (Filter Effects 1; the root element alone is exempt), so a part whose pop-ups are placed
  // against the window would carry them along (QA, 1.81.14, on pages like Docs'). Docs keeps
  // pop-ups in empty static wrappers among body's children (palettes, bubbles, the butterbar):
  // those hand the look on to their own children, nested ones too. Docs' title bar and menus
  // (#docs-chrome), static, are lifted above the parts after them, as their pop-ups were.
  const NOT_SHOWN = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|svg)$/i;
  const stacks = (cs) => cs.position !== "static" || cs.transform !== "none" || parseFloat(cs.opacity) < 1
    || cs.isolation === "isolate" || cs.mixBlendMode !== "normal" || /transform|opacity|filter/.test(cs.willChange)
    || /paint|layout|strict|content/.test(cs.contain) || cs.perspective !== "none";
  let partsWatch = null;
  // A wrapper: static, no box of its own, and nothing in it laid out in the page's flow (only
  // pop-ups, absolute or fixed, or nothing shown). Checked again each time, never kept: an
  // element empty while Docs loads (its writing area, once, in CI) is a part once it isn't.
  function isWrapper(e, cs, depth) {
    if (cs.position !== "static" || depth > 3) return false;
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return false;
    for (const c of e.children) {
      if (NOT_SHOWN.test(c.tagName)) continue;
      const k = getComputedStyle(c);
      if (k.display === "none" || k.position === "absolute" || k.position === "fixed") continue;
      if (!isWrapper(c, k, depth + 1)) return false;
    }
    return true;
  }
  function markParts(parent, depth) {
    for (const e of parent.children) {
      if (NOT_SHOWN.test(e.tagName)) continue;
      const cs = getComputedStyle(e);
      if (isWrapper(e, cs, depth)) {
        if (!e.hasAttribute("data-haint-parts")) {
          e.setAttribute("data-haint-parts", "");
          if (partsWatch) partsWatch.observe(e, { childList: true });
        }
        markParts(e, depth + 1);
        continue;
      }
      // Not a wrapper (any more): neither it nor anything inside it hands the look on. Its own
      // filter covers all of it, so a mark left inside would filter twice: Docs' writing area,
      // two empty wrappers as a document opened from Docs' home page loads, came out light grey
      // in Dark when only the outer mark went (reports #2, #3, #5, #8; QA, 1.81.18).
      if (e.hasAttribute("data-haint-parts")) { e.removeAttribute("data-haint-parts"); unmarked = true; }
      for (const m of e.querySelectorAll("[data-haint-parts]")) { m.removeAttribute("data-haint-parts"); unmarked = true; }
      // Docs' title bar and menus above the parts after them: static, as Docs makes it, it's
      // lifted whole; if Docs ever positions it with no z-index, it's only raised (QA, 1.81.14).
      if (depth === 0 && e.id === "docs-chrome" && !e.hasAttribute("data-haint-lift") && !e.hasAttribute("data-haint-lift-z")) {
        if (cs.position === "static" && !stacks(cs)) e.setAttribute("data-haint-lift", "");
        else if (cs.position !== "static" && cs.zIndex === "auto") e.setAttribute("data-haint-lift-z", "");
      }
    }
  }
  // A pass over body's parts. A wrapper that stopped being one (Docs' writing area as it fills)
  // is watched no longer: an observer can't let go of one element, so it starts again on body
  // and the wrappers still marked. Kept watching, each of the writing area's own changes ran a
  // pass, each forcing a layout (QA, 1.81.20: 54 layouts on 50 changes, 4 before 2.16).
  let unmarked = false, partsFrame = 0, partsDue = false;
  function passParts() {
    unmarked = false;
    markParts(document.body, 0);
    if (unmarked && partsWatch) {
      partsWatch.disconnect();
      partsWatch.observe(document.body, { childList: true });
      for (const w of document.querySelectorAll("[data-haint-parts]")) partsWatch.observe(w, { childList: true });
    }
  }
  function watchParts() {
    if (partsWatch || !document.body) return;
    // New wrappers are marked before they're drawn (an observer runs before the next frame). The
    // first change after a frame is looked at at once; more in the same frame, once, in the next
    // frame's animation step (before its layout and paint): about one pass a frame at most.
    partsWatch = new MutationObserver(() => {
      if (partsFrame) { partsDue = true; return; }
      passParts();
      partsFrame = requestAnimationFrame(partsFrameDone);
    });
    partsWatch.observe(document.body, { childList: true });
  }
  function partsFrameDone() {
    partsFrame = 0;
    if (!partsDue || !document.body) return;
    partsDue = false;
    passParts();
    partsFrame = requestAnimationFrame(partsFrameDone);
  }
  // What takes the filter: body's children that aren't wrappers, and the children of a chain of
  // wrappers from body (wrappers go 4 deep: isWrapper). Anchored to body, so a stray mark
  // anywhere else can never filter something twice (QA, 1.81.18).
  const PARTS_SEL = [0, 1, 2, 3, 4].map((n) => "body > " + "[data-haint-parts] > ".repeat(n) + ":not([data-haint-parts])").join(", ");
  // The focus desk (#e3e0da) as each look shows it: html and body take no filter on Docs'
  // document page, so they're given its colour as seen (QA, 1.81.14: Dark's desk was light).
  const LOOK_DESK = { paper: "#e3e3e3", dark: "#343434" };
  // Docs' writing area as the desk (inside the filtered parts: the look turns DESK into LOOK_DESK).
  // In the look's style with the desk, not only focus mode's (which waits for #docs-editor and the
  // next check): Docs drew its own grey there first, the margin went desk → Docs' grey → desk
  // (1.81.23's film: 49 frames of #242424 in Dark). Same value in both: no order to win.
  const DOCS_DESK_CSS = `.kix-appview-editor, #docs-editor, #docs-editor-container { background: ${DESK} !important; }`;
  // H-D, the hover test's "b" on Docs' home page (QA on 1.81.31; temporary, out with the test):
  // the same look as "a" without one filter over the window. Chromium counts every url() filter as
  // moving pixels (cc FilterOperations::HasFilterThatMovesPixels: REFERENCE, crbug.com/523538), and
  // viz then redraws the whole filtered pass for any change inside it (SurfaceAggregator's
  // in_pixel_moving_filter_pass, DirectRenderer::ExpandDamageForPixelMovingFilters): with the
  // filter on html, a row's hover re-filtered the whole window (QA, H: p50 240–480 ms on the 11",
  // 40–64 without it). CSS's filter functions don't count as moving pixels but can't draw this
  // look: its blue is mixed in by how blue a colour is (alpha 4B − 2R − 2G), a product of two
  // linear terms, and chained CSS functions only ever give piecewise-linear colours.
  // So "b" filters small parts. From body down, an element takes the filter when its box is small
  // (FINE_AREA of the window) or its own paint can't be parted from its children's (text, a
  // picture, a border...), and filtering it moves nothing: nothing inside is placed against
  // something outside (fixed, or absolute with its containing block outside: a filter becomes
  // their containing block) or stacked against something outside (a z-index with no stacking
  // context between: a filter is one). Anything else is split: its own background colour is given
  // as the look shows it (fineColour: the filters' maths), and its children are looked at the same
  // way. A row's hover then re-filters about that row. A fixed or sticky bar with no z-index is
  // lifted when a part that was in the page's flow comes after it (filtered, that part now stacks in
  // the bar's layer, after it: it would scroll over the bar).
  // A part is filtered on its own, then put over what's behind it, where "a" filters everything at
  // once: the same only where the part is opaque. So each part's filter first puts it over the
  // colour behind it (the backgrounds around it, as the page gave them: feFlood), then the look's
  // maths, then cuts it back to its shape: what's painted at all, for a part in the page's flow
  // (text edges, a translucent hover then come out exactly as "a" draws them over that colour), or
  // its own alpha, for one placed over other things (fixed, absolute, sticky: its edges and shadow
  // over whatever is there: the maths on its own colours, at its own alpha). (The look's own filter on a transparent part thins every edge: its
  // blue's alpha doesn't follow the source's, and the last step cuts by the source's alpha again,
  // so a half-covered pixel comes out a quarter covered: the 1.81.31 test, text edges 184 for 135.)
  // Marks: data-haint-fine ("<colour>s" or "<colour>a": filtered; only the outermost: a mark
  // inside one would filter twice), data-haint-fill (a split box's background given directly, as an
  // image over the page's own colour, which stays readable: a hover's or a selected row's colour is
  // read as it changes), both indexes into fineColours, data-haint-fpse (a split box's ::before and
  // ::after filtered on their own: a row's state layer) and data-haint-flift. Their filters and
  // colours sit in fineStyle and the filters' svg, one per look, so a look change needs no pass.
  // One owner: the passes (fineRun) write all of them.
  // QA on 1.81.32 (the 11", real Docs): rows were split (each holds a ⋮ or a z-index placed against
  // something outside it), so their hover and selected colours were frozen or bare. Now (BE) a
  // small box with escapes is tried whole: its escapes must sit where the page put them, and a
  // z-index one must have nothing outside painted between it and the box, else it's split again in
  // the same task. A split box's own colour is read again as the pointer or focus moves (its hover),
  // and its ::before/::after are filtered on their own, with nothing in it flooded over them. (BB)
  // Class, style, hidden, open, aria-hidden and aria-selected changes outside a part re-look at
  // that part of the page before the next frame; (BF) a pass looks only at the box that changed
  // (the nearest one whose parent was looked at), and its parents only while what escapes changes;
  // the whole page at the start, on resize and every 10 s only when idle. Lifetime: the observer,
  // listeners and timer live as long as the page ("b" is fixed for a page's life: a mode change reloads).
  const FINE_AREA = 1 / 8;
  const FINE_SKIP = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|TITLE|BASE)$/i;
  const FINE_LEAF = /^(IMG|CANVAS|VIDEO|IFRAME|EMBED|OBJECT|INPUT|TEXTAREA|SELECT|HR|PROGRESS|METER|svg)$/i;
  const FINE_ATTRS = ["class", "style", "hidden", "open", "aria-hidden", "aria-selected"];
  const fineStyle = document.createElement("style");
  const fineColours = [], fineIndex = new Map();
  const fineMarks = { fine: new Map(), fill: new Map(), pse: new Map(), lift: new Set(), menu: new Map(), hide: new Set() };
  const fineMenuZ = new Set(), FINE_BUBBLE = ".jfk-bubble";
  // Each box as last looked at (what its children were looked at with, what escapes it); the split
  // boxes (their colour and why: hover, diagnostics); the small boxes tried whole (escapes, kept or not).
  const fineSeen = new WeakMap(), fineSplit = new Map();
  let fineTry = new WeakMap(), fineBars = [];
  let fineWatch = null, fineDue = new Set(), fineFrame = 0, fineWin = 0, fineSpent = 0;
  let fineDirty = true, fineLast = -1e9, fineInput = -1e9, fineIdle = 0;
  let fineStats = "", fineTimes = [], fineSaid = "", fineWhole = 0;
  // BJ (QA on 1.81.36, #25): the idle whole pass ran about every 10 s on an untouched page (111-185 ms
  // each, a 100-167 ms frame with it). It is for sizes that changed with nothing marked changed
  // (pictures loading), so it runs only when something that can change them happened since the last
  // whole pass: a counter, not a timer. fineMoved counts those (by kind, for the log); fineWholeAt is
  // its value when the last whole pass finished.
  let fineMoved = 0, fineWholeAt = 0, fineSkipped = 0, fineRan = 0, fineFirst = -1, fineFirstAt = 0, fineIdleLines = 0;
  let fineMovedBy = {}, fineTimesW = [], fineTimesS = [], fineRoRan = false;
  // BT (QA on 1.81.37, #28/#29/#30, the Mac): fineKeep is what a pass must leave as it is (read from the
  // marks when the pass begins, never kept between passes: the marks are the one owner); fineKept the
  // decisions it held (for the line); fineUnseenN/Ms BS's count of boxes tried again only for being unseen.
  let fineKeep = new Map(), fineKept = [], fineKeptLines = 0, fineUnseenN = 0, fineUnseenMs = 0;
  const fineKeptSaid = new Set();   // (diagnostics only: a box named once is not named again)
  const fineScrolls = new WeakMap();
  const fineBump = (kind) => { fineMoved++; fineMovedBy[kind] = (fineMovedBy[kind] || 0) + 1; };
  // A computed colour as [r, g, b, a] (0..255, alpha 0..1); null for one in another form (a colour
  // space): not given directly, its element is filtered whole when it can be.
  function rgbaOf(c) {
    const m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(c || "");
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    return c === "transparent" ? [0, 0, 0, 0] : null;
  }
  const over = (c, u) => [0, 1, 2].map((i) => c[i] * c[3] + u[i] * (1 - c[3])).concat(1);
  // An opaque colour as the look's filter shows it (feColorMatrix on sRGB 0..1, clamped; the blue
  // over the gray; Dark's step after): the same maths as the filters above.
  function fineColour(rgb, look) {
    const mat = (m, v) => [0, 1, 2, 3].map((r) => m[r * 5] * v[0] + m[r * 5 + 1] * v[1] + m[r * 5 + 2] * v[2] + m[r * 5 + 3] * v[3] + m[r * 5 + 4]);
    const cl = (x) => Math.min(1, Math.max(0, x));
    let v = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, 1];
    const g = mat(M_GRAY, v).map(cl), b = mat(M_BLUE, v).map(cl), a = b[3];
    v = [0, 1, 2].map((i) => b[i] * a + g[i] * (1 - a)).concat(1);
    if (look === "dark") v = mat(M_DARK, v).map(cl);
    return "#" + v.slice(0, 3).map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
  }
  // Why an element's own paint can't be given directly (none: nothing, or a background colour alone).
  function fineOwn(e, cs, bg) {
    const why = [];
    if (FINE_LEAF.test(e.tagName)) why.push("leaf");
    if (cs.display === "list-item") why.push("list-item");
    for (const n of e.childNodes) if (n.nodeType === 3 && /\S/.test(n.data)) { why.push("text"); break; }
    if (!bg) why.push("colour");
    // BG (QA on 1.81.36): a fill is ours, an image over the page's colour, and it hides the page's own
    // image (the cascade: ours is !important), so from the second pass on a box with its own image looked
    // as if it had none. Read with our fill off for a moment (the same task: no frame), so the page's own
    // image is named at every pass, and such a box keeps it (fineVisit gives it no fill).
    let img = cs.backgroundImage;
    if (img !== "none" && e.hasAttribute("data-haint-fill")) {
      const v = e.getAttribute("data-haint-fill");
      e.removeAttribute("data-haint-fill");
      img = getComputedStyle(e).backgroundImage;
      e.setAttribute("data-haint-fill", v);
    }
    if (img !== "none") why.push("bg-image");
    if (cs.boxShadow !== "none") why.push("shadow");
    for (const s of ["Top", "Right", "Bottom", "Left"]) {
      const st = cs["border" + s + "Style"], col = rgbaOf(cs["border" + s + "Color"]);
      if (parseFloat(cs["border" + s + "Width"]) > 0 && st !== "none" && st !== "hidden" && (!col || col[3] > 0)) { why.push("border"); break; }
    }
    if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) why.push("outline");
    if ((/auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight) || (/auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth)) why.push("overflow");
    return why;
  }
  // Its ::before and ::after when drawn: "b", "a", "ba" or "".
  function finePseudo(e) {
    let k = "";
    for (const [p, c] of [["::before", "b"], ["::after", "a"]]) {
      const ps = getComputedStyle(e, p);
      if (ps.content && ps.content !== "none" && ps.content !== "normal" && ps.display !== "none") k += c;
    }
    return k;
  }
  // Its own background colour as the page gives it, at the end of a running transition of it (a
  // hover's colour at once: read mid-way, the start colour would stay).
  function fineBg(e, cs) {
    let c = cs.backgroundColor;
    if (cs.transitionDuration !== "0s" && e.getAnimations) {
      for (const a of e.getAnimations()) {
        if (a.transitionProperty !== "background-color" || !a.effect) continue;
        const k = a.effect.getKeyframes();
        if (k.length && k[k.length - 1].backgroundColor) c = k[k.length - 1].backgroundColor;
      }
    }
    return rgbaOf(c);
  }
  const ours = (f) => /haint-(paper|dark|f-)/.test(f);
  // A containing block for fixed boxes (and absolute ones), not counting our look's filter.
  const fineCbFix = (cs) => cs.transform !== "none" || cs.perspective !== "none" || (cs.filter !== "none" && !ours(cs.filter))
    || cs.backdropFilter !== "none" || /paint|layout|strict|content/.test(cs.contain) || /transform|perspective|filter/.test(cs.willChange);
  const NO_ESC = [], NONE = [0, NO_ESC];
  // An element and what's in it. Returns what escapes it: [bits, [[element, bits]…]] (1 an absolute
  // box, 2 a fixed one, 4 a z-index, each not held by a containing block or stacking context in it).
  // pse: a split box around it has a ::before/::after that can change: parts in it aren't flooded.
  function fineVisit(e, under, pse, out, vw, flexParent) {
    if (FINE_SKIP.test(e.tagName)) return NONE;
    const cs = getComputedStyle(e);
    if (cs.display === "none") return NONE;
    const mine = e.hasAttribute("data-haint-fmenu");                              // (our menu lift: a static box with no z-index)
    const pos = mine ? "static" : cs.position, isBox = cs.display !== "contents";
    const z = mine || e.hasAttribute("data-haint-flift") ? "auto" : cs.zIndex;   // (not our lift)
    const cbFix = fineCbFix(cs);
    const cbAbs = pos !== "static" || cbFix;
    const zSet = z !== "auto" && (pos !== "static" || flexParent);
    const ctx = cbFix || zSet || pos === "fixed" || pos === "sticky" || parseFloat(cs.opacity) < 1
      || cs.isolation === "isolate" || cs.mixBlendMode !== "normal" || cs.clipPath !== "none" || cs.maskImage !== "none"
      || /opacity/.test(cs.willChange);
    const bg = isBox ? fineBg(e, cs) : [0, 0, 0, 0];
    const kidUnder = bg && bg[3] > 0 ? over(bg, under) : under;
    const start = [out.fine.length, out.fill.length, out.lift.length, out.pse.length, out.split.length, out.trials.length, out.menu.length];
    const flexKids = /flex|grid/.test(cs.display);
    let flags = 0, esc = NO_ESC;
    if (!FINE_LEAF.test(e.tagName)) for (const c of e.children) {
      const r = fineVisit(c, kidUnder, pse, out, vw, flexKids);
      if (r[0]) { flags |= r[0]; esc = esc.concat(r[1]); }
    }
    const held = (cbAbs ? 1 : 0) | (cbFix ? 2 : 0) | (ctx ? 4 : 0);
    const loose = flags & ~held;
    const looseEsc = loose ? esc.filter((x) => x[1] & ~held).map((x) => [x[0], x[1] & ~held]) : NO_ESC;
    let whole = false, ps = "";
    if (isBox) {
      const r = e.getBoundingClientRect(), area = r.width * r.height, small = area > 0 && area <= FINE_AREA * vw;
      const why = fineOwn(e, cs, bg);
      // Escapes held by a part inside that was tried whole: whole, this box holds them instead.
      const inner = out.trials.slice(start[5]), escs = looseEsc.concat(...inner.map((t) => t[1]));
      let tried = "";
      if (area > 0 && !loose) {
        whole = small || why.length > 0 || !e.firstElementChild;
        if (!whole) { ps = finePseudo(e); whole = !!ps; }
        if (whole && inner.length) { tried = fineTried(e, escs); if (tried === "no") whole = false; }
      } else if (small) {
        tried = fineTried(e, escs);
        whole = tried !== "no";
      }
      // BT: a box that holds a shown bubble keeps the decision it had (whole or split); nothing is measured
      // for it (a measure takes its filter off, and Closure placed the bubble against the offsetParent it
      // had when it was shown). One that would have been decided otherwise is named in a line.
      const keep = fineKeep.get(e);
      if (keep) {
        if (whole !== (keep === "whole") || tried === "no") fineKept.push(fineName(e) + " " + keep);
        whole = keep === "whole"; tried = "";
      }
      if (whole) {
        out.fine.length = out.flow.length = start[0]; out.fill.length = start[1]; out.lift.length = start[2];
        out.pse.length = start[3]; out.split.length = start[4]; out.trials.length = start[5]; out.menu.length = start[6];
        out.fine.push([e, under, /fixed|absolute|sticky/.test(pos) || pse ? "a" : "s"]);
        // BL (QA on 1.81.36, #26/#27): a whole box is a stacking context (its filter), so a menu bubble in
        // it (absolute, z-index 1201, placed by Docs) paints under every later box of its own kind. A static
        // box with no z-index that holds one lifts to the bubble's z-index: the order against the header
        // and Docs' other layers stays what Docs gave the bubble. Written by fineApply (fineRun) only.
        if (pos === "static" && z === "auto") {
          let mz = 0;
          for (const [x, b] of escs) if ((b & 4) && x.matches(FINE_BUBBLE)) mz = Math.max(mz, Math.min(2147483000, parseInt(getComputedStyle(x).zIndex) || 0));
          if (mz > 0) out.menu.push([e, mz]);
        }
        out.flow.push(pos === "static" && !ctx);
        if (tried) out.trials.push([e, escs, tried]);
      } else {
        if (area > 0) {
          if (!ps) ps = finePseudo(e);
          if (ps) {
            out.pse.push([e, ps]);
            for (let i = start[0]; i < out.fine.length; i++) out.fine[i][2] = "a";
          }
          out.split.push([e, { bg, why, ps, bare: why.length > 0, area: area / vw, pos, z: cs.zIndex, esc: looseEsc, tried: tried ? fineTry.get(e) : null }]);
        }
        if (bg && bg[3] > 0 && !why.includes("bg-image")) out.fill.push([e, over(bg, under)]);
      }
      if ((pos === "fixed" || pos === "sticky") && z === "auto") out.lift.push([e, out.fine.length]);
      if (pos === "fixed" || pos === "sticky") out.bars.push([e, z === "auto" ? 0 : parseInt(z) || 0, z === "auto"]);
    }
    let up = whole ? 0 : loose, upEsc = whole ? NO_ESC : looseEsc;
    const self = (pos === "absolute" ? 1 : 0) | (pos === "fixed" ? 2 : 0) | (zSet && z !== "0" ? 4 : 0);
    if (self) { up |= self; upEsc = upEsc.concat([[e, self]]); }
    fineSeen.set(e, { kidUnder, kidPse: pse || !!ps, flexKids, up });
    return [up, upEsc];
  }
  // A small box with escapes, tried whole (QA, BE): "ok" (kept before, the same escapes), "try"
  // (measured this pass; "unseen": measured again only because its pop-up was outside the window last time, BS)
  // or "no" (moved or restacked before; a fixed one; a negative z-index).
  function fineTried(e, escs) {
    const t = fineTry.get(e);
    if (t && t.esc.length === escs.length && t.esc.every((x, i) => x === escs[i][0])) return t.ok ? (t.unseen ? "unseen" : "ok") : "no";
    let why = escs.length > 12 ? "many" : "";
    for (const [x, b] of escs) {
      if (why) break;
      if (b & 2) why = "fixed " + fineName(x);
      else if ((b & 4) && !(parseInt(getComputedStyle(x).zIndex) > 0)) why = "z<0 " + fineName(x);
    }
    if (!why) return "try";
    fineTry.set(e, { esc: escs.map((x) => x[0]), ok: false, why });
    return "no";
  }
  // A tried box's absolute escapes against it, and (before, in the page's own layout) what a
  // z-index one would go under once the box is a part: a fixed or sticky bar beside it with a lower
  // z-index (as it scrolls), or anything outside painted between it and the box here.
  function fineWhere(e, escs, before) {
    const r = e.getBoundingClientRect(), at = [];
    let why = "", unseen = false;
    // BT (QA on 1.81.37, #28/#29/#30; basis c, d): a shown bubble in a box the lift can take (static, no
    // z-index: the lift gives it the bubble's own z-index, above every bar), or a box inside the bubble (its
    // menu has a z-index of its own, 1003: the trials of the boxes between carry it up), is not compared with the bars
    // or what is painted over it (its order stays what Docs gave it), nor with where it would sit without
    // the box's filter: Docs placed it with the filter on (Closure measured the offsetParent then). Skipped
    // in the "before" and the "now" alike, so the two lists line up.
    const ecs = getComputedStyle(e), liftable = e.hasAttribute("data-haint-fmenu") || (ecs.position === "static" && ecs.zIndex === "auto");
    for (const [x, b] of escs) {
      if (liftable && x.closest(FINE_BUBBLE)) continue;
      const q = x.getBoundingClientRect();
      if (b & 1) at.push([x, [q.left - r.left, q.top - r.top, q.width, q.height]]);
      if (!before || !(b & 4) || why) continue;
      const dz = parseInt(getComputedStyle(x).zIndex);
      for (const [bar, bz] of fineBars) {
        if (bz >= dz || !bar.isConnected || e.contains(bar) || bar.contains(e)) continue;
        const s = bar.getBoundingClientRect();
        if (s.width && s.left < q.right && q.left < s.right) { why = "under " + fineName(bar); break; }
      }
      if (why) continue;
      // BH (QA on 1.81.36): the part of it in the window (its centre was used, and one outside the
      // window passed unchecked, then was kept for good); none in the window: not checked yet.
      const x0 = Math.max(q.left, 0), x1 = Math.min(q.right, innerWidth), y0 = Math.max(q.top, 0), y1 = Math.min(q.bottom, innerHeight);
      if (!(x1 > x0 && y1 > y0)) { unseen = true; continue; }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const list = document.elementsFromPoint(cx, cy);
      for (let i = list.findIndex((y) => x.contains(y)) + 1; i > 0 && i < list.length; i++) {
        const y = list[i];
        if (y === e || y.contains(e)) break;
        if (!e.contains(y)) { why = "over " + fineName(y); break; }
      }
    }
    return { at, why, unseen };
  }
  // A style that lets every box be hit (elementsFromPoint skips pointer-events: none, and a scrim or
  // overlay painted between a pop-up and its box is just that), on while the tries are measured.
  function fineHittable() {
    const st = document.createElement("style");
    st.textContent = "* { pointer-events: auto !important; }";
    (document.head || document.documentElement).appendChild(st);
    return st;
  }
  // BT (QA on 1.81.37, #28/#29/#30, the Mac; basis a, b, d): while a bubble is shown, the boxes that hold
  // it (and it) keep the decision they have (whole: our filter on it or in a box above; split), and so
  // keep the bubble's offsetParent and its rect. Closure's positionAtAnchor measures the offsetParent
  // once, as the bubble is shown; a box that gains or loses our filter afterwards (a filter is a
  // containing block) moves the bubble by the distance between that box and the next positioned one.
  // Read from the marks at the start of each round (the marks stay the one owner); a bubble hidden
  // (display none) or removed holds nothing, and the next pass decides freely again.
  function fineHolding() {
    const keep = new Map();
    for (const b of document.querySelectorAll(FINE_BUBBLE)) {
      if (!b.getClientRects().length) continue;
      for (let e = b; e && e !== document.body; e = e.parentElement) {
        const was = fineMarks.fine.has(e) ? "whole" : fineSplit.has(e) ? "split" : "";
        if (was) keep.set(e, was);
      }
    }
    return keep;
  }
  // The one line when a pass kept a decision it would have changed ("hover docs b: bubble kept ..."): which
  // boxes, so the page's own state can be told from our changes. At most 10 a page.
  function fineKeptSay() {
    if (!fineKept.length) return;
    const list = [...new Set(fineKept)].filter((x) => !fineKeptSaid.has(x));
    fineKept = [];
    if (!list.length) return;
    list.forEach((x) => fineKeptSaid.add(x));
    if (fineKeptLines++ < 10) send({ q: "hover", line: ("hover docs b: bubble kept " + list.length + " as decided: " + list.slice(0, 4).join(", ")).slice(0, 250) });
  }
  // A pass over root (body: the whole page; else a box whose parent was looked at). Boxes tried
  // whole are measured with none of root's parts in the way, then as parts: an escape that moved
  // splits its box and the pass runs again, all in the same task (no frame sees a try).
  // Returns what escapes root.
  function fineRun(root) {
    const all = root === document.body;
    let up = 0;
    // (What a shown bubble's boxes had when this pass began: a box with no decision yet is tried as usual, and
    // the rounds below may still change it; one that had one keeps it in every round.)
    fineKeep = fineHolding();
    for (let round = 0; round < 4; round++) {
      const out = { fine: [], flow: [], fill: [], pse: [], lift: [], split: [], trials: [], bars: [], menu: [] };
      up = fineWalk(root, out);
      fineKeptSay();
      fineBars = all ? out.bars : fineBars.filter(([b]) => b.isConnected && !root.contains(b)).concat(out.bars);
      const tries = out.trials.filter((t) => t[2] === "try" || t[2] === "unseen");
      let before = null;
      if (tries.length) {
        const off = [], offMenu = [];
        for (const e of fineMarks.fine.keys()) if (all || root.contains(e)) { e.removeAttribute("data-haint-fine"); off.push(e); }
        for (const [e, v] of fineMarks.menu) if (all || root.contains(e)) { e.removeAttribute("data-haint-fmenu"); offMenu.push([e, v]); }
        // (An exception while measuring puts the marks back before it goes on: left off, those
        // parts showed unlooked, white in Dark, until a later pass. QA, BI on 1.81.33.)
        const hit = tries.some(([, escs]) => escs.some(([, b]) => b & 4)) ? fineHittable() : null;
        try {
          before = tries.map(([e, escs, k]) => {
            const t0 = performance.now(), r = fineWhere(e, escs, true);
            if (k === "unseen") { fineUnseenN++; fineUnseenMs += performance.now() - t0; }
            return r;
          });
        }
        finally { if (hit) hit.remove(); if (!before) { for (const e of off) e.setAttribute("data-haint-fine", fineMarks.fine.get(e)); for (const [e, v] of offMenu) e.setAttribute("data-haint-fmenu", v); } }
      }
      fineApply(out, root);
      if (!tries.length) break;
      let again = false;
      tries.forEach(([e, escs], i) => {
        let why = before[i].why;
        if (!why) {
          const now = fineWhere(e, escs, false).at;
          const k = before[i].at.findIndex(([, p], j) => p.some((v, n) => Math.abs(v - now[j][1][n]) > 0.5));
          if (k >= 0) why = "moved " + fineName(before[i].at[k][0]);
        }
        fineTry.set(e, { esc: escs.map((x) => x[0]), ok: !why, why: why || "kept", unseen: !why && before[i].unseen });
        if (why) again = true;
      });
      if (!again) break;
    }
    return up;
  }
  function fineWalk(root, out) {
    const body = document.body, html = document.documentElement, vw = innerWidth * innerHeight;
    if (root !== body) {
      const p = fineSeen.get(root.parentElement);
      return fineVisit(root, p.kidUnder, p.kidPse, out, vw, p.flexKids)[0];
    }
    // The window's colour: html's background, else body's (which then fills the window), else white.
    const hb = fineBg(html, getComputedStyle(html)) || [255, 255, 255, 1];
    const bcs = getComputedStyle(body), bb = fineBg(body, bcs) || [255, 255, 255, 1];
    const white = [255, 255, 255, 1];
    const canvas = hb[3] > 0 ? over(hb, white) : bb[3] > 0 ? over(bb, white) : white;
    out.fill.push([html, canvas]);
    const bodyCol = hb[3] > 0 && bb[3] > 0 ? over(bb, canvas) : canvas;
    out.fill.push([body, bodyCol]);
    const flexKids = /flex|grid/.test(bcs.display);
    fineSeen.set(body, { kidUnder: bodyCol, kidPse: false, flexKids, up: 0 });
    for (const c of body.children) fineVisit(c, bodyCol, false, out, vw, flexKids);
    return 0;
  }
  // The marks inside root as the pass found them (and any left on boxes no longer in the page).
  function fineApply(out, root) {
    const all = root === document.body, inRoot = (e) => all || !e.isConnected || root.contains(e);
    const watch = fineChanges >= 0 && fineChanges < 30;
    const wasFine = watch ? new Set([...fineMarks.fine.keys()].filter(inRoot)) : null;
    const oldSplit = watch ? new Map([...fineSplit].filter(([e]) => inRoot(e))) : null;
    const want = {
      fine: new Map(out.fine.map(([e, u, cut]) => [e, fineIdx(u) + cut])),
      fill: new Map(out.fill.map(([e, c]) => [e, fineIdx(c)])),
      pse: new Map(out.pse),
      menu: new Map(out.menu.map(([e, z]) => [e, String(z)])),
    };
    for (const z of want.menu.values()) if (!fineMenuZ.has(z)) { fineMenuZ.add(z); fineRules(); }
    for (const [k, attr] of [["fine", "data-haint-fine"], ["fill", "data-haint-fill"], ["pse", "data-haint-fpse"], ["menu", "data-haint-fmenu"]]) {
      const have = fineMarks[k], now = want[k];
      for (const e of [...have.keys()]) if (!now.has(e) && inRoot(e)) { e.removeAttribute(attr); have.delete(e); }
      for (const [e, v] of now) { if (e.getAttribute(attr) !== v) e.setAttribute(attr, v); have.set(e, v); }
    }
    // A bar is lifted only when a part from the page's flow comes after it (a pass over part of
    // the page: a bar before it, when one came in there).
    const lift = new Set(out.lift.filter(([e, k]) => out.flow.indexOf(true, k) >= 0).map(([e]) => e));
    if (!all && out.flow.includes(true)) {
      for (const [b, , auto] of fineBars) {
        if (auto && b.isConnected && !root.contains(b) && (b.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING)) lift.add(b);
      }
    }
    for (const e of [...fineMarks.lift]) if (!lift.has(e) && inRoot(e)) { e.removeAttribute("data-haint-flift"); fineMarks.lift.delete(e); }
    for (const e of lift) { if (!e.hasAttribute("data-haint-flift")) e.setAttribute("data-haint-flift", ""); fineMarks.lift.add(e); }
    for (const e of [...fineMarks.hide]) if (inRoot(e)) { e.removeAttribute("data-haint-fhide"); fineMarks.hide.delete(e); }
    for (const e of [...fineSplit.keys()]) if (inRoot(e)) fineSplit.delete(e);
    for (const [e, s] of out.split) fineSplit.set(e, s);
    if (!watch) return;
    for (const [e, s] of out.split) {
      const o = oldSplit.get(e), kind = wasFine.has(e) ? "flip" : s.bare && !(o && o.bare) ? "bare+" : "";
      if (kind) fineChange(kind, e, s);
    }
    for (const [e, o] of oldSplit) {
      if (o.bare && e.isConnected && !(fineSplit.get(e) || {}).bare) fineChange("bare-", e, o, fineMarks.fine.has(e) ? "now whole" : "now split, not bare");
    }
  }
  // QA on 1.81.33, A4 (BM): after the first pass, a line whenever a box goes from whole to split
  // ("flip", with its try's why: moved X, over Y, under a bar, fixed, z<0), or a bare box appears
  // ("bare+") or goes ("bare-"), and what it holds; 30 a page. (#23's "8 fills 1 bare" was unnamed.)
  let fineChanges = -1;
  function fineChange(kind, e, s, now) {
    if (fineChanges >= 30) return;
    fineChanges++;
    const parts = e.querySelectorAll("[data-haint-fine]").length, fills = e.querySelectorAll("[data-haint-fill]").length;
    send({ q: "hover", line: ("hover docs b: split " + kind + " " + fineChanges + "/30 " + fineName(e) + " " + s.pos + " z" + s.z + " "
      + (s.area * 100).toFixed(1) + "% | " + (now || fineWhy(s)) + " | holds " + parts + " parts " + fills + " fills").slice(0, 250) });
    fineChangeLook(kind);
  }
  // BM (QA on 1.81.36, logs only, no fix): at each flip, what the hovered row and the open bubble paint
  // (computed background colour and filter, and whether our marks are on them), one more line with the
  // same counter. No text, titles or ids.
  function fineChangeLook(kind) {
    let row = null, bub = null;
    try {
      const hov = [...document.querySelectorAll(":hover")].pop();
      row = snapRowOf(hov);
      for (const b of document.querySelectorAll(FINE_BUBBLE)) if (getComputedStyle(b).display !== "none") bub = b;
    } catch (_) { return; }
    const one = (e) => {
      if (!e) return "none";
      const cs = getComputedStyle(e);
      return fineName(e).slice(0, 40) + " bg " + cs.backgroundColor.slice(0, 40) + " filter " + (cs.filter === "none" ? "none" : "set")
        + " marks " + ["fine", "fill", "fmenu"].filter((m) => e.hasAttribute("data-haint-" + m)).join("+");
    };
    send({ q: "hover", line: ("hover docs b: split " + kind + " " + fineChanges + "/30 look | row " + one(row) + " | bubble " + one(bub)).slice(0, 250) });
  }
  // A colour's index; a new one gets its rules and its parts' filters (each look, each cut).
  function fineIdx(c) {
    const key = c.slice(0, 3).map(Math.round).join(",");
    if (!fineIndex.has(key)) {
      const i = fineColours.length, col = c.slice(0, 3).map(Math.round);
      fineIndex.set(key, i);
      fineColours.push(col);
      for (const look of ["paper", "dark"]) for (const cut of ["s", "a"]) fineFilter(look, i, col, cut);
      fineRules();
    }
    return String(fineIndex.get(key));
  }
  function fineRules() {
    fineStyle.textContent = ["paper", "dark"].map((look) => {
      const h = `html[data-haint-look="${look}"]`;
      return `${h} [data-haint-fhide] { visibility: hidden !important; }\n${h} [data-haint-fpse*="b"]:not([data-haint-fine] *)::before, ${h} [data-haint-fpse*="a"]:not([data-haint-fine] *)::after { filter: url(#haint-f-${look}-pa) !important; }`
        + [...fineMenuZ].map((z) => `\nhtml[data-haint-look] [data-haint-fmenu="${z}"] { position: relative !important; z-index: ${z} !important; }`).join("")
        + fineColours.map((cc, j) => {
          const c = fineColour(cc, look);
          return `\n${h}[data-haint-fill="${j}"], ${h} [data-haint-fill="${j}"]:not([data-haint-fine] *) { background-image: linear-gradient(${c}, ${c}) !important; background-size: auto !important; background-position: 0 0 !important; background-repeat: repeat !important; background-origin: padding-box !important; }`
            + ["s", "a"].map((cut) => `\n${h} [data-haint-fine="${j}${cut}"]:not([data-haint-fine] *) { filter: url(#haint-f-${look}-${j}${cut}) !important; }`).join("");
        }).join("");
    }).join("\n");
  }
  // A part's filter (in the look's svg). "s", a part in the page's flow: over the colour behind it,
  // the look's maths, cut to what's painted (any alpha at all: a step). "a", one placed over other
  // things (or over a layer that changes): the look's maths on its own colours, at its own alpha
  // (exact over any backdrop wherever the look is linear, all but the blue's edge).
  function fineFilter(look, i, col, cut) {
    const flt = svgEl("filter", { id: `haint-f-${look}-${i}${cut}`, "color-interpolation-filters": "sRGB", filterUnits: "userSpaceOnUse",
                                  x: "-100", y: "-100", width: "8000", height: "6000" }, filters);
    if (cut === "s") {
      svgEl("feFlood", { "flood-color": `rgb(${col.join(",")})`, result: "back" }, flt);
      svgEl("feComposite", { in: "SourceGraphic", in2: "back", operator: "over", result: "src" }, flt);
    }
    const src = cut === "s" ? "src" : "SourceGraphic";
    // (The gray opaque, so the blue's mix comes out whole and the cut alone sets the alpha.)
    svgEl("feColorMatrix", { in: src, type: "matrix", result: "gray", values: M_GRAY.slice(0, 15).concat([0, 0, 0, 0, 1]).join(" ") }, flt);
    svgEl("feColorMatrix", { in: src, type: "matrix", result: "blue", values: M_BLUE.join(" ") }, flt);
    svgEl("feComposite", { in: "blue", in2: "gray", operator: "over", result: "look" }, flt);
    if (look === "dark") svgEl("feColorMatrix", { in: "look", type: "matrix", result: "look", values: M_DARK.join(" ") }, flt);
    if (cut === "s") {
      const ct = svgEl("feComponentTransfer", { in: "SourceGraphic", result: "shape" }, flt);
      svgEl("feFuncA", { type: "discrete", tableValues: "0" + " 1".repeat(255) }, ct);
    }
    svgEl("feComposite", { in: "look", in2: cut === "s" ? "shape" : "SourceGraphic", operator: "in" }, flt);
  }
  // Where a pass starts for a change at t: the nearest box (t or above) whose parent was looked at
  // with its children (else the whole page).
  function fineRootOf(t) {
    const body = document.body;
    for (let r = t; r && r !== body; r = r.parentElement) {
      const p = r.parentElement;
      if (p === body || (p && fineSeen.has(p) && !FINE_LEAF.test(p.tagName))) return r;
    }
    return body;
  }
  // Passes for changes at these elements, now (an observer's or an event's task: before the next
  // frame), at most ~12 ms of them a frame (the rest in the next one).
  function fineRoots(list) {
    const body = document.body, roots = [];
    for (const t of list) {
      if (!t.isConnected) continue;
      const r = t === body ? body : fineRootOf(t);
      if (roots.some((x) => x.contains(r))) continue;
      for (let i = roots.length - 1; i >= 0; i--) if (r.contains(roots[i])) roots.splice(i, 1);
      roots.push(r);
    }
    for (const r of roots) {
      const now = performance.now();
      if (now - fineWin > 16) { fineWin = now; fineSpent = 0; }
      if (fineSpent > 12) { fineDue.add(r); fineHide(r); if (!fineFrame) fineFrame = requestAnimationFrame(fineFrameDone); continue; }
      fineTimed(r);
    }
  }
  // BK: a box that came in and is left to the next frame (the 12 ms of a 16 ms window are spent) is
  // hidden (visibility, data-haint-fhide) until its pass has looked at it: a frame never shows added
  // content in Docs' own colours. Only boxes never looked at (a looked-at box keeps showing, filtered);
  // set here, taken off by fineApply (the pass that covers it), by an exception (fineGuard), or after
  // 800 ms at the latest (a page that can't catch up shows its content before it shows nothing).
  let fineHideT = 0;
  function fineHide(r) {
    if (fineSeen.has(r) || !r.isConnected || fineMarks.hide.has(r)) return;
    r.setAttribute("data-haint-fhide", "");
    fineMarks.hide.add(r);
    if (!fineHideT) fineHideT = setTimeout(() => { fineHideT = 0; fineUnhide(); }, 800);
  }
  function fineUnhide() {
    for (const e of fineMarks.hide) e.removeAttribute("data-haint-fhide");
    fineMarks.hide.clear();
  }
  function fineFrameDone() {
    fineFrame = 0; fineWin = performance.now(); fineSpent = 0;
    const list = [...fineDue];
    fineDue.clear();
    fineGuard("fineRoots", () => fineRoots(list));
  }
  // One pass, timed; a box's pass goes on to its parent while what escapes it changed (its parent's
  // decision rests on that).
  function fineTimed(root) {
    const t0 = performance.now(), body = document.body;
    let r = root;
    while (r !== body) {
      // (A box no longer in the page, or whose parent was never looked at, as when the page moves a
      // box into a new wrapper: the whole page, since fineWalk would throw (QA, BI). Counted in the
      // hover lines, "fallback whole N", so its cost can't hide in BJ's numbers: QA on 1.81.34.)
      if (!r.isConnected || !fineSeen.has(r.parentElement)) { r = body; fineWhole++; break; }
      const old = (fineSeen.get(r) || { up: 0 }).up;
      if (fineRun(r) === old || r.parentElement === body) break;
      r = r.parentElement;
    }
    if (r === body) { fineRun(body); fineDirty = false; fineLast = performance.now(); if (fineChanges < 0) fineChanges = 0; }
    const t = performance.now() - t0;
    fineSpent += t;
    if (fineTimes.length < 500) fineTimes.push(t);
    if (r === body) {
      if (fineTimesW.length < 200) fineTimesW.push(t);
      if (fineFirst < 0) { fineFirst = t; fineFirstAt = performance.now(); }
      fineWholeAt = fineMoved; fineMovedBy = {};
    } else if (fineTimesS.length < 200) fineTimesS.push(t);
    let bare = 0;
    for (const s of fineSplit.values()) if (s.bare) bare++;
    const st = fineMarks.fine.size + " parts " + fineMarks.fill.size + " fills " + bare + " bare";
    const said = fineSaid === "start" && st !== fineStats;
    fineStats = st;
    if (said) { fineSaid = "done"; fineSay("change"); }
  }
  // An added box placed against something inside its part (or the part itself, in the page's own
  // layout) is the part's own: no pass (QA, BC).
  function fineHeld(x, part) {
    const p = getComputedStyle(x).position;
    if (p !== "absolute" && p !== "fixed") return true;
    for (let a = x.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (fineCbFix(cs) || (p === "absolute" && cs.position !== "static" && !a.hasAttribute("data-haint-fmenu"))) return true;
      if (a === part) return false;
    }
    return false;
  }
  // Changes in the page: one inside a part is that part's own (its filter covers it), unless a box
  // placed against something outside it came in.
  function fineRecords(recs) {
    const ts = [];
    let bub = false;
    for (const rec of recs) {
      const t = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
      if (!t || !t.isConnected) continue;
      if (!bub && (t.closest(FINE_BUBBLE) || [...rec.addedNodes].some((n) => n.nodeType === 1 && n.matches(FINE_BUBBLE)))) bub = true;
      const part = t.closest("[data-haint-fine]");
      if (part) {
        // (BL: a part holding a bubble is looked at again when anything in it changes, and one whose bubble
        // is shown or hidden: the lift goes with the bubble, which Docs hides or removes on Esc or a click.)
        if (!ts.includes(part) && (part.hasAttribute("data-haint-fmenu") || (rec.type === "attributes" && t.matches(FINE_BUBBLE)))) { ts.push(part); continue; }
        if (rec.type === "childList" && !ts.includes(part)) for (const n of rec.addedNodes) {
          if (n.nodeType === 1 && [n, ...n.querySelectorAll("*")].slice(0, 64).some((x) => !fineHeld(x, part))) { ts.push(part); break; }
        }
        continue;
      }
      if (rec.type !== "childList") { ts.push(t); continue; }
      // (A box added is looked at by itself, its parent only if what escapes changed; one taken
      // out, or text, re-looks at the parent. Body has no decision of its own.)
      let parent = rec.removedNodes.length > 0;
      for (const n of rec.addedNodes) {
        if (n.nodeType === 1) ts.push(n);
        else if (n.nodeType === 3 && /\S/.test(n.data)) parent = true;
      }
      if (parent && t !== document.body) ts.push(t);
    }
    if (ts.length) { fineBump("change"); fineRoots(ts); }
    if (bub) fineBubbleWatch();
  }
  // BT's diagnostics (QA on 1.81.37, so the Mac shows where the bubble went without guessing): when a
  // bubble is shown, "hover docs b: bubble" lines at show, +300 ms and +1 s: the bubble's offsetParent (tag
  // and class names), its rect, the trigger's, its drift against the first sample (page coordinates), and
  // our marks on its first three ancestors (the row, item-section and list-container on Docs' list).
  // 30 lines a page; no text, titles or ids. Read only: the marks and the page are not touched.
  const fineBubs = new WeakMap();
  let fineBubLines = 0, fineTrigger = null;
  function fineMarkNames(e) {
    return e ? ["fine", "fill", "fmenu"].filter((m) => e.hasAttribute("data-haint-" + m)).join("+") || "-" : "none";
  }
  function fineBubbleSample(b, when, st) {
    if (fineBubs.get(b) !== st || fineBubLines >= 30) return;
    fineBubLines++;
    if (!b.isConnected || !b.getClientRects().length) {          // (hidden or removed before this sample)
      send({ q: "hover", line: "hover docs b: bubble " + when + " " + fineBubLines + "/30 | " + (b.isConnected ? "hidden" : "removed") });
      return;
    }
    const rect = (e) => {
      if (!e || !e.isConnected) return "none";
      const r = e.getBoundingClientRect();
      return "@" + [r.left, r.top, r.width, r.height].map(Math.round).join(",");
    };
    const r = b.getBoundingClientRect(), pg = [r.left + scrollX, r.top + scrollY];
    if (!st.first) st.first = pg;
    const op = b.offsetParent, anc = [];
    for (let e = b.parentElement, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) anc.push(fineName(e).slice(0, 34) + " " + fineMarkNames(e));
    send({ q: "hover", line: ("hover docs b: bubble " + when + " " + fineBubLines + "/30 | op " + (op ? fineName(op).slice(0, 34) : "none") + " | b " + rect(b)
      + " | trig " + rect(fineTrigger) + " | drift " + Math.round(pg[0] - st.first[0]) + "," + Math.round(pg[1] - st.first[1])
      + " | " + anc.join(" | ")).slice(0, 250) });
  }
  function fineBubbleWatch() {
    for (const b of document.querySelectorAll(FINE_BUBBLE)) {
      const shown = b.getClientRects().length > 0, st = fineBubs.get(b);
      if (shown && !st) {
        const now = {};
        fineBubs.set(b, now);
        fineBubbleSample(b, "show", now);
        setTimeout(() => fineBubbleSample(b, "+300ms", now), 300);
        setTimeout(() => fineBubbleSample(b, "+1s", now), 1000);
      } else if (!shown && st) fineBubs.delete(b);
    }
  }
  // Fix 4 (QA on 1.81.37, basis e: the row turning white at each click of the ⋮, unverified): a click in a
  // row is followed at +100 ms and +500 ms; when the row is not covered by our filter at any of the three
  // moments, one line with its marks at each. 12 lines a page.
  let fineClickLines = 0;
  function fineClicked(ev) {
    const row = ev.target && ev.target.nodeType === 1 ? snapRowOf(ev.target) : null;
    if (!row || fineClickLines >= 12) return;
    const at = [];
    const look = () => at.push({ marks: fineMarkNames(row), covered: !!row.closest("[data-haint-fine]") });
    look();
    for (const ms of [100, 500]) setTimeout(() => {
      if (!row.isConnected) return;
      look();
      if (at.length < 3) return;
      if (at.every((a) => a.covered) || fineClickLines >= 12) return;
      fineClickLines++;
      send({ q: "hover", line: ("hover docs b: row uncovered at click | " + fineName(row).slice(0, 40) + " | click " + at[0].marks + (at[0].covered ? "" : " (bare)")
        + " | +100ms " + at[1].marks + (at[1].covered ? "" : " (bare)") + " | +500ms " + at[2].marks + (at[2].covered ? "" : " (bare)")).slice(0, 250) });
    }, ms);
  }
  // The pointer or focus moved (a: where it is, b: where it was): split boxes whose hover or
  // focus-within changed whose own colour changed are looked at again, before the frame.
  function fineHover(a, b) {
    if (!fineSplit.size) return;
    const chain = (n) => {
      const s = new Set();
      for (let x = n && n.nodeType === 1 ? n : null; x && x !== document.body; x = x.parentElement) s.add(x);
      return s;
    };
    const ca = chain(a), cb = chain(b), moved = [];
    for (const x of ca) if (!cb.has(x)) moved.push(x);
    for (const x of cb) if (!ca.has(x)) moved.push(x);
    if (!moved.length) return;
    const ts = [];
    for (const [e, s] of fineSplit) {
      if (!e.isConnected || !moved.some((m) => m.contains(e))) continue;
      if (String(fineBg(e, getComputedStyle(e))) !== String(s.bg)) ts.push(e);
    }
    if (ts.length) fineRoots(ts);
  }
  // The first exception in a pass started by the page (a change, the pointer, a frame, the idle
  // pass) as a hover line: where, what, and look.js's line (QA, BI on 1.81.33). Never the page's words.
  let fineErr = false;
  function fineMarksOff() {
    for (const [k, attr] of [["fine", "data-haint-fine"], ["fill", "data-haint-fill"], ["pse", "data-haint-fpse"], ["menu", "data-haint-fmenu"]]) {
      for (const e of fineMarks[k].keys()) e.removeAttribute(attr);
      fineMarks[k].clear();
    }
    for (const e of fineMarks.lift) e.removeAttribute("data-haint-flift");
    fineMarks.lift.clear(); fineSplit.clear();
    if (!fineErr) send({ q: "hover", line: "hover docs b: first pass failed, part marks taken off, the page keeps the whole-page look" });
  }
  function fineGuard(where, f) {
    try { f(); } catch (x) {
      fineUnhide();
      // BR (QA on 1.81.37, code only): while the first whole pass has not finished, "a"'s filter on html
      // holds the page; part marks left by a pass that threw would filter it twice. Take them off (the
      // page keeps the one look) and say so once.
      if (fineFirst < 0) fineMarksOff();
      if (fineErr) return;
      fineErr = true;
      const at = String((x && x.stack) || "").split("\n").find((l) => /look\.js:\d+/.test(l)) || "";
      send({ q: "hover", line: ("hover docs b: error in " + where + ": " + (x && x.name) + " " + String(x && x.message).slice(0, 80)
        + " at " + (at.match(/at (\S+) /) || ["", "?"])[1] + " look.js:" + (at.match(/look\.js:(\d+)/) || ["", "?"])[1]).replace(/[^\x20-\x7e]/g, "?").slice(0, 250) });
    }
  }
  function fineWatchOn() {
    if (fineWatch || !document.body) return;
    for (const look of ["paper", "dark"]) fineFilter(look, "p", [0, 0, 0], "a");
    fineRules();
    fineWatch = new MutationObserver((recs) => fineGuard("fineRecords", () => fineRecords(recs)));
    fineWatch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: FINE_ATTRS });
    addEventListener("resize", () => {
      fineDirty = true; fineTry = new WeakMap(); fineBump("resize");
      fineDue.add(document.body);
      if (!fineFrame) fineFrame = requestAnimationFrame(fineFrameDone);
    });
    const busy = () => { fineInput = performance.now(); };
    for (const t of ["pointerdown", "keydown"]) addEventListener(t, (ev) => {
      const x = ev.target && ev.target.nodeType === 1 ? ev.target : null;
      fineTrigger = x && (x.closest("[role=button], button") || x);
    }, { capture: true, passive: true });
    addEventListener("click", fineClicked, { capture: true, passive: true });
    for (const t of ["pointermove", "pointerdown", "wheel", "keydown", "scroll"]) addEventListener(t, busy, { capture: true, passive: true });
    const hov = (a, b) => fineGuard("fineHover", () => fineHover(a, b));
    addEventListener("pointerover", (ev) => hov(ev.target, ev.relatedTarget), true);
    addEventListener("pointerout", (ev) => { if (!ev.relatedTarget) hov(null, ev.target); }, true);
    addEventListener("focusin", (ev) => hov(ev.target, ev.relatedTarget), true);
    addEventListener("focusout", (ev) => { if (!ev.relatedTarget) hov(null, ev.target); }, true);
    // What can change a size or a stacking decision without a change we look at: a picture or frame
    // loading, a font, the page's own size, a scroll of half a window or more (the first callback of the
    // size observer is the page's start, not a change).
    // (A load event is never passed on to the window: DOM, "get the parent" of a document: the document it is.)
    document.addEventListener("load", (ev) => { if (ev.target && ev.target.nodeType === 1) fineBump("load"); }, true);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => fineBump("fonts"));
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { if (fineRoRan) fineBump("size"); fineRoRan = true; }).observe(document.documentElement);
    addEventListener("scroll", (ev) => {
      const t = ev.target, el = t && t.nodeType === 1 ? t : null, y = el ? el.scrollTop : scrollY, h = el ? el.clientHeight : innerHeight;
      const was = el ? fineScrolls.get(el) : fineScrolls.get(document);
      if (was === undefined) { fineScrolls.set(el || document, y); return; }
      if (Math.abs(y - was) >= h / 2) { fineScrolls.set(el || document, y); fineBump("scroll"); }
    }, { capture: true, passive: true });
    setInterval(() => {
      if (performance.now() - fineLast < 10000) return;
      if (fineMoved === fineWholeAt) { fineSkipped++; fineLast = performance.now(); return; }
      fineIdleSoon();
    }, 2000);
    snapArm();
  }
  // The whole page every 10 s (sizes that changed with nothing marked changed: pictures loading),
  // only when the page is idle: no pointer, scroll or key in the last second.
  function fineIdleSoon() {
    if (fineIdle) return;
    const later = window.requestIdleCallback || ((f) => setTimeout(f, 50));
    fineIdle = later(() => {
      const quiet = performance.now() - fineInput;
      if (quiet < 1000) { fineIdle = setTimeout(() => { fineIdle = 0; fineIdleSoon(); }, 1010 - quiet); return; }
      fineIdle = 0;
      if (fineMoved === fineWholeAt) { fineSkipped++; fineLast = performance.now(); return; }
      const why = Object.entries(fineMovedBy).map(([k, n]) => k + " " + n).join(" "), since = (performance.now() - fineLast) / 1000;
      fineGuard("fineIdleSoon", () => fineTimed(document.body));
      fineRan++;
      if (fineIdleLines++ < 30) send({ q: "hover", line: ("hover docs b: idle whole ran " + Math.round(fineTimesW[fineTimesW.length - 1] || 0) + " ms | why " + (why || "-")
        + " | " + since.toFixed(1) + " s since the last | ran " + fineRan + " skipped " + fineSkipped).slice(0, 250) });
    }, { timeout: 3000 }) || 1;
  }
  // The look's style for "b" (paint, each answer): the first pass, or the whole page after a resize.
  function fineCss(look, v) {
    if (document.body) {
      put(fineStyle, true);
      fineWatchOn();
      // (The pre-paint file steps aside first: html and body read in its colour were given the
      // look twice, Dark's grey turned light. The same task as the style: no frame between.)
      mark(look);
      // (Guarded like the page's passes: a throw here would leave paint's other steps undone. QA on 1.81.34.)
      if (fineDirty) fineGuard("fineCss", () => fineTimed(document.body));
    }
    // BK (QA on 1.81.36, the flash of Docs' own colours coming back to the home page): until "b"'s first
    // whole pass is done, "a"'s one filter on html holds the page (the look went in, the pre-paint file
    // stepped aside, and nothing was filtered yet: Docs' real colours, white in Dark). The pass and this
    // style change in one task (the caller puts the text in right after), so no frame has both.
    const gate = fineFirst < 0 ? `html { filter: ${v} !important; }` + (LOOK_WHITE[look] ? ` html { min-height: 100vh !important; }` : "") + "\n" : "";
    // (The parts' filters are in fineStyle: data-haint-fine names lookKind's "fine".)
    return gate + `[data-haint-flift] { z-index: 1 !important; } /* data-haint-fine */`;
  }
  // For the hover lines: the parts and the passes' times since the last line.
  function fineInfo() {
    const t = fineTimes.slice().sort((x, y) => x - y);
    fineTimes = [];
    const whole = fineWhole;
    fineWhole = 0;
    return fineStats + " | passes " + t.length + (t.length ? " p50 " + Math.round(t[Math.floor(t.length / 2)]) + " max " + Math.round(t[t.length - 1]) : "")
      + " fallback whole " + whole;
  }
  // BJ's numbers for the hover lines: the first whole pass (its cost, and when "b" was in: ms since the
  // page's navigation), whole and subtree passes since the last line, idle passes run and skipped.
  function fineCost() {
    const q = (a) => {
      const b = a.slice().sort((x, y) => x - y);
      return a.length + (a.length ? " p50 " + Math.round(b[Math.floor(b.length / 2)]) + " max " + Math.round(b[b.length - 1]) : "");
    };
    const text = "cost first " + (fineFirst < 0 ? "-" : Math.round(fineFirst) + " ms, b in at " + Math.round(fineFirstAt) + " ms") + " | whole " + q(fineTimesW)
      + " | subtree " + q(fineTimesS) + " | idle ran " + fineRan + " skipped " + fineSkipped
      + " | unseen retried " + fineUnseenN + " " + Math.round(fineUnseenMs) + " ms";
    fineTimesW = []; fineTimesS = []; fineUnseenN = 0; fineUnseenMs = 0;
    return text;
  }
  // An element for the diagnostics: tag and class names only (never text or ids).
  function fineName(e) {
    const c = (e.getAttribute("class") || "").trim();
    return (e.tagName.toLowerCase() + (c ? "." + c.split(/\s+/).join(".") : "")).replace(/[^\w.:-]/g, "").slice(0, 60);
  }
  // QA on 1.81.32, item 1: up to 12 split boxes with own paint (the bare ones first), one line
  // each, as the page starts and after the first pass that changes the counts.
  function fineSay(when) {
    const rank = (s) => (s.bare ? 0 : s.ps ? 1 : 2);
    const list = [...fineSplit].filter(([, s]) => s.bare || s.ps || (s.bg && s.bg[3] > 0)).sort((x, y) => rank(x[1]) - rank(y[1]));
    if (!list.length) send({ q: "hover", line: "hover docs b: split " + when + " none" });
    list.slice(0, 12).forEach(([e, s], i) => {
      send({ q: "hover", line: ("hover docs b: split " + when + " " + (i + 1) + "/" + list.length + " " + fineName(e) + " " + s.pos + " z" + s.z
        + " " + (s.area * 100).toFixed(1) + "% | " + fineWhy(s)).slice(0, 250) });
    });
  }
  // A split box's reasons, as the split lines and the snapshot give them: why it's split (too big,
  // what escapes it, its try) and what of its own paint can't be given directly.
  function fineWhy(s) {
    const esc = s.esc.slice(0, 2).map(([x, b]) => {
      const xs = getComputedStyle(x);
      return b + ":" + fineName(x) + " " + xs.position + (b & 4 ? " z" + xs.zIndex : "");
    }).join(", ");
    const why = [s.area > FINE_AREA ? "area" : "", esc ? "esc " + esc : "", s.tried ? "tried " + s.tried.why : ""].filter(Boolean).join("; ") || "-";
    const own = s.why.concat(s.ps.split("").map((k) => (k === "b" ? "::before" : "::after"))).join(" ") || "bg";
    return "why " + why + " | own " + own + (s.bare ? " BARE" : "");
  }
  // QA on 1.81.33, A1: Docs' real home page as "b" sees it, structure only, so the next fixes rest
  // on the page itself (no test can sign in to Docs; the stand-in was a guess). Taken by itself at
  // three moments, since opening the panel ends a hover and closes Docs' menus: "rest" (2 s after the
  // first whole pass once Docs' list is in), "hover" (the pointer still on a row for 1 s), "menu"
  // (300 ms after the first pop-up that follows a click or key). Each moment once a page; the panel
  // keeps the newest of each and a report carries them. Per element: tag and class names (fineName),
  // the computed values that decide stacking and paint, its box, our marks, and why it's split. Never
  // text, titles, ids, links, sources, labels or the page's data-* values. Rows (a run of 4 or more
  // siblings with the same name): the first 3 and any the pointer, focus or an open menu is in, then
  // one line for the rest. It only reads (no writes, no layout changes); its observer, listeners and
  // timers stop after the three moments (or live as long as the page, in "b" only).
  const SNAP_MAX = 600, SNAP_DEPTH = 16, SNAP_CHARS = 40000, SNAP_SEL = ".goog-menu, [role=menu], [role=listbox]";
  const snapDone = new Set(), snapStart = performance.now();
  let snapPoll = 0, snapRow = null, snapRowT = 0, snapPress = -1e9, snapPressed = null, snapObs = null, snapMenuT = 0;
  const snapOurs = (e) => e === filters || /^haint-/.test(e.getAttribute("class") || "");
  // A row: one of 4 or more siblings with the same tag and first class, row-shaped (20–200 px tall, a
  // third of the window wide at least). The nearest such box from t up. (Tag and first class, not the
  // whole name: a row that takes a state class when hovered or clicked is still one, QA on 1.81.34, A5.)
  const snapKind = (e) => fineName(e).split(".", 2).join(".");
  function snapRowOf(t) {
    for (let a = t && t.nodeType === 1 ? t : null; a && a !== document.body; a = a.parentElement) {
      const p = a.parentElement, n = snapKind(a);
      if (!p || p.children.length < 4) continue;
      let same = 0;
      for (const c of p.children) if (snapKind(c) === n && ++same >= 4) break;
      if (same < 4) continue;
      const r = a.getBoundingClientRect();
      if (r.height >= 20 && r.height <= 200 && r.width >= innerWidth / 3) return a;
    }
    return null;
  }
  // Docs' list: the first box that holds a row (null while it isn't in).
  function snapList() {
    for (const p of document.body.getElementsByTagName("*")) {
      if (p.children.length < 4 || FINE_LEAF.test(p.tagName)) continue;
      const c = p.children[Math.min(3, p.children.length - 1)];
      if (snapRowOf(c) === c) return p;
    }
    return null;
  }
  const snapPath = (e) => {
    const out = [];
    for (let x = e; x && x !== document.body; x = x.parentElement) out.unshift(fineName(x).slice(0, 40));
    return "body > " + out.join(" > ");
  };
  const snapNums = (v) => v.replace(/url\([^)]*\)/g, "url").replace(/-?\d+\.\d+/g, (x) => String(Math.round(+x * 100) / 100)).replace(/["'\\\s]/g, "");
  // One element: depth, name, display, then only what isn't the default, its box, our marks, why split.
  function snapLine(e, d, cs) {
    const f = [d, fineName(e), cs.display];
    if (cs.position !== "static") f.push(cs.position);
    if (cs.zIndex !== "auto") f.push("z" + cs.zIndex);
    if (cs.opacity !== "1") f.push("o" + cs.opacity);
    if (cs.transform !== "none") f.push("tf" + snapNums(cs.transform));
    if (cs.filter !== "none") f.push("fl" + (ours(cs.filter) ? cs.filter.replace(/^.*#|["')]/g, "") : snapNums(cs.filter)));
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") f.push("ov" + cs.overflowX + "/" + cs.overflowY);
    if (cs.pointerEvents !== "auto") f.push("pe-" + cs.pointerEvents);
    if (cs.visibility !== "visible") f.push("vis-" + cs.visibility);
    const bg = rgbaOf(cs.backgroundColor);
    if (!bg) f.push("bg-other");
    else if (bg[3] > 0) f.push("bg" + fineHex(bg) + (bg[3] < 1 ? "/" + Math.round(bg[3] * 100) / 100 : ""));
    const im = cs.backgroundImage;
    if (im !== "none") f.push("img-" + (/url\(/.test(im) ? "url" : /gradient/.test(im) ? "gradient" : "other") + (e.hasAttribute("data-haint-fill") ? "(fill)" : ""));
    const r = e.getBoundingClientRect();
    f.push("@" + [r.left, r.top, r.width, r.height].map(Math.round).join(","));
    const m = [["fine", "data-haint-fine"], ["fill", "data-haint-fill"], ["fpse", "data-haint-fpse"], ["fmenu", "data-haint-fmenu"]]
      .filter(([, a]) => e.hasAttribute(a)).map(([k, a]) => k + "=" + e.getAttribute(a).replace(/[^\w]/g, ""));
    if (e.hasAttribute("data-haint-flift")) m.push("lift");
    if (m.length) f.push("m:" + m.join(","));
    const s = fineSplit.get(e);
    if (s) f.push("split: " + fineWhy(s));
    return f.join(" ");
  }
  const fineHex = (c) => "#" + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
  // The page from body down (our own elements left out), at most SNAP_MAX elements and SNAP_DEPTH deep,
  // in SNAP_CHARS (less the head's room) at most. QA on 1.81.34, A5: what the snapshot is for is never
  // cut by those caps: targets ([element, what it is], most important first: the open menu, the hovered
  // row, what was clicked, the list's first 3 rows) and the chain from body to each are always written,
  // with their siblings summed up where they're left out; what's inside each (SNAP_INSIDE elements at
  // most each, in that order) as long as all of it stays within half of SNAP_CHARS. Their lines are
  // measured first, so the rest of the page, in body order, fills only what's left (in real Docs the
  // header, drawer and templates come before the list, and Closure's pop-ups at body's end). A subtree
  // with nothing to see (visibility hidden, wholly outside the window, or no size: Closure pre-renders
  // its menus and dialogs) is its own line and one more: "+N inside, hidden|off-screen|empty".
  const SNAP_INSIDE = 60;
  const snapDepth = (e) => { let d = -1; for (let x = e; x && x !== document.body; x = x.parentElement) d++; return d; };
  const snapOff = (r) => r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight;
  function snapGone(e, cs) {
    const r = e.getBoundingClientRect(), hid = cs.visibility !== "visible", empty = !r.width || !r.height;
    if (!hid && !empty && !snapOff(r)) return "";
    const all = e.getElementsByTagName("*");
    if (all.length > 2000) return "";                    // (too many to look through: walked as usual)
    let shown = !hid, sized = !empty, on = !empty && !snapOff(r);
    for (const x of all) {
      if (!shown && getComputedStyle(x).visibility === "visible") shown = true;
      const q = x.getBoundingClientRect();
      if (q.width && q.height) { sized = true; if (!snapOff(q)) on = true; }
      if (shown && on) return "";
    }
    return !shown ? "hidden" : !sized ? "empty" : !on ? "off-screen" : "";
  }
  function snapTree(keep, targets, headLen) {
    const lines = [], must = new Map(), memo = new Map(), cut = new Set();
    const lineOf = (e, d) => {
      let v = memo.get(e);
      if (!v) { const cs = getComputedStyle(e); v = [snapLine(e, d, cs), cs]; memo.set(e, v); }
      return v;
    };
    // Kept: each target's chain (its line, and room for a summary line), then what's inside each.
    let mustChars = 0;
    const hold = (e, what, force) => {
      if (must.has(e)) return true;
      const cost = lineOf(e, snapDepth(e))[0].length + 80;
      if (!force && mustChars + cost > SNAP_CHARS / 2) return false;
      must.set(e, what);
      mustChars += cost;
      return true;
    };
    const kept = [];
    for (const [t0, what] of targets) {
      if (!t0 || t0.nodeType !== 1 || !t0.isConnected || !document.body.contains(t0) || t0 === document.body) continue;
      let t = t0, ok = true;
      for (let x = t0; x && x !== document.body; x = x.parentElement) {
        if (FINE_SKIP.test(x.tagName) || snapOurs(x)) ok = false;
        if (FINE_LEAF.test(x.tagName)) t = x;            // (a click on an icon: the icon, not its insides)
      }
      if (!ok) continue;
      const chain = [];
      for (let x = t; x && x !== document.body; x = x.parentElement) chain.unshift(x);
      for (const x of chain) hold(x, what, true);
      kept.push(t);
    }
    for (const t of kept) {
      let k = 0;
      if (!FINE_LEAF.test(t.tagName)) for (const x of t.getElementsByTagName("*")) {
        const up = x.parentElement;
        if (FINE_SKIP.test(x.tagName) || snapOurs(x) || FINE_LEAF.test(up.tagName) || (up !== t && !must.has(up))) continue;
        if (++k > SNAP_INSIDE || !hold(x, must.get(t), false)) break;
      }
    }
    const room = SNAP_CHARS - headLen - 400 - mustChars;
    let n = 0, chars = 0;
    const say = (l) => { lines.push(l); chars += l.length + 1; };
    const fits = (d) => n >= SNAP_MAX ? SNAP_MAX + " elements" : d > SNAP_DEPTH ? "deeper than " + SNAP_DEPTH
      : chars >= room ? SNAP_CHARS + " characters" : "";
    const walk = (e, d) => {
      n++;
      const [line, cs] = lineOf(e, d);
      if (must.has(e)) lines.push(line); else say(line);
      if (FINE_LEAF.test(e.tagName)) return;
      const kids = [...e.children].filter((c) => !FINE_SKIP.test(c.tagName) && !snapOurs(c));
      if (!kids.length) return;
      if (!kids.some((c) => must.has(c))) {
        if (cs.display === "none") return;
        const gone = snapGone(e, cs);
        if (gone) { say((d + 1) + " +" + e.getElementsByTagName("*").length + " inside, " + gone); return; }
      }
      let skipped = 0, skippedIn = 0;
      const why = new Set();
      const place = (x, said) => {
        const no = must.has(x) ? "" : fits(d + 1);
        if (!no && !said && kept.includes(x)) say((d + 1) + " (" + must.get(x) + ")");   // (which target this is)
        if (!no) return walk(x, d + 1);
        why.add(no); cut.add(no);
        skipped++; skippedIn += 1 + x.getElementsByTagName("*").length;
      };
      for (let i = 0; i < kids.length;) {
        const name = fineName(kids[i]);
        let j = i + 1;
        while (j < kids.length && fineName(kids[j]) === name) j++;
        if (j - i < 4) { for (let k = i; k < j; k++) place(kids[k]); i = j; continue; }
        const left = new Map();
        let hidden = 0;
        for (let k = i; k < j; k++) {
          const w = k - i < 3 ? "" : keep(kids[k]) || (must.has(kids[k]) ? "holds " + must.get(kids[k]) : "");
          if (k - i < 3 || w) {
            if (w) say((d + 1) + " (row " + (k - i + 1) + " of " + (j - i) + ", " + w + ")");
            place(kids[k], w);
            continue;
          }
          hidden++;
          const x = kids[k], mk = ["data-haint-fine", "data-haint-fill", "data-haint-fpse"].map((a) => x.getAttribute(a) || "-").join("/")
            + (fineSplit.has(x) ? " split" : "");
          left.set(mk, (left.get(mk) || 0) + 1);
        }
        if (hidden) say((d + 1) + " +" + hidden + " " + name + " like these | fine/fill/fpse: "
          + [...left].map(([k, c]) => k + " x" + c).join(", "));
        i = j;
      }
      if (skipped) say((d + 1) + " +" + skipped + " here (" + skippedIn + " elements), cut: " + [...why].join(", "));
    };
    for (const c of document.body.children) {
      if (FINE_SKIP.test(c.tagName) || snapOurs(c)) continue;
      const no = must.has(c) ? "" : fits(0);
      if (!no) walk(c, 0);
      else { cut.add(no); say("0 +1 here (" + (1 + c.getElementsByTagName("*").length) + " elements), cut: " + no); }
    }
    return { lines, n, cut };
  }
  // What's at a point: the element, whether it's in the menu, and the part it's in.
  function snapHit(x, y, menu, bubble) {
    const h = document.elementFromPoint(x, y);
    if (!h) return "nothing";
    const part = h.closest("[data-haint-fine]");
    return fineName(h) + (menu && menu.contains(h) ? " (in the menu)" : bubble && bubble.contains(h) ? " (in the bubble)" : "") + (part ? " in part " + fineName(part) + " fine=" + part.getAttribute("data-haint-fine") : " not in a part");
  }
  // The stacking chain of an element up to html: each ancestor's name and only the values that aren't
  // the default (position, z-index, filter, transform, opacity, isolation, will-change). BQ: what traps
  // a bubble under later rows is found in this chain, so it is written for the menu moment.
  function snapStack(e) {
    const out = [];
    for (let x = e, i = 0; x && i < 40; x = x.parentElement, i++) {
      const cs = getComputedStyle(x), f = [fineName(x).slice(0, 40)];
      if (cs.position !== "static") f.push(cs.position);
      if (cs.zIndex !== "auto") f.push("z" + cs.zIndex);
      if (cs.filter !== "none") f.push("fl" + (ours(cs.filter) ? cs.filter.replace(/^.*#|["')]/g, "") : snapNums(cs.filter)));
      if (cs.transform !== "none") f.push("tf" + snapNums(cs.transform));
      if (cs.opacity !== "1") f.push("o" + cs.opacity);
      if (cs.isolation !== "auto") f.push("iso-" + cs.isolation);
      if (cs.willChange !== "auto") f.push("wc-" + cs.willChange.replace(/\s/g, ""));
      out.push("stack " + i + ": " + f.join(" "));
    }
    return out;
  }
  function snapTake(kind, at) {
    if (snapDone.has(kind) || !document.body) return;
    snapDone.add(kind);
    const t0 = performance.now(), head = [], hov = document.querySelectorAll(":hover"), act = document.activeElement;
    const keep = (x) => ([...hov].includes(x) ? "the pointer's" : act && act !== document.body && x.contains(act) ? "focus in it"
      : x.querySelector("[aria-expanded=true]") || x.matches("[aria-expanded=true]") ? "open" : (at && at.trigger && x.contains(at.trigger)) ? "clicked" : "");
    head.push("home snapshot " + kind + " | add-on " + window.__haintLook + " | " + Math.round((t0 - snapStart) / 100) / 10 + " s after page start | window "
      + innerWidth + "x" + innerHeight + " dpr " + devicePixelRatio + " scroll " + Math.round(scrollX) + "," + Math.round(scrollY)
      + " | look " + (document.documentElement.getAttribute("data-haint-look") || "-") + " | " + fineStats);
    if (at && at.row) head.push("row hovered: " + snapPath(at.row));
    if (kind === "menu") {
      const m = at && at.menu;
      head.push("clicked: " + (at && at.trigger ? snapPath(at.trigger) : "-"));
      if (!m || !m.isConnected) head.push("menu: none open now" + (at && at.via ? " (seen: " + at.via + ")" : ""));
      else {
        // (BQ, QA on 1.81.36: the bubble round the menu, not a list of rows, is what gets looked at.)
        const bubble = m.closest(".jfk-bubble") || m;
        const r = m.getBoundingClientRect(), cs = getComputedStyle(m);
        head.push("menu (" + at.via + "): " + snapPath(m));
        head.push("menu matched: " + fineName(m) + " role=" + (m.getAttribute("role") || "-") + (bubble !== m ? " in " + fineName(bubble) : ""));
        head.push("menu box: " + snapLine(m, 0, cs));
        if (bubble !== m) head.push("bubble box: " + snapLine(bubble, 0, getComputedStyle(bubble)));
        for (const l of snapStack(bubble)) head.push(l);
        const b = bubble.getBoundingClientRect();
        const pts = [["centre", b.left + b.width / 2, b.top + b.height / 2], ["top left", b.left + 2, b.top + 2], ["top right", b.right - 3, b.top + 2],
                     ["bottom left", b.left + 2, b.bottom - 3], ["bottom right", b.right - 3, b.bottom - 3]];
        for (const [w, x, y] of pts) head.push("at " + w + ": " + snapHit(x, y, m, bubble));
      }
    }
    // What the snapshot is for (A5): the open menu, the hovered row, what was clicked, the list's first rows.
    const list = snapList(), first = list && list.children[Math.min(3, list.children.length - 1)];
    const rows = list ? [...list.children].filter((c) => fineName(c) === fineName(first)).slice(0, 3) : [];
    const hovRow = (at && at.row) || snapRowOf([...hov].pop());
    const menu = kind === "menu" && at && at.menu && at.menu.isConnected ? at.menu.closest(".jfk-bubble") || at.menu : null;
    const t = snapTree(keep, [[menu, "the menu"], [hovRow, "the hovered row"], [at && at.trigger, "what was clicked"]]
      .concat(rows.map((r) => [r, "the list's rows"])), head.join("\n").length + 300);
    const depth = (e) => (e ? String(snapDepth(e)) : "none");
    head.push("kept: cut " + (t.cut.size ? "yes (" + [...t.cut].join(", ") + ")" : "no") + ", rows at depth " + depth(rows[0] || hovRow)
      + ", menu at depth " + depth(menu));
    head.push(t.n + " elements, " + Math.round(performance.now() - t0) + " ms");
    let text = head.concat(t.lines).join("\n");
    // (Room was kept for the head and what matters; a last guard, named, if a line ran long.)
    if (text.length > SNAP_CHARS) text = text.slice(0, text.lastIndexOf("\n", SNAP_CHARS - 40)) + "\n[cut at " + SNAP_CHARS + " characters]";
    send({ q: "homesnap", kind, text });
    if (snapDone.size === 3) snapStop();
  }
  // A pop-up after a click or key (within 1.5 s): a menu by class or role, a box placed absolute or
  // fixed shown outside the parts, or a button's aria-expanded turning true. Taken 300 ms later.
  function snapRecords(recs) {
    if (snapMenuT || performance.now() - snapPress > 1500) return;
    let seen = 0;
    for (const rec of recs) {
      const t = rec.target;
      if (rec.type === "attributes" && rec.attributeName === "aria-expanded") {
        if (t.getAttribute("aria-expanded") === "true") return snapMenuSoon(null, "aria-expanded");
        continue;
      }
      for (const x of rec.type === "childList" ? rec.addedNodes : [t]) {
        if (x.nodeType !== 1 || snapOurs(x) || ++seen > 30) continue;
        const byKind = x.matches(SNAP_SEL) ? x : x.querySelector(SNAP_SEL);
        if (byKind) return snapMenuSoon(byKind, "class or role");
        const cs = getComputedStyle(x);
        if (!/absolute|fixed/.test(cs.position) || cs.display === "none" || cs.visibility === "hidden" || (x.parentElement && x.parentElement.closest("[data-haint-fine]"))) continue;
        const r = x.getBoundingClientRect();
        if (r.width >= 40 && r.height >= 40) return snapMenuSoon(x, cs.position + " box");
      }
    }
  }
  // A menu's rows are what the page draws a menu with, but SNAP_SEL also matches a list of rows, which
  // the last version took for the menu (BQ, QA on 1.81.36: Docs' lower row list, off-screen at its
  // centre, "held the menu"). A match counts only when it is shown, holds neither the trigger nor a
  // list's rows, and has its centre in the window; one inside a .jfk-bubble is preferred.
  const snapHoldsRow = (x) => !!x.querySelector(".docs-homescreen-list-item") || [...x.children].some((c) => snapRowOf(c) === c && x.children.length >= 4);
  function snapPick(m, trigger) {
    const ok = (x) => {
      if (!x.isConnected || !x.getClientRects().length || getComputedStyle(x).visibility === "hidden") return false;
      if ((trigger && x.contains(trigger)) || snapHoldsRow(x)) return false;
      const r = x.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight;
    };
    const all = [...document.querySelectorAll(SNAP_SEL)].filter(ok), inBubble = all.filter((x) => x.closest(".jfk-bubble"));
    return (inBubble.length ? inBubble : all).pop() || (m && ok(m) ? m : null);
  }
  function snapMenuSoon(m, via) {
    const trigger = snapPressed;
    snapMenuT = setTimeout(() => {
      const menu = snapPick(m, trigger), open = menu && menu !== m;
      snapTake("menu", { menu, via: open ? "class or role, open now" : via, trigger });
    }, 300);
  }
  const snapPressOn = (ev) => { snapPress = performance.now(); snapPressed = ev.target && ev.target.nodeType === 1 ? ev.target : null; };
  function snapOver(ev) {
    if (snapDone.has("hover")) return;
    const row = snapRowOf(ev.target);
    if (row === snapRow) return;
    snapRow = row;
    clearTimeout(snapRowT);
    if (row) snapRowT = setTimeout(() => { if (snapRow === row && row.isConnected && row.matches(":hover")) snapTake("hover", { row }); }, 1000);
  }
  // Started with "b"'s watch (its first whole pass); "rest" once the list is in (or after 15 s without one).
  function snapArm() {
    let tries = 0;
    addEventListener("pointerover", snapOver, true);
    addEventListener("pointerdown", snapPressOn, true);
    addEventListener("keydown", snapPressOn, true);
    snapPoll = setInterval(() => {
      if (!snapList() && ++tries < 30) return;
      clearInterval(snapPoll);
      snapPoll = setTimeout(() => {
        snapPoll = 0;
        snapTake("rest", null);
        // (Watched from here: a pop-up while the page starts is Docs', not a menu.)
        if (!snapDone.has("menu")) {
          snapObs = new MutationObserver(snapRecords);
          snapObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-expanded"] });
        }
      }, 2000);
    }, 500);
  }
  function snapStop() {
    if (snapObs) { snapObs.disconnect(); snapObs = null; }
    removeEventListener("pointerover", snapOver, true);
    removeEventListener("pointerdown", snapPressOn, true);
    removeEventListener("keydown", snapPressOn, true);
    clearTimeout(snapRowT); clearTimeout(snapMenuT); clearInterval(snapPoll); clearTimeout(snapPoll);
  }
  // Docs' document page: html and body's colour, from look.js's mark on, has one owner, this
  // style (bg: the desk when the page is or is going to the minimal editor, else the look's
  // white); focus mode's style takes it from --haint-page. 2.18 set the look's white here and
  // only focus mode's style (which waits for #docs-editor) the desk: the minimal editor went
  // desk → white → desk (QA, T, 1.81.22).
  function lookFilterCss(look, v, bg) {
    if (DOCS_PARTS) {
      // Watched first: wrappers marked by this first pass are observed too (QA, 1.81.18).
      if (document.body) { watchParts(); passParts(); }
      return `${PARTS_SEL} { filter: ${v} !important; }`
        + `\n[data-haint-lift] { position: relative !important; z-index: 1 !important; } [data-haint-lift-z] { z-index: 1 !important; }`
        + `\nhtml, body { background-color: ${bg || LOOK_WHITE[look] || "#ffffff"} !important; }`
        + `\n:root { --haint-page: ${bg || LOOK_WHITE[look] || "#ffffff"}; }`
        + (bg && bg === LOOK_DESK[look] ? "\n" + DOCS_DESK_CSS : "");
    }
    // (A page shorter than the window, a sign-in page say: the window's space below it isn't
    // the page's own and takes no filter, so in Dark it showed white under the page.)
    // (The hover test's "none" on Docs' home page: as now, without the look's filter there: QA, H.)
    if (DOCS_HOME && hoverMode === "none") return "";
    // (Its "b": small parts, no filter over the window: QA, H-D.)
    if (DOCS_HOME && hoverMode === "b") return fineCss(look, v);
    const whole = `html { filter: ${v} !important; }` + (LOOK_WHITE[look] ? ` html { min-height: 100vh !important; }` : "");
    // Never Word's frame handling on a Docs page: a big frame there (Share, a file picker) made
    // the part holding it go unfiltered, bright in Dark (QA, 1.81.14; since add-on 2.7).
    if (HOST === "docs.google.com") return whole;
    const frame = bigFrame();
    if (!frame) return whole;
    for (let e = frame.parentElement; e; e = e.parentElement) e.setAttribute("data-haint-holds-frame", "");
    return `body > :not(iframe):not(:has(iframe)) { filter: ${v} !important; }`
      + (LOOK_WHITE[look] ? `\n[data-haint-holds-frame] { background-color: ${LOOK_WHITE[look]} !important; }` : "");
  }
  // Google's apps grid (top right on Docs' home page): its menu is a page the lock refuses
  // ("Something went wrong"), and every app in it is one Haint Blue doesn't open. Put away.
  const tidyStyle = document.createElement("style");
  tidyStyle.textContent = `[aria-label="Google apps"], a[href^="https://www.google.com/intl/"][href*="/about/products"] { display: none !important; }`;
  // No AI (Austin, 1.81.12: Haint Blue says so, and Gemini showed up in Docs): Gemini's and
  // Copilot's buttons, menus, prompt bars and pop-ups put away, in every look and mode, in every
  // frame. Their places come from Stevo's AI Blocklist (github.com/Stevoisiak/Stevos-AI-Blocklist,
  // MIT, as of 2026-12-08), plus a button naming them in a toolbar or menu bar: only there, never
  // where Docs or Word shows the writer's own words (a document's or tab's name, a spelling
  // suggestion) that might say "Gemini" (QA, 1.81.12). The add-on's network rules
  // (noai-rules.json) also block Docs' Gemini requests (the list blocks that address for Drive;
  // Docs is our own addition), so a prompt left over can't answer. Docs draws some things on its
  // page canvas, where no style reaches them.
  const NO_AI = HOST === "docs.google.com" ? [
    "#docs-sidekick-gen-ai-promo-button-container", "#docs-sidekick-button-container",
    ".superfab-aitextgeneratormenu-button", "#docs-gemini-menu", ".ai-standard-menu-item",
    ".apps-menuitem:has(.goog-menuitem-label[aria-label=\"Gemini 2\"])",
    ".apps-menuitem:has([aria-label=\"Audio buttons f5\"], [aria-label=\"Audio buttons New f5\"])",
    ".apps-menuitem:has([aria-label=\"Audio f6\"], [aria-label=\"Audio New f6\"])", "#textToSpeechToolbarButton",
    ".WithHideTransition.kixWizBarkickWrapper",                         // "Write with Gemini" bar
    ".appsElementsCalloutIsPrimary.appsElementsCalloutAnchorPaddingContainer",
    ".inlineFabBubbleContainerRefineButtonContainer",                  // "Refine" on a selection
    ".building-blocks-sidekick-entrypoint-button", ".building-blocks-promo-container",
    ":is(#docs-toolbar-wrapper, #docs-menubar, [role=toolbar], [role=menubar]) :is(button, [role=button]):is([aria-label*=\"Gemini\" i], [data-tooltip*=\"Gemini\" i])",
  ] : (WORD_TOP || WORD_FRAME) ? [
    "#CopilotDABContainer",                                             // the floating Copilot button
    ":has(> * > #CopilotChat-group)",                                   // its ribbon group
    "[aria-label=\"Explore Copilot section.\"]", "[role=region][aria-label=\"Try Copilot\"]",
    "[aria-label=\"copilot\"]",
    ":is([role=toolbar], [role=menubar], [role=tablist]) :is(button, [role=button], [role=tab]):is([aria-label*=\"Copilot\" i], [title*=\"Copilot\" i])",
  ] : [];
  const noAiStyle = document.createElement("style");
  // (One rule each: a selector a browser doesn't know would void a whole list.)
  noAiStyle.textContent = NO_AI.map((sel) => sel + " { display: none !important; }").join("\n");
  const accentStyle = document.createElement("style");
  accentStyle.textContent = `::selection { background: rgba(127, 182, 187, 0.45); }`;

  const focusStyle = document.createElement("style");
  focusStyle.textContent = (FOCUS_HIDE.length ? FOCUS_HIDE.join(",\n") + " { display: none !important; }\n" : "") + `
    .haint-focus-away { display: none !important; }
    ${DOCS ? `/* Colours only: Docs lays out its own minimal editor, and works out where a click
              lands from that layout. 1.66 added room above the page and set the editor's height:
              clicks then landed a line below the pointer, and scrolling stopped. */
              html:root, :root > body { background: var(--haint-page, ${DESK}) !important; }
              ${DOCS_DESK_CSS}` : ""}
    ${WORD_FRAME ? `/* Word places its parts by fixed offsets: close the gaps the bars leave */
              #application, #WACAppBase, #WACContainer { top: 0 !important; bottom: 0 !important; height: auto !important; }
              #WACScroller, #WACContainer, #WACAppBase, #application { background: ${DESK} !important; }` : ""}`;

  // The ghost button and its menu. They live in the page's top layer, so the look's filter
  // doesn't gray them out.
  let button = null, label = null, menu = null, menuApps = null;
  const APP_HERE = DOCS || DOCS_HOME ? "docs" : "word";
  // Docs' home for this document's account: /document/u/N/ in its address, else its authuser=
  // (a number, or the account's address), else the first account.
  const HOME_URL = DOCS || DOCS_HOME ? (() => {
    const n = (PATH.match(/^\/document\/u\/(\d+)\//) || [])[1];
    if (n) return `https://docs.google.com/document/u/${n}/`;
    let who = null;
    try { who = new URLSearchParams(location.search).get("authuser"); } catch (e) { /* */ }
    if (who && /^\d{1,2}$/.test(who)) return `https://docs.google.com/document/u/${who}/`;
    if (who && who.includes("@")) return `https://docs.google.com/document/u/0/?authuser=${encodeURIComponent(who)}`;
    return "https://docs.google.com/document/u/0/";
  })() : "https://word.cloud.microsoft/";
  // What the ghost's menu holds, said on hover (so people know where the way back is).
  const GHOST_SAYS = DOCS_HOME ? "Focus mode & apps" : DOCS ? "Toolbar, documents & apps" : "Toolbar, home & apps";
  function makeButton() {
    button = document.createElement("button");
    button.type = "button";
    button.className = "haint-ghost";
    if ("popover" in button) button.setAttribute("popover", "manual");
    button.style.cssText = `position:fixed;inset:auto 18px 18px auto;width:40px;height:40px;border-radius:20px;
      border:1px solid rgba(255,255,255,.12);padding:0;margin:0;background:${INK};cursor:pointer;opacity:.55;
      display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.18);
      transition:opacity .2s;z-index:2147483647;overflow:visible;color-scheme:normal;`;
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("width", "18"); svg.setAttribute("height", "23"); svg.setAttribute("viewBox", "0 0 150 194");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVGNS, "path");
    path.setAttribute("fill", HAINT); path.setAttribute("d", GHOST);
    svg.appendChild(path); button.appendChild(svg);
    // A small label to its left on hover, so people know what the ghost holds (GHOST_SAYS).
    // Drawn by the page rather than as a browser tooltip, which is slow to appear and easy
    // to miss.
    label = document.createElement("span");
    label.className = "haint-ghost-label";
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = `position:absolute;right:50px;top:50%;transform:translate(4px,-50%);
      padding:6px 10px;border-radius:7px;background:${INK};color:#f4f1ea;border:1px solid rgba(255,255,255,.12);
      font:500 12.5px/1.2 system-ui,"DejaVu Sans",sans-serif;letter-spacing:normal;text-transform:none;
      white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .15s,transform .15s;
      box-shadow:0 2px 10px rgba(0,0,0,.18);`;
    button.appendChild(label);
    const hover = (on) => {
      button.style.opacity = on ? "1" : ".55";
      label.style.opacity = on ? "1" : "0";
      label.style.transform = on ? "translate(0,-50%)" : "translate(4px,-50%)";
    };
    button.addEventListener("mouseenter", () => hover(!menuOpen()));
    button.addEventListener("mouseleave", () => hover(false));
    button.addEventListener("focus", () => hover(!menuOpen()));
    button.addEventListener("blur", () => hover(false));
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      hover(false);
      if (menuOpen()) closeMenu(false); else openMenu(e.detail === 0);
    });
    button.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); openMenu(true); }
    });
  }
  function showButton(on) {
    if (on && !button.isConnected) {
      document.documentElement.appendChild(button);
      try { button.showPopover && button.showPopover(); } catch (e) { /* plain fixed button */ }
    }
    if (!on && button.isConnected) { closeMenu(false); button.remove(); }
  }
  // Focus mode on or off: the panel's one setting, for every app and page (Austin, AQ on 1.81.29:
  // "I should never turn off focus mode somewhere and see it function as the opposite choice
  // anywhere else"). bg.js saves it and has the redirect follow before it answers; this page then
  // goes by the answer like any other (no state of its own), and the others are told.
  let ghostAsked = false;
  function toggleFocus() {
    ghostAsked = true;
    send({ q: "focus", on: !last.focus }, (r) => {
      if (r && r.ok && KNOWN.includes(r.look)) apply(Object.assign({ fromBackground: true }, r));
      else { ghostAsked = false; check(); }
    }, () => { ghostAsked = false; check(); });
  }

  // The menu: a small ink card above the ghost.
  const menuOpen = () => !!(menu && menu.isConnected);
  function menuItem(text, role, act, hint) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "haint-menu-item";
    b.setAttribute("role", role || "menuitem");
    b.tabIndex = -1;
    b.style.cssText = `display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:8px 12px;border:0;border-radius:8px;
      background:transparent;color:#f4f1ea;font:500 13.5px/1.25 system-ui,"DejaVu Sans",sans-serif;text-align:left;
      letter-spacing:normal;text-transform:none;cursor:pointer;outline:none;`;
    const t = document.createElement("span");
    t.style.cssText = "flex:1;display:flex;flex-direction:column;gap:2px;";
    const main = document.createElement("span");
    main.textContent = text;
    t.appendChild(main);
    if (hint) {
      const h = document.createElement("span");
      h.className = "haint-menu-hint";
      h.textContent = hint;
      h.style.cssText = "font-weight:400;font-size:12px;color:#a8a397;";
      t.appendChild(h);
    }
    b.appendChild(t);
    const lit = (on) => { b.style.background = on ? "rgba(255,255,255,.09)" : "transparent"; };
    b.addEventListener("mouseenter", () => { lit(true); b.focus({ preventScroll: true }); });
    b.addEventListener("mouseleave", () => lit(false));
    b.addEventListener("focus", () => lit(true));
    b.addEventListener("blur", () => lit(false));
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); act(); });
    return b;
  }
  function focusSwitch(on) {   // the small switch at the right of "Focus mode"
    const sw = document.createElement("span");
    sw.className = "haint-switch";
    sw.setAttribute("aria-hidden", "true");
    sw.style.cssText = `flex:none;width:30px;height:18px;border-radius:9px;position:relative;transition:background .15s;
      background:${on ? HAINT : "rgba(255,255,255,.22)"};`;
    const knob = document.createElement("span");
    knob.style.cssText = `position:absolute;top:2px;left:${on ? 14 : 2}px;width:14px;height:14px;border-radius:7px;
      background:#fff;transition:left .15s;box-shadow:0 1px 2px rgba(0,0,0,.25);`;
    sw.appendChild(knob);
    return sw;
  }
  // The menu's Focus mode row, as the one setting has it now (also when it changes elsewhere).
  function focusRow(row, on) {
    row.setAttribute("aria-checked", String(on));
    const hint = row.querySelector(".haint-menu-hint");
    // (Docs' home page: what documents open as. Off said "Just the page, no menus" too: QA, AX.)
    if (hint) hint.textContent = DOCS_HOME ? (on ? "Just the page, no menus" : "Documents open with menus")
      : on ? "Just the page" : DOCS ? "Menus and toolbar showing" : "Ribbon showing";
    const old = row.querySelector(".haint-switch");
    if (old) old.replaceWith(focusSwitch(on)); else row.appendChild(focusSwitch(on));
  }
  function buildMenu() {
    menu = document.createElement("div");
    menu.className = "haint-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Haint Blue");
    if ("popover" in menu) menu.setAttribute("popover", "manual");
    menu.style.cssText = `position:fixed;inset:auto 18px 68px auto;margin:0;min-width:236px;max-width:300px;padding:6px;
      border-radius:12px;border:1px solid rgba(255,255,255,.12);background:${INK};color:#f4f1ea;
      box-shadow:0 8px 28px rgba(0,0,0,.28);z-index:2147483647;color-scheme:normal;overflow:visible;
      opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s;`;
    const focus = menuItem(DOCS_HOME ? "Open documents in focus mode" : "Focus mode", "menuitemcheckbox",
      () => { closeMenu(false); toggleFocus(); }, " ");
    focus.dataset.item = "focus";
    focusRow(focus, !!last.focus);
    menu.appendChild(focus);
    const atHome = DOCS_HOME || (WORD_TOP && HOST === "word.cloud.microsoft" && /^\/?$/.test(PATH));
    if (!atHome) {
      const home = menuItem(DOCS ? "All documents" : "Word home", "menuitem", () => { closeMenu(false); location.href = HOME_URL; },
                            DOCS ? "Docs' home page" : "Your recent documents");
      home.dataset.item = "home";
      home.dataset.href = HOME_URL;
      menu.appendChild(home);
    }
    menuApps = document.createElement("div");
    menuApps.setAttribute("role", "group");
    menu.appendChild(menuApps);
    send({ q: "apps" }, (r) => {
      const others = (r && Array.isArray(r.apps) ? r.apps : []).filter((a) => a && a.id && a.id !== APP_HERE);
      if (!others.length || !menuApps) return;
      const line = document.createElement("div");
      line.setAttribute("role", "separator");
      line.style.cssText = "height:1px;margin:6px 8px;background:rgba(255,255,255,.12);";
      menuApps.appendChild(line);
      for (const a of others) {
        const it = menuItem("Switch to " + (a.label || a.id), "menuitem", () => { closeMenu(false); send({ q: "switch", app: a.id }); });
        it.dataset.item = "switch-" + a.id;
        menuApps.appendChild(it);
      }
    });
    menu.addEventListener("keydown", (e) => {
      const items = [...menu.querySelectorAll(".haint-menu-item")];
      const i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = items.length;
        if (n) items[((i < 0 ? (e.key === "ArrowDown" ? -1 : 0) : i) + (e.key === "ArrowDown" ? 1 : n - 1)) % n].focus();
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault(); if (items.length) items[e.key === "Home" ? 0 : items.length - 1].focus();
      } else if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation(); closeMenu(true);
      } else if (e.key === "Tab") {
        closeMenu(false);
      }
    });
  }
  function openMenu(byKeyboard) {
    if (menuOpen()) return;
    tourDone();                                   // the ghost found: no need to show it
    buildMenu();
    document.documentElement.appendChild(menu);
    try { menu.showPopover && menu.showPopover(); } catch (e) { /* plain fixed menu */ }
    requestAnimationFrame(() => { if (menu) { menu.style.opacity = "1"; menu.style.transform = "none"; } });
    button.setAttribute("aria-expanded", "true");
    if (byKeyboard) { const first = menu.querySelector(".haint-menu-item"); if (first) first.focus(); }
    setTimeout(() => {
      document.addEventListener("pointerdown", outside, true);
      window.addEventListener("blur", closeOnBlur);
    }, 0);
  }
  function closeMenu(refocus) {
    if (!menu) return;
    document.removeEventListener("pointerdown", outside, true);
    window.removeEventListener("blur", closeOnBlur);
    menu.remove();
    menu = null; menuApps = null;
    if (button) {
      button.setAttribute("aria-expanded", "false");
      if (refocus) button.focus();
    }
  }
  function outside(e) { if (menu && !menu.contains(e.target) && e.target !== button && !button.contains(e.target)) closeMenu(false); }
  function closeOnBlur() { closeMenu(false); }

  // The first-run tour: three short cards above the ghost, the first time focus mode is on in
  // a document, once on this Haint Blue (in whichever app comes first: the panel keeps the
  // mark, and says "tour": "new" or "seen" with the look). Opening the ghost's menu counts
  // as having found the way. (1.71 to 1.75 kept the mark in each app's own browser storage,
  // so Docs and Word each showed it once; a mark left there still counts.)
  let tour = null, tourState = "unknown", tourTimer = 0;
  const STORE = (() => { try { return chrome.storage && chrome.storage.local; } catch (e) { return null; } })();
  function tourDone() {
    tourState = "done";
    if (tour) { tour.remove(); tour = null; }
    if (button) button.style.boxShadow = "0 2px 10px rgba(0,0,0,.18)";
    if (last) last.tour = "seen";
    send({ q: "tour-seen" });
  }
  function maybeTour() {
    if (tourState !== "unknown" || !TOP || !(DOCS || WORD_TOP) || tourTimer || last.tour !== "new") return;
    tourTimer = setTimeout(() => {
      const go = () => {
        if (tourState === "unknown" && last.tour === "new" && focusOn && button && button.isConnected && !menuOpen()) startTour();
        else tourTimer = 0;
      };
      try {
        if (!STORE) return go();
        STORE.get("haintTour", (r) => {
          if (!chrome.runtime.lastError && r && r.haintTour === "done") return tourDone();   // seen before 1.76
          go();
        });
      } catch (e) { go(); }
    }, 1500);
  }
  function startTour() {
    tourState = "showing";
    const where = DOCS ? "Docs'" : "Word's";
    const STEPS = [
      ["Just your page", `Focus mode puts ${where} menus and toolbar away while you write. Everything still works: type, select, and use the shortcuts you know.`],
      ["The ghost is your way back", `Click the ghost to turn focus mode off, see all your documents, or switch to another app.`],
      ["Turn it off any time", "Focus mode is one setting for every app: switch it here with the ghost, or in the panel (the ghost at the top left of the screen)."],
    ];
    tour = document.createElement("div");
    tour.className = "haint-tour";
    tour.setAttribute("role", "dialog");
    tour.setAttribute("aria-label", "Focus mode tour");
    if ("popover" in tour) tour.setAttribute("popover", "manual");
    tour.style.cssText = `position:fixed;inset:auto 18px 70px auto;margin:0;width:300px;padding:16px 16px 12px;border-radius:14px;
      border:1px solid rgba(255,255,255,.12);background:${INK};color:#f4f1ea;box-shadow:0 10px 32px rgba(0,0,0,.3);
      font:400 13.5px/1.45 system-ui,"DejaVu Sans",sans-serif;letter-spacing:normal;text-transform:none;text-align:left;
      z-index:2147483647;color-scheme:normal;overflow:visible;`;
    const count = document.createElement("div");
    count.className = "haint-tour-count";
    count.style.cssText = `font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:${HAINT};margin-bottom:6px;`;
    const title = document.createElement("div");
    title.className = "haint-tour-title";
    title.style.cssText = "font-size:15.5px;font-weight:600;margin-bottom:6px;color:#fff;";
    const body = document.createElement("div");
    body.className = "haint-tour-body";
    body.style.cssText = "color:#d9d4c8;";
    const row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-top:14px;";
    const skip = document.createElement("button");
    const next = document.createElement("button");
    for (const [b, primary] of [[skip, false], [next, true]]) {
      b.type = "button";
      b.style.cssText = `font:600 13px/1 system-ui,"DejaVu Sans",sans-serif;padding:8px 14px;border-radius:8px;cursor:pointer;margin:0;
        letter-spacing:normal;text-transform:none;border:1px solid ${primary ? HAINT : "transparent"};
        background:${primary ? HAINT : "transparent"};color:${primary ? INK : "#a8a397"};`;
    }
    skip.className = "haint-tour-skip"; skip.textContent = "Skip";
    next.className = "haint-tour-next";
    row.appendChild(skip); row.appendChild(next);
    // A small tail pointing down at the ghost.
    const tail = document.createElement("span");
    tail.setAttribute("aria-hidden", "true");
    tail.style.cssText = `position:absolute;right:13px;bottom:-7px;width:12px;height:12px;background:${INK};transform:rotate(45deg);
      border-right:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);`;
    tour.append(count, title, body, row, tail);
    let step = 0;
    const show = () => {
      count.textContent = `${step + 1} of ${STEPS.length}`;
      title.textContent = STEPS[step][0];
      body.textContent = STEPS[step][1];
      next.textContent = step === STEPS.length - 1 ? "Got it" : "Next";
      skip.style.visibility = step === STEPS.length - 1 ? "hidden" : "visible";
      tour.dataset.step = String(step + 1);
      // Step 2 points at the ghost: a soft Haint Blue ring around it.
      if (button) button.style.boxShadow = step === 1 ? `0 0 0 4px rgba(127,182,187,.55), 0 2px 10px rgba(0,0,0,.18)` : "0 2px 10px rgba(0,0,0,.18)";
    };
    next.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (++step >= STEPS.length) tourDone(); else show(); });
    skip.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); tourDone(); });
    tour.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); tourDone(); } });
    show();
    document.documentElement.appendChild(tour);
    try { tour.showPopover && tour.showPopover(); } catch (e) { /* plain fixed card */ }
  }

  const root = () => document.head || document.documentElement;
  const put = (el, on, where) => {
    if (on && !el.isConnected) (where || root()).appendChild(el);
    if (!on && el.isConnected) el.remove();
  };

  function writingEl() {
    if (!WRITING) return null;
    if (WORD_TOP) {   // the biggest frame on the page
      let best = null, area = 0;
      for (const f of document.querySelectorAll("iframe")) {
        const r = f.getBoundingClientRect();
        if (r.width * r.height > area) { area = r.width * r.height; best = f; }
      }
      return area > 200 * 200 ? best : null;
    }
    const w = document.querySelector(WRITING);
    if (w || !WORD_FRAME || !document.body) return w;
    // Word's own page, laid out differently than expected: the biggest box at the middle of
    // the screen that still fits on it.
    let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (!e || e === document.body || e === document.documentElement) return null;
    while (e.parentElement && e.parentElement !== document.body) {
      const r = e.parentElement.getBoundingClientRect();
      if (r.height > innerHeight + 2 || r.width > innerWidth + 2 || r.top < -2) break;
      if (document.querySelector(FOCUS_HIDE.join(",")) && e.parentElement.contains(document.querySelector(FOCUS_HIDE.join(",")))) break;
      e = e.parentElement;
    }
    const r = e.getBoundingClientRect();
    return r.height > 200 && r.width > 200 ? e : null;
  }
  function writingVisible() {
    if (!WRITING) return true;
    const w = writingEl();
    if (!w) return false;
    const r = w.getBoundingClientRect();
    return r.height > 150 && r.width > 150;
  }
  // Put away the bars that sit wholly above or below the writing area: at each level from
  // the writing area up, its neighbors that are short and entirely outside its top or bottom.
  function putAwayBars() {
    if (DOCS) return;   // Docs' minimal editor has none, and moving its page under Docs is what broke clicks
    const w = writingEl();
    if (!w) return;
    const wr = w.getBoundingClientRect();
    for (let n = w; n && n.parentElement && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      for (const s of n.parentElement.children) {
        if (s === n || s === button || /^(SCRIPT|STYLE|LINK|svg)$/i.test(s.tagName) || s.classList.contains("haint-focus-away")) continue;
        const r = s.getBoundingClientRect();
        if (r.height <= 0 || r.width <= 0 || r.height > 220) continue;
        if (r.bottom <= wr.top + 2 || (r.top >= wr.bottom - 2 && r.height < 80)) s.classList.add("haint-focus-away");
      }
    }
  }
  function bringBackBars() {
    for (const e of document.querySelectorAll(".haint-focus-away")) e.classList.remove("haint-focus-away");
  }

  // Google Docs has a focused editor of its own: the document's /view?rm=minimal address,
  // no title, menus or toolbar, still fully editable. Focus mode opens documents that way, and
  // focus mode off (the panel, or any ghost: one setting) reopens the document's usual /edit page.
  // If Docs ever refuses the address, focus mode stays off for the page instead of going round in
  // circles: three hops in 30 seconds that nobody asked for. Focus mode turned on or off (the panel
  // or a ghost) is someone asking, and starts the count again (1.67 counted those too: a fourth
  // toggle within 30 seconds was refused).
  // A document's /edit or minimal editor address, now (not only at the page's start: AP).
  const DOC_ADDRESS = /^\/document\/(u\/\d+\/)?d\/[^/]+\/(edit|view)$/;
  const docsPage = () => DOCS && TOP && DOC_ADDRESS.test(curPath());
  // Which page, for the probe and the layout snapshot.
  const pageName = () => (docsMinimal() ? "minimal" : /\/create$/.test(curPath()) ? "create" : "edit");
  // What turned focus mode on or off, for the layout snapshot: the standing setting (a document
  // opened with focus mode on), the panel changing it, or the ghost (QA, 1.81.18).
  let hopWhy = "the focus setting";
  function docsMinimal() { return /\/view$/.test(curPath()) && new URLSearchParams(location.search).get("rm") === "minimal"; }
  // reload: go even to the address the page is at (a page whose look was set up for another kind
  // of page: AP).
  // A hop already on its way from this page: another to the same address does nothing (QA, AY on
  // 1.81.30: focus turned on with a document open started it twice on the 11", the first aborted,
  // ERR_ABORTED then client_redirect; two answers in one moment, the panel's note and a check).
  // Pending for 10 s at most: a hop that never left (refused, offline) can be tried again.
  let hopTo = null, hopAt = 0;
  function docsGo(minimal, reload) {
    const u = new URL(location.href);
    if (minimal) { u.pathname = u.pathname.replace(/\/edit$/, "/view"); u.searchParams.set("rm", "minimal"); }
    else { u.pathname = u.pathname.replace(/\/view$/, "/edit"); u.searchParams.delete("rm"); }
    if (u.href === location.href && !reload) return;
    if (hopTo === u.href && performance.now() - hopAt < 10000) return;
    try {
      const now = Date.now(), t = JSON.parse(sessionStorage.getItem("haintHops") || "[]").filter((x) => now - x < 30000);
      if (t.length >= 3) { broken = true; return; }
      sessionStorage.setItem("haintHops", JSON.stringify(t.concat(now)));
    } catch (err) { /* no storage: go anyway */ }
    try { sessionStorage.setItem("haintFrom", `${hopWhy}: focus ${minimal ? "on" : "off"}`); } catch (err) { /* */ }
    hopTo = u.href; hopAt = performance.now();
    location.replace(u.href);
  }
  function asked() { try { sessionStorage.removeItem("haintHops"); } catch (err) { /* */ } }
  // A new document (/create) that Docs swaps to /d/ID/edit by history with focus on: the hop to the
  // minimal editor reloads the page, ~0.5 s after it shows on the 11" (QA, AS on 1.81.30). If the
  // writer has already typed, clicked or pressed a key there, the page stays: /edit in focus mode's
  // style (its bars put away), until the focus setting changes. One line per new document: how long
  // after the page's start Docs swapped the address, and whether it hopped or stayed.
  const CREATE = DOCS && TOP && /\/create$/.test(PATH);
  const createT0 = performance.now();
  let touched = "", stay = false, swapSaid = false, touchPoll = 0;
  // Docs takes typing in a same-origin frame of its own (its text event target), whose keys never
  // reach this window; focus going into it gives this window a blur and no focusin (Chromium,
  // tested). So that frame's window is watched too, found at the blur, and by a short check every
  // 200 ms until the swap (focus already in it when the window got focus), 10 s at most.
  const watched = new WeakSet();
  function watchTouch(w) {
    if (!w || watched.has(w)) return;
    try {
      for (const [type, why] of [["keydown", "key"], ["input", "input"], ["pointerdown", "pointer"]]) {
        w.addEventListener(type, (e) => { if (e.isTrusted && !touched) touched = why; }, { capture: true, passive: true });
      }
      watched.add(w);
    } catch (e) { /* another origin's frame: not Docs' text target */ }
  }
  const watchFocusedFrame = () => {
    const a = document.activeElement;
    if (a && a.tagName === "IFRAME") { try { watchTouch(a.contentWindow); } catch (e) { /* */ } }
  };
  if (CREATE) {
    watchTouch(window);
    addEventListener("blur", (e) => { if (e.target === window) watchFocusedFrame(); }, true);
    touchPoll = setInterval(() => { if (swapSaid || performance.now() - createT0 > 10000) clearInterval(touchPoll); else watchFocusedFrame(); }, 200);
  }
  function createSwap(minimal) {
    if (!CREATE || swapSaid) return;
    swapSaid = true;
    clearInterval(touchPoll);
    stay = minimal && !!touched;
    send({ q: "create", line: "swap " + Math.round(performance.now() - createT0) + " ms after start, "
      + (!minimal ? "focus off: stayed" : stay ? "stayed (" + touched + ")" : "hop") });
  }
  let focusOn = false, broken = false, last = {};
  // For the keyholder's testing only (QA, 1.81.14: a toolbar that took no clicks on a Mac, where
  // CI can't sign in): with /var/lib/carrel/look-probe present (the panel says probe), Alt+click
  // shows, by the pointer, what the page has there, the click itself held back: the element and
  // its ancestors, and the page part it's in (its position, z-index and filter), for a photo.
  let probeOn = false, probeLabel = null;
  const probeName = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "")
    + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  function probe(e) {
    if (!probeOn || !e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const lines = [];
    for (let n = hit; n && n !== document.documentElement && lines.length < 7; n = n.parentElement) lines.push(probeName(n));
    let part = hit;
    while (part && part.parentElement && part.parentElement !== document.body && part.parentElement !== document.documentElement) part = part.parentElement;
    if (part && part.nodeType === 1) {
      const cs = getComputedStyle(part);
      lines.push(`part ${probeName(part)}: ${cs.position} z ${cs.zIndex}, filter ${cs.filter.replace(/^url\("?(.*?)"?\)$/, "$1")}`
        + (part.hasAttribute("data-haint-lift") ? ", lifted" : "") + (part.hasAttribute("data-haint-parts") ? ", wrapper" : ""));
    }
    const chromeEl = document.getElementById("docs-chrome");
    lines.push(`at ${e.clientX},${e.clientY}; in Docs' title bar and menus: ${!!(chromeEl && hit && chromeEl.contains(hit))}`);
    if (probeLabel) probeLabel.remove();
    probeLabel = document.createElement("div");
    if ("popover" in probeLabel) probeLabel.setAttribute("popover", "manual");
    probeLabel.style.cssText = `position:fixed;margin:0;left:${Math.min(e.clientX + 12, innerWidth - 470)}px;top:${Math.min(e.clientY + 12, innerHeight - 170)}px;
      max-width:450px;padding:8px 10px;border-radius:8px;background:${INK};color:#f4f1ea;font:12px/1.35 monospace;
      white-space:pre-wrap;z-index:2147483647;pointer-events:none;border:1px solid ${HAINT};`;
    probeLabel.textContent = lines.join("\n");
    document.documentElement.appendChild(probeLabel);
    try { probeLabel.showPopover && probeLabel.showPopover(); } catch (err) { /* a fixed label */ }
    const mine = probeLabel;
    setTimeout(() => { if (probeLabel === mine) { mine.remove(); probeLabel = null; } }, 10000);
  }
  if (TOP) for (const t of ["pointerdown", "mousedown", "click"]) window.addEventListener(t, probe, true);

  // bg.js's pre-paint file (pre/*.css) colours html and body until html says the look is in:
  // marked in the same task as the look's own style, so no frame falls between the two.
  function mark(look) {
    const h = document.documentElement;
    if (h && h.getAttribute("data-haint-look") !== look) {
      h.setAttribute("data-haint-look", look);
      if (probeT && probeT.mark === undefined) probeT.mark = Math.round(performance.now());
    }
  }
  // The look in, with html and body in bg, in one task (no frame between the style and the mark).
  function paint(look, bg) {
    if (!(TOP || WORD_FRAME)) return;
    put(filters, look !== "color", document.documentElement);
    const css = lookCss(look, bg);
    if (lookStyle.textContent !== css) lookStyle.textContent = css;
    put(lookStyle, !!css);
    mark(look);
  }
  // Html and body's colour on a Docs document page: the desk while the page is, or is going to
  // be, Docs' minimal editor (focus wanted here), else the look's white.
  function pageBg(look, s) {
    return DOCS_PARTS && FOCUS_APP && s.focus && !broken ? LOOK_DESK[look] : LOOK_WHITE[look] || "#ffffff";
  }
  // Before a hop between /edit and the minimal editor: the page left behind keeps its look
  // (2.18's hold() replaced it with the colour alone, so a drawn /edit page showed Docs
  // unfiltered until the next page came; and the hop out had no hold: QA, U, 1.81.22) in the
  // colour the next page starts in (bg.js's pre-paint file: the desk while focus mode is on).
  function hold(look, bg) {
    if (!LOOKS[look]) return;
    paint(look, bg);
  }

  function apply(s) {
    if (!["paper", "dark", "color"].includes(s.look)) return;   // no look known yet (check)
    probeOn = !!s.probe;
    if (last.focus !== undefined && !!s.focus !== !!last.focus) { asked(); broken = false; stay = false; hopWhy = ghostAsked ? "the ghost" : "the panel"; }
    ghostAsked = false;
    last = s;
    // A docs.google.com page set up for another kind of page whose address became a document's by
    // history (AP: Docs' templates, or any way in other than /d/ and /create, not seen yet): one
    // replace to the document, so it's set up as one (the minimal editor with focus on, else /edit).
    if (TOP && HOST === "docs.google.com" && !DOCS && DOC_ADDRESS.test(curPath()) && !broken) {
      hold(s.look, LOOK_WHITE[s.look] || "#ffffff");
      docsGo(!!s.focus, true);
      if (!broken) return;
    }
    if (docsPage() && !broken) {
      const minimal = !!s.focus;
      // (A plain /view page, someone's read-only link, is left alone when focus is off.)
      const onEdit = /\/edit$/.test(curPath());
      if (onEdit) createSwap(minimal);
      // The page left behind for the minimal editor takes the desk's colour first: it was left
      // white, the flash between Docs' home page and a document (QA, 1.81.20). (bg.js's
      // pre-paint file usually has it so from the first frame; this, when it hasn't.)
      if (minimal && onEdit && !stay) { hold(s.look, LOOK_DESK[s.look]); docsGo(true); if (!broken) return; }
      // Focus off: bg.js took its redirect out before any page heard of it (docFocus), so /edit stays.
      if (!minimal && docsMinimal()) { hold(s.look, LOOK_WHITE[s.look]); docsGo(false); if (!broken) return; }
    }
    const look = s.look;
    // A snapshot a second after each look change on a Docs document page (QA, 1.81.18).
    if (DOCS_PARTS && drawn && drawn !== look) setTimeout(() => { try { send({ q: "layout", snap: layoutSnap("look " + look) }); } catch (e) { /* */ } }, 1000);
    drawn = look;
    paint(look, pageBg(look, s));
    put(accentStyle, look !== "color");
    if (TOP && (DOCS || DOCS_HOME)) put(tidyStyle, true);
    if (NO_AI.length) put(noAiStyle, true);
    // Focus mode: only on the apps' own pages, only once the page has drawn itself.
    const wantFocus = FOCUS_APP && s.focus && !broken;
    const ready = !!writingEl();
    if (wantFocus && ready && !focusOn) {
      put(focusStyle, true);
      focusOn = true;
      putAwayBars();
      window.dispatchEvent(new Event("resize"));   // the app lays itself out again
      setTimeout(() => {
        if (focusOn && !writingVisible()) {
          broken = true;                            // never hide the writing: give up for this page
          put(focusStyle, false); bringBackBars(); focusOn = false;
          paint(last.look, pageBg(last.look, last));   // (broken: the look's white again)
          window.dispatchEvent(new Event("resize"));
        }
      }, 1500);
    } else if (wantFocus && focusOn) {
      putAwayBars();                                // the app may have drawn a bar again
    } else if (!wantFocus && focusOn) {
      put(focusStyle, false); bringBackBars();
      focusOn = false;
      window.dispatchEvent(new Event("resize"));
    }
    // The button, on the writing app's own page (not sign-in), always: the one focus setting is
    // switched from any ghost or the panel, so each shows it, on or off (AQ).
    if (TOP && (DOCS || DOCS_HOME || WORD_TOP)) {
      if (!button) makeButton();
      const show = !!document.body;
      if (show) {
        if (label.textContent !== GHOST_SAYS) label.textContent = GHOST_SAYS;
        const state = s.focus ? "focus" : "off";
        if (button.dataset.state !== state) {
          button.dataset.state = state;
          button.setAttribute("aria-label", `Haint Blue: focus mode ${s.focus ? "on" : "off"}. ${GHOST_SAYS}`);
        }
        // The open menu's row follows the setting when it changes elsewhere (the panel, another app).
        const row = menu && menu.querySelector("[data-item=focus]");
        if (row && row.getAttribute("aria-checked") !== String(!!s.focus)) focusRow(row, !!s.focus);
      }
      showButton(show);
      if (show && focusOn) maybeTour();
      // (The tour is about focus mode: it goes when focus mode does.)
      if ((!show || !focusOn) && tour) { tour.remove(); tour = null; tourState = "unknown"; tourTimer = 0; }
    }
  }

  function send(message, reply, failed) {
    try {
      chrome.runtime.sendMessage(message, (r) => {
        if (chrome.runtime.lastError) { failed && failed(chrome.runtime.lastError); return; }
        reply && reply(r);
      });
    } catch (e) { failed && failed(e); /* the add-on is reloading */ }
  }
  // The look as the panel has it. An answer without a look this add-on knows (the panel not
  // answering, right after an update say) changes nothing: never Paper by default (QA,
  // 1.81.16: the first document after an update showed Paper while Dark was set), and never
  // focus mode either (such an answer says focus off). The page keeps the last state known
  // (applied again, as a page still drawing needs), or none yet, and asks again in half a
  // second. What each answer
  // brought in a page's first 10 s goes in Docs' layout snapshot.
  const KNOWN = ["paper", "dark", "color"];
  let drawn = null, retry = 0;
  const seen = [];
  // seen: each answer's look; "none" for an answer without one (null or missing alike), "no
  // answer", and "error" for an ask that came back as an error (QA, 1.81.18).
  const saw = (what) => { if (seen.length < 12 && performance.now() < 10000) seen.push([Math.round(performance.now() / 100) / 10, what]); };
  function check() {
    send({ q: "look" }, (s) => {
      if (s && s.look === "haint") s = Object.assign({}, s, { look: "paper" });   // 1.2's name for Paper
      // (A page the hover test left alone asks only for the test's mode: hoverFollow.)
      if (alone) { if (s && KNOWN.includes(s.look)) hoverFollow(s); return; }
      saw(s ? (s.look == null ? "none" : s.look) : "no answer");
      // The hover test (QA, H): a home page takes the mode in the first answer, and starts again
      // in a new one (QA on 1.81.30: a reload that didn't happen measured "a" all along).
      let started = false;
      if (s && KNOWN.includes(s.look) && HOVER_PAGE) {
        if (hoverMode === null) {
          hoverMode = hoverOf(s);
          started = true;
          startHover();
        }
        if (hoverFollow(s)) return;                // (reloading into the new mode)
        if (hoverMode === "off" && HOVER_PAGE === "docs") {
          if (!alone) leaveAlone();
          if (started) hoverStartLine();
          return;
        }
      }
      if (s && KNOWN.includes(s.look)) {
        apply(Object.assign({ fromBackground: true }, s));
        if (started) hoverStartLine();
        return;
      }
      if (KNOWN.includes(last.look)) apply(Object.assign({}, last));   // the last state known, again
      if (!retry) retry = setTimeout(() => { retry = 0; check(); }, 500);
    }, () => saw("error"));
  }
  // H, the hover-lag baseline on Docs' home page (QA on 1.81.29; the keyholder's
  // /var/lib/carrel/hover-test, read by the panel; temporary: out in the cleanup version before
  // 2.0). "off": this page left alone (no look, no no-AI or tidy style, no ghost or tour; it asks
  // only for the test's mode), only the measuring; "none": as now without the look's filter; "a": as now; "b": the look in small parts (fineCss). On Docs'
  // home page and Word's, while the pointer moved in the last 5 s, one line per 5 s (30 a page at
  // most), numbers only: frame intervals (rAF), pointerover/mouseover durations from input to the
  // next paint (Event Timing, 16 ms and over), long animation frames (style+layout vs scripts;
  // they don't count GPU or compositor time, so slow frames with little of it point at paint,
  // filters, compositing), and which look the page has (one filter on html, parts, none).
  const HOVER_PAGE = !TOP ? null : DOCS_HOME ? "docs"
    : WORD_TOP && HOST === "word.cloud.microsoft" && /^\/?$/.test(PATH) ? "word" : null;
  let hoverMode = null, alone = false, hoverTagEl = null;
  const hoverOf = (s) => (["off", "none", "a", "b"].includes(s.hover) ? s.hover : "a");
  // "off" on Docs' home page: the look and everything of ours off. The page still asks every 2 s
  // (a message to bg.js, nothing on the page) for the test's mode only, so a change of the file
  // reaches it even if the browser's worker slept (QA on 1.81.30).
  function leaveAlone() {
    alone = true;
    for (const el of [noAiStyle, tidyStyle, lookStyle, accentStyle, focusStyle, filters]) put(el, false);
    if (button) showButton(false);
    // The pre-paint file steps aside as it does for the look (Docs' own colours, nothing of ours).
    document.documentElement.setAttribute("data-haint-look", "off");
  }
  // The panel's mode now: a page in another one starts again in it (location.reload: the page's
  // mode is fixed for its life, as each mode sets the page up differently). Once per new mode: a
  // page that reloaded into a mode within 30 s doesn't again (sessionStorage), so answers that
  // flip can't loop it; it keeps its mode and the tag says so. True when reloading.
  function hoverFollow(s) {
    const want = hoverOf(s);
    hoverTag(!!s.hoverSet || want !== "a" || hoverMode !== "a", want);
    if (want === hoverMode) return false;
    let done = [];
    try { done = JSON.parse(sessionStorage.getItem("haintHoverReload") || "[]").filter((x) => Date.now() - x[1] < 30000); } catch (e) { /* */ }
    if (done.some((x) => x[0] === want)) return false;
    try { sessionStorage.setItem("haintHoverReload", JSON.stringify(done.concat([[want, Date.now()]]))); } catch (e) { return false; }
    (window.__haintReload || (() => location.reload()))();
    return true;
  }
  // While the hover-test file sets the mode (the panel's hoverSet), a small tag at the top left
  // names the mode this page runs, so a photo of the screen says which mode was measured. In the
  // top layer, plain colours, no pointer events: not part of the look, never in the way.
  function hoverTag(on, want) {
    if (!document.body && on) return;               // (the next check)
    if (!on) { if (hoverTagEl) { hoverTagEl.remove(); hoverTagEl = null; } return; }
    if (!hoverTagEl) {
      hoverTagEl = document.createElement("div");
      hoverTagEl.className = "haint-hover-tag";
      if ("popover" in hoverTagEl) hoverTagEl.setAttribute("popover", "manual");
      hoverTagEl.style.cssText = `position:fixed;inset:8px auto auto 8px;margin:0;padding:3px 7px;border:0;border-radius:5px;
        background:#000;color:#fff;font:600 12px/1.3 monospace;pointer-events:none;z-index:2147483647;color-scheme:normal;`;
    }
    const text = "Hover test: " + hoverMode + (want !== hoverMode ? " (set " + want + ": reload)" : "");
    if (hoverTagEl.textContent !== text) hoverTagEl.textContent = text;
    if (!hoverTagEl.isConnected) {
      document.documentElement.appendChild(hoverTagEl);
      try { hoverTagEl.showPopover && hoverTagEl.showPopover(); } catch (e) { /* a plain fixed tag */ }
    }
  }
  const lookKind = () => (alone || !lookStyle.isConnected ? "none" : /data-haint-fine/.test(lookStyle.textContent) ? "fine " + fineInfo()
    : /html \{ filter/.test(lookStyle.textContent) ? "html"
    : /filter:/.test(lookStyle.textContent) ? "parts" : "none");
  // One line as each home page starts, before any pointer movement: which mode it runs, which look.
  function hoverStartLine() {
    send({ q: "hover", line: "hover " + HOVER_PAGE + " " + hoverMode + ": page start | look " + lookKind() });
    // ("b": which boxes are split and why: QA on 1.81.32, item 1.)
    if (hoverMode === "b" && !fineSaid && /^fine/.test(lookKind())) { fineSaid = "start"; fineSay("start"); }
  }
  function startHover() {
    let lastMove = -1e9, running = false, spanStart = 0, prev = 0, lines = 0;
    let frames = [], events = [], loafs = [];
    const types = (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes) || [];
    try {
      if (types.includes("event")) new PerformanceObserver((l) => {
        if (running) for (const e of l.getEntries()) if (e.name === "pointerover" || e.name === "mouseover") events.push(e.duration);
      }).observe({ type: "event", durationThreshold: 16 });
      if (types.includes("long-animation-frame")) new PerformanceObserver((l) => {
        if (!running) return;
        for (const e of l.getEntries()) {
          let script = 0;
          for (const x of e.scripts || []) script += x.duration;
          loafs.push([e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0, script]);
        }
      }).observe({ type: "long-animation-frame" });
    } catch (e) { /* measured without them */ }
    const pct = (a, q) => (a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(q * a.length))]) : 0);
    const stats = (a) => { const b = a.slice().sort((x, y) => x - y); return a.length + " p50 " + pct(b, 0.5) + " p95 " + pct(b, 0.95) + " max " + pct(b, 1); };
    function flush(t) {
      if (frames.length >= 10 && lines < 30) {
        let sl = 0, sc = 0;
        for (const [a, b] of loafs) { sl += a; sc += b; }
        lines++;
        send({ q: "hover", line: ("hover " + HOVER_PAGE + " " + hoverMode + ": raf " + stats(frames) + " >33 " + frames.filter((x) => x > 33).length
          + " | event " + (types.includes("event") ? stats(events) : "n/a")
          + " | loaf " + (types.includes("long-animation-frame") ? loafs.length + " style+layout " + Math.round(sl) + " ms script " + Math.round(sc) + " ms" : "n/a")
          + " | look " + lookKind()).slice(0, 250) });
        if (hoverMode === "b" && fineWatch) send({ q: "hover", line: ("hover " + HOVER_PAGE + " b: " + fineCost()).slice(0, 250) });
      }
      frames = []; events = []; loafs = []; spanStart = t;
    }
    function tick(t) {
      if (prev) frames.push(t - prev);
      prev = t;
      if (t - spanStart >= 5000) flush(t);
      if (performance.now() - lastMove > 5000 || lines >= 30) { flush(t); running = false; return; }
      raf(tick);
    }
    // (look-test.sh: headless Chrome under virtual time gives almost no frames, so it ticks a timer.)
    const raf = window.__haintRaf || requestAnimationFrame;
    addEventListener("pointermove", () => {
      lastMove = performance.now();
      if (running || lines >= 30) return;
      running = true; prev = 0; spanStart = lastMove; frames = []; events = []; loafs = [];
      raf(tick);
    }, { capture: true, passive: true });
  }

  // Docs' layout as this page has it, 3 s and 10 s after it starts, kept by the panel for the next
  // report (QA, 1.81.14): the faults Austin met signed in on the 11" (a half-drawn editor, a
  // toolbar that took no clicks) are what CI, signed out, never sees. Boxes and element names
  // only, never words; "covered" says the toolbar's middle isn't the toolbar's.
  function layoutSnap(at) {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
    const c = document.getElementById("docs-chrome"), bar = c && c.querySelector("[role=toolbar]");
    let hit = null, covered = null;
    const br = bar && bar.getBoundingClientRect();
    if (br && br.width > 0 && br.height > 0) {               // (focus mode puts the toolbar away)
      const r = br, e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), names = [];
      for (let n = e; n && n !== document.documentElement && names.length < 6; n = n.parentElement) names.push(probeName(n));
      hit = names.join(" < ");
      // (One of Docs' own dialogs over the toolbar is Docs', not a fault: QA, 1.81.18.)
      covered = e && c.contains(e) ? false : e && e.closest(".modal-dialog, [role=dialog], [role=alertdialog]") ? "dialog" : true;
    }
    let from = "";
    try { from = sessionStorage.getItem("haintFrom") || ""; } catch (err) { /* */ }
    // seen: [seconds after the page started, the look each answer brought] in its first 10 s;
    // drawn: the look this page last put on; filter: which of the look's filters its style
    // names, and how many elements answer to that name (a second one could be drawn instead).
    const named = (lookStyle.isConnected && (lookStyle.textContent.match(/url\(#(haint-[a-z]+)\)/) || [])[1]) || null;
    // doubled: the page's parts (and wrappers' children) filtered inside something filtered:
    // the look twice (Dark twice is light grey: QA, 1.81.18). middle: what's at the window's
    // middle, its part (body's child) and that part's filter, and how many filters lie over it.
    const filtered = (e) => getComputedStyle(e).filter !== "none";
    const under = (e) => { let n = 0; for (let a = e.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) if (filtered(a)) n++; return n; };
    let doubled = 0;
    for (const e of document.querySelectorAll("body > *, [data-haint-parts] > *")) if (filtered(e) && under(e)) doubled++;
    let middle = null;
    const m = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (m && m !== document.body && m !== document.documentElement) {
      let part = m;
      while (part.parentElement && part.parentElement !== document.body && part.parentElement !== document.documentElement) part = part.parentElement;
      middle = [probeName(m), probeName(part), getComputedStyle(part).filter, (filtered(m) ? 1 : 0) + under(m)];
    }
    return { addon: window.__haintLook, at, page: pageName(), look: last.look || null, from,
             seen: seen.slice(), drawn, filter: named ? [named, document.querySelectorAll("#" + named).length] : null,
             window: [innerWidth, innerHeight], chrome: box(c), chromeHeight: c ? c.style.height || null : null, toolbar: box(bar),
             editorContainer: box(document.getElementById("docs-editor-container")), editor: box(document.getElementById("docs-editor")),
             page_: box(document.querySelector(".kix-appview-editor")), tabsPanel: box(document.querySelector(".left-sidebar-container")),
             parts: document.querySelectorAll("[data-haint-parts]").length, lifted: !!(c && (c.hasAttribute("data-haint-lift") || c.hasAttribute("data-haint-lift-z"))),
             hit, covered, doubled, middle };
  }
  if (DOCS_PARTS) {
    for (const at of [3, 10]) {
      setTimeout(() => {
        try { send({ q: "layout", snap: layoutSnap(at) }); } catch (e) { /* a page going away */ }
        if (at === 10) try { sessionStorage.removeItem("haintFrom"); } catch (err) { /* */ }
      }, at * 1000);
    }
  }
  // The white opening a document on the 11" (QA, AD on 1.81.26: signed in, Dark, focus on; pre-doc
  // registered and matching both pages, so the white is the document page's own first paint). One
  // journal line per Docs document page load, for the first minutes after a browser session starts
  // (bg.js keeps only those): (a) whether a pre-paint file is in at document_start (its
  // --haint-pre marker) and html's colour then; (b) when, in ms from the navigation's start, html is
  // marked, the look's filter reaches body's parts, the first frame, and Docs' first content; (c)
  // every frame until 1.5 s after Docs' content shows (5 s at most), 5 points (the middle, and 25%
  // in from each corner): the topmost element there with a background of its own, and whether it
  // would show light (luma > 0.6 after the look's filter math, if a filter covers it). Element
  // shapes only (tag, id and class names, `*` for any with digits): never text or document ids.
  // For the cleanup before 2.0: goes, or stays within the window (QA's 5).
  const probeT = DOCS_PARTS ? { start: Math.round(performance.now()) } : null;
  // In a try: a throw here sits before check() below and would leave the page with no look (QA, AK).
  if (probeT) try {
    const hcs = getComputedStyle(document.documentElement);
    probeT.pre = hcs.getPropertyValue("--haint-pre").trim() || "none";
    const hex = (c) => {
      const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || "");
      if (!m) return null;
      if (m[4] !== undefined && +m[4] === 0) return null;                  // transparent
      return [+m[1], +m[2], +m[3]];
    };
    const hexText = (v) => (v ? "#" + v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("") : "none");
    probeT.html = hexText(hex(hcs.backgroundColor));
    // The registered pre-paint CSS goes in after this manifest script (1.81.27's VMs: "pre none,
    // html none" on pages the nav lines put under pre-doc), still before the page is parsed: read
    // again as the parser builds the page, until a pre file shows, html is marked or a frame comes.
    let again = "", mo = null;
    if (probeT.pre === "none") {
      mo = new MutationObserver(() => {
        const at = Math.round(performance.now());
        if (document.documentElement.hasAttribute("data-haint-look")) { again = "; at " + at + ": marked"; mo.disconnect(); return; }
        const c = getComputedStyle(document.documentElement), pre = c.getPropertyValue("--haint-pre").trim() || "none";
        again = "; at " + at + ": pre " + pre + ", html " + hexText(hex(c.backgroundColor));
        if (pre !== "none") mo.disconnect();
      });
      mo.observe(document, { childList: true, subtree: true });
    }
    probeT.again = () => again;
    // The look's filters as numbers (the feColorMatrix steps above, on sRGB 0..1; opaque colours).
    const mat = (m, v) => [0, 1, 2, 3].map((r) => m[r * 5] * v[0] + m[r * 5 + 1] * v[1] + m[r * 5 + 2] * v[2] + m[r * 5 + 4]);
    const clamp = (x) => Math.min(1, Math.max(0, x));
    const GRAY = M_GRAY, BLUE = M_BLUE, DARK = M_DARK;
    function shown(rgb, filter) {
      let v = rgb.map((x) => x / 255);
      if (filter) {
        const g = mat(GRAY, v).map(clamp), b = mat(BLUE, v).map(clamp), a = b[3];
        v = [0, 1, 2].map((i) => b[i] * a + g[i] * (1 - a));               // blue over gray
        if (filter === "dark") v = mat(DARK, v).slice(0, 3).map(clamp);
      }
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }
    const tok = (s) => (/^[A-Za-z][A-Za-z_-]{0,30}$/.test(s) ? s : "*");
    // (32 characters at most: two lines of < 280 each, QA's AJ.)
    const name = (e) => (e.tagName.toLowerCase() + (e.id ? "#" + tok(e.id) : "")
      + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).map(tok).join(".") : "")).slice(0, 32);
    // The look's filter over an element (its own or an ancestor's): "dark", "paper" or "". Another
    // filter (Docs' own) isn't the look's: passed over, as unfiltered (QA, AL).
    function covered(e) {
      for (let a = e; a && a.nodeType === 1; a = a.parentElement) {
        const f = getComputedStyle(a).filter;
        if (/haint-dark/.test(f)) return "dark";
        if (/haint-paper/.test(f)) return "paper";
      }
      return "";
    }
    // (Frames: look-test.sh's headless Chrome under virtual time gives almost none, so it ticks a timer.)
    const raf = window.__haintRaf || requestAnimationFrame;
    const POINTS = [["c", 0.5, 0.5], ["tl", 0.25, 0.25], ["tr", 0.75, 0.25], ["bl", 0.25, 0.75], ["br", 0.75, 0.75]];
    const OPAQUE = /^(CANVAS|IMG|IFRAME|VIDEO)$/;
    let frames = 0, lightFrames = 0, first = null, opaque = null, contentAt = null, on = true, sent = false;
    const look = () => last.look || (/^(dark|paper)/.exec(probeT.pre) || [])[0] || null;
    function frame() {
      if (!on || sent) return;
      const now = Math.round(performance.now());
      frames++;
      if (probeT.raf === undefined) { probeT.raf = now; if (mo) mo.disconnect(); }
      if (contentAt === null) {
        const d = document.querySelector("#docs-editor, .kix-appview-editor");
        const r = d && d.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) contentAt = probeT.docs = now;
      }
      if (probeT.parts === undefined && document.body) {
        for (const e of document.querySelectorAll("body > *, [data-haint-parts] > *")) {
          if (/url\(/.test(getComputedStyle(e).filter)) { probeT.parts = now; break; }
        }
      }
      // Light only means something where the look is dark (Paper's page is white by design).
      if (look() === "dark") {
        const hits = [], media = [];
        for (const [p, x, y] of POINTS) {
          for (const e of document.elementsFromPoint(innerWidth * x, innerHeight * y)) {
            // Pixels no style says (QA, AI): a canvas, picture, frame or video on top is named with
            // the look's filter over it, never read (no getContext/getImageData on Docs' canvas).
            if (OPAQUE.test(e.tagName)) {
              const r = e.getBoundingClientRect();
              if (r.width > 0 && r.height > 0) { media.push([p, name(e), covered(e) || "unfiltered"]); break; }
              continue;
            }
            const rgb = hex(getComputedStyle(e).backgroundColor);
            if (!rgb) continue;
            const f = covered(e);
            if (shown(rgb, f) > 0.6) hits.push([p, name(e), hexText(rgb), f || "unfiltered"]);
            break;
          }
        }
        if (hits.length) {
          lightFrames++;
          if (!first) first = { t: now, marked: document.documentElement.hasAttribute("data-haint-look"), hits };
        }
        if (media.length && !opaque) opaque = { t: now, hits: media };
      }
      if (now - probeT.start > 5000 || (contentAt !== null && now - contentAt > 1500)) { report(""); return; }
      raf(frame);
    }
    // Entries grouped by element (with the points it was at), as many as fit in `room` characters.
    function fit(head, entries, room) {
      const by = new Map();
      for (const [p, ...rest] of entries) { const k = rest.join(" "); by.set(k, (by.get(k) || []).concat(p)); }
      const all = [...by].map(([k, ps]) => ps.join(",") + " " + k);
      let out = head;
      for (let i = 0; i < all.length; i++) {
        const more = i + 1 < all.length ? "; +" + (all.length - i - 1) : "";
        const next = out + (i ? "; " : " ") + all[i];
        if ((next + more).length > room) return out + (i ? "; +" : " +") + (all.length - i);
        out = next;
      }
      return out;
    }
    // Two lines (QA, AJ: one ran ~390 characters, bg.js keeps 280): the times, then what showed.
    // Each under 250 here, so "probe tab N: " still fits in bg.js's 280.
    const ROOM = 250;
    function report(why) {
      if (sent) return;
      sent = true;
      const t = (k) => (probeT[k] === undefined ? "-" : probeT[k]);
      const page = pageName();
      send({ q: "probe", line: (page + ": pre " + probeT.pre + ", html " + probeT.html + probeT.again() + "; start " + probeT.start
        + ", raf " + t("raf") + ", mark " + t("mark") + ", parts " + t("parts") + ", docs " + t("docs") + why).slice(0, ROOM) });
      let light = page + ": light: " + (look() === "dark" ? (lightFrames ? lightFrames + " of " + frames + " frames" : "none in " + frames + " frames") : "not checked (" + (look() || "no look") + ")");
      if (first) light = fit(light + ", first at " + first.t + " (" + (first.marked ? "marked" : "unmarked") + "):", first.hits.map(([p, n, c, f]) => [p, n, c, f]), ROOM);
      if (opaque) light = fit(light + "; opaque at " + opaque.t + ":", opaque.hits, ROOM);
      send({ q: "probe", line: light.slice(0, ROOM) });
    }
    // The /edit page focus mode leaves within ~100 ms: say what it saw as it goes.
    addEventListener("pagehide", () => report(", left at " + Math.round(performance.now())));
    // Outside bg.js's window the line is dropped there; stop sampling here too.
    send({ q: "probe-window" }, (r) => { if (r && r.on === false) on = false; });
    raf(frame);
  } catch (e) { /* the probe only reports */ }

  if (NO_AI.length) put(noAiStyle, true);     // at once, before the page draws
  check();
  setInterval(check, 2000);
  // The look changed (the background waits on the panel for that): ask at once (QA, 1.81.18).
  try {
    chrome.runtime.onMessage.addListener((m) => {
      // bg.js: Docs changed this page's address by history (AP). The address decides at once,
      // with the state last known (the hop to the minimal editor), and the answer to this ask after.
      if (alone) { if (m && m.q === "look-changed") check(); return false; }   // (the hover test's mode)
      if (m && m.q === "address" && KNOWN.includes(last.look)) apply(Object.assign({}, last));
      if (m && (m.q === "look-changed" || m.q === "address")) check();
      return false;
    });
  } catch (e) { /* (the tests' stand-in browser has no messages to the page) */ }
  document.addEventListener("DOMContentLoaded", check);
})();
