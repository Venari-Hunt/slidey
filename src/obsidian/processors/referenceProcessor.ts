import type { Options, Processor } from "../../@types";
import { processBySlide, skipMathCodeBlocks } from "../obsidianUtils";

export class ReferenceProcessor implements Processor {
    private refRegex = /(?:^|\s)\^[\w-]+$/gm;

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) =>
            skipMathCodeBlocks(slide, (md) => this.removeBlockRef(md)),
        );
    }
    removeBlockRef(md: string): string {
        return md.replaceAll(this.refRegex, "");
    }
}
