// Lint of the gate scripts of this repository (NODE-RUN-002, NODE-CPLX-001).
// scripts/test/run-all.sh runs ESLint from fixtures/quality, so this file imports nothing.
const node = ["process", "console", "URL", "fetch", "setTimeout", "globalThis"];
const browser = ["document", "navigator", "location"];

export default [
  {
    files: ["scripts/**/*.mjs", "eslint.config.mjs"],
    languageOptions: {
      ecmaVersion: 2025,
      sourceType: "module",
      globals: Object.fromEntries([...node, ...browser].map((name) => [name, "readonly"])),
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      complexity: ["error", 8],
      eqeqeq: "error",
      "no-undef": "error",
      "no-unused-vars": "error",
      "no-unreachable": "error",
      "no-constant-condition": "error",
      "no-dupe-keys": "error",
      "no-empty": "error",
      "prefer-const": "error",
    },
  },
];
