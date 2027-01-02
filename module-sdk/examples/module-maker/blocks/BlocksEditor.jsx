// What a screen does, put together out of blocks. Blockly moves and draws them (editor/setup.js); here they are kept in the project, and around them is what the maker has
// everywhere: a word for who starts, the warning signs, ways to look closer, and a place for each screen that one comes back to.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, GlobalStyles, Typography, useTheme } from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import { language, Load, t } from 'notes-kit/react';
import { editData } from '../data/editData.js';
import { RunsAway } from '../logic/RunsAway.jsx';
import { setLogic } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { useBackCloses, useVeryWide, useWide } from '../ui/controls.jsx';
import { blockOf } from './catalogue.js';
import { topBlocks } from './edit.js';
import { Begin } from './editor/Begin.jsx';
import { FieldSheet, Said } from './editor/FieldSheet.jsx';
import { lookVars, STYLES } from './editor/look.js';
import { removeBlock } from './editor/menus.js';
import { SearchBlocks } from './editor/SearchBlocks.jsx';
import { makeBoard } from './editor/setup.js';
import { loadWords, wordsAreHere } from './editor/words.js';
import { ZoomBar } from './editor/ZoomBar.jsx';
import { codeFrom } from './generate.js';
import { useLights } from './useLights.js';

const SIDE = '9.25rem'; // the categories
const REST = 500; // ms after the last change, before the warning signs come: nobody is told that something is missing while still at it
const places = new Map(); // where one was in the blocks of each screen, for as long as the maker is open

export default function BlocksEditor({ name }) {
  const [ready, setReady] = useState(wordsAreHere());
  const wide = useWide();
  useEffect(() => void (ready || loadWords().then(() => setReady(true))), [ready]);
  if (!ready) return <Load from={{ loading: true }} />;
  // (Another language or another shape of the page is another set of blocks.)
  return <Board key={`${language()} ${wide}`} name={name} narrow={!wide} />;
}

function Board({ name, narrow }) {
  const open = useProject();
  const { project, view } = open;
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const font = theme.typography.fontFamily;
  const size = theme.look.size / 100;
  const host = useRef(null);
  const board = useRef(null);
  const now = useRef(open); // what the blocks ask about is always the newest
  const mine = useRef(null); // the blocks as they were told to the project last
  const [selected, setSelected] = useState(null);
  const [drawer, setDrawer] = useState(null);
  useBackCloses(narrow && !!drawer, () => board.current?.open(null));
  const [dragged, setDragged] = useState(false);
  const blocks = project.logic[name]?.blocks;
  const empty = !topBlocks(blocks).length;
  const begun = !empty && topBlocks(blocks).every(({ type, next }) => blockOf(type)?.is === 'when' && !next?.block); // (only “when …”, and nothing that happens then)
  const place = `${open.key} ${name} ${narrow}`;

  useLayoutEffect(() => {
    now.current = open;
    if (board.current) Object.assign(board.current.world, { project });
  });
  useLayoutEffect(() => {
    const world = {
      project: now.current.project,
      name,
      narrow,
      size,
      tell: (saved) => (world.project = setLogic(now.current.editor.project, name, { blocks: saved })),
      newData: (of) => editData(now.current, { of }),
      guide: (id) => now.current.setView({ guide: id }),
      said: (anchor, text) => now.current.show(Said, { anchor, text }),
      async comment(block) {
        const text = await now.current.show(FieldSheet, { kind: 'comment', value: block.getCommentText() || '' });
        if (text !== null && !block.isDeadOrDying()) block.setCommentText(text.trim() || null);
      },
      async write(field) {
        const { arg } = field;
        const root = field.getSourceBlock().getRootBlock();
        const text = await now.current.show(FieldSheet, { kind: arg.time ? 'time' : arg.write, value: field.getValue(), around: root.getFieldValue('PART') || undefined, screen: name });
        if (text !== null) field.take(text);
      },
    };
    const it = makeBoard(host.current, {
      narrow, dark, font, world,
      onSelect: setSelected,
      onDrawer: setDrawer,
      onDrag: setDragged,
      onChange(saved, { also }) {
        mine.current = saved;
        now.current.change((p) => also(setLogic(p, name, { use: 'blocks', blocks: saved })));
      },
    });
    board.current = Object.assign(it, { world });
    mine.current = now.current.project.logic[name]?.blocks;
    it.load(mine.current, { at: places.get(place) });
    const resized = new ResizeObserver(() => it.resize());
    resized.observe(host.current);
    document.fonts?.ready.then(() => board.current === it && it.refresh());
    const leave = () => it.commit();
    addEventListener('pagehide', leave, true);
    return () => {
      places.set(place, it.at());
      resized.disconnect();
      removeEventListener('pagehide', leave, true);
      board.current = null;
      it.dispose();
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- (it is made once; what changes comes in below)
  }, []);

  useEffect(() => {
    const draw = () => board.current.theme({ dark, font });
    draw();
    document.fonts?.addEventListener('loadingdone', draw); // (the files of the app's font come after its name, and blocks are as wide as their text)
    return () => document.fonts?.removeEventListener('loadingdone', draw);
  }, [dark, font]);
  useEffect(() => board.current.sized(size), [size]);

  // Undo, and what is renamed in the layout, come from outside: then the blocks are put in anew. Everything else about the project only changes what they say.
  const { data, screens } = project;
  useLayoutEffect(() => {
    if (blocks !== mine.current) {
      mine.current = blocks;
      board.current.load(blocks, { keep: true });
    } else board.current.refresh();
  }, [blocks, data, screens]);

  useEffect(() => {
    // (Who has just begun is told what comes next, see below, and not that something is missing.)
    const timer = setTimeout(() => board.current?.mark(codeFrom(blocks, { project: now.current.project, name }).problems.filter(({ level }) => !begun || level !== 'hint')), REST);
    return () => clearTimeout(timer);
  }, [blocks, data, screens, project.logic.shared, name, begun]);

  const there = useLights({ board, name, projectKey: open.key, now: [blocks, data, screens] });
  const beside = useVeryWide(); // the preview

  const wanted = view.reveal?.block;
  useEffect(() => {
    if (!wanted) return;
    board.current.reveal(wanted);
    now.current.setView({ reveal: null });
  }, [wanted]);

  return (
    <Box className="maker" sx={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', bgcolor: 'var(--b-paper)', '--b-width': SIDE }}>
      <GlobalStyles styles={{ ':root': lookVars(theme) }} />
      <style href="maker-blocks" precedence="blocks">{STYLES}</style>
      <SearchBlocks narrow={narrow} side={SIDE} drawer={drawer} board={board} />
      <Box ref={host} sx={{ position: 'absolute', inset: 0 }} />
      {empty && <Begin narrow={narrow} side={SIDE} name={name} hidden={!!drawer} add={(block) => board.current.add(block)} />}
      {begun && (
        <Typography variant="body2" color="textSecondary" sx={{ position: 'absolute', zIndex: 4, top: '42%', left: narrow ? 0 : SIDE, right: 0, px: 4, mx: 'auto', maxWidth: 360, textAlign: 'center', pointerEvents: 'none', opacity: drawer || dragged ? 0 : 1, transition: 'opacity 150ms' }}>
          {narrow ? t('Attach blocks from the panel below.') : t('Attach blocks from the left panel.')}
        </Typography>
      )}
      {!(narrow && empty) && <ZoomBar narrow={narrow} board={board} selected={selected} onDelete={() => board.current.selected() && removeBlock(board.current.selected())} />}
      {/* (Over the buttons, where there is no room beside them.) */}
      {beside && <RunsAway file={`${name}.js`} there={there} sx={{ left: SIDE, maxWidth: 360, '@media (max-width: 1440px)': { bottom: 88 } }} />}
      {dragged && <Bin narrow={narrow} />}
    </Box>
  );
}

/** Over the categories while something is moved: that is where it goes away. */
const Bin = ({ narrow }) => (
  <Box
    aria-hidden
    sx={{
      ...{ position: 'absolute', zIndex: 30, left: 0, bottom: 0, pointerEvents: 'none', display: 'grid', placeItems: 'center', color: 'text.secondary', bgcolor: 'var(--b-side)', opacity: 0.94 },
      ...(narrow ? { right: 0, height: 59 } : { top: 0, width: SIDE }),
      animation: 'maker-in 150ms',
      '@keyframes maker-in': { from: { opacity: 0 } },
    }}
  >
    <DeleteOutlined sx={{ fontSize: 30 }} />
  </Box>
);
