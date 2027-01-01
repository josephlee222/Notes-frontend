// The control for one property of a part, by its kind (see the top of model/catalogue.js).
import { useRef } from 'react';
import { Box, Link } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import AlignHorizontalCenterRounded from '@mui/icons-material/AlignHorizontalCenterRounded';
import AlignHorizontalLeftRounded from '@mui/icons-material/AlignHorizontalLeftRounded';
import AlignHorizontalRightRounded from '@mui/icons-material/AlignHorizontalRightRounded';
import LinkOffRounded from '@mui/icons-material/LinkOffRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import WidthFullOutlined from '@mui/icons-material/WidthFullOutlined';
import { ask, commas, language, snack, t } from 'notes-kit/react';
import { editData } from '../data/editData.js';
import { kindOf, KINDS } from '../model/catalogue.js';
import { addScreen, fieldsOf, isLeft, keepWords, placeOfScreen, renamePick, setProps } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { useProject } from '../state/useProject.jsx';
import { fingerRoom, Labelled, PickInput, Segments, SwitchRow, useWide } from '../ui/controls.jsx';
import { screenTitle } from '../ui/ScreenPicker.jsx';
import { SumInput } from '../ui/SumInput.jsx';
import { iconName, spaced } from '../ui/icons/name.js';
import { giveList } from './actions.js';
import { IconInput, NumberInput, OptionsInput, PictureInput } from './fields.jsx';
import { iconOfData } from './icons.js';
import { namesAt } from './sums.js';

const APART = 'M4 22H2V2h2v20zM22 2h-2v20h2V2zm-8.5 5h-3v10h3V7z';
const SIDES = { start: AlignHorizontalLeftRounded, center: AlignHorizontalCenterRounded, end: AlignHorizontalRightRounded, between: APART, fill: WidthFullOutlined };
const NEW = '+ new';
const NONE = '';
const MODES = { sum: 'sum', yesSum: 'yes', list: 'list', text: 'text' };

/** Whether it is small enough to stand beside another one. */
export const isHalf = ({ kind, options, key }) => (kind === 'choice' ? key !== 'align' && !isShort(options) : kind === 'icon' || kind === 'number' || kind === 'field');
const isShort = (options) => options.length <= 4 && options.reduce((n, o) => n + [...t(o.name)].reduce((w, c) => w + (c > '\u2e80' ? 1.8 : 1), 0), 0) + options.length * 2 <= 25;

/**
 * Words that change keep their translations: const typing = useTyping(); typing.start() when a field gets the focus; change((p) => typing.keep(next, was, now)).
 * (Counted from how it was when one began to write: on the way a text may be the same as another one for a moment.)
 */
export function useTyping() {
  const began = useRef(null);
  return {
    start: () => void (began.current = null),
    keep(before, next, was, now) {
      if (!began.current || began.current.now !== was) began.current = { text: was, words: before.words };
      const { text, words } = began.current;
      began.current.now = now;
      if (!Object.values(words).some((all) => text in all)) return next;
      return keepWords({ ...next, words }, text, now, new Set(textsOf(next).map((one) => one.text)));
    },
  };
}

/** { label } for another icon, when the label there is now is only what it began with or the name of the icon before. */
export function labelWith(icon, { project, label, was, first = 'Add' }) {
  const here = language() === project.language;
  const named = (it) => (it?.name ? [spaced(it.name), ...(here ? [iconName(it.name)] : [])] : []);
  if (!icon?.name || (label && ![first, here && t(first), ...named(was)].includes(label))) return {};
  const own = named(icon).at(-1);
  return project.language === 'en' || own !== spaced(icon.name) ? { label: own } : {};
}

/** prop: as in the catalogue; part: the one it belongs to. */
export function Control({ prop, part }) {
  const open = useProject();
  const { project, change } = open;
  const typing = useTyping();
  const wide = useWide();
  const { key, kind } = prop;
  const { name } = part;
  const value = part.props[key];
  const set = (to, merge) => change((p) => setProps(p, name, { [key]: to === '' ? undefined : to }), merge ? { merge: `${merge} ${key} ${name}` } : undefined);
  const label = t(prop.name);
  const help = prop.help && t(prop.help);

  if (kind === 'text')
    return (
      <Box data-words={key === 'text' || key === 'label' ? '' : undefined}>
        <SumInput
          {...{ label, help, project, value }}
          mode="text"
          around={name}
          long={prop.long}
          untouched={!!prop.start && (value === prop.start || (language() === project.language && value === t(prop.start)))}
          onFocus={typing.start}
          onChange={(text) => change((p) => typing.keep(p, setProps(p, name, { [key]: text }), value ?? '', text), { merge: `text ${key} ${name}` })}
        />
      </Box>
    );
  const { repeats } = kindOf(part.type);
  const isList = repeats && key === 'items';
  if (MODES[kind]) return <SumInput {...{ label, help, project, value }} mode={MODES[kind]} around={name} ofNew={isList ? 'records' : 'list'} items={repeats && key === 'only' ? part.props.items || '' : undefined} onChange={(text) => (isList ? change((p) => giveList(p, name, text), { merge: `sum ${key} ${name}` }) : set(text, 'sum'))} placeholder={kind === 'list' ? t('A list') : undefined} />;
  if (kind === 'label') return <SumInput {...{ label, help, project, value }} mode="text" around={name} onChange={(text) => set(text, 'label')} placeholder={t('All notes')} />;
  if (kind === 'choice') {
    const now = value ?? prop.start;
    const sides = key === 'align';
    if (sides || isShort(prop.options))
      return (
        <Labelled label={label} help={help}>
          <Segments small={wide} label={label} value={now} onChange={(to) => set(to)} sx={{ display: 'flex', '& > *': { flex: 1, px: 0.5 } }} options={prop.options.map((o) => (sides ? { value: o.value, name: t(o.name), icon: SIDES[o.value] } : { value: o.value, label: t(o.name) }))} />
        </Labelled>
      );
    return <PickInput {...{ label, help }} value={now} onChange={(to) => set(to)} options={prop.options.map((o) => ({ value: o.value, label: t(o.name) }))} />;
  }
  if (kind === 'yesno') return <SwitchRow label={label} note={help} checked={value ?? prop.start ?? false} onChange={(to) => set(to || (prop.start ? false : undefined))} />;
  if (kind === 'number') return <NumberInput {...{ label, help, value, min: prop.min, max: prop.max, start: prop.start }} onChange={(to) => set(to, 'number')} />;
  if (kind === 'icon') {
    // (What a button with only an icon does is said by its label. As long as nobody wrote one, it goes with the icon.)
    const pick = (icon) => change((p) => setProps(p, name, { icon, ...(part.type === 'iconButton' && labelWith(icon, { project, label: part.props.label, was: value })) }));
    return <IconInput {...{ label, help, value }} needed={part.type === 'iconButton'} onChange={part.type === 'iconButton' ? pick : (to) => set(to)} />;
  }
  if (kind === 'picture') return <PictureInput {...{ label, help, value }} around={name} onChange={(to, how) => set(to, how === 'write' && 'picture')} />;
  if (kind === 'options') {
    const follow = (was, now) => {
      const { editor, undo } = open;
      const before = editor.project;
      change((p) => {
        const next = renamePick(p, name, was, now);
        return next === p ? p : keepWords(next, was, now, new Set(textsOf(next).map((one) => one.text)));
      });
      const after = editor.project;
      if (after !== before) snack(isLeft(after, was) ? t('Renamed. Check the code.') : t('Renamed everywhere'), { undo: () => editor.project === after && undo() });
    };
    return (
      <OptionsInput
        {...{ label, help, value }}
        add={prop.add && t(prop.add)}
        onFocus={typing.start}
        onWritten={follow}
        onChange={(list, { was, now }, how) => change((p) => (now != null ? typing.keep(p, setProps(p, name, { [key]: list }), was, now) : setProps(p, name, { [key]: list })), { merge: `options ${how} ${key} ${name}` })}
      />
    );
  }
  if (kind === 'screen') return <ScreenInput {...{ label, help, value }} onChange={(to, next) => change((p) => setProps(next || p, name, { [key]: to || undefined }))} />;
  if (kind === 'field') {
    const all = Object.entries(fieldsOf(project, part.props[prop.in]) || {});
    if (!all.length) return null;
    const fields = all.filter(([field, { kind: k }]) => !prop.of || prop.of.includes(k) || field === value);
    return <PickInput {...{ label, help }} value={value ?? NONE} onChange={(to) => set(to)} options={withGone([{ value: NONE, label: t('None'), icon: RemoveRounded, note: fields.length ? undefined : t('It has no fields that fit') }, ...fields.map(([field, { kind: k }]) => ({ value: field, label: field, icon: iconOfData(k) }))], value)} />;
  }
  if (kind === 'data') return <DataInput {...{ label, help, value, of: prop.of }} around={name} onChange={(to) => set(to)} />;
  return null;
}

/** What is chosen, but isn't there any more, is shown with its name and that. */
const withGone = (options, value) => (!value || options.some((o) => o.value === value) ? options : [...options, { value, label: value, icon: LinkOffRounded, note: t("Isn't there any more") }]);

/** A name of data of these kinds: it is shown in the part and changed there. */
function DataInput({ label, help, value, of, around, onChange }) {
  const open = useProject();
  const { project } = open;
  const fits = namesAt(project, { around }).filter((n) => of.includes(n.kind) && n.from !== 'item');
  const options = [
    { value: NONE, label: t('Nowhere'), icon: RemoveRounded, note: fits.length ? undefined : t('There is no data for this yet') },
    ...fits.map((n) => ({ value: n.name, label: n.name, icon: iconOfData(n.kind), note: n.from === 'path' ? t('of the thing in the list') : n.from === 'given' ? t('of the thing that was opened') : undefined })),
  ];
  const pick = async (to) => {
    if (to !== NEW) return onChange(to);
    const name = await editData(open, { of });
    if (name) onChange(name);
    return undefined;
  };
  return <PickInput {...{ label, help }} value={value ?? NONE} onChange={pick} options={[...withGone(options, value), { value: NEW, label: t('New data…'), icon: AddRounded, note: commas(of.map((kind) => t(KINDS.find((k) => k.kind === kind)?.name))) }]} />;
}

/** One of the screens in the same place. onChange(name, project): project is another one when the screen is new. */
export function ScreenInput({ label, help, value, onChange }) {
  const { project, view, setView } = useProject();
  const place = placeOfScreen(project, view.screen);
  const pick = async (to) => {
    if (to !== NEW) return onChange(to);
    const title = await ask({ title: t('New screen'), ok: t('Create'), label: t('Title') });
    if (!title) return undefined;
    const made = addScreen(project, place, title);
    return onChange(made.name, made.project);
  };
  const others = project.places[place].screens.filter((name) => name !== view.screen || name === value);
  return (
    <PickInput
      {...{ label, help }}
      end={project.screens[value] && <Link component="button" type="button" variant="caption" underline="hover" onClick={() => setView({ screen: value, part: null })} sx={{ fontWeight: 600, py: 0.5, ...fingerRoom }}>{t('Go there')}</Link>}
      value={value ?? NONE}
      onChange={pick}
      options={withGone([{ value: NONE, label: t('None'), icon: RemoveRounded }, ...others.map((name) => ({ value: name, label: screenTitle(project, name) }))], value).concat({ value: NEW, label: t('New screen…'), icon: AddRounded })}
    />
  );
}
