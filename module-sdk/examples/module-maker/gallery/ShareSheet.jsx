// Before something is shared: what may be private in it, and how it stands with what is shared already. The app asks then, in a window of its own; where there is nothing to say
// here, it does so at once.
import { useEffect, useState } from 'react';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import AlternateEmailRounded from '@mui/icons-material/AlternateEmailRounded';
import FormatListBulletedOutlined from '@mui/icons-material/FormatListBulletedOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { gallery } from 'notes-sdk';
import { commas, show, snack, t, trouble, useLoad } from 'notes-kit/react';
import { startWords } from '../layout/goesAlong.js';
import { GroupName, Sheet } from '../ui/controls.jsx';
import { Note } from '../ui/Note.jsx';
import { Row, Rows } from '../ui/Row.jsx';
import { sharedOn } from './About.jsx';
import { insideOf, isPrivate } from './inside.js';
import { give, itemOf, stop } from './share.js';
import { usedText } from './words.js';

const MINE = 60; // more than one person can share

/** what: see sharing.js. Gives whether it is shared now, or anew. */
export async function share(what, project) {
  const inside = insideOf(project);
  if (!what.shared && !isPrivate(inside)) {
    try {
      return await give(what, await itemOf(what, project));
    } catch (e) {
      if (e.code !== 'no_click') throw e; // (It took too long to fetch it: then there is another button.)
    }
  }
  return show(ShareSheet, { what, project, inside });
}

function ShareSheet({ open, close, what, project, inside }) {
  const { shared, name, at } = what;
  const [start, setStart] = useState(true);
  const [made, setMade] = useState(null); // (It is there before the button is pressed: some browsers forget a press while one waits.)
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let here = true;
    itemOf(what, project, { start }).then((item) => here && setMade({ start, item }), (e) => here && snack(trouble(e)));
    return () => (here = false);
  }, [what, project, start]);
  const item = made?.start === start ? made.item : null;
  const there = useLoad(async () => {
    if (!shared) return null;
    const { items } = await gallery.list({ kind: what.kind, mine: true, limit: MINE });
    const found = items.find(({ id }) => id === shared.id);
    if (!found) what.note(null); // (An admin deleted it, or it was stopped on another device.)
    return found || null;
  }, []);
  const now = there.data;

  const go = async () => {
    setBusy(true);
    const is = await give(what, item, now).catch((e) => snack(trouble(e)));
    setBusy(false);
    if (is) close(true);
  };
  const end = async () => (await stop(what, shared.id)) && close();
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Share “{name}”', { name })}
      width={480}
      actions={
        <>
          {now ? <Button color="error" onClick={end} sx={{ mr: 'auto', ml: -1.5 }}>{t('Stop sharing')}</Button> : <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>}
          <Button variant="contained" disabled={!item || there.loading || !!there.error} loading={busy} onClick={go}>{now ? t('Share again…') : t('Share…')}</Button>
        </>
      }
    >
      {shared && <State {...{ there, now }} isSame={at <= shared.at && name === shared.said?.[0]} />}
      {isPrivate(inside) && (
        <>
          <GroupName sx={{ mt: shared ? 2 : 0, mb: 0.5 }}>{t('Look through this first')}</GroupName>
          <Inside {...{ inside, start, setStart }} />
        </>
      )}
    </Sheet>
  );
}

/** How it stands with what is shared already. */
function State({ there, now, isSame }) {
  if (there.loading) return <Typography variant="body2"><Skeleton width="70%" /></Typography>;
  if (there.error) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" color="textSecondary">{trouble(there.error, t("Couldn't load this. Try again."))}</Typography>
        <Button size="small" onClick={there.reload} sx={{ flex: 'none', ml: 'auto' }}>{t('Try again')}</Button>
      </Box>
    );
  }
  if (!now) return <Typography variant="body2">{t("This isn't shared any more")}</Typography>;
  return (
    <>
      <Typography variant="body2">{[t('Shared on {day}', { day: sharedOn(now) }), usedText(now), isSame && t('nothing changed since')].filter(Boolean).join(' · ')}</Typography>
      {now.hidden && <Note>{t("An admin hid this. Others can't see it.")}</Note>}
    </>
  );
}

const few = (text) => (text.length > 12 ? `${text.slice(0, 8)}…` : `${text.slice(0, 2)}…`);
function Inside({ inside: { starts, keys, mails, sites, pictures }, start, setStart }) {
  const at = (all, say) => all.map(({ text, where }) => `${say(text)} (${where})`).join(', ');
  return (
    <Rows>
      {keys.length > 0 && <Row icon={KeyOutlined} color="warning.main" strong="warning.main" title={t('Looks like a password or key')} text={at(keys, few)} />}
      {mails.length > 0 && <Row icon={AlternateEmailRounded} title={t('Email address')} text={at(mails, String)} />}
      {starts.length > 0 && <Row icon={FormatListBulletedOutlined} title={t('What the data starts with')} text={starts.map((one) => t('“{name}”: {words}', { name: one.name, words: startWords(one) })).join(' · ')} isOn={start} onChange={setStart} />}
      {sites.length > 0 && <Row icon={PublicOutlined} title={t('Websites')} text={commas(sites.map((site) => site.replace(/^https:\/\//, '')))} />}
      {pictures.length > 0 && (
        <Row icon={ImageOutlined} title={t('Pictures')}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
            {pictures.map(({ name, url }) => <Box key={name} component="img" src={url} alt={name} sx={{ width: 64, height: 64, objectFit: 'cover', borderRadius: '10px', bgcolor: 'action.hover' }} />)}
          </Box>
        </Row>
      )}
    </Rows>
  );
}
