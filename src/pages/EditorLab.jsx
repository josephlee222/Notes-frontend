import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import TopBar from '../components/TopBar';
import Page from '../components/Page';
import WysiwygEditor from '../editor/WysiwygEditor';
import { checkNote } from '../editor/markdown/check';
import { getAllNotes } from '../db';
import sample from '../editor/markdown/fixtures/everyday.md?raw';
import { useResetOn } from '../useReset';

// Test page for the WYSIWYG editor (phase 1, /lab/editor, not linked anywhere). Nothing here is saved:
// it loads a sample or a copy of one of your notes, shows the Markdown the editor would save, times
// each keystroke, and can check every note on this device against the Markdown converter.

function longNote() {
  const words = 'alpha beta gamma delta meeting project groceries idea plan travel budget code review design sprint garden recipe book film music workout'.split(' ');
  let x = 7;
  const w = () => words[(x = (x * 31 + 17) % 9973) % words.length];
  const out = [];
  for (let i = 0; out.join('\n').length < 47000; i++) {
    if (i % 10 === 0) out.push(`## Section ${i / 10 + 1}`);
    if (i % 4 === 3) out.push(`- [ ] ${w()} ${w()} ${w()} 📅 2026-12-${String(1 + (i % 28)).padStart(2, '0')}`);
    else out.push(Array.from({ length: 40 }, w).join(' ') + (i % 5 === 0 ? ` **${w()}** [[${w()}]]` : '') + '.\n');
  }
  return out.join('\n');
}

const SOURCES = [
  { id: 'sample', label: 'Sample note (every kind of Markdown)' },
  { id: 'long', label: 'Long note (about 47 KB)' },
  { id: 'note', label: 'A copy of one of my notes' },
];

export default function EditorLab() {
  const [source, setSource] = useState('sample');
  const [notes, setNotes] = useState([]);
  const [noteId, setNoteId] = useState('');
  const [original, setOriginal] = useState(sample);
  const [md, setMd] = useState(sample);
  const [stats, setStats] = useState(null);
  const [check, setCheck] = useState(null);
  const timing = useRef({ t0: 0, samples: [] });

  useEffect(() => {
    getAllNotes().then((all) => setNotes(all.filter((n) => !n.deleted && !n.encrypted && !n.locked && n.content).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))));
  }, []);

  useResetOn([source, noteId, notes], () => {
    let text = sample;
    if (source === 'long') text = longNote();
    if (source === 'note') text = notes.find((n) => n.id === noteId)?.content ?? '';
    setOriginal(text);
    setMd(text);
    setStats(null);
  });
  useEffect(() => {
    timing.current.samples = [];
  }, [source, noteId, notes]);

  // Keystroke time: from the key press to the next frame after the editor has handled it and written
  // its Markdown.
  const onKey = useCallback(() => {
    timing.current.t0 = performance.now();
  }, []);
  // The Markdown panel and status update once typing pauses, so they don't count in keystroke time.
  const shown = useRef(null);
  const onChange = useCallback((next) => {
    clearTimeout(shown.current);
    shown.current = setTimeout(() => setMd(next), 250);
    const t0 = timing.current.t0;
    if (!t0) return;
    timing.current.t0 = 0;
    requestAnimationFrame(() =>
      setTimeout(() => {
        const s = timing.current.samples;
        s.push(performance.now() - t0);
        if (s.length > 200) s.shift();
        const sorted = [...s].sort((a, b) => a - b);
        setStats({ n: s.length, last: s[s.length - 1], median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)] });
      }, 0),
    );
  }, []);

  const changed = useMemo(() => {
    if (md === original) return null;
    let a = 0;
    while (a < md.length && md[a] === original[a]) a++;
    let z = 0;
    while (z < md.length - a && z < original.length - a && md[md.length - 1 - z] === original[original.length - 1 - z]) z++;
    return { from: a, removed: original.length - a - z, added: md.length - a - z };
  }, [md, original]);

  const checkAll = async () => {
    setCheck({ running: true, done: 0, total: notes.length, failed: [] });
    const failed = [];
    let raw = 0;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      try {
        const r = checkNote(n.content);
        raw += r.raw;
        if (!r.unchanged || r.problems.length) failed.push({ id: n.id, title: n.title || 'Untitled', unchanged: r.unchanged, problems: r.problems.length });
      } catch (e) {
        failed.push({ id: n.id, title: n.title || 'Untitled', error: e.message });
      }
      if (i % 10 === 9) {
        setCheck({ running: true, done: i + 1, total: notes.length, failed: [...failed] });
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    setCheck({ running: false, done: notes.length, total: notes.length, failed, raw });
  };

  return (
    <Page header={<TopBar title="Editor test" back />}>
      <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, pt: 2, pb: 10 }}>
        <Alert severity="info" sx={{ mb: 2 }}>
          Test page for the new editor. Nothing you type here is saved.
        </Alert>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
          <TextField select size="small" label="Load" value={source} onChange={(e) => setSource(e.target.value)} sx={{ minWidth: 260 }}>
            {SOURCES.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.label}
              </MenuItem>
            ))}
          </TextField>
          {source === 'note' && (
            <TextField select size="small" label="Note" value={noteId} onChange={(e) => setNoteId(e.target.value)} sx={{ flex: 1, minWidth: 0 }}>
              {notes.map((n) => (
                <MenuItem key={n.id} value={n.id}>
                  {n.title || 'Untitled'}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 1 }} data-testid="lab-status">
          <Chip size="small" color={changed ? 'default' : 'success'} label={changed ? `Changed: −${changed.removed} +${changed.added} characters at ${changed.from}` : 'Text unchanged'} />
          {stats && <Chip size="small" label={`Keystroke: ${stats.last.toFixed(1)} ms (median ${stats.median.toFixed(1)}, p95 ${stats.p95.toFixed(1)}, ${stats.n} keys)`} />}
          <Chip size="small" label={`${md.length.toLocaleString()} characters`} />
        </Stack>
        <Box onKeyDownCapture={onKey} onBeforeInputCapture={onKey} sx={{ borderTop: 1, borderBottom: 1, borderColor: 'divider', py: 2 }}>
          <WysiwygEditor key={`${source}:${noteId}`} value={original} onChange={onChange} placeholder="Start typing" />
        </Box>
        <Typography variant="overline" component="h2" sx={{ display: 'block', mt: 3 }}>
          Markdown it would save
        </Typography>
        <Box component="pre" data-testid="lab-markdown" sx={{ m: 0, p: 1.5, borderRadius: 2, bgcolor: 'action.hover', fontSize: 13, whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 360, overflow: 'auto' }}>
          {md}
        </Box>
        <Typography variant="overline" component="h2" sx={{ display: 'block', mt: 3 }}>
          Check my notes
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Opens and closes every note on this device in the new editor (without saving) and checks that the text comes back exactly, and that every block would be written back correctly after an edit.
        </Typography>
        <Button variant="outlined" onClick={checkAll} disabled={check?.running || !notes.length}>
          Check {notes.length} notes
        </Button>
        {check && (
          <Box sx={{ mt: 2 }} data-testid="lab-check">
            {check.running && <LinearProgress variant="determinate" value={(100 * check.done) / Math.max(check.total, 1)} sx={{ mb: 1 }} />}
            {!check.running && (
              <Alert severity={check.failed.length ? 'warning' : 'success'}>
                {check.failed.length ? `${check.failed.length} of ${check.total} notes need a look.` : `All ${check.total} notes come back unchanged.`} {check.raw ? `${check.raw} blocks are kept as raw Markdown.` : ''}
              </Alert>
            )}
            {check.failed.map((f) => (
              <Typography key={f.id} variant="body2" sx={{ mt: 0.5 }}>
                {f.title}: {f.error ? `error (${f.error})` : [!f.unchanged && 'text changed on open', f.problems && `${f.problems} block(s) don't read back`].filter(Boolean).join(', ')}
              </Typography>
            ))}
          </Box>
        )}
      </Box>
    </Page>
  );
}
