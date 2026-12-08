// Public, read-only pages for published notebooks: /u/<username>, /u/<username>/<slug> and
// /u/<username>/<slug>/<noteId>. No account is needed to read them.
import { useEffect, useState } from 'react';
import { AppBar, Box, Button, Card, CardActionArea, CardContent, CircularProgress, IconButton, Stack, Toolbar, Typography } from '@mui/material';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import ArrowBack from '@mui/icons-material/ArrowBack';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Api } from '../api';
import Markdown from '../components/Markdown';
import PreviewLines from '../components/PreviewLines';
import { getToken } from '../api';

const fmtDate = (s) => (s ? new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const leaf = (label) => (label || '').split('/').pop();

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

function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let alive = true;
    setState({ data: null, error: '' });
    fn()
      .then((data) => alive && setState({ data, error: '' }))
      .catch(
        (e) =>
          alive &&
          setState({
            data: null,
            error: e.status === 404 ? "This page doesn't exist or isn't published any more." : e.status === 0 ? 'You are offline.' : e.message,
          }),
      );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

function Shell({ back, title, children }) {
  const nav = useNavigate();
  const signedIn = !!getToken();
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)' }}>
        <Toolbar>
          {back ? (
            <IconButton edge="start" color="inherit" aria-label="Back" component={RouterLink} to={back} onClick={(e) => history.state?.idx > 0 && (e.preventDefault(), nav(-1))}>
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
            {signedIn ? 'Open my notes' : 'Sign in'}
          </Button>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ maxWidth: 820, mx: 'auto', px: { xs: 2, sm: 3 }, py: 3, pb: 'calc(32px + env(safe-area-inset-bottom))' }}>
        {children}
      </Box>
      <Box component="footer" sx={{ textAlign: 'center', pb: 'calc(24px + env(safe-area-inset-bottom))', typography: 'caption', color: 'text.secondary' }}>
        Made with{' '}
        <Box component="a" href="/" sx={{ color: 'inherit', fontWeight: 600 }}>
          Cloud Notepad
        </Box>
      </Box>
    </Box>
  );
}

const Status = ({ error }) =>
  error ? (
    <Typography color="text.secondary" sx={{ mt: 6, textAlign: 'center' }}>
      {error}
    </Typography>
  ) : (
    <Box sx={{ mt: 6, display: 'flex', justifyContent: 'center' }}>
      <CircularProgress />
    </Box>
  );

const byline = (user) => user?.display_name || `@${user?.username}`;

function UserPage({ username }) {
  const { data, error } = useLoad(() => Api.publicUser(username), [username]);
  useEffect(() => {
    if (data) setMeta(`${byline(data.user)} · Cloud Notepad`, `Public notebooks by ${byline(data.user)}`);
  }, [data]);
  return (
    <Shell title={data ? byline(data.user) : 'Notebooks'}>
      {!data ? (
        <Status error={error} />
      ) : (
        <>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            {byline(data.user)}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Public notebooks
          </Typography>
          {!data.notebooks?.length && <Typography color="text.secondary">No published notebooks yet.</Typography>}
          <Stack spacing={1.5}>
            {(data.notebooks || []).map((nb) => (
              <Card key={nb.slug} variant="outlined">
                <CardActionArea component={RouterLink} to={`/u/${username}/${nb.slug}`}>
                  <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <MenuBookOutlined sx={{ color: 'primary.main', mt: 0.25 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {nb.title || leaf(nb.label)}
                      </Typography>
                      {nb.description && (
                        <Typography variant="body2" color="text.secondary">
                          {nb.description}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {nb.note_count} note{nb.note_count === 1 ? '' : 's'}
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

function NotebookPage({ username, slug }) {
  const { data, error } = useLoad(() => Api.publicNotebook(username, slug), [username, slug]);
  const nb = data?.notebook;
  useEffect(() => {
    if (nb) setMeta(`${nb.title || leaf(nb.label)} · by ${byline(data.user)}`, nb.description || `${data.notes.length} notes`);
  }, [nb, data]);
  return (
    <Shell back={`/u/${username}`} title={nb ? nb.title || leaf(nb.label) : 'Notebook'}>
      {!data ? (
        <Status error={error} />
      ) : (
        <>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            {nb.title || leaf(nb.label)}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: nb.description ? 1 : 3 }}>
            By <RouterLink to={`/u/${username}`} style={{ color: 'inherit' }}>{byline(data.user)}</RouterLink> · {data.notes.length} note{data.notes.length === 1 ? '' : 's'}
          </Typography>
          {nb.description && <Typography sx={{ mb: 3, whiteSpace: 'pre-wrap' }}>{nb.description}</Typography>}
          {!data.notes.length && <Typography color="text.secondary">This notebook has no notes yet.</Typography>}
          <Stack spacing={1.5}>
            {data.notes.map((n) => (
              <Card key={n.id} variant="outlined">
                <CardActionArea component={RouterLink} to={`/u/${username}/${slug}/${n.id}`}>
                  <CardContent>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {n.title || 'Untitled'}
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
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                      Updated {fmtDate(n.updated_at)}
                    </Typography>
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

function NotePage({ username, slug, noteId }) {
  const nav = useNavigate();
  const { data, error } = useLoad(() => Api.publicNote(username, slug, noteId), [username, slug, noteId]);
  // The notebook's note list lets [[links]] between published notes work.
  const { data: list } = useLoad(() => Api.publicNotebook(username, slug), [username, slug]);
  const note = data?.note;
  useEffect(() => {
    if (note) setMeta(note.title || 'Untitled', (note.content || '').replace(/[#>*_`~|[\]()!-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160));
    window.scrollTo(0, 0);
  }, [note, data]);
  const find = (t) => (list?.notes || []).find((n) => n.id === t || (n.title || '').trim().toLowerCase() === t.trim().toLowerCase());
  return (
    <Shell back={`/u/${username}/${slug}`} title={data ? data.notebook.title || leaf(data.notebook.label) : 'Note'}>
      {!data ? (
        <Status error={error} />
      ) : (
        <Box component="article">
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
            {note.title || 'Untitled'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
            By {byline(data.user)} · Updated {fmtDate(note.updated_at)}
          </Typography>
          <Markdown
            wikiExists={(t) => !!find(t)}
            onWikiLink={(t) => {
              const n = find(t);
              if (n) nav(`/u/${username}/${slug}/${n.id}`);
            }}
          >
            {note.content}
          </Markdown>
          <Button component={RouterLink} to={`/u/${username}/${slug}`} startIcon={<MenuBookOutlined />} color="inherit" sx={{ mt: 4, color: 'text.secondary' }}>
            More in {data.notebook.title || leaf(data.notebook.label)}
          </Button>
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
