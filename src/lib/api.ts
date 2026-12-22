/** Browser-side POST that always resolves to data or an error code. */
export async function post<T = { ok: true }>(url: string, body: unknown): Promise<{ data: T } | { error: string }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    return res.ok ? { data: json as T } : { error: json.error ?? "unknown" };
  } catch {
    return { error: "offline" };
  }
}
