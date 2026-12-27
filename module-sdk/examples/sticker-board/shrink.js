// A photo as big as a board needs it. A phone's camera makes pictures of 4,000 by 3,000 and more: too many bytes to wait for, and too much
// for the memory of a phone that shows twenty of them. Drawing it on a canvas also takes out what else is in the file, like where it was
// taken.
const MOST = 1600;
/** Files of these kinds, no bigger than this, stay as they are. */
const FINE = { 'image/gif': 8e6, 'image/png': 6e5, 'image/webp': 6e5, 'image/jpeg': 6e5 };

/** -> { file, url, w, h, cut } of a picture's file. url: its address until it is uploaded; cut: it has see-through parts. Rejects when the
 *  browser can't show it. */
export async function shrink(file) {
  const from = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = from;
    await picture.decode().catch(() => new Promise((done, no) => (picture.complete && picture.naturalWidth ? done() : no(Object.assign(new Error('Not a picture'), { code: 'not_a_picture' })))));
    // (An SVG may have no size of its own.)
    const [w, h] = [picture.naturalWidth || 600, picture.naturalHeight || 600];
    const by = Math.min(1, MOST / Math.max(w, h));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * by)), height: Math.max(1, Math.round(h * by)) });
    const ctx = canvas.getContext('2d');
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const cut = file.type !== 'image/jpeg' && isCut(ctx, canvas);
    if (by === 1 && file.size <= (FINE[file.type] || 0)) return { file, url: from, w, h, cut };
    const type = cut ? 'image/png' : 'image/jpeg';
    const small = await new Promise((done) => canvas.toBlob(done, type, 0.86));
    canvas.width = canvas.height = 0; // (Safari keeps the memory of old canvases for a while)
    if (!small) throw new Error('No room to draw it');
    const name = file.name?.replace(/\.\w+$/, '') || 'photo';
    URL.revokeObjectURL(from);
    return { file: new File([small], `${name}.${cut ? 'png' : 'jpg'}`, { type }), url: URL.createObjectURL(small), w: w * by, h: h * by, cut };
  } catch (e) {
    URL.revokeObjectURL(from);
    throw e;
  }
}

/** Whether a corner or an edge can be seen through. */
function isCut(ctx, { width, height }) {
  const side = Math.min(48, width, height);
  const small = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const s = small.getContext('2d', { willReadFrequently: true });
  s.drawImage(ctx.canvas, 0, 0, side, side);
  const { data } = s.getImageData(0, 0, side, side);
  let through = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) through++;
  return through > data.length / 4 / 40;
}
