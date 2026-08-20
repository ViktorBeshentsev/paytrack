import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "./api-client";

/**
 * `apiClient.download` is the CSV-export machinery: fetch with credentials,
 * pull the filename out of `Content-Disposition` (or fall back), then drive
 * a temporary object-URL anchor to trigger the browser's save dialog. None
 * of that is exercised by the JSON `get`/`post`/etc. helpers, so it gets its
 * own coverage here rather than only through page-level tests that mock
 * `apiClient` wholesale.
 */
describe("apiClient.download", () => {
  const createObjectURL = vi.fn(() => "blob:mock-url");
  const revokeObjectURL = vi.fn();
  let clickSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // jsdom's `URL` has no `createObjectURL`/`revokeObjectURL` (that's a
    // browser-only Blob URL API) — patch them directly rather than
    // `vi.stubGlobal`-replacing the whole `URL` object, which would lose
    // its constructor behavior (needed by `buildUrl()`).
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
  });

  afterEach(() => {
    clickSpy.mockRestore();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function stubFetch(response: Partial<Response> & { ok: boolean }) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        headers: new Headers(),
        blob: () => Promise.resolve(new Blob(["a,b\n1,2"], { type: "text/csv" })),
        ...response,
      }),
    );
  }

  it("downloads the blob via a temporary anchor named from Content-Disposition", async () => {
    stubFetch({
      ok: true,
      headers: new Headers({ "Content-Disposition": 'attachment; filename="subscriptions.csv"' }),
    });

    await apiClient.download("/api/subscriptions/export.csv", "fallback.csv");

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("falls back to the given filename when Content-Disposition is missing", async () => {
    stubFetch({ ok: true, headers: new Headers() });

    let capturedHref = "";
    let capturedDownload = "";
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = originalCreateElement(tag);
      if (tag === "a") {
        Object.defineProperty(el, "href", {
          set(value: string) {
            capturedHref = value;
          },
          get() {
            return capturedHref;
          },
        });
        Object.defineProperty(el, "download", {
          set(value: string) {
            capturedDownload = value;
          },
          get() {
            return capturedDownload;
          },
        });
      }
      return el;
    });

    await apiClient.download("/api/payment-history/export.csv", "payment-history.csv");

    expect(capturedDownload).toBe("payment-history.csv");
    expect(capturedHref).toBe("blob:mock-url");
  });

  it("throws an ApiError when the response is not ok", async () => {
    stubFetch({ ok: false, status: 500, statusText: "Internal Server Error" });

    await expect(apiClient.download("/api/subscriptions/export.csv", "fallback.csv")).rejects.toThrow(
      ApiError,
    );
    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
