import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import Close from '@mui/icons-material/Close';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SortRounded from '@mui/icons-material/SortRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import Check from '@mui/icons-material/Check';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import DriveFileMoveOutlined from '@mui/icons-material/DriveFileMoveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { addLabel, isUnder, labelKey, LABEL_MAX, movedLabel, typedLabel } from '../notes';
import { useNotes } from '../hooks';
import { ancestorsOf, flatten, getLabelPrefs, isPinned, LABEL_COLORS, setLabelPrefs, togglePin, useLabelPrefs, useLabelTree } from '../labels';
import { keyBefore } from '../labelNow';
import { useLatest } from '../useLatest';
import { ColorDot, LabelMenu } from './LabelsSection';
import { labelNote } from './labelNote';
import LabelQuestions from './LabelQuestions';
import Toast from './Toast';
import { shownLabel, useLabelChanges } from './useLabelChanges';
import { takes, useLabelDrag } from './useLabelDrag';
import { useShell } from './shell';
import { canAnimate, chevronTransition, foldProps, showRow, toggleFold, useRowMotion } from '../motion';
import { isEnter, isEscape } from '../keys';
import { msg, num, sentences, t } from '../i18n';

const INDENT = 14; // px per level, as in the sidebar
const SORTS = [
  ['az', msg('A to Z')],
  ['used', msg('Most used')],
  ['recent', msg('Recently used')],
];

const Waiting = () => <CircularProgress size={20} color="inherit" aria-label={t('Loading')} />;

// The field a label is renamed in, instead of its row's name. It saves on Enter, with the button and when it is left.
// onSave(name, byKey) resolves once that is done, or was called off. checking: see useLabelChanges. onGone(el): the row
// gets lower, see useRowMotion.
function RenameField({ node, uses, checking, onSave, onCancel, onDelete, onGone }) {
  const [value, setValue] = useState(node.path);
  // (What is asked first takes the focus, which isn't leaving the field.)
  const busy = useRef(false);
  const during = async (act) => {
    busy.current = true;
    await act();
    busy.current = false;
  };
  const save = (byKey) => {
    const name = addLabel([], typedLabel(value))[0];
    if (busy.current) return;
    if (!name || name === node.path || value === node.path) onCancel(byKey);
    else during(() => onSave(name, byKey));
  };
  // Its buttons keep it open, and so does a question about another label, which has the focus for a moment.
  const leaves = (field, to) => !to?.closest?.('[data-label-action]') && (!to || to.closest('.MuiModal-root') === field.closest('.MuiModal-root'));
  const named = (labels) => labels.some((label) => isUnder(label, node.path));
  const note =
    labelNote(value) ||
    sentences(
      uses && named(uses.notebooks.map((n) => n.label)) && t('The public notebook moves along and keeps its address.'),
      uses && uses.apps.some((a) => named(a.labels)) && t('AI apps limited to this label keep seeing its notes.'),
    );
  const noteId = useId();
  const noteRef = useRef(null);
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    return () => onGone(el);
  }, [onGone]);
  return (
    <>
      <Box ref={box} sx={{ flex: 1, minWidth: 0, ml: 1, py: 0.5 }}>
        <InputBase
          autoFocus
          fullWidth
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (isEnter(e)) save(true);
            if (isEscape(e)) {
              e.stopPropagation();
              if (!busy.current) onCancel(true);
            }
          }}
          onBlur={(e) => leaves(e.target, e.relatedTarget) && save(false)}
          sx={{ borderBottom: 2, borderColor: 'primary.main' }}
          inputProps={{ 'aria-label': t('Rename {name}', { name: node.path }), 'aria-describedby': noteId, maxLength: LABEL_MAX, readOnly: checking }}
        />
      </Box>
      <Tooltip title={t('Delete label')}>
        <IconButton data-label-action aria-label={t('Delete {name}', { name: node.path })} onMouseDown={(e) => e.preventDefault()} onClick={() => during(onDelete)}>
          <DeleteOutlined />
        </IconButton>
      </Tooltip>
      <IconButton data-label-action aria-label={t('Save label')} onClick={() => save(true)} sx={{ color: 'primary.dark' }}>
        {checking ? <Waiting /> : <Check />}
      </IconButton>
      {/* On a line of its own, under the name: the buttons stay beside the field. */}
      <Collapse in={!!note} appear sx={{ flexBasis: '100%' }} onEntered={() => noteRef.current?.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' })}>
        <Typography ref={noteRef} id={noteId} aria-live="polite" variant="caption" color="textSecondary" sx={{ display: 'block', pl: '68px', pr: 1.5, pb: 1, scrollMargin: '16px' }}>
          {note}
        </Typography>
      </Collapse>
    </>
  );
}

// What letting go on a row does. It lies over the number and the menu, which are of no use now. Beside a long name there
// is no room for it: then the name wraps, out of sight, and the hint is in its place.
function DropHint({ label, left }) {
  const item = { height: '100%', px: 1, display: 'flex', alignItems: 'center' };
  return (
    <Box sx={{ position: 'absolute', inset: `0 0 0 ${left}px`, pr: 1, borderRadius: '0 24px 24px 0', overflow: 'hidden', display: 'flex', flexFlow: 'row-reverse wrap', justifyContent: 'flex-end', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', pointerEvents: 'none' }}>
      <Box sx={{ ...item, maxWidth: '100%' }}>
        <Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.3, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {t('Move into {label}', { label })}
        </Typography>
      </Box>
      <Box aria-hidden sx={{ ...item, flexGrow: 1, whiteSpace: 'nowrap' }}>
        {label}
      </Box>
    </Box>
  );
}

// focused: the row the focus comes (back) to, after its label was changed with the keyboard. drag: see useLabelDrag.
function Row({ node, field, focused, checking, open, onToggle, onEdit, onMenu, drag }) {
  const colors = useLabelPrefs('colors');
  const pinned = isPinned(node.path, useLabelPrefs('pinned'));
  const color = LABEL_COLORS[colors[node.key]] || null;
  const over = drag.over === node.key;
  const name = useRef(null);
  useEffect(() => {
    const el = name.current;
    if (!focused || !el) return;
    el.focus({ preventScroll: true });
    showRow(el);
  }, [focused]);
  return (
    <Box
      component="li"
      {...foldProps(node.key)}
      data-drop={node.key}
      sx={{
        position: 'relative',
        listStyle: 'none',
        display: 'flex',
        flexWrap: field ? 'wrap' : 'nowrap',
        alignItems: 'center',
        minHeight: 48,
        pl: 0.5 + node.depth * (INDENT / 8),
        pr: 0.5,
        borderRadius: '24px',
        outline: over ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        bgcolor: over ? 'primaryContainer.main' : 'transparent',
        opacity: drag.held?.key === node.key ? 0.5 : 1,
        '&:hover .drag-handle': { opacity: 1 },
      }}
    >
      {/* Thin guide lines, as in the sidebar. */}
      {Array.from({ length: node.depth }, (_, d) => (
        <Box key={d} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: 4 + 16 + d * INDENT, width: '1px', bgcolor: 'divider' }} />
      ))}
      <Box sx={{ width: 32, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
        {node.children.length > 0 && (
          <IconButton size="small" aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: node.leaf })} aria-expanded={open} onClick={() => onToggle(node)} sx={{ minWidth: 32, minHeight: 32, color: 'text.secondary' }}>
            <ChevronRight sx={{ fontSize: 20, transform: open ? 'rotate(90deg)' : 'none', transition: chevronTransition }} />
          </IconButton>
        )}
      </Box>
      <Box
        className="drag-handle"
        draggable={!field}
        title={t('Drag onto another label to nest it')}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('application/x-notes-label', node.path); // (not as text: a field would take that)
          const li = e.currentTarget.closest('li');
          if (li) e.dataTransfer.setDragImage(li, 24, 24);
          drag.start(node);
        }}
        sx={{ width: 28, flexShrink: 0, alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: field ? 'auto' : 'grab', color: color || 'text.secondary' }}
      >
        {color ? <ColorDot color={color} size={12} /> : <LabelOutlined sx={{ fontSize: 20 }} />}
      </Box>
      {field || (
        <>
          <ButtonBase
            ref={name}
            onClick={() => onEdit(node.key)}
            aria-label={t('Label {name}, rename', { name: node.path })}
            sx={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'flex-start', textAlign: 'left', borderRadius: '8px', px: 1, gap: 1, scrollMargin: '72px 0 16px', '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-2px' } }}
          >
            <Typography component="span" sx={{ flex: 1, minWidth: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere', lineHeight: 1.3 }}>
              {node.leaf}
            </Typography>
            {pinned && <PushPin aria-label={t('Pinned', { ctx: 'label' })} sx={{ fontSize: 16, color: 'primary.dark', flexShrink: 0 }} />}
            {node.total > 0 && (
              <Typography component="span" variant="caption" color="textSecondary" sx={{ flexShrink: 0, minWidth: 16, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                {num(node.total)}
              </Typography>
            )}
          </ButtonBase>
          <IconButton aria-label={t('More for {name}', { name: node.path })} aria-haspopup="menu" onClick={(e) => onMenu(node, e.currentTarget)} sx={{ color: 'text.secondary' }}>
            {checking ? <Waiting /> : <MoreVert />}
          </IconButton>
        </>
      )}
      {over && <DropHint label={node.leaf} left={4 + node.depth * INDENT + 32 + 28} />}
    </Box>
  );
}

// Renaming, pinning, colouring, moving and deleting one label: one menu for all rows. at: { node, el, colors }.
function RowMenu({ at, onClose, onEdit, onMove, onDelete, onColors }) {
  const pins = useLabelPrefs('pinned');
  // Closing, it keeps the words it had.
  const [node, setNode] = useState(null);
  if (at && at.node !== node) setNode(at.node);
  const pinned = !!node && isPinned(node.path, pins);
  const item = (Icon, text, act, sx) => (
    <MenuItem
      onClick={() => {
        onClose();
        act(node);
      }}
      sx={sx}
    >
      <ListItemIcon sx={sx && { color: 'inherit' }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      {text}
    </MenuItem>
  );
  return (
    <>
      <Menu anchorEl={at?.el} open={!!at && !at.colors} onClose={onClose} slotProps={{ list: { dense: true, 'aria-label': node ? t('Options for {label}', { label: shownLabel(node.path) }) : undefined } }}>
        {item(EditOutlined, t('Rename'), (n) => onEdit(n.key))}
        {item(pinned ? PushPin : PushPinOutlined, pinned ? t('Unpin from sidebar') : t('Pin to sidebar'), (n) => togglePin(n.path))}
        {item(PaletteOutlined, t('Colour'), () => onColors(at))}
        {item(DriveFileMoveOutlined, t('Move to…'), onMove)}
        <Divider />
        {item(DeleteOutlined, t('Delete'), onDelete, { color: 'error.main' })}
      </Menu>
      <LabelMenu anchor={at?.colors ? at.el : null} path={node?.path} onClose={onClose} colorsOnly />
    </>
  );
}

// Pick a new parent for a label: the touch-friendly way to nest or un-nest.
function MoveDialog({ node, rows, onClose, onMove }) {
  const [q, setQ] = useState('');
  if (!node) return null;
  const targets = rows.filter((r) => r.key !== node.key && !r.key.startsWith(`${node.key}/`) && r.key !== node.parent?.key);
  const shown = targets.filter((r) => r.path.toLowerCase().includes(q.trim().toLowerCase()));
  const go = (parent) => {
    onClose();
    onMove(node, parent);
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{t('Move "{name}"', { name: node.leaf })}</DialogTitle>
      <DialogContent sx={{ px: 1.5, pb: 0 }}>
        {targets.length > 8 && <TextField size="small" fullWidth placeholder={t('Find a label')} value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 1, px: 1 }} slotProps={{ htmlInput: { 'aria-label': t('Find a label') } }} />}
        <List dense>
          {node.depth > 0 && (
            <ListItemButton onClick={() => go(null)} sx={{ borderRadius: '12px' }}>
              <ListItemText primary={t('Top level')} secondary={t('Not nested in another label')} />
            </ListItemButton>
          )}
          {shown.map((r) => (
            <ListItemButton key={r.key} onClick={() => go(r)} sx={{ borderRadius: '12px' }}>
              <ListItemText primary={shownLabel(r.path)} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
      </DialogActions>
    </Dialog>
  );
}

function EditLabels({ full, titleId, changes, say, onClose }) {
  const notes = useNotes();
  const sort = useLabelPrefs('sort');
  const tree = useLabelTree(notes);
  const [closed, setClosed] = useState(() => new Set());
  // (A label that was just renamed is still as open or closed as it was.)
  const isOpen = (n) => !closed.has(n.key) && !closed.has(keyBefore(n.key));
  const rows = flatten(tree.roots, sort, isOpen);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null); // the key of the label being renamed
  const [focus, setFocus] = useState(null);
  const [menu, setMenu] = useState(null);
  const [moving, setMoving] = useState(null);
  const [sortMenu, setSortMenu] = useState(null);
  const list = useRef(null);
  const rowGone = useRowMotion(list, keyBefore);

  const toggle = (n) => {
    const opening = !isOpen(n);
    toggleFold(n.key, opening, () =>
      setClosed((s) => {
        const others = [...s].filter((k) => k !== n.key && k !== keyBefore(n.key));
        return new Set(opening ? others : [...others, n.key]);
      }),
    );
  };
  // Shows a label's row, whatever it is in, with the focus if the person got there with it.
  const reveal = (path, focused) => {
    setClosed((s) => new Set([...s].filter((k) => !ancestorsOf(labelKey(path)).includes(k))));
    if (focused) setFocus(labelKey(path));
  };
  const edit = (key) => {
    setFocus(null);
    setEditing(key);
  };
  const cancel = (node, byKey) => {
    setEditing(null);
    if (byKey) setFocus(node.key);
  };
  // Closes the field of a label that was changed, and says whether the focus can go to a row: by now the person may be
  // typing in the field of another one, or a new label.
  const close = (node) => {
    setEditing((key) => (key === node.key ? null : key));
    const at = document.activeElement;
    return !at?.matches('input[type=text]') || at.closest('[data-fold]')?.dataset.fold === node.key;
  };
  const move = async (node, to, text, focused) => {
    setFocus(null);
    const path = await changes.move(node.path, to, text);
    if (path) setClosed((s) => new Set([...s].map((k) => labelKey(movedLabel(k, node.path, path)))));
    reveal(path || node.path, close(node) && focused);
  };
  const moveInto = (node, parent, focused) =>
    move(node, parent ? `${parent.path}/${node.leaf}` : node.leaf, parent ? t('Moved into {label}', { label: shownLabel(parent.path) }) : t('Moved to the top level'), focused);
  const drag = useLabelDrag((node, key) => moveInto(node, tree.byKey.get(key)));
  const toTop = !!drag.held && takes(drag.held, '');
  const remove = async (node) => {
    const i = rows.findIndex((n) => n.key === node.key);
    const next = node.children.length ? node : rows[i + 1] || rows[i - 1];
    if ((await changes.remove(node)) && close(node)) setFocus(next?.key);
  };
  const create = () => {
    const path = addLabel([], typedLabel(name))[0];
    if (!path) return;
    const had = tree.byKey.get(labelKey(path));
    if (!had) setLabelPrefs({ extra: addLabel(getLabelPrefs().extra, path) });
    setName('');
    reveal(path);
    say(had ? t('You already have the label {label}', { label: shownLabel(had.path) }) : t('Created {label}', { label: shownLabel(path) }));
  };

  const sortName = t(SORTS.find(([v]) => v === sort)[1]);
  const sortButton = (
    <Button
      color="inherit"
      size="small"
      startIcon={<SortRounded />}
      onClick={(e) => setSortMenu(e.currentTarget)}
      aria-haspopup="menu"
      aria-label={t('Sort labels, now {order}', { order: sortName })}
      sx={{ minHeight: 40, px: 1.5, fontWeight: 500 }}
    >
      {sortName}
    </Button>
  );
  return (
    <>
      {full ? (
        <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)' }}>
          <Toolbar>
            <IconButton edge="start" color="inherit" aria-label={t('Close')} onClick={onClose}>
              <Close />
            </IconButton>
            <Typography id={titleId} variant="h6" component="h2" sx={{ ml: 1, flex: 1 }}>
              {t('Edit labels')}
            </Typography>
            {sortButton}
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle id={titleId} sx={{ display: 'flex', alignItems: 'center', pr: 2 }}>
          <Box sx={{ flex: 1 }}>{t('Edit labels')}</Box>
          {sortButton}
        </DialogTitle>
      )}
      <Menu anchorEl={sortMenu} open={!!sortMenu} onClose={() => setSortMenu(null)} slotProps={{ list: { dense: true, 'aria-label': t('Sort labels') } }}>
        {SORTS.map(([v, l]) => (
          <MenuItem
            key={v}
            selected={sort === v}
            onClick={() => {
              setLabelPrefs({ sort: v });
              setSortMenu(null);
            }}
          >
            <ListItemIcon>{sort === v && <Check fontSize="small" />}</ListItemIcon>
            {t(l)}
          </MenuItem>
        ))}
      </Menu>
      <Box sx={{ position: 'relative', px: 2, pt: full ? 2 : 0, pb: 1 }}>
        {/* While a nested label is held, the way out of the others takes the place of the field for a new one: nothing moves. */}
        {toTop && (
          <Box
            data-drop=""
            className="anim-fade-in"
            sx={{ position: 'absolute', zIndex: 1, inset: full ? '16px 16px 8px' : '0 16px 8px', borderRadius: '24px', border: '2px dashed', borderColor: drag.over === '' ? 'primary.main' : 'divider', bgcolor: drag.over === '' ? 'primaryContainer.main' : 'transparent', color: drag.over === '' ? 'primaryContainer.contrastText' : 'text.secondary', display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2, textAlign: 'center', typography: 'body2' }}
          >
            {t('Drop here to move to the top level')}
          </Box>
        )}
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
          sx={{ visibility: toTop ? 'hidden' : 'visible', display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 0.5, height: 48, borderRadius: '24px', bgcolor: 'surface.search', '&:focus-within': { outline: '2px solid', outlineColor: 'primary.main' } }}
        >
          <AddRounded sx={{ color: 'text.secondary' }} />
          <InputBase
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('New label')}
            sx={{ flex: 1 }}
            inputProps={{ 'aria-label': t('New label name'), 'aria-describedby': `${titleId}-new`, enterKeyHint: 'done', maxLength: LABEL_MAX }}
          />
          {name.trim() && (
            <Button type="submit" variant="contained" size="small" sx={{ minHeight: 36 }}>
              {t('Create')}
            </Button>
          )}
        </Box>
        <Typography id={`${titleId}-new`} aria-live="polite" variant="caption" color="textSecondary" sx={{ visibility: toTop ? 'hidden' : 'visible', display: 'block', px: 1.5, pt: 0.75 }}>
          {labelNote(name) || t('Type "/" to nest, for example Work/Projects.')}
        </Typography>
      </Box>
      <Box component="ul" ref={list} sx={{ m: 0, px: 1, pb: 2 }}>
        {rows.map((n) => (
          <Row
            key={n.key}
            node={n}
            focused={focus === n.key}
            checking={changes.checking === n.key}
            open={isOpen(n)}
            onToggle={toggle}
            onEdit={edit}
            onMenu={(node, el) => setMenu({ node, el })}
            drag={drag}
            field={
              editing === n.key && (
                <RenameField
                  node={n}
                  uses={changes.uses}
                  checking={changes.checking === n.key}
                  onSave={(to, byKey) => move(n, to, t('Label renamed'), byKey)}
                  onCancel={(byKey) => cancel(n, byKey)}
                  onDelete={() => remove(n)}
                  onGone={rowGone}
                />
              )
            }
          />
        ))}
        {!rows.length && (
          <Typography component="li" color="textSecondary" sx={{ px: 2, py: 3, textAlign: 'center', listStyle: 'none' }}>
            {t('No labels yet. Type a name above to create one.')}
          </Typography>
        )}
      </Box>
      {!full && (
        <DialogActions>
          <Typography variant="caption" color="textSecondary" sx={{ flex: 1, px: 1.5 }}>
            {t('Tap a name to rename it. Drag a label onto another to nest it.')}
          </Typography>
          <Button onClick={onClose}>{t('Done')}</Button>
        </DialogActions>
      )}
      <RowMenu at={menu} onClose={() => setMenu(null)} onEdit={edit} onMove={setMoving} onDelete={remove} onColors={(at) => setMenu({ ...at, colors: true })} />
      <MoveDialog key={moving?.key} node={moving} rows={flatten(tree.roots, sort)} onClose={() => setMoving(null)} onMove={(node, parent) => moveInto(node, parent, true)} />
    </>
  );
}

export default function EditLabelsDialog({ open, onClose }) {
  const full = useMediaQuery('(max-width:599px)');
  const titleId = useId();
  const { toast } = useShell();
  // What was done is said here, where Undo is within reach of the keyboard, and goes on in the page when this closes.
  const [message, setMessage] = useState(null);
  const showing = useLatest(open);
  const say = (text, action) => (showing.current ? setMessage({ text, action, key: Date.now() }) : toast(text, action));
  const close = () => {
    if (message) toast(message.text, message.action, true);
    setMessage(null);
    onClose();
  };
  const changes = useLabelChanges(open, say);
  return (
    <>
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="sm"
        fullScreen={full}
        aria-labelledby={titleId}
        slotProps={{ paper: { sx: (t) => ({ bgcolor: full ? 'background.default' : 'background.paper', backgroundImage: 'none', ...(full ? {} : { borderRadius: '28px' }), ...(t.palette.mode === 'dark' && !full ? { bgcolor: '#262626' } : {}) }) } }}
      >
        <EditLabels full={full} titleId={titleId} changes={changes} say={say} onClose={close} />
        <Toast msg={message} onClose={() => setMessage(null)} />
      </Dialog>
      {/* Beside the dialog, not in it: leaving a field with Done can close it before what is asked shows. */}
      <LabelQuestions question={changes.question} />
    </>
  );
}
