/** An edit that ticks line i off, or not any more; null when it isn't there any more with these words (someone else took it out). */
export const toggled = (i, words) => (code) => {
  const lines = code.split('\n');
  const at = lines[i]?.replace(/^x /, '') === words ? i : lines.findIndex((l) => l.replace(/^x /, '') === words);
  if (at < 0) return null;
  lines[at] = lines[at].startsWith('x ') ? words : `x ${words}`;
  return lines.join('\n');
};
