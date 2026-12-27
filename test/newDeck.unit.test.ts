import { parse } from "yaml";
import { STARTER_DECK } from "../src/obsidian/newDeck";
import { deckMode } from "../src/obsidian/slashMenu";

test("Slidey takes its own starter deck for a deck", () => {
    const [, properties, body] = STARTER_DECK.split(/^---\n/m);
    expect(deckMode(parse(properties))).toBe("separators");
    expect(body.startsWith("# Deck title")).toBe(true);
});
