import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { Alert, AppBar, Box, Button, Chip, Dialog, DialogActions, IconButton, ListItemIcon, Menu, MenuItem, Skeleton, Toolbar, Tooltip, Typography } from '@mui/material';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import CloudOffRounded from '@mui/icons-material/CloudOffRounded';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PermMediaOutlined from '@mui/icons-material/PermMediaOutlined';
import SelectAll from '@mui/icons-material/SelectAll';
import SortIcon from '@mui/icons-material/Sort';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { useAuth } from '../../AuthContext';
import { useBackToClose } from '../../backstack';
import LockGate, { GATE_TITLE } from '../../components/LockGate';
import { useProgressiveCount } from '../../components/masonryLayout';
import Page from '../../components/Page';
import { useShell } from '../../components/shell';
import StorageBar from '../../components/StorageBar';
import TopBar from '../../components/TopBar';
import { formatBytes, storageText } from '../../format';
import { useOnline } from '../../hooks';
import { t, tn } from '../../i18n';
import { hasOldPin, hasPin, isUnlocked } from '../../lock';
import { listTransition, useEnterClass, useMotionNav, useTransitionHold } from '../../motion';
import { TAILS } from '../../noteText';
import { useWindowListener } from '../../useLatest';
import DeleteFiles from './DeleteFiles';
import { fileListSx } from './fileListSx';
import FileRow from './FileRow';
import { useFiles } from './useFiles';
import { atEnd, TIGHT, tightButton } from '../../components/edges';

const sizeOf = (files) => files.reduce((sum, f) => sum + f.size, 0);
const SORTS = {
  size: (a, b) => b.size - a.size,
  new: (a, b) => b.created_at.localeCompare(a.created_at),
};

// How the list was looked at, for coming back to it from a note.
const visit = () => history.state?.key;
let left = {};
function useKept(name, first) {
  const [key] = useState(visit);
  const [value, setValue] = useState(() => (left.key === key && name in left ? left[name] : first));
  const set = (v) => {
    left = { ...(left.key === key && left), key, [name]: v };
    setValue(v);
  };
  return [value, set];
}

function Empty({ Icon, title, children, action }) {
  const enter = useEnterClass('anim-fade-in');
  return (
    <Box className={enter} sx={{ textAlign: 'center', maxWidth: 400, mx: 'auto', px: 3, py: 8, color: 'text.secondary' }}>
      <Icon sx={{ fontSize: 64, color: 'text.disabled' }} />
      <Typography variant="h6" component="h2" sx={{ mt: 1.5, color: 'text.primary', textWrap: 'balance' }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 0.5, textWrap: 'balance' }}>{children}</Typography>
      {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
    </Box>
  );
}

function Usage({ user, files }) {
  return (
    <Box sx={{ px: 2, pt: 2, pb: 1.5 }}>
      <Typography variant="h6" component="p">
        {storageText(user)}
      </Typography>
      <StorageBar user={user} height={8} sx={{ my: 1 }} />
      <Typography variant="body2" color="textSecondary" sx={{ minHeight: '1.43em' }}>
        {files?.length > 0 && tn(files.length, '{n} file', '{n} files')}
      </Typography>
    </Box>
  );
}

function LockedNotice({ user, closed }) {
  const [asking, setAsking] = useState(false);
  const old = isUnlocked(); // then these were locked with an earlier PIN
  const canOpen = old ? hasOldPin(user) : hasPin(user);
  return (
    <>
      <Alert
        severity="info"
        icon={<LockOutlined fontSize="inherit" />}
        sx={{ mx: 2, mb: 1.5, alignItems: 'center', '& .MuiAlert-action': { pt: 0, mr: 0 } }}
        action={
          canOpen && (
            <Button color="inherit" onClick={() => setAsking(true)}>
              {t('Unlock')}
            </Button>
          )
        }
      >
        {t('Unlock notes to check their files')}
      </Alert>
      <Dialog open={asking && closed > 0} onClose={() => setAsking(false)} aria-labelledby={GATE_TITLE}>
        <LockGate old={old} title={old ? undefined : t('Unlock notes')} onUnlock={() => setAsking(false)} />
        <DialogActions>
          <Button color="inherit" onClick={() => setAsking(false)}>
            {t('Cancel')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function SortMenu({ sort, onSort }) {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <Tooltip title={t('Sort')}>
        <IconButton color="inherit" aria-label={t('Sort')} onClick={(e) => setAnchor(e.currentTarget)}>
          <SortIcon />
        </IconButton>
      </Tooltip>
      <Menu {...atEnd} anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {[
          ['size', t('Largest first')],
          ['new', t('Newest first')],
        ].map(([id, label]) => (
          <MenuItem
            key={id}
            selected={sort === id}
            onClick={() => {
              onSort(id);
              setAnchor(null);
            }}
          >
            <ListItemIcon>{sort === id && <Check fontSize="small" />}</ListItemIcon>
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function SelectionBar({ files, onClear, onAll, onDelete }) {
  return (
    <AppBar position="sticky" role="toolbar" aria-label={t('Selected files')} sx={{ containerType: 'inline-size', pt: 'env(safe-area-inset-top)', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
      <Toolbar>
        <IconButton edge="start" color="inherit" aria-label={t('Clear selection')} onClick={onClear}>
          <Close />
        </IconButton>
        <Box role="status" sx={{ flex: 1, minWidth: 0, ml: 1 }}>
          <Typography noWrap sx={{ ...TAILS, fontSize: '1.125rem', fontWeight: 500, lineHeight: 1.3 }}>
            {tn(files.length, '{n} file', '{n} files')}
          </Typography>
          <Typography variant="body2" noWrap>
            {formatBytes(sizeOf(files))}
          </Typography>
        </Box>
        <Tooltip title={t('Select all')}>
          <IconButton color="inherit" aria-label={t('Select all')} onClick={onAll}>
            <SelectAll />
          </IconButton>
        </Tooltip>
        <Button color="inherit" startIcon={<DeleteForeverOutlined />} onClick={onDelete} sx={[tightButton, { [TIGHT]: { '& .MuiButton-startIcon': { display: 'none' } } }]}>
          {t('Delete')}
        </Button>
      </Toolbar>
    </AppBar>
  );
}

const Loading = () => (
  <Box aria-busy="true" aria-label={t('Loading')} role="status" sx={{ px: 2 }}>
    {Array.from({ length: 6 }, (_, i) => (
      <Box key={i} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', py: 1 }}>
        <Skeleton variant="rounded" width={56} height={56} sx={{ borderRadius: '12px' }} />
        <Box sx={{ flex: 1 }}>
          <Skeleton width={`${55 - (i % 3) * 10}%`} />
          <Skeleton width="30%" />
        </Box>
      </Box>
    ))}
  </Box>
);

/** Settings › Storage: every file the person uploaded, where it is used, and deleting those they don't need. */
export default function StoragePage() {
  const { user } = useAuth();
  const { toast } = useShell();
  const online = useOnline();
  const { openNote } = useMotionNav();
  const { files, locked, closed, days, error, reload, remove } = useFiles();
  const [sort, setSort] = useKept('sort', 'size');
  const [onlyUnused, setOnlyUnused] = useKept('unused', false);
  const [selected, setSelected] = useState(() => new Set());
  const ticked = useDeferredValue(selected); // the bar comes at once, also when thousands of rows have to follow
  const [asked, setAsked] = useState(null); // the selection the question is about
  const listRef = useRef(null);
  useTransitionHold(!files && online && !error);

  const unused = useMemo(() => (files || []).filter((f) => f.state === 'unused'), [files]);
  const shown = useMemo(() => [...(onlyUnused ? unused : files || [])].sort(SORTS[sort]), [files, unused, onlyUnused, sort]);
  const chosen = useMemo(() => shown.filter((f) => selected.has(f.id)), [shown, selected]);
  const asking = asked === selected && chosen.length > 0;
  const [count, rowsRef] = useProgressiveCount(shown.length);

  const clear = () => {
    setSelected(new Set());
    listRef.current?.focus({ preventScroll: true });
  };
  useBackToClose(chosen.length > 0, clear);
  const ask = () => (online ? setAsked(selected) : toast(t("You're offline")));
  useWindowListener('keydown', (e) => {
    if (!chosen.length || e.defaultPrevented || e.target.closest?.('[role=dialog], [role=menu]')) return;
    if (e.key === 'Escape') clear();
    else if (e.key === 'Delete') ask();
  });
  const toggle = useCallback(
    (id) =>
      setSelected((s) => {
        const next = new Set(s);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  const openFrom = useCallback((id, from) => openNote(id, { from }), [openNote]);
  const show = (unusedOnly) => {
    setSelected(new Set()); // nothing is deleted that isn't on the screen
    listTransition(() => setOnlyUnused(unusedOnly));
  };

  const deleteThem = async (them) => {
    setAsked(null);
    try {
      await remove(them);
      clear();
      toast(tn(them.length, 'File deleted', '{n} files deleted'));
    } catch (e) {
      toast(e.message);
    }
  };

  const allIn = () => setSelected(new Set(shown.map((f) => f.id)));
  const none = files && !files.length;
  return (
    <Page
      header={
        chosen.length ? (
          <SelectionBar files={chosen} onClear={clear} onAll={allIn} onDelete={ask} />
        ) : (
          <TopBar title={t('Storage')} back="axis">
            {shown.length > 0 && (
              <Tooltip title={t('Select all')}>
                <IconButton color="inherit" aria-label={t('Select all')} onClick={allIn}>
                  <SelectAll />
                </IconButton>
              </Tooltip>
            )}
            {shown.length > 1 && <SortMenu sort={sort} onSort={(by) => listTransition(() => setSort(by))} />}
          </TopBar>
        )
      }
    >
      <Box ref={listRef} tabIndex={-1} sx={{ maxWidth: 840, mx: 'auto', pb: 6, outline: 'none', containerType: 'inline-size', containerName: 'files' }}>
        <Usage user={user} files={files} />
        {closed > 0 && !none && <LockedNotice user={user} closed={closed} />}
        {files?.length > 0 && (
          <Box sx={{ px: 2, pb: 1 }}>
            <Box role="group" aria-label={t('Filter')} sx={{ display: 'flex', gap: 1 }}>
              <Filter on={!onlyUnused} onClick={() => show(false)} label={t('All files')} />
              <Filter on={onlyUnused} onClick={() => show(true)} label={unused.length ? t('Not used · {size}', { size: formatBytes(sizeOf(unused)) }) : t('Not used')} />
            </Box>
            {onlyUnused && days > 0 && unused.length > 0 && (
              <Typography variant="body2" color="textSecondary" sx={{ pt: 1 }}>
                {locked ? t("With locked notes, unused files aren't deleted automatically.") : tn(days, 'Unused files are deleted after {n} day.', 'Unused files are deleted after {n} days.')}
              </Typography>
            )}
          </Box>
        )}
        {!files && !online ? (
          <Empty Icon={CloudOffRounded} title={t("You're offline")}>
            {t("Files load when you're back online.")}
          </Empty>
        ) : !files && error ? (
          <Empty
            Icon={CloudOffRounded}
            title={t("Couldn't load files")}
            action={
              <Button variant="contained" onClick={reload}>
                {t('Try again')}
              </Button>
            }
          >
            {error}
          </Empty>
        ) : !files ? (
          <Loading />
        ) : none ? (
          <Empty Icon={PermMediaOutlined} title={t('No files')}>
            {t('Images, recordings and files in notes appear here.')}
          </Empty>
        ) : !shown.length ? (
          // (With locked notes the notice above says why.)
          <Empty Icon={TaskAltRounded} title={closed ? t('No unused files found') : t('All files in use')} />
        ) : (
          <Box ref={rowsRef} component="ul" aria-label={t('Files')} sx={fileListSx}>
            {shown.slice(0, count).map((f, i) => (
              <FileRow key={f.id} file={f} index={i} selected={ticked.has(f.id)} user={user} onToggle={toggle} onOpenNote={openFrom} />
            ))}
          </Box>
        )}
      </Box>
      <DeleteFiles open={asking} files={chosen} locked={locked > 0} user={user} onClose={() => setAsked(null)} onDelete={deleteThem} />
    </Page>
  );
}

function Filter({ on, label, onClick }) {
  return (
    <Chip
      label={label}
      aria-pressed={on}
      onClick={onClick}
      icon={on ? <Check /> : undefined}
      variant="outlined"
      sx={{
        // 32 px to look at, 40 px to tap.
        '&::after': { content: '""', position: 'absolute', inset: '-5px 0' },
        ...(on && { '&&, &&:hover, &&.Mui-focusVisible': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' }, '& .MuiChip-icon': { color: 'inherit' } }),
      }}
    />
  );
}
