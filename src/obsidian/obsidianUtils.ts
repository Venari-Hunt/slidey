import { readFileSync } from "node:fs";
import path from "node:path";
import {
    type App,
    FileSystemAdapter,
    Platform,
    requestUrl,
    resolveSubpath,
    type TFile,
} from "obsidian";
import type {
    MediaCollector,
    Options,
    SlidesExtendedSettings,
} from "../@types";
import {
    DEFAULT_SETTINGS,
    DISABLED_IMAGE_COLLECTOR,
} from "../slidesExtended-constants";
import { MarkdownProcessor } from "./markdownProcessor";

let instance: MediaCollector = DISABLED_IMAGE_COLLECTOR;
export function getMediaCollector(): MediaCollector {
    return instance;
}

function setMediaCollector(newInstance: MediaCollector) {
    instance = newInstance;
}

/**
 * Runs `processOneSlide` on each slide and puts the results back where they
 * were, separators untouched. By position, never by searching the deck for the
 * slide's text: that text can also stand inside another slide.
 */
export function processBySlide(
    markdown: string,
    options: Options,
    processOneSlide: (slide: string) => string,
): string {
    return mapParts(markdown, options.separator, (group) =>
        mapParts(group, options.verticalSeparator, processOneSlide),
    );
}

function mapParts(
    text: string,
    separator: string,
    processPart: (part: string) => string,
): string {
    let result = "";
    let from = 0;
    for (const match of text.matchAll(new RegExp(separator, "gmi"))) {
        if (!match[0]) {
            continue;
        }
        result += processPart(text.substring(from, match.index)) + match[0];
        from = match.index + match[0].length;
    }
    return result + processPart(text.substring(from));
}

export function skipMathCodeBlocks(
    markdown: string,
    processRemainingText: (markdown: string) => string,
): string {
    return skipCodeBlocks(markdown, (md) => {
        const parts = md.split(/(%`%[\s\S]+?%`%)/g);
        for (let i = 0; i < parts.length; i++) {
            if (parts[i].startsWith("%`%")) {
                // Don't modify protected math segments at all
            } else {
                parts[i] = processRemainingText(parts[i]);
            }
        }
        return parts.join("");
    });
}

export function skipCodeBlocks(
    markdown: string,
    processRemainingText: (markdown: string) => string,
): string {
    const codeBlockRegex =
        /^(\s*)(`{3,})(.*?)[\r\n][\s\S]*?(?:\r|\n|\r\n)\1\2(?=$|[\r\n])/gm;
    const match = codeBlockRegex.exec(markdown);
    if (match) {
        return (
            processRemainingText(markdown.substring(0, match.index)) +
            match[0] +
            skipCodeBlocks(
                markdown.substring(match.index + match[0].length),
                processRemainingText,
            )
        );
    }
    return processRemainingText(markdown);
}

export class ObsidianUtils implements MediaCollector {
    private app: App;
    private fileSystem: FileSystemAdapter;
    private settings: SlidesExtendedSettings;
    private readonly processor: MarkdownProcessor;
    private readonly vaultDir;
    private readonly pluginDir;
    private readonly distDir;
    private readonly exportDir;
    private readonly cssSearchPath;
    private readonly highlightSearchPath;
    private readonly themeSearchPath;
    private readonly htmlTemplateSearchPath;
    private readonly scriptSearchPath;

    private images = new Set<string>();
    private isCollecting = false;

    private yamlRegex =
        /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;

    constructor(app: App, settings: SlidesExtendedSettings) {
        this.app = app;
        if (!(this.app.vault.adapter instanceof FileSystemAdapter)) {
            throw new Error("Slidey is only supported on the desktop");
        }

        this.fileSystem = this.app.vault.adapter;
        this.settings = settings;
        this.vaultDir = `${this.fileSystem.getBasePath()}/`;
        this.pluginDir = path.join(
            this.vaultDir,
            this.app.vault.configDir,
            "plugins/slidey/",
        );
        this.distDir = path.join(this.pluginDir, "dist/");
        this.exportDir = path.join(this.vaultDir, this.exportFolder);

        this.cssSearchPath = [
            path.join(this.pluginDir), // relative to plugin dir
        ];
        this.highlightSearchPath = [
            path.join(this.pluginDir, "plugin/highlight"),
        ];
        this.themeSearchPath = [
            path.join(this.pluginDir, "css"), // plugin layouts
            path.join(this.distDir, "theme"), // reveal.js themes
        ];
        this.htmlTemplateSearchPath = [path.join(this.pluginDir, "template")];
        this.scriptSearchPath = [] as string[];

        if (this.settings.assetsDirectory) {
            const assetsDir = path.join(
                this.vaultDir,
                this.settings.assetsDirectory,
            );
            const cssSub = path.join(assetsDir, "css");
            this.cssSearchPath.unshift(cssSub, assetsDir);
            this.highlightSearchPath.unshift(cssSub, assetsDir);
            this.themeSearchPath.unshift(cssSub, assetsDir);
            this.htmlTemplateSearchPath.unshift(path.join(assetsDir, "html"));
            this.scriptSearchPath.unshift(
                path.join(assetsDir, "js"),
                assetsDir,
            );
        }

        setMediaCollector(this);
        this.processor = new MarkdownProcessor(this);
    }

    get markdownProcessor(): MarkdownProcessor {
        return this.processor;
    }

    get vaultName(): string {
        return this.fileSystem.getName();
    }
    get vaultDirectory(): string {
        return this.vaultDir;
    }

    get pluginDirectory(): string {
        return this.pluginDir;
    }

    get distDirectory(): string {
        return this.distDir;
    }

    /** The export folder in the vault, without slashes around it. */
    private get exportFolder(): string {
        // An emptied setting is the default folder, not the vault itself.
        const folder =
            this.settings.exportDirectory?.trim() ||
            DEFAULT_SETTINGS.exportDirectory;
        return folder.split("/").filter(Boolean).join("/");
    }

    get exportDirectory(): string {
        return this.exportDir;
    }

    getLocalCssSearchPath(): string[] {
        return this.cssSearchPath;
    }

    getThemeSearchPath(): string[] {
        return this.themeSearchPath;
    }
    getHighlightSearchPath(): string[] {
        return this.highlightSearchPath;
    }
    getHtmlTemplateSearchPath(): string[] {
        return this.htmlTemplateSearchPath;
    }
    getScriptSearchPath(): string[] {
        return this.scriptSearchPath;
    }

    getSettings(): SlidesExtendedSettings {
        return this.settings;
    }

    private getTFile(filename: string): TFile | null {
        if (filename.startsWith("[[") && filename.endsWith("]]")) {
            filename = filename.substring(2, filename.length - 2).trim();
        }
        filename = filename.replaceAll("%20", " ");

        filename = filename.replace(/^(?:\.?\/)+/, "");
        if (!filename) {
            return null;
        }

        const expDir = `${this.exportFolder}/`;
        const files = this.app.vault
            .getFiles()
            .filter((item) => !item.path.startsWith(expDir));
        const named = (name: string, whole: boolean) => {
            const end = `/${name}`.toLowerCase();
            const hits = files.filter((item) => {
                const full = `/${item.path}`.toLowerCase();
                return whole ? full.endsWith(end) : full.includes(end);
            });
            return this.closest(name, hits);
        };

        // The file itself first: `a.png` must never give `ba.png`.
        const exact = named(filename, true);
        if (exact) {
            return exact;
        }
        if (filename.toLowerCase().endsWith(".excalidraw")) {
            // A drawing is shown by the picture Excalidraw saves next to it.
            const picture =
                named(`${filename}.svg`, true) ??
                named(`${filename}.png`, true);
            if (picture) {
                return picture;
            }
        }
        // Then a name written without its extension.
        return named(filename, false);
    }

    private closest(name: string, hits: TFile[]): TFile | null {
        let best: TFile | null = null;
        let score = -1;
        for (const hit of hits) {
            const current = this.similarity(name, hit.path);
            if (current > score) {
                score = current;
                best = hit;
            }
        }
        return best;
    }

    getAbsolutePath(relativePath: string): string | null {
        const markdownFile = this.getTFile(relativePath);
        return this.absolute(markdownFile?.path);
    }

    getRelativePath(path: string): string | null {
        if (path == null) {
            return null;
        }
        const file = this.getTFile(path);
        return file?.path ?? null;
    }

    absolute(relativePath: string | undefined) {
        return relativePath ? this.fileSystem.getFullPath(relativePath) : null;
    }

    findFile(path: string) {
        const file = this.getTFile(path);
        console.debug("findFile", path, file);
        return file ? file.path : path;
    }

    findMediaFile(path: string) {
        let base = "";
        if (!getMediaCollector().shouldCollect()) {
            base = "/";
        }
        const file = this.getTFile(path);
        console.debug("findMediaFile", path, file, base);
        return file ? base + file.path : path;
    }

    parseFile(filename: string, header: string | null) {
        const tfile = this.getTFile(filename);
        const absoluteFilePath = this.absolute(tfile?.path);
        if (!tfile || !absoluteFilePath) {
            return null;
        }

        const fileContent = readFileSync(absoluteFilePath, {
            encoding: "utf-8",
        });

        if (header === null) {
            const match = this.yamlRegex.exec(fileContent);
            if (match) {
                return fileContent.slice(match[0].length);
            }
            return fileContent;
        }
        const cache = this.app.metadataCache.getFileCache(tfile);
        if (!cache) {
            return null;
        }
        const resolved = resolveSubpath(cache, header);
        console.debug("parseFile, cache, resolved", cache, resolved);

        if (resolved && resolved.start && resolved.start.line != null) {
            if (resolved.end && resolved.end.line != null) {
                return this.substring(
                    fileContent,
                    resolved.start.line,
                    resolved.start.col,
                    resolved.end.line,
                    resolved.end.col,
                );
            }
            return this.substring(
                fileContent,
                resolved.start.line,
                resolved.start.col,
                -1,
                -1,
            );
        }
        return `![[${filename}#${header}]]`;
    }

    async fetchRemoteMarkdown(markdown: string): Promise<string> {
        const wikilinkFileRegex = /!\[\[(file:.+?\.md)(\|[^\]]+)?\]\]/gi;
        const fileUrlRegex = /(!\[[^\]]*?\]\()(file:.+?\.md(?:#.+?)?)(\))/i;

        // Replace wikilinks with markdown links
        markdown = markdown.replace(
            wikilinkFileRegex,
            (_match, p1: string, p2: string) => {
                const alias = p2 ? p2.slice(1) : "";
                const url = new URL(p1);
                return `![${alias}](${url})`;
            },
        );

        // Replace markdown links with markdown content
        if (fileUrlRegex.test(markdown)) {
            const lines = markdown.split("\n");
            for (let index = 0; index < lines.length; index++) {
                const line = lines[index];
                const match = fileUrlRegex.exec(line);
                // one per line (as embed, should be fine)
                if (match) {
                    const fullMatch = match[0];
                    const fileUrl = match[2];
                    const content = await this.readRemoteFile(fileUrl);
                    if (content) {
                        lines[index] = line.replace(fullMatch, () => content);
                    }
                }
            }
            markdown = lines.join("\n");
        }

        return markdown;
    }

    async readRemoteFile(fileUrl: string): Promise<string | null> {
        const anchorIndex = fileUrl.indexOf("#");
        if (anchorIndex > -1) {
            fileUrl = fileUrl.substring(0, anchorIndex);
        }
        const urlpath = fileUrl.replace("file://", Platform.resourcePathPrefix);

        try {
            const result = await requestUrl(urlpath);
            if (result.status >= 200 && result.status < 300) {
                const content = Buffer.from(result.arrayBuffer).toString();
                const match = this.yamlRegex.exec(content);
                if (match) {
                    return content.slice(match[0].length);
                }
                return content;
            }
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            console.debug("readRemoteFile failed", urlpath, msg);
        }
        return null;
    }

    substring(
        input: string,
        startLine: number,
        startColumn: number,
        endLine: number,
        endColumn: number,
    ): string {
        let result = "";
        const lines = input.split("\n");

        let eline = lines.length;
        if (endLine > -1) {
            eline = endLine;
        }

        for (let index = startLine; index <= eline; index++) {
            const line = lines[index];
            if (line != null) {
                if (index === startLine) {
                    result += `${line.substring(startColumn)}\n`;
                } else if (index === eline) {
                    let endLine = line;
                    if (endColumn > -1) {
                        endLine = line.substring(0, endColumn);
                    }
                    // The block's id (`^id`), not a `^` inside the text.
                    endLine = endLine.replace(/(^|\s)\^[\w-]+\s*$/, "$1");
                    result += `${endLine}\n`;
                } else {
                    result += `${line}\n`;
                }
            }
        }

        return result;
    }

    similarity(s1: string, s2: string): number {
        let longer = s1;
        let shorter = s2;
        if (s1.length < s2.length) {
            longer = s2;
            shorter = s1;
        }
        const longerLength = longer.length;
        if (longerLength === 0) {
            return 1.0;
        }
        return (
            (longerLength - this.editDistance(longer, shorter)) / longerLength
        );
    }

    editDistance(s1: string, s2: string): number {
        s1 = s1.toLowerCase();
        s2 = s2.toLowerCase();

        const costs = [];
        for (let i = 0; i <= s1.length; i++) {
            let lastValue = i;
            for (let j = 0; j <= s2.length; j++) {
                if (i === 0) costs[j] = j;
                else {
                    if (j > 0) {
                        let newValue = costs[j - 1];
                        if (s1.charAt(i - 1) !== s2.charAt(j - 1))
                            newValue =
                                Math.min(
                                    Math.min(newValue, lastValue),
                                    costs[j],
                                ) + 1;
                        costs[j - 1] = lastValue;
                        lastValue = newValue;
                    }
                }
            }
            if (i > 0) costs[s2.length] = lastValue;
        }
        return costs[s2.length];
    }

    resetImageCollection() {
        console.debug(
            "enable image collection for exported slides, start collecting",
        );
        this.images.clear();
        this.isCollecting = true;
    }

    disableImageCollection() {
        console.debug("stop collecting images", this.images);
        this.isCollecting = false;
    }

    // MediaCollector
    addMedia(filePath: string): void {
        this.images.add(filePath);
    }

    getAll(): string[] {
        return Array.of(...this.images);
    }

    shouldCollect(): boolean {
        return this.isCollecting;
    }
}
