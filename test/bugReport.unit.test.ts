import { existsSync, readFileSync } from "node:fs";
import { errorLog, isOurs, noteError, withoutPaths } from "../src/bug/errorLog";

const SOURCE =
    "C:/Users/jluca/Projects/Global Management/design-system/dist/tool";
const read = (file: string) =>
    readFileSync(file, "utf8").replace(/\r\n/g, "\n");

describe("bug report", () => {
    test("the form is the design system's, unchanged", () => {
        if (!existsSync(SOURCE)) return; // CI has no design system folder
        for (const file of ["bug-report.js", "bug-report.d.ts"]) {
            expect(read(`src/bug/${file}`)).toBe(read(`${SOURCE}/${file}`));
        }
    });

    test("paths and note names stay out of the log", () => {
        expect(
            withoutPaths(
                "ENOENT: no such file, open 'C:\\Users\\ana\\Vault\\My diary.md'",
            ),
        ).toBe("ENOENT: no such file, open '<path>'");
        expect(
            withoutPaths("GET http://localhost:3000/My%20diary.md failed"),
        ).toBe("GET <path>");
        expect(withoutPaths("open '/home/ana/My diary.md'")).toBe(
            "open '<path>'",
        );
        expect(withoutPaths("at run (plugin:slidey:120:14)")).toBe(
            "at run (plugin:slidey:120:14)",
        );
    });

    test("the log keeps the last 50 errors", () => {
        for (let i = 0; i < 60; i++) {
            noteError(`error ${i}`, new Date(2026, 11, 29, 9, 5, 1));
        }
        const lines = errorLog().split("\n");
        expect(lines).toHaveLength(50);
        expect(lines[49]).toBe("09:05:01 error 59");
    });

    test("only Slidey's own errors count", () => {
        const ours = new Error("x");
        ours.stack = "Error: x\n    at a (plugin:slidey:1:2)";
        const theirs = new Error("x");
        theirs.stack = "Error: x\n    at a (plugin:dataview:1:2)";
        expect(isOurs(ours)).toBe(true);
        expect(isOurs(theirs)).toBe(false);
        expect(isOurs("text")).toBe(false);
    });
});
