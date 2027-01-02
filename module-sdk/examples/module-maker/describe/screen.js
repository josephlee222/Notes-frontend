// A screen out of its file: its parts with what is set in them, its buttons at the top. Nothing is dropped without a word.
import { t } from '../../../kit/texts.js';
import { kindOf, propsOf } from '../model/catalogue.js';
import { nameFrom } from '../model/names.js';
import { partNamed, propNamed } from './aliases.js';
import { iconCalled, iconNote } from './icons.js';
import { valueOf } from './values.js';

const DEEP = 40; // as in model/tidy.js
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : isObject(v) ? [v] : []);
const text = (v) => (['string', 'number'].includes(typeof v) ? String(v) : '');
/** How a value is shown in a sentence. */
const shown = (v) => (typeof v === 'string' ? v : JSON.stringify(v) ?? '').slice(0, 40);
/** What a part has without being told: everything that is no words, picture or data. (Those that the answer leaves out aren't there.) */
const STARTS = ['choice', 'yesno', 'number', 'sum'];
/** The words that a part is named after when it has no name. */
const wordsOf = (raw) => [raw.label, raw.text, raw.title].find((v) => typeof v === 'string') || '';

/**
 * { title, parts, bar, … } of what the file says. Names are as they were given; names.js sees to them.
 *   icon     find(name, …words), see icons.js
 *   before   Map of name -> the part or button that the project has under it until now
 *   say      (where, text, level) for what couldn't be taken
 */
export function screenFrom(raw, { icon, before, say }) {
  // (label: what a button says that shows nothing but its icon.)
  const iconFor = (where, v, was, label) => {
    const name = text(isObject(v) ? v.name : v);
    if (was && was.name === name) return was; // (an outline of the person's own)
    const own = icon(name);
    const found = own || iconCalled(icon, label);
    if (name && !own?.isIt) say(where, iconNote(name, found), 'hint');
    return found?.icon;
  };

  function propsFrom(type, name, given, was) {
    const known = propsOf(type);
    const props = {};
    const isSet = (key) => key in props || given[key] != null;
    for (const [key, v] of Object.entries(given)) {
      if (v == null) continue;
      const prop = known.find((one) => one.key === key) || propNamed(key, known, isSet);
      if (!prop) {
        say(name, t('“{part}” has no “{name}”', { part: type, name: shown(key) }));
        continue;
      }
      // (A list of the module's own, where others write the choices themselves.)
      const from = prop.kind === 'options' && typeof v === 'string' && !/[,，、\n]/.test(v) && known.find((one) => one.kind === 'list' && one.key === 'from');
      const value = prop.kind === 'icon' ? iconFor(name, v, was?.props[prop.key], type === 'iconButton' ? given.label : '') : valueOf(v, from || prop);
      // (Empty words are as good as none, but for those that a new part has: "empty": "" of a list says that nothing is to stand there.)
      if (value === '' && (!prop.start || (was && !(prop.key in was.props)))) continue;
      if (value !== undefined) props[(from || prop).key] = value;
      else if (prop.kind !== 'icon') say(name, t('Invalid value for “{name}”: “{value}”', { name: prop.key, value: shown(v) }));
    }
    for (const { key, kind, start } of known) if (STARTS.includes(kind) && start != null && !(key in props) && !(was && !(key in was.props))) props[key] = start;
    // (What was there before and isn't known here comes from a newer maker.)
    for (const [key, v] of Object.entries(was?.props || {})) if (!known.some((one) => one.key === key)) props[key] = v;
    return props;
  }

  function partsFrom(all, deep = 0) {
    return list(all).flatMap((raw) => {
      if (!isObject(raw) || deep > DEEP) return [];
      const { type: given, name, parts, children, props, ...flat } = raw;
      const inside = partsFrom(parts ?? children, deep + 1);
      const is = partNamed(given ?? 'column');
      if (!is) {
        say(text(name), t('Unknown component “{type}”', { type: shown(given) }));
        return inside;
      }
      const kind = kindOf(is.type);
      const old = before.get(name);
      const was = old?.type === is.type ? old : null;
      const part = { type: is.type, name: text(name) || nameFrom(wordsOf(raw), is.type), props: propsFrom(is.type, text(name), { ...(is.look && { look: is.look }), ...flat, ...(isObject(props) && props) }, was) };
      if (kind.holds) return [{ ...part, parts: inside }];
      if (inside.length) say(part.name, t("“{part}” can't contain components. Moved below it.", { part: is.type }));
      return [part, ...inside];
    });
  }

  const barFrom = (raw) => {
    const given = { ...raw, ...(isObject(raw.props) && raw.props) };
    const label = text(given.label ?? given.text ?? given.title);
    const name = text(raw.name) || nameFrom(label, 'barButton');
    const was = before.get(name);
    const own = iconFor(name, given.icon ?? '', was?.type ? null : was?.icon, label);
    const opens = text(given.opens ?? given.to);
    return { ...(was && !was.type && was), name, label, icon: own, opens: opens || undefined };
  };

  const { title, parts, children, bar, search, searchHint, wide, name: _, ...others } = Array.isArray(raw) ? { parts: raw } : raw;
  for (const key of Object.keys(others)) say('', t('“{part}” has no “{name}”', { part: t('Screen'), name: shown(key) }));
  return {
    title: text(title),
    parts: partsFrom(parts ?? children),
    bar: list(bar).filter(isObject).map(barFrom).map((b) => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined))),
    ...(text(search) && { search: valueOf(text(search), { kind: 'data' }) }),
    ...(text(searchHint) && { searchHint: text(searchHint) }),
    ...(wide === true && { wide }),
  };
}
