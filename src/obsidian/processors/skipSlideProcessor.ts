import type { Options, Processor } from "../../@types";
import { CommentParser } from "../../obsidian/comment";
import { processBySlide } from "../obsidianUtils";

export class SkipSlideProcessor implements Processor {
    private slideCommentRegex = /<!--\s*(?:\.)?slide.*-->/;

    private parser = new CommentParser();

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) => {
            const match = this.slideCommentRegex.exec(slide);
            const comment = match && this.parser.parseLine(match[0]);
            return comment?.getAttribute("skip") === "true"
                ? '<!-- slide data-visibility="hidden" -->'
                : slide;
        });
    }
}
