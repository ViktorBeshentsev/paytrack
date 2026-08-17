import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// @testing-library/react's auto-cleanup only self-registers when it detects
// global test hooks (e.g. `globals: true`); this project's vitest config
// keeps explicit imports instead, so register cleanup here to unmount each
// test's render between tests (otherwise queries like `getByRole` can match
// elements left over from a previous test in the same file).
afterEach(() => {
  cleanup();
});
