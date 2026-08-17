/**
 * `better-auth` (and its adapter subpaths) ship ESM-only. This app compiles
 * to CommonJS (Nest's default), and TypeScript downlevels a normal
 * `await import(...)` in a CommonJS file to `require(...)`, which throws
 * `ERR_REQUIRE_ESM` for a pure-ESM package. Wrapping the import in `Function`
 * hides it from TypeScript's static analysis so Node performs a real dynamic
 * `import()` at runtime instead.
 */
const dynamicImport = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<unknown>;

export function importEsm<T>(specifier: string): Promise<T> {
  return dynamicImport(specifier) as Promise<T>;
}
