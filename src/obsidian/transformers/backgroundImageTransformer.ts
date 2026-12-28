import { getMediaCollector } from "../obsidianUtils";
import type { AttributeTransformer, Properties } from "./index";

export class BackgroundImageTransformer implements AttributeTransformer {
    transform(element: Properties) {
        const value = element.getAttribute("data-background-image");
        // A [[wiki link]] is seen here before it becomes a path; the media
        // processor collects it once it is one.
        if (value !== undefined && !value.startsWith("[[")) {
            if (getMediaCollector().shouldCollect()) {
                getMediaCollector().addMedia(value);
            }
        }
    }
}
