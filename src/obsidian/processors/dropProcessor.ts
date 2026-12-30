import type { Options, Processor } from "../../@types";
import { CommentParser } from "../../obsidian/comment";
import { processBySlide } from "../obsidianUtils";

export class DropProcessor implements Processor {
    private slideCommentRegex = /<!--\s*(?:\.)?slide.*-->/;

    private parser = new CommentParser();

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) =>
            slide.trim() ? this.transformSlide(slide, options) : slide,
        );
    }

    transformSlide(slide: string, options: Options) {
        const [md, notes] = this.extractNotes(slide, options);

        let outMd: string;
        let outSlideComment: string;

        if (this.slideCommentRegex.test(md)) {
            const [match] = this.slideCommentRegex.exec(md);
            const comment = this.parser.parseLine(match);
            comment.addClass("drop");

            outMd = md.replace(this.slideCommentRegex, "");
            outMd = outMd.trim();

            outSlideComment = this.parser.commentToString(comment);
        } else {
            outMd = md.trim();
            outSlideComment = '<!-- .slide: class="drop" -->';
        }

        let out = `${outSlideComment}\n<grid absolute="true" drag="100 100" drop="0 0">\n${outMd}\n</grid>`;

        if (notes.length > 0) {
            out += `\n\n${notes}`;
        }
        return out;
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
}
