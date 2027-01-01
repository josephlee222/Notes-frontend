// Module maker: plan, build, translate and pack modules for Notes. README.md says how it is put together.
import { lazy, Suspense } from 'react';
import { Load, Pages, start, t, TopBar } from 'notes-kit/react';
import { FromLink } from './gallery/FromLink.jsx';
import { Home } from './home/Home.jsx';
import { fetchAhead } from './home/ahead.js';
import { GuidePage } from './guide/GuidePage.jsx';
import './ui/maker.css';

const Coming = ({ title }) => (
  <>
    <TopBar title={title || t('Module maker')} />
    <Load from={{ loading: true }} />
  </>
);
/** A page that isn't there from the start. title(): what stands over it until it is. */
const later = (fetch, title) => {
  const Later = lazy(fetch);
  return (props) => (
    <Suspense fallback={<Coming title={props.title || title?.()} />}>
      <Later {...props} />
    </Suspense>
  );
};
// What one works on a module with is a lot more than the first page, so it isn't a part of that (home/ahead.js fetches it once the first page is there).
const ProjectPage = later(() => fetchAhead().then((page) => ({ default: page.ProjectPage })));
const GalleryPage = later(() => import('./gallery/GalleryPage.jsx'), () => t('From others here'));
const LookPage = later(() => import('./gallery/LookPage.jsx'));

const Maker = () => (
  <>
    <Pages home={Home} project={ProjectPage} guide={GuidePage} gallery={GalleryPage} look={LookPage} />
    <FromLink />
  </>
);

start(() => <Maker />, {
  texts: { ja: () => import('./texts-ja.js'), 'zh-Hans': () => import('./texts-zh-Hans.js'), 'zh-Hant': () => import('./texts-zh-Hant.js') },
});
