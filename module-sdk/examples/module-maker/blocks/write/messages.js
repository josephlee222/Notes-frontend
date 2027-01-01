// What the blocks of "Messages" become. These translate what they are given by themselves, so their words stand in the code as they are.
import { t } from '../../../../kit/texts.js';
import { listOf, TEXT, YESNO } from '../types.js';
import { around, object } from './tools.js';

const call = (w, name, text, pairs) => `${w.kit(name)}(${text}${pairs.length ? `, ${object(pairs)}` : ''})`;
/** For what takes no values with its words: those that need some come through t(). */
const saidAlone = (w, v) => (v.words && v.words.given.length ? v.code : w.said(v).text);
/** const answer = await …; if (answer) … : what is inside runs when there is an answer. */
function answered(w, block, code, type) {
  const name = String(w.field(block, 'VAR') || 'answer');
  const is = w.fresh(name);
  const lines = w.withNames([[name, is, type]], () => w.body(block, 'DO'));
  if (!lines.length) w.problem(block, t('Nothing happens with the answer yet. Put blocks inside.'), 'hint');
  return lines.length ? [`const ${is} = ${code};`, ...around(`if (${is})`, lines, true)] : `${code};`;
}

export const MESSAGES = {
  say(w, block) {
    const { text, given } = w.said(w.value(block, 'TEXT'));
    return `${call(w, 'toast', text, given)};`;
  },
  say_undo(w, block) {
    const { text, given } = w.said(w.value(block, 'TEXT'));
    const inner = w.inner(block, 'DO');
    if (!inner) w.problem(block, t('Undo does nothing yet. Put blocks inside.'), 'hint');
    return `${call(w, 'toast', text, [...given, ...(inner ? [['undo', w.arrow(inner)]] : [])])};`;
  },
  ask_yes(w, block) {
    const { text, given } = w.said(w.value(block, 'TITLE'));
    const ok = w.value(block, 'OK');
    const more = [...(ok.literal === '' || ok.words?.text === 'OK' ? [] : [['ok', saidAlone(w, ok)]]), ...(w.choice(block, 'LOOK') ? [['danger', 'true']] : []), ...given];
    return w.wait(block, call(w, 'confirm', text, more), YESNO, 'yesno');
  },
  ask_text(w, block) {
    const { text, given } = w.said(w.value(block, 'TITLE'));
    const start = w.value(block, 'START');
    return answered(w, block, w.wait(block, call(w, 'ask', text, [...(start.literal === '' ? [] : [['value', start.code]]), ...given])).code, TEXT);
  },
  choose(w, block) {
    const title = saidAlone(w, w.value(block, 'TITLE'));
    const list = w.value(block, 'LIST', 'list');
    const from = list.items ? `[${list.items.map((v) => saidAlone(w, v)).join(', ')}]` : list.code;
    return answered(w, block, w.wait(block, `${w.kit('choose')}(${title}, ${from})`).code, (list.type || listOf()).of);
  },
  tell(w, block) {
    const [title, text] = [w.value(block, 'TITLE'), w.value(block, 'TEXT')];
    // (Words are found for the translations as the first two that stand there, or in t().)
    const more = text.literal === '' ? [] : [title.words && !title.words.given.length ? saidAlone(w, text) : text.code];
    return `${w.wait(block, `${w.kit('tell')}(${[saidAlone(w, title), ...more].join(', ')})`).code};`;
  },
  copy(w, block) {
    const v = w.value(block, 'TEXT');
    return `${w.kit('copyText')}(${v.type?.kind === 'text' || v.type?.kind === 'day' ? v.code : w.kit('textOf') + `(${v.code})`});`;
  },
  log: (w, block) => `console.log(${w.value(block, 'VALUE').code});`,
};
