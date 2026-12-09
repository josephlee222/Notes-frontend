import { useMemo, useRef, useState } from 'react';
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
import TopBar from '../components/TopBar';
import { useNotes } from '../hooks';
import { navTransition } from '../motion';
import { useShell } from '../components/shell';
import { noteColor } from '../notes';
import { addTask, collectTasks, dayOffset, setDone, setDue, todayKey } from '../tasks';

const parseDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function dueLabel(due) {
  const t = todayKey();
  if (due === t) return 'Today';
  if (due === dayOffset(1)) return 'Tomorrow';
  if (due === dayOffset(-1)) return 'Yesterday';
  const d = parseDay(due);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const days = Math.round((d - parseDay(t)) / 86400000);
  if (days > 1 && days < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

function group(due) {
  if (!due) return 'none';
  const t = todayKey();
  if (due < t) return 'overdue';
  if (due === t) return 'today';
  if (due === dayOffset(1)) return 'tomorrow';
  if (due <= dayOffset(7)) return 'week';
  return 'later';
}

const GROUPS = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['tomorrow', 'Tomorrow'],
  ['week', 'Next 7 days'],
  ['later', 'Later'],
  ['none', 'No date'],
];

// A native date picker (Android shows its Material calendar) opened from a button.
function pickDate(initial, onPick) {
  const input = document.createElement('input');
  input.type = 'date';
  input.value = initial || '';
  input.style.cssText = 'position:fixed;left:50%;top:50%;opacity:0;width:1px;height:1px;';
  document.body.appendChild(input);
  const done = () => setTimeout(() => input.remove(), 0);
  input.addEventListener('change', () => {
    onPick(input.value || null);
    done();
  });
  input.addEventListener('blur', done);
  input.focus();
  try {
    input.showPicker();
  } catch {
    input.click();
  }
}

function TaskRow({ task, onToggle, onOpen, onDue, leaving }) {
  const theme = useTheme();
  const [menu, setMenu] = useState(null);
  const done = task.done || leaving;
  const overdue = task.due && !task.done && task.due < todayKey();
  const readOnly = task.note.permission === 'view';
  const dot = noteColor(task.note.color, theme.palette.mode);
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 0.5,
        pl: 0.5,
        pr: 0.5,
        py: 0.25,
        borderRadius: '12px',
        transition: 'opacity .3s',
        opacity: leaving ? 0.55 : 1,
        '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.04) },
      }}
    >
      <Checkbox
        checked={done}
        disabled={readOnly}
        onChange={(e) => onToggle(task, e.target.checked)}
        slotProps={{ input: { 'aria-label': `${done ? 'Mark not done' : 'Mark done'}: ${task.text}` } }}
        sx={{ mt: '1px', color: 'text.secondary', '&.Mui-checked': { color: 'accent.main' } }}
      />
      <ButtonBase onClick={() => onOpen(task)} sx={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left', borderRadius: '8px', py: 1, px: 0.5 }}>
        <Typography
          sx={{
            fontSize: 16,
            lineHeight: 1.4,
            overflowWrap: 'anywhere',
            color: done ? 'text.secondary' : 'text.primary',
            textDecoration: done ? 'line-through' : 'none',
          }}
        >
          {task.text || 'Untitled task'}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 0.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
          {task.due && (
            <Box
              component="span"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', fontWeight: 500, color: overdue ? 'error.main' : task.due === todayKey() ? (theme.palette.mode === 'dark' ? 'accent.main' : 'primary.dark') : 'text.secondary' }}
            >
              <EventOutlined sx={{ fontSize: 15 }} />
              {dueLabel(task.due)}
            </Box>
          )}
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', color: 'text.secondary', minWidth: 0, maxWidth: '100%' }}>
            {dot ? <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: dot, border: 1, borderColor: 'divider', flexShrink: 0 }} /> : <NotesOutlined sx={{ fontSize: 15 }} />}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {task.note.title || 'Untitled'}
              {task.note.permission && task.note.permission !== 'owner' ? ` · ${task.note.owner_name || 'shared'}` : ''}
            </Box>
          </Box>
        </Stack>
      </ButtonBase>
      {!readOnly && (
        <IconButton aria-label={`More for ${task.text}`} onClick={(e) => setMenu(e.currentTarget)} sx={{ mt: 0.5 }}>
          <MoreVert />
        </IconButton>
      )}
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            setMenu(null);
            pickDate(task.due, (d) => onDue(task, d));
          }}
        >
          <ListItemIcon>
            <EventOutlined />
          </ListItemIcon>
          {task.due ? 'Change date' : 'Add date'}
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
            Remove date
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
          Open note
        </MenuItem>
      </Menu>
    </Box>
  );
}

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

  const tasks = useMemo(() => collectTasks((notes || []).filter((n) => !n.archived)), [notes]);
  const open = tasks.filter((t) => !t.done || leaving[t.key]);
  const done = tasks.filter((t) => t.done && !leaving[t.key]);
  const groups = GROUPS.map(([k, label]) => ({
    k,
    label,
    items: open.filter((t) => group(t.due) === k).sort((a, b) => (a.due || '').localeCompare(b.due || '')),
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
    if (!res) toast("Couldn't update that note. It may have changed or be view only.");
    else if (checked)
      toast('Task done', {
        label: 'Undo',
        onClick: () => setDone({ ...task, raw: task.raw.replace(/\[ \]/, '[x]') }, false),
      });
  };
  const changeDue = async (task, d) => {
    const res = await setDue(task, d);
    if (!res) toast("Couldn't update that note");
  };
  const openNote = (task) => navTransition('open', () => nav(`/note/${task.note.id}`, { state: { note: task.note } }));
  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    await addTask(t, due, notes);
    setText('');
    setDueNew(null);
    inputRef.current?.focus();
  };

  const header = (label, count, color) => (
    <Typography variant="subtitle2" sx={{ px: 1.5, pt: 2.5, pb: 0.5, fontWeight: 600, color: color || 'text.secondary', display: 'flex', gap: 1 }}>
      {label}
      <Box component="span" sx={{ color: 'text.disabled', fontWeight: 500 }}>
        {count}
      </Box>
    </Typography>
  );

  return (
    <>
      <TopBar title="Tasks" />
      <Box sx={{ px: { xs: 1, sm: 2 }, pt: 1, pb: 12, maxWidth: 760, mx: 'auto' }}>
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
            placeholder="Add a task"
            sx={{ flex: 1, fontSize: 16, py: 0.75 }}
            inputProps={{ 'aria-label': 'New task', enterKeyHint: 'done' }}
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
            <Tooltip title="Due date">
              <IconButton aria-label="Due date" onClick={() => pickDate(null, setDueNew)}>
                <EventOutlined />
              </IconButton>
            </Tooltip>
          )}
          {text.trim() && (
            <IconButton type="submit" aria-label="Add task" sx={{ color: 'accent.contrastText', bgcolor: 'accent.main', '&:hover': { bgcolor: 'accent.dark' }, width: 40, height: 40 }}>
              <AddRounded />
            </IconButton>
          )}
        </Paper>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 2, pt: 1 }}>
          New tasks go to your &quot;Tasks&quot; note. Every checklist item in your notes shows up here.
        </Typography>

        {notes && !tasks.length && (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', mt: 10, px: 4, color: 'text.secondary' }} spacing={1.5}>
            <TaskAltRounded sx={{ fontSize: 72, color: 'text.disabled' }} />
            <Typography variant="h6" color="text.primary">
              No tasks yet
            </Typography>
            <Typography variant="body2">Add one above, or start a checklist in any note. Add a date to an item with 📅 2026-12-24.</Typography>
          </Stack>
        )}

        {groups.map((g) => (
          <Box key={g.k} component="section" aria-label={g.label}>
            {header(g.label, g.items.length, g.k === 'overdue' ? 'error.main' : g.k === 'today' ? 'text.primary' : undefined)}
            {g.items.map((t) => (
              <TaskRow key={t.key} task={t} onToggle={toggle} onOpen={openNote} onDue={changeDue} leaving={!!leaving[t.key]} />
            ))}
          </Box>
        ))}

        {done.length > 0 && (
          <Box component="section" aria-label="Completed" sx={{ mt: 1 }}>
            <ButtonBase onClick={() => setShowDone(!showDone)} aria-expanded={showDone} sx={{ width: '100%', justifyContent: 'flex-start', borderRadius: '12px', pr: 1 }}>
              {header('Completed', done.length)}
              <ExpandMoreRounded sx={{ ml: 'auto', mt: 2, color: 'text.secondary', transition: 'transform .2s', transform: showDone ? 'rotate(180deg)' : 'none' }} />
            </ButtonBase>
            <Collapse in={showDone} unmountOnExit>
              {done
                .slice()
                .sort((a, b) => (b.note.updated_at || '').localeCompare(a.note.updated_at || ''))
                .slice(0, 200)
                .map((t) => (
                  <TaskRow key={t.key} task={t} onToggle={toggle} onOpen={openNote} onDue={changeDue} />
                ))}
            </Collapse>
          </Box>
        )}
      </Box>
    </>
  );
}
