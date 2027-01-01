// What is under the editor. On a computer: what is wrong, where the cursor is, and buttons for what the keyboard does too. On a phone: what is wrong, and signs that are
// hard to find on its keyboard.
import { useSyncExternalStore } from 'react';
import { Box, Button, ButtonBase, IconButton, Tooltip, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import FormatIndentDecreaseRounded from '@mui/icons-material/FormatIndentDecreaseRounded';
import FormatIndentIncreaseRounded from '@mui/icons-material/FormatIndentIncreaseRounded';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { indentLess, indentMore } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';
import { Icon, openMenu, t, tn } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { whatIsThis } from './assist.js';
import { insertPiece, typeIn } from './insert.js';
import { piecesFor } from './snippets.js';

const useStatus = (status) => useSyncExternalStore(status.subscribe, status.get);

/** The menu with pieces of code. */
export function usePieces({ view, world, name }) {
  const { project } = useProject();
  return (e) =>
    openMenu(
      e,
      piecesFor(project, name).map((group) => ({
        label: group.name,
        menu: group.items.map((piece) => ({
          label: piece.name,
          // (The menu takes the focus back to its button when it closes; the cursor belongs in the piece.)
          ...(piece.choose ? { menu: piece.choose.map((one) => ({ label: one.name, hint: one.hint, onPick: () => later(() => insertPiece(view, { ...piece, code: one.code }, world)) })) } : { onPick: () => later(() => insertPiece(view, piece, world)) }),
        })),
      })),
      { label: t('Insert') },
    );
}
const later = (fn) => setTimeout(fn, 60);

const goTo = (view, { from }) => {
  view.dispatch({ selection: { anchor: from }, scrollIntoView: true });
  view.focus();
};
/** The one that is at the cursor's line, else the first. */
const nearest = ({ problems, line, at }) => problems.find((p) => p.from <= at && p.to >= at) || problems.find((p) => p.line === line) || problems.find((p) => p.severity === 'error') || problems[0];

function Problem({ view, status, touch }) {
  const now = useStatus(status);
  const one = nearest(now);
  if (!one) {
    return touch ? null : (
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1, pl: 1, color: 'text.secondary' }}>
        {!now.empty && (
          <>
            <CheckCircleOutlineRounded sx={{ fontSize: 18 }} />
            <Typography variant="caption" noWrap sx={{ fontSize: '0.8125rem' }}>{t('Nothing wrong found')}</Typography>
          </>
        )}
      </Box>
    );
  }
  const others = now.problems.length - 1;
  const next = now.problems[(now.problems.indexOf(one) + 1) % now.problems.length];
  const isError = one.severity === 'error';
  const [fix] = one.actions || [];
  return (
    <Box role="status" sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <ButtonBase title={one.message} onClick={() => goTo(view, one)} sx={{ minWidth: 0, minHeight: touch ? 40 : 32, px: 1, gap: 1, borderRadius: '10px', textAlign: 'left', '&:hover': { bgcolor: 'action.hover' } }}>
        <Icon of={isError ? ErrorOutlineRounded : WarningAmberRounded} sx={{ fontSize: 18, flex: 'none', color: isError ? 'error.main' : 'warning.main' }} />
        <Typography variant="caption" sx={{ fontSize: '0.8125rem', lineHeight: 1.35, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: touch ? 2 : 1, overflow: 'hidden', overflowWrap: 'anywhere' }}>
          {one.line !== now.line && <Box component="span" sx={{ color: 'text.secondary' }}>{t('Line {n}:', { n: one.line })} </Box>}
          {one.message}
        </Typography>
      </ButtonBase>
      {fix && (
        <Button size="small" onPointerDown={(e) => e.preventDefault()} onClick={() => fix.apply(view, one.from, one.to)} sx={{ flex: 'none', minHeight: touch ? 40 : 32, maxWidth: '45%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
          {fix.name}
        </Button>
      )}
      {others > 0 && (
        <ButtonBase aria-label={t('The next one')} onClick={() => goTo(view, next)} sx={{ flex: 'none', minHeight: touch ? 40 : 28, px: 1, borderRadius: '10px', bgcolor: 'action.hover', fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary' }}>
          {tn(others, '{n} more', '{n} more')}
        </ButtonBase>
      )}
    </Box>
  );
}

function Place({ status }) {
  const { line, column, chosen } = useStatus(status);
  return (
    <Tooltip title={t('Line {line}, column {column}', { line, column })}>
      <Typography variant="caption" color="textSecondary" sx={{ flex: 'none', fontSize: '0.8125rem', px: 1, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {chosen ? tn(chosen, '{n} letter', '{n} letters') : `${line}:${column}`}
      </Typography>
    </Tooltip>
  );
}

const Tool = ({ label, title = label, icon, ...rest }) => (
  <Tooltip title={title}>
    <IconButton aria-label={label} {...rest} sx={{ p: 0, width: 36, height: 36, minWidth: 36, minHeight: 36, borderRadius: '10px', ...rest.sx }}>
      <Icon of={icon} sx={{ fontSize: 20 }} />
    </IconButton>
  </Tooltip>
);

/** For a mouse and a keyboard. guide: whether it is open beside the code; onGuide: opens and closes it. */
export function StatusLine({ view, world, status, name, readOnly, isCode, guide, onGuide }) {
  const pieces = usePieces({ view, world, name });
  const mac = /Mac|iP/.test(navigator.platform || '');
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: 'none', minHeight: 48, px: 1, borderTop: 1, borderColor: 'divider' }}>
      {readOnly || !isCode ? <Box sx={{ flex: 1 }} /> : <Problem view={view} status={status} />}
      <Place status={status} />
      {!readOnly && isCode && (
        <Button size="small" color="inherit" startIcon={<AddRounded />} aria-haspopup="menu" onClick={pieces} sx={{ minHeight: 36, px: 1.5, borderRadius: '10px', flex: 'none' }}>
          {t('Insert')}
        </Button>
      )}
      <Tool label={t('Find')} title={t('Find ({keys})', { keys: mac ? '⌘F' : 'Ctrl+F' })} icon={SearchRounded} onClick={() => openSearchPanel(view)} />
      <Tool label={t('Guide beside the code')} icon={MenuBookOutlined} aria-pressed={guide} onClick={onGuide} sx={guide ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } : undefined} />
    </Box>
  );
}

const SIGNS = [['{ }', '{}', 1], ['( )', '()', 1], ['[ ]', '[]', 1], ["' '", "''", 1], ['.'], [','], [';'], ['='], ['=>', ' => '], ['!'], ['+'], ['-'], ['<'], ['>'], ['&&', ' && '], ['||', ' || '], ['`'], ['"'], [':', ': '], ['/'], ['$'], ['_']];
/** For fingers: the row over the keyboard of a phone. Nothing in it takes the focus away from the code. */
export function SignRow({ view, world }) {
  const stay = { onPointerDown: (e) => e.pointerType === 'mouse' && e.preventDefault(), onMouseDown: (e) => e.preventDefault(), tabIndex: -1 };
  const run = (fn) => () => {
    fn(view);
    view.focus();
  };
  const key = { minWidth: 42, height: 44, px: 1, flex: 'none', borderRadius: '10px', fontFamily: 'var(--mono)', fontSize: '1rem', whiteSpace: 'nowrap' };
  return (
    <Box role="toolbar" aria-label={t('Signs')} sx={{ display: 'flex', alignItems: 'center', flex: 'none', borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
      <IconButton {...stay} aria-label={t('What is this?')} onClick={run((v) => whatIsThis(v, world) || world.nothing())} sx={{ width: 48, height: 44, borderRadius: '10px', flex: 'none' }}>
        <HelpOutlineRounded sx={{ fontSize: 22 }} />
      </IconButton>
      <Box sx={{ display: 'flex', flex: 1, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, borderLeft: 1, borderColor: 'divider' }}>
        <ButtonBase {...stay} aria-label={t('Further in')} onClick={run(indentMore)} sx={key}><FormatIndentIncreaseRounded sx={{ fontSize: 22 }} /></ButtonBase>
        <ButtonBase {...stay} aria-label={t('Further out')} onClick={run(indentLess)} sx={key}><FormatIndentDecreaseRounded sx={{ fontSize: 22 }} /></ButtonBase>
        {SIGNS.map(([sign, text = sign, back]) => (
          <ButtonBase key={sign} {...stay} onClick={run((v) => typeIn(v, text, back))} sx={key}>{sign}</ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
/** What is wrong, in a row of its own over the signs: only there when something is. */
export function ProblemRow({ view, status }) {
  const { problems } = useStatus(status);
  return problems.length ? (
    <Box sx={{ flex: 'none', display: 'flex', borderTop: 1, borderColor: 'divider', px: 0.5, py: 0.25, bgcolor: 'background.default', '@media (max-height: 200px)': { display: 'none' } }}>
      <Problem view={view} status={status} touch />
    </Box>
  ) : null;
}
