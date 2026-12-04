/**
 * Network-safe JSON fetch for client pages so offline failures never throw
 * unhandled promise rejections on iOS Safari / standalone PWA.
 */
export async function safeFetchJson(url, options = undefined) {
  try {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && !data?.offline, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}
