import type { Processor } from "../../@types";
import { isAudio, isIcon, isImage, isUrl, isVideo } from "../../util";
import type { ObsidianUtils } from "../obsidianUtils";

export class MultipleFileProcessor implements Processor {
    private utils: ObsidianUtils;
    /** Notes being filled in right now: one of them inside itself would never end. */
    private open: string[] = [];

    private regex = /!\[\[(.*?)(\|[^\]]*?)?\]\]/g;
    private markdownRegex = /!\[.*?\]\((.*?\.md)\)/g;

    private excalidrawRegex = /(.*\.excalidraw)/i;

    private wikilinkFileRegex = /\[\[(file:.+?)(\|[^\]]+)?\]\]/gi;
    private fileUrlRegex = /(\[[^\]]*?\]\()(file:.+?)((?: ".*?")?\))/gi;

    constructor(utils: ObsidianUtils) {
        this.utils = utils;
    }

    process(markdown: string): string {
        return markdown
            .split("\n")
            .map((line, _index) => {
                // replace file:// with /local-file-url in markdown links
                line = line.replace(
                    this.fileUrlRegex,
                    (
                        _: string,
                        linkText: string,
                        fileUrl: string,
                        titleAndClosing: string,
                    ) => {
                        const transformedUrl =
                            this.transformAbsoluteFilePath(fileUrl);
                        return `${linkText}${transformedUrl}${titleAndClosing}`;
                    },
                );
                // replace file:// with /local-file-url in all wikilinks (images or not)
                line = line.replace(
                    this.wikilinkFileRegex,
                    (
                        _: string,
                        filePath: string,
                        aliasWithPipe: string | undefined,
                    ) => {
                        const alias = aliasWithPipe ? aliasWithPipe : "";
                        const transformedPath =
                            this.transformAbsoluteFilePath(filePath);
                        return `[[${transformedPath}${alias}]]`;
                    },
                );

                if (this.regex.test(line)) {
                    return this.transformContent(line, this.regex);
                }
                if (this.markdownRegex.test(line)) {
                    return this.transformContent(line, this.markdownRegex);
                }
                return line;
            })
            .join("\n");
    }

    private transformContent(line: string, match: RegExp) {
        let comment = "";
        if (line.includes("<!--")) {
            comment = line.substring(line.indexOf("<!--"));
        }

        return line.replaceAll(match, (matched: string, link: string) => {
            let header: string | null = null;
            if (link.includes("#")) {
                const split = link.split("#");
                link = split[0];
                header = split.slice(1).join("#");
            }

            if (
                isImage(link) ||
                isIcon(link) ||
                isUrl(link) ||
                isVideo(link) ||
                isAudio(link)
            ) {
                return matched;
            }

            const fileName = this.getMarkdownFile(link);
            if (fileName === null) {
                return matched;
            }

            const key = `${fileName}#${header ?? ""}`;
            if (this.open.includes(key)) {
                // Not `matched`: the deck is run through here until nothing
                // changes, and the next run would open it again.
                return "";
            }

            const content = this.utils.parseFile(fileName, header);
            if (!content) {
                return matched;
            }

            this.open.push(key);
            try {
                return `\n<!-- begin::[${fileName}] -->
${this.process(content + comment).trim()}
<!-- end::[${fileName}] -->\n`;
            } finally {
                this.open.pop();
            }
        });
    }

    private getMarkdownFile(link: string) {
        if (this.excalidrawRegex.test(link)) {
            return null; // Do not import excalidraw files
        }

        let file = link;
        if (!link.toLowerCase().endsWith(".md")) {
            file = `${file}.md`;
        }
        return file.replaceAll("%20", " ");
    }

    private transformAbsoluteFilePath(path: string) {
        const pathUrl = new URL(path);
        if (pathUrl) {
            return `/local-file-url${pathUrl.pathname}`;
        }
        console.debug("transformAbsoluteFilePath", path, "invalid url");
        return path;
    }
}
