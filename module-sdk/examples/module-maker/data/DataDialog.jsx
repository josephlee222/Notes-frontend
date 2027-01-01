// A piece of data: what it is called, what it is, what it starts with and where it is kept. editData() shows this.
import { useId, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Collapse, Radio, Typography } from '@mui/material';
import { commas, confirm, Icon, isEnter, t, tn } from 'notes-kit/react';
import { KEEPS, KINDS } from '../model/catalogue.js';
import { freeName } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { Labelled, Sheet, SwitchRow, TextInput } from '../ui/controls.jsx';
import { deleteData } from './deleteData.js';
import { codeWith } from './fields.js';
import { iconOfData } from '../layout/icons.js';
import { hiddenNames, nameOf, saveData } from './saveData.js';
import { StartField } from './StartField.jsx';
import { fieldName, newField, ThingFields } from './ThingFields.jsx';
import { newRow, ThingRows } from './ThingRows.jsx';
import { UsedIn } from './UsedIn.jsx';
import { usesOf } from './uses.js';
import { convert, emptyOf } from './values.js';

/** What the dialog has in hand: the fields of a list of things have keys, so that they can get other names while their rows stay. */
function draftOf(field) {
  const fields = Object.entries(field.fields || {}).map(([name, { kind }]) => ({ ...newField(kind, name), was: name }));
  const things = field.kind === 'records' && Array.isArray(field.start) ? field.start : [];
  // (A list whose start values have fields that nobody wrote down.)
  if (!fields.length) for (const name of Object.keys(things[0] || {})) if (name !== 'id') fields.push({ ...newField({ number: 'number', boolean: 'yesno' }[typeof things[0][name]] || 'text', name), was: name });
  if (!fields.length) fields.push(newField('text', 'title'));
  const rows = things.map((thing) => newRow(Object.fromEntries(fields.map((f) => [f.key, thing[f.was] ?? emptyOf(f.kind)])), thing.id));
  return { kind: field.kind, start: field.start ?? emptyOf(field.kind), keep: field.keep || 'person', daily: !!field.daily, fields, rows };
}

export function DataDialog({ open, close, name: was, kind: wanted, of, called = '' }) {
  const it = useProject();
  const { project, change, setView } = it;
  const before = was ? project.data[was] : null;
  const kinds = KINDS.filter((k) => !of?.length || of.includes(k.kind) || k.kind === before?.kind);
  const [first] = useState(() => {
    const kind = before?.kind || (kinds.some((k) => k.kind === wanted) ? wanted : kinds[0].kind);
    const taken = Object.keys(project.data);
    const { name } = nameOf(called);
    return { text: was || (name ? freeName(name, taken) : ''), ...draftOf(before || { kind }) };
  });
  const [draft, setDraft] = useState(first);
  const [strict, setStrict] = useState(false); // (an empty name is said to be wrong only after Save was pressed)
  const put = (now) => setDraft((all) => ({ ...all, ...now }));
  const { text, kind, start, keep, daily, fields, rows } = draft;

  const others = useMemo(() => Object.keys(project.data).filter((name) => name !== was), [project.data, was]);
  const { name, wrong: wrongName } = nameOf(text, others);
  const named = fields.map((f) => ({ ...f, ...fieldName(f, fields, strict) }));
  const given = {
    was: before ? was : undefined,
    name,
    kind,
    start,
    keep,
    daily,
    fields: named.map((f) => ({ name: f.name, kind: f.kind, was: f.was })),
    things: rows.map((r) => ({ ...(r.id != null && { id: r.id }), ...Object.fromEntries(named.map((f) => [f.name, r.cells[f.key] ?? emptyOf(f.kind)])) })),
  };
  const fieldsFine = kind !== 'records' || named.every((f) => f.name && !f.wrong);
  const hidden = before && name && !wrongName && fieldsFine ? hiddenNames(project, given) : [];
  const wrong = wrongName || (name !== was && hidden.includes(name) && t('A list that uses it has a field with this name'));
  const fine = !!name && !wrongName && start !== undefined && fieldsFine && !hidden.length;
  const uses = useMemo(() => (was ? usesOf(project, was) : []), [project, was]);
  const hasBlock = !!project.places.block || before?.keep === 'block';
  // (A name in code that nobody can follow: said before it is changed.)
  const moved = useMemo(() => (kind === 'records' ? fields.filter((f) => f.was && nameOf(f.text).name && nameOf(f.text).name !== f.was) : []), [fields, kind]);
  const inCode = useMemo(() => [...new Set(moved.flatMap((f) => codeWith(project, f.was)))], [moved, project]);

  const turn = (to) => {
    if (to === kind) return;
    // (Back to what it was: with what it had.)
    if (to === first.kind) return put({ kind: to, start: first.start, rows: first.rows, fields: first.fields });
    const value = kind === 'records' ? rows.map((r) => Object.fromEntries(named.map((f) => [f.name, r.cells[f.key]]))) : start;
    const now = convert(value ?? emptyOf(kind), kind, to);
    if (to !== 'records') return put({ kind: to, start: now });
    const title = fields[0];
    return put({ kind: to, start: [], rows: now.map((thing) => newRow({ [title.key]: thing.title })) });
  };
  const save = () => {
    setStrict(true);
    if (!fine) return;
    change((p) => saveData(p, given));
    close(name);
  };
  const leave = async () => {
    if (draft !== first && !(await confirm({ title: t('Close without saving?'), text: t('What you changed here is lost then.'), ok: t('Close') }))) return;
    close(null);
  };
  const remove = async () => (await deleteData(it, was)) && close(null);
  const goTo = (at) => {
    close(was);
    setView(at);
  };

  return (
    <Sheet
      open={open}
      onClose={leave}
      title={was ? t('Data') : t('New data')}
      width={kind === 'records' ? 640 : 520}
      actions={
        <>
          {was && (
            <Button color="error" onClick={remove} sx={{ mr: 'auto' }}>
              {t('Delete')}
            </Button>
          )}
          <Button color="inherit" onClick={leave}>{t('Cancel')}</Button>
          <Button variant="contained" disabled={strict && !fine} onClick={save}>{was ? t('Save') : t('Add')}</Button>
        </>
      }
    >
      <Box
        onKeyDown={(e) => {
          if (!isEnter(e) || !(e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          save();
        }}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 0.5 }}
      >
        <TextInput
          label={t('Name')}
          help={t('Sums and code use it by this name: {glasses} of {goal} glasses.')}
          mono
          value={text}
          autoFocus={!was}
          placeholder={t('such as glasses')}
          error={wrong || (strict && !name && t('Give it a name'))}
          note={name && name !== text.trim() ? t('In sums and code it is called {name}', { name }) : was && name !== was && uses.length ? tn(uses.length, 'It gets the new name in the {n} place that uses it, too.', 'It gets the new name in the {n} places that use it, too.') : undefined}
          onChange={(now) => put({ text: now })}
          onBlur={() => name && !wrong && name !== text && put({ text: name })}
          onKeyDown={(e) => {
            if (!isEnter(e) || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            save();
          }}
          inputProps={{ maxLength: 60, autoCapitalize: 'off', spellCheck: false }}
        />

        {kinds.length > 1 && <KindPick kinds={kinds} value={kind} onChange={turn} />}
        <Collapse in={!!before && kind !== before.kind && uses.length > 0} unmountOnExit sx={{ mt: -1 }}>
          <Alert severity="warning" sx={{ borderRadius: '12px' }}>
            {tn(uses.length, '{n} place uses it as it is now, and may need a change.', '{n} places use it as it is now, and may need a change.')}
          </Alert>
        </Collapse>

        {kind === 'records' ? (
          <>
            <ThingFields fields={fields} onChange={(now) => put({ fields: now })} strict={strict} hidden={hidden} />
            <Collapse in={!!inCode.length} unmountOnExit sx={{ mt: -1 }}>
              <Alert severity="info" sx={{ borderRadius: '12px' }}>{t('The layout follows the new name. In the code of {places} you have to change it yourself.', { places: commas(inCode) })}</Alert>
            </Collapse>
            <ThingRows fields={named} rows={rows} onChange={(now) => put({ rows: now })} />
          </>
        ) : (
          <StartField key={kind} kind={kind} value={start} onChange={(now) => put({ start: now })} onDone={save} />
        )}

        <KeepPick value={keep} onChange={(now) => put({ keep: now })} hasBlock={hasBlock} />
        {keep === 'person' && <SwitchRow label={t('Starts again every day')} note={t('When a new day begins it is as at first again.')} checked={daily} onChange={(on) => put({ daily: on })} sx={{ mt: -1 }} />}

        {uses.length > 0 && <UsedIn project={project} uses={uses} onGo={goTo} />}
      </Box>
    </Sheet>
  );
}

/** Arrow keys go through the ones in a group, as with radio buttons. */
const arrows = (e) => {
  const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!way) return;
  e.preventDefault();
  const all = [...e.currentTarget.querySelectorAll('[role=radio]')];
  const next = all[(all.indexOf(document.activeElement) + way + all.length) % all.length];
  next?.focus();
  next?.click();
};

function KindPick({ kinds, value, onChange }) {
  const id = useId();
  const about = KINDS.find((k) => k.kind === value)?.about;
  return (
    <Labelled label={<span id={id}>{t('Kind')}</span>}>
      <Box role="radiogroup" aria-labelledby={id} onKeyDown={arrows} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1 }}>
        {kinds.map((k) => {
          const on = k.kind === value;
          return (
            <ButtonBase
              key={k.kind}
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(k.kind)}
              sx={{
                ...{ justifyContent: 'flex-start', gap: 1.25, px: 1.5, minHeight: 48, borderRadius: '12px', border: 1, fontSize: '0.875rem', fontWeight: 600, textAlign: 'left' },
                ...(on ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' } : { bgcolor: 'background.paper', borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }),
                transition: 'background-color 200ms',
              }}
            >
              <Icon of={iconOfData(k.kind)} sx={{ fontSize: 20, color: on ? 'inherit' : 'text.secondary' }} />
              {t(k.name)}
            </ButtonBase>
          );
        })}
      </Box>
      {about && <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.75 }}>{t(about)}</Typography>}
    </Labelled>
  );
}

function KeepPick({ value, onChange, hasBlock }) {
  const id = useId();
  return (
    <Labelled label={<span id={id}>{t('Kept')}</span>}>
      <Box role="radiogroup" aria-labelledby={id} sx={{ border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper', overflow: 'hidden' }}>
        {KEEPS.filter((k) => k.keep !== 'block' || hasBlock).map((k) => (
          <Box
            key={k.keep}
            component="label"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 0.5, pr: 2, py: 0.5, minHeight: 52, cursor: 'pointer', '& + &': { borderTop: 1, borderColor: 'divider' }, '&:hover': { bgcolor: 'action.hover' } }}
          >
            <Radio name={id} checked={value === k.keep} onChange={() => onChange(k.keep)} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{t(k.name)}</Typography>
              <Typography variant="caption" color="textSecondary" component="div">{t(k.about)}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Labelled>
  );
}
