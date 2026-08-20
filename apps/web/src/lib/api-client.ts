const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryParams = Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, params?: QueryParams): string {
  const url = new URL(path.replace(/^\//, ""), `${API_URL}/`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function filenameFromContentDisposition(header: string | null, fallback: string): string {
  const match = header?.match(/filename="?([^";]+)"?/i);
  return match?.[1] ?? fallback;
}

/**
 * Downloads a file (e.g. a CSV export) via the same base URL + cookie-session
 * credentials as the JSON `request()` helper below, then triggers a
 * browser save via a temporary object-URL anchor. Needed because prod runs
 * the API on a different origin than the web app (Render) — a plain
 * `<a href="...">` wouldn't reliably carry cross-origin session cookies.
 */
async function download(path: string, fallbackFilename: string): Promise<void> {
  const url = buildUrl(path);
  const response = await fetch(url, { credentials: "include" });

  if (!response.ok) {
    throw new ApiError(response.statusText, response.status, undefined);
  }

  const blob = await response.blob();
  const filename = filenameFromContentDisposition(
    response.headers.get("Content-Disposition"),
    fallbackFilename,
  );

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

async function request<T>(
  path: string,
  options: RequestInit & { params?: QueryParams } = {},
): Promise<T> {
  const { params, headers, body, ...rest } = options;
  const url = buildUrl(path, params);

  const response = await fetch(url, {
    ...rest,
    body,
    credentials: "include",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && "message" in data && String(data.message)) ||
      response.statusText;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

/**
 * Minimal fetch wrapper shared by all feature API hooks: JSON in/out,
 * `credentials: 'include'` so the Better Auth session cookie is sent, and
 * errors normalized into `ApiError`.
 */
export const apiClient = {
  get: <T>(path: string, params?: QueryParams) => request<T>(path, { method: "GET", params }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  download: (path: string, fallbackFilename: string) => download(path, fallbackFilename),
};
