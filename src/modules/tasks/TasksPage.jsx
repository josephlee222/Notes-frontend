import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Box,
  ButtonBase,
  Checkbox,
  Chip,
  Collapse,
  IconButton,
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import AddRounded from '@mui/icons-material/AddRounded';
import EventOutlined from '@mui/icons-material/EventOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import MoreVert from '@mui/icons-material/MoreVert';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { useNavigate } from 'react-router-dom';
import { picture } from '../../components/picture';
import TopBar from '../../components/TopBar';
import { useNotes } from '../../hooks';
import { useProgressiveCount } from '../../components/masonryLayout';
import { DUR, EASE, Flip, chevronTransition, transition, useMotionNav } from '../../motion';
import { useShell } from '../../components/shell';
import { noteColor } from '../../notes';
import { byEdited } from '../../noteFields';
import FilterListRounded from '@mui/icons-material/FilterListRounded';
import DriveFileRenameOutlineRounded from '@mui/icons-material/DriveFileRenameOutlineRounded';
import SubdirectoryArrowRightRounded from '@mui/icons-material/SubdirectoryArrowRightRounded';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, ListItemText, TextField } from '@mui/material';
import { inlinePlain } from '../../preview';
import { addTask, collectTasks, dayOffset, dueLabel, renameTask, setDone, setDue, tasksNoteTitle } from '../../tasks';
import InlineMarkdown from '../../components/InlineMarkdown';
import { pickDate } from '../../components/pickDate';
import { hasLabel, labelKey } from '../../notes';
import { flatten, HIDDEN, setLabelList, useLabelList, useLabelTree } from '../../labels';
import Page from '../../components/Page';
import EmptyState from '../../components/EmptyState';
import { useToday } from '../../useLatest';
import { useRowFocus } from './useRowFocus';
import { msg, num, t } from '../../i18n';
import { isEnter } from '../../keys';
import { atEnd } from '../../components/edges';
import { struck } from '../../markdown/listLook';

// The day keys group() compares against, worked out once per render rather than once per task.
const groupDays = (today) => ({ today: dayOffset(0, today), tomorrow: dayOffset(1, today), week: dayOffset(7, today) });
function group(due, days) {
  if (!due) return 'none';
  if (due < days.today) return 'overdue';
  if (due === days.today) return 'today';
  if (due === days.tomorrow) return 'tomorrow';
  if (due <= days.week) return 'week';
  return 'later';
}

const GROUPS = [
  ['overdue', msg('Overdue')],
  ['today', msg('Today')],
  ['tomorrow', msg('Tomorrow')],
  ['week', msg('Next 7 days')],
  ['later', msg('Later')],
  ['none', msg('No date')],
];

// A task keeps its row when it is ticked, renamed or gets another date.
const rowKey = (task) => `${task.note.id}:${task.line}`;

// Memoised: handlers are stable (see `handlers` in Tasks), so ticking one task re-renders one row. today: its day key,
// so that a row says "Yesterday" once it is.
const TaskRow = memo(function TaskRow({ task, today, onToggle, onOpen, onDue, onRename, leaving, nested, index }) {
  const theme = useTheme();
  const [menu, setMenu] = useState(null);
  const done = task.done || leaving;
  const overdue = task.due && !task.done && task.due < today;
  const readOnly = task.note.permission === 'view';
  const dot = noteColor(task.note.color, theme.palette.mode);
  return (
    <Box
      data-task-row=""
      data-flip={rowKey(task)}
      data-masonry-index={index}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 0.5,
        pl: nested ? 4 : 0.5,
        pr: 0.5,
        py: 0.25,
        borderRadius: '12px',
        transition: transition('opacity', DUR.medium2, EASE.linear),
        opacity: leaving ? 0.55 : 1,
        '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.04) },
      }}
    >
      <Checkbox
        checked={done}
        disabled={readOnly}
        onChange={(e) => onToggle(task, e.target.checked)}
        slotProps={{ input: { 'aria-label': t(done ? 'Mark not done: {task}' : 'Mark done: {task}', { task: inlinePlain(task.text) }) } }}
        sx={{ mt: '1px' }}
      />
      <ButtonBase onClick={(e) => onOpen(task, e.currentTarget.closest('[data-task-row]'))} sx={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left', borderRadius: '8px', py: 1, px: 0.5 }}>
        <Typography
          sx={{
            lineHeight: 1.4,
            overflowWrap: 'anywhere',
            color: done ? 'text.secondary' : 'text.primary',
            ...(done && struck),
          }}
        >
          {task.text ? <InlineMarkdown>{task.text}</InlineMarkdown> : t('Untitled task')}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 0.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
          {task.parentText && !nested && (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, typography: 'caption', color: 'text.secondary', minWidth: 0, maxWidth: '100%' }}>
              <SubdirectoryArrowRightRounded sx={{ fontSize: 15 }} />
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {task.parentText.replace(/[*_`~]|\[([^\]]*)\]\([^)]*\)/g, '$1')}
              </Box>
            </Box>
          )}
          {task.due && (
            <Box
              component="span"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', fontWeight: 500, color: overdue ? 'error.main' : task.due === today ? (theme.palette.mode === 'dark' ? 'accent.main' : 'primary.dark') : 'text.secondary' }}
            >
              <EventOutlined sx={{ fontSize: 15 }} />
              {dueLabel(task.due)}
            </Box>
          )}
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', color: 'text.secondary', minWidth: 0, maxWidth: '100%' }}>
            {dot ? <Box component="span" className="own-colour" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: dot, border: 1, borderColor: 'divider', flexShrink: 0 }} /> : <NotesOutlined sx={{ fontSize: 15 }} />}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {task.note.title || t('Untitled')}
              {task.note.permission && task.note.permission !== 'owner' ? ` · ${task.note.owner_name || t('shared')}` : ''}
            </Box>
          </Box>
        </Stack>
      </ButtonBase>
      {!readOnly && (
        <IconButton aria-label={t('More for {name}', { name: inlinePlain(task.text) })} onClick={(e) => setMenu(e.currentTarget)} sx={{ mt: 0.5 }}>
          <MoreVert />
        </IconButton>
      )}
      <Menu {...atEnd} anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            flushSync(() => setMenu(null)); // (closing gives the focus back to the button, which would end the picking)
            pickDate(task.due, (d) => onDue(task, d), menu);
          }}
        >
          <ListItemIcon>
            <EventOutlined />
          </ListItemIcon>
          {t(task.due ? 'Change date' : 'Add date')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenu(null);
            onRename(task);
          }}
        >
          <ListItemIcon>
            <DriveFileRenameOutlineRounded />
          </ListItemIcon>
          {t('Rename')}
        </MenuItem>
        {task.due && (
          <MenuItem
            onClick={() => {
              setMenu(null);
              onDue(task, null);
            }}
          >
            <ListItemIcon>
              <EventBusyOutlined />
            </ListItemIcon>
            {t('Remove date')}
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setMenu(null);
            onOpen(task);
          }}
        >
          <ListItemIcon>
            <OpenInNewRounded />
          </ListItemIcon>
          {t('Open note')}
        </MenuItem>
      </Menu>
    </Box>
  );
});

export default function Tasks() {
  const notes = useNotes();
  const nav = useNavigate();
  const { toast } = useShell();
  const theme = useTheme();
  const [text, setText] = useState('');
  const [due, setDueNew] = useState(null);
  const [showDone, setShowDone] = useState(false);
  // Ticked items stay in place for a moment (struck through) before moving to Completed.
  const [leaving, setLeaving] = useState({});
  const inputRef = useRef(null);
  const rows = useRef(null);
  const rowFocus = useRowFocus(rows);
  const [renaming, setRenaming] = useState(null); // { task, value }
  const [filterEl, setFilterEl] = useState(null);
  const hidden = useLabelList(HIDDEN);
  const isHidden = (label) => hidden.some((h) => labelKey(h) === labelKey(label));
  const toggleHidden = (label) => setLabelList(HIDDEN, isHidden(label) ? hidden.filter((h) => labelKey(h) !== labelKey(label)) : [...hidden, label]);
  const noteTitle = useMemo(() => tasksNoteTitle(notes), [notes]); // the note quick add writes to
  const listed = useMemo(() => (notes || []).filter((n) => !n.archived), [notes]);
  const labels = flatten(useLabelTree(listed).roots);

  const tasks = useMemo(() => collectTasks(listed.filter((n) => !hidden.some((h) => hasLabel(n, h)))), [listed, hidden]);
  const open = tasks.filter((t) => !t.done || leaving[t.key]);
  const done = tasks.filter((t) => t.done && !leaving[t.key]);
  const days = groupDays(useToday()); // (moves on at midnight)
  const groups = GROUPS.map(([k, label]) => ({
    k,
    label: t(label),
    items: open.filter((t) => group(t.due, days) === k).sort((a, b) => (a.due || '').localeCompare(b.due || '')),
  })).filter((g) => g.items.length);

  const toggle = async (task, checked) => {
    if (checked) {
      const k = `${task.note.id}:${task.line}:${task.raw.replace(/\[ \]/, '[x]')}`;
      setLeaving((l) => ({ ...l, [k]: true }));
      setTimeout(() => setLeaving((l) => {
        const n = { ...l };
        delete n[k];
        return n;
      }), 1200);
    }
    const res = await setDone(task, checked);
    if (!res) toast(t("Couldn't update that note. It may have changed or be view only."));
    else if (checked)
      toast(t('Task done'), {
        label: t('Undo'),
        onClick: () => setDone({ ...task, raw: task.raw.replace(/\[ \]/, '[x]') }, false),
      });
  };
  const changeDue = async (task, d) => {
    const res = await setDue(task, d);
    if (!res) toast(t("Couldn't update that note"));
  };
  const motionNav = useMotionNav();
  // The task's row grows into its note, which opens at the task's line.
  const openNote = (task, from) => motionNav.openNote(task.note, { from, state: { focusLine: task.line } });
  const submit = async () => {
    const task = text.trim();
    if (!task) return;
    // The field is free at once: a second Enter adds nothing twice, and the next task may be typed while this one is stored.
    setText('');
    setDueNew(null);
    inputRef.current?.focus();
    let n;
    try {
      n = await addTask(task, due, notes);
    } catch (e) {
      setText((now) => now || task);
      toast(e.message);
      return;
    }
    toast(t('Added to {day} in your "{note}" note', { day: due ? dueLabel(due) : t('No date'), note: noteTitle }), n ? { label: t('Open note'), onClick: () => nav(`/note/${n.id}`) } : undefined);
  };

  // Stable handlers for the memoised rows; they call the latest versions above.
  const latest = useRef(null);
  useLayoutEffect(() => {
    latest.current = { toggle, openNote, changeDue, rename: (task) => setRenaming({ task, value: task.text }) };
  });
  const handlers = useMemo(
    () => ({
      onToggle: (...a) => latest.current.toggle(...a),
      onOpen: (...a) => latest.current.openNote(...a),
      onDue: (...a) => latest.current.changeDue(...a),
      onRename: (...a) => latest.current.rename(...a),
    }),
    [],
  );
  // Long lists draw the first screenful at once (what the page transition shows) and the rest while
  // the browser is idle.
  const [shown, listRef] = useProgressiveCount(open.length, { initial: 16, step: 60 });
  const visible = [];
  for (let left = shown, start = 0, i = 0; i < groups.length && left > 0; i++) {
    const items = groups[i].items.slice(0, left);
    visible.push({ ...groups[i], items, start, total: groups[i].items.length });
    left -= items.length;
    start += items.length;
  }

  const header = (label, count, color) => (
    <Typography variant="subtitle2" data-flip={label} sx={{ px: 1.5, pt: 2.5, pb: 0.5, fontWeight: 600, color: color || 'text.secondary', display: 'flex', gap: 1 }}>
      {label}
      <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
        {num(count)}
      </Box>
    </Typography>
  );

  return (
    <Page
      header={
        <TopBar title={t('Tasks')}>
          {labels.length > 0 && (
            <Tooltip title={t('Hide labels')}>
              <IconButton color="inherit" aria-label={t('Hide tasks from labels')} onClick={(e) => setFilterEl(e.currentTarget)}>
                <FilterListRounded sx={hidden.length ? { color: 'primary.main' } : undefined} />
              </IconButton>
            </Tooltip>
          )}
        </TopBar>
      }
    >
      <Menu {...atEnd} anchorEl={filterEl} open={!!filterEl} onClose={() => setFilterEl(null)} slotProps={{ paper: { sx: { maxHeight: 420, minWidth: 240 } } }}>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', px: 2, pt: 0.5, pb: 1, maxWidth: 260 }}>
          {t('Leave out notes with these labels, such as shopping or packing lists.')}
        </Typography>
        {labels.map((l) => (
          <MenuItem key={l.key} role="menuitemcheckbox" aria-checked={isHidden(l.path)} onClick={() => toggleHidden(l.path)} sx={{ pl: 2 + l.depth * 2 }}>
            <Checkbox size="small" checked={isHidden(l.path)} sx={{ p: 0, mr: 1.5 }} {...picture} />
            <ListItemText primary={l.leaf} />
          </MenuItem>
        ))}
      </Menu>
      <Box ref={rows} {...rowFocus} sx={{ px: { xs: 1, sm: 2 }, pt: 1, pb: 12, maxWidth: 760, mx: 'auto' }}>
        <Flip box={rows} on={visible.map((g) => g.items.map(rowKey).join()).join('|')} />
        <Paper
          elevation={0}
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 1.5, pr: 0.5, py: 0.5, borderRadius: '28px', bgcolor: alpha(theme.palette.text.primary, 0.06), mx: { xs: 0.5, sm: 0 } }}
        >
          <AddRounded sx={{ color: 'text.secondary' }} />
          <InputBase
            inputRef={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Add a task')}
            sx={{ flex: 1, fontSize: 'max(16px, 1rem)', py: 0.75 }}
            inputProps={{ 'aria-label': t('New task'), enterKeyHint: 'done' }}
          />
          {due && (
            <Chip
              size="small"
              icon={<EventOutlined />}
              label={dueLabel(due)}
              onClick={() => pickDate(due, setDueNew)}
              onDelete={() => setDueNew(null)}
              deleteIcon={<CloseRounded />}
              sx={{ bgcolor: alpha(theme.palette.accent?.main || '#ffb300', 0.2) }}
            />
          )}
          {!due && (
            <Tooltip title={t('Due date')}>
              <IconButton aria-label={t('Due date')} onClick={() => pickDate(null, setDueNew)}>
                <EventOutlined />
              </IconButton>
            </Tooltip>
          )}
          {text.trim() && (
            <IconButton type="submit" aria-label={t('Add task')} sx={{ color: 'accent.contrastText', bgcolor: 'accent.main', '&:hover': { bgcolor: 'accent.dark' }, width: 40, height: 40, '--focus-offset': '2px' }}>
              <AddRounded />
            </IconButton>
          )}
        </Paper>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', px: 2, pt: 1 }}>
          {t('New tasks go to your "{note}" note. Every checklist item in your notes shows up here.', { note: noteTitle })}
        </Typography>
        {hidden.length > 0 && (
          <Box sx={{ px: 1.5, pt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {hidden.map((h) => (
              <Chip key={h} size="small" label={t('Hiding {label}', { label: h.split('/').join(' › ') })} onDelete={() => toggleHidden(h)} />
            ))}
          </Box>
        )}

        {notes && !tasks.length && (
          <EmptyState icon={TaskAltRounded} title={t('No tasks yet')} text={t('Add one above, or start a checklist in any note. Add a date to an item with 📅 2026-12-24.')} sx={{ mt: 10 }} />
        )}

        <Box ref={listRef}>
          {visible.map((g) => (
            <Box key={g.k} component="section" aria-label={g.label}>
              {header(g.label, g.total, g.k === 'overdue' ? 'error.main' : g.k === 'today' ? 'text.primary' : undefined)}
              {g.items.map((t, i) => {
                const prev = g.items[i - 1];
                const nested = !!prev && t.parentLine != null && prev.note.id === t.note.id && (prev.line === t.parentLine || (prev.parentLine === t.parentLine && t.indent === prev.indent && i > 0 && g.items[i - 1].parentLine != null));
                return <TaskRow key={t.key} index={g.start + i} task={t} today={days.today} nested={nested} {...handlers} leaving={!!leaving[t.key]} />;
              })}
            </Box>
          ))}
        </Box>

        {done.length > 0 && shown >= open.length && (
          <Box component="section" aria-label={t('Completed')} sx={{ mt: 1 }}>
            <ButtonBase onClick={() => setShowDone(!showDone)} aria-expanded={showDone} sx={{ width: '100%', justifyContent: 'flex-start', borderRadius: '12px', pr: 1 }}>
              {header(t('Completed'), done.length)}
              <ExpandMoreRounded sx={{ ml: 'auto', mt: 2, color: 'text.secondary', transition: chevronTransition, transform: showDone ? 'rotate(180deg)' : 'none' }} />
            </ButtonBase>
            <Collapse in={showDone} unmountOnExit>
              {done
                .slice()
                .sort((a, b) => byEdited(a.note, b.note))
                .slice(0, 200)
                .map((t) => (
                  <TaskRow key={t.key} task={t} today={days.today} {...handlers} />
                ))}
            </Collapse>
          </Box>
        )}
      </Box>
      <Dialog open={!!renaming} onClose={() => setRenaming(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('Rename task')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            variant="filled"
            label={t('Task')}
            value={renaming?.value || ''}
            onChange={(e) => setRenaming((r) => ({ ...r, value: e.target.value.replace(/\n/g, ' ') }))}
            onKeyDown={async (e) => {
              if (isEnter(e) && renaming?.value.trim()) {
                e.preventDefault();
                await renameTask(renaming.task, renaming.value);
                setRenaming(null);
              }
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenaming(null)}>{t('Cancel')}</Button>
          <Button
            disabled={!renaming?.value.trim()}
            onClick={async () => {
              const ok = await renameTask(renaming.task, renaming.value);
              if (!ok) toast(t("Couldn't update that note"));
              setRenaming(null);
            }}
          >
            {t('Rename')}
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
