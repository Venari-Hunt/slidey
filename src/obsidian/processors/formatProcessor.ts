import type { Options, Processor } from "../../@types";
import { processBySlide, skipMathCodeBlocks } from "../obsidianUtils";

export class FormatProcessor implements Processor {
    private markRegex = /==([^=]*)==/gm;
    private commentRegex = /%%([^%]*)%%/gm;

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) =>
            skipMathCodeBlocks(slide, (md) => this.formatText(md)),
        );
    }

    private formatText(markdown: string): string {
        return markdown
            .replaceAll(this.markRegex, "<mark>$1</mark>")
            .replaceAll(this.commentRegex, "");
    }
}
