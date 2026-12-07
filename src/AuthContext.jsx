import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Api, getToken, setToken, setUnauthorizedHandler } from './api';
import * as db from './db';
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

  const logout = useCallback(async () => {
    setToken(null);
    saveUser(null);
    await db.clearAll();
  }, [saveUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => logout());
  }, [logout]);

  // Refresh profile when online; offline keeps the cached user.
  useEffect(() => {
    if (!getToken()) return;
    Api.me()
      .then((res) => saveUser(res.user || res))
      .catch((e) => {
        if (e.status === 401 || e.status === 403) logout();
      });
  }, [saveUser, logout]);

  const finishAuth = useCallback(
    async (res) => {
      const prev = loadUser();
      if (prev && prev.id !== res.user.id) await db.clearAll();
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
    }),
    [user, saveUser, finishAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
