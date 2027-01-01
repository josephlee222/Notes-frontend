// The parts of the screen as a tree: to see what is in what, to find the small ones, and for who can't see the canvas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import WebAssetOutlined from '@mui/icons-material/WebAssetOutlined';
import { commas, Icon, t } from 'notes-kit/react';
import { kindOf } from '../model/catalogue.js';
import { findPart, fitPlace, placeOfScreen } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { dropInRows } from './drop.js';
import { iconOfPart } from './icons.js';
import { onPartKey } from './keys.js';
import { kindName, useDragging, usePlanner, wordsOf } from './Planner.jsx';
import { askName } from './Properties.jsx';

const BLUE = '#1a73e8';
const STEP = 18; // px further in for each level
const LEFT = 6;
const BAR = '$bar';

/** The rows that show, from above. closed: the names of those whose parts don't show. */
export function rowsOf(parts, closed) {
  const out = [];
  const go = (list, depth, inside) =>
    list.forEach((part, index) => {
      const holds = !!kindOf(part.type).holds;
      const open = holds && !closed.has(part.name);
      out.push({ key: part.name, name: part.name, part, depth, inside, index, holds, open, count: part.parts?.length || 0, last: index === list.length - 1, size: list.length });
      if (open) go(part.parts, depth + 1, part.name);
    });
  go(parts, 0, null);
  return out;
}

/** onPicked: one was pressed (the sheet of a phone goes then). */
export function Outline({ onPicked }) {
  const open = useProject();
  const planner = usePlanner();
  const { project, screen, parts, bar, selected, select, drag, grab, panes } = planner;
  const [closed, setClosed] = useState(() => new Set());
  const [cursor, setCursor] = useState(null); // the row the keyboard is on, when that isn't the selected one
  const tree = useRef(null);
  const dragging = useDragging();
  const isPage = placeOfScreen(project, screen) === 'page';
  const rows = useMemo(() => rowsOf(parts, closed), [parts, closed]);
  const head = useMemo(() => (isPage ? [{ key: BAR, name: null, depth: 0, holds: bar.length > 0, open: !closed.has(BAR), count: bar.length }, ...(closed.has(BAR) ? [] : bar.map((b) => ({ key: b.name, name: b.name, button: b, depth: 1, holds: false })))] : []), [isPage, bar, closed]);
  const all = [...head, ...rows];
  const at = all.some((r) => r.key === cursor) ? cursor : (selected ?? all[0]?.key);

  // What is selected on the canvas shows here, even when what it is in was closed.
  const [seen, setSeen] = useState(null);
  if (selected !== seen) {
    setSeen(selected);
    const around = (selected && findPart(project, selected)?.path.map((p) => p.name)) || [];
    if (around.some((name) => closed.has(name))) setClosed(new Set([...closed].filter((name) => !around.includes(name))));
    if (selected) setCursor(null);
  }
  useEffect(() => {
    if (selected) requestAnimationFrame(() => tree.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
  }, [selected]);

  const fold = (key, shut) => setClosed((was) => (was.has(key) === shut ? was : new Set(shut ? [...was, key] : [...was].filter((k) => k !== key))));
  const go = (row) => {
    if (!row) return;
    setCursor(row.key);
    select(row.name, { quiet: true });
    requestAnimationFrame(() => tree.current?.querySelector(`[data-row="${CSS.escape(row.key)}"]`)?.focus());
  };

  const rename = async (name) => {
    const now = await askName(open, name);
    setTimeout(() => document.activeElement === document.body && tree.current?.querySelector(`[data-row="${CSS.escape(now)}"]`)?.focus(), 80); // (its row is another one now)
  };

  useEffect(
    () =>
      drag.addTarget({
        id: 'outline',
        box: () => tree.current?.parentElement.getBoundingClientRect(),
        scroller: () => tree.current?.parentElement,
        find({ x, y }, what) {
          const nodes = tree.current.querySelectorAll('[data-part-row]');
          const measured = [...nodes].map((node, i) => {
            const { top, height } = node.getBoundingClientRect();
            return { ...rows[i], y: top, h: height };
          });
          const found = dropInRows(measured, { x, y }, { left: tree.current.getBoundingClientRect().left + LEFT + 20, step: STEP, moving: what.name });
          // (Right in tabs there are only tabs: it goes into the open one.)
          const into = fitPlace(project, { screen, inside: found.inside ?? undefined }, what.type ?? what.tile.type, panes)?.inside;
          return into && into !== found.inside ? { inside: into, row: into, where: 'in', same: false } : found;
        },
      }),
    [drag, rows, project, screen, panes],
  );
  const drop = dragging?.target?.id === 'outline' ? dragging.drop : null;

  const onKeyDown = (e) => {
    const i = all.findIndex((r) => r.key === at);
    const row = all[i];
    if (!row) return;
    const plain = !e.altKey && !e.ctrlKey && !e.metaKey;
    if (row.part && onPartKey(e, { ...planner, selected: row.name })) {
      // (Once it has moved the focus goes with it.)
      requestAnimationFrame(() => requestAnimationFrame(() => tree.current?.querySelector('[tabindex="0"]')?.focus()));
    } else if (!plain) return;
    else if (e.key === 'ArrowDown') go(all[i + 1]);
    else if (e.key === 'ArrowUp') go(all[i - 1]);
    else if (e.key === 'Home') go(all[0]);
    else if (e.key === 'End') go(all.at(-1));
    else if (e.key === 'ArrowRight' && row.holds && !row.open) fold(row.key, false);
    else if (e.key === 'ArrowRight') go(row.open && row.count ? all[i + 1] : null);
    else if (e.key === 'ArrowLeft' && row.holds && row.open && row.count) fold(row.key, true);
    else if (e.key === 'ArrowLeft') go(all.findLast((r, n) => n < i && r.depth < row.depth));
    else if (e.key === 'Enter' || e.key === ' ') {
      select(row.name);
      planner.edit();
    } else if (e.key === 'F2' && row.name) rename(row.name);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <Box ref={tree} role="tree" aria-label={t('Parts of this screen')} onKeyDown={onKeyDown} sx={{ mx: -0.75, pb: 2 }}>
      {all.map((row) => {
        const on = row.name ? row.name === selected : !selected && row.key === BAR;
        const words = row.part ? wordsOf(row.part) : row.button?.label;
        return (
          <Row
            key={row.key}
            {...{ row, on, words }}
            kind={row.part ? kindName(row.part) : row.button ? '' : t('At the top')}
            focusable={row.key === at}
            mark={drop && !drop.same && drop.row === row.name && row.part ? drop : null}
            lit={drop?.where === 'in' && drop.row === row.name && !!row.part}
            away={dragging?.what.name === row.name && !!row.part}
            onFold={() => fold(row.key, row.open)}
            onPick={() => {
              setCursor(row.key);
              select(row.name);
              onPicked?.(row.name);
            }}
            onGrab={row.part ? (e) => grab(e, row.part) : undefined}
            onRename={row.name ? () => rename(row.name) : undefined}
          />
        );
      })}
      {!rows.length && <Typography variant="body2" color="textSecondary" sx={{ px: 1.5, py: 2 }}>{t('No parts yet.')}</Typography>}
    </Box>
  );
}

/** mark: the drop that shows at this row; lit: something would go into it; away: it is the one that is dragged. */
function Row({ row, on, words, kind, focusable, mark, lit, away, onFold, onPick, onGrab, onRename }) {
  const { depth, holds, open, part, button, size, index } = row;
  const icon = part ? iconOfPart(part) : button ? button.icon?.d || HighlightAltOutlined : WebAssetOutlined;
  return (
    <Box
      role="treeitem"
      data-row={row.key}
      data-part-row={part ? '' : undefined}
      aria-level={depth + 1}
      aria-selected={on}
      aria-expanded={holds ? open : undefined}
      aria-setsize={part ? size : undefined}
      aria-posinset={part ? index + 1 : undefined}
      aria-label={commas(kind, words, part?.name)}
      tabIndex={focusable ? 0 : -1}
      onPointerDown={onGrab}
      onClick={onPick}
      onDoubleClick={onRename}
      onContextMenu={(e) => e.preventDefault()}
      sx={{
        ...{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1, minHeight: 38, pr: 1, borderRadius: '10px', cursor: 'default', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'pan-y', outlineOffset: '-2px' },
        '&:focus-visible': { outline: '2px solid var(--focus)' },
        '&:hover': { bgcolor: on ? undefined : 'action.hover' },
        '@media (pointer: coarse)': { minHeight: 46 },
        ...(on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }),
        ...(lit && { boxShadow: `inset 0 0 0 2px ${BLUE}` }),
        ...(away && { opacity: 0.45 }),
      }}
      style={{ paddingLeft: LEFT + depth * STEP }}
    >
      <Box
        component="span"
        aria-hidden
        onClick={holds ? (e) => (e.stopPropagation(), onFold()) : undefined}
        onPointerDown={holds ? (e) => e.stopPropagation() : undefined}
        sx={{ width: 20, height: 32, display: 'grid', placeItems: 'center', flex: 'none', mr: -0.5, color: on ? 'inherit' : 'text.secondary', position: 'relative', '@media (pointer: coarse)': { '&::after': { content: '""', position: 'absolute', inset: '-7px -8px' } } }}
      >
        {holds && row.count > 0 && <ExpandMoreRounded sx={{ fontSize: 20, transition: 'transform 200ms', transform: open ? 'none' : 'rotate(-90deg)' }} />}
      </Box>
      <Icon of={icon} sx={{ fontSize: 19, flex: 'none', color: on ? 'inherit' : 'text.secondary' }} />
      <Box component="span" sx={{ flex: '1 1 auto', minWidth: 40, fontSize: '0.875rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{words || kind}</Box>
      {part?.props.showWhen && <VisibilityOutlined titleAccess={t('Only shows when {sum}', { sum: part.props.showWhen })} sx={{ fontSize: 16, flex: 'none', opacity: 0.7 }} />}
      {part && <Box component="span" sx={{ flex: 'none', maxWidth: '42%', fontFamily: 'var(--mono)', fontSize: '0.75rem', opacity: 0.65, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{part.name}</Box>}
      {mark && mark.where !== 'in' && (
        <Box aria-hidden data-testid="outline-line" sx={{ position: 'absolute', right: 4, height: 3, borderRadius: 1, bgcolor: BLUE, pointerEvents: 'none', zIndex: 1, '&::before': { content: '""', position: 'absolute', left: -4, top: -3, width: 9, height: 9, borderRadius: '50%', border: `2px solid ${BLUE}`, bgcolor: 'background.paper', boxSizing: 'border-box' } }} style={{ left: LEFT + 22 + mark.depth * STEP, [mark.where === 'before' ? 'top' : 'bottom']: -1.5 }} />
      )}
    </Box>
  );
}
