import { getStoredToken, setStoredToken, clearStoredToken } from "./client-auth";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type ErrorBody = {
  error?: { code?: string; message?: string; status?: number };
};

const AUTH_PATHS_SKIP_REFRESH = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
];

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

async function throwErrorFromResponse(res: Response): Promise<never> {
  let body: ErrorBody | null = null;
  try {
    body = await parseJson<ErrorBody>(res.clone());
  } catch {
    /* non-JSON */
  }
  const message =
    body?.error?.message ?? res.statusText ?? `요청 실패 (${res.status})`;
  const code = body?.error?.code ?? "UNKNOWN";
  throw new ApiError(message, res.status, code);
}

async function refreshAccessToken(): Promise<string | null> {
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) return null;
  const body = await parseJson<{ accessToken: string }>(res);
  if (!body?.accessToken) return null;
  setStoredToken(body.accessToken);
  return body.accessToken;
}

function shouldSkipRefresh(path: string): boolean {
  return AUTH_PATHS_SKIP_REFRESH.some((p) => path.startsWith(p));
}

export async function fetchApi<T>(
  path: string,
  init?: RequestInit,
  retried = false,
): Promise<T> {
  const headers = new Headers(init?.headers);

  if (
    init?.body &&
    typeof init.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const token = getStoredToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && !retried && !shouldSkipRefresh(path)) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return fetchApi<T>(path, init, true);
    }
    clearStoredToken();
    await throwErrorFromResponse(res);
  }

  if (!res.ok) {
    if (res.status === 401) clearStoredToken();
    await throwErrorFromResponse(res);
  }
  return parseJson<T>(res);
}
