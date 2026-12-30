import { instance, mock, when } from "ts-mockito";
// First: the processors import each other in a circle that starts here.
import { MarkdownProcessor } from "../src/obsidian/markdownProcessor";
import { FootnoteProcessor } from "../src/obsidian/processors/footNoteProcessor";
import { GridProcessor } from "../src/obsidian/processors/gridProcessor";
import { InternalLinkProcessor } from "../src/obsidian/processors/internalLinkProcessor";
import { MultipleFileProcessor } from "../src/obsidian/processors/multipleFileProcessor";
import { ObsidianUtils } from "../src/obsidian/obsidianUtils";
import { isImage, isVideo, mimeTypeFor } from "../src/util";
import { protectFencedCode, restoreFencedCode } from "../src/obsidian/fencedCode";
import { separatorMarkers } from "../src/obsidian/slidesMode";
import { getSlideLines } from "../src/reveal/slideLines";
import { prepare } from "./testUtils";

function deck(input: string, files: Record<string, string> = {}): string {
    const utils = mock(ObsidianUtils);
    for (const [name, content] of Object.entries(files)) {
        when(utils.parseFile(name, null)).thenReturn(content);
    }
    const { options, markdown } = prepare(input);
    options.slideLooks = "clean";
    return new MarkdownProcessor(instance(utils)).process(markdown, options);
}

const slidesOf = (out: string) => out.split(/\r?\n---\r?\n/);
const layouts = (slide: string) =>
    [...slide.matchAll(/slidey-layout-([a-z-]+)/g)].map((m) => m[1]);

describe("a slide's text inside another slide", () => {
    const auto = "---\nautoSlides: true\n---\n";

    test("a short slide does not stamp its layout on a longer one", () => {
        const out = slidesOf(
            deck(`${auto}# Agenda\n---\n# Agenda for today\n\n- one\n- two`),
        );
        expect(layouts(out[0])).toEqual(["title"]);
        expect(layouts(out[1])).toEqual(["bullets"]);
    });

    test("two equal slides get one comment each", () => {
        const out = slidesOf(
            deck(`${auto}# Break\n---\ntext here now\n---\n# Break`),
        );
        expect(layouts(out[0])).toEqual(["title"]);
        expect(layouts(out[2])).toEqual(["title"]);
    });

    test("bg on equal slides is added once", () => {
        const out = deck("---\nbg: red\n---\n# A\n---\n# A");
        expect(out.match(/data-background-color/g)).toHaveLength(2);
    });

    test("an empty slide does not scatter the default template", () => {
        const out = deck(
            '---\ndefaultTemplate: "[[tpl]]"\n---\n# A\n---\n\n---\n# B',
            { "tpl.md": "<% content %>" },
        );
        expect(slidesOf(out)).toHaveLength(3);
        expect(out).toContain("# A");
        expect(out).not.toContain("template=");
    });
});

describe("footnotes", () => {
    const notes = new FootnoteProcessor();

    test("text after a second mention on one line is kept", () => {
        const out = notes.transformFootNotes("one[^a] two[^a] three\n\n[^a]: note");
        expect(out).toContain("three");
        expect(out).not.toContain("[^a]");
    });

    test("a note mentioned twice keeps its number", () => {
        const out = notes.transformFootNotes(
            "x[^a]\ny[^a]\nz[^b]\n\n[^a]: A\n[^b]: B",
        );
        const numbers = [...out.matchAll(/noteref">(\d+)</g)].map((m) => m[1]);
        expect(numbers).toEqual(["1", "1", "2"]);
    });

    test("spaces around a mention stay", () => {
        expect(notes.transformFootNotes("see[^a] this\n\n[^a]: A")).toContain(
            "</sup> this",
        );
    });

    test("display math on the slide stays display math", () => {
        expect(deck("$$x$$\n\nhi[^1]\n\n[^1]: n")).toContain("$$x$$");
    });

    test("a character class in inline code is not a footnote", () => {
        expect(notes.transformFootNotes("use `[^abc]` here")).toBe(
            "use `[^abc]` here",
        );
    });
});

describe("templates", () => {
    test("every variable is filled in, whatever the value's length", () => {
        const out = deck(
            '---\na: x\nb: y\n---\n<!-- slide template="[[tpl]]" -->\nhi',
            { "tpl.md": "<% a %> <% b %>\n\n<% content %>" },
        );
        expect(out).toContain("x y");
    });
});

describe("embedded notes", () => {
    const embed = (files: Record<string, string>, text: string) => {
        const utils = mock(ObsidianUtils);
        for (const [name, content] of Object.entries(files)) {
            when(utils.parseFile(name, null)).thenReturn(content);
        }
        when(utils.parseFile("n.md", "A#B")).thenReturn("nested");
        return new MultipleFileProcessor(instance(utils)).process(text);
    };

    test("two notes embedding each other do not break the deck", () => {
        const out = embed({ "a.md": "A ![[b]]", "b.md": "B ![[a]]" }, "![[a]]");
        expect(out).toContain("A");
        expect(out).toContain("B");
        const whole = deck("![[a]]", { "a.md": "A1 ![[b]]", "b.md": "B1 ![[a]]" });
        expect(whole.match(/A1/g)).toHaveLength(1);
        expect(whole.match(/B1/g)).toHaveLength(1);
    });

    test("the same note twice is fine", () => {
        const out = embed({ "a.md": "text" }, "![[a]]\n![[a]]");
        expect(out.match(/^text$/gm)).toHaveLength(2);
    });

    test("a heading under a heading is asked for in full", () => {
        expect(embed({}, "![[n#A#B]]")).toContain("nested");
    });
});

describe("files", () => {
    test("capital extensions, as cameras write them", () => {
        expect(isImage("IMG_0001.JPG")).toBe(true);
        expect(isVideo("CLIP.MP4")).toBe(true);
        expect(mimeTypeFor("CLIP.MP4")).toBe("video/mp4");
    });
});

describe("charts", () => {
    const chart = (extra: string) =>
        deck(
            `\`\`\`chart\ntype: bar\nlabels: [a,b] \n${extra}series:\n${"  - title: t\n    data: [1,2]\n".repeat(8)}\`\`\`\n\n\`\`\`chart\ntype: bar\nlabels: [c]\nseries:\n  - title: t\n    data: [1]\n\`\`\``,
        );

    test("a chart's height is its own", () => {
        const heights = [...chart("height: 111\n").matchAll(/max-height:(\d+)px/g)];
        expect(heights[0][1]).toBe("111");
        expect(heights[1][1]).not.toBe("111");
    });

    test("labels are whole and the eighth series has a color", () => {
        const out = chart("");
        expect(out).toContain('"labels":["a","b"]');
        expect(out.match(/backgroundColor/g)).toHaveLength(9);
    });
});

describe("links to notes", () => {
    test("& # ) in a name stay in the name", () => {
        const utils = mock(ObsidianUtils);
        when(utils.vaultName).thenReturn("My & vault");
        const { options } = prepare("x");
        options.enableLinks = true;
        expect(
            new InternalLinkProcessor(instance(utils)).process(
                "[[R&D (new)#Plan]]",
                options,
            ),
        ).toBe(
            "[R&D (new)#Plan](obsidian://open?vault=My%20%26%20vault&file=R%26D%20%28new%29%23Plan)",
        );
    });
});

describe("html", () => {
    test("<br/> is one line break", () => {
        expect(deck("a<br/>b")).not.toContain("</br>");
    });

    test("an address in angle brackets stays whole", () => {
        expect(deck("<https://example.com/>")).toContain(
            "<https://example.com/>",
        );
    });

    test("a grid takes single quotes", () => {
        const { options, markdown } = prepare(
            "<grid drag='50 50' drop='0 0'>\nx\n</grid>",
        );
        deck("x");
        const out = new GridProcessor().process(markdown, options);
        expect(out).toContain("position: absolute");
        expect(out).not.toContain("undefined");
    });

    test("a half typed chart does not take the deck down", () => {
        const chart =
            "```chart\ntype: bar\nlabels: [a,b]\nseries:\n  - title: t\n    data: [1,2,\n```";
        expect(() => deck(chart)).not.toThrow();
    });
});

describe("code blocks", () => {
    test("Windows line ends: the closing fence stays inside", () => {
        const text = "x\r\n```js\r\na\r\n```";
        const safe = protectFencedCode(text);
        expect(safe).not.toContain("`");
        expect(restoreFencedCode(safe)).toBe(text);
    });

    test("--- inside code: `stepBullets` leaves the code's own list alone", () => {
        const { options } = prepare("x");
        options.stepBullets = true;
        const note = "```yaml\na: 1\n---\n- b\n```\n\n- c";
        const out = separatorMarkers(note, options);
        expect(out).toContain("---\n- b\n```");
        expect(out).not.toMatch(/^- c$/m);
    });

    test("--- inside code does not count as a slide", () => {
        const { options } = prepare("x");
        const note = "# A\n\n```yaml\na: 1\n---\nb: 2\n```\n\n---\n# B";
        expect([...getSlideLines(note, options).values()]).toEqual([0, 8]);
    });
});
