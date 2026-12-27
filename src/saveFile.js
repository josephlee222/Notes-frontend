/** Hands a file to the person: the browser saves it, or asks where. */
export function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/**
 * The same for a picture. On a phone or a tablet the system's share sheet, where there is one: it can put the picture among
 * the photos (an iPhone has no other way to) and send it to people. False when they closed that without choosing anything.
 */
export async function savePicture(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e?.name === 'AbortError') return false;
      // (Not allowed: the press was too long ago, or another sheet is open. Then it is saved.)
    }
  }
  saveFile(blob, name);
  return true;
}
