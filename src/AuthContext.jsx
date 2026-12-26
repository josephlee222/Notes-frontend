import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Api, getToken, MODULES_STALE, setToken, setUnauthorizedHandler } from './api';
import { registerAgain } from './push';
import { claimDevice, endSession } from './session';
import { sync } from './sync';

const AuthContext = createContext(null);
const USER_KEY = 'notes.user';

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? loadUser() : null));

  const saveUser = useCallback((u) => {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_KEY);
    setUser(u);
  }, []);

  // Change the saved user from its latest value (several quick module switches in a row).
  const updateUser = useCallback((fn) => {
    setUser((prev) => {
      const next = prev && fn(prev);
      if (next) localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next || prev;
    });
  }, []);

  // Signing out stops everything running for the account and wipes its data from this device
  // (see session.js) before the sign-in screen shows, so nothing can be written back afterwards.
  const [signingOut, setSigningOut] = useState(false);
  const logout = useCallback(async () => {
    setSigningOut(true);
    try {
      await endSession();
    } finally {
      setToken(null);
      saveUser(null);
      setSigningOut(false);
    }
  }, [saveUser]);

  // The session ended on the server. Keep this device's notes (unsynced edits included) so they
  // sync after signing back in as the same user; a different user's sign-in clears them.
  const expire = useCallback(() => {
    if (!getToken()) return;
    setToken(null);
    sessionStorage.setItem('notes.sessionExpired', '1');
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => expire());
  }, [expire]);

  // Refresh profile when online; offline keeps the cached user. Coming back to the app refreshes it
  // again (at most once a minute), so an admin's change to the feature modules shows up without a reload,
  // and so does a module the server just refused.
  useEffect(() => {
    let last = 0;
    const refresh = (force) => {
      if (!getToken() || !navigator.onLine || Date.now() - last < (force ? 3000 : 60_000)) return;
      last = Date.now();
      Api.me()
        .then((res) => getToken() && saveUser(res.user || res))
        .catch((e) => {
          if (e.status === 401) expire();
        });
    };
    refresh(true);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    const onStale = () => refresh(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(MODULES_STALE, onStale);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(MODULES_STALE, onStale);
    };
  }, [saveUser, expire]);

  const finishAuth = useCallback(
    async (res) => {
      // Data left by any other account is wiped before this one's first sync.
      await claimDevice(res.user.id, { signIn: true, previousUserId: loadUser()?.id });
      registerAgain();
      sessionStorage.removeItem('notes.sessionExpired');
      setToken(res.token);
      saveUser(res.user);
      sync();
    },
    [saveUser],
  );

  const value = useMemo(
    () => ({
      user,
      setUser: saveUser,
      updateUser,
      login: async (u, p) => finishAuth(await Api.login(u, p)),
      register: async (u, p, d) => finishAuth(await Api.register(u, p, d)),
      logout,
      signingOut,
    }),
    [user, saveUser, updateUser, finishAuth, logout, signingOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
