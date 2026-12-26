// Public, read-only pages for published notebooks: /u/<username>, /u/<username>/<slug> and
// /u/<username>/<slug>/<noteId>. No account is needed to read them.
import { useEffect, useMemo, useState } from 'react';
import { AppBar, Box, Breadcrumbs, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, IconButton, Link, Stack, Toolbar, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { LABEL_COLORS } from '../labels';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import ArrowBack from '@mui/icons-material/ArrowBack';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Api } from '../api';
import Markdown from '../components/Markdown';
import PreviewLines from '../components/PreviewLines';
import { getToken } from '../api';
import { useLoad } from '../useReset';
import { formatDate } from '../format';
import { locale, num, t, tn, tx } from '../i18n';

const fmtDate = (s) => (s ? formatDate(new Date(s), { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const leaf = (label) => (label || '').split('/').pop();

// Chapters: a published label's nested labels (travel/Japan 2027, travel/Japan 2027/Tokyo) become
// chapters and sub-chapters. A note sits in its deepest label under the notebook's label.
function chapterOf(tags, label) {
  const lo = (label || '').toLowerCase();
  let best = null;
  for (const t of tags || []) {
    const tl = t.toLowerCase();
    if (tl === lo) best = best ?? '';
    else if (tl.startsWith(lo + '/')) {
      const rel = t.slice(lo.length + 1);
      if (best == null || rel.split('/').length > best.split('/').length) best = rel;
    }
  }
  return best ?? '';
}

function buildChapters(notes, label) {
  const root = { name: '', path: '', key: '', notes: [], children: new Map(), depth: 0 };
  for (const n of notes) {
    let node = root;
    const rel = chapterOf(n.tags, label);
    if (rel)
      for (const seg of rel.split('/')) {
        const k = seg.toLowerCase();
        if (!node.children.has(k)) {
          const path = node.path ? `${node.path}/${seg}` : seg;
          node.children.set(k, { name: seg, path, key: path.toLowerCase(), notes: [], children: new Map(), depth: node.depth + 1 });
        }
        node = node.children.get(k);
      }
    node.notes.push(n);
  }
  return root;
}
const kids = (node) => [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name, locale(), { numeric: true, sensitivity: 'base' }));
const countOf = (node) => node.notes.length + kids(node).reduce((a, c) => a + countOf(c), 0);
const findChapter = (node, key) => {
  if (node.key === key) return node;
  for (const c of node.children.values()) {
    const f = findChapter(c, key);
    if (f) return f;
  }
  return null;
};
const anchor = (key) => 'c-' + key.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase();
const chapterLink = (username, slug, key) => `/u/${username}/${slug}${key ? `?chapter=${encodeURIComponent(key)}` : ''}`;

// Keeps the page's description and Open Graph tags in step for browsers and apps that run scripts
// (crawlers that don't are served by the server-rendered preview route).
function setMeta(title, description) {
  document.title = title;
  const put = (attr, key, value) => {
    let el = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', value || '');
  };
  put('name', 'description', description);
  put('property', 'og:title', title);
  put('property', 'og:description', description);
  put('property', 'og:url', location.href);
}

function usePublic(fn, deps) {
  const { data = null, error, cause } = useLoad(true, fn, deps, {
    keepData: false,
    onError: (e) => (e.status === 404 ? t("This page doesn't exist or isn't published any more.") : e.status === 0 ? t('You are offline.') : e.message),
  });
  return { data: error ? null : data, error, missing: cause?.status === 404 };
}

function Shell({ back, title, children, wide }) {
  const nav = useNavigate();
  const signedIn = !!getToken();
  return (
    // With the contents list beside the notes, the page scrolls inside its own box under a fixed
    // top bar. iPad Safari moved the pinned contents list while its toolbars collapsed when the
    // whole window scrolled.
    <Box sx={wide ? { height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' } : { minHeight: '100dvh', bgcolor: 'background.default' }}>
      <AppBar position={wide ? 'static' : 'sticky'} sx={{ pt: 'env(safe-area-inset-top)', flexShrink: 0 }}>
        <Toolbar>
          {back ? (
            <IconButton edge="start" color="inherit" aria-label={t('Back')} component={RouterLink} to={back} onClick={(e) => history.state?.idx > 0 && (e.preventDefault(), nav(-1))}>
              <ArrowBack />
            </IconButton>
          ) : (
            <EditNoteRounded sx={{ color: 'primary.main', mr: 0.5 }} />
          )}
          <Typography variant="h6" sx={{ flex: 1, ml: 1, fontWeight: 500 }} noWrap>
            {title}
          </Typography>
          {/* Visitors are offered sign-in; people already signed in go back to their notes. */}
          <Button variant={signedIn ? 'contained' : 'text'} color={signedIn ? 'primary' : 'inherit'} size="small" href="/" sx={{ flexShrink: 0 }}>
            {signedIn ? t('Open my notes') : t('Sign in')}
          </Button>
        </Toolbar>
      </AppBar>
      <Box id={wide ? 'pub-scroll' : undefined} sx={wide ? { flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' } : { display: 'contents' }}>
      <Box component="main" sx={{ maxWidth: wide ? 1160 : 820, mx: 'auto', px: { xs: 2, sm: 3 }, py: 3, pb: 'calc(32px + env(safe-area-inset-bottom))' }}>
        {children}
      </Box>
      <Box component="footer" sx={{ textAlign: 'center', pb: 'calc(24px + env(safe-area-inset-bottom))', typography: 'caption', color: 'text.secondary' }}>
        {tx('Made with {app}', {
          app: (
            <Box component="a" href="/" sx={{ color: 'inherit', fontWeight: 600 }}>
              Cloud Notepad
            </Box>
          ),
        })}
      </Box>
      </Box>
    </Box>
  );
}

// A missing page points somewhere useful: the notebook a note was in, or the author's other notebooks.
const Status = ({ error, missing, links = [] }) =>
  error ? (
    <Stack spacing={1.5} sx={{ mt: 8, alignItems: 'center', textAlign: 'center', color: 'text.secondary' }}>
      {missing && <MenuBookOutlined sx={{ fontSize: 64, color: 'primary.main' }} />}
      <Typography color={missing ? 'text.primary' : 'text.secondary'} variant={missing ? 'h6' : 'body1'}>
        {error}
      </Typography>
      {missing &&
        links.map(([to, label]) => (
          <Button key={to} component={RouterLink} to={to} variant="outlined">
            {label}
          </Button>
        ))}
    </Stack>
  ) : (
    <Box sx={{ mt: 6, display: 'flex', justifyContent: 'center' }}>
      <CircularProgress />
    </Box>
  );

const byline = (user) => user?.display_name || `@${user?.username}`;

function UserPage({ username }) {
  const { data, error } = usePublic(() => Api.publicUser(username), [username]);
  useEffect(() => {
    if (data) setMeta(`${byline(data.user)} · Cloud Notepad`, t('Public notebooks by {name}', { name: byline(data.user) }));
  }, [data]);
  return (
    <Shell title={data ? byline(data.user) : t('Notebooks')}>
      {!data ? (
        <Status error={error} />
      ) : (
        <>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            {byline(data.user)}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {t('Public notebooks')}
          </Typography>
          {!data.notebooks?.length && <Typography color="text.secondary">{t('No published notebooks yet.')}</Typography>}
          <Stack spacing={1.5}>
            {(data.notebooks || []).map((nb) => (
              <Card key={nb.slug} variant="outlined">
                <CardActionArea component={RouterLink} to={`/u/${username}/${nb.slug}`}>
                  <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <MenuBookOutlined sx={{ color: 'primary.main', mt: 0.25 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.35 }}>
                        {nb.title || leaf(nb.label)}
                      </Typography>
                      {nb.description && (
                        <Typography variant="body2" color="text.secondary">
                          {nb.description}
                        </Typography>
                      )}
                      {nb.chapters?.length > 0 && (
                        <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
                          {nb.chapters.join(' · ')}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {tn(nb.note_count, '{n} note', '{n} notes')}
                      </Typography>
                    </Box>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Stack>
        </>
      )}
    </Shell>
  );
}

function NoteCard({ n, to }) {
  // Cards in a row stretch to the tallest one, so the link fills the whole card and the date
  // sits at the bottom, lined up across the row.
  return (
    <Card variant="outlined" sx={{ breakInside: 'avoid', height: '100%' }}>
      <CardActionArea component={RouterLink} to={to} sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' }}>
        <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.35 }}>
            {n.title || t('Untitled')}
          </Typography>
          {n.preview != null ? (
            <Box sx={{ mt: 0.5 }}>
              <PreviewLines md={n.preview} />
            </Box>
          ) : (
            n.excerpt && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>
                {n.excerpt.replace(/<[^>]*>?/g, '').replace(/[#*_`>[\]]+/g, '').replace(/\s+/g, ' ').trim()}
              </Typography>
            )
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 'auto', pt: 1 }}>
            {t('Updated {date}', { date: fmtDate(n.updated_at) })}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

const cardGrid = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(280px, 1fr))' }, gap: 1.5 };

// One chapter: its heading, its notes, then its sub-chapters.
function Section({ node, username, slug, top, base = 0 }) {
  const list = kids(node);
  return (
    <Box
      component="section"
      id={node.key ? anchor(node.key) : undefined}
      aria-labelledby={node.key ? `${anchor(node.key)}-h` : undefined}
      // Sub-chapters sit inside their chapter: indented behind a thin rule, like the contents list.
      sx={{ scrollMarginTop: { xs: 80, md: 16 }, mt: top ? 0 : node.depth > 1 ? 3 : 5, ...(node.depth > 1 && !top ? { borderLeft: 2, borderColor: 'divider', pl: { xs: 1.5, sm: 2.5 } } : {}) }}
    >
      {/* The parent line is left out for chapters the reader has already picked. */}
      {node.key && node.path.split('/').slice(base, -1).length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {node.path.split('/').slice(base, -1).join(' › ')} ›
        </Typography>
      )}
      {node.key && (
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1.5 }}>
          <Typography id={`${anchor(node.key)}-h`} variant={node.depth > 1 ? 'h6' : 'h5'} component={node.depth > 1 ? 'h3' : 'h2'} sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
            {node.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
            {tn(countOf(node), '{n} note', '{n} notes')}
          </Typography>
        </Box>
      )}
      {node.notes.length > 0 && (
        <Box sx={cardGrid}>
          {node.notes.map((n) => (
            <NoteCard key={n.id} n={n} to={`/u/${username}/${slug}/${n.id}`} />
          ))}
        </Box>
      )}
      {list.map((c) => (
        <Section key={c.key} node={c} username={username} slug={slug} base={base} />
      ))}
    </Box>
  );
}

// Wide screens: a contents list beside the chapters that follows your place on the page.
function Contents({ root, username, slug, active, colors, label }) {
  const item = (node) => {
    const on = active === node.key;
    return (
      <Box component="li" key={node.key} sx={{ listStyle: 'none' }}>
        <Link
          component={RouterLink}
          to={chapterLink(username, slug, node.key)}
          replace
          underline="none"
          aria-current={on ? 'location' : undefined}
          sx={{
            display: 'flex',
            gap: 1,
            py: 0.75,
            pl: 1.5 + (node.depth - 1) * 1.5,
            pr: 1.5,
            borderRadius: '20px',
            color: on ? 'primaryContainer.contrastText' : 'text.secondary',
            bgcolor: on ? 'primaryContainer.main' : 'transparent',
            fontWeight: on ? 600 : 400,
            typography: 'body2',
            '&:hover': { bgcolor: on ? 'primaryContainer.main' : 'action.hover' },
          }}
        >
          {/* A chapter's own label colour, as in the app's label list. */}
          {colors && node.path && LABEL_COLORS[colors[`${label}/${node.path}`.toLowerCase()]] && (
            <Box component="span" aria-hidden sx={{ width: 8, height: 8, mt: '7px', borderRadius: '50%', flexShrink: 0, bgcolor: LABEL_COLORS[colors[`${label}/${node.path}`.toLowerCase()]] }} />
          )}
          <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{node.name}</Box>
          <Box component="span" sx={{ opacity: 0.8 }}>{num(countOf(node))}</Box>
        </Link>
        {node.children.size > 0 && (
          <Box component="ul" sx={{ m: 0, p: 0 }}>
            {kids(node).map(item)}
          </Box>
        )}
      </Box>
    );
  };
  return (
    <Box component="nav" aria-label={t('Contents')} sx={{ position: 'sticky', top: 24, maxHeight: 'calc(var(--app-h) - 112px - env(safe-area-inset-top))', overflowY: 'auto' }}>
      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, display: 'block' }}>
        {t('Contents')}
      </Typography>
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {root.notes.length > 0 && item({ key: '__general', name: t('General', { ctx: 'chapter' }), depth: 1, children: new Map(), notes: root.notes, path: '' })}
        {kids(root).map(item)}
      </Box>
    </Box>
  );
}

// The picked chapter uses the same pale tonal colour as the contents list on wide screens.
function ChapterChip({ label, on, onClick, small }) {
  return (
    <Chip
      label={label}
      onClick={onClick}
      size={small ? 'small' : 'medium'}
      variant={on ? 'filled' : 'outlined'}
      aria-pressed={on}
      sx={on ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontWeight: 600, borderColor: 'transparent', '&:hover, &.Mui-focusVisible': { bgcolor: 'primaryContainer.main' } } : undefined}
    />
  );
}

// Up to five chips wrap onto more lines; more than that scroll sideways, with a fade at the
// right edge so it's clear there are more.
function ChipRow({ children, small, label }) {
  const count = [children].flat(2).filter(Boolean).length;
  const wrap = count <= 5;
  return (
    <Box aria-label={label} sx={{ position: 'relative', pt: small ? 1 : 0 }}>
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        sx={{
          px: { xs: 2, sm: 3 },
          pb: 0.5,
          ...(wrap
            ? { flexWrap: 'wrap', rowGap: 1 }
            : {
                overflowX: 'auto',
                scrollbarWidth: 'none',
                '&::-webkit-scrollbar': { display: 'none' },
                maskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
                WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
                '& > :last-child': { mr: 5 },
              }),
        }}
      >
        {children}
      </Stack>
    </Box>
  );
}

function NotebookPage({ username, slug }) {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const [params, setParams] = useSearchParams();
  const chapter = (params.get('chapter') || '').toLowerCase();
  const { data, error, missing } = usePublic(() => Api.publicNotebook(username, slug), [username, slug]);
  const nb = data?.notebook;
  const root = useMemo(() => (data ? buildChapters(data.notes, nb.label) : null), [data, nb]);
  const chaptered = !!root && root.children.size > 0;
  const [active, setActive] = useState('');
  useEffect(() => {
    if (nb) setMeta(t('{title} · by {name}', { title: nb.title || leaf(nb.label), name: byline(data.user) }), nb.description || tn(data.notes.length, '{n} note', '{n} notes'));
  }, [nb, data]);
  // Wide screens show every chapter and jump to the one in the address; phones show just that chapter.
  useEffect(() => {
    if (!chaptered || !wide) return;
    if (!chapter) return;
    const el = document.getElementById(anchor(chapter));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }, [chapter, chaptered, wide]);
  // Highlight the chapter being read in the contents list.
  useEffect(() => {
    if (!chaptered || !wide) return;
    const els = [...document.querySelectorAll('main section[id^="c-"]')];
    const onScroll = () => {
      let cur = '';
      // The chapter that has reached a third of the way down the reading area is the one being read.
      const box = document.getElementById('pub-scroll');
      const line = box ? box.getBoundingClientRect().top + box.clientHeight / 3 : window.innerHeight / 3;
      for (const el of els) if (el.getBoundingClientRect().top < line) cur = el.id;
      const keys = [...(root.notes.length ? ['__general'] : []), ...flatChapters(root).slice(1).map((c) => c.key)];
      // At the very bottom the last chapters can't reach the top, so trust the one picked from the contents.
      const sc = document.getElementById('pub-scroll');
      const atEnd = sc ? sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4 : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const picked = new URLSearchParams(location.search).get('chapter')?.toLowerCase();
      if (atEnd && picked && keys.includes(picked)) return setActive(picked);
      setActive(keys.find((k) => anchor(k) === cur) || keys[0] || '');
    };
    onScroll();
    const target = document.getElementById('pub-scroll') || window;
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, [chaptered, wide, root, chapter]);

  const shown = chaptered && !wide && chapter ? findChapter(root, chapter) : null;
  const top = chaptered && chapter ? chapter.split('/')[0] : '';
  const topNode = top ? root.children.get(top) : null;
  const pick = (key) => setParams(key ? { chapter: key } : {}, { replace: true });
  const title = nb ? nb.title || leaf(nb.label) : t('Notebook');
  return (
    <Shell back={`/u/${username}`} title={title} wide={chaptered && wide}>
      {!data ? (
        <Status error={error} missing={missing} links={[[`/u/${username}`, t('See other notebooks by @{name}', { name: username })]]} />
      ) : (
        <Box sx={chaptered && wide ? { display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 4, alignItems: 'start' } : undefined}>
          {chaptered && wide && <Contents root={root} username={username} slug={slug} active={active} colors={data.label_colors} label={nb.label} />}
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: nb.description ? 1 : 3 }}>
              {tx('By {name}', { name: <RouterLink to={`/u/${username}`} style={{ color: 'inherit' }}>{byline(data.user)}</RouterLink> })} ·{' '}
              {chaptered
                ? tn(data.notes.length, '{n} note in {chapters}', '{n} notes in {chapters}', { chapters: tn(root.children.size, '{n} chapter', '{n} chapters') })
                : tn(data.notes.length, '{n} note', '{n} notes')}
            </Typography>
            {nb.description && <Typography sx={{ mb: 3, whiteSpace: 'pre-wrap' }}>{nb.description}</Typography>}
            {!data.notes.length && <Typography color="text.secondary">{t('This notebook has no notes yet.')}</Typography>}

            {/* Phones and small tablets: chips pick a chapter, and a second row its sub-chapters. */}
            {chaptered && !wide && (
              <Box role="group" aria-label={t('Chapters')} sx={{ mx: { xs: -2, sm: -3 }, mb: 2 }}>
                <ChipRow>
                  <ChapterChip label={`${t('All')} · ${num(data.notes.length)}`} on={!chapter} onClick={() => pick('')} />
                  {root.notes.length > 0 && <ChapterChip label={`${t('General', { ctx: 'chapter' })} · ${num(root.notes.length)}`} on={chapter === '__general'} onClick={() => pick('__general')} />}
                  {kids(root).map((c) => (
                    <ChapterChip key={c.key} label={`${c.name} · ${num(countOf(c))}`} on={top === c.key} onClick={() => pick(c.key)} />
                  ))}
                </ChipRow>
                {topNode && topNode.children.size > 0 && (
                  <ChipRow small label={t('Inside {name}', { name: topNode.name })}>
                    {flatChapters(topNode).slice(1).map((c) => (
                      <ChapterChip key={c.key} small label={`${c.path.split('/').slice(1).join(' › ')} · ${num(countOf(c))}`} on={chapter === c.key} onClick={() => pick(chapter === c.key ? topNode.key : c.key)} />
                    ))}
                  </ChipRow>
                )}
              </Box>
            )}

            {!chaptered ? (
              <Stack spacing={1.5}>
                {data.notes.map((n) => (
                  <NoteCard key={n.id} n={n} to={`/u/${username}/${slug}/${n.id}`} />
                ))}
              </Stack>
            ) : chapter === '__general' && !wide ? (
              <Box sx={cardGrid}>
                {root.notes.map((n) => (
                  <NoteCard key={n.id} n={n} to={`/u/${username}/${slug}/${n.id}`} />
                ))}
              </Box>
            ) : shown ? (
              <Section node={shown} username={username} slug={slug} top base={shown.depth} />
            ) : (
              <>
                {root.notes.length > 0 && (
                  <Box component="section" id="c-general" aria-labelledby="c-general-h" sx={{ scrollMarginTop: { xs: 80, md: 16 } }}>
                    <Typography id="c-general-h" variant="h5" component="h2" sx={{ fontWeight: 600, mb: 1.5 }}>
                      {t('General', { ctx: 'chapter' })}
                    </Typography>
                    <Box sx={cardGrid}>
                      {root.notes.map((n) => (
                        <NoteCard key={n.id} n={n} to={`/u/${username}/${slug}/${n.id}`} />
                      ))}
                    </Box>
                  </Box>
                )}
                {kids(root).map((c, i) => (
                  <Section key={c.key} node={c} username={username} slug={slug} top={i === 0 && !root.notes.length} />
                ))}
              </>
            )}
          </Box>
        </Box>
      )}
    </Shell>
  );
}

const flatChapters = (node) => [node, ...kids(node).flatMap(flatChapters)];

function NotePage({ username, slug, noteId }) {
  const nav = useNavigate();
  const { data, error, missing } = usePublic(() => Api.publicNote(username, slug, noteId), [username, slug, noteId]);
  // The notebook's note list lets [[links]] between published notes work.
  const { data: list } = usePublic(() => Api.publicNotebook(username, slug), [username, slug]);
  const note = data?.note;
  useEffect(() => {
    if (note) setMeta(note.title || t('Untitled'), (note.content || '').replace(/[#>*_`~|[\]()!-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160));
    (document.getElementById('pub-scroll') || window).scrollTo(0, 0);
  }, [note, data]);
  const find = (t) => (list?.notes || []).find((n) => n.id === t || (n.title || '').trim().toLowerCase() === t.trim().toLowerCase());
  // Where this note sits: notebook › chapter › sub-chapter, and its neighbours in that chapter.
  const nbLabel = data?.notebook.label;
  const crumbs = useMemo(() => {
    if (!note || !nbLabel) return [];
    const rel = chapterOf(note.tags, nbLabel);
    if (!rel) return [];
    const segs = rel.split('/');
    return segs.map((name, i) => ({ name, key: segs.slice(0, i + 1).join('/').toLowerCase() }));
  }, [note, nbLabel]);
  // Reading order runs through the whole notebook: General, then each chapter and its
  // sub-chapters. At the end of a chapter the next card leads into the next chapter.
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const root = useMemo(() => (list ? buildChapters(list.notes, list.notebook.label) : null), [list]);
  const chaptered = !!root && root.children.size > 0;
  const [prev, next] = useMemo(() => {
    if (!root || !note) return [null, null];
    const order = [
      ...root.notes.map((n) => ({ n, ch: { key: '', name: t('General', { ctx: 'chapter' }) } })),
      ...flatChapters(root)
        .slice(1)
        .flatMap((c) => c.notes.map((n) => ({ n, ch: c }))),
    ];
    const i = order.findIndex((o) => o.n.id === note.id);
    if (i < 0) return [null, null];
    const mine = order[i].ch.key;
    const tag = (o) => o && { ...o.n, chapter: o.ch.key === mine ? null : o.ch.name };
    return [tag(order[i - 1]), tag(order[i + 1])];
  }, [root, note]);
  const nbTitle = data ? data.notebook.title || leaf(data.notebook.label) : '';
  const here = crumbs.length ? crumbs[crumbs.length - 1] : null;
  return (
    <Shell back={chapterLink(username, slug, here?.key || '')} title={data ? nbTitle : t('Note')} wide={chaptered && wide}>
      {!data ? (
        <Status error={error} missing={missing} links={[[`/u/${username}/${slug}`, t('Open the notebook')], [`/u/${username}`, t('Other notebooks by @{name}', { name: username })]]} />
      ) : (
        <Box sx={chaptered && wide ? { display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 4, alignItems: 'start' } : undefined}>
        {chaptered && wide && <Contents root={root} username={username} slug={slug} active={here?.key || '__general'} colors={list?.label_colors || data?.label_colors} label={list?.notebook.label} />}
        <Box component="article" sx={{ minWidth: 0, maxWidth: 760 }}>
          <Breadcrumbs aria-label={t('Breadcrumb')} sx={{ mb: 1, typography: 'body2', '& .MuiBreadcrumbs-ol': { rowGap: 0.25 } }}>
            <Link component={RouterLink} to={`/u/${username}/${slug}`} color="inherit" underline="hover">
              {nbTitle}
            </Link>
            {crumbs.map((c) => (
              <Link key={c.key} component={RouterLink} to={chapterLink(username, slug, c.key)} color="inherit" underline="hover">
                {c.name}
              </Link>
            ))}
          </Breadcrumbs>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
            {note.title || t('Untitled')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            {t('By {name}', { name: byline(data.user) })} · {t('Updated {date}', { date: fmtDate(note.updated_at) })}
          </Typography>
          {/* A note's own headings stay smaller than its title. */}
          <Box sx={{ '&& h1': { fontSize: '1.5rem' }, '&& h2': { fontSize: '1.3rem' }, '&& h3': { fontSize: '1.15rem' } }}>
          <Markdown
            imageSizes={note.image_sizes}
            wikiExists={(t) => !!find(t)}
            onWikiLink={(t) => {
              const n = find(t);
              if (n) nav(`/u/${username}/${slug}/${n.id}`);
            }}
          >
            {note.content}
          </Markdown>
          </Box>
          {(prev || next) && (
            <Box component="nav" aria-label={here ? t('More in {name}', { name: here.name }) : t('More notes')} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 5 }}>
              {prev ? (
                <Card variant="outlined">
                  <CardActionArea component={RouterLink} to={`/u/${username}/${slug}/${prev.id}`} sx={{ p: 2, display: 'flex', gap: 1, justifyContent: 'flex-start' }}>
                    <ChevronLeft color="action" />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">{prev.chapter ? t('Previous chapter · {name}', { name: prev.chapter }) : t('Previous')}</Typography>
                      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{prev.title || t('Untitled')}</Typography>
                    </Box>
                  </CardActionArea>
                </Card>
              ) : (
                <Box sx={{ display: { xs: 'none', sm: 'block' } }} />
              )}
              {next && (
                <Card variant="outlined">
                  <CardActionArea component={RouterLink} to={`/u/${username}/${slug}/${next.id}`} sx={{ p: 2, display: 'flex', gap: 1, justifyContent: 'flex-end', textAlign: 'right' }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">{next.chapter ? t('Next chapter · {name}', { name: next.chapter }) : t('Next')}</Typography>
                      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{next.title || t('Untitled')}</Typography>
                    </Box>
                    <ChevronRight color="action" />
                  </CardActionArea>
                </Card>
              )}
            </Box>
          )}
          <Button component={RouterLink} to={chapterLink(username, slug, here?.key || '')} startIcon={<MenuBookOutlined />} color="inherit" sx={{ mt: 3, color: 'text.secondary' }}>
            {t('More in {name}', { name: here ? here.name : nbTitle })}
          </Button>
        </Box>
        </Box>
      )}
    </Shell>
  );
}

export default function PublicNotebook() {
  const { username, slug, noteId } = useParams();
  if (noteId) return <NotePage username={username} slug={slug} noteId={noteId} />;
  if (slug) return <NotebookPage username={username} slug={slug} />;
  return <UserPage username={username} />;
}
