export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of each query parameter (Next.js gives arrays for repeated keys). */
export function flatParams(sp: SearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (s !== undefined && s !== '') out[k] = s;
  }
  return out;
}

/** `path?…` with the current params, some changed or removed (undefined / ''). */
export function hrefWith(
  path: string,
  current: Record<string, string>,
  patch: Record<string, string | number | undefined>,
): string {
  const p = new URLSearchParams(current);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === '') p.delete(k);
    else p.set(k, String(v));
  }
  const q = p.toString();
  return q ? `${path}?${q}` : path;
}
