module.exports = {
    preset: 'ts-jest',

    // color 5 and its parts ship as ES modules only; Jest needs them as CommonJS.
    transform: {
        "^.+\\.ts$": "ts-jest",
        "[\\\\/]node_modules[\\\\/]color[^\\\\/]*[\\\\/].+\\.js$": [
            "ts-jest",
            { tsconfig: { allowJs: true, module: "commonjs", esModuleInterop: true }, diagnostics: false },
        ],
    },
    transformIgnorePatterns: ["[\\\\/]node_modules[\\\\/](?!\\.pnpm[\\\\/]|color)"],
    testEnvironment: 'node',
    modulePathIgnorePatterns: ["<rootDir>/docs/", "<rootDir>/test-vault/", "<rootDir>/reveal-dist/"],

    coveragePathIgnorePatterns: ["src/obsidianUtils.ts"],
	coverageDirectory: "coverage",
	coverageReporters: ["text-summary","text", "lcov"],

    modulePaths: ['<rootDir>', 'node_modules'],
    moduleDirectories: ['src', 'node_modules'],
    moduleNameMapper: {
        '^obsidian$': '<rootDir>/test/__mocks__/obsidian.ts',
    },
};
