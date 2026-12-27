// The sign-in page: a chunk of its own, with the form fields that only it and later pages need.
import { getToken } from './api';
import { lazyPart } from './lazyPart';

export const Login = lazyPart(() => import('./pages/Login'));

/**
 * Nobody is signed in: when the sign-in page's code is here (index.html asks for it early). The app is drawn only then,
 * because React would draw an empty page first, and after that let at least 300 ms pass before it shows more.
 * (Someone else's public page needs no sign-in page.)
 */
export const signInReady = getToken() || /^\/[su]\//.test(location.pathname) ? null : Login.preload().catch(() => {});
