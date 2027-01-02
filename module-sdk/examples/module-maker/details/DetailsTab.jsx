// All about the module that isn't on a screen: what it is called, where it shows, what it remembers, its languages, files and what it asks for. One page, with an index
// beside it where there is room.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase } from '@mui/material';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { reduced, t } from 'notes-kit/react';
import { DataList } from '../data/DataList.jsx';
import { ruleProblems } from '../problems/rules.js';
import { useProject } from '../state/useProject.jsx';
import { useVeryWide } from '../ui/controls.jsx';
import { About } from './About.jsx';
import { Files } from './Files.jsx';
import { Languages } from './Languages.jsx';
import { Permissions } from './Permissions.jsx';
import { Places } from './Places.jsx';
import { Section } from './Section.jsx';

export default function DetailsTab() {
  const open = useProject();
  const { project, view, setView } = open;
  const roomy = useVeryWide();
  const page = useRef(null);
  const wrong = useMemo(() => Object.fromEntries(ruleProblems(project).filter((p) => p.field).map((p) => [p.field, p.text])), [project]);
  const sections = [
    { id: 'about', title: t('General') },
    { id: 'places', title: t('Placement') },
    { id: 'data', title: t('Variables') },
    { id: 'languages', title: t('Languages') },
    { id: 'files', title: t('Files and images') },
    { id: 'permissions', title: t('Permissions') },
    { id: 'versions', title: t('Version history') },
  ];
  const title = (id) => sections.find((s) => s.id === id).title;

  // Come from somewhere else to a field: it is brought into view, and the cursor with it.
  const { reveal } = view;
  useEffect(() => {
    if (!reveal) return undefined;
    if (!reveal.section) return void setView({ reveal: null }); // (that was for another tab)
    // (After what has to open for it has opened.)
    const timer = setTimeout(() => {
      show(page.current, reveal);
      setView({ reveal: null });
    }, 60);
    return () => clearTimeout(timer);
  }, [reveal, setView]);

  const versions = async () => open.show((await import('../home/VersionsSheet.jsx')).VersionsSheet);
  return (
    <Box ref={page} data-page tabIndex={-1} sx={{ outline: 'none', flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', scrollbarGutter: roomy ? 'stable' : undefined }}>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 6, px: { xs: 2, sm: 3 }, pt: { xs: 2, sm: 4 }, pb: 10 }}>
        {roomy && <Index page={page} sections={sections} />}
        <Box sx={{ flex: '1 1 auto', minWidth: 0, maxWidth: 720 }}>
          <Section id="about" title={title('about')}>
            <About wrong={wrong} advanced={reveal?.field === 'id'} />
          </Section>
          <Section id="places" title={title('places')} about={t('All placements share the same data.')}>
            <Places wrong={wrong} />
          </Section>
          <Section id="data" title={title('data')} about={t('Values used in components and logic.')}>
            <DataList />
          </Section>
          <Section id="languages" title={title('languages')} about={t('Untranslated text shows in the original language.')}>
            <Languages />
          </Section>
          <Section id="files" title={title('files')}>
            <Files />
          </Section>
          <Section id="permissions" title={title('permissions')} about={t('Detected automatically. Users are asked before first use.')}>
            <Permissions wrong={wrong} />
          </Section>
          <Section id="versions" title={title('versions')} about={t('Each export saves a version to restore.')}>
            <Button variant="outlined" startIcon={<HistoryOutlined />} onClick={versions}>
              {t('Open version history')}
            </Button>
          </Section>
        </Box>
      </Box>
    </Box>
  );
}

const smooth = () => (reduced() ? 'auto' : 'smooth');
/** Scroll to a section, or to a field or a thing in it, and say where that is: the cursor goes into a field, and a line lights up. */
function show(page, { section, field, data }) {
  const part = page?.querySelector(`[data-section="${section}"]`);
  if (!part) return;
  const find = (key, value) => [...part.querySelectorAll(`[data-${key}]`)].find((node) => node.dataset[key] === value);
  const target = (field && (find('field', field) || find('item', field.replace(/^(?:file|network) /, '')))) || (data && find('item', data));
  const node = target || part;
  node.scrollIntoView({ block: target ? 'center' : 'start', behavior: smooth() });
  const ground = target?.closest('.MuiOutlinedInput-root') || target;
  (target?.matches('input, textarea, button') ? target : target?.querySelector('button') || part.querySelector('h2'))?.focus({ preventScroll: true });
  if (ground && !reduced()) ground.animate?.([{ backgroundColor: 'transparent' }, { backgroundColor: 'color-mix(in srgb, var(--notes-accent) 32%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 1200, easing: 'ease-out' });
}

/** The sections, with the one that is being read marked. */
function Index({ page, sections }) {
  const [now, setNow] = useState(sections[0].id);
  const going = useRef(0); // (while it scrolls to what was pressed, that is the one)
  useEffect(() => {
    const host = page.current;
    let frame = 0;
    const look = () => {
      frame = 0;
      if (Date.now() < going.current) return;
      const top = host.getBoundingClientRect().top + 96;
      const all = [...host.querySelectorAll('[data-section]')];
      const atEnd = host.scrollTop + host.clientHeight >= host.scrollHeight - 4;
      const found = atEnd ? all.at(-1) : all.findLast((s) => s.getBoundingClientRect().top <= top) || all[0];
      if (found) setNow(found.dataset.section);
    };
    const onScroll = () => (frame ||= requestAnimationFrame(look));
    host.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      host.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [page]);
  const go = (id) => {
    setNow(id);
    going.current = Date.now() + 700;
    show(page.current, { section: id });
  };
  return (
    <Box component="nav" aria-label={t('On this page')} sx={{ flex: 'none', width: 184, position: 'sticky', top: 32, alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {sections.map(({ id, title }) => (
        <ButtonBase
          key={id}
          aria-current={id === now ? 'true' : undefined}
          onClick={() => go(id)}
          sx={{ justifyContent: 'flex-start', textAlign: 'left', px: 1.75, minHeight: 36, borderRadius: '12px', fontSize: '0.875rem', fontWeight: id === now ? 600 : 500, color: id === now ? 'text.primary' : 'text.secondary', bgcolor: id === now ? 'action.hover' : 'transparent', transition: 'background-color 150ms, color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
        >
          {title}
        </ButtonBase>
      ))}
    </Box>
  );
}
