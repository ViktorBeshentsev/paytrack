import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * Minimal shared ESLint flat config for TypeScript packages.
 * Apps extend this and layer on framework-specific rules (see react.js / nest.js).
 */
export const base = tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ["dist/**", "build/**", "node_modules/**", "coverage/**"],
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
);

export default base;
