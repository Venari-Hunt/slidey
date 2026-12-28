import {
    debounce,
    ItemView,
    type MarkdownView,
    type TFile,
    type WorkspaceLeaf,
} from "obsidian";
import { t } from "../domain/strings";
import { deckMode } from "../obsidian/slashMenu";
import type { SlidesExtendedPlugin } from "../slidesExtended-Plugin";
import { YamlParser } from "../yaml/yamlParser";
import { OVERVIEW_QUERY } from "./overviewScript";
import { slideStartLines } from "./slideLines";

export const SLIDE_OVERVIEW_VIEW = "slidey-slide-overview";

/**
 * A sidebar panel with a small picture of every slide in the active deck
 * (0.19.0). Clicking one moves the note's cursor to that slide, so the
 * preview follows; moving the cursor outlines the matching card. The
 * cards are the deck in print layout, scaled down (OVERVIEW_SCRIPT).
 */
export class SlideOverviewView extends ItemView {
    file: TFile | null = null;
    private starts: number[] = [];
    private currentPage = -1;
    private waitingForSize = false;
    private waitingForSight = false;
    private readyTimer: number | null = null;
    private retries = 0;
    private iframe: HTMLIFrameElement | null = null;
    private boundOnMessage = (ev: MessageEvent) => this.onMessage(ev);
    private reloadSoon = debounce(() => this.reload(), 1500, true);

    constructor(
        leaf: WorkspaceLeaf,
        private plugin: SlidesExtendedPlugin,
    ) {
        super(leaf);
    }

    getViewType(): string {
        return SLIDE_OVERVIEW_VIEW;
    }

    getDisplayText(): string {
        return this.file ? `Slides: ${this.file.basename}` : "Slide overview";
    }

    getIcon(): string {
        return "layout-grid";
    }

    async onOpen(): Promise<void> {
        this.contentEl.addClass("slidey-overview");
        window.addEventListener("message", this.boundOnMessage);
        this.registerEvent(
            this.app.workspace.on("file-open", (file) => {
                if (file) {
                    void this.showFile(file);
                }
            }),
        );
        // A deck just made is opened before Obsidian has read its properties.
        this.registerEvent(
            this.app.metadataCache.on("changed", (file) => {
                if (
                    file !== this.file &&
                    file === this.app.workspace.getActiveFile()
                ) {
                    void this.showFile(file);
                }
            }),
        );
        this.registerEvent(
            this.app.vault.on("modify", (file) => {
                if (file === this.file) {
                    this.reloadSoon();
                }
            }),
        );
        this.registerDomEvent(document, "visibilitychange", () => {
            if (
                this.waitingForSight &&
                document.visibilityState === "visible"
            ) {
                void this.reload();
            }
        });
        this.registerEvent(
            this.app.workspace.on("css-change", () => this.sendColors()),
        );
        const active = this.app.workspace.getActiveFile();
        if (active) {
            await this.showFile(active);
        } else {
            this.renderEmpty();
        }
    }

    async onClose(): Promise<void> {
        window.removeEventListener("message", this.boundOnMessage);
        this.clearReadyTimer();
    }

    /**
     * Shows `file` if it's a slide note, or any note the preview is showing;
     * other notes leave the panel as is.
     */
    async showFile(file: TFile): Promise<void> {
        if (file.extension !== "md") {
            return;
        }
        const frontmatter =
            this.app.metadataCache.getFileCache(file)?.frontmatter;
        if (
            !deckMode(frontmatter) &&
            file.path !== this.plugin.getTargetPath()
        ) {
            if (!this.file) {
                this.renderEmpty();
            }
            return;
        }
        if (file === this.file && this.iframe) {
            return;
        }
        this.file = file;
        this.currentPage = -1;
        (
            this.leaf as WorkspaceLeaf & { updateHeader?: () => void }
        ).updateHeader?.();
        await this.reload();
    }

    serverStarted(): void {
        if (this.file) {
            this.retries = 0;
            void this.reload();
        }
    }

    private renderEmpty(): void {
        this.iframe = null;
        this.contentEl.empty();
        const box = this.contentEl.createDiv({ cls: "slidey-overview-empty" });
        box.createEl("p", { text: t("overviewEmpty") });
        box.createEl("button", {
            cls: "mod-cta",
            text: t("overviewNewDeck"),
        }).addEventListener("click", () => void this.plugin.newDeck());
    }

    private renderFailed(): void {
        this.iframe = null;
        this.contentEl.empty();
        const box = this.contentEl.createDiv({ cls: "slidey-overview-empty" });
        box.createEl("p", { text: t("overviewFailed") });
        box.createEl("button", {
            cls: "mod-cta",
            text: t("overviewRetry"),
        }).addEventListener("click", () => {
            this.retries = 0;
            void this.reload();
        });
    }

    private async reload(): Promise<void> {
        const file = this.file;
        if (!file) {
            return;
        }
        this.starts = slideStartLines(
            await this.app.vault.cachedRead(file),
            new YamlParser(this.plugin.settings),
        );
        this.contentEl.empty();
        this.iframe = null;
        this.waitingForSight = false;
        // reveal.js lays out the print pages once, when the deck loads; a
        // deck loaded in a hidden (0-wide) panel never gets them. Wait until
        // the panel has a size (see onResize).
        if (this.contentEl.clientWidth === 0) {
            this.waitingForSize = true;
            return;
        }
        this.waitingForSize = false;
        const url = new URL(this.plugin.revealServer.getTargetUrl(file).href);
        url.search = OVERVIEW_QUERY;
        this.iframe = this.contentEl.createEl("iframe", {
            cls: "slidey-overview-frame",
            attr: { src: url.href },
        });
        this.watchForReady();
    }

    // A deck that never reports its pages (it loaded while Obsidian was busy,
    // or the panel was being moved) gets reloaded, twice at most.
    private watchForReady(): void {
        this.clearReadyTimer();
        this.readyTimer = window.setTimeout(() => {
            this.readyTimer = null;
            // Behind other windows or minimized: nothing is drawn, so the deck
            // can't lay out its pages. That is no failure; see onOpen.
            if (document.visibilityState === "hidden") {
                this.waitingForSight = true;
                return;
            }
            if (this.retries < 2 && this.contentEl.clientWidth > 0) {
                this.retries++;
                void this.reload();
            } else if (this.contentEl.clientWidth > 0) {
                this.renderFailed();
            }
        }, 10000);
    }

    private clearReadyTimer(): void {
        if (this.readyTimer !== null) {
            window.clearTimeout(this.readyTimer);
            this.readyTimer = null;
        }
    }

    onResize(): void {
        if (this.waitingForSize && this.contentEl.clientWidth > 0) {
            void this.reload();
        }
    }

    private onMessage(ev: MessageEvent): void {
        if (!this.iframe || ev.source !== this.iframe.contentWindow) {
            return;
        }
        let data: { slidey?: string; page?: number };
        try {
            data = JSON.parse(String(ev.data)) as typeof data;
        } catch {
            return;
        }
        if (data.slidey === "overview-click" && typeof data.page === "number") {
            void this.jumpTo(data.page);
        } else if (data.slidey === "overview-ready") {
            this.clearReadyTimer();
            this.waitingForSight = false;
            this.retries = 0;
            this.sendColors();
            this.iframe.addClass("is-ready");
            if (this.currentPage >= 0) {
                this.markPage(this.currentPage);
            }
        }
    }

    /** Opens the note at the start of slide `page`. */
    private async jumpTo(page: number): Promise<void> {
        const file = this.file;
        const line = this.starts[page];
        if (!file || line === undefined) {
            return;
        }
        let leaf = this.app.workspace
            .getLeavesOfType("markdown")
            .find((l) => (l.view as MarkdownView).file === file);
        if (!leaf) {
            leaf = this.app.workspace.getLeaf(false);
            await leaf.openFile(file);
        }
        this.app.workspace.setActiveLeaf(leaf, { focus: true });
        const editor = (leaf.view as MarkdownView).editor;
        editor.setCursor({ line, ch: 0 });
        editor.scrollIntoView(
            { from: { line, ch: 0 }, to: { line, ch: 0 } },
            true,
        );
        this.currentPage = page;
        this.plugin.getViewInstance()?.onLineChanged(line);
    }

    /** Outlines the slide that holds note line `line` of `file`. */
    onLineChanged(line: number, file: TFile | null): void {
        if (!file || file !== this.file || !this.starts.length) {
            return;
        }
        let page = 0;
        for (let i = 0; i < this.starts.length; i++) {
            if (this.starts[i] <= line) {
                page = i;
            }
        }
        if (page !== this.currentPage) {
            this.markPage(page);
        }
    }

    private markPage(page: number): void {
        this.currentPage = page;
        this.tell({ slidey: "overview-current", page });
    }

    /** The cards are in a page of their own, which can't see the theme. */
    private sendColors(): void {
        const style = getComputedStyle(this.contentEl);
        const of = (name: string) => style.getPropertyValue(name).trim();
        this.tell({
            slidey: "overview-colors",
            hover: of("--background-modifier-hover"),
            text: of("--text-normal"),
            muted: of("--text-muted"),
            ring: of("--interactive-accent"),
        });
    }

    private tell(message: object): void {
        this.iframe?.contentWindow?.postMessage(JSON.stringify(message), "*");
    }
}
