// The first page: what to start from, and the modules that are there.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import FileOpenOutlined from '@mui/icons-material/FileOpenOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import { Empty, Load, openPage, Page, show, t, TopBar } from 'notes-kit/react';
import { useHasGallery } from '../gallery/here.js';
import { useAsked } from '../state/asked.js';
import { useProjects } from '../state/store.js';
import { goToOpened, remove } from './actions.js';
import { aheadWhenIdle } from './ahead.js';
import { DescribeCard } from './DescribeCard.jsx';
import { useFileDrop } from './drop.js';
import { ModuleCard, nameOf, summaryOf } from './ModuleCard.jsx';
import { OpenDialog } from './OpenDialog.jsx';
import { Room } from './Room.jsx';
import { Start } from './Start.jsx';
import { WideCard, WideCards } from './WideCard.jsx';

const SEARCH_FROM = 7; // with fewer, one sees them all
const fits = (project, words) => {
  const all = `${nameOf(project)} ${project.name} ${summaryOf(project)} ${project.summary}`.toLowerCase();
  return words.every((word) => all.includes(word));
};

async function openFile(file) {
  const found = await show(OpenDialog, { file });
  if (found) goToOpened(found);
}

export function Home() {
  const from = useProjects();
  const askOf = useAsked();
  const [query, setQuery] = useState('');
  const [going, setGoing] = useState([]); // keys of what is being deleted: it is off the page at once
  const heading = useRef(null);
  const canShare = useHasGallery();
  const over = useFileDrop(openFile);
  useEffect(aheadWhenIdle, []);

  const projects = from.projects.filter((p) => !going.includes(p.key));
  const many = projects.length >= SEARCH_FROM;
  const words = many ? query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  const shown = words.length ? projects.filter((p) => fits(p, words)) : projects;

  async function take(project) {
    setGoing((all) => [...all, project.key]);
    setTimeout(() => heading.current?.focus({ preventScroll: true }), 50); // (What had the focus goes; the menu gives it back to that first.)
    await remove(project.key, nameOf(project));
    setGoing((all) => all.filter((key) => key !== project.key));
  }

  return (
    <Page width={1168} sx={{ pt: { xs: 1.5, sm: 3 } }}>
      <TopBar
        title={t('Module maker')}
        search={many ? { value: query, placeholder: t('Search your modules'), onInput: setQuery } : undefined}
        actions={[
          { id: 'guide', icon: MenuBookOutlined, label: t('Guide'), onPress: () => openPage('guide') },
          { id: 'open', icon: FileOpenOutlined, label: t('Open a module zip'), onPress: () => openFile() },
        ]}
      />
      {!words.length && (
        <Box component="section" aria-labelledby="start" sx={{ mb: { xs: 3.5, sm: 4.5 } }}>
          <SectionName id="start">{t('Start something new')}</SectionName>
          <WideCards>
            <DescribeCard />
            {canShare && <WideCard icon={GroupsOutlined} title={t('From others here')} text={t('Modules and parts to start from')} onClick={() => openPage('gallery')} />}
          </WideCards>
          <Start />
        </Box>
      )}
      <Box component="section" aria-labelledby="yours">
        <SectionName id="yours" ref={heading} tabIndex={-1}>{t('Your modules')}</SectionName>
        <Load from={from}>
          {shown.length ? (
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 380px), 1fr))' }}>
              {shown.map((project) => (
                <ModuleCard key={project.key} project={project} asked={askOf(project.id, project.packed)} onDelete={() => take(project)} />
              ))}
            </Box>
          ) : words.length ? (
            <Empty icon={SearchOffOutlined} title={t('No module for “{words}”', { words: query.trim() })} action={<Button onClick={() => setQuery('')}>{t('Show all')}</Button>} />
          ) : (
            <Nothing />
          )}
          {!!projects.length && !words.length && <Room of={`${projects.length} ${projects[0].at}`} />}
        </Load>
      </Box>
      {over && <DropHere />}
    </Page>
  );
}

const SectionName = (props) => <Typography component="h2" variant="subtitle1" {...props} sx={{ fontWeight: 600, fontSize: '1rem', mb: 1.5, outline: 'none' }} />;

const Nothing = () => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', px: 3, py: { xs: 4, sm: 6 }, borderRadius: '16px', border: '2px dashed', borderColor: 'divider' }}>
    <Box aria-hidden sx={{ width: 72, height: 72, borderRadius: '24px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
      <ExtensionOutlined sx={{ fontSize: 36 }} />
    </Box>
    <Typography variant="h6" component="p" sx={{ fontWeight: 600, mt: 2 }}>{t('Nothing here yet')}</Typography>
    <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5, maxWidth: 400 }}>{t('Choose something above to start.')}</Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 2.5 }}>
      <Button variant="outlined" startIcon={<MenuBookOutlined />} onClick={() => openPage('guide')}>{t('Read the guide')}</Button>
      <Button startIcon={<FileOpenOutlined />} onClick={() => openFile()}>{t('Open a module zip')}</Button>
    </Box>
  </Box>
);

const DropHere = () => (
  <Box sx={{ position: 'fixed', inset: 12, zIndex: 'modal', borderRadius: '24px', border: '3px dashed', borderColor: 'primary.main', bgcolor: 'background.default', opacity: 0.96, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
    <Box sx={{ textAlign: 'center' }}>
      <FileOpenOutlined sx={{ fontSize: 56, color: 'primary.main' }} />
      <Typography variant="h6" component="p" sx={{ fontWeight: 600, mt: 1 }}>{t('Drop it to open it')}</Typography>
    </Box>
  </Box>
);
