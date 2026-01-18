import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** @type {import("eslint").Linter.Config[]} */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Allow unused vars with underscore prefix (common Express pattern)
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      // Allow any types for now (voice server has complex external libs)
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    ignores: ["dist/**"],
  },
];
