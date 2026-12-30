import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
jest.mock("../src/reveal/markdown", () => ({
    md: { slidify: (markdown: string) => markdown },
}));
jest.mock("../src/reveal/houseFont", () => ({ HOUSE_FONT_FACES: "" }));

import type { FastifyInstance } from "fastify";
import { type App, FileSystemAdapter, type TFile } from "obsidian";
// First: the processors import each other in a circle that starts here.
import "../src/obsidian/markdownProcessor";
import { ObsidianUtils } from "../src/obsidian/obsidianUtils";
import { RevealServer } from "../src/reveal/revealServer";
import { DEFAULT_SETTINGS } from "../src/slidesExtended-constants";

let vault: string;
let server: RevealServer;
let http: FastifyInstance;

beforeEach(() => {
    jest.spyOn(console, "debug").mockImplementation(() => {});
    vault = mkdtempSync(path.join(tmpdir(), "slidey-"));
    const files = ["100% done.md", "b.md", "a.png"];
    for (const file of files) {
        writeFileSync(path.join(vault, file), `# ${file}`);
    }
    const plugin = path.join(vault, ".obsidian/plugins/slidey");
    for (const dir of ["css", "dist", "plugin", "template"]) {
        mkdirSync(path.join(plugin, dir), { recursive: true });
    }
    writeFileSync(path.join(plugin, "template/reveal.html"), "{{{slides}}}");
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
    const utils = new ObsidianUtils(app as unknown as App, DEFAULT_SETTINGS);
    server = new RevealServer(utils, 0, "localhost", new URL("http://localhost:3000"));
    http = (server as unknown as { _server: FastifyInstance })._server;
});
afterEach(async () => {
    await http.close();
    rmSync(vault, { recursive: true, force: true });
});

const file = (name: string) => ({ path: name }) as TFile;

test("a picture is served before any deck was opened", async () => {
    expect((await http.inject("/a.png")).statusCode).toBe(200);
});

test("a note with % in its name opens", async () => {
    const reply = await http.inject(
        server.getTargetUrl(file("100% done.md")).pathname,
    );
    expect(reply.statusCode).toBe(200);
    expect(reply.body).toContain("# 100% done.md");
});

test("asking for one deck's address does not move another's", () => {
    const first = server.getTargetUrl(file("b.md"));
    server.getTargetUrl(file("c.md"));
    expect(first.pathname).toBe("/b.md");
});
