import type { Options, Processor } from "../../@types";
import { CommentParser } from "../../obsidian/comment";
import {
    type ObsidianUtils,
    processBySlide,
} from "../../obsidian/obsidianUtils";
import { FootnoteProcessor } from "./footNoteProcessor";
import { MultipleFileProcessor } from "./multipleFileProcessor";

export class TemplateProcessor implements Processor {
    private multipleFileProcessor: MultipleFileProcessor;
    private footnoteProcessor: FootnoteProcessor;

    private emptySlideCommentRegex = /<!--\s*(?:\.)?slide(?::)?\s*-->/g;
    private templateCommentRegex =
        /<!--\s*(?:\.)?slide.*(template="\[\[([^\]]+)\]\]"\s*).*-->/;
    private propertyRegex = /:::\s([^\n]+)\s*(.*?:::[^\n]*)/gs;

    private slideCommentRegex = /<!--\s*(?:\.)?slide.*-->/;

    private variableRegex = /<%\??(.*?)%>/g;
    private optionalRegex = /<%\?.*?%>/g;

    private utils: ObsidianUtils;
    private parser = new CommentParser();

    constructor(utils: ObsidianUtils) {
        this.utils = utils;
        this.multipleFileProcessor = new MultipleFileProcessor(utils);
        this.footnoteProcessor = new FootnoteProcessor();
    }

    process(markdown: string, options: Options) {
        const input =
            options.defaultTemplate == null
                ? markdown
                : processBySlide(markdown, options, (slide) =>
                      this.addDefaultTemplate(slide, options),
                  );

        return processBySlide(input, options, (slide) => {
            if (!this.templateCommentRegex.test(slide)) {
                return slide;
            }
            try {
                return this.fillTemplate(slide, options);
            } catch (error) {
                console.error(`Cannot process template: ${error}`);
                return slide;
            }
        });
    }

    private addDefaultTemplate(slide: string, options: Options): string {
        const annotation = this.slideCommentRegex.exec(slide)?.[0];
        if (!annotation) {
            return `<!-- slide template="${options.defaultTemplate}" -->\n${slide}`;
        }
        const comment = this.parser.parseLine(annotation);
        if (!comment.hasAttribute("template")) {
            comment.addAttribute("template", options.defaultTemplate, false);
        }
        return slide
            .split(annotation)
            .join(this.parser.commentToString(comment));
    }

    private fillTemplate(slide: string, options: Options): string {
        const [main, notes] = this.extractNotes(slide, options);

        let md = main;
        let circuitCounter = 0;
        while (this.templateCommentRegex.test(md)) {
            circuitCounter++;
            md = this.transformSlide(md);

            if (circuitCounter > 9) {
                console.warn(
                    "WARNING: Circuit in template hierarchy detected!",
                );
                break;
            }
        }
        md = md.replaceAll(this.emptySlideCommentRegex, "").trim();
        md = this.computeVariables(md, options);
        return notes.length > 0 ? `${md}\n\n${notes}` : md;
    }

    extractNotes(input: string, options: Options): [string, string] {
        let noteSeparator = "note:";
        if (options.notesSeparator && options.notesSeparator.length > 0) {
            noteSeparator = options.notesSeparator;
        }

        const spliceIdx = input.indexOf(noteSeparator);
        if (spliceIdx > 0) {
            return [input.substring(0, spliceIdx), input.substring(spliceIdx)];
        }
        return [input, ""];
    }

    transformSlide(slide: string) {
        if (this.templateCommentRegex.test(slide)) {
            const [, templateProperty, file] =
                this.templateCommentRegex.exec(slide);
            let fileWithExtension = file;
            if (!fileWithExtension.endsWith(".md")) {
                fileWithExtension = `${fileWithExtension}.md`;
            }
            let templateContent = this.utils.parseFile(fileWithExtension, null);

            if (templateContent == null) {
                throw new Error(
                    `Template file not found: [[${file}]] (resolved to: ${fileWithExtension})`,
                );
            }

            templateContent =
                this.multipleFileProcessor.process(templateContent);
            templateContent = templateContent
                .split("<% content %>")
                .join(slide.replaceAll(templateProperty, ""));
            return templateContent;
        }
        return slide;
    }

    computeVariables(slide: string, options: Options): string {
        let result = slide;
        this.propertyRegex.lastIndex = 0;

        while (true) {
            const m = this.propertyRegex.exec(slide);
            if (m == null) {
                break;
            }
            if (m.index === this.propertyRegex.lastIndex) {
                this.propertyRegex.lastIndex++;
            }

            const [match, n, c] = m;
            let name = n;
            let content = c;

            if (name.includes("<!--")) {
                name = name.substring(0, name.indexOf("<!--"));
            }

            if (name.trim() === "block") continue;

            content = `::: block\n${content}`;

            const optionalName = `<%? ${name.trim()} %>`;
            name = `<% ${name.trim()} %>`;
            result = result.replaceAll(
                optionalName,
                () => `${content}\n${optionalName}`,
            );
            result = result.replaceAll(name, () => content);
            result = result.replaceAll(match, "");
        }
        result = this.footnoteProcessor.transformFootNotes(result);

        result = result.replace(this.variableRegex, (match, name: string) => {
            const value = options[name.trim()];
            return value == null ? match : `${value as string}`;
        });

        // Remove optional template variables
        return result.replace(this.optionalRegex, "");
    }
}
