import type { Options, Processor } from "../../@types";
import { processBySlide } from "../obsidianUtils";

export class FootnoteProcessor implements Processor {
    private definition = /^\s*\[\^([^\]]+)\]:\s+(.*)$/;
    /** A mention, or inline code or math (first group), which is left alone. */
    private mention = /(`[^`\n]+`)|\[\^([^\]]+)\]/g;

    process(markdown: string, options: Options) {
        return processBySlide(markdown, options, (slide) =>
            this.transformFootNotes(slide),
        );
    }

    transformFootNotes(markdown: string) {
        const footNotes = new Map<string, string>();
        const numbers = new Map<string, number>();
        const numberOf = (key: string) => {
            if (!numbers.has(key)) {
                numbers.set(key, numbers.size + 1);
            }
            return numbers.get(key);
        };

        const input = markdown
            .split("\n")
            .map((line) => {
                const definition = this.definition.exec(line);
                if (!definition) {
                    return line.replace(
                        this.mention,
                        (match, code: string | undefined, key: string) =>
                            code
                                ? match
                                : `<sup id="fnref:${key}" role="doc-noteref">${numberOf(key)}</sup>`,
                    );
                }
                if (!footNotes.has(definition[1])) {
                    footNotes.set(definition[1], definition[2]);
                }
                return "";
            })
            .join("\n");

        const notes = this.notesBlock(footNotes, numberOf);
        const footnotePlaceholder = "<%? footnotes %>";
        if (input.includes(footnotePlaceholder)) {
            return input.replaceAll(footnotePlaceholder, () => notes);
        }
        return notes ? `${input}\n${notes}` : input;
    }

    private notesBlock(
        footNotes: Map<string, string>,
        numberOf: (key: string) => number,
    ): string {
        if (footNotes.size === 0) {
            return "";
        }
        const items = [...footNotes]
            .map(([key, value]) => ({ key, value, number: numberOf(key) }))
            .sort((a, b) => a.number - b.number)
            .map(({ key, value, number }, index) => {
                // Only when a note before it is explained on another slide.
                const own = number === index + 1 ? "" : ` value="${number}"`;
                return `<li id="fn:${key}" role="doc-endnote" class="footnote"${own}><p>\n\n${value}\n\n</p></li>`;
            });
        return `<div class="footnotes" role="doc-endnotes">\n<ol>\n${items.join("")}</ol>\n</div>\n`;
    }
}
