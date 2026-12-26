// Plain-text Markdown helpers: [[wiki links]] to wiki: links, and ticking a checklist item in the source.

// [[Title]] or [[Title|shown text]] -> a link the renderer turns into a note link.
const WIKI_RE = /\[\[(?!\[)([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;

export function preprocessWiki(md) {
  // leave fenced and inline code alone
  return (md || '')
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(WIKI_RE, (_, t, alias) => `[${(alias || t).trim()}](wiki:${encodeURIComponent(t.trim())})`)))
    .join('');
}

export function toggleTask(content, offset) {
  const re = /\[( |x|X)\]/g;
  re.lastIndex = offset;
  const m = re.exec(content);
  if (!m || content.slice(offset, m.index).includes('\n')) return content;
  const next = m[1] === ' ' ? '[x]' : '[ ]';
  return content.slice(0, m.index) + next + content.slice(m.index + 3);
}
