// Builds the link graph from local notes, so it works offline. Links resolve the same way as the
// editor and the server: [[note id]] or [[Title]] (case-insensitive, the newest note wins).
import { t } from './i18n';
import { isLocked } from './lockedText';
import { byEdited, labelKey } from './noteFields';
import { onSignOut } from './session';

const WIKI = /\[\[([^\]\n|]+)(?:\|[^\]\n]+)?\]\]/g;

function linkTargets(content) {
  const out = [];
  // Skip fenced and inline code, like the renderer does.
  const parts = (content || '').split(/(```[\s\S]*?```|`[^`\n]*`)/);
  for (let i = 0; i < parts.length; i += 2) {
    for (const m of parts[i].matchAll(WIKI)) out.push(m[1].trim());
  }
  return out;
}

export function buildGraph(notes, { includeArchived = false, label = null } = {}) {
  const live = (notes || []).filter((n) => !n.deleted_at && !n.is_template && (includeArchived || !n.archived));
  const byTitle = new Map();
  for (const n of [...live].sort((a, b) => byEdited(b, a))) {
    if (!isLocked(n) && n.title?.trim()) byTitle.set(n.title.trim().toLowerCase(), n);
  }
  const byId = new Map(live.map((n) => [n.id, n]));
  const edges = [];
  const seen = new Set();
  const deg = new Map();
  for (const n of live) {
    if (isLocked(n)) continue;
    for (const t of linkTargets(n.content)) {
      const target = byId.get(t) || byTitle.get(t.toLowerCase());
      if (!target || target.id === n.id) continue;
      const key = n.id < target.id ? `${n.id}|${target.id}` : `${target.id}|${n.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ s: n.id, t: target.id });
      deg.set(n.id, (deg.get(n.id) || 0) + 1);
      deg.set(target.id, (deg.get(target.id) || 0) + 1);
    }
  }
  const inLabel = (n) => !label || (n.tags || []).some((t) => labelKey(t) === labelKey(label) || labelKey(t).startsWith(labelKey(label) + '/'));
  const nodes = live
    .filter(inLabel)
    .map((n) => ({
      id: n.id,
      title: isLocked(n) ? t('Locked note') : n.title?.trim() || t('Untitled'),
      color: n.color || null,
      label: (n.tags || [])[0]?.split('/')[0]?.trim() || null,
      degree: deg.get(n.id) || 0,
    }));
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: edges.filter((e) => ids.has(e.s) && ids.has(e.t)) };
}

/** Which notes there are and how they are linked, as text: while it stays the same, so does the layout. */
export const shapeOf = ({ nodes, edges }) => `${nodes.map((n) => n.id).sort()}|${edges.map((e) => [e.s, e.t].sort()).sort()}`;

// Positions survive leaving and reopening the graph, so it doesn't re-settle every time.
const cache = new Map();
let last = { layout: '', alpha: 0 }; // what was laid out last, and how much there still was to do
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};

// Chinese, Japanese and Korean characters, drawn twice as wide as Latin letters.
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;
/** How many Latin letters wide a title is, to make room for its label. */
export const textWidth = (s) => s.length + (s.match(WIDE)?.length || 0);

/** Dot radius in graph units: 6 to 12, so 12 to 24 px across at 100 %, larger for hubs. */
export const nodeRadius = (deg) => 6 + Math.min(6, Math.sqrt(deg) * 2);
// Room each node needs: its dot plus about half its label (labels sit under the dot).
const room = (n) => Math.max(nodeRadius(n.degree) + 10, Math.min(64, Math.min(28, textWidth(n.title)) * 3.4 + 6));

/**
 * A small force simulation. Call step() once per frame until it returns false. Notes keep the places they had: one that
 * is new starts beside a note it is linked with, and the others only make room for it.
 */
export function simulation(nodes, edges, { tall = false, labelScale = 1, compact = false } = {}) {
  // Computers pull separate groups closer together, so they don't settle in the corners.
  const pull = compact ? 2.6 : 1.2;
  const reach = compact ? 250 * 250 : 160000;
  // On tall screens pull harder sideways so the layout fills the height instead of the width.
  const gx = tall ? 1.8 : 1;
  const gy = tall ? 0.6 : 1;
  const known = nodes.filter((n) => cache.has(n.id)).length;
  const beside = new Map(); // a new note -> the place of one it is linked with
  if (known) {
    for (const { s, t } of edges) {
      if (cache.has(s) && !cache.has(t)) beside.set(t, cache.get(s));
      if (cache.has(t) && !cache.has(s)) beside.set(s, cache.get(t));
    }
  }
  const pts = nodes.map((n, i) => {
    const c = cache.get(n.id);
    const rm = room(n) * labelScale;
    if (c) return { id: n.id, x: c.x, y: c.y, vx: 0, vy: 0, rm };
    const a = hash(n.id) * Math.PI * 2;
    const from = beside.get(n.id);
    const r = from ? 60 : 40 + Math.sqrt(i + 1) * 30;
    return { id: n.id, x: (from?.x || 0) + Math.cos(a) * r, y: (from?.y || 0) + Math.sin(a) * r, vx: 0, vy: 0, rm };
  });
  const index = new Map(pts.map((p, i) => [p.id, i]));
  const links = edges.map((e) => [index.get(e.s), index.get(e.t)]).filter(([a, b]) => a != null && b != null);
  // The same layout goes on where it was: at its end there is nothing to do. Otherwise the more is new, the more moves.
  const layout = `${shapeOf({ nodes, edges })}|${tall}|${labelScale}|${compact}`;
  let alpha = known < nodes.length ? Math.max(0.3, 1 - known / nodes.length) : layout === last.layout ? last.alpha : Math.max(0.15, last.alpha);
  const step = () => {
    const n = pts.length;
    if (alpha < 0.01 || !n) return false; // (no notes: they are still being read)
    // Repulsion between every pair (fine for a few hundred notes).
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      for (let j = i + 1; j < n; j++) {
        const b = pts[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) {
          dx = Math.random() - 0.5;
          dy = Math.random() - 0.5;
          d2 = 1;
        }
        // Collision: keep dots and their labels apart. Labels are wide and short, so
        // vertical neighbours may sit closer than horizontal ones.
        const minX = a.rm + b.rm;
        const minY = 34 * labelScale;
        if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
          const ox = minX - Math.abs(dx);
          const oy = minY - Math.abs(dy);
          if (ox / minX < oy / minY) {
            const push = (ox / 2) * 0.5 * Math.sign(dx || 1);
            a.x += push;
            b.x -= push;
          } else {
            const push = (oy / 2) * 0.5 * Math.sign(dy || 1);
            a.y += push;
            b.y -= push;
          }
        }
        if (d2 > reach) continue;
        const f = (700 * alpha) / d2;
        a.vx += dx * f;
        a.vy += dy * f;
        b.vx -= dx * f;
        b.vy -= dy * f;
      }
    }
    // Springs along links.
    for (const [i, j] of links) {
      const a = pts[i];
      const b = pts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((d - 70) / d) * 0.08 * alpha;
      a.vx += dx * f;
      a.vy += dy * f;
      b.vx -= dx * f;
      b.vy -= dy * f;
    }
    // Gentle pull to the centre keeps unlinked notes nearby.
    for (const p of pts) {
      // Constant-strength gravity so separate clusters settle near each other.
      const d = Math.sqrt(p.x * p.x + p.y * p.y) || 1;
      const g = Math.min(d, pull) * alpha;
      p.vx -= (p.x / d) * g * gx;
      p.vy -= (p.y / d) * g * gy;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.55;
      p.vy *= 0.55;
    }
    alpha *= 0.978;
    last = { layout, alpha };
    for (const p of pts) cache.set(p.id, { x: p.x, y: p.y });
    return true;
  };
  return { pts, index, step };
}

// Sign-out: layouts are per account.
onSignOut('graph', () => {
  cache.clear();
  last = { layout: '', alpha: 0 };
});
