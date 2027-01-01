// The texts of the guide on the page: with links, lists, tables, pieces of code.
import { createContext, memo, useContext, useMemo, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import { copyText, say, snack, t } from 'notes-kit/react';
import { inlineOf } from './entry.js';
import { piecesOf } from './highlight.js';
import { codeColors, linkColor, MONO } from './look.js';
import { tg } from './words.js';

/** Where a link leads: go(id). */
export const Go = createContext(() => {});

/** A link to another entry. (It has an address so that it is one for the keyboard and for screen readers; nothing is ever opened by it.) */
export function To({ id, children, sx, ...rest }) {
  const go = useContext(Go);
  return (
    <Box
      component="a"
      href={`#${id}`}
      {...rest}
      onClick={(e) => {
        e.preventDefault();
        go(id);
      }}
      sx={[{ color: linkColor, textDecorationLine: 'underline', textDecorationColor: 'color-mix(in srgb, currentColor 35%, transparent)', textUnderlineOffset: '3px', borderRadius: '4px', '&:hover': { textDecorationColor: 'currentColor' }, '&:focus-visible': { outline: '2px solid', outlineOffset: '2px' } }, sx].flat()}
    >
      {children}
    </Box>
  );
}

const CODE = { ...MONO, fontSize: '0.9em', px: '5px', py: '1.5px', borderRadius: '6px', bgcolor: 'action.hover', overflowWrap: 'anywhere', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' };
/** A text with its links and its code. still: links can't be pressed, in something that is pressed as a whole. */
export const Words = memo(({ text, still = false }) =>
  inlineOf(tg(text)).map((piece, i) => {
    const inner = piece.code ? <Box component="code" key={i} sx={still ? MONO : CODE}>{piece.text}</Box> : piece.text;
    return piece.to && !still ? <To key={i} id={piece.to}>{inner}</To> : inner;
  }),
);

/** Code in its colours. */
export const Colored = memo(({ code, kind }) => piecesOf(code, kind).map(({ text, kind: as }, i) => (as ? <span key={i} data-as={as}>{text}</span> : text)));
const inColors = (theme) => Object.fromEntries(Object.entries(codeColors(theme)).map(([as, color]) => [`& [data-as=${as}]`, { color }]));

/** A box with code in it. What is too long scrolls in the box. */
export function CodeBox({ code, kind, label, sx }) {
  return (
    <Box
      component="pre"
      role="group"
      tabIndex={0}
      aria-label={label || t('Code')}
      sx={[
        { ...MONO, fontSize: '0.8125rem', lineHeight: 1.65, m: 0, p: '14px 18px', borderRadius: '16px', bgcolor: 'action.hover', overflowX: 'auto', overscrollBehaviorX: 'contain', tabSize: 2, whiteSpace: 'pre', maxWidth: '100%', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '2px' } },
        inColors,
        sx,
      ].flat()}
    >
      <Colored code={code} kind={kind} />
    </Box>
  );
}

/** A button that copies, and says that it did. */
export function CopyButton({ text, ...rest }) {
  const [done, setDone] = useState(0);
  const copy = () => {
    if (!copyText(text)) return void snack(t("That couldn't be copied. Mark the text and copy it by hand."));
    say(t('Copied'));
    clearTimeout(done);
    setDone(setTimeout(() => setDone(0), 2000));
    return undefined;
  };
  return (
    <Button startIcon={done ? <CheckRounded /> : <ContentCopyOutlined />} onClick={copy} {...rest} sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { bgcolor: (theme) => `color-mix(in srgb, ${theme.palette.primaryContainer.main}, ${theme.palette.primaryContainer.contrastText} 8%)` } }}>
      {done ? t('Copied') : t('Copy')}
    </Button>
  );
}

const Row = ({ one, auto }) => {
  const words = auto ? t : tg;
  return (
    <Box sx={{ py: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.25, rowGap: 0.25 }}>
        {one.title && <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>{t(one.title)}</Typography>}
        <Box component="span" sx={{ ...MONO, fontSize: one.title ? '0.8125rem' : '0.9375rem', color: one.title ? 'text.secondary' : 'text.primary', overflowWrap: 'anywhere' }}>{one.name}</Box>
        <Typography component="span" variant="body2" color="textSecondary">
          {tg(one.type)}
          {one.start != null ? (
            <>
              {', '}
              {auto ? t('at first') : t('otherwise')} <Box component="code" sx={{ ...MONO, fontSize: '0.9em', overflowWrap: 'anywhere' }}>{one.start}</Box>
            </>
          ) : (
            (one.of ? one.needed && `, ${t('needed')}` : !one.needed && one.optional && `, ${t('can be left out')}`)
          )}
          {one.range && `, ${one.range.map((n) => n ?? '…').join(' – ')}`}
        </Typography>
      </Box>
      {one.text && <Typography variant="body2" color="textSecondary" sx={{ mt: 0.25 }}>{auto ? words(one.text) : <Words text={one.text} />}</Typography>}
      {one.options && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', mt: 0.75 }}>
          {one.options.map(({ value, name }) => (
            <Box key={value} component="span" sx={{ fontSize: '0.8125rem', px: 1, py: '2px', borderRadius: '8px', bgcolor: 'action.hover', color: 'text.secondary' }}>
              <Box component="code" sx={{ ...MONO, fontSize: '0.75rem', color: 'text.primary' }}>{value}</Box> {t(name)}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};
/** What is passed, or what is in something: a row for each, those that belong to an object under its name. optional: whether it is said which can be left out. */
export function Rows({ rows, auto, optional = false }) {
  const groups = useMemo(() => rows.reduce((all, one) => {
    if (!all.length || all.at(-1).of !== one.of) all.push({ of: one.of, rows: [] });
    all.at(-1).rows.push(one);
    return all;
  }, []), [rows]);
  return groups.map(({ of, rows: some }, i) => {
    const list = some.map((one) => <Row key={one.name} one={{ ...one, optional }} auto={auto} />);
    if (!of) return <Box key={i}>{list}</Box>;
    return (
      <Box key={i} sx={{ mt: i ? 1 : 0 }}>
        <Typography variant="body2" color="textSecondary" sx={{ py: 0.5 }}>
          <Words text={t('In `{name}`:', { name: of })} />
        </Typography>
        <Box sx={{ pl: 2, borderLeft: 2, borderColor: 'divider' }}>{list}</Box>
      </Box>
    );
  });
}

// (On a phone the columns would be too narrow: there what is in a row stands under each other, and with more than two of them each says what it is.)
const STACKED = {
  '& tbody, & tr, & td': { display: 'block' },
  '& thead': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' },
  '& tbody tr': { px: 2, py: 1.25 },
  '& tbody tr:first-of-type': { borderTop: 0 },
  '& td, & td:first-of-type': { p: 0, width: 'auto' },
  '& td + td': { mt: 0.5, color: 'text.secondary' },
  '& td[data-name]::before': { content: 'attr(data-name) ": "', fontWeight: 600 },
};
const TableOf = ({ head, rows }) => (
  <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: '16px', position: 'relative' }}>
    <Box component="table" role="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', '& th, & td': { textAlign: 'start', verticalAlign: 'top', px: 2, py: 1.25, lineHeight: 1.55 }, '& th': { fontWeight: 600, color: 'text.secondary', fontSize: '0.8125rem' }, '& tbody tr': { borderTop: 1, borderColor: 'divider' }, '& td:first-of-type': { width: '38%', minWidth: 120 }, '& code': { overflowWrap: 'break-word' }, '@media (max-width: 599px)': STACKED }}>
      <thead role="rowgroup">
        <tr role="row">{head.map((one) => <th key={one} role="columnheader" scope="col">{tg(one)}</th>)}</tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row) => <tr key={row[0]} role="row">{row.map((cell, i) => <td key={i} role="cell" data-name={i && head.length > 2 ? tg(head[i]) : undefined}><Words text={cell} /></td>)}</tr>)}
      </tbody>
    </Box>
  </Box>
);

const LIST = { m: 0, pl: 3, display: 'grid', gap: 0.75, '& li::marker': { color: 'text.secondary' } };
function Piece({ piece }) {
  if (typeof piece === 'string') return <Typography variant="body1"><Words text={piece} /></Typography>;
  if (piece.heading) return <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, mt: 1.5 }}><Words text={piece.heading} /></Typography>;
  if (piece.code) return <CodeBox code={piece.code} kind={piece.kind === 'html' ? 'text' : piece.kind} />;
  if (piece.table) return <TableOf {...piece.table} />;
  if (piece.params) return <Box><Rows rows={piece.params} /></Box>;
  if (piece.list) return <Box component="ul" sx={LIST}>{piece.list.map((one) => <Typography key={one} component="li" variant="body1"><Words text={one} /></Typography>)}</Box>;
  if (piece.steps) {
    return (
      <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
        {piece.steps.map((one, i) => (
          <Box key={one} component="li" sx={{ display: 'flex', gap: 1.5 }}>
            <Box aria-hidden sx={{ flex: 'none', width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontSize: '0.8125rem', fontWeight: 600 }}>{i + 1}</Box>
            <Typography component="div" variant="body1" sx={{ pt: '2px', minWidth: 0 }}><Words text={one} /></Typography>
          </Box>
        ))}
      </Box>
    );
  }
  if (piece.tip) {
    return (
      <Box sx={{ display: 'flex', gap: 1.5, p: '14px 18px', borderRadius: '16px', bgcolor: 'action.hover' }}>
        <LightbulbOutlined sx={{ fontSize: 20, mt: '2px', color: linkColor }} />
        <Typography variant="body2" sx={{ minWidth: 0 }}><Words text={piece.tip} /></Typography>
      </Box>
    );
  }
  return null;
}
/** All of a body, one piece under the other. */
export const Body = ({ body, sx }) => <Box sx={[{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.75, lineHeight: 1.6 }, sx].flat()}>{body.map((piece, i) => <Piece key={i} piece={piece} />)}</Box>;
