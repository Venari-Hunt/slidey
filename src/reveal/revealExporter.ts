import { Buffer } from "node:buffer";
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Notice, Platform, requestUrl } from "obsidian";
import type { ObsidianUtils } from "../obsidian/obsidianUtils";
import { exportedText } from "./exportMessages";
import { openInDefaultApp } from "./pdfExporter";

/**
 * True when the folder can be replaced: not there, empty, or an export made
 * before. Anything else is somebody's own folder that has the note's name.
 */
export async function isEarlierExport(folder: string): Promise<boolean> {
    if (!existsSync(folder)) {
        return true;
    }
    const names = await readdir(folder);
    if (names.length === 0) {
        return true;
    }
    if (
        !names.includes("index.html") ||
        names.some((name) => name.toLowerCase().endsWith(".md"))
    ) {
        return false;
    }
    const page = await readFile(path.join(folder, "index.html"), "utf-8");
    return /reveal/i.test(page);
}

export class RevealExporter {
    private pluginDirectory: string;
    private exportDirectory: string;
    private vaultDirectory: string;

    constructor(utils: ObsidianUtils) {
        this.pluginDirectory = utils.pluginDirectory;
        this.exportDirectory = utils.exportDirectory;
        this.vaultDirectory = utils.vaultDirectory;
    }

    public async export(
        filePath: string,
        html: string,
        imgList: string[],
        localAssetPaths: string[] = [],
    ) {
        const ext = path.extname(filePath);
        const folderName = path.basename(filePath, ext);
        const folderDir = path.join(this.exportDirectory, folderName);
        const sourceDir = path.dirname(filePath);
        const vaultDir = this.vaultDirectory.replace(/\/$/, "");

        console.debug("export", sourceDir, vaultDir, folderDir);

        if (!(await isEarlierExport(folderDir))) {
            throw new Error(
                `the folder "${folderDir}" already has other files in it, and an export replaces the whole folder. Choose another export folder in Slidey's settings, or rename that one.`,
            );
        }
        await rm(folderDir, { recursive: true, force: true });
        await mkdir(folderDir, { recursive: true });
        await writeFile(path.join(folderDir, "index.html"), html);

        // TODO: let's track what css, scripts, and plugins are actually used
        // rather than copying everything.
        await cp(
            path.join(this.pluginDirectory, "css"),
            path.join(folderDir, "css"),
            { recursive: true },
        );
        await cp(
            path.join(this.pluginDirectory, "dist"),
            path.join(folderDir, "dist"),
            { recursive: true },
        );
        await cp(
            path.join(this.pluginDirectory, "plugin"),
            path.join(folderDir, "plugin"),
            { recursive: true },
        );

        // One picture that is gone must not cost the whole export.
        const missing: string[] = [];
        for (const img of new Set(imgList)) {
            console.debug("export", img);
            if (img.startsWith("http")) {
                continue;
            }
            if (img.startsWith("/local-file-url")) {
                const urlpath = img.replace(
                    "/local-file-url",
                    Platform.resourcePathPrefix,
                );
                try {
                    const result = await requestUrl(urlpath);
                    if (result.status >= 200 && result.status < 300) {
                        const outPath = path.join(folderDir, img);
                        await mkdir(path.dirname(outPath), { recursive: true });
                        await writeFile(
                            outPath,
                            Buffer.from(result.arrayBuffer),
                        );
                    } else {
                        missing.push(img);
                        console.error(
                            "Failed to fetch local file",
                            urlpath,
                            result.status,
                        );
                    }
                } catch (error) {
                    const msg =
                        error instanceof Error ? error.message : String(error);
                    missing.push(img);
                    console.error("Failed to fetch local file", urlpath, msg);
                }
                continue;
            }
            let imgPath = path.join(vaultDir, img);
            if (sourceDir !== vaultDir) {
                const relative = path.join(sourceDir, img);
                if (existsSync(relative)) {
                    imgPath = relative;
                }
            }
            console.debug("img", img, imgPath, sourceDir !== vaultDir);
            if (!existsSync(imgPath)) {
                missing.push(img);
                continue;
            }
            const imgDest = path.join(folderDir, img);
            await mkdir(path.dirname(imgDest), { recursive: true });
            await cp(imgPath, imgDest);
        }

        for (const asset of localAssetPaths) {
            if (
                asset.startsWith("http") ||
                asset.startsWith("dist/") ||
                asset.startsWith("css/") ||
                asset.startsWith("plugin/")
            ) {
                continue;
            }
            let assetPath = path.join(vaultDir, asset);
            if (sourceDir !== vaultDir) {
                const relative = path.join(sourceDir, asset);
                if (existsSync(relative)) {
                    assetPath = relative;
                }
            }
            if (existsSync(assetPath)) {
                const assetDest = path.join(folderDir, asset);
                await mkdir(path.dirname(assetDest), { recursive: true });
                await cp(assetPath, assetDest);
            }
        }

        new Notice(exportedText("HTML", folderDir, { missing }), 8000);
        openInDefaultApp(folderDir);
    }
}
