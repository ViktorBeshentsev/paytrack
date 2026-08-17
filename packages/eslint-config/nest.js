import globals from "globals";
import tseslint from "typescript-eslint";
import { base } from "./base.js";

export const nest = tseslint.config(...base, {
  languageOptions: {
    globals: { ...globals.node, ...globals.jest },
  },
  rules: {
    "@typescript-eslint/interface-name-prefix": "off",
    "@typescript-eslint/no-explicit-any": "off",
  },
});

export default nest;
