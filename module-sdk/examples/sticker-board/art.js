// How a sticker is made of its drawing: the drawing itself, on a white edge as if it was cut out of a sheet, with a little
// shadow. A drawing is SVG inside a box of 120 by 120 (or its own `w` by `h`), made of plain shapes: see packs/README.md.

const EDGE = 5.5; // the white around the drawing
const RIM = 1.2; // the soft line around that

/** The same shapes in one colour, every one of them `by` thicker on all sides. */
export function silhouette(art, by, colour) {
  const shapes = art.replace(/<(\w+)([^>]*?)(\/?)>/g, (whole, tag, attributes, end) => {
    const width = / stroke-width="([\d.]+)"/.exec(attributes)?.[1];
    const line = / fill="none"/.test(attributes);
    const rest = attributes.replace(/ (fill|stroke|opacity|fill-opacity|stroke-opacity|stroke-width)="[^"]*"/g, '');
    const thick = width || line ? ` stroke-width="${+(Number(width || 0) + by * 2).toFixed(1)}"` : '';
    return `<${tag}${rest}${thick}${line ? ' fill="none"' : ''}${end}>`;
  });
  return `<g fill="${colour}" stroke="${colour}" stroke-width="${by * 2}" stroke-linejoin="round" stroke-linecap="round">${shapes}</g>`;
}

/** A sticker as an SVG picture of its own. */
export function svgOf({ w = 120, h = 120, art, edge = true }) {
  const under = edge
    ? `<g transform="translate(0 1.4)" opacity=".16">${silhouette(art, EDGE + RIM, '#1b1410')}</g>${silhouette(art, EDGE, '#fff')}`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${under}${art}</svg>`;
}

const urls = new Map();
/** The same as an address for an <img>. */
export function urlOf(sticker) {
  if (!urls.has(sticker)) urls.set(sticker, `data:image/svg+xml,${encodeURIComponent(svgOf(sticker))}`);
  return urls.get(sticker);
}
