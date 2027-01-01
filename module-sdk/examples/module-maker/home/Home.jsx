// (For now.)
import { Button } from '@mui/material';
import { openPage, Page, TopBar, t } from 'notes-kit/react';
import { newProject } from '../model/project.js';
import { addProject, useProjects } from '../state/store.js';

export function Home() {
  const { projects } = useProjects();
  return (
    <Page>
      <TopBar title={t('Module maker')} />
      <Button onClick={async () => openPage('project', { id: await addProject(newProject({ name: 'Water' })) })}>New</Button>
      {projects.map((p) => (
        <Button key={p.key} onClick={() => openPage('project', { id: p.key })}>
          {p.name}
        </Button>
      ))}
    </Page>
  );
}
