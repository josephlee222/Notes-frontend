// Module maker: plan, build, translate and pack modules for Notes. README.md says how it is put together.
import { lazy, Suspense } from 'react';
import { Load, Pages, start, t, TopBar } from 'notes-kit/react';
import { Home } from './home/Home.jsx';
import { fetchAhead } from './home/ahead.js';
import { GuidePage } from './guide/GuidePage.jsx';
import './ui/maker.css';

// What one works on a module with is a lot more than the first page, so it isn't a part of that (home/ahead.js fetches it once the first page is there).
const Working = lazy(() => fetchAhead().then(({ ProjectPage }) => ({ default: ProjectPage })));
const Coming = () => (
  <>
    <TopBar title={t('Module maker')} />
    <Load from={{ loading: true }} />
  </>
);
const ProjectPage = (props) => (
  <Suspense fallback={<Coming />}>
    <Working {...props} />
  </Suspense>
);

start(() => <Pages home={Home} project={ProjectPage} guide={GuidePage} />, {
  texts: { ja: () => import('./texts-ja.js'), 'zh-Hans': () => import('./texts-zh-Hans.js'), 'zh-Hant': () => import('./texts-zh-Hant.js') },
});
