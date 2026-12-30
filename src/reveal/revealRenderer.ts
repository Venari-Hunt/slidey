import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path, { basename, extname, join } from "node:path";
import Mustache from "mustache";
import type { Options, QueryString } from "../@types";
import { autoDeckSize, isAutoDeck } from "../domain/autoLayout";
import type { MarkdownProcessor } from "../obsidian/markdownProcessor";
import {
    getMediaCollector,
    type ObsidianUtils,
} from "../obsidian/obsidianUtils";
import { applySlidesMode } from "../obsidian/slidesMode";
import {
    buildLayoutCss,
    buildPresetCss,
    buildStyleCss,
    HOUSE_THEME_CSS,
    IMAGE_FIT_CSS,
} from "../presets";
import { DEFAULTS } from "../slidesExtended-constants";
import { has, isEmpty } from "../util";
import { YamlParser } from "../yaml/yamlParser";
import { FIT_TEXT_SCRIPT } from "./fitText";
import { HOUSE_FONT_FACES } from "./houseFont";
import { IDLE_UI_CSS, IDLE_UI_SCRIPT } from "./idleUi";
import { md } from "./markdown";
import { OVERVIEW_SCRIPT } from "./overviewScript";
import { RevealExporter } from "./revealExporter";
import { SPEAKER_SCRIPT } from "./speakerScript";

export class RevealRenderer {
    private processor: MarkdownProcessor;
    private yaml: YamlParser;
    private exporter: RevealExporter;
    private utils: ObsidianUtils;

    constructor(utils: ObsidianUtils) {
        this.processor = utils.markdownProcessor;
        this.yaml = new YamlParser(utils.getSettings());
        this.exporter = new RevealExporter(utils);
        this.utils = utils;
    }

    async renderFile(filePath: string, params: QueryString) {
        let renderForExport = false;
        let renderForPrint = false;
        let renderForEmbed = false;

        if (!isEmpty(params)) {
            if (has(params, "export")) {
                renderForExport = params?.export;
            }

            if (has(params, "print-pdf")) {
                renderForPrint = true;
            }

            if (has(params, "embed")) {
                renderForEmbed = params?.embed;
            }
        }

        if (renderForExport) {
            this.utils.resetImageCollection();
        }

        const content = (await readFile(filePath.toString())).toString().trim();
        let html: string;
        let localAssetPaths: string[];
        try {
            ({ html, localAssetPaths } = await this.render(
                content,
                renderForPrint,
                renderForEmbed,
            ));
        } finally {
            if (renderForExport) {
                this.utils.disableImageCollection();
            }
        }

        if (renderForExport) {
            await this.exporter.export(
                filePath,
                html,
                getMediaCollector().getAll(),
                localAssetPaths,
            );
            ({ html } = await this.render(
                content,
                renderForPrint,
                renderForEmbed,
            ));
        }

        return html;
    }

    async render(
        input: string,
        renderForPrint: boolean,
        renderEmbedded: boolean,
    ): Promise<{ html: string; localAssetPaths: string[] }> {
        const { yamlOptions, markdown } = this.yaml.parseYamlFrontMatter(input);
        const options = this.yaml.getSlideOptions(yamlOptions, renderForPrint);
        Object.assign(options, autoDeckSize(options, yamlOptions));
        const deckMarkdown = applySlidesMode(markdown, options);
        const revealOptions = this.yaml.getRevealOptions(options);

        const { title } = options;
        const themeUrl = this.findAsset(
            options.theme,
            this.utils.getThemeSearchPath(),
        );
        const highlightThemeUrl = this.findAsset(
            options.highlightTheme,
            this.utils.getHighlightSearchPath(),
        );

        const slidifyOptions = this.yaml.getSlidifyOptions(options);

        const prefetched = await this.utils.fetchRemoteMarkdown(deckMarkdown);
        const processedMarkdown = this.processor.process(prefetched, options);
        const rawSlides = this.slidify(processedMarkdown, slidifyOptions);
        // Stamp data-separator* attributes on every slide so reveal.js's
        // browser-side re-split (which runs unconditionally on page load)
        // uses the same separators as this server-side split.
        const separatorAttrs = this.buildSeparatorAttributes(slidifyOptions);
        // Matches both the single-space and two-space variants of
        // "<section data-markdown>" that md.slidify() emits for
        // top-level vs. vertically-nested slides.
        //
        // Fenced-code placeholders (src/obsidian/fencedCode.ts) are left
        // undecoded here on purpose — the browser's re-split would corrupt
        // real fence text containing separator-like content. Decoding
        // happens client-side instead, in reveal-dist's ObsidianMarkdown
        // plugin, after that re-split runs.
        const slides = separatorAttrs
            ? rawSlides.replace(
                  /<section\s*data-markdown>/g,
                  `<section ${separatorAttrs} data-markdown>`,
              )
            : rawSlides;

        const cssPaths = this.getAssetPaths(
            options.css,
            this.utils.getLocalCssSearchPath(),
        );
        const remoteCSSPaths = this.getAssetPaths(
            options.remoteCSS,
            this.utils.getLocalCssSearchPath(),
        );
        const scriptPaths = this.getAssetPaths(
            options.scripts,
            this.utils.getScriptSearchPath(),
        );
        const remoteScriptPaths = this.getAssetPaths(
            options.remoteScripts,
            this.utils.getScriptSearchPath(),
        );

        const settings = this.yaml.getTemplateSettings(options);

        const {
            enableChalkboard,
            enableAudioSlideshow,
            enableCustomControls,
            enableOverview,
            enableMenu,
            enableTimeBar,
            enablePointer,
            mathEngine,
            fitText,
        } = settings;

        const isKaTeX = mathEngine === "katex";
        const isMathJax = mathEngine === "mathjax";

        let base = "";
        if (!getMediaCollector().shouldCollect()) {
            base = "/";
        }

        const context: object = Object.assign(options, {
            title,
            slides,
            themeUrl,
            highlightThemeUrl,
            cssPaths,
            remoteCSSPaths,
            scriptPaths,
            remoteScriptPaths,
            base,
            enableCustomControls,
            enableChalkboard,
            enableAudioSlideshow,
            enableOverview,
            enableMenu,
            enablePointer,
            enableTimeBar,
            isKaTeX,
            isMathJax,
            revealOptionsStr: JSON.stringify(revealOptions),
            slideyScript: [
                fitText === false ? "" : FIT_TEXT_SCRIPT,
                OVERVIEW_SCRIPT,
                SPEAKER_SCRIPT,
                IDLE_UI_SCRIPT,
            ]
                .filter(Boolean)
                .join("\n"),
            // Layouts first, styles last so their look wins over a preset's.
            presetStyles: [
                IMAGE_FIT_CSS,
                IDLE_UI_CSS,
                buildLayoutCss(),
                buildPresetCss(options.presets),
                buildStyleCss(options.styles),
                isAutoDeck(options) ? HOUSE_FONT_FACES : "",
                isAutoDeck(options) ? HOUSE_THEME_CSS : "",
            ]
                .filter(Boolean)
                .join("\n"),
        });

        const localAssetPaths = [
            ...(themeUrl && !this.isValidUrl(themeUrl) ? [themeUrl] : []),
            ...(highlightThemeUrl && !this.isValidUrl(highlightThemeUrl)
                ? [highlightThemeUrl]
                : []),
            ...cssPaths.filter((p: string) => !this.isValidUrl(p)),
            ...scriptPaths.filter((p: string) => !this.isValidUrl(p)),
        ];

        const template = await this.getPageTemplate(renderEmbedded);
        const html = Mustache.render(template, context);
        return { html, localAssetPaths };
    }

    private isValidUrl(input: string): boolean {
        try {
            new URL(input);
            return true;
        } catch {
            return false;
        }
    }

    private findAsset(name: string, searchPath: string[]) {
        if (this.isValidUrl(name)) {
            return name;
        }

        for (const dir of searchPath) {
            // Direct path match (handles subdirectories like css/custom.css)
            const directPath = path.join(dir, name);
            if (existsSync(directPath)) {
                return this.toExternalPath(directPath);
            }

            // Basename glob match (existing behavior for short names like "black")
            const files = existsSync(dir)
                ? readdirSync(dir).filter((f) => f.endsWith(".css"))
                : [];
            const key = basename(name).replace(extname(name), "");
            const match = files.find(
                (f) => basename(f).replace(extname(f), "") === key,
            );
            if (match) {
                return this.toExternalPath(path.join(dir, match));
            }
        }
        return name;
    }

    private toExternalPath(urlPath: string): string {
        // On Windows, path.join() uses '\' but vaultDirectory has a trailing '/';
        // normalize both sides so the replace always matches.
        return urlPath
            .replace(/\\/g, "/")
            .replace(this.utils.pluginDirectory.replace(/\\/g, "/"), "")
            .replace(this.utils.vaultDirectory.replace(/\\/g, "/"), "");
    }

    private async getPageTemplate(embed = false) {
        const relativePath = embed ? "embed.html" : DEFAULTS.template;

        const searchPath = this.utils.getHtmlTemplateSearchPath();
        for (const dir of searchPath) {
            const templateFile = join(dir, relativePath);
            try {
                return (await readFile(templateFile.toString())).toString();
            } catch {
                // file not found in this dir, try next
            }
        }

        console.error(
            `Template file ${relativePath} not found in search path: ${searchPath.join(", ")}.`,
        );
        return "";
    }

    private buildSeparatorAttributes(slidifyOptions: Partial<Options>): string {
        const attrs: string[] = [];
        if (slidifyOptions.separator) {
            attrs.push(
                `data-separator="${slidifyOptions.separator.replace(/"/g, "&quot;")}"`,
            );
        }
        if (slidifyOptions.verticalSeparator) {
            attrs.push(
                `data-separator-vertical="${slidifyOptions.verticalSeparator.replace(/"/g, "&quot;")}"`,
            );
        }
        if (slidifyOptions.notesSeparator) {
            attrs.push(
                `data-separator-notes="${slidifyOptions.notesSeparator.replace(/"/g, "&quot;")}"`,
            );
        }
        return attrs.join(" ");
    }

    private slidify(markdown: string, slidifyOptions: unknown): string {
        return md.slidify(markdown, slidifyOptions);
    }

    private getAssetPaths(assets: string | string[], searchPath: string[]) {
        let input: string[] = [];
        if (!assets) {
            return input;
        }
        if (typeof assets === "string") {
            input = assets.split(",");
        } else {
            input = assets;
        }
        input = input.map((asset) => asset.trim()).filter(Boolean);

        return input.map((asset) => {
            if (this.isValidUrl(asset)) {
                return asset;
            }
            return this.findAsset(asset, searchPath);
        });
    }
}
