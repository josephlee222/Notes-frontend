const MB = 1024 * 1024;
const MOST = 1e9; // MB: more than that isn't meant, and the server couldn't keep the number

/** The megabytes in what someone typed ("500", "1,024", "0.5", also full-width), or null when it isn't a number. */
export function readMb(text) {
  const s = text.normalize('NFKC').trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(s)) return null;
  const mb = Number(s.replaceAll(',', ''));
  return mb <= MOST ? mb : null;
}

/** What the fields hold for a quota in bytes (null: no limit): { none, mb }. */
export const quotaFields = (bytes) => ({ none: bytes == null, mb: bytes == null ? '' : String(+(bytes / MB).toFixed(2)) });

/** The quota in bytes that the fields say, null for no limit, or undefined when there is something to correct. */
export function quotaOf({ none, mb }) {
  if (none) return null;
  const n = readMb(mb);
  return n == null ? undefined : Math.round(n * MB);
}
