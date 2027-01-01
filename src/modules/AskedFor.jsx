import { useId, useState } from 'react';
import { Alert, Box, Button, Card, Chip, Collapse, Skeleton, Typography } from '@mui/material';
import { TransitionGroup } from 'react-transition-group';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { usePhone } from '../components/usePhone';
import { formatBytes, friendlyDate } from '../format';
import { commas, t } from '../i18n';
import { lazyDialog } from '../lazyDialog';
import { useLatest } from '../useLatest';
import { useLoad } from '../useReset';
import { Asks } from './packageAsks';
import { Quote, Tile } from './PackageParts';
import { translated } from './custom/info';
import { permissionShort, slotText } from './custom/words';

const InstallAsked = lazyDialog(() => import('./AskQuestions').then((m) => ({ default: m.InstallAsked })));
const DeclineAsked = lazyDialog(() => import('./AskQuestions').then((m) => ({ default: m.DeclineAsked })));

// They were answered by another admin, taken back or asked for anew, or their zip is gone.
const PASSED = ['gone', 'no_file'];

/**
 * Admin › Features › Asked for: the modules that people who are no admins want to have, see PackageOffer.jsx. It isn't there while nobody
 * wants anything.
 *   modules, change   as in ModulesAdmin.jsx
 */
export default function AskedFor({ modules, online, change }) {
  const { user, updateUser, refreshUser } = useAuth();
  const { toast } = useShell();
  const id = useId();
  const [asking, setAsking] = useState(null); // the question that is open, or was: { kind: 'install' | 'decline', asked, open }
  const expected = user?.asks_waiting || 0;
  const [list, setList] = useState(null);
  const latest = useLatest(list);
  const show = (now) => {
    setList(now);
    if (now.length !== expected) updateUser((u) => ({ ...u, asks_waiting: now.length })); // (for the badges)
  };
  const { error, reload } = useLoad(online, () => Asks.waiting().then(show), []);

  const close = () => setAsking((a) => ({ ...a, open: false }));
  const answer = async (send, said) => {
    try {
      const left = await send();
      toast(said(left));
      close();
      show(left.asked);
    } catch (e) {
      if (!PASSED.includes(e.code)) throw e;
      toast(e.code === 'gone' ? t('{name} changed this request. Here is the list as it is now.', { name: asking.asked.by.name }) : e.message);
      close();
      reload();
    }
  };
  const install = async (how) => {
    const { asked } = asking;
    await answer(
      async () => {
        let done;
        await change(null, async () => (done = await Asks.install(asked.ask, how)).modules);
        return done;
      },
      ({ installed, modules: now }) => {
        const what = { name: asked.name, version: installed.version };
        return now.find((m) => m.id === installed.id)?.policy === 'off' ? t('{name} {version} installed. Choose who can use it below.', what) : t('{name} {version} is installed', what);
      },
    );
    refreshUser().catch(() => {}); // (They may have it on themselves.)
  };
  const decline = (words) => answer(async () => ({ asked: await Asks.decline(asking.asked.ask, words) }), () => t('{name} is declined', { name: asking.asked.name }));

  // Where the focus goes when the card with the button that had it is gone.
  const next = (card) => {
    if (document.activeElement !== document.body && !card.contains(document.activeElement)) return;
    const cards = [...document.querySelectorAll('[data-ask]')];
    const at = cards.findIndex((c) => card.contains(c));
    const left = (c) => latest.current.some((asked) => asked.ask === c.dataset.ask); // (others may be on their way out too)
    const other = cards.slice(at + 1).find(left) || cards.slice(0, at).findLast(left);
    (other?.querySelector('button') || document.querySelector('[role=tab][aria-selected=true]'))?.focus({ preventScroll: true });
  };

  const waiting = list?.map((asked) => translated({ custom: asked }).custom);
  const there = waiting ? waiting.length > 0 : expected > 0; // (until it is here: what the person's account said)
  const offFor = (asked) => !asked.installed || modules?.find((m) => m.id === asked.id)?.policy === 'off';
  return (
    <Collapse in={online && there} appear={false} unmountOnExit>
      <Box component="section" aria-labelledby={id} aria-busy={!list && !error} sx={{ pb: 4 }}>
        <Typography id={id} variant="subtitle1" component="h2" sx={{ mb: 1, fontWeight: 600 }}>
          {t('Asked for')}
        </Typography>
        {!list && error && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={reload}>
                {t('Try again')}
              </Button>
            }
            sx={{ borderRadius: '12px' }}
          >
            {error}
          </Alert>
        )}
        {!list && !error && Array.from({ length: Math.min(expected, 2) }, (_, i) => <Skeleton key={i} variant="rounded" height={256} sx={{ borderRadius: '16px', mb: 1.5 }} />)}
        <TransitionGroup component={null}>
          {(waiting || []).map((asked) => (
            <Collapse key={asked.ask} appear={false} onExited={next}>
              <AskedCard asked={asked} onAsk={(kind) => setAsking({ kind, asked, open: true })} />
            </Collapse>
          ))}
        </TransitionGroup>
      </Box>
      {asking && (
        <>
          <InstallAsked key={`install ${asking.asked.ask}`} open={asking.open && asking.kind === 'install'} asked={asking.asked} off={offFor(asking.asked)} onYes={install} onClose={close} />
          <DeclineAsked key={`decline ${asking.asked.ask}`} open={asking.open && asking.kind === 'decline'} asked={asking.asked} onYes={decline} onClose={close} />
        </>
      )}
    </Collapse>
  );
}

/** One of them. onAsk('install' or 'decline') opens that question. */
function AskedCard({ asked, onAsk }) {
  const phone = usePhone();
  const { installed: was, by } = asked;
  const isNew = (p) => was && !was.permissions.includes(p);
  const version = was && was.version !== asked.version ? t('Version {from} to {to}', { from: was.version, to: asked.version }) : t('Version {version}', { version: asked.version });
  const buttons = [
    <Button key="decline" onClick={() => onAsk('decline')}>
      {t('Decline')}
    </Button>,
    asked.file && (
      <Button key="install" className="main" variant="contained" onClick={() => onAsk('install')}>
        {t('Install')}
      </Button>
    ),
  ];
  return (
    <Card component="article" variant="outlined" aria-label={`${asked.name} ${asked.version}`} data-ask={asked.ask} sx={{ borderRadius: '16px', p: 2, mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Tile icon={asked.icon} size={40} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{asked.name}</Typography>
          <Typography variant="caption" color="textSecondary" component="div" sx={{ overflowWrap: 'anywhere' }}>
            {[version, formatBytes(asked.size), by.name, friendlyDate(asked.asked_at)].join(' · ')}
          </Typography>
        </Box>
        {!was && <Chip size="small" label={t('New', { ctx: 'module' })} sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontWeight: 600 }} />}
      </Box>
      {asked.words && <Quote sx={{ mt: 1.5 }}>{asked.words}</Quote>}
      {asked.summary && (
        <Typography variant="body2" sx={{ mt: 1.5, overflowWrap: 'anywhere' }}>
          {asked.summary}
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
        {asked.permissions.length === 0 && <Chip size="small" variant="outlined" label={t("Doesn't use your notes")} />}
        {asked.permissions.map((p) => (
          <Chip key={p} size="small" variant="outlined" label={isNew(p) ? t('New: {title}', { title: permissionShort(p) }) : permissionShort(p)} color={isNew(p) ? 'primary' : 'default'} />
        ))}
      </Box>
      {asked.optional.length > 0 && (
        <Typography variant="caption" color="textSecondary" component="div" sx={{ mt: 1 }}>
          {t('May ask for later: {list}', { list: commas(asked.optional.map(permissionShort)) })}
        </Typography>
      )}
      <Typography variant="caption" color="textSecondary" component="div" sx={{ mt: 1 }}>
        {t('Shows as: {places}', { places: asked.slots.map(slotText).join(' · ') })}
      </Typography>
      {was && (
        <Typography variant="body2" sx={{ mt: 1.5 }}>
          {t('This takes the place of {name} {version} for everyone who uses it.', { name: was.name, version: was.version })}
        </Typography>
      )}
      {!asked.file && (
        <Alert severity="warning" sx={{ mt: 1.5, borderRadius: '12px' }}>
          {t('Its file is gone. {name} can ask again.', { name: by.name })}
        </Alert>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2, ...(phone && { flexWrap: 'wrap', rowGap: 1.25, '& > *': { flex: '1 1 40%' }, '& > .main': { flexBasis: '100%', minHeight: 48 } }) }}>
        {/* (On a phone the main one is above the others, for the keyboard too.) */}
        {phone ? buttons.reverse() : buttons}
      </Box>
    </Card>
  );
}
