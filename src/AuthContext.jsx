import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Api, getToken, setToken, setUnauthorizedHandler } from './api';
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

  // Refresh profile when online; offline keeps the cached user.
  useEffect(() => {
    if (!getToken()) return;
    Api.me()
      .then((res) => saveUser(res.user || res))
      .catch((e) => {
        if (e.status === 401) expire();
      });
  }, [saveUser, expire]);

  const finishAuth = useCallback(
    async (res) => {
      // Data left by any other account is wiped before this one's first sync.
      await claimDevice(res.user.id, { signIn: true, previousUserId: loadUser()?.id });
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
      login: async (u, p) => finishAuth(await Api.login(u, p)),
      register: async (u, p, d) => finishAuth(await Api.register(u, p, d)),
      logout,
      signingOut,
    }),
    [user, saveUser, finishAuth, logout, signingOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
