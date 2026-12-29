import { type App, Scope, setIcon } from "obsidian";
import { t } from "../domain/strings";
import { electron } from "../electron";
import type { BugReportForm } from "./bug-report";
import "./bug-report.js";
import { bugTexts } from "./bugTexts";
import { errorLog } from "./errorLog";

interface PictureRemote {
    webFrame?: { getZoomFactor(): number };
    remote?: {
        getCurrentWebContents(): {
            capturePage(area: {
                x: number;
                y: number;
                width: number;
                height: number;
            }): Promise<{ toDataURL(): string }>;
        };
    };
}

/** Only the slides: the rest of the window shows the user's notes. */
async function pictureOf(pane: HTMLElement): Promise<string | null> {
    const { remote, webFrame } = electron<PictureRemote>();
    const { x, y, width, height } = pane.getBoundingClientRect();
    if (!remote || !width || !height) {
        return null;
    }
    const zoom = webFrame?.getZoomFactor() ?? 1;
    const [left, top, w, h] = [x, y, width, height].map((n) =>
        Math.round(n * zoom),
    );
    const picture = await remote
        .getCurrentWebContents()
        .capturePage({ x: left, y: top, width: w, height: h });
    return picture.toDataURL();
}

/**
 * The bug report form every one of our apps shares (bug-report.js, copied from
 * the design system), opened by `button`. `pane` is what the picture shows.
 */
export function attachBugForm(
    app: App,
    button: HTMLElement,
    version: string,
    place: string,
    pane?: () => HTMLElement,
): BugReportForm {
    button.addClass("bug-btn");
    const form = window.BugReport.attach({
        button,
        app: "slidey",
        version,
        place: () => place,
        log: errorLog,
        // Obsidian's own clicks are note names and links.
        clicks: () => [],
        capture: pane ? () => pictureOf(pane()) : null,
        text: bugTexts(),
    });
    form.el.addClass("slidey-bug-host");

    // An empty scope on top: Obsidian's shortcuts stay quiet while one types.
    const quiet = new Scope();
    let open = false;
    const follow = new MutationObserver(() => {
        const now = button.getAttribute("aria-expanded") === "true";
        if (now === open) {
            return;
        }
        open = now;
        if (open) {
            app.keymap.pushScope(quiet);
        } else {
            app.keymap.popScope(quiet);
        }
    });
    follow.observe(button, { attributeFilter: ["aria-expanded"] });

    return {
        ...form,
        destroy() {
            follow.disconnect();
            if (open) {
                app.keymap.popScope(quiet);
            }
            form.destroy();
        },
    };
}

/** Fills a button with the bug and its words. */
export function drawBugButton(button: HTMLElement): void {
    button.empty();
    button.addClass("slidey-bug-button");
    setIcon(button.createSpan(), "bug");
    button.createSpan({ text: t("bugOpen") });
}
