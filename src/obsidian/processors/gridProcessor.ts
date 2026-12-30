import type { Options, Processor } from "../../@types";
import { Properties } from "../../obsidian/transformers";
import { processBySlide } from "../obsidianUtils";

export class GridProcessor implements Processor {
    private gridBlockRegex = /<\s*grid(?:(?!(<grid|<\/grid>)).)*<\/grid>/gs;
    private gridRegex = /<\s*grid([^>]+)>(.*?)<\/grid>/s;
    private gridPropertiesRegex =
        /([^=]*)\s*=\s*"([^"]*)"\s*|([^=]*)\s*=\s*'([^']*)'\s*/g;

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) => {
            // Inside out: each pass turns the innermost grids into divs.
            let before: string;
            let after = slide;
            do {
                before = after;
                after = this.transformSlide(before);
            } while (after !== before);
            return after;
        });
    }

    transformSlide(slide: string) {
        const result: Map<string, string> = new Map<string, string>();
        this.gridBlockRegex.lastIndex = 0;

        while (true) {
            const m = this.gridBlockRegex.exec(slide);
            if (m == null) {
                break;
            }
            if (m.index === this.gridBlockRegex.lastIndex) {
                this.gridBlockRegex.lastIndex++;
            }
            const gridTag = m[0];

            const [match, attr, inner] = this.gridRegex.exec(gridTag);
            result.set(match, this.transformGrid(attr, inner));
        }

        for (const [key, value] of result) {
            if (value) {
                slide = slide.split(key).join(value);
            }
        }
        return slide;
    }

    transformGrid(attr: string, inner: string): string {
        const attributes = this.parseAttributes(attr.trim());
        const properties = new Properties(attributes);
        return `<div class="${properties.getClasses()}" style="${properties.getStyles()}" ${properties.getAttributes()}>\n${inner}</div>`;
    }

    parseAttributes(attributes: string): Map<string, string> {
        const result: Map<string, string> = new Map<string, string>();
        this.gridPropertiesRegex.lastIndex = 0;

        while (true) {
            const m = this.gridPropertiesRegex.exec(attributes);
            if (m == null) {
                break;
            }
            if (m.index === this.gridPropertiesRegex.lastIndex) {
                this.gridPropertiesRegex.lastIndex++;
            }
            // Double quotes fill groups 1 and 2, single quotes 3 and 4.
            result.set(m[1] ?? m[3], m[2] ?? m[4]);
        }

        return result;
    }
}
