import path from "node:path";

type Format = "PDF" | "PowerPoint" | "HTML";

/** What the export says when the files are written. */
export function exportedText(
    format: Format,
    outPath: string,
    { slides, missing = [] }: { slides?: number; missing?: string[] } = {},
): string {
    const what =
        slides === undefined
            ? "slides"
            : `${slides} ${slides === 1 ? "slide" : "slides"}`;
    const gone = missing.length
        ? `\nNot found, so left out: ${missing.join(", ")}`
        : "";
    return `Saved ${what} as ${format}:\n${outPath}${gone}`;
}

/** What it says when they are not. */
export function exportFailedText(
    format: Format,
    outPath: string,
    error: unknown,
): string {
    const { code, message } = error as { code?: string; message?: string };
    // Windows locks a file for as long as PowerPoint or a PDF viewer shows it.
    if (code === "EBUSY" || code === "EPERM") {
        return `${format} export failed: ${path.basename(outPath)} is open in another program. Close it there and export again.`;
    }
    return `${format} export failed: ${message ?? String(error)}`;
}
