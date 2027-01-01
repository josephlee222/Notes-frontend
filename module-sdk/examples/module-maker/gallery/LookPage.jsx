// A look at something shared: it runs, with made-up notes and nothing that stays, and beside it stands what it is. From here one takes it.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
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
import { PlaceSegments } from '../preview/PlaceSegments.jsx';
import { makePreview } from '../preview/store.js';
import { Says, Stage } from '../preview/Stage.jsx';
import { usePreview } from '../preview/usePreview.js';
import { BusyButton } from '../ui/BusyButton.jsx';
import { Tag, useWide } from '../ui/controls.jsx';
import { About } from './About.jsx';
import { ItemTile } from './GalleryCard.jsx';
import { NoGallery } from './GalleryPage.jsx';
import { useMissing } from './here.js';
import { mayRun, wentWell } from './looking.js';
import { openShared } from './opened.js';
import { useOriginal } from './original.js';
import { stop } from './share.js';
import { addToYours, startWith } from './take.js';
import { aboutText, titleOf } from './words.js';

const LOOK = { bgcolor: 'action.hover' }; // the ground of what runs
const STAGE = { flex: 1, width: 1, maxWidth: 380, minHeight: 0, maxHeight: 720, borderRadius: '28px', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.14)' };
const WELL = 3000; // ms: what has run for so long goes on

/** id: that of the gallery; title: what it is called, as far as that is known. */
export default function LookPage({ id, title }) {
  const had = useRef(null); // (it stays as it is when one comes back to this page)
  const from = useLoad(async () => {
    if (had.current) return had.current;
    const item = await gallery.get(id);
    const opened = await openShared(item);
    return (had.current = { item, ...opened, runs: !opened.project || item.mine || (await mayRun(item.id)) });
  }, [id]);
  const isMissing = useMissing(from.error);
  const again = () => {
    had.current = null;
    from.reload();
  };
  if (from.data?.project) return <Look key={from.data.item.revision} {...from.data} again={again} />;
  if (from.data) return <Unseen {...from.data} again={again} />;
  return (
    <Page>
      <TopBar title={title || t('From others here')} />
      {isMissing ? <NoGallery /> : from.error?.code === 'gone' ? <Cant icon={LinkOffRounded} title={t("This isn't shared any more")} /> : <Load from={from} />}
    </Page>
  );
}
const Page = ({ children }) => <Box component="main">{children}</Box>;
const Cant = ({ icon = ErrorOutlineRounded, title, children }) => <Empty icon={icon} title={title} action={<Button variant="contained" onClick={goBack}>{t('Back')}</Button>}>{children}</Empty>;

/** The menu of it. again(): it is another one now. */
function useMenu(item, again) {
  const original = useOriginal(item);
  const title = titleOf(item);
  const report = () => gallery.report({ id: item.id, title }).catch((e) => snack(trouble(e)));
  const shareAgain = async () => (await original.share()) && again();
  const end = async () => (await stop({ name: title, note: original?.note }, item.id)) && goBack();
  const menu = item.mine ? [original && { label: t('Share again…'), icon: GroupsOutlined, onPick: shareAgain }, { label: t('Stop sharing'), icon: RemoveCircleOutlineRounded, onPick: end }] : [{ label: t('Report…'), icon: FlagOutlined, onPick: report }];
  return { id: 'more', icon: MoreVert, label: t('More'), menu };
}

/** What can't be shown, and why. */
function Unseen({ item, why, again }) {
  const more = useMenu(item, again);
  return (
    <Page>
      <TopBar title={titleOf(item)} actions={[more]} />
      {why === 'newer' ? <Cant icon={UpdateRounded} title={t('This needs a newer module maker')}>{t('Reload the app.')}</Cant> : <Cant title={t("This can't be shown")} />}
    </Page>
  );
}

/** runs: whether it may by itself, see looking.js. */
function Look({ item, project, isLess, runs: may, again }) {
  const more = useMenu(item, again);
  const title = titleOf(item);
  const [of] = useState(() => ({ project, store: makePreview() }));
  const [runs, setRuns] = useState(may);
  const preview = usePreview({ of, alone: true });
  const wide = useWide();
  const dark = preview.look.palette.mode === 'dark';
  const isUp = ['shown', 'failed'].includes(preview.player.phase);
  useEffect(() => {
    const timer = isUp && setTimeout(() => wentWell(item.id), WELL);
    return () => clearTimeout(timer);
  }, [item.id, isUp]);
  useEffect(() => (runs ? () => void wentWell(item.id) : undefined), [item.id, runs]); // (they went on from here)

  const head = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <ItemTile item={item} size={wide ? 56 : 44} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6" component="h1" sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{title}</Typography>
        <Typography variant="body2" color="textSecondary">{aboutText(item)}</Typography>
      </Box>
      {item.hidden && <Tag sx={{ ml: 'auto' }}>{t('Hidden')}</Tag>}
    </Box>
  );
  const stage = (
    <>
      <PlaceSegments of={preview} />
      {runs ? (
        <Stage of={preview} sx={STAGE} />
      ) : (
        <Box sx={{ ...STAGE, position: 'relative', bgcolor: 'background.default' }}>
          <Says icon={BlockOutlined} title={t('Stopped')} text={t('Something in it takes very long, or goes round and round.')}>
            <Button size="small" variant="contained" onClick={() => setRuns(true)}>{t('Run it again')}</Button>
          </Says>
        </Box>
      )}
      <Typography variant="caption" color="textSecondary" sx={{ flex: 'none', textAlign: 'center' }}>{t('Made-up notes. Nothing is kept.')}</Typography>
    </>
  );
  return (
    <>
      <TopBar
        title={title}
        actions={[
          { id: 'dark', icon: DarkModeOutlined, label: t('Dark'), on: dark, stay: true, onPress: () => preview.set({ dark: !dark }) },
          { id: 'again', icon: RefreshRounded, label: t('Start again'), stay: true, onPress: () => (runs ? preview.player.again({ fresh: true }) : setRuns(true)) },
          more,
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
    <BusyButton
      fullWidth
      size="large"
      variant="contained"
      aria-disabled={isThere || undefined}
      busy={isPart && state === 'busy'}
      startIcon={isThere ? <CheckRounded /> : isPart ? <BookmarkAddOutlined /> : <AddRounded />}
      onClick={() => isThere || take()}
      sx={{ minHeight: 48, borderRadius: '24px', ...(isThere && { '&, &:hover': { bgcolor: 'action.disabledBackground', color: 'text.disabled' }, pointerEvents: 'none' }) }}
    >
      {isThere ? t('Added') : isPart ? t('Add to yours') : t('Start with this')}
    </BusyButton>
  );
}
