// Pictures that are added in the preview. The app makes big ones smaller, too, and keeps them as files; here there is only the made-up data, where each one is a text, and that holds a megabyte.
const SMALL = 100_000; // bytes: one of no more than this stays as it is
const ROOM = 150_000; // and no other is more than this
const WIDEST = 640;

/** The picture, or a JPEG of it that is small enough. What can't be read stays as it is. */
export async function smaller(file) {
  if (file.size <= SMALL) return file;
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return file;
  const by = Math.min(WIDEST / Math.max(picture.width, picture.height), 1);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(Math.round(picture.width * by), 1), height: Math.max(Math.round(picture.height * by), 1) });
  const pen = canvas.getContext('2d');
  // (A JPEG has nothing that can be seen through: that would become black.)
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  for (const quality of [0.8, 0.6, 0.4]) {
    const made = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (made && (made.size <= ROOM || quality === 0.4)) return new File([made], file.name.replace(/\.\w+$/, '.jpg'), { type: made.type });
  }
  return file;
}
