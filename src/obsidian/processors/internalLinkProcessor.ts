import type { Options, Processor } from "../../@types";
import type { ObsidianUtils } from "../obsidianUtils";

// `&` and `#` would end the name in the address, `)` would end the link.
function encodeName(name: string): string {
    return encodeURIComponent(name).replace(
        /[()]/g,
        (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
}

export class InternalLinkProcessor implements Processor {
    private utils: ObsidianUtils;

    constructor(utils: ObsidianUtils) {
        this.utils = utils;
    }

    private regex = /(?<=[^!]|^)\[\[(?:([^\]]*?)\|)?([^\]]*)\]\]/gm;

    process(markdown: string, options: Options) {
        if (options.enableLinks) {
            return markdown.replaceAll(
                this.regex,
                (_sub, first: string | undefined, second: string) => {
                    const vault = encodeName(this.utils.vaultName);
                    const file = encodeName(
                        first === undefined ? second : first,
                    );
                    return `[${second}](obsidian://open?vault=${vault}&file=${file})`;
                },
            );
        }
        return markdown.replaceAll(this.regex, "$2");
    }
}
