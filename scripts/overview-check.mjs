// Checks the slide overview's cards on a real deck, without Obsidian: the
// plugin's own renderer makes the page, a headless Edge shows it in a panel
// like the sidebar's, and pictures of it are saved.
//   node scripts/overview-check.mjs <deck.md> <outDir>
// Needs a built reveal-dist (pnpm run reveal:build).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import esbuild from "esbuild";

const [deck, out] = process.argv.slice(2);
if (!deck || !out) {
    console.error("node scripts/overview-check.mjs <deck.md> <outDir>");
    process.exit(1);
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "reveal-dist/build");
mkdirSync(out, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "slidey-overview-"));

// The renderer, with Obsidian replaced by the few things it asks of it.
const bundle = join(work, "renderer.cjs");
await esbuild.build({
    stdin: {
        contents: `
            export { RevealRenderer } from "./src/reveal/revealRenderer";
            export { MarkdownProcessor } from "./src/obsidian/markdownProcessor";
            export { OVERVIEW_QUERY } from "./src/reveal/overviewScript";
            export { DEFAULT_SETTINGS } from "./src/slidesExtended-constants";`,
        resolveDir: root,
        loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: bundle,
    logLevel: "error",
    loader: { ".woff2": "dataurl", ".svg": "dataurl" },
    external: ["electron"],
    plugins: [{
        name: "obsidian",
        setup(b) {
            b.onResolve({ filter: /^obsidian$/ }, () => ({ path: "obsidian", namespace: "stand-in" }));
            b.onLoad({ filter: /.*/, namespace: "stand-in" }, () => ({
                contents: `
                    exports.parseYaml = require("yaml").parse;
                    exports.getLanguage = () => "en";
                    exports.Platform = {};
                    exports.requestUrl = () => { throw new Error("no network in this check"); };`,
                resolveDir: root,
            }));
        },
    }],
});
String.prototype.contains ??= function (s) { return this.includes(s); };
Array.prototype.first ??= function () { return this[0]; };
const { RevealRenderer, MarkdownProcessor, OVERVIEW_QUERY, DEFAULT_SETTINGS } = (await import(pathToFileURL(bundle).href)).default;
const folder = dirname(resolve(deck));
const utils = {
    getSettings: () => DEFAULT_SETTINGS,
    pluginDirectory: `${dist}/`,
    vaultDirectory: `${folder}/`,
    getThemeSearchPath: () => [join(dist, "css"), join(dist, "dist/theme")],
    getHighlightSearchPath: () => [join(dist, "plugin/highlight")],
    getLocalCssSearchPath: () => [join(dist, "css")],
    getScriptSearchPath: () => [],
    getHtmlTemplateSearchPath: () => [dist, join(dist, "template")],
    fetchRemoteMarkdown: async (x) => x,
    findFile: (x) => x,
    findImageFile: (x) => x,
    findMediaFile: (x) => x,
    absolute: () => null,
    getAbsolutePath: (x) => join(folder, x),
    parseFile: () => null,
    shouldCollect: () => false,
    addMedia: () => {},
    vaultName: "check",
};
utils.markdownProcessor = new MarkdownProcessor(utils);
const html = await new RevealRenderer(utils).renderFile(resolve(deck), { "print-pdf": true });

// A sidebar panel in Obsidian's default colors.
const panel = (light) => `<!doctype html><html><style>
    html,body{height:100%;margin:0;background:${light ? "#f6f6f6" : "#262626"}}iframe{width:100%;height:100%;border:0;display:block}
</style><body><iframe></iframe><script>
    window.heard = [];
    const deck = document.querySelector("iframe");
    window.tell = (m) => deck.contentWindow.postMessage(JSON.stringify(m), "*");
    addEventListener("message", (e) => {
        try { heard.push(JSON.parse(e.data)); } catch { return; }
        if (heard.at(-1).slidey === "overview-ready") tell({ slidey: "overview-colors", ...${JSON.stringify(light
            ? { hover: "rgba(0,0,0,0.067)", text: "#222222", muted: "#5c5c5c", ring: "hsl(258,88%,66%)" }
            : { hover: "rgba(255,255,255,0.067)", text: "#dadada", muted: "#b3b3b3", ring: "#ffc800" })} });
    });
    deck.src = "/deck.html?${OVERVIEW_QUERY}";
</script></body></html>`;

// Served from a table built at startup: no request value reaches the disk.
const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const pages = new Map([["/deck.html", html], ["/dark.html", panel(false)], ["/light.html", panel(true)]]);
const files = new Map();
for (const dir of [folder, dist])
    for (const rel of readdirSync(dir, { recursive: true })) {
        const full = join(dir, rel);
        if (types[extname(rel)] && statSync(full).isFile()) files.set(`/${rel.split(sep).join("/")}`, full);
    }
const server = createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const body = pages.get(p) ?? (files.has(p) ? readFileSync(files.get(p)) : null);
    res.setHeader("content-type", `${types[extname(p)] ?? "application/octet-stream"}; charset=utf-8`);
    res.statusCode = body === null ? 404 : 200;
    res.end(body ?? "");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((x) => existsSync(x));
const browser = spawn(edge, ["--headless=new", "--mute-audio", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${join(work, "profile")}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portFile = join(work, "profile/DevToolsActivePort");
for (let i = 0; i < 75 && !existsSync(portFile); i++) await sleep(200);
const port = readFileSync(portFile, "utf8").split("\n")[0];
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
let failed = 0;
const waiting = new Map();
const errors = [];
ws.addEventListener("message", (m) => {
    const d = JSON.parse(m.data);
    const done = waiting.get(d.id);
    if (typeof done === "function") { waiting.delete(d.id); done(d); }
    if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (js) => {
    const r = await send("Runtime.evaluate", { expression: `(() => { const D = document.querySelector("iframe")?.contentDocument, cards = [...(D?.querySelectorAll(".slidey-card") ?? [])]; return ${js}; })()`, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(`${r.result.exceptionDetails.exception?.description}\n${js}`);
    return r.result.result.value;
};
const until = async (js, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await run(js)) return true; return false; };
const ok = (what, good, more = "") => { if (!good) failed++; console.log(`${good ? "ok  " : "FAIL"} ${what}`, good ? "" : JSON.stringify(more)); };
const size = async (width, height) => { await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(400); };
const shot = async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
const name = basename(deck, ".md").replace(/\W+/g, "-");

try {
    await send("Runtime.enable");
    await send("Page.enable");
    for (const [look, widths] of [["dark", [280, 620, 1100]], ["light", [280]]]) {
        await size(widths[0], 900);
        await send("Page.navigate", { url: `${base}/${look}.html` });
        ok(`${look}: the deck says it is ready`, await until(`window.heard?.some((m) => m.slidey === "overview-ready")`), errors);
        await sleep(600);
        const n = await run("cards.length");
        ok(`${look}: a card for every page`, n > 0 && n === await run(`heard.find((m) => m.slidey === "overview-ready").pages`), n);
        const brown = await run(`cards.filter((c) => getComputedStyle(c.querySelector(".pdf-page")).backgroundColor === "rgb(58, 47, 18)" && !c.querySelector('section[class*="layout-section"]')).length`);
        ok(`${look}: only section slides have the section's ground`, brown === 0, brown);
        await run("tell({ slidey: 'overview-current', page: 1 })");
        await sleep(500);
        ok(`${look}: the named card is outlined`, await run("cards.findIndex((c) => c.classList.contains('is-current'))") === 1);
        for (const w of widths) {
            await size(w, 900);
            const bad = await run(`cards.map((c) => { const f = c.firstElementChild.getBoundingClientRect(), p = c.querySelector(".pdf-page").getBoundingClientRect(); return [Math.round(f.width - p.width), Math.round(f.height - p.height), Math.round(f.width), +(f.width / f.height).toFixed(2)]; }).filter(([a, b, c, shape]) => Math.abs(a) > 1 || Math.abs(b) > 1 || c < 100 || shape < 1.2)`);
            ok(`${look} ${w}: every picture fills its card`, !bad.length, bad);
            ok(`${look} ${w}: nothing hangs out of the panel`, await run("D.documentElement.scrollWidth <= D.documentElement.clientWidth"), await run("[D.documentElement.scrollWidth, D.documentElement.clientWidth]"));
            ok(`${look} ${w}: every card has a number and a name`, await run("cards.every((c, i) => c.querySelector('b').textContent === String(i + 1) && c.querySelector('.slidey-card-name span').textContent)"), await run("cards.map((c) => c.lastElementChild.textContent)"));
            await shot(`${name}-${look}-${w}`);
        }
    }
    await size(280, 900);
    // A real click on the last picture, then the keyboard on the first.
    const last = await run("cards.length - 1");
    const at = await run("(() => { const c = cards.at(-1); c.scrollIntoView({ block: 'center' }); const r = c.firstElementChild.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], button: "left", clickCount: 1 });
    await sleep(200);
    ok("a click names its page", await run("heard.at(-1).slidey === 'overview-click' && heard.at(-1).page") === last, await run("heard"));
    await run("cards[0].focus()");
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, ...(type === "keyDown" && { text: "\r" }) });
    await sleep(200);
    ok("Enter names its page", await run("heard.at(-1).slidey === 'overview-click' && heard.at(-1).page") === 0, await run("heard"));
    ok("no errors on the page", !errors.length, errors);
} catch (e) {
    failed++;
    console.error(e);
}
console.log(failed ? `${failed} failed` : "all ok", out);
server.close();
// The browser holds its folder until it is gone.
await new Promise((r) => { browser.once("exit", r); browser.kill(); setTimeout(r, 3000); });
try {
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
} catch (e) {
    console.log("left behind:", work, e.code);
}
process.exit(failed ? 1 : 0);
