# Bug report

Code: `src/bug/`. The form is the one every Venari app shares: `bug-report.js` and `.d.ts` are copies of the design system's (`Global Management/design-system/dist/tool/`), never edited here; `test/bugReport.unit.test.ts` fails when they drift. Reports land in the shared mailbox and are read with `node tools/bug-reports.mjs` in Global Management.

- **Ways in**: the bug in the preview pane's header (one form per pane, `attachBugForm`, destroyed with it), the command `slidey:report-problem`, Settings → About, and the button on a failed export's notice (`plugin.showError`), which writes the error in the form. With no slides open, the form stands at the window's top right (`reportProblem`).
- **What goes**: the words, a picture of the slides only (never the rest of the window: it shows the user's notes), version, system, and Slidey's last errors. `errorLog.ts` takes only errors raised in Slidey's own code and cuts every path. The names of clicked things are left out, because in Obsidian they are note names and links.
- **Keys**: while the form is open an empty `Scope` is on top of Obsidian's keymap, so no hotkey fires while one types.
- **Colors**: `.slidey-bug-host` in `styles.scss` maps the form's color names to the user's theme.
- The file sets `window.BugReport` once per window: after changing the copy, reload Obsidian, not just the plugin.
