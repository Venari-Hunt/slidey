import type { Processor } from "../../@types";

// HTML elements that never have a closing tag: `<br></br>` is two breaks.
const VOID_TAGS = new Set(
    "area base br col embed hr img input link meta source track wbr".split(" "),
);
const ADDRESS = /^\s*[a-z][a-z0-9+.-]*:/i;

export class AutoClosingProcessor implements Processor {
    private regex = /<(\s*?([\w-]+)[^>]*?)\/>/gm;

    process(markdown: string) {
        return this.transformBlock(markdown);
    }

    transformBlock(markdown: string) {
        return markdown.replaceAll(
            this.regex,
            (match, inside: string, tag: string) => {
                if (ADDRESS.test(inside)) {
                    return match; // <https://example.com/>
                }
                return VOID_TAGS.has(tag.toLowerCase())
                    ? `<${inside.trimEnd()}>`
                    : `<${inside}></${tag}>`;
            },
        );
    }
}
