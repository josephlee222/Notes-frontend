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

/** An iPhone or an iPad, which says that it is a Mac. */
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * The same for a picture. An iPhone and an iPad put a saved file among the files, and only their share sheet can put it among the photos.
 * (Android has no such choice in its own, and shows what was saved with the photos anyway.)
 * pressAgain(): asks for another press, true when it came: Safari opens the sheet only just after one, and making the picture may
 * have taken longer. (Without it, the picture is saved among the files.) Gives 'saved', 'shared', or null when they chose nothing.
 */
export async function savePicture(blob, name, pressAgain) {
  const file = new File([blob], name, { type: blob.type });
  if (isApple() && navigator.canShare?.({ files: [file] })) {
    const share = () =>
      navigator.share({ files: [file] }).then(
        () => 'shared',
        (e) => e?.name,
      );
    let end = await share();
    if (end === 'NotAllowedError' && (await pressAgain?.())) end = await share();
    if (end === 'shared') return end;
    if (end === 'AbortError') return null;
  }
  saveFile(blob, name);
  return 'saved';
}
