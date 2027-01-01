// Module maker: plan, build, translate and pack modules for Notes. README.md says how it is put together.
import { Pages, start } from 'notes-kit/react';
import { Home } from './home/Home.jsx';
import { ProjectPage } from './ProjectPage.jsx';
import { GuidePage } from './guide/GuidePage.jsx';
import './ui/maker.css';

start(() => <Pages home={Home} project={ProjectPage} guide={GuidePage} />, {
  texts: { ja: () => import('./texts-ja.js'), 'zh-Hans': () => import('./texts-zh-Hans.js'), 'zh-Hant': () => import('./texts-zh-Hant.js') },
});
