import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

jest.mock("obsidian", () => {
    class FileSystemAdapter {
        constructor(private base: string) {}
        getBasePath = () => this.base;
        getName = () => "Vault";
        getFullPath = (file: string) => `${this.base}/${file}`;
    }
    return {
        ...jest.requireActual("./__mocks__/obsidian"),
        FileSystemAdapter,
        Notice: class {},
        Platform: { resourcePathPrefix: "app://x/" },
        requestUrl: jest.fn(),
        resolveSubpath: jest.fn(),
    };
});
jest.mock("../src/reveal/pdfExporter", () => ({ openInDefaultApp: jest.fn() }));

import { type App, FileSystemAdapter, requestUrl, resolveSubpath } from "obsidian";
// First: the processors import each other in a circle that starts here.
import "../src/obsidian/markdownProcessor";
import { ObsidianUtils } from "../src/obsidian/obsidianUtils";
import { RevealExporter } from "../src/reveal/revealExporter";
import { DEFAULT_SETTINGS } from "../src/slidesExtended-constants";

let vault: string;
beforeEach(() => {
    vault = mkdtempSync(path.join(tmpdir(), "slidey-"));
    jest.spyOn(console, "debug").mockImplementation(() => {});
});
afterEach(() => rmSync(vault, { recursive: true, force: true }));

function utilsFor(files: string[], exportDirectory = "/export") {
    const app = {
        vault: {
            adapter: new (FileSystemAdapter as unknown as new (
                base: string,
            ) => object)(vault),
            configDir: ".obsidian",
            getFiles: () => files.map((file) => ({ path: file })),
        },
        metadataCache: { getFileCache: () => ({}) },
    };
    return new ObsidianUtils(app as unknown as App, {
        ...DEFAULT_SETTINGS,
        exportDirectory,
    });
}

describe("finding a file by its name", () => {
    test("a file whose name ends the same is not it", () => {
        expect(utilsFor(["pics/ba.png"]).findFile("a.png")).toBe("a.png");
        expect(utilsFor(["ba.png", "x/a.png"]).findFile("a.png")).toBe("x/a.png");
    });

    test("the closest of several, a full path, no extension, other case", () => {
        const utils = utilsFor(["deep/er/a.png", "a.png", "t/grid.md", "B.JPG"]);
        expect(utils.findFile("a.png")).toBe("a.png");
        expect(utils.findFile("deep/er/a.png")).toBe("deep/er/a.png");
        expect(utils.findFile("[[grid]]")).toBe("t/grid.md");
        expect(utils.findFile("b.jpg")).toBe("B.JPG");
    });

    test("a drawing's picture, svg or png", () => {
        const drawing = (ext: string) =>
            utilsFor(["d.excalidraw.md", `d.excalidraw.${ext}`]).findFile(
                "d.excalidraw",
            );
        expect(drawing("svg")).toBe("d.excalidraw.svg");
        expect(drawing("png")).toBe("d.excalidraw.png");
    });
});

describe("reading a note", () => {
    const read = (text: string) => {
        writeFileSync(path.join(vault, "n.md"), text);
        return utilsFor(["n.md"]).parseFile("n.md", null);
    };

    test("properties are left out, Windows line ends too", () => {
        expect(read("---\na: 1\n---\ntext")).toBe("text");
        expect(read("---\r\na: 1\r\n---\r\ntext")).toBe("text");
    });

    test("a block keeps its own ^ and loses only its id", () => {
        writeFileSync(path.join(vault, "n.md"), "one\nx^2 is it ^id\nend");
        (resolveSubpath as jest.Mock).mockReturnValue({
            start: { line: 0, col: 0 },
            end: { line: 1, col: 14 },
        });
        expect(utilsFor(["n.md"]).parseFile("n.md", "^id")).toBe(
            "one\nx^2 is it \n",
        );
    });

    test("a file from outside the vault: its text, $$ and all", async () => {
        (requestUrl as jest.Mock).mockResolvedValue({
            status: 200,
            arrayBuffer: Buffer.from("---\na: 1\n---\n$$x$$"),
        });
        expect(
            await utilsFor([]).fetchRemoteMarkdown("![](file:///c/n.md)"),
        ).toBe("$$x$$");
    });
});

describe("export as HTML", () => {
    const run = (exportDirectory: string) => {
        const utils = utilsFor([], exportDirectory);
        for (const dir of ["css", "dist", "plugin"]) {
            mkdirSync(path.join(utils.pluginDirectory, dir), { recursive: true });
        }
        return new RevealExporter(utils).export(
            path.join(vault, "Talk.md"),
            "<script>Reveal</script>",
            [],
        );
    };

    test("never replaces a folder of the vault that has the note's name", async () => {
        mkdirSync(path.join(vault, "Talk"));
        writeFileSync(path.join(vault, "Talk", "Ideas.md"), "mine");
        await expect(run("/")).rejects.toThrow("already has other files");
        expect(
            readFileSync(path.join(vault, "Talk", "Ideas.md"), "utf-8"),
        ).toBe("mine");
    });

    test("an empty setting is the default folder; a second export replaces the first", async () => {
        await run("");
        writeFileSync(path.join(vault, "export", "Talk", "old.png"), "");
        await run("");
        const talk = path.join(vault, "export", "Talk");
        expect(existsSync(path.join(talk, "index.html"))).toBe(true);
        expect(existsSync(path.join(talk, "old.png"))).toBe(false);
    });
});
