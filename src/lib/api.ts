import { answerHere, openedFor, preview } from "./preview";

// fetch + JSON, throwing the server's error message when a request fails
export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  return (preview.on ? answerHere(path, method, body, ask) : null) ?? ask(path, method, body);
}

async function ask(path: string, method = "GET", body?: unknown): Promise<any> {
  const res = await fetch(path, {
    method,
    headers: { ...openedFor(), ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error("Can't reach Kotobako. Is it still running?"); });
  if (res.status === 401 && location.pathname !== "/login") location.href = "/login";
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? data?.message ?? "Something went wrong");
  return data;
}
