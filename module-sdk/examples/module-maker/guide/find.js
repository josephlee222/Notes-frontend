// The search of the guide: by name and by plain words, a slip of the pen allowed. No React, and no words of its own, so that it can be tried without a page.
//
//   const index = makeIndex(entries, { chapters, words, translate });
//   index.find('save') -> [{ entry, score, loose }], the best first
//   marks('Saves a value', 'save') -> [[0, 4]]: what to mark in a text

const plain = (text) => String(text || '').normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'");
/** camelCase and dots apart: 'notes.updateMany' -> ['notes', 'update', 'many']. */
const pieces = (name) => name.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).map(plain).filter(Boolean);
const wordsOf = (text) => plain(text).split(/[^\p{L}\p{N}_']+/u).filter(Boolean);
/** Links and backticks say nothing about what is written. */
const bare = (text) => String(text || '').replace(/\]\([^)\s]+\)/g, '').replace(/[`[\]]/g, '');
/** The words that were asked for: 'notes.create(' asks for both. */
export const termsOf = (query) => [...new Set(plain(query).split(/[\s.,(){}'"`]+/u).filter(Boolean))];

/** Whether two words are the same but for a letter or two: one more, one less, another one, or two that changed places. */
export function near(a, b, most = a.length < 4 ? 0 : a.length < 8 ? 1 : 2) {
  if (a === b) return true;
  if (!most || Math.abs(a.length - b.length) > most || a[0] !== b[0]) return false;
  let before = null;
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (before && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length] <= most;
}

/** Whether a word in the text begins with this. (Japanese and Chinese have nothing between words: there any place will do.) */
function begins(text, term) {
  const anywhere = !/^[\x20-\x7e]/.test(term);
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) if (anywhere || at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
  return false;
}

// What a word counts for by where it stands.
const WORTH = { name: 100, best: 82, nameStart: 70, piece: 60, title: 55, find: 45, brief: 16, chapter: 10, text: 6 };
// (Words that are everywhere say little: when nothing but them is left the others still count.)
const SMALL = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'is', 'it', 'and', 'or', 'for', 'with', 'how', 'do', 'does', 'i', 'my', 'can', 'what', 'when', 'from', 'at', 'by', 'me', 'you', 'your', 'we', 'are', 'be', 'this', 'that', 'there', 'into', 'make', 'something', 'want', 'need', 'should']);
/** The same word with another end: 'saves', 'saved' and 'saving' are 'save'. Only for what is asked for and is a word of English. */
const stem = (word) => (word.length > 4 && /^[a-z]+$/.test(word) ? word.replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|ed|es|s|e)$/, '') : word);

/**
 * entries: those of data/index.js. words(entry): all that can be read in it, in English. translate(text): the same in the language now.
 */
export function makeIndex(entries, { chapters = [], words = (entry) => [entry.text], translate = (text) => text } = {}) {
  const chapterName = new Map(chapters.map(({ id, title }) => [id, `${title} ${translate(title)}`]));
  const both = (text) => [text, translate(text)].filter((one, i, all) => one && all.indexOf(one) === i).map(bare).join(' ');
  const all = entries.map((entry) => {
    const name = plain(entry.kind === 'topic' || entry.auto ? '' : (/^(?:permission|error|field|places):/.exec(entry.id) ? entry.code : entry.id));
    return {
      entry,
      name,
      last: name.split('.').at(-1),
      pieces: [...pieces(entry.kind === 'topic' ? '' : entry.code.split('(')[0]), ...pieces(entry.id)],
      title: plain(both(entry.title)),
      find: wordsOf(entry.find),
      brief: plain(both(entry.text)),
      chapter: plain(chapterName.get(entry.chapter)),
      text: plain(words(entry).map(both).join('\n')),
    };
  });
  // Every word that there is, for what was typed wrong.
  const known = new Map(); // word -> how good it is to be meant
  for (const it of all) {
    for (const word of [...it.pieces, it.last]) if (word) known.set(word, 3);
    for (const word of [...wordsOf(it.title), ...it.find]) known.set(word, Math.max(known.get(word) || 0, 2));
  }

  /** What a term counts for in an entry; 0 when it isn't there. */
  const worth = (it, term) => {
    const starts = (text) => begins(text, term);
    const root = stem(term);
    if (it.name === term || it.last === term) return WORTH.name;
    if (it.name.startsWith(term) || it.last.startsWith(term)) return WORTH.nameStart + (10 * term.length) / it.name.length;
    // (The words that say it best come first: what people call it who don't know its name.)
    const at = it.find.indexOf(term);
    if (at === 0) return WORTH.best;
    if (it.pieces.includes(term)) return WORTH.piece;
    if (it.pieces.some((piece) => piece.startsWith(term))) return WORTH.piece - 8;
    if (it.title && starts(it.title)) return WORTH.title;
    if (at >= 0) return WORTH.find - Math.min(at, 5) * 2;
    if (it.find.some((word) => word.startsWith(root))) return WORTH.find - 12;
    if (starts(it.brief)) return WORTH.brief;
    if (root !== term && it.brief.includes(root)) return WORTH.brief - 4;
    if (starts(it.chapter)) return WORTH.chapter;
    if (term.length > 2 || !/^[\x20-\x7e]*$/.test(term) ? it.text.includes(root) || it.title.includes(term) || it.brief.includes(term) : starts(it.text)) return WORTH.text;
    return 0;
  };
  const search = (terms) => {
    const whole = terms.join('.');
    const small = terms.every((term) => SMALL.has(term)) ? 4 : 0;
    const found = [];
    for (const it of all) {
      let score = 0;
      let missing = false;
      for (const term of terms) {
        const one = worth(it, term);
        if (!one && !SMALL.has(term)) {
          missing = true;
          break;
        }
        score += SMALL.has(term) && terms.length > 1 ? Math.min(one, small) : one;
      }
      if (missing || !score) continue;
      if (terms.length > 1 && it.name === whole) score += 200;
      else if (terms.length > 1 && it.name.startsWith(whole)) score += 120;
      found.push({ entry: it.entry, score: score / terms.length });
    }
    return found;
  };

  return {
    /** What was asked for, the best first. fixed: the words that were taken for those that are nowhere. */
    find(query) {
      const terms = termsOf(query);
      if (!terms.length) return { found: [], terms };
      let asked = terms;
      let found = search(asked);
      if (!found.length) {
        asked = terms.map((term) => {
          if (all.some((it) => worth(it, term))) return term;
          const close = [...known].filter(([word]) => near(term, word) || (term.length > 4 && word.length > term.length && near(term, word.slice(0, term.length), 1))).sort((a, b) => b[1] - a[1] || Math.abs(a[0].length - term.length) - Math.abs(b[0].length - term.length));
          return close[0]?.[0] || term;
        });
        if (asked.join() !== terms.join()) found = search(asked);
      }
      // (Where there is enough that is about it, what only mentions it is left out.)
      if (found.filter(({ score }) => score >= 20).length > 7) found = found.filter(({ score }) => score >= 10);
      const at = new Map(all.map((it, i) => [it.entry, i]));
      return { found: found.sort((a, b) => b.score - a.score || at.get(a.entry) - at.get(b.entry)), terms: asked };
    },
  };
}

/** Hits by chapter, as they are shown: the chapter with the best one first. most: how many at all. */
export function byChapter(found, most = 60) {
  const groups = new Map();
  for (const { entry } of found.slice(0, most)) groups.set(entry.chapter, [...(groups.get(entry.chapter) || []), entry]);
  return [...groups].map(([chapter, entries]) => ({ chapter, entries }));
}

/** Where the terms stand in a text: [[from, to], …], in order and never over each other. Whole beginnings of words, so that "is" isn't marked in "this". */
export function marks(text, terms) {
  const low = String(text).toLowerCase();
  if (low.length !== text.length) return []; // (a letter that gets longer when it is small: rather none than the wrong ones)
  const all = [];
  for (const term of terms) {
    if (SMALL.has(term)) continue;
    for (const part of new Set([term, stem(term)])) {
      if (part.length < 2 && /^[a-z]$/.test(part)) continue;
      for (let at = low.indexOf(part); at >= 0; at = low.indexOf(part, at + part.length)) if (at === 0 || !/[a-z\d]/.test(low[at - 1]) || /[A-Z]/.test(text[at])) all.push([at, at + part.length]);
    }
  }
  all.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  return all.reduce((kept, one) => {
    const last = kept.at(-1);
    if (last && one[0] <= last[1]) last[1] = Math.max(last[1], one[1]);
    else kept.push([...one]);
    return kept;
  }, []);
}
