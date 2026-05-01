export type ApiError = {
  error: string;
  details?: unknown;
};

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("content-type", "application/json");
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);

  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) return undefined as T;

  const json = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const err = (json && typeof json === "object" ? (json as ApiError) : null) ?? {
      error: "Request failed"
    };
    throw Object.assign(new Error(err.error), { status: res.status, details: err.details });
  }
  return json as T;
}

