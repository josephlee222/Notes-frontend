// One entry of the guide: what it is called, what it does, what goes in and comes out, an example, and where to go from here.
import { lazy, Suspense, useState } from 'react';
import { Box, Button, ButtonBase, Skeleton, Typography } from '@mui/material';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import FormatQuoteRounded from '@mui/icons-material/FormatQuoteRounded';
import PostAddOutlined from '@mui/icons-material/PostAddOutlined';
import { commas, Icon, language, snack, t, trouble } from 'notes-kit/react';
import { blocksFor, CHOSEN } from '../blocks/catalogue.js';
import { useProject } from '../state/useProject.jsx';
import { chapterOf, ENTRIES, entryOf } from './data/index.js';
import { errorsOf, isCode, nameOf, placesOf } from './entry.js';
import { putExample, targetOf, wholeOf } from './example.js';
import { ICONS, linkColor, MONO, wrongColor } from './look.js';
import { Body, CodeBox, CopyButton, Rows, To, Words } from './Rich.jsx';
import { tg } from './words.js';

const BlockPicture = lazy(() => import('../blocks/BlockPicture.jsx'));
/** How many pictures of blocks there are at first: each has to be drawn. */
const FEW = 3;
// (So many blocks belong to this one that none of them would say anything.)
const NO_BLOCKS = ['blocks-and-code'];

const Head = ({ children, sx }) => <Typography component="h3" variant="subtitle2" sx={[{ fontWeight: 600, mb: 0.75 }, sx].flat()}>{children}</Typography>;
const CHIP = { display: 'inline-flex', alignItems: 'center', minHeight: 28, px: 1.25, borderRadius: '10px', fontSize: '0.8125rem', fontWeight: 500 };
const Chip = ({ children }) => <Box component="span" sx={{ ...CHIP, bgcolor: 'action.hover', color: 'text.secondary' }}>{children}</Box>;

/** What is beside the name: what it needs, and where it works. */
function Chips({ entry }) {
  const places = placesOf(entry).map((name) => t(name));
  const isFunction = entry.chapter === 'sums' && entry.kind !== 'topic';
  const chips = [
    ...[entry.permission || []].flat().map((name) => (
      <To key={name} id={`permission:${name}`} sx={{ ...CHIP, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', textDecorationLine: 'none', '&:hover': { textDecorationLine: 'underline' } }}>
        {t('Needs: {permission}', { permission: tg(entryOf(`permission:${name}`).title) })}
      </To>
    )),
    places.length > 0 && <Chip key="places">{t('Only here: {places}', { places: commas(places) })}</Chip>,
    isFunction && <Chip key="sums">{entry.onlyCode || entry.id === 'FUNCTIONS' ? t('Only in code') : entry.onlySums ? t('Only in sums') : t('In sums and in code')}</Chip>,
    entry.pressed && <Chip key="pressed">{t('Can be pressed')}</Chip>,
    entry.edited && <Chip key="edited">{t('Can be filled in')}</Chip>,
    entry.holds && <Chip key="holds">{t('Holds other parts')}</Chip>,
  ].filter(Boolean);
  return chips.length > 0 && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.25 }}>{chips}</Box>;
}

/** The code of the example, to copy or to put where the module's own code is. */
function Example({ entry }) {
  const open = useProject();
  const target = open && !entry.given && !/^import\b/m.test(entry.example) ? targetOf(open.project, open.view) : null;
  const whole = wholeOf(entry.example);
  const put = () => {
    const { project, line } = putExample(open.project, target, entry.example);
    open.change(project);
    const after = open.editor.project;
    open.setView({ tab: 'logic', logic: target.name === open.view.screen ? null : target.name, guide: null, reveal: { line } });
    snack(t('The example is at the end of your code'), { undo: () => open.editor.project === after && open.undo() });
  };
  return (
    <Box component="section">
      <Head>{t('Example')}</Head>
      <CodeBox code={whole} label={t('Example')} sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider' }} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.25 }}>
        <CopyButton text={whole} />
        {target && <Button startIcon={<PostAddOutlined />} onClick={put}>{t('Put into the code')}</Button>}
      </Box>
    </Box>
  );
}

/** What the function gives, as it was worked out: [code, result]. */
const Tries = ({ tries }) => (
  <Box component="section">
    <Head>{t('Examples')}</Head>
    <Box sx={{ borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
      {tries.map(([code, out], i) => (
        <Box key={code} sx={{ px: 2, py: 1.25, ...(i && { borderTop: 1, borderColor: 'divider' }) }}>
          <CodeBox code={code} sx={{ p: 0, bgcolor: 'transparent', borderRadius: 0 }} />
          {out != null && (
            <Box sx={{ display: 'flex', gap: 1, mt: 0.25, color: 'text.secondary' }}>
              <Box component="span" aria-hidden sx={{ fontSize: '0.8125rem' }}>→</Box>
              <CodeBox code={typeof out === 'string' ? `'${out.replace(/\n/g, '\\n')}'` : JSON.stringify(out).replace(/"/g, "'").replace(/,/g, ', ')} label={t('What it gives')} sx={{ p: 0, bgcolor: 'transparent', borderRadius: 0 }} />
            </Box>
          )}
        </Box>
      ))}
    </Box>
  </Box>
);

/** The blocks that do the same. chosen: type -> what is chosen in it then */
function AsBlocks({ types, chosen = {} }) {
  const [all, setAll] = useState(false);
  const shown = all ? types : types.slice(0, FEW);
  return (
    // (Nothing at all when none of them could be drawn.)
    <Box component="section" sx={{ '&:has(> [data-blocks]:empty)': { display: 'none' } }}>
      <Head>{t('As a block')}</Head>
      <Suspense fallback={<Skeleton variant="rounded" height={48} sx={{ borderRadius: '12px', maxWidth: 260 }} />}>
        <Box data-blocks sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25, overflowX: 'auto' }}>
          {shown.map((type) => <BlockPicture key={type} type={type} fields={chosen[type]} />)}
        </Box>
      </Suspense>
      {types.length > shown.length && <Button size="small" onClick={() => setAll(true)} sx={{ mt: 1 }}>{t('Show all {n}', { n: types.length })}</Button>}
    </Box>
  );
}

const See = ({ ids, sx }) => (
  <Box component="section" sx={sx}>
    <Head>{t('See also')}</Head>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {ids.map((id) => {
        const entry = entryOf(id);
        return (
          <To key={id} id={id} sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 40, px: 1.75, borderRadius: '12px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', fontSize: '0.875rem', textDecorationLine: 'none', '&:hover': { bgcolor: 'action.hover' }, ...(entry && isCode(entry) && { ...MONO, fontSize: '0.8125rem' }) }}>
            {entry ? (isCode(entry) ? nameOf(entry) : tg(entry.title)) : tg(chapterOf(id).title)}
          </To>
        );
      })}
    </Box>
  </Box>
);

/** What people read about a permission before they agree, or about an error when nobody caught it. */
function Quote({ label, lines }) {
  return (
    <Box sx={{ display: 'flex', gap: 1.5, p: '14px 18px', borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <FormatQuoteRounded sx={{ fontSize: 22, color: linkColor }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', fontSize: '0.8125rem' }}>{label}</Typography>
        {lines.map((line, i) => <Typography key={line} variant="body2" sx={{ mt: 0.5, ...(lines.length > 1 && !i && { fontWeight: 600 }) }}>{line}</Typography>)}
      </Box>
    </Box>
  );
}

/** What can go wrong: with this call, and with every one. */
const Wrong = ({ own, common }) => (
  <section>
    <Head>{t('What can go wrong')}</Head>
    {own.length > 0 && (
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}>
        {own.map(({ code, text }) => (
          <Box key={code} component="li" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.25, px: 1.75, py: 1, borderRadius: '12px', bgcolor: 'action.hover' }}>
            <To id={`error:${code}`} sx={{ ...MONO, fontSize: '0.875rem', color: wrongColor }}>{code}</To>
            <Typography variant="body2" color="textSecondary" sx={{ minWidth: 0 }}><Words text={text} /></Typography>
          </Box>
        ))}
      </Box>
    )}
    {common.length > 0 && (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.25, rowGap: 0.5, mt: own.length ? 1.25 : 0 }}>
        <Typography variant="body2" color="textSecondary">{own.length ? t('And as with every call:') : t('As with every call:')}</Typography>
        {common.map((code) => <To key={code} id={`error:${code}`} sx={{ ...MONO, fontSize: '0.8125rem', color: wrongColor }}>{code}</To>)}
      </Box>
    )}
  </section>
);

const UNKNOWN = '?';
/** What the kit tells people about this error; nothing when it has no words of its own for it. */
const toldOf = (code) => [trouble({ code }, UNKNOWN)].filter((text) => text !== UNKNOWN);

/** The entry before this one, and the one after. */
function Around({ entry }) {
  const i = ENTRIES.indexOf(entry);
  return (
    <Box component="nav" aria-label={t('Go on reading')} sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 4, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
      {[ENTRIES[i - 1], ENTRIES[i + 1]].map((one, side) => (one ? (
        <To key={one.id} id={one.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 56, px: 1.25, py: 1, borderRadius: '12px', color: 'text.primary', textDecorationLine: 'none', justifyContent: side ? 'flex-end' : 'flex-start', textAlign: side ? 'end' : 'start', '&:hover': { bgcolor: 'action.hover' } }}>
          {!side && <ChevronLeftRounded sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />}
          <Box component="span" sx={{ minWidth: 0 }}>
            <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary' }}>{side ? t('Next') : t('Previous')}</Box>
            <Box component="span" sx={{ overflowWrap: 'anywhere', fontSize: '0.875rem', ...(isCode(one) && { ...MONO, fontSize: '0.8125rem' }) }}>{isCode(one) ? nameOf(one) : tg(one.title)}</Box>
          </Box>
          {!!side && <ChevronRightRounded sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />}
        </To>
      ) : <span key={side} />))}
    </Box>
  );
}

/** title: the element of the heading, which gets the focus when the page is another one; up: the way back, over it. */
export function Entry({ entry, title, up, compact }) {
  const code = isCode(entry);
  const isTopic = entry.kind === 'topic';
  const { own, common } = errorsOf(entry);
  const blocks = NO_BLOCKS.includes(entry.id) ? [] : blocksFor(entry.id);
  const tries = entry.tries && !entry.tries.every(([, out]) => out == null);
  const aside = !!(entry.example || tries || blocks.length);
  const icon = ICONS[entry.icon];
  const see = entry.see?.filter((id) => entryOf(id) || chapterOf(id)) || [];
  // (Beside each other where there is room in the column: what it does at the left, how it looks in use at the right.)
  const two = (sx) => (compact ? {} : { '@container guide (min-width: 820px)': sx });
  const PAD = { px: compact ? 2.5 : { xs: 2, sm: 4 } };
  return (
    <Box sx={{ display: 'grid', minHeight: '100%', gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start', ...(aside && two({ gridTemplateColumns: 'minmax(0, 1fr) clamp(320px, 45%, 520px)', gridTemplateRows: 'auto 1fr', alignContent: 'stretch' })) }}>
      <Box component="header" sx={{ ...PAD, pb: 2, minWidth: 0, maxWidth: 800 }}>
        {up}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {icon && <Box aria-hidden sx={{ flex: 'none', width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}><Icon of={icon} sx={{ fontSize: 22 }} /></Box>}
          <Typography ref={title} tabIndex={-1} component="h2" sx={{ outline: 'none', overflowWrap: 'anywhere', fontSize: compact ? '1.25rem' : { xs: '1.375rem', sm: '1.625rem' }, lineHeight: 1.3, ...(code ? { ...MONO, fontWeight: 500, letterSpacing: '-0.02em' } : { fontWeight: 600 }) }}>
            {code ? nameOf(entry) : entry.auto ? t(entry.title) : tg(entry.title)}
          </Typography>
          {!code && !isTopic && <Box component="code" sx={{ ...MONO, fontSize: '0.875rem', color: 'text.secondary' }}>{entry.code}</Box>}
        </Box>
        <Chips entry={entry} />
        <Typography variant="body1" color={isTopic ? undefined : 'textSecondary'} sx={{ mt: 1.25, lineHeight: 1.6, ...(isTopic && { fontSize: '1.0625rem' }) }}>{entry.auto ? t(entry.text) : <Words text={entry.text} />}</Typography>
        {code && !/^(?:errors|permissions|module-json)$/.test(entry.chapter) && <CodeBox code={entry.code} label={t('How it is written')} sx={{ mt: 2 }} />}
      </Box>

      {aside && (
        <Box sx={{ ...PAD, pb: 2.5, minWidth: 0, display: 'grid', gap: 3, alignContent: 'start', gridTemplateColumns: 'minmax(0, 1fr)', maxWidth: 800, ...two({ gridColumn: 2, gridRow: '1 / span 2', px: 3, pt: 3, pb: 4, bgcolor: 'action.hover' }) }}>
          {tries ? <Tries tries={entry.tries} /> : entry.example && <Example entry={entry} />}
          {blocks.length > 0 && <AsBlocks key={entry.id} types={blocks} chosen={CHOSEN[entry.id]} />}
          {see.length > 0 && <See ids={see} sx={{ display: 'none', ...two({ display: 'block' }) }} />}
        </Box>
      )}

      <Box sx={{ ...PAD, pb: 4, minWidth: 0, maxWidth: 800 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 3 }}>
          {entry.says && <Quote label={t('What people read before they agree')} lines={entry.says.map(tg)} />}
          {entry.chapter === 'errors' && !isTopic && toldOf(entry.code).length > 0 && <Quote label={t('What people read when your code says nothing else')} lines={toldOf(entry.code)} />}
          {entry.params?.length > 0 && <section><Head>{t('What you pass')}</Head><Rows rows={entry.params} optional /></section>}
          {entry.gives && (
            <section>
              <Head>{t('What you get')}</Head>
              <Typography variant="body1" sx={{ '&::first-letter': { textTransform: 'uppercase' } }}><Words text={entry.gives.type} />{entry.gives.text && <>{language() === 'en' ? '. ' : '。'}<Words text={entry.gives.text} /></>}</Typography>
              {entry.gives.fields && <Box sx={{ mt: 1 }}><Rows rows={entry.gives.fields} /></Box>}
            </section>
          )}
          {entry.fields && <section><Head>{entry.auto ? t('What can be set') : t('What it holds')}</Head><Rows rows={entry.fields} auto={entry.auto} /></section>}
          {entry.type && <section><Head>{t('What it is')}</Head><Typography variant="body1"><Words text={entry.type} /></Typography></section>}
          {entry.body && <Body body={entry.body} />}
          {own.length + common.length > 0 && <Wrong own={own} common={common} />}
        </Box>
        {see.length > 0 && <See ids={see} sx={{ mt: 3.5, ...(aside && two({ display: 'none' })) }} />}
        <Around entry={entry} />
      </Box>
    </Box>
  );
}
/** (For lists of entries.) */
export const Card = ({ children, onClick, sx }) => (
  <ButtonBase onClick={onClick} sx={[{ width: '100%', justifyContent: 'flex-start', textAlign: 'start', gap: 1.75, px: 2, py: 1.5, minHeight: 64, borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', alignItems: 'center', '&:hover': { bgcolor: 'action.hover' } }, sx].flat()}>{children}</ButtonBase>
);
