import path from "node:path";
import { exportedText, exportFailedText } from "../src/reveal/exportMessages";

const out = path.join("vault", "export", "Talk.pptx");

test("says how many slides, and which pictures were not found", () => {
    expect(exportedText("PDF", out, { slides: 1 })).toBe(
        `Saved 1 slide as PDF:\n${out}`,
    );
    expect(exportedText("PowerPoint", out, { slides: 4 })).toContain(
        "Saved 4 slides as PowerPoint",
    );
    expect(exportedText("HTML", out, { missing: ["a.png", "b c.png"] })).toBe(
        `Saved slides as HTML:\n${out}\nNot found, so left out: a.png, b c.png`,
    );
});

test("a file another program holds gets a way out, other errors their own words", () => {
    const busy = Object.assign(new Error("EBUSY: resource busy or locked"), {
        code: "EBUSY",
    });
    expect(exportFailedText("PowerPoint", out, busy)).toBe(
        "PowerPoint export failed: Talk.pptx is open in another program. Close it there and export again.",
    );
    expect(exportFailedText("PDF", out, new Error("no slides"))).toBe(
        "PDF export failed: no slides",
    );
});
