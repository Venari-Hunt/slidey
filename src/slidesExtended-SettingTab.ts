import {
    type App,
    Notice,
    PluginSettingTab,
    type TAbstractFile,
    TFolder,
} from "obsidian";
import { FileInputSuggest, FolderInputSuggest } from "obsidian-utilities";
import type { SlidesExtendedSettings } from "./@types";
import { drawBugButton } from "./bug/bugForm";
import { tr } from "./domain/settingsStrings";
import { LocalSetting } from "./obsidian/localSetting";
import { presetDotColor } from "./obsidian/presetGutter";
import {
    getThemeFiles,
    ThemeInputSuggest,
} from "./obsidian/suggesters/ThemeSuggester";
import { drawPresetSwatch, SwatchStylesheet } from "./presetSwatch";
import {
    buildPresetCss,
    LAYOUTS,
    type SlidePreset,
    STARTER_PRESETS,
    STARTER_STYLES,
} from "./presets";

type HeadingLevelKey = "headingLayouts" | "headingStyles" | "headingPresets";

/** What differs between the presets and styles editors in Settings. */
interface LookList {
    key: "presets" | "styles";
    title: string;
    desc: string;
    /** Singular noun for buttons and fallback names. */
    noun: string;
    classPrefix: string;
    starters: SlidePreset[];
    /** Show the heading/body font fields. */
    fonts: boolean;
    /** Show the editor-gutter dot color. */
    dots: boolean;
}

const PRESET_LIST: LookList = {
    key: "presets",
    title: "Slide presets",
    desc:
        'Use one with "preset: <name>" in a note’s frontmatter, or ' +
        '"%% preset=<name> %%" at the top of a single slide. ' +
        '"preset=none" on a slide opts out of the deck default.',
    noun: "preset",
    classPrefix: "slidey-preset-",
    starters: STARTER_PRESETS,
    fonts: false,
    dots: true,
};

const STYLE_LIST: LookList = {
    key: "styles",
    title: "Slide styles",
    desc:
        "The look of a slide: colors and fonts. Use one with " +
        '"style: <name>" in a note’s frontmatter, or "%% style=<name> %%" ' +
        "at the top of a single slide. Works together with a preset. " +
        "Fonts must be installed on this computer.",
    noun: "style",
    classPrefix: "slidey-style-",
    starters: STARTER_STYLES,
    fonts: true,
    dots: true,
};

import { DEFAULT_SETTINGS } from "./slidesExtended-constants";
import type { SlidesExtendedPlugin } from "./slidesExtended-Plugin";

/** This is because TypeScript's filters are dumb. */
function isFolder(file: TAbstractFile): file is TFolder {
    return file instanceof TFolder;
}

export class SlidesExtendedSettingTab extends PluginSettingTab {
    plugin: SlidesExtendedPlugin;
    newSettings!: SlidesExtendedSettings;
    private swatches = new SwatchStylesheet();

    constructor(app: App, plugin: SlidesExtendedPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    async save() {
        await this.plugin.update(this.newSettings);
    }

    /** Save on exit */
    hide(): void {
        this.swatches.clear();
        void this.save();
    }

    /** Show/validate setting changes */
    display(): void {
        this.newSettings = JSON.parse(
            JSON.stringify(this.plugin.settings),
        ) as SlidesExtendedSettings;
        this.drawElements();
    }

    drawElements(): void {
        const { containerEl } = this;

        containerEl.empty();

        new LocalSetting(containerEl)
            .setName("Backup and restore")
            .setHeading()
            .setDesc("Save and restore plugin settings");

        new LocalSetting(containerEl)
            .setName("Export settings")
            .setDesc("Save the current settings to a JSON file.")
            .addButton((btn) =>
                btn.setButtonText("Export").onClick(() => {
                    const blob = new Blob(
                        [JSON.stringify(this.plugin.settings, null, 2)],
                        { type: "application/json" },
                    );
                    const url = URL.createObjectURL(blob);
                    const anchor = document.createElement("a");
                    anchor.href = url;
                    anchor.download = "slidey-settings.json";
                    anchor.click();
                    URL.revokeObjectURL(url);
                }),
            );

        const fileInput = containerEl.createEl("input", {
            type: "file",
            attr: { accept: "application/json,.json" },
        });
        fileInput.hidden = true;
        fileInput.addEventListener("change", () => {
            const file = fileInput.files?.item(0);
            fileInput.value = "";
            if (!file) {
                return;
            }
            file.text()
                .then((contents) => {
                    let parsed: Partial<SlidesExtendedSettings>;
                    try {
                        parsed = JSON.parse(
                            contents,
                        ) as Partial<SlidesExtendedSettings>;
                    } catch (err) {
                        console.error(
                            "Slidey: failed to parse imported settings",
                            err,
                        );
                        new Notice(
                            tr("Slidey: that file doesn't contain valid JSON."),
                        );
                        return;
                    }
                    const imported = Object.assign(
                        {},
                        DEFAULT_SETTINGS,
                        parsed,
                    );
                    void this.plugin.update(imported).then(() => {
                        new Notice(tr("Slidey: settings imported."));
                        this.display();
                    });
                })
                .catch((err: unknown) => {
                    console.error("Slidey: failed to read settings file", err);
                    new Notice(tr("Slidey: failed to read the settings file."));
                });
        });

        new LocalSetting(containerEl)
            .setName("Import settings")
            .setDesc("Load settings from a previously exported JSON file.")
            .addButton((btn) =>
                btn.setButtonText("Import").onClick(() => {
                    fileInput.click();
                }),
            );

        new LocalSetting(containerEl)
            .setName("Slide preview mode")
            .setDesc("Select the slide preview pane display mode.")
            .addDropdown((cb) => {
                cb.addOption("tab", "As tab")
                    .addOption("split", "Split workspace")
                    .addOption("sidebar", "Right sidebar")
                    .setValue(this.newSettings.paneMode)
                    .onChange((value) => {
                        if (
                            value === "tab" ||
                            value === "split" ||
                            value === "sidebar"
                        ) {
                            this.newSettings.paneMode = value;
                        } else {
                            console.debug("Invalid pane mode", value);
                        }
                    });
            });

        new LocalSetting(containerEl)
            .setName("Automatically start the preview server")
            .addToggle((value) =>
                value.setValue(this.newSettings.autoStart).onChange((value) => {
                    this.newSettings.autoStart = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Server port")
            .setDesc(
                "Specify the port number for the server to listen on. Default is 3000.",
            )
            .addText((text) =>
                text
                    .setPlaceholder("3000")
                    .setValue(this.newSettings.port)
                    .onChange((value) => {
                        this.newSettings.port = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Server host")
            .setDesc(
                "Specify the host for the server to listen on. Default is localhost. Use 0.0.0.0 to allow external connections.",
            )
            .addText((text) =>
                text
                    .setPlaceholder("localhost")
                    .setValue(this.newSettings.host)
                    .onChange((value) => {
                        this.newSettings.host = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Auto reload")
            .setDesc(
                "When enabled, the slide preview window automatically updates upon detecting changes in the source file.",
            )
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.autoReload)
                    .onChange((value) => {
                        this.newSettings.autoReload = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Auto complete")
            .setDesc(
                'Enable auto-complete inputs. "Always" enables it everywhere, "When slide preview is active" enables it only when the slide preview is active, and "Never" disables it.',
            )
            .addDropdown((cb) => {
                cb.addOption("always", "Always")
                    .addOption("inPreview", "When slide preview is active")
                    .addOption("never", "Never")
                    .setValue(this.newSettings.autoComplete)
                    .onChange((value) => {
                        this.newSettings.autoComplete = value;
                    });
            });

        new LocalSetting(containerEl)
            .setName("Slide menu (/)")
            .setDesc(
                "In a slide note, type / to insert a new slide, layout, style, background, speaker notes and more. In other notes, type /slides to turn the note into slides.",
            )
            .addToggle((value) =>
                value.setValue(this.newSettings.slashMenu).onChange((value) => {
                    this.newSettings.slashMenu = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Export directory")
            .setDesc(
                "Specify the directory where Slidey should export presentations.",
            )
            .addSearch((cb) => {
                const folders: TFolder[] = this.app.vault
                    .getAllLoadedFiles()
                    .filter<TFolder>(isFolder);
                const modal = new FolderInputSuggest(this.app, cb, folders);
                modal.onSelect(({ item }) => {
                    cb.setValue(item.path);
                    cb.inputEl.trigger("input");
                    modal.close();
                });
                cb.setPlaceholder("Folder")
                    .setValue(this.newSettings.exportDirectory)
                    .onChange((value) => {
                        this.newSettings.exportDirectory = value;
                    });
            });

        const themeSettings: Record<string, LocalSetting> = {};
        const themeDesc = (type: string, assets: string) => {
            const desc =
                type === "slide" ? "*" : "*.highlight.css or *.hljs.css";
            if (assets) {
                return `Select the default ${desc} theme. Options include ${type}.css files defined in ${assets}.`;
            }
            return `Select the default ${desc} theme.`;
        };

        new LocalSetting(containerEl)
            .setName("New deck template")
            .setDesc(
                'A note that "New slide deck" copies. Leave blank for Slidey\'s starter deck.',
            )
            .addSearch((cb) => {
                const notes = this.app.vault.getMarkdownFiles();
                const modal = new FileInputSuggest(this.app, cb, notes);
                modal.onSelect(({ item }) => {
                    cb.setValue(item.path);
                    cb.inputEl.trigger("input");
                    modal.close();
                });
                cb.setPlaceholder("Starter deck")
                    .setValue(this.newSettings.deckTemplate)
                    .onChange((value) => {
                        this.newSettings.deckTemplate = value;
                    });
            });

        new LocalSetting(containerEl)
            .setName("Assets directory")
            .setDesc(
                "Specify a vault directory for custom themes, CSS, scripts, and HTML templates. CSS files are searched in css/ and the directory root. Scripts are searched in js/. HTML templates in html/.",
            )
            .addSearch((cb) => {
                const folders: TFolder[] = this.app.vault
                    .getAllLoadedFiles()
                    .filter<TFolder>(isFolder);
                const modal = new FolderInputSuggest(this.app, cb, folders);
                modal.onSelect(({ item }) => {
                    cb.setValue(item.path);
                    cb.inputEl.trigger("input");
                    modal.close();
                });
                cb.setPlaceholder("Folder")
                    .setValue(this.newSettings.assetsDirectory)
                    .onChange((value) => {
                        this.newSettings.assetsDirectory = value;
                        for (const key in themeSettings) {
                            themeSettings[key].setDesc(themeDesc(key, value));
                        }
                    });
            });

        new LocalSetting(containerEl)
            .setName("Custom scripts")
            .setHeading()
            .setDesc(
                "Load additional scripts into all presentations. Override per-note using property names.",
            );

        new LocalSetting(containerEl)
            .setName("Scripts")
            .setDesc(
                "Comma-separated local script paths (resolved from vault or theme directory).",
            )
            .addText((text) =>
                text
                    .setPlaceholder("my-plugin.js, utils.js")
                    .setValue(this.newSettings.scripts)
                    .onChange((value) => {
                        this.newSettings.scripts = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Remote scripts")
            .setDesc("Comma-separated external script URLs.")
            .addText((text) =>
                text
                    .setPlaceholder("https://cdn.example.com/lib.js")
                    .setValue(this.newSettings.remoteScripts)
                    .onChange((value) => {
                        this.newSettings.remoteScripts = value;
                    }),
            );

        new LocalSetting(containerEl).setName("Slides").setHeading();

        themeSettings.slide = new LocalSetting(containerEl)
            .setName("Default slide theme")
            .setDesc(themeDesc("slide", this.newSettings.assetsDirectory))
            .addSearch((cb) => {
                const modal = new ThemeInputSuggest(
                    this.app,
                    cb,
                    getThemeFiles(this.plugin.obsidianUtils, "theme"),
                ).onSelect(({ item }) => {
                    cb.setValue(item);
                    cb.inputEl.trigger("input");
                    modal.close();
                });
                cb.setPlaceholder("black")
                    .setValue(this.newSettings.theme)
                    .onChange((value) => {
                        this.newSettings.theme = value;
                    });
            });

        themeSettings.highlight = new LocalSetting(containerEl)
            .setName("Default highlight theme")
            .setDesc(themeDesc("highlight", this.newSettings.assetsDirectory))
            .addSearch((cb) => {
                const modal = new ThemeInputSuggest(
                    this.app,
                    cb,
                    getThemeFiles(this.plugin.obsidianUtils, "highlight"),
                ).onSelect(({ item }) => {
                    cb.setValue(item);
                    cb.inputEl.trigger("input");
                    modal.close();
                });
                cb.setPlaceholder("zenburn")
                    .setValue(this.newSettings.highlightTheme)
                    .onChange((value) => {
                        this.newSettings.highlightTheme = value;
                    });
            });

        new LocalSetting(containerEl)
            .setName("Auto slides")
            .setDesc(
                "Pick each slide's layout from what you wrote (a lone heading is a title, a list is bullets, a picture fills the slide) and use one dark theme. Notes that set style, preset or layout in their properties keep their own look. Turn it off for one deck with autoSlides: false.",
            )
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.autoSlides)
                    .onChange((value) => {
                        this.newSettings.autoSlides = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Shrink text to fit")
            .setDesc(
                "When a slide has more text than fits, make its text smaller (down to half size) so nothing runs off the slide. Turn it off for one deck with fitText: false in the note's properties.",
            )
            .addToggle((value) =>
                value.setValue(this.newSettings.fitText).onChange((value) => {
                    this.newSettings.fitText = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Center content")
            .setDesc(
                "When enabled, content is centered on the slide by default.",
            )
            .addToggle((value) =>
                value.setValue(this.newSettings.center).onChange((value) => {
                    this.newSettings.center = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Transition style")
            .setDesc("Select a default slide transition")
            .addDropdown((cb) => {
                cb.addOption("none", "none")
                    .addOption("fade", "fade")
                    .addOption("slide", "slide")
                    .addOption("convex", "convex")
                    .addOption("concave", "concave")
                    .addOption("zoom", "zoom")
                    .setValue(this.newSettings.transition)
                    .onChange((value) => {
                        this.newSettings.transition = value;
                    });
            });

        new LocalSetting(containerEl)
            .setName("Transition speed")
            .setDesc("Select a default transition speed")
            .addDropdown((cb) => {
                cb.addOption("slow", "slow")
                    .addOption("normal", "default")
                    .addOption("fast", "fast")
                    .setValue(this.newSettings.transitionSpeed)
                    .onChange((value) => {
                        this.newSettings.transitionSpeed = value;
                    });
            });

        new LocalSetting(containerEl)
            .setName("Default horizontal slide separator")
            .setDesc(
                "Regex pattern used to split horizontal slides. Default: \\r?\\n---\\r?\\n. Override per-note with the 'separator' property.",
            )
            .addText((text) =>
                text
                    .setPlaceholder("\\r?\\n---\\r?\\n")
                    .setValue(this.newSettings.separator)
                    .onChange((value) => {
                        this.newSettings.separator = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Default vertical slide separator")
            .setDesc(
                "Regex pattern used to split vertical slides. Default: \\r?\\n--\\r?\\n. Override per-note with the 'verticalSeparator' property.",
            )
            .addText((text) =>
                text
                    .setPlaceholder("\\r?\\n--\\r?\\n")
                    .setValue(this.newSettings.verticalSeparator)
                    .onChange((value) => {
                        this.newSettings.verticalSeparator = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Presentation plugins")
            .setHeading()
            .setDesc(
                "Control presentation plugins. Override per-note using property names (e.g., enableCustomControls).",
            );

        new LocalSetting(containerEl)
            .setName("Controls")
            .setDesc("Display presentation control arrows.")
            .addButton((btn) => {
                btn.setButtonText("enableCustomControls").setDisabled(true);
            })
            .addToggle((value) =>
                value.setValue(this.newSettings.controls).onChange((value) => {
                    this.newSettings.controls = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Chalkboard")
            .setDesc("Display a chalkboard and related controls.")
            .addButton((btn) => {
                btn.setButtonText("enableChalkboard").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.enableChalkboard)
                    .onChange((value) => {
                        this.newSettings.enableChalkboard = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Elapsed time bar")
            .setDesc(
                "Display an elapsed time bar; set 'timeForPresentation' property in seconds (500), minutes (55m), or hours (1h).",
            )
            .addButton((btn) => {
                btn.setButtonText("enableTimeBar").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.enableTimeBar)
                    .onChange((value) => {
                        this.newSettings.enableTimeBar = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Laser pointer")
            .setDesc("Change your mouse into a laser pointer (toggle with Q).")
            .addButton((btn) => {
                btn.setButtonText("enablePointer").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.enablePointer)
                    .onChange((value) => {
                        this.newSettings.enablePointer = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Menu")
            .setDesc("Display a presentation menu button.")
            .addButton((btn) => {
                btn.setButtonText("enableMenu").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.enableMenu)
                    .onChange((value) => {
                        this.newSettings.enableMenu = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Overview")
            .setDesc("When enabled, display a presentation overview button.")
            .addButton((btn) => {
                btn.setButtonText("enableOverview").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.enableOverview)
                    .onChange((value) => {
                        this.newSettings.enableOverview = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Progress bar (progress)")
            .setDesc("When enabled, display a presentation progress bar.")
            .addButton((btn) => {
                btn.setButtonText("progress").setDisabled(true);
            })
            .addToggle((value) =>
                value.setValue(this.newSettings.progress).onChange((value) => {
                    this.newSettings.progress = value;
                }),
            );

        new LocalSetting(containerEl)
            .setName("Slide numbers")
            .setDesc("Display the page number of the current slide.")
            .addButton((btn) => {
                btn.setButtonText("slideNumber").setDisabled(true);
            })
            .addToggle((value) =>
                value
                    .setValue(this.newSettings.slideNumber)
                    .onChange((value) => {
                        this.newSettings.slideNumber = value;
                    }),
            );

        new LocalSetting(containerEl)
            .setName("Math engine")
            .setDesc("Select the math rendering engine.")
            .addDropdown((cb) => {
                cb.addOption("katex", "KaTeX")
                    .addOption("mathjax", "MathJax")
                    .setValue(this.newSettings.mathEngine)
                    .onChange((value) => {
                        this.newSettings.mathEngine = value as
                            | "katex"
                            | "mathjax";
                    });
            });

        this.drawHeadingLevels(containerEl);
        this.drawLooks(containerEl, STYLE_LIST);
        this.drawLooks(containerEl, PRESET_LIST);
        this.drawAbout(containerEl);
    }

    /** Version, help links, privacy line and credits, at the bottom. */
    private drawAbout(containerEl: HTMLElement): void {
        const { version } = this.plugin.manifest;
        const repo = "https://github.com/Venari-Hunt/slidey";

        new LocalSetting(containerEl).setName("About").setHeading();

        new LocalSetting(containerEl)
            .setName(`Slidey ${version}`)
            .setDesc(
                "By Venari. MIT license. Slidey is a fork of Slides Extended (Erin Schnabel), itself a fork of Advanced Slides (Matthäus Szturc); slides run on reveal.js (MIT).",
            );

        const help = new LocalSetting(containerEl).setName("Help and feedback");
        const links: [string, string][] = [
            ["User guide", "https://venari-hunt.github.io/slidey-docs/"],
            ["What's new", `${repo}/blob/main/CHANGELOG.md`],
            ["Issues on GitHub", `${repo}/issues`],
        ];
        for (const [text, href] of links) {
            if (help.descEl.hasChildNodes()) help.descEl.append(" · ");
            help.descEl.createEl("a", { text: tr(text), href });
        }
        help.descEl.append(
            tr(". Run the command “New slide deck” for a ready-made example."),
        );
        help.addButton((button) => {
            drawBugButton(button.buttonEl);
            button.onClick(() => {
                // the form belongs to the main window, behind this one
                (
                    this.app as unknown as { setting: { close(): void } }
                ).setting.close();
                this.plugin.reportProblem();
            });
        });

        new LocalSetting(containerEl)
            .setName("Privacy")
            .setDesc(
                "Slidey collects nothing. Your notes stay in your vault. It goes online to download its slide engine from GitHub once per version, and to send a problem report when you press Send; the form lists everything that goes with it.",
            );
    }

    /**
     * Heading level → layout, style and preset, for notes with
     * `slides: headings` in their frontmatter. Blank = the deck's default.
     */
    private drawHeadingLevels(containerEl: HTMLElement): void {
        const settings = this.newSettings;
        const listFor = (key: HeadingLevelKey): string[] => {
            if (!Array.isArray(settings[key])) {
                settings[key] = [];
            }
            return settings[key];
        };

        new LocalSetting(containerEl)
            .setName("Heading levels")
            .setHeading()
            .setDesc(
                'For notes with "slides: headings" in their frontmatter: every ' +
                    "heading starts a slide, and its level picks the layout, " +
                    'style and preset. One slide can pick others with "%% ' +
                    'layout=two-column style=night %%" on the line under its ' +
                    'heading; "%% noslide %%" leaves a section out.',
            );

        const namesOf = (looks: { name?: string }[] | undefined): string[] =>
            (looks ?? [])
                .map((look) => look?.name)
                .filter((name): name is string => !!name);
        const choices: [HeadingLevelKey, string, string[]][] = [
            ["headingLayouts", "Layout", namesOf(LAYOUTS)],
            ["headingStyles", "Style", namesOf(settings.styles)],
            ["headingPresets", "Preset", namesOf(settings.presets)],
        ];

        for (let level = 1; level <= 6; level++) {
            const row = new LocalSetting(containerEl).setName(
                `${"#".repeat(level)} Heading ${level}`,
            );
            for (const [key, noun, names] of choices) {
                const levels = listFor(key);
                const current = levels[level - 1] ?? "";
                row.addDropdown((cb) => {
                    cb.addOption("", `${noun}: deck default`);
                    for (const name of names) {
                        cb.addOption(name, `${noun}: ${name}`);
                    }
                    if (current && !names.includes(current)) {
                        cb.addOption(current, `${noun}: ${current} (missing)`);
                    }
                    cb.setValue(current).onChange((value) => {
                        levels[level - 1] = value;
                        void this.save();
                    });
                });
            }
        }
    }

    /**
     * Slide presets and styles — a named look a slide opts into from the note
     * frontmatter or a `%% … %%` marker. The structured fields cover the
     * common case without CSS; "Custom CSS" is the escape hatch
     * (`&` = the slide selector).
     */
    private drawLooks(containerEl: HTMLElement, list: LookList): void {
        if (!Array.isArray(this.newSettings[list.key])) {
            this.newSettings[list.key] = JSON.parse(
                JSON.stringify(list.starters),
            ) as SlidePreset[];
        }
        const looks = this.newSettings[list.key];

        new LocalSetting(containerEl)
            .setName(list.title)
            .setHeading()
            .setDesc(list.desc)
            .addButton((btn) =>
                btn.setButtonText(`Add ${list.noun}`).onClick(() => {
                    looks.push({
                        name: `${list.noun}-${looks.length + 1}`,
                        align: list.fonts ? undefined : "center",
                    });
                    void this.save();
                    this.display();
                }),
            )
            .addButton((btn) =>
                btn.setButtonText("Reset to starters").onClick(() => {
                    this.newSettings[list.key] = JSON.parse(
                        JSON.stringify(list.starters),
                    ) as SlidePreset[];
                    void this.save();
                    this.display();
                }),
            );

        // Live preview swatches: one <style> holding every preset's CSS, scoped
        // to its swatch instead of the reveal slide, regenerated on each edit.
        const refreshSwatches = () => {
            this.swatches.set(
                containerEl,
                list.key,
                buildPresetCss(
                    looks,
                    (_, i) =>
                        `.slidey-preset-swatch[data-swatch="${list.key}-${i}"]`,
                ),
            );
        };
        refreshSwatches();

        looks.forEach((preset, index) => {
            const box = containerEl.createDiv({ cls: "slidey-preset-editor" });
            drawPresetSwatch(box, preset, `${list.key}-${index}`);

            const row = new LocalSetting(box)
                .setName(
                    preset.label || preset.name || `${list.noun} ${index + 1}`,
                )
                .setDesc(`class: .${list.classPrefix}${preset.name || "?"}`);
            if (list.dots) {
                // Same color as this preset's dot in the editor gutter.
                row.nameEl.prepend(
                    createSpan({
                        cls: "slidey-preset-dot slidey-preset-dot-preset",
                        attr: {
                            style: `--slidey-dot-color:${presetDotColor(index)}`,
                        },
                    }),
                );
            }
            row.addText((text) =>
                text
                    .setPlaceholder("name (used in markdown)")
                    .setValue(preset.name ?? "")
                    .onChange((v) => {
                        preset.name = v.trim();
                        refreshSwatches();
                    }),
            ).addExtraButton((btn) =>
                btn
                    .setIcon("trash")
                    .setTooltip(`Delete ${list.noun}`)
                    .onClick(() => {
                        looks.splice(index, 1);
                        void this.save();
                        this.display();
                    }),
            );

            const color = (
                label: string,
                key: "background" | "color" | "accent",
            ) =>
                new LocalSetting(box).setName(label).addText((text) =>
                    text
                        .setPlaceholder("e.g. #4dabf7 (blank = theme)")
                        .setValue(preset[key] ?? "")
                        .onChange((v) => {
                            preset[key] = v.trim() || undefined;
                            refreshSwatches();
                        }),
                );
            color("Background", "background");
            color("Text color", "color");
            color("Accent color", "accent");

            new LocalSetting(box).setName("Font scale").addText((text) =>
                text
                    .setPlaceholder("1")
                    .setValue(preset.fontScale ? String(preset.fontScale) : "")
                    .onChange((v) => {
                        const n = Number.parseFloat(v);
                        preset.fontScale =
                            Number.isFinite(n) && n > 0 ? n : undefined;
                        refreshSwatches();
                    }),
            );

            if (list.fonts) {
                const font = (label: string, key: "headingFont" | "bodyFont") =>
                    new LocalSetting(box).setName(label).addText((text) =>
                        text
                            .setPlaceholder("e.g. Georgia (blank = theme)")
                            .setValue(preset[key] ?? "")
                            .onChange((v) => {
                                preset[key] = v.trim() || undefined;
                                refreshSwatches();
                            }),
                    );
                font("Heading font", "headingFont");
                font("Body font", "bodyFont");
            }

            new LocalSetting(box).setName("Alignment").addDropdown((cb) =>
                cb
                    .addOption("", "(theme default)")
                    .addOption("left", "Left")
                    .addOption("center", "Center")
                    .addOption("right", "Right")
                    .setValue(preset.align ?? "")
                    .onChange((v) => {
                        preset.align = (v || undefined) as SlidePreset["align"];
                        refreshSwatches();
                    }),
            );

            new LocalSetting(box)
                .setName("Custom CSS")
                .setDesc("Advanced. `&` is replaced with the slide selector.")
                .addTextArea((area) => {
                    area.setValue(preset.css ?? "").onChange((v) => {
                        preset.css = v || undefined;
                        refreshSwatches();
                    });
                    area.inputEl.rows = 4;
                    area.inputEl.addClass("slidey-css-textarea");
                });
        });
    }
}
