// A look at something shared: it runs, with made-up notes and nothing that stays, and beside it stands what it is. From here one takes it.
import { useRef, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import BookmarkAddOutlined from '@mui/icons-material/BookmarkAddOutlined';
import CheckRounded from '@mui/icons-material/CheckRounded';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import LinkOffRounded from '@mui/icons-material/LinkOffRounded';
import MoreVert from '@mui/icons-material/MoreVert';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import RemoveCircleOutlineRounded from '@mui/icons-material/RemoveCircleOutlineRounded';
import UpdateRounded from '@mui/icons-material/UpdateRounded';
import { gallery } from 'notes-sdk';
import { Empty, goBack, Load, snack, t, TopBar, trouble, useLoad } from 'notes-kit/react';
import { makePreview } from '../preview/store.js';
import { Stage } from '../preview/Stage.jsx';
import { usePreview } from '../preview/usePreview.js';
import { Segments, Tag, useWide } from '../ui/controls.jsx';
import { About } from './About.jsx';
import { ItemTile } from './GalleryCard.jsx';
import { NoGallery } from './GalleryPage.jsx';
import { useMissing } from './here.js';
import { openShared } from './opened.js';
import { useOriginal } from './original.js';
import { stop } from './share.js';
import { addToYours, startWith } from './take.js';
import { aboutText, titleOf } from './words.js';

const LOOK = { bgcolor: 'action.hover' }; // the ground of what runs

/** id: that of the gallery; title: what it is called, as far as that is known. */
export default function LookPage({ id, title }) {
  const had = useRef(null); // (it stays as it is when one comes back to this page)
  const from = useLoad(async () => {
    if (had.current) return had.current;
    const item = await gallery.get(id);
    return (had.current = { item, ...(await openShared(item)) });
  }, [id]);
  const isMissing = useMissing(from.error);
  const again = () => {
    had.current = null;
    from.reload();
  };
  if (from.data?.project) return <Look key={from.data.item.revision} {...from.data} again={again} />;
  return (
    <Page>
      <TopBar title={from.data ? titleOf(from.data.item) : title || t('From others here')} />
      {isMissing ? <NoGallery /> : from.error?.code === 'gone' ? <Cant icon={LinkOffRounded} title={t("This isn't shared any more")} /> : <Load from={from}>{() => <Why why={from.data.why} />}</Load>}
    </Page>
  );
}
const Page = ({ children }) => <Box component="main">{children}</Box>;
const Cant = ({ icon = ErrorOutlineRounded, title, children }) => <Empty icon={icon} title={title} action={<Button variant="contained" onClick={goBack}>{t('Back')}</Button>}>{children}</Empty>;
const Why = ({ why }) => (why === 'newer' ? <Cant icon={UpdateRounded} title={t('This needs a newer module maker')}>{t('Reload the app.')}</Cant> : <Cant title={t("This can't be shown")} />);

/** again(): it is another one now. */
function Look({ item, project, isLess, again }) {
  const original = useOriginal(item);
  const title = titleOf(item);
  const [of] = useState(() => ({ project: item.kind === 'part' ? { ...project, name: title } : project, store: makePreview() })); // (a part is called as it was where it is from)
  const preview = usePreview({ of, alone: true });
  const wide = useWide();
  const dark = preview.look.palette.mode === 'dark';
  const report = () => gallery.report({ id: item.id, title }).catch((e) => snack(trouble(e)));
  const shareAgain = async () => (await original.share()) && again();
  const end = async () => (await stop({ name: title, note: original?.note }, item.id)) && goBack();
  const menu = item.mine ? [original && { label: t('Share again…'), icon: GroupsOutlined, onPick: shareAgain }, { label: t('Stop sharing'), icon: RemoveCircleOutlineRounded, onPick: end }] : [{ label: t('Report…'), icon: FlagOutlined, onPick: report }];

  const head = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <ItemTile item={item} size={wide ? 56 : 44} />
      <Box sx={{ minWidth: 0 }}>
        {wide && <Typography variant="h6" component="h1" sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{title}</Typography>}
        <Typography variant="body2" color="textSecondary">{aboutText(item)}</Typography>
      </Box>
      {item.hidden && <Tag sx={{ ml: 'auto' }}>{t('Hidden')}</Tag>}
    </Box>
  );
  const stage = (
    <>
      <Where of={preview} />
      <Stage of={preview} sx={{ flex: 1, width: 1, maxWidth: 380, minHeight: 0, maxHeight: 720, borderRadius: '28px', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.14)' }} />
      <Typography variant="caption" color="textSecondary" sx={{ flex: 'none', textAlign: 'center' }}>{t('Made-up notes. Nothing is kept.')}</Typography>
    </>
  );
  return (
    <>
      <TopBar
        title={title}
        actions={[
          { id: 'dark', icon: DarkModeOutlined, label: t('Dark'), on: dark, stay: true, onPress: () => preview.set({ dark: !dark }) },
          { id: 'again', icon: RefreshRounded, label: t('Start again'), stay: true, onPress: () => preview.player.again({ fresh: true }) },
          { id: 'more', icon: MoreVert, label: t('More'), menu },
        ]}
      />
      {wide ? (
        <Box component="main" sx={{ position: 'fixed', inset: 0, display: 'flex' }}>
          <Box sx={{ ...LOOK, flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, p: 2.5 }}>{stage}</Box>
          <Box component="aside" aria-label={title} sx={{ width: 372, flex: 'none', overflowY: 'auto', borderLeft: 1, borderColor: 'divider', p: 3 }}>
            {head}
            <About {...{ item, project, isLess }}><Take {...{ item, project }} /></About>
          </Box>
        </Box>
      ) : (
        <Box component="main" sx={{ pb: 11 }}>
          <Box sx={{ px: 2, py: 1 }}>{head}</Box>
          <Box sx={{ ...LOOK, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, p: 2, height: 'clamp(380px, 68dvh, 720px)' }}>{stage}</Box>
          <Box sx={{ p: 2 }}><About {...{ item, project, isLess }} /></Box>
          <Box className="mui-fixed" sx={{ position: 'fixed', zIndex: 1, left: 0, right: 0, bottom: 0, px: 2, py: 1.5, bgcolor: 'background.default', borderTop: 1, borderColor: 'divider' }}><Take {...{ item, project }} /></Box>
        </Box>
      )}
    </>
  );
}

/** Where it shows, when there is something to choose. (On a phone the line goes on at the side.) */
function Where({ of: { places, place, pick } }) {
  if (places.length < 2) return null;
  return (
    <Box sx={{ flex: 'none', maxWidth: 1, overflowX: 'auto', scrollbarWidth: 'none' }}>
      <Segments small label={t('Where it shows')} value={place} onChange={pick} options={places.map((p) => ({ value: p.id, label: t(p.name) }))} sx={{ maxWidth: 'none' }} />
    </Box>
  );
}

/** The button that takes it. */
function Take({ item, project }) {
  const [state, setState] = useState(''); // 'busy', 'there'
  const isPart = item.kind === 'part';
  const take = async () => {
    setState('busy');
    const is = isPart ? await addToYours(item, project) : await startWith(item, project);
    setState(is ? 'there' : '');
  };
  const isThere = state === 'there';
  return (
    <Button fullWidth size="large" variant="contained" disabled={isThere} loading={isPart && state === 'busy'} startIcon={isThere ? <CheckRounded /> : isPart ? <BookmarkAddOutlined /> : <AddRounded />} onClick={take} sx={{ minHeight: 48, borderRadius: '24px' }}>
      {isThere ? t('Added') : isPart ? t('Add to yours') : t('Start with this')}
    </Button>
  );
}
