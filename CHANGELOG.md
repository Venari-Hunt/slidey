# Changelog

All notable changes to Slidey are documented here. Newest first.
Upstream (Slides Extended) history is frozen in `CHANGELOG-upstream-slides-extended.md`.

## [Unreleased]

- **Fixed: exporting as HTML could delete a folder of your vault.** With the export folder set to the vault itself (empty or `/`), the export replaced any folder that had the note's name. It now stops and says so when that folder holds anything but an earlier export, and an empty setting means the default folder, `/export`.
- **Fixed: a slide's text found inside another slide mixed the two up.** A short slide ("Agenda") could put its layout, style or background on a longer one that starts the same ("Agenda for today"), two equal slides could get everything twice, and an empty slide could scatter the default template through the deck. Every step now works slide by slide.
- **Fixed: footnotes.** Text after a second mention on one line vanished, a note mentioned twice shifted the numbers after it, the spaces around the number were lost, and `$$` math on the same slide broke.
- **Fixed: two notes that embed each other stopped the whole deck.** The inner copy is now left out. `![[note#Heading#Subheading]]` works too.
- **Fixed: a chart you were still typing took the whole deck down.** Its slide shows the text until it can be read. A chart's `height` no longer changes the size of the others, and charts with more than seven series keep their colors.
- **Fixed: `---` inside a code block** counted as a slide in the editor marks and when the preview follows the cursor, and lists in such a block could turn into step-by-step bullets.
- **Fixed: files.** `a.png` could show `ba.png`; `IMG_1.JPG` and `CLIP.MP4` in capitals were not seen as pictures and videos; AVIF pictures work; a drawing saved as PNG shows; notes written on Windows no longer show their properties when embedded; a `^` in an embedded paragraph no longer cuts it.
- **Fixed: preview.** A note with `%` in its name opens, pictures of slides embedded in notes load before any deck was opened, exporting from the preview always exports the deck it shows, and links to notes with `&` or `#` in the name open the right note.
- **Fixed: HTML in slides.** `<br/>` is one line break instead of two, `<https://…>` addresses stay whole, and grids accept single quotes.
- **A bug button in the slide preview's header**: write one line, point at the problem on a picture of the slides, Send. Also the command "Report a problem" and a button in Settings → About, and next to an export that failed, with the error already written. The form lists what goes with it; without a connection it goes later. Nothing about your notes is sent.
- **Fixed: Export as HTML stopped without a word** when a slide was filled by a `![[picture]]` or a picture was missing, and left the files half written. It now says where the files are, exports without a missing picture and names it, and says so when something goes wrong.
- **Fixed: Export as PDF could hang for 30 seconds and fail**, mostly the first time after starting Obsidian. A print dialog opened in the hidden window.
- **Exporting over a PDF or PowerPoint file that is still open elsewhere** now says to close it there, instead of a system error.
- **Fixed: the slide overview said no slide note was open** while the preview was showing one without a `slides:` property. It now shows whatever the preview shows.
- **Fixed: pictures did not show when "export" was anywhere in their path**, such as `My exports/photo.png`. Only the export folder itself is left out now.
- **Fixed: exported PDFs and the slide overview could show every slide in the dark amber of section slides** (auto decks whose first slide is a section or title). Each slide now keeps its own background.
- **Fixed: the slide preview was empty after restarting Obsidian.** It now comes back with the deck it was showing, and the overview shows its slides right away instead of 10 seconds later.
- **Fixed: the "next" slide in the speaker view was cut off at the sides** when the panel was small, and didn't dim on the last slide.
- **Fixed: code slides in auto decks had a grey panel with square corners** instead of the dark rounded one.
- **Fixed: Slidey didn't recognize the deck "New slide deck" made** as a deck, so the `/` menu, the slide dots and the overview ignored it. The new note now carries `slides: separators`, and the overview also notices when an open note becomes a deck.
- **Slide overview as cards.** Each slide is now a rounded card with its number and title under the picture. A narrow sidebar shows one column; a wider panel shows as many cards side by side as fit. The current slide has a ring in your accent color, the card under the mouse lights up, and the keyboard works too (Tab to a card, Enter to go to its slide). Colors follow your Obsidian theme, light or dark.

- **Code line focus.** Mark lines in a code fence, ```` ```js [2-3] ````, and those lines stay lit on an amber tint while the rest dims (auto decks pick this look by themselves; the `/` menu offers it as "Line focus"). Works in every deck through reveal.js's own syntax: `[2,4-5]` for several lines, `[1|3]` to step through them with the clicker, `[25: 1-2]` to start numbering at 25. Without the look, marked lines show reveal's line numbers.

- **Looks: auto slides now vary within each layout.** Slidey picks one of a few looks from what the slide holds: a statement that starts with a number shows it huge and counting up, 2-4 short items become numbered cards, a numbered list becomes steps, two short lists under bold lines sit side by side, a short quote gets a big quote mark, a quote with a picture goes over the photo, a picture beside little text runs to the slide edge, a long title goes big and left, a 1-3 word line under a title becomes a small amber kicker, and decks with 3 or more sections number them. Two slides of the same kind in a row get different looks when another fits. `slideLooks: calm` (or `bold`) in a note's properties changes the mix, and `%% look=cards %%` on a slide picks one by hand; the `/` menu lists the looks that fit the slide under the cursor.
- **Inline marks on slides.** In auto decks `*word*` turns amber anywhere (not only in headings), `**word**` is brighter, `==word==` gets an amber marker that sweeps in, `~~word~~` fades back with an amber strike, and ``code`` sits on a small chip. All plain markdown, so the note still reads well in Obsidian.
- **Fixed: the slides window in speaker view showed Obsidian's tab bar and view header** above the deck; it now shows only the slides. Bleed, Photo behind and full-slide pictures reach the screen edge on any screen shape (they become the slide background), auto decks have no outer margin, and slide text keeps a steady inner padding so it never touches the screen edge. Esc ends a speaker-view presentation from either window.
- **Fixed: code slides in auto decks** got no layout, because code blocks were hidden from the layout check; they now get the code panel.
- **Slides engine updated to reveal.js 6.** No change to how decks look or behave; the engine underneath (slide splitting, markdown, code highlighting, math, notes, zoom) moved to reveal.js 6.0 and the deck assets are rebuilt for it.

- **New house look for auto slides.** Decks now use the Noctívago tool dark colors: a graphite background, warm-white text and one amber accent (the blue presets are gone). Section dividers fill the screen with a dark amber, code slides get a darker panel, callouts are flat cards and side pictures have rounded corners. A word in *italics* inside a heading turns amber, so a title can have one highlighted word. The Night, Paper, Clean white, Bold and Ocean styles are unchanged.
- **Tidier shortcuts window, `/` menu and present-exit button.** The shortcuts window has small grey group labels, one fixed column for keys and a highlight on the row under the mouse. `/` menu rows are a steady height and their hint stays readable when selected. The "exit" button in present mode shows hover, press and keyboard-focus states. Speaker-view slide-time rows use the same spacing. Colors still come from your Obsidian theme.

- **Privacy note in the README.** One paragraph: what stays on your computer and when Slidey goes online.

- **Automatic pre-releases.** Every merge that changes the plugin or deck engine now publishes a patch pre-release on GitHub, so BRAT (or anyone following the repo) gets updates without copying files by hand.

- **Empty and error states for the overview panel.** With no slide note open, the panel now says why it is empty and offers a "New slide deck" button. If the thumbnails never load, it says so and offers "Try again" instead of staying blank. These two texts and the speaker view's two "nothing here" lines also follow Obsidian's language (English or Brazilian Portuguese).

- **Portuguese for the settings tab and the `/` menu.** With Obsidian set to Portuguese (Brazil), the settings tab (names, descriptions, buttons, dropdown choices, notices) and the `/` slide menu (titles, hints, and typing the Portuguese word to filter) now show in Portuguese. Setting keys and `%% … %%` syntax stay as written. Anything without a translation stays in English.

- **Keyboard shortcuts sheet.** New command "Show keyboard shortcuts" lists the keys that move and show the slides (arrows, Space, PageUp/PageDown, the clicker blank button, O, F, S, Esc). It follows Obsidian's language: English or Brazilian Portuguese.

- **Author name.** Now "Venari" in the manifest, license and About section; the engine download comes from the Venari-Hunt/slidey releases.

- **About section in settings.** Bottom of the settings tab: version, author, license and credits (Slides Extended, Advanced Slides, reveal.js), links to the user guide, what's new and the issue tracker, and a privacy line (nothing collected, nothing sent).

### Known gaps

- Preset tuning (the 7 starters are a first cut).
- `image-bg` needs a real image on the slide to look like anything.
- Rebrand of internal TypeScript identifiers (`SlidesExtendedPlugin`, `slidesExtended-*.ts`) — cosmetic, deferred.
- Literal `<!-- slide ... -->` text in slide content (even inside inline code) is still interpreted as a real annotation — a pre-existing footgun shared with the upstream processors.

## 0.28.0 — 2026-10-08

- **Bullets one per click.** Put `stepBullets: true` in a note's properties and every list shows one item per clicker press. For one slide only, add `%% step %%` at its top; `%% step=off %%` turns it off for one slide. Also in the `/` menu as "Bullets one per click".
- **Picture focus.** A full-slide picture is cropped from the middle. `%% focus=top %%` keeps the top in frame instead; also `bot`, `left`, `right`, `center`, or two together: `%% focus=left top %%`. Works for `bg=` backgrounds too. In the `/` menu as "Picture focus".
- **Callouts in auto slides.** A `> [!tip]` callout now shows as a tinted card with a colored title, centered and larger when it's alone on a slide, instead of being laid out as a quote.
- **Blank-screen button.** Your clicker's blank button (it sends `.` or `b`) turns the screen black and back, also when Obsidian, not the slide, has the keyboard and in the two-screen speaker view.

## 0.27.0 — 2026-10-08

- **New fonts for auto slides.** Headings, one-line slides and title cards use Poppins; body text, lists and quotes use Inter. Both ship inside Slidey, so they work with nothing installed, in PDF and PowerPoint export too.
- **Title cards are heavier and less tight:** Poppins ExtraBold instead of the Avant Garde lookalike, which had no heavier weight. If you have Rustica (Adobe Fonts) installed, title cards use it instead.

## 0.26.0 — 2026-10-08

- **Title cards.** A slide with one picture and one line or short paragraph (a heading on top is fine) now fills the slide with the picture and sets the text over it in a bold Avant Garde style, tightly spaced. A lone line is shown extra large.
- The font is TeX Gyre Adventor Bold, a free Avant Garde lookalike that ships inside Slidey, so it works with nothing installed, in PDF and PowerPoint export too. If you have the real ITC Avant Garde Gothic installed, Slidey uses it instead, including its special letter pairs (NT, CA, TH…). The free font doesn't have those pairs.

## 0.25.0 — 2026-10-08

- **Controls get out of the way.** The arrows, progress bar and slide number fade out 2 seconds after you stop moving the mouse, and come back when you move it. Clicker and keyboard presses don't bring them back.
- **Present slides (fullscreen) uses your second screen.** With a projector or second monitor connected, it now opens the slides fullscreen there and the speaker view on your screen (notes, current and next slide, timer, slide times). With one screen, it goes fullscreen as before.
- Auto slides: headings no longer have a yellow line under them.
- **Full-bleed image slides get a vignette:** the edges of the picture darken, so the text in the middle stands out.

## 0.24.0 — 2026-10-07

- **Just type, Slidey designs the slides.** Write your talk as plain text and put `---` between slides. Slidey looks at each slide and picks its layout by itself:
  - a heading alone becomes a title (`#`) or a section break (`##`)
  - one short sentence becomes a big statement
  - a list becomes bullets, and a long list (8+ items) splits into two columns
  - a `>` quote becomes a quote slide, and a `> — Name` line under it becomes the credit
  - a picture fills the slide, and a picture with text sits beside it
  - a code block becomes a code slide
- **One dark theme.** Every auto deck uses the same look: a near-black background, white text and a warm-yellow accent, in a 16:9 frame that fills today's screens. You don't need to choose styles or presets.
- Your existing decks don't change: a note that sets `style`, `preset` or `layout` in its properties keeps its old look. A `%% layout=quote %%` line still changes one slide by hand.
- **New slide deck** now starts from a plain-text example deck.
- To turn it off: **Settings → Slidey → Auto slides**, or `autoSlides: false` in one note's properties.

## 0.23.0 — 2026-09-25

- **Rehearse with slide times.** The speaker view now shows how long you have been on the current slide ("This slide 00:42"), next to the total timer. Click **Slide times** to swap your notes for a list of every slide and the time spent on it so far; going back to a slide adds to its time. **Reset timer** clears them all. Click **Slide times** again to see your notes.

## 0.22.0 — 2026-09-25

- **Start a deck in one step.** Run **New slide deck** from the command palette. Slidey makes a note called `Untitled deck` in your folder for new notes, fills it with a short example deck (a title slide, bullets, a quote, two columns) and opens the preview. To start from your own note instead, pick it in **Settings → Slidey → New deck template**.
- **Pick how a slide appears.** Put `%% transition=fade %%` under a slide heading (or at the top of a `---` slide). Choices: `fade`, `slide`, `zoom`, `convex`, `concave`, `none`, or two at once like `transition="fade-in slide-out"`. The `/` menu has one item for each. For the whole deck, use `transition:` in the note properties.

## 0.21.1 — 2026-09-25

- Behind the scenes: code cleanup so Slidey passes the checks Obsidian runs before listing a plugin in its directory. Nothing changes in how you use it. The sample slides in **Settings → Slide styles / Slide presets** still show each look's colors and fonts.

## 0.21.0 — 2026-09-25

- **Save your slides as a PowerPoint file.** Run **Export active presentation as PowerPoint (.pptx)**, use the preview's `⋯` menu → **Export as PowerPoint**, or type `/powerpoint` in a slide note. Slidey saves `export/<note name>.pptx` and opens it. Each slide is a sharp picture of the slide exactly as Slidey shows it, and your speaker notes go into PowerPoint's notes. Because each slide is a picture, the text can't be edited in PowerPoint.

## 0.20.0 — 2026-09-25

- **Present with a speaker view on two screens.** Run **Present with speaker view (two screens)**, type `/speaker` in a slide note, or press **S** in the preview. The slides open in their own window. With a second screen (a projector) connected, that window moves there and goes full screen by itself. Your screen shows the speaker view: the current slide, the next slide, your speaker notes (`%% notes %%`), a timer, the time of day, and Previous / Next / End buttons. Your clicker works from either window, and both stay on the same slide. Press **Esc** on the slides, or **End**, to finish.
- Fix: pressing **S** for reveal.js's speaker notes did nothing in Obsidian, because Obsidian blocks the popup window it needs. S now opens the Slidey speaker view.
- Turning Slidey off now also closes a presentation window that's still open.

## 0.19.0 — 2026-09-25

- **Slide overview panel.** Run **Show slide overview** (or type `/overview` in a slide note) to open a panel in the right sidebar with a small picture of every slide in the deck. Click a picture to jump to that slide in your note; the preview follows. As you move through the note, the slide you're on gets an orange outline. The pictures update a moment after you stop typing, and switch when you open another slide note.
- Fix: in print layout the deck page opened the print dialog by itself. It still does for **Print presentation**, but no longer for the overview panel.

## 0.18.0 — 2026-09-25

- **Pick background pictures from a list.** In a slide marker, type `bg=` and a list of the pictures in your vault opens. Pictures next to your note come first, then the newest. Keep typing to narrow it down, and press Enter to insert the name. Slidey writes it so it always finds that exact picture: the short name when it's unique, the full path when another picture shares the name, wrapped in `[[ ]]` when it has spaces. Colors (`bg=#…`) are left alone.
- The `/` menu's **Background picture** items open that list right away.

## 0.17.0 — 2026-09-25

- **Text shrinks to fit the slide.** When a slide has more text than fits, like a long list or a big paragraph, Slidey makes that slide's text smaller until nothing runs off the bottom or the right edge. It never goes below half size. Slides that already fit keep their normal size, and the PDF export gets the same result. It's on by default: turn it off in Settings → Shrink text to fit, or for one deck with `fitText: false` in the note's properties.

## 0.16.1 — 2026-09-24

- Fix: picking **Open slide preview** from the `/` menu closed the preview when it was already open. It now always shows the current note's slides.

## 0.16.0 — 2026-09-24

- **Type `/` for a slide menu.** In a slide note, type `/` to pick from a list: a new slide, a layout, a style, a background picture (plain, darkened, or whole), speaker notes, text color, font and size, step-by-step bullets, and more. Keep typing to filter (`/two`, `/bg`). The menu also opens the preview, starts presenting, or saves a PDF.
- **Turn any note into slides with `/slides`.** In a note that isn't slides yet, type `/slides` and pick how it should be split.
- Works alongside Slash Commander: when nothing in the slide menu matches what you type (like `/table`), your usual `/` menu shows instead. You can turn the slide menu off in Settings → Slide menu (/).

## 0.15.1 — 2026-09-24

- **Fixed: the slide preview could go black and stay black.** If a PDF export got stuck, its hidden window kept running and blocked every preview until Obsidian restarted. Each export step now has a 30-second limit, the hidden window always closes afterward, and any stuck window left from an earlier export closes when Slidey starts.

## 0.15.0 — 2026-09-24

- **Save your slides as a PDF in one step.** Run **Export active presentation as PDF** from the command palette (or the preview pane's `⋯` menu → Export as PDF). Slidey saves one page per slide, with backgrounds, styles and layouts, to the `export` folder in your vault as `<note name>.pdf`, then opens it. No browser print dialog, no margin or background settings to fix.
- The old **Print active presentation** still opens the print view in your browser, if you prefer printing by hand.

## 0.14.0 — 2026-09-24

- **Pictures always fit on the slide.** A big or tall picture under a heading used to run off the bottom; now it shrinks to fit, keeping its shape.
- **Several pictures on one slide sit side by side** in a row, instead of stacking off the slide. Text and headings stay above or below the row. Layouts like `image-left` keep their own arrangement.
- **Background pictures can be fitted and dimmed.** Next to `bg=`, add `fit=contain` to show the whole picture instead of filling the slide (`cover`, the default, fills and crops), and `dim=40%` to darken it so text on top stays readable: `%% bg=photo.jpg fit=contain dim=40% %%`. Works in all three modes.

## 0.13.0 — 2026-09-24

- **The colored labels beside your slides now show layout and style.** The pill at the end of a slide's line reads like `two-column · night`, and the dot takes the style's color. A misspelled name shows up red with a `?` (`nigth?`).
- **Plain `---` notes get the labels too**, on the first line of each slide, once the note's properties include `theme:`, `style:`, `layout:`, `preset:` or `slides:`. Before, only headings and blocks notes had them.
- `preset=` keeps working as before, alone or next to `layout=` / `style=`.
- Settings → Slide styles shows each style's dot color, like Slide presets does.

## 0.12.0 — 2026-09-23

- **One-off changes on a single slide.** Change one slide without making a new style: put `%% font="Open Sans" color=#eeeeee accent=red size=1.4 %%` at the top of a slide. `font` sets the font for headings and text, `color` the text color, `accent` the heading and link color, `size` the text size (`1.4` = 1.4 times bigger, or `36px`). These always win over the slide's style and preset. Works in all three modes and on the same line as `layout=` / `style=`.
- Fix: a style's or preset's text size (like the quote preset's) had no effect on the slide itself, only on the settings preview. It now really enlarges the text.

## 0.11.0 — 2026-09-23

- **Slide layouts: where things go on a slide, apart from its look.** Eight layouts ship with the plugin: `title`, `section`, `two-column`, `image-left`, `image-right`, `image-full` (picture fills the slide, text on top), `quote`, `code`. Pick one with `%% layout=two-column %%` at the top of a slide, or `layout: title` in the note's properties for the whole deck. Combine it with a style: `%% layout=image-left style=paper %%`. Layouts never change colors or fonts, so any layout works with any style.
- **Heading levels pick a layout and a style too.** Settings → Heading levels now has three dropdowns per level: layout, style and preset. New installs start with `#` → `title` layout.
- Fix: a font name was put in quotes whenever it contained the letter "s", not only when it had a space. Harmless, but now correct.

## 0.10.0 — 2026-09-23

- **Slide styles: the look of a slide, apart from its layout.** A style is a set of colors and fonts: background, text color, accent color, heading font, body font, text size, alignment. Put `style: paper` in a note's properties to style the whole deck, or `%% style=night %%` at the top of one slide (headings and blocks mode too). It combines with a preset: `%% preset=cover style=bold %%` takes the preset's layout and the style's look. Five starters (night, paper, clean, bold, ocean) live in Settings → Slide styles, where you can edit them, add your own, and see a live preview of each. Fonts must be installed on your computer.

## 0.9.0 — 2026-09-23

- **Slide markers in ordinary `---` notes.** The same `%% … %%` lines that headings and blocks mode use now work in a plain note split by `---`: put them at the top of a slide, e.g. `%% preset=quote bg=#224466 %%`, to pick its preset and background. A `%% notes %%` line starts the slide's speaker notes. Markers further down a slide are left alone. First step of splitting presets into layouts and styles.

## 0.8.0 — 2026-09-23

- **Speaker notes and slide backgrounds in headings and blocks mode.** A `%% notes %%` line starts the slide's speaker notes: everything after it, up to the next slide, is shown in the speaker view (press `S`), not on the slide. `%% bg=photo.jpg %%` under a heading (or `%% slide bg=photo.jpg %%` in blocks mode) puts a picture from your vault behind the slide. `[[Photo name.png]]`, a web address, or a color like `#224466` also work. Combine with a preset: `%% preset=quote bg=#224466 %%`. In these two modes a line that happens to start with `note:` no longer starts notes by accident.

## 0.7.0 — 2026-09-23

- **Blocks mode** — put `slides: blocks` in a note's properties and keep writing a normal note. Only the parts you wrap become slides: a `%% slide %%` line starts one, `%% endslide %%` ends it (or the next `%% slide %%`, or the end of the note). `%% slide preset=quote %%` picks the preset. Everything else — research, outline, notes — stays out of the deck. Marker lines get the same colored dot and preset pill as headings. The preview follows the cursor. A note with no slides yet shows a short hint slide.

## 0.6.0 — 2026-09-23

- **Preset pill on each heading** — in `slides: headings` notes, every heading line ends with a small label naming the preset that slide will use, in the same color as its gutter dot. `no preset`, `name?` (red, dashed: preset doesn't exist) and a struck-through `not a slide` (`%% noslide %%`) cover the other cases. Editor only; reading view and the deck are unchanged.

## 0.5.0 — 2026-09-23

- **Preset dots in the editor** — in `slides: headings` notes, a colored dot sits in the gutter beside every heading, showing which preset that slide will use (hover for the name). A hollow ring = no preset, a dashed red ring = a preset name that doesn't exist, a short dash = `%% noslide %%`. Settings → Slide presets shows the same dot next to each preset as the color legend. Notes without `slides: headings` show no gutter.

## 0.4.0 — 2026-09-23

- **Headings mode** — put `slides: headings` in a note's frontmatter and write a normal note: every heading starts a slide, and the heading level picks the preset (Settings → Heading levels; `#` → `cover` by default). `%% preset=quote %%` under a heading picks any other preset for that slide; `%% noslide %%` leaves a section out. `---` stays an ordinary horizontal rule. Notes without the key work exactly as before. The preview follows the editor cursor in both modes.

## 0.3.2 — 2026-09-23

- **Preset auto-upgrades now tell you** — when Slidey swaps an unedited starter preset for its newer version on load, a notice names which preset(s) changed. Edited presets are still never touched.

## 0.3.1 — 2026-09-23

- **`image-left` preset fixed** — the image now actually sits in a left column (≈42% wide, full slide height, never cropped) with the heading, text and bullets stacked in the right column. The old CSS targeted the `<section>`, but Slidey renders slide content inside a full-size wrapper `<div>`, so the layout never applied. The new rule lays out whichever element directly holds the image (also handles an image wrapped alone in a `<p>`). Works for both `![](img)` and `![[img]]`.
- **Existing settings are upgraded automatically** — if your saved `image-left` still has the old starter CSS (unedited), it is replaced on load. If you edited it, it's left alone.
- The preview swatch now stays 16:9 even when a preset sets `height:100%`.

## 0.3.0 — 2026-09-23

- **Preset preview swatches** — Settings → Slide presets now shows a miniature sample slide above each preset, styled by the exact CSS the deck uses (`buildPresetCss` gained a selector override). It updates live as you edit the fields or custom CSS. Presets whose CSS styles images get a placeholder picture. Unset fields show the default black theme. Verified live over CDP for all 7 starters.

## 0.2.0 — 2026-09-23

- **Present mode** — a "Present slides (fullscreen)" command (bind it a hotkey in Settings → Hotkeys) puts the deck into true fullscreen, hiding all Obsidian chrome. Moving the mouse fades in a small "Exit presentation" button (top-right); it fades back out after 2s idle, or press Escape. Exiting returns the pane to its normal split/tab/sidebar layout — nothing is torn down. Confirmed working live.
- **Slide presets** — a named look a slide opts into with `preset: <name>` in the note frontmatter (deck default) or `<!-- slide preset="quote" -->` per slide (`preset: none` opts a slide out). Ships 7 starters: `cover`, `section`, `quote`, `image-left`, `bullets`, `code`, `image-bg` (full-bleed). Each preset has structured fields — background, text/accent color, font scale, alignment — plus a raw-CSS escape hatch (`&` = the slide selector); all editable in Settings → Slide presets. Verified live.
- **Presentation-clicker robustness** — the preview view now grabs keyboard focus for the deck iframe on load and on any click in the pane, and forwards PageUp/PageDown/arrows/Space to reveal.js over `postMessage` when focus is on the Obsidian chrome instead of the slides. A physical clicker (or the arrow keys) now drives the deck without having to click the slides first. Verified live: every nav key navigates correctly, including through vertical slide stacks.
- First release to exercise the reworked `release.yml` end to end (0.1.0 was cut locally).

## 0.1.0 — 2026-09-07

First release. A hard fork of **Slides Extended v2.4.3** (MIT) — at this point functionally identical, with a new identity.

- Hard-forked into `joaovenari/slidey`. Rebranded: plugin id/name → `slidey`, version reset to `0.1.0`, plugin directory → `plugins/slidey/`, runtime distribution-zip download → this repo's releases (`slidey.zip`), user-facing strings → "Slidey". `LICENSE` keeps both upstream copyright lines plus ours.
- Dropped the `docs` submodule; flattened `reveal-dist` from a submodule to a plain directory. Normalized all line endings to LF (`.gitattributes`).
- Added `scripts/sync-reveal-assets.mjs` + `scripts/dev.mjs` and `pnpm dev:vault` / `pnpm reveal:build` — one-command dev loop that assembles a complete plugin folder into `se-test-vault/` (no GitHub release needed for local dev).
- Reworked `release.yml` and `build.yml` for the flattened repo (no submodules); `codeql.yml` de-referenced the removed `reveal-dist` branch.
- Build verified: `reveal-dist` build + 57 tests; plugin build + 138 tests / 90 snapshots; Biome clean.
- **Smoke-tested live in Obsidian** (over CDP): loads clean, renders the test deck (black theme, syntax highlighting, KaTeX, controls, progress bar), and all presentation-clicker keys — PageDown, PageUp, Space, ArrowRight/Left/Down — navigate correctly, including into and out of vertical slide stacks.
- Research pass on existing markdown-to-slides tools and Obsidian slide plugins (see Claude memory `slidey-research-markdown-slides`).
