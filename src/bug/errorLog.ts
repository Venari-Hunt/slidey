// Slidey's last errors, kept in memory for a bug report. Notes and vault paths
// are the user's own, so anything that looks like a path is left out.
const MAX = 50;
const lines: string[] = [];

export function withoutPaths(text: string): string {
    return text.replace(
        /(?:\b[A-Za-z]:|\bhttps?:|\bfile:|\bapp:)?[\\/][^'"\n]*/g,
        "<path>",
    );
}

export function noteError(what: string, now = new Date()): void {
    const text = withoutPaths(what).replace(/\s+/g, " ").slice(0, 400);
    lines.push(`${now.toTimeString().slice(0, 8)} ${text}`);
    if (lines.length > MAX) {
        lines.shift();
    }
}

export const errorLog = (): string => lines.join("\n");

/** The first lines of an error's stack: they say where in Slidey it broke. */
export function errorText(error: unknown): string {
    return error instanceof Error
        ? (error.stack ?? error.message).split("\n").slice(0, 4).join("\n")
        : typeof error === "string"
          ? error
          : JSON.stringify(error);
}

/** Only errors raised in Slidey's code; Obsidian and other plugins share this window. */
export function isOurs(error: unknown): boolean {
    return error instanceof Error && !!error.stack?.includes("plugin:slidey");
}
