// What can be set about the part that is selected: made from what the catalogue says about its kind.
import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Collapse, Typography } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { ask, Icon, reduced, t } from 'notes-kit/react';
import { COMMON, kindOf } from '../model/catalogue.js';
import { fieldsOf, findPart, isName, nameFrom, partNames, renamePart, setProps } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { SwitchRow, Tag } from '../ui/controls.jsx';
import { SumInput } from '../ui/SumInput.jsx';
import { Control, isHalf } from './Control.jsx';
import { iconOfPart } from './icons.js';
import { PanesInput } from './PanesInput.jsx';
import { kindName, usePlanner } from './Planner.jsx';
import { BarButtonFields, ScreenFields } from './ScreenFields.jsx';
import { inWords } from './sums.js';
import { WhenPressed } from './WhenPressed.jsx';

const isSet = (part, { key, start }) => part.props[key] !== undefined && part.props[key] !== start && part.props[key] !== '';

/** end: buttons beside the name of the part (on a phone); foot: what stands under all that can be set about a part. */
export function Properties({ end, foot, sx }) {
  const { project, screen, selected, bar } = usePlanner();
  const button = bar.find((b) => b.name === selected);
  const at = selected && !button ? findPart(project, selected) : null;
  return (
    <Box data-properties role="region" aria-label={t('What can be set')} sx={[{ display: 'flex', flexDirection: 'column', gap: 2, px: 2.5, pt: 1, pb: 4 }, sx].flat()}>
      {at ? <PartFields key={selected} at={at} end={end} /> : button ? <BarButtonFields key={selected} button={button} end={end} /> : <ScreenFields key={screen} end={end} />}
      {at && foot}
    </Box>
  );
}

/** The heading: what it is, and its name. */
export function Head({ icon, title, name, end }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 48 }}>
      <Icon of={icon} sx={{ fontSize: 22, color: 'text.secondary', flex: 'none' }} />
      {/* (On a phone the buttons are beside them: the name goes under the title where both don't fit.) */}
      <Box sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5 }}>
        <Typography component="h2" sx={{ flex: '1 1 auto', maxWidth: '100%', fontSize: '1.0625rem', fontWeight: 600, overflowWrap: 'break-word', lineHeight: 1.25 }}>{title}</Typography>
        {name && <NameTag name={name} />}
      </Box>
      {end}
    </Box>
  );
}
/** Asks for another name of a part. Gives the one it has then. */
export async function askName({ project, change, setView }, name) {
  const next = await ask({
    title: t('Name of this part'),
    ok: t('Save'),
    label: t('Name'),
    value: name,
    taken: partNames(project),
    clean: (text) => (isName(text.trim()) ? text.trim() : text.trim() ? nameFrom(text, '') : ''),
    check: (text) => (isName(text) ? '' : t("This can't be a name. Take letters and numbers.")),
    helperText: t('What it is called in blocks and in code. It changes everywhere.'),
  });
  if (!next || next === name) return name;
  change((p) => renamePart(p, name, next));
  setView({ part: next });
  return next;
}
function NameTag({ name }) {
  const open = useProject();
  const rename = async () => {
    await askName(open, name);
    setTimeout(() => document.activeElement === document.body && document.querySelector('[data-name-tag]')?.focus(), 80); // (the properties are new ones now)
  };
  return (
    <ButtonBase data-name-tag title={t('Name in blocks and code')} aria-label={t('Name in blocks and code: {name}', { name })} onClick={rename} sx={{ borderRadius: '8px', minWidth: 0, maxWidth: '100%', flex: '0 1 auto', '&:hover > *': { bgcolor: 'action.selected', color: 'text.primary' }, '@media (pointer: coarse)': { minHeight: 40, my: -1 } }}>
      <Tag mono sx={{ overflow: 'hidden', textOverflow: 'ellipsis', transition: 'background-color 150ms' }}>{name}</Tag>
    </ButtonBase>
  );
}

/** Small ones in pairs beside each other, the others over all of the width. (A field of a list is only asked for when its things have any.) */
function rows(props, part, project) {
  const shown = props.filter((p) => (!p.when || p.when(part.props)) && (p.kind !== 'field' || Object.keys(fieldsOf(project, part.props[p.in]) || {}).length));
  const out = [];
  for (const prop of shown) {
    const last = out.at(-1);
    if (isHalf(prop) && last?.length === 1 && isHalf(last[0])) last.push(prop);
    else out.push([prop]);
  }
  return out;
}
function Fields({ props, part }) {
  const { project } = usePlanner();
  return rows(props, part, project).map((row) => (
    <Box key={row[0].key} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: row.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)' }}>
      {row.map((prop) => <Control key={prop.key} prop={prop} part={part} />)}
    </Box>
  ));
}

function PartFields({ at: { part, path }, end }) {
  const { props } = kindOf(part.type);
  // (What leads somewhere stands with what happens when it is pressed.)
  const first = props.filter((p) => !p.more && p.key !== 'opens' && p.kind !== 'yesno');
  const then = props.filter((p) => !p.more && (p.key === 'opens' || p.kind === 'yesno'));
  const grow = path.at(-1)?.type === 'row' ? COMMON.filter((p) => p.inRow) : [];
  const more = props.filter((p) => p.more);
  return (
    <>
      <Head icon={iconOfPart(part)} title={kindName(part)} name={part.name} end={end} />
      <Box data-fields sx={{ display: 'contents' }}>
        {!props.length && <Typography variant="body2" color="textSecondary">{t(kindOf(part.type).about)}</Typography>}
        {kindOf(part.type).only && <PanesInput part={part} />}
        <Fields props={first} part={part} />
        <WhenPressed part={part} />
        <Fields props={then} part={part} />
        <Fields props={grow} part={part} />
        <ShowWhen part={part} />
        {more.length > 0 && <More part={part} props={more} />}
      </Box>
    </>
  );
}
function More({ part, props }) {
  const [open, setOpen] = useState(() => props.some((p) => isSet(part, p)));
  const all = useRef(null);
  return (
    <Box ref={all} sx={{ scrollMarginBlock: '12px' }}>
      <ButtonBase aria-expanded={open} onClick={() => setOpen(!open)} sx={{ minHeight: 40, gap: 0.5, borderRadius: '10px', px: 1, ml: -1, color: 'text.secondary', fontSize: '0.875rem', fontWeight: 600, '&:hover': { bgcolor: 'action.hover' } }}>
        <ExpandMoreRounded sx={{ fontSize: 20, transition: 'transform 200ms', transform: open ? 'none' : 'rotate(-90deg)' }} />
        {t('More')}
      </ButtonBase>
      {/* (It is mostly the last thing, so what comes out would be below the edge.) */}
      <Collapse in={open} unmountOnExit onEntered={() => all.current.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Fields props={props} part={part} />
        </Box>
      </Collapse>
    </Box>
  );
}

const before = new Map(); // what stood there when the switch was turned off
/** "Show only when": a switch, and then the sum. */
function ShowWhen({ part }) {
  const { project, change } = useProject();
  const [prop] = COMMON;
  const { name } = part;
  const value = part.props.showWhen;
  const [open, setOpen] = useState(!!value);
  const input = useRef(null);
  const turned = useRef(false);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value) setOpen(true);
  }
  useEffect(() => {
    if (open && turned.current) input.current?.focus();
    turned.current = false;
  }, [open]);
  const set = (sum, merge) => change((p) => setProps(p, name, { showWhen: sum || undefined }), { merge });
  const turn = (on) => {
    turned.current = on;
    setOpen(on);
    if (!on && value) {
      before.set(name, value);
      set(undefined);
    } else if (on && before.has(name)) set(before.get(name));
  };
  const words = open && value && inWords(value);
  return (
    <Box>
      <SwitchRow label={t(prop.name)} note={words ? t(...words) : open ? undefined : t('It always shows')} checked={open} onChange={turn} />
      <Collapse in={open} unmountOnExit>
        <Box sx={{ pt: 0.75 }}>
          <SumInput mode="yes" project={project} around={name} value={value} onChange={(sum) => set(sum, `sum showWhen ${name}`)} inputRef={input} placeholder={t('such as {example}', { example: 'glasses < goal' })} inputProps={{ 'aria-label': t(prop.name) }} />
        </Box>
      </Collapse>
    </Box>
  );
}
