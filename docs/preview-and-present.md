# Preview view, clickers, present mode

Code: `src/reveal/revealPreviewView.ts` (leaf type `reveal-preview-view`, upstream name).

## Presentation-clicker robustness (0.2.0)

- `focusDeck()` runs on iframe `load` and on `pointerdown` anywhere in the preview pane, so keyboard focus lands in the deck.
- `navKeyMethods` + a `keydown` fallback on `containerEl` forward PageUp/PageDown/Arrow keys/Space to reveal.js as `{method: 'next'|'prev'|'left'|'right'|'up'|'down'}` via `postMessage` when focus is on Obsidian chrome. reveal.js 6 has `postMessage: true` by default; its blacklist is only `registerPlugin|registerKeyboardShortcut|addKeyBinding|addEventListener|showPreview`.
- Keydowns inside the iframe don't bubble to the parent listener → no double-trigger.
- Known latent issue: editor↔deck cursor sync (`LineSelectionListener.onTrigger` → `onLineChanged` → `setState`) can fight navigation if something moves the editor cursor mid-sequence. Keys < 650 ms apart can coalesce during a slide transition.
- Key map (0.28.0): one shared `CLICKER_KEYS` in `src/reveal/clickerKeys.ts`, used by the preview pane (arrows remapped to `left`/`right`) and the audience/speaker views. `.` / `b` / `B` → `togglePause` (the clicker "blank screen" button). While paused, reveal ignores Next until the pause key again (reveal's own rule, kept). Checked live over CDP: PageDown steps fragments, `.` and `b` toggle `Reveal.isPaused()`.

## Present mode (0.2.0)

Command `present-active-presentation` ("Present slides (fullscreen)", no default hotkey). `presentMode()` / `exitPresentMode()` put the view's content element in real Fullscreen API mode; a `fullscreenchange` listener toggles `.is-presenting`; a `pointermove` idle timer (2 s) fades a `.slidey-present-exit` button in/out (top-right). Escape or the button exits back to whatever pane layout was already configured.

- 0.25.0: with 2+ screens (`screenCount()`, Electron `remote.screen.getAllDisplays()`), the command runs `presentWithSpeakerView()` instead (see Two-screen presenting). One screen, or no `remote`: fullscreen as above.

### Fading controls (0.25.0)

`src/reveal/idleUi.ts`: `IDLE_UI_SCRIPT` (in `slideyScript`) toggles `.slidey-idle` on `.reveal` 2 s after the last `mousemove` / `pointerdown` / `touchstart`; keys (clickers) don't wake it. `IDLE_UI_CSS` (in `presetStyles`) fades `.controls`, `.progress`, `.slide-number` over 0.4 s. Every deck, every view. Testing gotcha: in a hidden Obsidian window (`visibilityState: hidden`) the transition never advances, so computed opacity stays 1; measure in headless Edge instead (`docs/development.md`).

## PDF export (0.15.0)

`src/reveal/pdfExporter.ts`. `exportDeckToPdf(deckUrl, outFile)` opens a hidden Electron `BrowserWindow` (via `require("electron").remote`, which Obsidian desktop exposes) on the deck URL with `?print-pdf`, waits in-page for reveal's print layout (`.pdf-page` count > 0, `Reveal.isReady()`, all images complete, `document.fonts.ready`; 15 s cap), then `webContents.printToPDF({printBackground, preferCSSPageSize})` — reveal's print CSS sets the page size to the slide size, so one slide = one page. Output: `<exportDirectory>/<note name>.pdf` (setting default `/export`), opened with `shell.openPath`. `RevealPreviewView.exportAsPdf()` wraps it with a working/done Notice.

Hung windows (0.15.1): a hidden export window that never finished blocked the preview server, so every preview went black. Each step (`loadURL`, the layout wait, `printToPDF`) is now raced against a 30 s limit (`STEP_TIMEOUT_MS`) and the window is destroyed in `finally`. `closeLeftoverExportWindows()` runs on plugin load and unload: it destroys any hidden `BrowserWindow` whose URL contains `?print-pdf`.

Gotcha: headless Chrome's `--print-to-pdf` flag prints before reveal lays out → blank 1 KB PDF. Always wait for `.pdf-page` first.

## HTML export

`src/reveal/revealExporter.ts`, run by the preview server on `?export=true`. It replaces the whole folder `<exportDirectory>/<note name>`, so `isEarlierExport()` first checks that the folder is missing, empty, or holds an `index.html` made with reveal and no notes; anything else stops the export with a message. `ObsidianUtils.exportFolder` turns an empty setting into the default `/export`.

## PowerPoint export (0.21.0)

`exportDeckToPptx()` in `src/reveal/pdfExporter.ts`, library `pptxgenjs` (dynamic import). Same hidden-window + `withTimeout` steps as PDF, URL `?print-pdf&pdfSeparateFragments=false&slidey-pptx` (one page per slide; the template skips `window.print()` for any `slidey-` flag).

- `PAGE_BOXES` reads each `.pdf-page`'s top/size and its `aside.notes` text (from `p`/`li` `textContent`: notes are hidden in print layout, so `innerText` is empty).
- Scrollbars hidden by an injected style, `setZoomFactor(2)`, content size = one page × 2, then per page: `scrollTo(top)`, wait 250 ms and check `scrollY`, `capturePage` → PNG → `addImage` full slide + `addNotes`. Layout 10 in wide, height from the page ratio.
- **The window needs `webPreferences.backgroundThrottling: false`.** A throttled hidden window doesn't repaint after scrolling, so several pictures came out identical.
- Checked: `_slidey-fit-test` → 5 distinct 1996×1454 pictures in order (text fit applied); `_slidey-notes-bg-test` notes land in slide 1's notes.

## Slide overview panel (0.19.0)

`src/reveal/slideOverviewView.ts` (view `slidey-slide-overview`, right sidebar, command `show-slide-overview`, `/overview` in the slash menu).

- The panel is an iframe of the deck with `OVERVIEW_QUERY` (`?print-pdf&pdfSeparateFragments=false&slidey-overview`): reveal's print layout = one `.pdf-page` per slide, fragments not split. `OVERVIEW_SCRIPT` (`overviewScript.ts`, always in the template's `slideyScript` slot, no-op without `slidey-overview` in the query) wraps each page in a card (`.slidey-card`: rounded picture, number, title = the slide's first heading or its text) in an auto-fill grid and zooms the page to its card, posts `{"slidey":"overview-click","page":i}` on click and `overview-ready` once laid out, and outlines the card named in `overview-current`.
- The deck can't see the Obsidian theme, so the panel sends its colors (`overview-colors`: hover, text, muted, ring) when the deck is ready and on `css-change`. The ring is Obsidian's accent (owner, 2026-11-25: amber only in the slides themselves).
- **A print page has no width of its own** (reveal sets it on `<body>`), so the script reads it before the cards and gives it to each page. The scrollbar's room is reserved (`scrollbar-gutter`): when it appeared after the zoom, every picture was 15 px off.
- Check without Obsidian: `node scripts/overview-check.mjs <deck.md> <outDir>` renders the deck with the plugin's renderer, opens it in a headless Edge as a panel (dark 280/620/1100 px, light 280), checks sizes, names, click and Enter, and saves pictures.
- Print layout **flattens vertical stacks**, so a click carries only the page index. `slideStartLines()` (`slideLines.ts`, moved out of the preview view with `getSlideLines`) lists each slide's note line in deck order; page i → line i. Cursor moves (`LineSelectionListener`) call `onLineChanged` → last start ≤ line → `overview-current`.
- **The preview's message handler takes every window message as a deck URL.** It now ignores data starting with `{"slidey"`; without that, the panel's messages would replace the preview's URL.
- **The template called `window.print()` on any `print-pdf` URL.** It now skips that when the URL has `slidey-overview` (template change → ships in `slidey.zip`).
- **Empty / failed states.** `renderEmpty()` explains the empty panel and offers `plugin.newDeck()`; if `overview-ready` never arrives after the two retries, `renderFailed()` shows a message and a "Try again" button. Strings live in `domain/strings.ts`.
- reveal lays out print pages once, at load. A deck loaded into a 0-wide (hidden) panel never gets them, so `reload()` waits for a size (`onResize`), and a deck that hasn't posted `overview-ready` within 10 s is reloaded (twice at most). While Obsidian is covered or minimized nothing is drawn and no deck can get ready: the panel waits and loads on `visibilitychange`.
- Reloads 1.5 s after the note changes (`vault.on("modify")`), and on `file-open` of another deck note (`deckMode()` on the metadata cache frontmatter).
- Testing gotcha: after the panel reloads, CDP's `/json/list` can still point at the closed frame (reports 0×0, hidden). Screenshot the main page instead.

## The preview after a restart

The pane saves its deck's path in the workspace (`getState` → `file`). Obsidian builds the pane before the server is up, so `initServer()` calls `restorePreview()` when it is, and a pane in a hidden tab, built only when first looked at, calls it from `setState`. `initServer()` also reloads the overview (`serverStarted()`).

## Two-screen presenting (0.20.0)

`src/reveal/speakerView.ts` (`AudienceView` `slidey-audience`, `SpeakerView` `slidey-speaker`), `speakerScript.ts` (`SPEAKER_SCRIPT`, always in `slideyScript`). Command `present-with-speaker-view`, `/speaker`, and **S** in any deck iframe.

- `presentWithSpeakerView()`: speaker view in a new main-window tab, audience in `openPopoutLeaf()`. The new popout's `BrowserWindow` is the one not in the id set taken before opening; `moveToSecondScreen()` picks a display other than `screen.getDisplayMatching(main.getBounds())`, then `setBounds` + `setFullScreen(true)`. One screen → a Notice, windowed.
- Audience deck (`?slidey-audience`) posts `{"slidey":"state",h,v,f,index,total,notes,next,title}` on `slidechanged` / `fragmentshown` / `fragmenthidden`; next = `Reveal.getIndices(getSlides()[at+1])`. Esc is rebound to post `{"slidey":"end"}`.
- **The deck posts to the popout window, not the main one.** A popout view's `onOpen` runs before Obsidian moves it into the popout, so `contentEl.win` is still the main window there. `AudienceView` attaches its `message` listener in `show()` (`listenOn(contentEl.win)`).
- Speaker view: two mirror iframes (`MIRROR_QUERY`: `slidey-mirror` + reveal query options `controls=false&progress=false&keyboard=false&transition=none…`, and `minScale=0.01`: reveal's own floor of 20% cut the sides off the small "next" picture) moved with reveal's postMessage `slide(h, v, f)`. A transparent cover over each keeps focus in the speaker view, whose `keydown` (PageDown/Up, arrows, Space) calls `AudienceView.go()`. Notes: reveal's notes HTML → `DOMParser` → text (never inserted as HTML).
- S: reveal's notes plugin `window.open()`s a popup, which Obsidian blocks (`open()` returned null → `Cannot set properties of null (setting 'marked')`). In any deck inside an iframe, `SPEAKER_SCRIPT` rebinds S (keyCode 83) to post `{"slidey":"open-speaker-view"}`; the plugin listens on `window`.
- The preview ignores messages whose data matches `[?&]slidey-` (URLs posted by the overview, audience or mirror copies on `popstate`) or starts with `{"slidey"`.
- Rehearsal times (0.23.0): `SpeakerView.slideTimes` (Map index → ms). `onState` banks the old slide when `state.index` changes (fragments keep the index) and calls `tick()` so the "This slide" label updates at once. **Slide times** toggles `.is-times` on the notes pane (CSS swaps notes text ↔ `.slidey-speaker-times` list, re-rendered each tick). **Reset timer** clears the map.
- `onunload()` calls `endSpeakerPresentation()`: disabling the plugin used to leave the full-screen popout open. Testing gotcha: don't race `disablePlugin` against a timeout and then `enablePlugin`. If the old instance hasn't finished unloading, the new `onload` never reaches `onLayoutReady` and the preview server never starts. A plain disable + enable takes about 15 ms + 435 ms and starts the server.

## New slide deck (0.22.0)

`slidey:new-deck` → `createDeck()` (`src/obsidian/newDeck.ts`): `Untitled deck[ N].md` in `fileManager.getNewFileParent(active)`, content from `settings.deckTemplate` (vault path, `.md` optional) or `STARTER_DECK`; a set-but-missing template shows a Notice and uses the starter. Then opens the note + `showView()`.

## Commands

`slidey:new-deck`, `open-preview` (toggles), `show-slide-overview`, `present-with-speaker-view`, `reload-preview`, `present-active-presentation`, `print-active-presentation` (opens `?print-pdf` in the browser), `export-active-presentation-pdf`, `export-active-presentation-pptx`, `export-active-presentation-html`, `start-server-preview`, `stop-server-preview`.

## Shortcuts sheet and strings (unreleased)

Command `show-shortcuts` opens `ShortcutsModal` (`src/obsidian/shortcutsModal.ts`) with the rows in `SHORTCUT_GROUPS`. All its text comes from the one table in `src/domain/strings.ts` (en + pt-BR, language from Obsidian's `getLanguage()`); new screens add their strings there. Older screens (settings tab, slash menu) are still English-only. Keep the rows in step with `CLICKER_KEYS` and reveal's defaults.
