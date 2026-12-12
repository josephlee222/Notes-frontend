// Makes a photo smaller before it is uploaded: at most MAX_EDGE pixels on its long side, re-encoded.
// Runs in the shrink worker where the browser has OffscreenCanvas, else on the page (shrink.js).
// No DOM or React here, so the same code works in both places.

export const MAX_EDGE = 2560;
const QUALITY = { 'image/jpeg': 0.85, 'image/webp': 0.85 };
// Files below these sizes upload quickly anyway, and re-encoding them saves little.
const MIN_BYTES = { 'image/jpeg': 700 * 1024, 'image/webp': 700 * 1024, 'image/png': 1024 * 1024 };
// Keep the result only if it saves at least this much.
const KEEP_RATIO = 0.85;

export const canShrinkType = (type) => type in MIN_BYTES;
export const worthTrying = (blob) => canShrinkType(blob.type) && blob.size >= MIN_BYTES[blob.type];

// Pixels as the photo is meant to be seen: browsers apply the EXIF rotation here, so the result is
// upright even though the re-encoded file carries no EXIF.
async function decode(blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (e) {
    if (e?.name === 'TypeError') return createImageBitmap(blob); // engines that don't know the option
    throw e;
  }
}

function isOpaque(ctx, w, h) {
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return false;
  return true;
}

// canvas(w, h) makes a canvas; encode(canvas, type, quality) resolves to a Blob.
// Resolves to { blob, width, height } or null when the original should be uploaded as it is.
export async function shrinkBlob(blob, { canvas, encode, maxEdge = MAX_EDGE }) {
  if (!worthTrying(blob)) return null;
  const bmp = await decode(blob);
  try {
    const { width: w, height: h } = bmp;
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));
    // Halve in steps first: one big jump with bilinear smoothing (Firefox, Safari) leaves jagged edges.
    let src = bmp;
    let sw = w;
    let sh = h;
    while (sw >= tw * 2 && sh >= th * 2) {
      const c = canvas(Math.round(sw / 2), Math.round(sh / 2));
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(src, 0, 0, c.width, c.height);
      src = c;
      sw = c.width;
      sh = c.height;
    }
    const out = canvas(tw, th);
    const ctx = out.getContext('2d', { willReadFrequently: blob.type !== 'image/jpeg' });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, tw, th);

    let type = blob.type;
    let result;
    if (type === 'image/png' || type === 'image/webp') {
      // Screenshots and graphics: lossy WebP stays crisp at high quality and keeps transparency.
      result = await encode(out, 'image/webp', type === 'image/png' ? 0.9 : QUALITY[type]);
      if (result?.type !== 'image/webp') {
        // Safari can't write WebP: JPEG for opaque pictures, else PNG (only smaller if it was resized).
        type = isOpaque(ctx, tw, th) ? 'image/jpeg' : 'image/png';
        result = await encode(out, type, type === 'image/jpeg' ? 0.9 : undefined);
      }
    } else {
      result = await encode(out, type, QUALITY[type]);
    }
    if (!result || result.size > blob.size * KEEP_RATIO) return null;
    return { blob: result, width: tw, height: th };
  } finally {
    bmp.close?.();
  }
}

export const extensionFor = (type) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[type] || 'bin';
