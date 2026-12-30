import type { Options, Processor } from "../../@types";
import { CommentParser } from "../../obsidian/comment";
import { processBySlide } from "../obsidianUtils";

export class DefaultBackgroundProcessor implements Processor {
    private slideCommentRegex = /<!--\s*(?:\.)?slide.*-->/;

    private parser = new CommentParser();

    process(markdown: string, options: Options) {
        const { bg } = options;
        if (!bg) {
            return markdown;
        }
        const output = processBySlide(markdown, options, (slide) =>
            slide ? this.transformSlide(slide, bg) : slide,
        );
        if (bg !== "transparent" && bg !== "rgba(0,0,0,0)") {
            return output;
        }
        return `<style>
body {
	background-color: rgba(0,0,0,0) !important;
}
</style>
${output}`;
    }

    transformSlide(slide: string, bg: string) {
        if (this.slideCommentRegex.test(slide)) {
            const [match] = this.slideCommentRegex.exec(slide);
            const comment = this.parser.parseLine(match);
            if (
                !comment.hasAttribute("data-background-image") &&
                !comment.hasAttribute("data-background-color")
            ) {
                comment.addAttribute("bg", bg);
            }
            return slide.replace(
                this.slideCommentRegex,
                this.parser.commentToString(comment),
            );
        }
        return `${slide}\n<!-- slide bg="${bg}" -->\n`;
    }
}
