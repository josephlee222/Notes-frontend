// What to look at in the parts of a screen: fields without data, sums that can't be read, buttons that do nothing, pictures that aren't there.
import { t } from 'notes-kit';
import { renameIn, renameInText } from '../made/expr.js';
import { nearest } from '../code/names.js';
import { nameOf } from '../data/saveData.js';
import { kindNamed } from '../data/values.js';
import { columnField, giveColumns } from '../layout/actions.js';
import { namesAt, NO_DATA, wrongIn } from '../layout/sums.js';
import { kindOf, propsOf, tileOf } from '../model/catalogue.js';
import { addData, fieldsOf, freeName, placeOfScreen, setBar, setFields, setProps, setScreen } from '../model/project.js';
import { atPart, partTitle, screenName } from './titles.js';

const MODES = { text: 'text', options: 'text', label: 'text', picture: 'text', sum: 'sum', yesSum: 'yes', list: 'list' };
/** The path of the data of a field: what it leads to is { kind } when that is known, null when it isn't there, undefined when nobody can tell. */
function dataAt(project, path, fields, inList) {
  const [first, second, ...more] = String(path).split('.').map((p) => p.trim());
  if (more.length || first === 'given' || first === 'note') return undefined;
  const of = (all, name) => (all && Object.hasOwn(all, name) ? all[name] : null); // ("constructor" is a word, too)
  if (first === 'item' && inList) return !second || !fields ? undefined : of(fields, second);
  const own = of(fields, first) || of(project.data, first);
  return second ? (own ? undefined : null) : own || null;
}

/** New data of this kind for a field, called as its label says. */
function makeData(part, prop) {
  const words = part.props.label || part.props.text || (kindOf(part.type).repeats ? 'things' : part.name);
  const kind = prop.of?.[0] || (kindOf(part.type).repeats ? 'records' : 'list');
  return (project) => {
    const { name } = nameOf(words.replace(/\{[^}]*\}/g, ' '));
    const more = kind === 'records' ? { fields: { title: { kind: 'text' } } } : {};
    const made = addData(project, freeName(name || kind, Object.keys(project.data)), { kind, ...more });
    return setProps(made.project, part.name, { [prop.key]: made.name });
  };
}

/** All of one screen. facts: factsOf(project). */
export function partProblems(project, screen, facts) {
  const found = [];
  const { parts, bar = [], title, search } = project.screens[screen];
  const names = new Map(); // of a list -> the names that its things can use
  const namesFor = (items) => {
    const key = items ?? null;
    if (!names.has(key)) names.set(key, namesAt(project, { items, screen }));
    return names.get(key);
  };
  const say = (part, id, level, text, fix) => found.push({ id: `${id} ${part.name}`, level, text, where: `${partTitle(part)} · ${screenName(project, screen)}`, icon: part.type ? tileOf(part).icon : 'bar', at: atPart(screen, part.name), ...(fix && { fix }) });
  /** A sum or the words of a property; put(value) gives the project with another one. */
  const sum = (part, key, name, value, mode, known, put) => {
    const wrong = wrongIn(value, { mode, names: known });
    if (!wrong) return;
    const [text, values] = wrong;
    const strange = text === NO_DATA ? values.a.slice(1, -1) : null;
    const near = strange && nearest(strange, new Set(known.map((n) => n.name)));
    say(part, `sum ${key}`, 'warning', t('{name}: {text}', { name, text: t(text, values) }), near && { label: t('Use {name}', { name: near }), run: put(mode === 'text' ? renameInText(value, strange, near) : renameIn(value, strange, near)) });
  };

  (function look(list, items, fields, inList, inTab) {
    for (const part of list) {
      const kind = kindOf(part.type);
      const { props } = part;
      for (const prop of propsOf(part.type)) {
        const value = props[prop.key];
        if (prop.when && !prop.when(props)) continue;
        const name = t(prop.name);
        const mode = MODES[prop.kind];
        const isOnly = kind.repeats && prop.key === 'only';
        const mayBeEmpty = typeof prop.optional === 'function' ? prop.optional(props) : prop.optional;
        const known = () => (isOnly ? namesFor(props.items ?? '') : inList ? namesFor(items ?? '') : namesFor(undefined));
        if (mode && Array.isArray(value)) value.forEach((one, i) => sum(part, `${prop.key} ${i}`, name, String(one ?? ''), mode, known(), (now) => (p) => setProps(p, part.name, { [prop.key]: value.toSpliced(i, 1, now) })));
        else if (mode && typeof value === 'string' && value) sum(part, prop.key, name, value, mode, known(), (now) => (p) => setProps(p, part.name, { [prop.key]: now }));

        if (prop.kind === 'data') {
          if (!value) {
            // (The code may take what is in it: part('name').value)
            if (!mayBeEmpty && !facts.said(part.name)) say(part, 'keeps', 'warning', t('Input not stored'), { label: t('Create variable'), run: makeData(part, prop) });
            // (Only the open tab is there. A list needs a field of its things instead.)
            if (part.type === 'timer' && inTab) say(part, 'tab', 'warning', t('Stops on tab change without a variable'), !inList && { label: t('Create variable'), run: makeData(part, prop) });
          } else {
            const to = dataAt(project, value, fields, inList);
            if (to === null) {
              const near = nearest(value, [...(prop.of ? Object.keys(project.data).filter((n) => prop.of.includes(project.data[n].kind)) : []), ...Object.keys(fields || {})]);
              say(part, 'data', 'warning', t('Variable {a} not found', { a: t('“{words}”', { words: value }) }), near ? { label: t('Use {name}', { name: near }), run: (p) => setProps(p, part.name, { [prop.key]: near }) } : { label: t('Create variable'), run: remake(part, prop, value) });
            } else if (to && prop.of && !prop.of.includes(to.kind)) {
              wrongKind(part, prop, value, to);
            }
          }
        }
        if (prop.kind === 'list' && !value && !prop.more && !mayBeEmpty) say(part, 'list', 'warning', kind.repeats ? t('No list selected') : t('No numbers selected'), { label: t('Create list'), run: makeData(part, prop) });
        else if (prop.kind === 'list' && prop.of && Object.hasOwn(project.data, String(value ?? '').trim()) && !prop.of.includes(project.data[value.trim()].kind)) wrongKind(part, prop, value.trim(), project.data[value.trim()]);
        if (prop.kind === 'field') {
          const own = fieldsOf(project, props[prop.in]);
          if (value && own && !own[value]) {
            const near = nearest(value, Object.keys(own));
            say(part, `field ${prop.key}`, 'warning', t('{name}: {text}', { name, text: t('Field “{name}” not found', { name: value }) }), near && { label: t('Use {name}', { name: near }), run: (p) => setProps(p, part.name, { [prop.key]: near }) });
          } else if (!value && own && part.type === 'board') {
            const there = columnField(own);
            say(part, 'column', 'warning', t('“{name}” not set', { name }), { label: there ? t('Use {name}', { name: there }) : t('Add field'), run: (p) => giveColumns(p, part.name) });
          } else if (!value && own && !prop.more && !mayBeEmpty) {
            const fitting = Object.keys(own).filter((n) => !prop.of || prop.of.includes(own[n].kind));
            say(part, `field ${prop.key}`, 'warning', t('“{name}” not set', { name }), fitting.length && { label: t('Use {name}', { name: fitting[0] }), run: (p) => setProps(p, part.name, { [prop.key]: fitting[0] }) });
          }
        }
        if (prop.kind === 'screen' && value) opens(part, value, (p) => setProps(p, part.name, { [prop.key]: undefined }));
        if (prop.kind === 'picture' && value) picture(part, value);
      }
      if (part.type === 'progress' && !props.value && !facts.said(part.name)) say(part, 'value', 'warning', t('Value not set'));
      if (part.type === 'picture' && !props.from && !facts.said(part.name)) say(part, 'from', 'warning', t('No image selected'));
      if (part.type === 'picture' && props.from && !props.words) say(part, 'words', 'hint', t('Add alt text'));
      if (part.type === 'board') board(part);
      if (part.type === 'area' && !facts.said(part.name)) say(part, 'area', 'hint', t('No drawing code'));
      if (part.type === 'button' && !props.text && !props.icon) say(part, 'text', 'warning', t('Add text or icon'));
      if (part.type === 'tab' && !props.text && !props.icon) say(part, 'text', 'warning', t('Add text or icon'));
      if (part.type === 'iconButton' && !props.icon) say(part, 'text', 'warning', t('Add icon'));
      if (part.type === 'iconButton' && !props.label) say(part, 'label', 'warning', t('Add label'));
      if (['button', 'iconButton'].includes(part.type)) presses(part, props.opens);
      if (part.parts) {
        if (kind.repeats) look(part.parts, props.items, fieldsOf(project, props.items), true, inTab);
        else look(part.parts, items, fields, inList, inTab || part.type === 'tab');
      }
    }
  })(parts, undefined, null, false);

  for (const button of bar) {
    if (!button.icon) say(button, 'text', 'warning', t('Add icon'));
    if (!button.label) say(button, 'label', 'warning', t('Add label'));
    else sum(button, 'label', t('Label'), button.label, 'text', namesFor(undefined), (now) => (p) => setBar(p, screen, p.screens[screen].bar.map((b) => (b.name === button.name ? { ...b, label: now } : b))));
    presses(button, button.opens);
    if (button.opens) opens(button, button.opens, (p) => setBar(p, screen, p.screens[screen].bar.map((b) => (b.name === button.name ? { ...b, opens: undefined } : b))));
  }

  const whole = { name: screen, type: 'screen' };
  const sayScreen = (id, level, text, fix) => found.push({ id: `${id} ${screen}`, level, text, where: screenName(project, screen), icon: whole.type, at: atPart(screen, null), ...(fix && { fix }) });
  if (title) {
    const wrong = wrongIn(title, { mode: 'text', names: namesFor(undefined) });
    if (wrong) sayScreen('title', 'warning', t('{name}: {text}', { name: t('Title'), text: t(...wrong) }));
  }
  if (search) {
    const field = project.data[search];
    const without = { label: t('Remove search'), run: (p) => setScreen(p, screen, { search: undefined }) };
    if (!field) sayScreen('search', 'warning', t('Search variable “{name}” not found', { name: search }), without);
    else if (field.kind !== 'text') sayScreen('search', 'warning', t('Search variable “{name}” is not text', { name: search }), without);
  }
  return found;

  function presses(part, to) {
    if (!to && !facts.pressed(part.name)) say(part, 'nothing', 'warning', t('No action set'));
  }
  function opens(part, to, without) {
    const fix = { label: t('Remove'), run: without };
    if (!project.screens[to]) say(part, 'opens', 'warning', t('Screen “{name}” not found', { name: to }), fix);
    else if (placeOfScreen(project, to) !== placeOfScreen(project, screen)) say(part, 'opens', 'warning', t('Screen “{name}” is in another placement', { name: screenName(project, to) }), fix);
  }
  function wrongKind(part, prop, name, to) {
    say(part, 'kind', 'warning', t('“{name}” is “{kind}”, expected “{wanted}”', { name, kind: t(kindNamed(to.kind).name), wanted: prop.of.map((k) => t(kindNamed(k).name)).join(' / ') }));
  }
  function board(part) {
    const { columns = [], from } = part.props;
    const twice = !from && columns.find((one, i) => columns.indexOf(one) !== i);
    if (twice) say(part, 'columns', 'warning', t('Duplicate column “{name}”', { name: twice }));
  }
  function picture(part, from) {
    if (from.startsWith('pictures/')) {
      if (!from.includes('{') && !project.pictures[from.slice(9)]) say(part, 'picture', 'warning', t('Image {name} not found', { name: from.slice(9) }));
      return;
    }
    const [, origin] = /^(https:\/\/[^/{}?#]+)/i.exec(from) || [];
    if (origin) {
      const site = origin.toLowerCase();
      if (!project.network.includes(site)) say(part, 'site', 'warning', t('Website {site} not allowed', { site: site.slice(8) }), project.network.length < 10 && { label: t('Allow'), run: (p) => setFields(p, { network: [...new Set([...p.network, site])] }) });
    } else if (/^http:/i.test(from)) say(part, 'site', 'warning', t('URL must start with https://'));
    else if (!from.includes('{') && !/^(?:data|blob):/.test(from)) say(part, 'picture', 'warning', t('Invalid image URL'));
  }
}

/** The data that is gone, once more under its old name where that can be. */
const remake = (part, prop, path) => (project) => {
  const { name } = nameOf(path.split('.').at(-1));
  const made = addData(project, name || prop.of?.[0] || 'data', { kind: prop.of?.[0] || 'text' });
  return setProps(made.project, part.name, { [prop.key]: made.name });
};

