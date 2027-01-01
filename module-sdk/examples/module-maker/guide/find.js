// The search of the guide: by name and by plain words, a slip of the pen allowed. No React, and no words of its own, so that it can be tried without a page.
//
//   const index = makeIndex(entries, { chapters, words, translate, spoken });
//   index.find('save') -> [{ entry, score, loose }], the best first
//   marks('Saves a value', 'save') -> [[0, 4]]: what to mark in a text
//
// Japanese and Chinese have nothing between words, so a question comes as one long term (ボタンを押したとき). It is looked for as it is, and in its words: cut() takes it
// apart by its letters and, where these don't tell, with what the browser knows. What says nothing in such a language, and what people call things who don't know how the
// guide says it, is in find-<language>.js.

const plain = (text) => String(text || '').normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'");
/** camelCase and dots apart: 'notes.updateMany' -> ['notes', 'update', 'many']. */
const pieces = (name) => name.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).map(plain).filter(Boolean);
const wordsOf = (text) => plain(text).split(/[^\p{L}\p{N}_']+/u).filter(Boolean);
/** Links and backticks say nothing about what is written. */
const bare = (text) => String(text || '').replace(/\]\([^)\s]+\)/g, '').replace(/[`[\]]/g, '');
/** The words that were asked for: 'notes.create(' asks for both. */
export const termsOf = (query) => [...new Set(plain(query).split(/[\s.,(){}'"`?!、。「」『』・]+/u).filter(Boolean))];

const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HAN = /\p{Script=Han}/u;
const KANA = /\p{Script=Hiragana}/u;
// Katakana; kanji with what hangs on them, also in the middle of a word (繰り返し, but not 元に戻す); kana; anything else.
const RUNS = /[\p{Script=Katakana}ー]+|\p{Script=Han}+(?:[きしちりみびぎえけせてねめれげべ]\p{Script=Han}+)*\p{Script=Hiragana}*|\p{Script=Hiragana}+|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu;
/** 画像追加 -> 画像, 追加, as far as the browser can tell. */
const byDictionary = (text) => (globalThis.Intl?.Segmenter ? [...new Intl.Segmenter(['ja', 'zh'], { granularity: 'word' }).segment(text)].filter((part) => part.isWordLike).map((part) => part.segment) : [text]);
/** A term in such a language in its words. small: a pattern for what says nothing; alone: what says nothing when it is a word of its own. known(word): whether a long one is a word as it is. */
function cut(term, small, known, alone) {
  const words = (text) =>
    (text.match(RUNS) || []).flatMap((run, i) => {
      if (/^\p{Script=Hiragana}/u.test(run)) return i ? run.replace(/^[をにがはのでとへも]/u, '') : run;
      const word = run.replace(/(\p{Script=Han})(?:[をにがはのでとへもや]|から|まで|より)$/u, '$1'); // (色を変える: 色 is the word)
      const root = stem(word);
      return (/^\p{Script=Han}{3,}$/u.test(root) || /^[\p{Script=Katakana}ー]{6,}$/u.test(root)) && !known(root) ? byDictionary(root) : word;
    });
  const all = (small ? term.replace(small, ' ') : term).split(' ').flatMap(words);
  // (One or two kana alone are what holds the words together. So is a letter.)
  const telling = all.filter((word) => !alone.has(word) && !/^(?:\p{Script=Hiragana}{0,2}|[\x20-\x7e])$/u.test(word));
  return [...new Set(telling.length ? telling : [term])];
}
/**
 * The same for Chinese, which has no kana to tell where a word ends: 怎麼上傳圖片 is 怎麼, 上傳, 圖片. own: a word of find-<language>.js -> whether it says something. As few
 * words as can be, and as few letters that are in none; these go together, for the browser when there are many, and one alone says nothing.
 */
function cutChinese(term, own, longest) {
  const words = (run) => {
    const ways = [{ cost: 0, words: [] }]; // the best way to get to each place
    for (let to = 1; to <= run.length; to++) {
      const before = ways[to - 1];
      ways[to] = { cost: before.cost + 3, words: before.loose ? [...before.words.slice(0, -1), before.words.at(-1) + run[to - 1]] : [...before.words, run[to - 1]], loose: true };
      for (let from = Math.max(0, to - longest); from < to; from++) if (own.has(run.slice(from, to)) && ways[from].cost + 1 < ways[to].cost) ways[to] = { cost: ways[from].cost + 1, words: [...ways[from].words, run.slice(from, to)] };
    }
    return ways[run.length].words.flatMap((word) => (own.has(word) || word.length < 3 ? word : byDictionary(word)));
  };
  const all = (term.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) || []).flatMap((run) => (HAN.test(run) ? words(run) : run));
  return [...new Set(all.filter((word) => own.get(word) ?? word.length > 1))];
}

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

/** Where a term stands in a text: [from, to], …. A word of a language with spaces has to begin there; in the others any place will do. */
function* spots(text, term) {
  const wide = WIDE.test(term);
  const part = wide ? stem(term) : term;
  // (What stays of 作る is 作. That is in 動作, too, so it only counts where it is a word that changes its end.)
  const turns = part !== term && part.length === 1;
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + part.length)) {
    if (turns ? KANA.test(text[at + 1] || '') && !HAN.test(text[at - 1] || '') : wide || at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) yield [at, at + (text.startsWith(term, at) ? term : part).length];
  }
}
const begins = (text, term) => !spots(text, term).next().done;

// What a word counts for by where it stands.
const WORTH = { name: 100, best: 82, nameStart: 70, piece: 60, title: 55, find: 45, brief: 16, chapter: 10, text: 6 };
// (Words that are everywhere say little: when nothing but them is left the others still count.)
const SMALL = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'is', 'it', 'and', 'or', 'for', 'with', 'how', 'do', 'does', 'i', 'my', 'can', 'what', 'when', 'from', 'at', 'by', 'me', 'you', 'your', 'we', 'are', 'be', 'this', 'that', 'there', 'into', 'make', 'something', 'want', 'need', 'should']);
/** The same word with another end: 'saves', 'saved' and 'saving' are 'save', and 作る and 作った are 作. Only for what is asked for and is a word of English or of Japanese. */
function stem(word) {
  if (!WIDE.test(word)) return word.length > 4 && /^[a-z]+$/.test(word) ? word.replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|ed|es|s|e)$/, '') : word;
  return /^\p{Script=Hiragana}{4,}$/u.test(word) ? word.slice(0, -1) : word.replace(/(\p{Script=Han})\p{Script=Hiragana}+$/u, '$1');
}

/**
 * entries: those of data/index.js. words(entry): all that can be read in it, in English. translate(text): the same in the language now.
 * spoken: what find-<language>.js has: FIND, what the words in `find` are in it; SMALL, what says nothing; and ALONE, what says nothing unless it is a piece of a word (在, but not in 现在).
 */
export function makeIndex(entries, { chapters = [], words = (entry) => [entry.text], translate = (text) => text, spoken: { FIND = {}, SMALL: says = [], ALONE = [] } = {} } = {}) {
  const small = says.length ? new RegExp([...says].sort((a, b) => b.length - a.length).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu') : null;
  const alone = new Set(ALONE);
  /** A word of `find` with what it is called in the language now: all that is the same as it. */
  const called = (word) => {
    const own = Object.hasOwn(FIND, word) ? plain(FIND[word]).split(/\s+/) : [];
    return [...new Set([word, ...own, ...own.map(stem)])];
  };
  // (A language with words of its own and no kana in them is Chinese.)
  const listed = Object.values(FIND).flatMap((text) => plain(text).split(/\s+/));
  const chinese = listed.length > 0 && !KANA.test([...listed, ...says].join(''));
  const own = new Map([...says, ...ALONE].map((word) => [word, false]).concat(listed.map((word) => [word, true])));
  const longest = Math.max(0, ...[...own.keys()].map((word) => word.length));
  const inWords = (term) => (chinese ? cutChinese(term, own, longest) : cut(term, small, (word) => most(word) >= WORTH.brief, alone));
  const chapterName = new Map(chapters.map(({ id, title }) => [id, `${title} ${translate(title)}`]));
  const both = (text) => [text, translate(text)].filter((one, i, all) => one && all.indexOf(one) === i).map(bare).join(' ');
  const all = entries.map((entry) => {
    const id = entry.kind === 'topic' || entry.auto ? '' : /^(?:permission|error|field|places):/.exec(entry.id) ? entry.code : entry.id;
    const name = plain(id);
    return {
      entry,
      name,
      last: name.split('.').at(-1),
      pieces: [...pieces(entry.kind === 'topic' ? '' : entry.code.split('(')[0]), ...pieces(entry.id)],
      title: plain(both(entry.title)),
      titles: [entry.title, translate(entry.title)].map(plain),
      find: wordsOf(entry.find).map(called),
      named: pieces(id).map(called),
      brief: plain(both(entry.text)),
      chapter: plain(chapterName.get(entry.chapter)),
      text: plain(words(entry).map(both).join('\n')),
    };
  });
  // Every word that there is, for what was typed wrong.
  const known = new Map(); // word -> how good it is to be meant
  for (const it of all) {
    for (const word of [...it.pieces, it.last]) if (word) known.set(word, 3);
    for (const word of [...wordsOf(it.title), ...it.find.flat()]) known.set(word, Math.max(known.get(word) || 0, 2));
  }

  /** What a term counts for in an entry; 0 when it isn't there. */
  const worth = (it, term) => {
    const starts = (text) => begins(text, term);
    const root = stem(term);
    if (it.name === term || it.last === term) return WORTH.name;
    if (it.name.startsWith(term) || it.last.startsWith(term)) return WORTH.nameStart + (10 * term.length) / it.name.length;
    // (The words that say it best come first: what people call it who don't know its name.)
    const at = it.find.findIndex((same) => same.includes(term) || (root !== term && WIDE.test(term) && same.includes(root)));
    if (at === 0 || (WIDE.test(term) && it.titles.includes(term))) return WORTH.best;
    // (Its name in the language now: what the last part of it says is what it does.)
    const of = WIDE.test(term) ? it.named.findLastIndex((same) => same.includes(term) || same.includes(root)) : -1;
    if (of >= 0) return it.named.length === 1 ? WORTH.best : of === it.named.length - 1 ? WORTH.nameStart : WORTH.title;
    if (it.pieces.includes(term)) return WORTH.piece;
    if (it.pieces.some((piece) => piece.startsWith(term))) return WORTH.piece - 8;
    if (it.title && starts(it.title)) return WORTH.title;
    if (at >= 0) return WORTH.find - Math.min(at, 5) * 2;
    if (it.find.some((same) => same.some((word) => word.startsWith(root)))) return WORTH.find - 12;
    if (starts(it.brief)) return WORTH.brief;
    if (WIDE.test(term)) return starts(it.chapter) ? WORTH.chapter : starts(it.text) ? WORTH.text : 0;
    if (root !== term && it.brief.includes(root)) return WORTH.brief - 4;
    if (starts(it.chapter)) return WORTH.chapter;
    if (term.length > 2 ? it.text.includes(root) || it.title.includes(term) || it.brief.includes(term) : starts(it.text)) return WORTH.text;
    return 0;
  };
  const most = (term) => all.reduce((best, it) => Math.max(best, worth(it, term)), 0);
  /** What a term without spaces counts for: as it is, or else all of its words together. some: half of them will do. */
  const worthCut = (it, term, pieces, some) => {
    const whole = worth(it, term);
    const each = pieces.map((piece) => worth(it, piece));
    const there = each.filter(Boolean).length;
    const together = there === each.length || (some && there * 2 >= each.length) ? each.reduce((sum, one) => sum + one, 0) / each.length : 0;
    return whole ? Math.max(whole, together) + (pieces.length > 1 ? 10 : 0) : together;
  };
  const search = (terms, pieces = new Map(), some = false) => {
    const whole = terms.join('.');
    const small = terms.every((term) => SMALL.has(term)) ? 4 : 0;
    const found = [];
    for (const it of all) {
      let score = 0;
      let missing = false;
      for (const term of terms) {
        const one = pieces.has(term) ? worthCut(it, term, pieces.get(term), some) : worth(it, term);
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
      const said = termsOf(query);
      const cuts = new Map(said.filter((term) => WIDE.test(term)).map((term) => [term, inWords(term)]));
      const telling = said.filter((term) => cuts.get(term)?.length !== 0);
      const terms = telling.length ? telling : said;
      if (!terms.length) return { found: [], terms };
      let asked = terms;
      // (Words that are nowhere are left out, as long as there is another one.)
      const pieces = new Map(terms.filter((term) => WIDE.test(term)).map((term) => [term, cuts.get(term).length ? cuts.get(term) : [term]]).map(([term, own]) => [term, own.some(most) ? own.filter(most) : own]));
      let found = search(asked, pieces);
      // (A question has words that stand nowhere near the answer: then half of them will do.)
      if (pieces.size && !found.some(({ score }) => score >= 20)) found = search(asked, pieces, true);
      if (found.length) asked = [...new Set(terms.flatMap((term) => [term, ...(pieces.get(term) || [])]))];
      else {
        const meant = (term) => {
          if (most(term)) return term;
          const close = [...known].filter(([word]) => near(term, word) || (term.length > 4 && word.length > term.length && near(term, word.slice(0, term.length), 1))).sort((a, b) => b[1] - a[1] || Math.abs(a[0].length - term.length) - Math.abs(b[0].length - term.length));
          return close[0]?.[0] || term;
        };
        asked = terms.flatMap((term) => pieces.get(term) || [term]).map(meant);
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
    if (WIDE.test(term)) {
      all.push(...spots(low, term));
      continue;
    }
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
