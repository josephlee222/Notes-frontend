import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Badge,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputBase,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutlined';
import FormatBold from '@mui/icons-material/FormatBold';
import FormatItalic from '@mui/icons-material/FormatItalic';
import Title from '@mui/icons-material/Title';
import FormatListBulleted from '@mui/icons-material/FormatListBulleted';
import FormatListNumbered from '@mui/icons-material/FormatListNumbered';
import FormatIndentDecrease from '@mui/icons-material/FormatIndentDecrease';
import FormatIndentIncrease from '@mui/icons-material/FormatIndentIncrease';
import StrikethroughS from '@mui/icons-material/StrikethroughS';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import Code from '@mui/icons-material/Code';
import FormatQuote from '@mui/icons-material/FormatQuote';
import LinkIcon from '@mui/icons-material/Link';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { Alert, Chip, Divider, ListItemIcon, Menu, MenuItem, Skeleton } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { HistoryDialog, LabelsDialog, ShareDialog } from '../components/NoteDialogs';
import { changeNote, noteNow } from '../db';
import TopBar from '../components/TopBar';
import Markdown from '../components/Markdown';
import { aboveText, deleteNote, fitTitle, restoreNote, TITLE_MAX, updateNote, updateNotes } from '../notes';
import { closeReminder } from '../reminderActions';
import { MountOnOpen, noteVtProps, SPLIT_QUERY, useAfterTransition, useEnterClass, useMotionNav, useTransitionHold } from '../motion';
import { darken, lighten, alpha, useTheme } from '@mui/material/styles';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import { Avatar, AvatarGroup } from '@mui/material';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import BrushOutlined from '@mui/icons-material/BrushOutlined';
import { createNote, NOTE_COLORS, noteColor } from '../notes';
import { ColorDialog } from '../components/MediaDialogs';
import { finder } from '../fold';
import { dateTime } from '../format';
import { commas, listOf, num, sentences, t, tn } from '../i18n';
import { isComposing, isEnter, isEscape, letterOf } from '../keys';
import { MOD } from '../shortcuts';
import LockGate, { GATE_TITLE } from '../components/LockGate';
import { SetPinDialog } from '../components/LockSettings';
import { getDek, hasOldPin, hasPin, lockKind } from '../lock';
import { lockNote, unlockNote } from '../lockedNotes';
import { isLocked } from '../lockedText';
import { useAuth } from '../AuthContext';
import { moduleOn } from '../modules/state';
import { CustomIcon, noteMenuItems } from '../modules/custom/info';
import { useCodeRenderers } from '../modules/custom/useModuleBlocks';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { useContentModules } from '../modules/content';
import { useNotes, useOnline, useUnreachable } from '../hooks';
import { afterModals } from '../backstack';
import { useContained, usePane } from '../components/pane';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import Link from '@mui/icons-material/Link';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import TableEditor from '../components/TableEditor';
import { findTableAt, insertTable, replaceTable } from '../components/markdownTables';
import { Api } from '../api';
import { loadMakeFile, useShell } from '../components/shell';
import { sync } from '../sync';
import { initials } from '../people';
import { getPref, usePref } from '../prefs';
import MarkdownField, { CursorLayer } from '../components/MarkdownField';
import GrowTextarea from '../components/GrowTextarea';
import { GROW_SX } from '../components/growSx';
import { isChecklist, itemForLine } from '../components/checklist';
import TemplateStarter from '../components/TemplateStarter';
import { AttachmentStrip } from '../components/Attachment';
import UploadProgress from '../uploads/UploadProgress';
import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import { colorOf, useLabelPrefs } from '../labels';
import { ColorDot } from '../components/LabelsSection';
import Page from '../components/Page';
import { useNoteDoc } from './note/useNoteDoc';
import { useNoteFiles } from './note/useNoteFiles';
import { useShowText } from './note/useShowText';
import { useRichState } from './note/useRichState';
import { useRang, useRepeatLabel } from './note/rang';
import EditorFooter from './note/EditorFooter';
import { useLiveSession } from './note/useLiveSession';
import { keepKeys, keepKeysFor, keysFor } from './note/keepKeys';
import { endSpacesLeftOut, withEndSpaces } from './note/endSpaces';
import { useSourceEdit } from './note/sourceEdit';
import { takesFiles } from '../editor/clipboard/takesFiles';
import { linkAt, picksOnEnter, withLink } from '../editor/linkPicker';
import { useLatest, useWindowListener } from '../useLatest';
import LinkDialog from '../components/LinkDialog';
import TextFieldsRounded from '@mui/icons-material/TextFieldsRounded';
import DataObjectRounded from '@mui/icons-material/DataObjectRounded';
import { lazyDialog } from '../lazyDialog';
import { lazyPart } from '../lazyPart';
import ErrorBoundary, { DialogBoundary, Trouble } from '../components/ErrorBoundary';
import { atEnd } from '../components/edges';
import RepeatMark from '../components/RepeatMark';

// The Comments module's panel is its own chunk, fetched ahead once a note can have comments (see canComment).
const CommentsPanel = lazyDialog(() => import('../modules/comments/CommentsPanel'));
// Side panels and menu actions of custom modules (src/modules/custom), fetched when one is used.
const ModulePanel = lazyDialog(() => import('../modules/custom/ModulePanel'));
const ModuleAction = lazyDialog(() => import('../modules/custom/ModuleAction'));
// Fetched when the menu it is in opens, so that it is there within the tap: only then does an iPhone bring up its keyboard.
const FindBar = lazyDialog(() => import('./note/find/FindBar'));
// Has the rules of reminders that repeat with it. (Fetched ahead: the first tap would wait a third of a second.)
const ReminderDialog = lazyDialog(() => import('../components/ReminderDialog'));
ReminderDialog.preload().catch(() => {});
// The + button's menu, fetched ahead so that it opens at once.
const InsertSheet = lazyDialog(() => import('../components/InsertSheet'));
InsertSheet.preload().catch(() => {});

// The rich text editor (TipTap) is its own chunk, fetched when a note opens in it; with the editor
// chosen in Settings it starts loading as soon as this page does. (Once it is there it is drawn at once: a checklist can go
// over to it while someone is typing.)
const WysiwygEditor = lazyPart(() => import('../editor/WysiwygEditor'));
if (getPref('editor') === 'rich') WysiwygEditor.preload().catch(() => {});
// So is the checklist editor. It is fetched at once: pressing Checklist while writing draws it within that tap, which is what
// keeps a phone's keyboard open.
const ChecklistEditor = lazyPart(() => import('../components/ChecklistEditor'));
const TrashedNote = lazyPart(() => import('./notes/TrashedNote'));
ChecklistEditor.preload().catch(() => {});
// The bar about a reminder that rang has the rules of those that repeat with it. (Here in time to be drawn with the note.)
const ReminderBar = lazyPart(() => import('./note/ReminderBar'));
ReminderBar.preload().catch(() => {});
// The bubble at the link that the caret is in, fetched when the first link is touched.
const LinkBubble = lazyPart(() => import('./note/LinkBubble'));
// Very long notes open in the Markdown editor, which stays quick at any length.
const RICH_MAX = 200000;
// The module side panel open beside the note (its key in noteMenuItems): it stays open as you go from note to
// note, each of which mounts this page anew.
const besideNote = { panel: null };
// The Markdown field's last selection, kept for inserts after it loses focus.
const keep = (ref, sel) => {
  ref.current = sel;
};
// The title, and what shows other people's carets over it.
const TITLE_SX = { fontSize: '1.5rem', fontWeight: 600, lineHeight: 1.3, fontFamily: 'inherit', overflowWrap: 'anywhere' };
const LINE_BLOCKS = { '## ': ['heading', 2], '- ': ['bulletList'], '- [ ] ': ['taskList'], '1. ': ['orderedList'], '> ': ['blockquote'] };

// Lower-case text per note object (notes are replaced, never edited in place), for backlink search.
const lowered = new WeakMap();
const lowerContent = (n) => {
  let c = lowered.get(n);
  if (c === undefined) lowered.set(n, (c = n.content.toLowerCase()));
  return c;
};

// Any comments, also resolved ones. (A copy of a note from before comment_total has only the other number.)
const hasComments = (n) => (n.comment_total ?? n.comment_count) > 0;

// What locking a shared note takes away: { names, count, link }, as toggleLock finds them.
function lockEnds({ names, count, link }) {
  if (names.length) {
    const who = listOf(names);
    return link ? t('Locking removes {names} and the public link.', { names: who }) : t('Locking removes {names}.', { names: who });
  }
  if (!count) return t('Locking removes the public link.');
  return link
    ? tn(count, "Locking removes the {n} person it's shared with and the public link.", "Locking removes the {n} people it's shared with and the public link.")
    : tn(count, "Locking removes the {n} person it's shared with.", "Locking removes the {n} people it's shared with.");
}

export default function Editor() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const { toast, makeFile, closeViews, trouble: syncTrouble } = useShell();
  const labelColors = useLabelPrefs('colors');
  const [initial] = useState(() => noteNow(id));
  const showRef = useRef(null);
  const pane = usePane();
  // The note can't be written in any more: go on in the copy that has what was typed. Someone who already left the
  // note stays where they are.
  const onCopy = (copy, from, open) => {
    const title = from.title || t('Untitled');
    const go = (opts) => nav(`/note/${copy}${pane ? location.search : ''}`, opts);
    toast(t("You can't edit “{title}” any more. What you wrote is in a copy of your own.", { title }), open ? undefined : { label: t('Open'), onClick: () => go() });
    if (!open) return;
    const el = textRef.current;
    const caret = richEd()?.hasFocus() ? richEd().selection() : el && el === document.activeElement ? [el.selectionStart, el.selectionEnd] : null;
    if (caret) keepKeysFor(copy);
    go({ replace: true, state: { caret } });
  };
  const doc = useNoteDoc(id, initial, { toast, showRef, isNew: !!loc.state?.isNew, onCopy });
  const { note, setNote, missing, unsaved, title, content, unlocked, setUnlocked, decrypted, latest, liveRef, flush, change, put } = doc;
  const shut = !!note?.locked && (!unlocked || !decrypted);
  useEffect(() => {
    if (shut) closeViews();
  }, [shut, closeViews]);
  const [mdStyling] = usePref('mdStyling');
  // Rich text (the default) or Markdown (Settings › Editor); the note menu switches one note to the other.
  const [editorPref] = usePref('editor');
  const [flipped, setFlipped] = useState(false);
  const richRef = useRef(null);
  const [richEditor, setRichEditor] = useState(null);
  // False while the page transition that opened the note runs: work for below the first screen waits.
  const settled = useAfterTransition();
  const [tooBig, setTooBig] = useState(false);
  if (!tooBig && content.length > RICH_MAX) setTooBig(true);
  const readOnly = note?.permission === 'view';
  const loaded = !!note;
  const wasReadOnly = useRef(null);
  useEffect(() => {
    if (!loaded) return;
    if (wasReadOnly.current === false && readOnly) toast(t('This note is view only now'));
    wasReadOnly.current = readOnly;
  }, [loaded, readOnly, toast]);
  // View-only notes always show in the rich editor, read-only (there is no typing to keep quick).
  const rich = readOnly || ((editorPref === 'rich') !== flipped && !tooBig);
  const richOn = useLatest(rich);
  // The rich editor once it's loaded and showing this note, else null.
  const richEd = useCallback(() => (richOn.current && richRef.current?.editor ? richRef.current : null), [richOn]);
  const richState = useRichState(rich ? richEditor : null, richEd);
  const isOn = (name) => rich && richState.has(name);
  // The caret is in a table: its cells hold lines of text, so lists, headings and the like are off there.
  const inTable = isOn('table');
  // What the rich editor couldn't write as it shows (its onTrouble), told above the text.
  const [trouble, setTrouble] = useState(null);
  // A checklist stays in the text editor: it was asked for there, or it became one, by whoever's hand, while the caret is in
  // the text. Going over to the checklist then would take the text from under the caret; it opens as one the next time.
  const [textMode, setTextMode] = useState(false);
  // Switching between rich text and the Markdown source keeps the caret at the same place in the text. So does going on
  // in a copy (onCopy), and what was typed while a new note opened.
  const [keysWait] = useState(() => !!keysFor(id));
  const carry = useRef(loc.state?.caret || (keysWait && [0, 0]));
  const typedAhead = useRef(null); // see keepKeys
  // Someone else put a line or a picture in the checklist being written in: the text goes on where the caret was.
  const onListGone = useCallback(
    (sel) => {
      const c = latest.current.content;
      // (The rich editor leaves a space at the end of a line out as it reads it.)
      const space = richOn.current && c[sel[0] - 1] === ' ' && /^(\n|$)/.test(c.slice(sel[0]));
      carry.current = sel;
      typedAhead.current = keepKeys(space ? ' ' : '');
      setTextMode(true);
    },
    [latest, richOn, setTextMode],
  );
  // The caret in the rich editor as another one takes over, along with the space typed just before it (see endSpaces.js).
  const leaveRich = () => {
    const rd = richEd();
    const sel = rd.selection();
    const [text, at] = (sel && withEndSpaces(latest.current.content, sel[0], rd.textBefore())) || [];
    if (!at) return sel;
    change({ content: text });
    return [at, at];
  };
  // Where the caret went without the page and the focus going there, as it wasn't on the screen before either: the end of a long
  // note that is only read, say.
  const unseen = useRef(null);
  const switchSource = () => {
    const el = textRef.current;
    const inField = el && (el === document.activeElement || !selRef.current);
    const seen = richEd()?.inSight();
    const sel = (carry.current = richEd() ? leaveRich() : inField ? [el.selectionStart, el.selectionEnd] : selRef.current);
    unseen.current = (seen ?? `${sel}` !== `${unseen.current}`) ? null : sel;
    doc.catchUp();
    setSuggest(null);
    setTrouble(null);
    setFlipped((f) => !f);
  };
  const [linkEdit, setLinkEdit] = useState(null);
  const linkFrom = useRef(null); // what had the focus before its window
  const openLink = (begin) => {
    const rd = richEd();
    if (!rd) return insert('[', '](https://)', t('link text'));
    const link = rd.link(begin);
    const ed = rd.editor;
    linkFrom.current = document.activeElement;
    setLinkEdit({ href: link?.href || ed.getAttributes('link').href || '', hasText: !!link || !ed.state.selection.empty, begin: link?.from });
  };
  // (An open window takes the focus back, so it closes first: then the text gets it, and phones keep the keyboard up. Not from
  // the window itself: the text is longer than the screen, and browsers go to its beginning for that.)
  const closeLink = () => {
    flushSync(() => setLinkEdit(null));
    linkFrom.current.focus({ preventScroll: true });
  };
  const saveLink = (link) => {
    closeLink();
    richEd()?.command('link', link, linkEdit.begin);
  };
  // (Drawn once it is here, not in a Suspense: React would keep it back for a moment.)
  const [linksOn, setLinksOn] = useState(false);
  const linkTapped = useRef(null); // the <a>, which says more than the caret where two links touch
  const bringLinks = useCallback(() => LinkBubble.preload().then(() => setLinksOn(true), () => {}), []);
  const atLink = isOn('link');
  useEffect(() => {
    if (atLink) bringLinks();
  }, [atLink, bringLinks]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lockWarning, setLockWarning] = useState(null);
  const closeLockWarning = () => setLockWarning((w) => ({ ...w, open: false }));
  const lockConfirmed = useRef(false);
  const [menuEl, setMenuEl] = useState(null);
  const [finding, setFinding] = useState(null); // { open, words }: see FindBar
  // What custom modules add to the menu, as it was when the menu opened: nothing moves under the pointer
  // while it shows. The panel and action that run are kept by their key (see noteMenuItems).
  const [menuModules, setMenuModules] = useState([]);
  const [modulePanel, setModulePanel] = useState(besideNote.panel);
  const [moduleAction, setModuleAction] = useState(null);
  const [dialog, setDialog] = useState((besideNote.panel && 'module') || null);
  const theme = useTheme();
  const { user } = useAuth();
  const graphOn = moduleOn(user, 'graph');
  const templatesOn = moduleOn(user, 'templates');
  const commentsOn = moduleOn(user, 'comments');
  const remindersOn = moduleOn(user, 'reminders');
  // Locked notes off stops locking new notes; a locked note can still be opened and unlocked (core).
  const lockOn = moduleOn(user, 'lock');
  const renderers = useCodeRenderers();
  // Files and recordings: their insert actions go while the module is off (content.js).
  const contentOn = useContentModules();
  const textRef = useRef(null);
  const titleRef = useRef(null);
  const listRef = useRef(null);
  const selRef = useRef(null);
  const listWords = useRef(''); // selected in a checklist
  const findRefs = useMemo(() => ({ richRef, textRef, listRef, selRef }), []);
  const fileRef = useRef(null);
  const attachRef = useRef(null);
  const others = useNotes();
  const online = useOnline();
  const [commentQuote, setCommentQuote] = useState(null);
  const sideComments = useMediaQuery(SPLIT_QUERY);
  const besides = sideComments && dialog === 'module' ? modulePanel : null;
  useEffect(() => {
    besideNote.panel = besides;
  }, [besides]);
  // With the side panel open, selecting text in the note quotes it in the next comment.
  useEffect(() => {
    if (!sideComments || dialog !== 'comments') return;
    const onSel = () => {
      const r = richEd();
      const el = textRef.current;
      let t;
      if (r) {
        if (!r.hasFocus()) return;
        t = r.selectedText().trim();
      } else {
        if (!el || document.activeElement !== el) return;
        t = el.selectionEnd > el.selectionStart ? el.value.slice(el.selectionStart, el.selectionEnd).trim() : '';
      }
      setCommentQuote(t ? t.replace(/\s+/g, ' ').slice(0, 300) : null);
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [sideComments, dialog, richEd]);
  const contained = useContained();
  const motionNav = useMotionNav();
  // Back to the list: the editor shrinks into the note's card (phones) or the pane slides away.
  // (With a menu or window still on its way out, going back would only be taken for closing that one.)
  const closeNote = () => afterModals(() => motionNav.closeNote(id, location.search));
  // The body's entry animation plays when it swaps (rich text <-> Markdown source), not while
  // the whole page is arriving in a transition.
  const firstEnter = useEnterClass(true);
  const [swap, setSwap] = useState({ rich, on: false });
  if (swap.rich !== rich) setSwap({ rich, on: true });
  const enter = (cls) => (swap.on || firstEnter ? cls : undefined);
  // Wide editors (about 900px of their own, beside the list when in a pane) get more tools in the bar.
  const wideBar = useMediaQuery(pane ? '(min-width:1360px)' : '(min-width:900px)');
  const [suggest, setSuggest] = useState(null); // { query, wide, rich } while typing [[... (editor/linkPicker.js)
  const [tableEdit, setTableEdit] = useState(null);
  const [inserting, setInserting] = useState(null); // { open, el, from }: see InsertSheet
  // Focus the checklist when it appears because of the Checklist button (not when a note opens): true, or where in the
  // text ({ start, end }).
  const [clFocus, setClFocus] = useState(false);

  // Undo and redo: each of the three editors keeps its own steps, says when there are some, and starts from none.
  const [history, setHistory] = useState({});
  const onHistory = useCallback((now) => setHistory((h) => ({ of: h.of, ...now })), []);

  // Editing in the Markdown field: inserts, line marks, its keys, undo.
  const source = useSourceEdit({ fieldRef: textRef, latest, change, liveRef, selRef, onHistory });
  useShowText(showRef, { titleRef, textRef, listRef, selRef, richEd, source, onListGone });
  useEffect(() => {
    const sel = carry.current;
    if (!sel) return;
    const goOn = (put) => {
      const typed = (typedAhead.current || keysFor(id))?.();
      typedAhead.current = null;
      keepKeysFor(null, null);
      if (typed) put(typed);
    };
    if (rich) {
      if (!richEditor) return;
      carry.current = null;
      const r = richRef.current;
      const seen = sel !== unseen.current;
      r?.select(sel[0], sel[1], { focus: seen, scroll: seen });
      const space = !typedAhead.current && sel[0] === sel[1] && r && endSpacesLeftOut(latest.current.content, sel[0], r.textBefore());
      if (space) r.putSpaces(space);
      goOn((typed) => r?.insertText(typed));
      return;
    }
    carry.current = null;
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.setSelectionRange(sel[0], sel[1]);
      if (sel !== unseen.current) el.focus(); // (after that: the browser brings the caret into view as it is then)
      keep(selRef, sel);
      goOn(source.insert);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only where the text is shown somewhere else
  }, [rich, richEditor, textMode]);
  const insert = (before, after = '', placeholder = '') => {
    const r = richEd();
    if (r) {
      // The rich editor takes Markdown snippets (uploads, tables) as formatted blocks; "[[" is typed.
      if (before === '[[' && !after) r.insertText('[[');
      else r.insertMarkdown(before + placeholder + after);
      return;
    }
    source.insert(before, after, placeholder);
  };

  // A fenced block on lines of its own.
  const insertBlock = (language, text) => insert(`\n\n\`\`\`${language}\n${text}\n\`\`\`\n`);

  // From the title: the caret goes to the start of the text.
  const startWriting = () => {
    const el = textRef.current;
    if (richEd()) richEd().focusStart();
    else if (!el) listRef.current?.focus();
    else {
      el.focus({ preventScroll: true });
      el.setSelectionRange(0, 0);
    }
  };

  const linePrefix = (prefix) => {
    const r = richEd();
    if (r) {
      const [cmd, arg] = LINE_BLOCKS[prefix] || [];
      if (cmd) r.command(cmd, arg);
      return;
    }
    source.lines(prefix);
  };

  const { add: uploadFiles, takeOut } = useNoteFiles({
    id,
    doc,
    ready: loaded && !missing && !readOnly && (!note.locked || (unlocked && decrypted)),
    insert,
    richEd,
    textRef,
    listRef,
    selRef,
    contentOn,
    toast,
  });

  // Opened from an AI app: say so once, point at History (every AI edit saves a version), then tidy the
  // address so a reload or a shared link doesn't say it again.
  const fromAi = useRef(new URLSearchParams(loc.search).get('from') === 'ai');
  useEffect(() => {
    if (!fromAi.current || !note) return;
    fromAi.current = false;
    const canUndo = !readOnly;
    toast(t('Opened from your AI app'), canUndo ? { label: t('History'), onClick: () => setDialog('history') } : undefined);
    window.history.replaceState(window.history.state, '', loc.pathname); // the router needn't re-render for this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);
  const [rang, setRang] = useRang();
  const repeats = useRepeatLabel(note?.reminder_repeat);
  const isOwner = !note?.permission || note.permission === 'owner';
  const shared = !!note && (note.collaborator_count > 0 || !isOwner);

  // Live editing: everyone with the note open types into one shared document and sees each other's cursors.
  // A note's live editing follows its owner's Live editing switch: the server refuses it on notes whose owner
  // turned it off, and the session then ends and edits merge through ordinary sync.
  const liveOk = shared && !!note && !note.locked && !note.encrypted && !note.deleted && (!isOwner || moduleOn(user, 'live'));
  const { editors, titleCursors, contentCursors, down, steps } = useLiveSession({ id, enabled: liveOk, doc, fields: { titleRef, textRef, listRef, richEd }, userId: user?.id });
  const unreachable = useUnreachable() || down;

  const toggleArchive = async () => {
    await flush();
    const was = note.archived;
    await updateNote(id, { archived: !was, pinned: was ? note.pinned : false });
    toast(was ? t('Moved back to notes') : t('Archived'), { label: t('Undo'), onClick: () => updateNote(id, { archived: was, pinned: note.pinned }) });
    closeNote();
  };

  const toggleLock = async (pinReady = false) => {
    const confirmedLock = lockConfirmed.current;
    if (!note.locked) {
      // Locking ends sharing (the server removes everyone and the link), so say who loses access first.
      const sharing = !!note.share_id || note.collaborator_count > 0;
      if (!confirmedLock && (sharing || hasComments(note))) {
        let names = [];
        try {
          if (sharing) names = ((await Api.collaborators(id)).collaborators || []).map((c) => c.display_name || c.username);
        } catch {
          /* offline: warn without names */
        }
        setLockWarning({ open: true, sharing, names, link: !!note.share_id, count: note.collaborator_count || names.length, comments: hasComments(note) });
        return;
      }
      // The sharing warning comes first, so nobody sets up a PIN for a lock they then cancel.
      if (!pinReady && !hasPin(user)) {
        setDialog('set-pin');
        return;
      }
      if (!getDek()) {
        setDialog('unlock-to-lock');
        return;
      }
    }
    // (The page goes over to the locked or unlocked note as it hears of the change: useNoteDoc's takeIn.)
    await flush();
    try {
      if (note.locked) await unlockNote(id);
      else await lockNote(id, confirmedLock ? { share_id: null, collaborator_count: 0 } : undefined);
    } catch {
      toast(note.locked ? t("Couldn't remove the lock. Try again.") : t("Couldn't lock this note. Try again."));
      return;
    }
    lockConfirmed.current = false;
    toast(note.locked ? t('Lock removed') : t('Note locked and encrypted'));
  };

  const applyTemplate = async (t) => {
    setTextMode(false);
    put({ title: t.title || '', content: t.content || '' });
    await flush();
    const n = await updateNote(id, { tags: t.tags || note.tags || [], color: t.color || note.color || null });
    if (n) setNote(n);
    requestAnimationFrame(() => (richEd() || textRef.current)?.focus());
  };

  const saveAsTemplate = async () => {
    await flush();
    await createNote({ is_template: true, title: title, content: latest.current.content, tags: note.tags || [], color: note.color || null });
    toast(t('Saved as template'));
  };

  const saveMeta = async (patch) => {
    await flush();
    const n = await updateNote(id, patch);
    if (n) setNote(n);
    setDialog(null);
    if (!('reminder_at' in patch)) return;
    closeReminder(id);
    setRang((r) => ({ ...r, done: true }));
  };
  const removeReminder = async () => {
    setDialog(null);
    const { undo } = await updateNotes([id], { reminder_at: null });
    closeReminder(id);
    toast(note.reminder_repeat ? t('Repeating reminder removed') : t('Reminder removed'), { label: t('Undo'), onClick: undo });
  };
  const togglePin = () => saveMeta({ pinned: !note.pinned });

  // A paste that makes the title too long: the rest goes to the top of the text.
  const pasteTitle = (e) => {
    const el = e.target;
    const text = (e.clipboardData?.getData('text/plain') || '').replace(/\s*\n\s*/g, ' ');
    const next = el.value.slice(0, el.selectionStart) + text + el.value.slice(el.selectionEnd);
    if (next.length <= TITLE_MAX) return;
    e.preventDefault();
    const [short, rest] = fitTitle(next);
    put({ title: short, content: aboveText(rest, latest.current.content) });
    toast(t('Titles can have up to {n} characters. The rest is at the top of the note.', { n: num(TITLE_MAX) }));
  };

  const copyAll = () =>
    navigator.clipboard.writeText([latest.current.title, latest.current.content].filter(Boolean).join('\n\n')).then(
      () => toast(t('Copied')),
      () => toast(t("Couldn't copy")),
    );

  const setShareId = async (share_id) => {
    setNote(await changeNote(id, (n) => n && { ...n, share_id }));
  };

  const restoreVersion = async (v) => {
    put({ title: v.title || '', content: v.content || '' });
    await flush();
    setDialog(null);
    toast(t('Version restored'));
  };

  const findByTitle = (t) => {
    const k = t.trim().toLowerCase();
    return (others || []).find((n) => n.id === t || (!isLocked(n) && (n.title || '').trim().toLowerCase() === k));
  };
  const titleOf = (noteId) => {
    const n = (others || []).find((x) => x.id === noteId);
    return n && (isLocked(n) ? t('Locked note') : n.title || t('Untitled'));
  };
  const openWiki = async (t) => {
    await flush();
    let target = findByTitle(t);
    const isNew = !target;
    if (!target) target = await createNote({ title: t.trim() });
    const to = `/note/${target.id}${pane ? location.search : ''}`;
    motionNav.go(to, pane ? 'pane-switch' : 'forward', { state: { isNew } });
  };
  // Worked out again only when the title or the other notes change, not on every keystroke in the text.
  const encrypted = !!note?.encrypted;
  // Not needed for the first frame (they sit below the note): worked out once the opening transition is over.
  const backlinks = useMemo(() => {
    if (!others || encrypted || !settled) return [];
    const t = (title || '').trim().toLowerCase();
    return others.filter((n) => {
      if (n.id === id || isLocked(n) || !n.content) return false;
      const c = lowerContent(n);
      return (t && (c.includes(`[[${t}]]`) || c.includes(`[[${t}|`))) || c.includes(`[[${id}`);
    });
  }, [others, encrypted, title, id, settled]);
  const updateSuggest = (value, caret) => setSuggest(linkAt(value.slice(0, caret)));
  // In the rich editor the picker follows the text before the caret on its line.
  const updateSuggestRich = () => {
    const rd = richEd();
    const link = rd ? linkAt(rd.textBefore()) : null;
    setSuggest((prev) => link && (prev?.rich && prev.query === link.query && prev.wide === link.wide ? prev : { ...link, rich: true }));
  };
  const pickSuggestion = (t) => {
    const rd = richEd();
    if (rd && suggest?.rich) {
      rd.insertWikiLink(t, suggest.query.length + 2);
      setSuggest(null);
      return;
    }
    const c = latest.current.content;
    const caret = textRef.current?.selectionStart ?? c.length;
    const [text, pos] = withLink(c, caret, suggest, t);
    source.setText(text, [pos, pos]);
    setSuggest(null);
  };
  const finds = suggest && finder(suggest.query);
  const suggestions = suggest ? (others || []).filter((n) => n.id !== id && !isLocked(n) && n.title && finds(n.title)).slice(0, 8) : [];
  // Enter or Tab picks the first suggestion and Escape closes the list, unless the key is for an input method.
  const onSuggestKey = (e) => {
    if (!suggest || isComposing(e)) return false;
    if (suggestions.length && picksOnEnter(suggest) && (isEnter(e) || e.key === 'Tab')) {
      e.preventDefault();
      pickSuggestion(suggestions[0].title);
      return true;
    }
    if (isEscape(e)) {
      e.stopPropagation(); // only the list: the note would take it as leaving the text
      setSuggest(null);
      return true;
    }
    return false;
  };
  // What the rich editor's cards need. Kept the same between keystrokes, so pictures and players don't
  // re-render as you type.
  const wikiCb = useLatest({ openWiki, findByTitle, takeOut });
  const imageSizes = note?.image_sizes || null;
  const richContext = useMemo(
    () => ({
      imageSizes,
      readOnly,
      openWiki: (t) => wikiCb.current.openWiki(t),
      wikiExists: (t) => !!wikiCb.current.findByTitle(t),
      others,
      // Not when it has just been locked elsewhere, or its text went to a copy: nothing would store it.
      takesText: () => latest.current.loaded && !latest.current.deleted,
      takeOut: (...args) => wikiCb.current.takeOut(...args),
    }),
    [imageSizes, readOnly, others, wikiCb, latest],
  );

  // The table window: `table` is the one it changes (null for a new one). In the rich editor the caret says which;
  // in the Markdown field the table also has its place in the text, and a new one goes in at `caret`.
  const openTableEditor = () => {
    const rd = richEd();
    if (rd) {
      const md = rd.table();
      setTableEdit({ table: md && findTableAt(md, 0) });
      return;
    }
    const el = textRef.current;
    const c = latest.current.content;
    const caret = el && document.activeElement === el ? el.selectionStart : selRef.current?.[0] ?? c.length;
    setTableEdit({ table: findTableAt(c, caret), caret });
  };
  // An open window takes the focus back, so it closes first: then the text gets it, and phones keep the keyboard up.
  const closeTableEditor = () => {
    flushSync(() => setTableEdit(null));
    return richEd();
  };
  const placeInField = ({ content, at }) => source.setText(content, [at, at]);
  const saveTable = (md) => {
    const { table, caret } = tableEdit;
    const rd = closeTableEditor();
    const c = latest.current.content;
    if (rd) rd.saveTable(md);
    else if (!table) {
      const added = insertTable(c, Math.min(caret, c.length), md);
      placeInField({ content: added.content, at: added.at + 2 }); // in the first cell, past its "| "
    } else placeInField(replaceTable(c, table, md));
  };
  const deleteTable = () => {
    const { table } = tableEdit;
    const rd = closeTableEditor();
    const before = latest.current.content;
    if (rd) rd.deleteTable();
    else placeInField(replaceTable(before, table, ''));
    const after = latest.current.content;
    toast(t('Table deleted'), {
      label: t('Undo'),
      onClick: () => {
        const ed = richEd();
        if (latest.current.content !== after) insert(`\n\n${table.source}\n`); // typed on since: only the table comes back
        else if (ed) ed.command('undo');
        else source.setText(before);
      },
    });
  };

  const checklistNow = !textMode && isChecklist(content);
  // From the text to the checklist, in one step and with the caret where it was.
  const openChecklist = (sel) => {
    flushSync(() => {
      setClFocus(sel ? { start: sel[0], end: sel[1] } : true);
      setTextMode(false);
      doc.catchUp();
    });
  };
  // And back.
  const leaveChecklist = () => {
    const sel = listRef.current?.selection();
    if (sel) carry.current = [sel.start, sel.end];
    else if (document.activeElement !== document.body) carry.current = [0, 0]; // pressed with the keyboard, which goes on in the text
    doc.catchUp();
    setTextMode(true);
  };
  const editorNow = checklistNow ? 'checklist' : rich ? 'rich' : 'source';
  if (history.of !== editorNow) setHistory({ of: editorNow });
  // While others type too, the live session's steps count: the editors' own can take what others typed along.
  const takeBack = (step) => {
    if (liveRef.current?.undo(step === 'redo')) return;
    const ed = checklistNow ? listRef.current : richEd() || source;
    ed?.[step]();
  };
  // The keys for that in the title and the rich text (the other editors see to their own). True when it was dealt with.
  const liveUndoKey = (e) => {
    const k = letterOf(e);
    return (e.ctrlKey || e.metaKey) && !e.altKey && (k === 'z' || k === 'y') && !isComposing(e) && !!liveRef.current?.undo(e.shiftKey || k === 'y');
  };
  // Editor keyboard shortcuts
  useWindowListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = letterOf(e);
    const beside = sideComments && (dialog === 'comments' || dialog === 'module'); // they stay open while people write
    if (isEscape(e) && (!dialog || beside) && !menuEl && !suggest) {
      if (document.querySelector('.MuiModal-root:not(.MuiModal-hidden)')) return;
      if (document.querySelector('#list-pane [data-selecting]')) return; // it ends the selection in the list beside it
      const ae = document.activeElement;
      if (ae && (/^(INPUT|TEXTAREA)$/.test(ae.tagName) || ae.isContentEditable)) {
        ae.blur(); // first Esc leaves the text field, the next one closes the panel beside the note, or the note
        return;
      }
      e.preventDefault();
      if (beside && document.querySelector('#beside-note')) return setDialog(null); // (a locked note doesn't show a module's panel)
      flush().then(closeNote);
    } else if (mod && !e.shiftKey && k === 's') {
      e.preventDefault();
      flush().then(() => {
        if (latest.current.saved) toast(t('Saved'));
        sync();
      });
    } else if (mod && !e.shiftKey && k === 'e' && !readOnly) {
      e.preventDefault();
      // Switches between rich text and the Markdown source.
      if (!tooBig && !checklistNow) switchSource();
    } else if (e.target === titleRef.current && liveUndoKey(e)) {
      e.preventDefault();
    } else if (mod && !e.shiftKey && (k === 'b' || k === 'i') && document.activeElement === textRef.current) {
      e.preventDefault();
      if (k === 'b') insert('**', '**', t('bold'));
      else source.italic();
    } else if (e.ctrlKey && k === '`' && document.activeElement === textRef.current) {
      e.preventDefault();
      insert('`', '`', t('code'));
    } else if (mod && e.shiftKey && k === 'k' && richEd()?.hasFocus()) {
      e.preventDefault();
      richEd().insertText('[[');
    } else if (mod && e.shiftKey && k === 'k' && document.activeElement === textRef.current) {
      e.preventDefault();
      insert('[[', '', '');
      const c = latest.current.content;
      const pos = textRef.current.selectionStart;
      updateSuggest(c, pos);
    }
  });

  // Opened from Tasks: go to the task's line, put the caret there and highlight it briefly.
  // Opened from an AI app's card: /note/<id>?from=ai&line=<n> goes to the line the AI changed.
  const linkLine = /^\d+$/.test(new URLSearchParams(loc.search).get('line') || '') ? Number(new URLSearchParams(loc.search).get('line')) : null;
  const pendingLine = useRef(loc.state?.focusLine ?? linkLine);
  const [flash, setFlash] = useState(null);
  const [focusItem, setFocusItem] = useState(null);
  useEffect(() => {
    const line = pendingLine.current;
    if (line == null || !note || !latest.current.loaded || (note.locked && !decrypted)) return;
    if (rich && !checklistNow && !richEditor) return; // wait for the rich editor to load
    pendingLine.current = null;
    const text = latest.current.content;
    if (checklistNow) {
      setFocusItem(itemForLine(text, line));
      return;
    }
    const lines = text.split('\n');
    if (line >= lines.length) return;
    const start = lines.slice(0, line).reduce((a, l) => a + l.length + 1, 0);
    const end = start + lines[line].length;
    setFlash({ start, end, key: Date.now() });
    if (rich) {
      requestAnimationFrame(() => {
        richRef.current?.select(end, end, { scroll: false });
        (document.querySelector('.wysiwyg .line-flash') || richRef.current?.domAt(start))?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(end, end);
        keep(selRef, [end, end]);
      }
      document.querySelector('.line-flash')?.scrollIntoView({ block: 'center' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, decrypted, checklistNow, richEditor]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2800);
    return () => clearTimeout(t);
  }, [flash]);

  const doDelete = async () => {
    setConfirmDelete(false); // (first: a note is left once no window is open)
    doc.discard();
    await deleteNote(id);
    toast(t('Moved to trash'), { label: t('Undo'), onClick: () => restoreNote(id) });
    closeNote();
  };

  // Words aren't looked for in a note that can't be seen any more, nor go on being when it is back.
  if (finding && (missing || shut)) setFinding(null);

  useTransitionHold(!note && !missing);
  if (missing === 'trash')
    return (
      <Page header={<TopBar heading={t('Note in trash')} back onBack={closeNote} />}>
        <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, py: 2 }}>
          <Suspense fallback={null}>
            <TrashedNote id={id} onRestore={() => restoreNote(id)} />
          </Suspense>
        </Box>
      </Page>
    );
  if (missing) {
    const [head, body] = {
      offline: () => [t("This note isn't on this device yet"), t('Connect to the internet and it will open once your notes sync.')],
      theirs: () => [t('The owner moved this note to Trash'), t('It comes back here if they restore it.')],
      gone: () => [t("Can't find this note"), t('It may have been deleted, or it was shared with you and then unshared.')],
    }[missing]();
    return (
      <Page header={<TopBar heading={head} back onBack={closeNote} />}>
        <Stack spacing={1} sx={{ p: 4, alignItems: 'center', textAlign: 'center', color: 'text.secondary' }}>
          <Typography variant="h6">{head}</Typography>
          <Typography variant="body2">{body}</Typography>
          <Button onClick={() => nav('/', { replace: true })}>{t('Go to notes')}</Button>
        </Stack>
      </Page>
    );
  }
  if (!note)
    return (
      <Page header={<TopBar back onBack={closeNote} />}>
        <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, pt: 3 }}>
          <Skeleton variant="text" sx={{ fontSize: 32, width: '60%' }} />
          {[90, 75, 85, 40].map((w, i) => (
            <Skeleton key={i} variant="text" sx={{ width: `${w}%` }} />
          ))}
        </Box>
      </Page>
    );

  const tint = noteColor(note.color, theme.palette.mode);
  const reminderBar = remindersOn && (
    <MountOnOpen open={!!(note.reminder_at || rang.at)}>
      <ErrorBoundary fallback={() => null}>
        <Suspense fallback={null}>
          <ReminderBar note={note} rang={rang} setRang={setRang} latest={latest} paper={tint || 'background.paper'} />
        </Suspense>
      </ErrorBoundary>
    </MountOnOpen>
  );

  if (shut) {
    // Locked on another device with a PIN that was changed or removed since.
    const old = doc.noKey ? unlocked : !hasPin(user) && hasOldPin(user);
    return (
      <Page header={<TopBar heading={t('Locked note')} back onBack={closeNote}>{syncTrouble}</TopBar>}>
        <Box sx={{ maxWidth: 860, mx: 'auto', px: 2.5, '& > :not(:empty)': { pt: 2 } }}>{reminderBar}</Box>
        {unlocked && !old ? (
          // (Opening it takes a moment: a spinner would only flash.)
          <Box sx={{ p: 4, textAlign: 'center', '@keyframes lockWait': { from: { opacity: 0 } }, animation: 'lockWait 200ms linear 400ms backwards' }}>
            <CircularProgress />
          </Box>
        ) : (
          <LockGate key={old ? 'old' : 'now'} old={old} waiting={!!note.unsent} onUnlock={old ? doc.open : () => setUnlocked(true)} />
        )}
      </Page>
    );
  }

  // Comments are for notes other people can see.
  const canComment = commentsOn && !note.locked && !note.encrypted && (note.collaborator_count > 0 || (note.permission && note.permission !== 'owner') || hasComments(note));
  if (canComment) CommentsPanel.preload().catch(() => {}); // cached after the first call
  // The windows for recordings and drawings are fetched while the insert sheet is open, so they come up at once.
  if (inserting?.open && contentOn.media) loadMakeFile().catch(() => {});
  const openComments = () => {
    // Text selected in the editor becomes the comment's quote.
    const el = textRef.current;
    const rd = richEd();
    const sel = rd ? rd.selectedText().trim() : el && el.selectionEnd > el.selectionStart ? el.value.slice(el.selectionStart, el.selectionEnd).trim() : '';
    setCommentQuote(sel ? sel.replace(/\s+/g, ' ').slice(0, 300) : null);
    setDialog('comments');
  };
  // The bottom bar on a coloured note is the note colour, a shade darker (lighter in dark mode).
  const barTint = tint && (theme.palette.mode === 'dark' ? lighten(tint, 0.07) : darken(tint, 0.06));
  const findBar = finding && (
    <FindBar
      {...finding}
      editor={editorNow}
      refs={findRefs}
      ready={richEditor}
      content={content}
      paper={tint || 'background.paper'}
      picking={!!suggest}
      onClose={() => setFinding((f) => ({ ...f, open: false }))}
      onFlash={([start, end]) => setFlash({ start, end, key: Date.now() })}
    />
  );
  // Notes that are only a checklist get Keep-style editing with real boxes.
  const checklistMode = !textMode && isChecklist(content);
  if (clFocus && !checklistMode) setClFocus(false);

  // Finds words in the text, beginning with what is selected there. (The menu closes first, as it gives the focus back.)
  const find = () => {
    const el = textRef.current;
    const picked = (richEd() ? richEd().selectedText() : el ? el.value.slice(el.selectionStart, el.selectionEnd) : listWords.current).trim();
    listWords.current = '';
    flushSync(() => setMenuEl(null));
    flushSync(() => setFinding({ open: true, words: picked.length <= 100 && !picked.includes('\n') ? picked : '' }));
  };

  // The toolbar (see EditorFooter), in the order that a wide bar shows it; a phone's has the ones that aren't `wide`.
  const divider = (id, wide) => ({ id, divider: true, wide });
  const setHeading = (level) => (rich ? richEd()?.command('heading', level) : source.heading(level));
  const inList = ['bulletList', 'taskList', 'orderedList'].some(isOn);
  const strike = () => (rich ? richEd()?.command('strike') : insert('~~', '~~', t('text')));
  const code = () => (rich ? richEd()?.command('code') : insert('`', '`', t('code')));
  const tools = [
    divider('text'),
    { id: 'bold', label: t('Bold'), keys: `${MOD}+B`, icon: <FormatBold />, run: () => (rich ? richEd()?.command('bold') : insert('**', '**', t('bold'))), on: isOn('bold') },
    { id: 'italic', label: t('Italic'), keys: `${MOD}+I`, icon: <FormatItalic />, run: () => (rich ? richEd()?.command('italic') : source.italic()), on: isOn('italic') },
    { id: 'strike', wide: true, label: t('Strikethrough'), keys: rich && `${MOD}+Shift+S`, icon: <StrikethroughS />, run: strike, on: isOn('strike') },
    divider('lists'),
    { id: 'bullets', label: t('Bulleted list'), icon: <FormatListBulleted />, run: () => linePrefix('- '), on: isOn('bulletList'), disabled: inTable },
    { id: 'numbers', wide: true, label: t('Numbered list'), icon: <FormatListNumbered />, run: () => linePrefix('1. '), on: isOn('orderedList'), disabled: inTable },
    {
      id: 'checklist',
      label: t('Checklist'),
      on: isOn('taskList'),
      disabled: inTable,
      icon: <CheckBoxOutlined />,
      run: () => {
        const el = textRef.current;
        const left = el && latest.current.content.length - el.selectionEnd; // from the caret to the end, which stays as it is
        if (!latest.current.content.trim()) change({ content: '- [ ] ' });
        else if (!textMode || !isChecklist(latest.current.content)) linePrefix('- [ ] ');
        const now = latest.current.content;
        if (isChecklist(now)) openChecklist(richEd() ? leaveRich() : (el && [now.length - left, now.length - left]));
      },
    },
    ...(rich
      ? [
          { id: 'outdent', level: true, label: t('Outdent'), keys: 'Shift+Tab', icon: <FormatIndentDecrease />, run: () => richEd()?.command('outdent'), disabled: !isOn('outdent') },
          { id: 'indent', level: true, label: t('Indent'), keys: 'Tab', icon: <FormatIndentIncrease />, run: () => richEd()?.command('indent'), disabled: !isOn('indent') },
        ]
      : []),
    divider('blocks'),
    {
      id: 'heading',
      label: t('Heading'),
      icon: <Title />,
      run: () => (rich ? setHeading(2) : linePrefix('## ')),
      on: isOn('heading'),
      disabled: inTable,
      off: () => setHeading(0),
      choicesLabel: t('Heading size'),
      // (Nothing tells what the caret's line is in the Markdown field, so none of them shows as on there.)
      choices: [
        { id: 'h1', label: t('Large'), sx: { fontSize: 20, fontWeight: 600 }, on: isOn('h1'), run: () => isOn('h1') || setHeading(1) },
        { id: 'h2', label: t('Medium'), sx: { fontSize: 17, fontWeight: 600 }, on: isOn('h2'), run: () => isOn('h2') || setHeading(2) },
        { id: 'h3', label: t('Small'), sx: { fontSize: 15, fontWeight: 600 }, on: isOn('h3'), run: () => isOn('h3') || setHeading(3) },
        { id: 'text', label: t('Normal text'), sx: { fontSize: 15 }, on: rich && !isOn('heading'), run: () => setHeading(0) },
      ],
    },
    { id: 'quote', wide: true, label: t('Quote'), icon: <FormatQuote />, run: () => linePrefix('> '), on: isOn('blockquote'), disabled: inTable },
    { id: 'code', wide: true, label: t('Code'), keys: 'Ctrl+`', icon: <Code />, run: code, on: isOn('code') },
    { id: 'link', label: t('Link'), icon: <LinkIcon />, run: openLink, on: isOn('link') },
    divider('media', true),
    { id: 'table', wide: true, label: inTable ? t('Edit table') : t('Table'), icon: <TableChartOutlined />, run: openTableEditor, on: inTable },
    { id: 'image', wide: true, label: t('Image'), icon: <AddPhotoAlternateOutlined />, run: () => fileRef.current?.click() },
    ...(contentOn.attachments ? [{ id: 'file', wide: true, label: t('Attach file'), icon: <AttachFileRounded />, run: () => attachRef.current?.click() }] : []),
  ];
  // When the text can't be drawn (see ErrorBoundary), its Markdown can still be read and changed.
  const asSource = !readOnly && (rich || checklistMode) && (
    <Button
      onClick={() => {
        setTextMode(true);
        if (rich) switchSource();
      }}
      sx={{ borderRadius: 99, px: 2 }}
    >
      {t('Edit Markdown source')}
    </Button>
  );
  const stopInserting = () => setInserting((i) => i && { ...i, open: false });
  const closeDialogs = () => {
    setDialog(null);
    stopInserting();
    setTableEdit(null);
    setLinkEdit(null);
    setModuleAction(null);
    setLockWarning(null);
    setConfirmDelete(false);
  };
  // Until an editor's code arrives (a moment, the first time), the note shows formatted.
  const waiting = <Box sx={{ minHeight: '40vh', pt: '1px' }}>{content ? <Markdown imageSizes={imageSizes} moduleBlocks={false} onWikiLink={openWiki}>{content}</Markdown> : null}</Box>;
  const notInTable = inTable ? { disabled: true, hint: t('Not in tables') } : null;
  const insertItems = [
    { id: 'image', label: t('Image'), icon: <AddPhotoAlternateOutlined />, run: () => fileRef.current?.click() },
    ...(contentOn.attachments ? [{ id: 'file', label: t('File'), icon: <AttachFileRounded />, run: () => attachRef.current?.click() }] : []),
    ...(contentOn.media
      ? [
          { id: 'drawing', label: t('Drawing'), icon: <BrushOutlined />, run: () => makeFile(id, 'drawing') },
          { id: 'voice', label: t('Voice note'), icon: <MicNoneOutlined />, run: () => makeFile(id, 'voice') },
        ]
      : []),
    { id: 'table', label: inTable ? t('Edit table') : t('Table'), icon: <TableChartOutlined />, run: openTableEditor },
    { id: 'link', label: t('Link'), icon: <LinkIcon />, run: openLink },
    { id: 'note-link', label: t('Link to note'), keys: `${MOD}+Shift+K`, icon: <StickyNote2Outlined />, run: () => insert('[[', '', '') },
    { id: 'numbers', label: t('Numbered list'), icon: <FormatListNumbered />, run: () => linePrefix('1. '), ...notInTable },
    { id: 'quote', label: t('Quote'), icon: <FormatQuote />, run: () => linePrefix('> '), ...notInTable },
    { id: 'strike', label: t('Strikethrough'), keys: rich && `${MOD}+Shift+S`, icon: <StrikethroughS />, run: strike },
    { id: 'code', label: t('Code'), keys: 'Ctrl+`', icon: <Code />, run: code },
    ...(rich ? [{ id: 'code-block', label: t('Code block'), icon: <DataObjectRounded />, run: () => richEd()?.command('codeBlock'), ...notInTable }] : []),
    // Blocks custom modules draw, starting with the module's example text.
    ...Object.values(renderers).map(({ info, slot }) => ({
      id: `module:${slot.language}`,
      label: slot.title || t('{name} block', { name: info.name }),
      icon: <CustomIcon info={info} fallback={ExtensionOutlined} />,
      run: () => insertBlock(slot.language, slot.template || ''),
    })),
  ];

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', ...(contained ? { height: '100%' } : { minHeight: pane ? '100%' : 'var(--app-h)' }), bgcolor: tint || 'background.paper' }}>
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        alignSelf: 'stretch',
        ...(contained ? { height: '100%' } : { minHeight: pane ? '100%' : 'var(--app-h)' }),
        display: 'flex',
        flexDirection: 'column',
        bgcolor: tint || 'background.paper',
        transition: 'background-color 250ms linear',
      }}
      {...(pane ? {} : noteVtProps(id, 'page'))}
    >
      <Page
        header={
          <TopBar heading={isLocked(note) ? t('Locked note') : title || t('Untitled')} back onBack={closeNote} bg={tint || "background.paper"} inert={finding?.open} over={findBar}>
            {(!online || unreachable) && (
              <Tooltip title={online ? t("Can't connect to the server. Changes are saved on this device. Tap to try again.") : t("Offline. Changes are saved on this device and sync when you're back online.")}>
                <ButtonBase
                  onClick={() => (online ? sync() : toast(t("You're offline. Changes are saved on this device and will sync later.")))}
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5, px: 1, height: 32, borderRadius: '16px', color: 'text.secondary', typography: 'caption', fontWeight: 500, whiteSpace: 'nowrap', bgcolor: alpha(theme.palette.text.primary, 0.06), '&::after': { content: '""', position: 'absolute', inset: '-4px' } }} // (40 px to touch)
                >
                  <CloudOffOutlined sx={{ fontSize: 18 }} />
                  <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                    {online ? t("Can't connect") : t('Offline')}
                  </Box>
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    {t('Saved on this device')}
                  </Box>
                </ButtonBase>
              </Tooltip>
            )}
            {editors.length > 0 && (
              <Tooltip
                title={tn(
                  editors.length,
                  "{names} is editing with you. You see each other's typing as it happens.",
                  "{names} are editing with you. You see each other's typing as it happens.",
                  { names: commas(editors.map((e) => e.display_name)) },
                )}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5, minWidth: 0 }} role="status">
                <Box
                  component="span"
                  sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'caption', fontWeight: 600, color: 'success.main', whiteSpace: 'nowrap', minWidth: 0,
                    '&::before': { content: '""', width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', animation: 'live-pulse 2s ease-in-out infinite', flexShrink: 0 },
                    '@keyframes live-pulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
                    '@media (prefers-reduced-motion: reduce)': { '&::before': { animation: 'none' } } }}
                >
                  <Box component="span" sx={{ display: { xs: 'inline', md: 'none' } }}>{t('Live')}</Box>
                  <Box component="span" sx={{ display: { xs: 'none', md: 'inline' }, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }}>
                    {editors.length < 3
                      ? t('Editing with {names}', { names: listOf(editors.map((e) => e.display_name)) })
                      : tn(editors.length - 1, 'Editing with {name} and {n} other', 'Editing with {name} and {n} others', { name: editors[0].display_name })}
                  </Box>
                </Box>
                <AvatarGroup max={3} sx={{ mr: 1, '& .MuiAvatar-root': { width: 28, height: 28, fontSize: 13, borderColor: 'background.paper' } }}>
                  {editors.map((e) => (
                    <Avatar key={e.user_id} aria-label={t('{name} is here', { name: e.display_name })} sx={{ bgcolor: e.color || 'accent.main', color: '#fff', fontWeight: 600, fontSize: '12px !important' }}>
                      {initials(e.display_name)}
                    </Avatar>
                  ))}
                </AvatarGroup>
                </Box>
              </Tooltip>
            )}
            {canComment && (
              <Tooltip title={t('Comments')}>
                <IconButton color="inherit" aria-label={note.comment_count ? t('Comments, {n}', { n: num(note.comment_count) }) : t('Comments')} onClick={openComments}>
                  <Badge badgeContent={note.comment_count || 0} max={99} sx={{ '& .MuiBadge-badge': { bgcolor: 'accent.main', color: 'accent.contrastText', fontSize: 10, height: 16, minWidth: 16, px: 0.5 } }}>
                    <ChatBubbleOutlineRounded />
                  </Badge>
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title={note.pinned ? t('Unpin') : t('Pin')}>
              <IconButton color="inherit" onClick={togglePin} aria-label={note.pinned ? t('Unpin') : t('Pin')}>
                {note.pinned ? <PushPin sx={{ color: 'primary.main' }} /> : <PushPinOutlined />}
              </IconButton>
            </Tooltip>
            <IconButton
              color="inherit"
              onPointerDown={() => (listWords.current = `${getSelection()}`)} // (a checklist forgets them with the focus)
              onClick={(e) => {
                FindBar.preload().catch(() => {});
                setMenuModules(note.locked || note.encrypted ? [] : noteMenuItems(user));
                setMenuEl(e.currentTarget);
              }}
              aria-label={t('More options')}
            >
              <MoreVert />
            </IconButton>
          </TopBar>
        }
        footer={
          !readOnly && (
            <EditorFooter
              className={enter('anim-rise-in')}
              barTint={barTint}
              noteId={id}
              tools={tools}
              wide={wideBar}
              rich={rich}
              inList={inList}
              checklistMode={checklistMode}
              onTextMode={leaveChecklist}
              history={steps || history}
              onHistory={takeBack}
              inserting={!!inserting?.open}
              onInsert={(e) => setInserting({ open: true, el: e.currentTarget, from: document.activeElement })}
              suggest={suggest}
              suggestions={suggestions}
              onPick={pickSuggestion}
              isNewTitle={(t) => !findByTitle(t)}
            />
          )
        }
      >
        <Menu {...atEnd} anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          {/* Grouped: organise, share, custom modules, history and lock, archive and trash. */}
          {[
            [
              // Pin, colour, labels and reminder are each person's own, also on notes shared with them.
              ['color', t('Colour'), <PaletteOutlined key="i" />],
              ['labels', t('Labels'), <LabelOutlined key="i" />],
              remindersOn && ['reminder', note.reminder_at ? t('Edit reminder') : t('Remind me'), <AlarmOutlined key="i" />],
              graphOn && !note.locked && ['graph', t('Show in graph'), <HubOutlined key="i" />],
              /\S/.test(content) && ['find', t('Find in note'), <SearchIcon key="i" />],
              templatesOn && !note.is_template && !note.locked && ['template', t('Save as template'), <DashboardCustomizeOutlined key="i" />],
            ],
            [!note.locked && ['people', t('Share'), <ShareOutlined key="i" />]],
            menuModules.map((m) => [m.key, m.label, <CustomIcon key="i" info={m.info} fallback={ExtensionOutlined} />, m]),
            [!readOnly && !tooBig && !checklistMode && ['source', rich ? t('Edit Markdown source') : t('Rich text editing'), rich ? <DataObjectRounded key="i" /> : <TextFieldsRounded key="i" />]],
            [
              !readOnly && ['history', t('Version history'), <HistoryOutlined key="i" />],
              isOwner && (lockOn || note.locked) && ['lock', note.locked ? t('Remove lock') : t('Lock note'), note.locked ? <LockOpenOutlined key="i" /> : <LockOutlined key="i" />],
            ],
            [
              !note.is_template && ['archive', note.archived ? t('Unarchive') : t('Archive'), note.archived ? <UnarchiveOutlined key="i" /> : <ArchiveOutlined key="i" />],
              isOwner && ['delete', t('Move to trash'), <DeleteOutline key="i" />],
            ],
          ]
            .map((g) => g.filter(Boolean))
            .filter((g) => g.length)
            .flatMap((g, i) => (i ? [['divider-' + i], ...g] : g))
            .map(([key, label, icon, module]) => key.startsWith('divider') ? <Divider key={key} sx={{ my: '4px !important' }} /> : (
            <MenuItem
              key={key}
              disabled={!!module && !online}
              onClick={async () => {
                if (key === 'find') return find();
                setMenuEl(null);
                if (module?.type === 'panel') {
                  setModulePanel(key);
                  setDialog('module');
                } else if (module) setModuleAction(key);
                else if (key === 'delete') setConfirmDelete(true);
                else if (key === 'archive') toggleArchive();
                else if (key === 'lock') {
                  lockConfirmed.current = false;
                  toggleLock();
                }
                else if (key === 'template') saveAsTemplate();
                else if (key === 'source') switchSource();
                else if (key === 'graph') flush().then(() => motionNav.go(`/graph?focus=${id}`, pane ? 'fade' : 'forward'));
                else {
                  await flush();
                  setDialog(key);
                }
              }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              {label}
              {module && !online && (
                <Typography variant="caption" color="textSecondary" sx={{ ml: 'auto', pl: 2 }}>
                  {t('Needs internet')}
                </Typography>
              )}
            </MenuItem>
          ))}
        </Menu>

        <Box sx={{ flex: 1, width: '100%', maxWidth: 860, mx: 'auto', px: 2.5, pt: 2, pb: readOnly ? 4 : 10 }}>
          {(note.tags?.length > 0 || (remindersOn && note.reminder_at) || note.share_id || note.is_template || !isOwner || note.locked || note.created_by_app) && (
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 1.5 }}>
              {note.is_template && <Chip size="small" variant="outlined" icon={<DashboardCustomizeOutlined />} label={t('Template')} />}
              {note.locked && <Chip size="small" icon={<LockOutlined />} label={t('Locked')} variant="outlined" />}
              {note.created_by_app && <Chip size="small" variant="outlined" icon={<SmartToyOutlined />} label={t('Added by {name}', { name: note.created_by_app })} />}
              {!isOwner && (
                <Chip size="small" icon={<PersonAddAltOutlined />} label={`${note.owner_name || t('Shared')}${readOnly ? ` · ${t('view only')}` : ''}`} variant="outlined" onClick={() => setDialog('people')} />
              )}
              {(note.tags || []).map((t) => (
                <Chip key={t} size="small" variant="outlined" icon={colorOf(t, labelColors) ? <ColorDot color={colorOf(t, labelColors)} size={10} /> : <LabelOutlined />} label={t.split('/').join(' › ')} onClick={() => setDialog('labels')} sx={{ '& .MuiChip-icon': { ml: '8px' } }} />
              ))}
              {remindersOn && note.reminder_at && (
                <Tooltip title={repeats}>
                  <Chip
                    aria-label={undefined} // (not the tooltip's words alone: the mark says them behind the time)
                    size="small"
                    icon={<AlarmOutlined />}
                    label={<>{dateTime(note.reminder_at) || t('Reminder')}{note.reminder_repeat && <RepeatMark how={repeats} />}</>}
                    variant="outlined"
                    onClick={() => setDialog('reminder')}
                    onDelete={removeReminder}
                  />
                </Tooltip>
              )}
              {note.share_id && <Chip size="small" icon={<ShareOutlined />} label={t('Shared')} variant="outlined" onClick={() => setDialog('share')} />}
            </Stack>
          )}
          {reminderBar}
          {unsaved && (
            <Alert
              severity="error"
              variant="outlined"
              sx={{ mb: 1.5 }}
              action={
                <Button color="inherit" size="small" onClick={copyAll} sx={{ whiteSpace: 'nowrap' }}>
                  {t('Copy text')}
                </Button>
              }
            >
              {t("Not saved: this device's storage is full or isn't working. Saving is tried again while this page is open; copy your text to be safe.")}
            </Alert>
          )}
          {note.sync_error && (
            <Alert severity="warning" variant="outlined" sx={{ mb: 1.5 }}>
              {t('Not saved to your account: {reason}. Your changes are kept on this device and saving is tried again on every sync.', {
                reason: note.sync_error.replace(/[.。]$/, ''),
              })}
            </Alert>
          )}
          {trouble && (
            <Alert severity="warning" variant="outlined" sx={{ mb: 1.5 }}>
              {trouble === 'plain'
                ? t("Part of this note can't be saved the way it looks. Its text is saved, without the formatting.")
                : t("Your latest changes in this note aren't saved. Copy them somewhere safe, then reload the page.")}
            </Alert>
          )}
            <Stack
              spacing={1}
              key={rich ? 'rich' : 'markdown'}
              className={enter('anim-fade-in')}
              onFocus={(e) => !textMode && !checklistMode && e.target !== titleRef.current && setTextMode(true)}
              onPointerDown={(e) => {
                const a = !readOnly && e.target.closest('.wysiwyg a');
                if (!a) return;
                linkTapped.current = a;
                bringLinks();
              }}
              sx={{ position: 'relative' }}
            >
              <Box sx={{ position: 'relative' }}>
              {titleCursors.map((c) => (
                <CursorLayer key={`${c.client}:t:${c.head}:${c.anchor}`} value={title} cursor={c} pt="0px" textSx={TITLE_SX} />
              ))}
              <InputBase
                inputRef={titleRef}
                fullWidth
                placeholder={t('Title')}
                value={title}
                inputComponent={GrowTextarea}
                onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
                onKeyDown={(e) => {
                  if (isEnter(e)) {
                    e.preventDefault(); // titles are one line: Enter moves on to the note
                    startWriting();
                  }
                }}
                sx={{ ...TITLE_SX, p: 0, '& textarea': GROW_SX }}
                onPaste={pasteTitle}
                readOnly={readOnly}
                inputProps={{ 'aria-label': t('Title'), enterKeyHint: 'next', minRows: 1, maxLength: TITLE_MAX }}
              />
              </Box>
              {templatesOn && !title && !content && !readOnly && !note.is_template && <TemplateStarter onPick={applyTemplate} />}
              <ErrorBoundary resetKey={`${rich}|${checklistMode}`} fallback={(failed) => <Trouble {...failed}>{asSource}</Trouble>}>
              {checklistMode ? (
                <Suspense fallback={waiting}>
                  <ChecklistEditor
                    ref={listRef}
                    content={content}
                    onChange={(c) => change({ content: c }, true)}
                    readOnly={readOnly}
                    autoFocus={clFocus || !!loc.state?.isNew}
                    focusItem={focusItem}
                    cursors={contentCursors}
                    onCursor={(sel) => liveRef.current?.setCursor({ field: 'content', ...sel })}
                    live={liveRef}
                    onLeave={() => {
                      carry.current = [0, 0];
                      change({ content: '' });
                      setTextMode(true);
                    }}
                    onNote={openWiki}
                    onHistory={onHistory}
                    textNow={() => latest.current.content}
                    paper={tint || theme.palette.background.paper}
                  />
                </Suspense>
              ) : rich ? (
                <Suspense fallback={waiting}>
                  <WysiwygEditor
                    ref={richRef}
                    value={content}
                    onChange={(md) => {
                      if (!textMode) setTextMode(true);
                      if (md.length > RICH_MAX) carry.current = richEd()?.selection(); // the Markdown field takes over
                      change({ content: md }, true);
                    }}
                    placeholder={readOnly ? '' : t('Start writing…')}
                    readOnly={readOnly}
                    autoFocus={!!loc.state?.isNew && !keysWait}
                    context={richContext}
                    cursors={contentCursors}
                    flash={flash}
                    onFiles={uploadFiles}
                    onKeyDown={(e) => onSuggestKey(e) || liveUndoKey(e)}
                    onCaret={updateSuggestRich}
                    onReady={setRichEditor}
                    onTrouble={setTrouble}
                    onHistory={onHistory}
                  />
                </Suspense>
              ) : (
              <MarkdownField
                ref={textRef}
                styled={mdStyling}
                placeholder={t('Write in Markdown…')}
                value={content}
                onChange={(e) => {
                  if (!textMode) setTextMode(true);
                  source.typed(e);
                  change({ content: e.target.value });
                  updateSuggest(e.target.value, e.target.selectionStart);
                }}
                onKeyDown={(e) => onSuggestKey(e) || source.onKeyDown(e)}
                onSelect={(e) => {
                  const { value, selectionStart: from, selectionEnd: to } = e.target;
                  keep(selRef, [from, to]);
                  updateSuggest(from === to ? value : '', from); // (it is for the link the caret is in)
                }}
                onPaste={(e) => {
                  if (takesFiles(e.clipboardData)) {
                    e.preventDefault();
                    uploadFiles(e.clipboardData.files);
                  }
                }}
                onDrop={(e) => {
                  if (takesFiles(e.dataTransfer)) {
                    e.preventDefault();
                    uploadFiles(e.dataTransfer.files);
                  }
                }}
                minRows={12}
                cursors={contentCursors}
                flash={flash}
                autoFocus={!!loc.state?.isNew && !keysWait}
                inputProps={{ 'aria-label': t('Note content'), spellCheck: true }}
              />
              )}
              </ErrorBoundary>
              {linksOn && rich && richEditor && !readOnly && !checklistMode && (
                <ErrorBoundary resetKey={atLink} fallback={() => null}>
                  <LinkBubble
                    editor={richEditor}
                    link={(begin) => richEd()?.link(begin)}
                    now={() => linkTapped.current || !(Date.now() - latest.current.typedAt < 1000)}
                    onEdit={openLink}
                    titleOf={titleOf}
                    onNote={openWiki}
                  />
                </ErrorBoundary>
              )}
            </Stack>
          {!checklistMode && !rich && contentOn.attachments && <AttachmentStrip content={content} readOnly={readOnly} onChange={(c) => source.setText(c)} onRemove={(name, c) => takeOut(name, () => source.setText(c))} />}
          <UploadProgress noteId={id} />
          {backlinks.length > 0 && (
            <Box sx={{ mt: 4, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Typography variant="overline" color="textSecondary">
                {t('Linked from')}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mt: 0.5 }}>
                {backlinks.map((b) => (
                  <Chip
                    key={b.id}
                    icon={<Link />}
                    variant="outlined"
                    label={b.title || t('Untitled')}
                    onClick={async () => {
                      await flush();
                      motionNav.go(`/note/${b.id}${pane ? location.search : ''}`, pane ? 'pane-switch' : 'forward');
                    }}
                  />
                ))}
              </Stack>
            </Box>
          )}
        </Box>
      </Page>

      <DialogBoundary onClose={closeDialogs}>
      <InsertSheet open={!!inserting?.open} onClose={stopInserting} at={inserting} items={insertItems} />
      <LinkDialog
        open={!!linkEdit}
        initial={linkEdit}
        onClose={closeLink}
        onRemove={() => saveLink(null)}
        onSave={saveLink}
      />
      <input
        ref={attachRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          uploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept={contentOn.media ? 'image/*,audio/*' : 'image/*'}
        multiple
        hidden
        onChange={(e) => {
          uploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <MountOnOpen open={dialog === 'labels'}>
      <LabelsDialog open={dialog === 'labels'} note={note} onClose={() => setDialog(null)} onSave={saveMeta} />
      </MountOnOpen>
      <ReminderDialog open={dialog === 'reminder'} note={note} onClose={() => setDialog(null)} onSave={(reminder) => (reminder.reminder_at ? saveMeta({ ...reminder, reminder_sent: false }) : removeReminder())} />
      <MountOnOpen open={dialog === 'share' || dialog === 'people'}>
      <ShareDialog
        open={dialog === 'share' || dialog === 'people'}
        tab={dialog === 'share' ? 'share' : 'people'}
        onTab={setDialog}
        note={{ ...note, title, content }}
        onClose={() => setDialog(null)}
        onShareId={setShareId}
        onPeopleCount={(count) => setNote((n) => (n && n.collaborator_count !== count ? { ...n, collaborator_count: count } : n))}
        onLeft={async () => {
          setDialog(null);
          doc.discard();
          const { deleteNoteLocal } = await import('../db');
          await deleteNoteLocal(id);
          toast(t('You left the note'));
          nav('/', { replace: true });
        }}
      />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'color'}>
      <ColorDialog
        open={dialog === 'color'}
        value={note.color}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setDialog(null)}
        onSave={(color) => saveMeta({ color })}
      />
      </MountOnOpen>
      <Dialog open={dialog === 'unlock-to-lock'} onClose={() => setDialog(null)} aria-labelledby={GATE_TITLE}>
        <LockGate
          title={lockKind(user) === 'passphrase' ? t('Enter your passphrase to lock this note') : t('Enter your PIN to lock this note')}
          onUnlock={() => {
            setDialog(null);
            setUnlocked(true);
            setTimeout(() => toggleLock(true), 0);
          }}
        />
        <DialogActions>
          <Button color="inherit" onClick={() => setDialog(null)}>
            {t('Cancel')}
          </Button>
        </DialogActions>
      </Dialog>
      <MountOnOpen open={commentsOn && dialog === 'comments' && !sideComments}>
      <CommentsPanel
        open={commentsOn && dialog === 'comments' && !sideComments}
        onClose={() => setDialog(null)}
        noteId={id}
        quote={commentQuote}
      />
      </MountOnOpen>
      <ModulePanel open={dialog === 'module' && !sideComments && !note.locked} item={modulePanel} onClose={() => setDialog(null)} note={note} flush={flush} refresh={doc.refresh} />
      {moduleAction && <ModuleAction key={moduleAction} open item={moduleAction} onDone={() => setModuleAction(null)} note={note} flush={flush} refresh={doc.refresh} />}
      <MountOnOpen open={dialog === 'set-pin'}>
      <SetPinDialog
        open={dialog === 'set-pin'}
        onClose={() => setDialog(null)}
        onDone={() => {
          setDialog(null);
          setTimeout(() => toggleLock(true), 0);
        }}
        onExists={() => setDialog('unlock-to-lock')}
      />
      </MountOnOpen>
      <MountOnOpen open={!!tableEdit}>
      <TableEditor open={!!tableEdit} table={tableEdit?.table} onClose={() => setTableEdit(null)} onSave={saveTable} onDelete={deleteTable} />
      </MountOnOpen>
      <MountOnOpen open={dialog === 'history'}>
      <HistoryDialog open={dialog === 'history'} note={note} onClose={() => setDialog(null)} onRestore={restoreVersion} />
      </MountOnOpen>

      <Dialog open={!!lockWarning?.open} onClose={closeLockWarning} maxWidth="xs">
        <DialogTitle>{lockWarning?.sharing ? t('Lock this shared note?') : t('Lock this note?')}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            {sentences(
              lockWarning?.sharing && lockEnds(lockWarning),
              t('Only you will be able to open it, and its version history is cleared.'),
              lockWarning?.comments && t("Its comments aren't encrypted."),
            )}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeLockWarning} color="inherit">
            {t('Cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              closeLockWarning();
              lockConfirmed.current = true;
              toggleLock();
            }}
          >
            {t('Lock note')}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>{t('Move this note to trash?')}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">{t('You can restore it from Trash for 30 days.')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} color="inherit">
            {t('Cancel')}
          </Button>
          <Button onClick={doDelete} variant="contained">
            {t('Move to trash')}
          </Button>
        </DialogActions>
      </Dialog>
      </DialogBoundary>
    </Box>
      {/* On wide screens comments sit beside the note, so it stays readable and text can be quoted. */}
      {commentsOn && sideComments && dialog === 'comments' && (
        <CommentsPanel
          inline
          open
          onClose={() => setDialog(null)}
          noteId={id}
          quote={commentQuote}
          />
      )}
      {besides && !note.locked && !note.encrypted && settled && (
        <ModulePanel inline open item={modulePanel} onClose={() => setDialog(null)} note={note} flush={flush} refresh={doc.refresh} />
      )}
    </Box>
  );
}
