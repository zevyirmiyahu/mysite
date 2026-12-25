import js from "@eslint/js";
import html from "@html-eslint/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["dist/vendor/"]),
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [js.configs.recommended],
  },
  {
    files: ["dist/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    // software.js is dynamically imported as an ES module.
    files: ["dist/page.js", "dist/model.js"],
    languageOptions: { sourceType: "script" },
  },
  {
    files: ["**/*.html"],
    extends: [html.configs.recommended],
    language: "html/html",
    rules: {
      // Prettier owns whitespace, line wrapping and quoting.
      "html/attrs-newline": "off",
      "html/element-newline": "off",
      "html/indent": "off",
      "html/no-extra-spacing-tags": "off",
      "html/quotes": "off",
      "html/require-closing-tags": ["error", { selfClosing: "always" }],
    },
  },
  {
    // Table attributes are intentional fallbacks for HTML mail clients.
    files: ["analytics/Email.html", "analytics/preview.html"],
    rules: { "html/no-obsolete-attrs": "off", "html/use-baseline": "off" },
  },
]);
