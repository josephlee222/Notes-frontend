import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { accountAppearance } from './appearance';
import { Api, getToken, MODULES_STALE, setToken, setUnauthorizedHandler } from './api';
import UnsentNotesDialog from './components/UnsentNotesDialog';
import { sentences, t, tn } from './i18n';
import { lockChanged } from './lock';
import { registerAgain } from './push';
import { claimDevice, endSession, leaveSession, setAccount, signedInAccount, unsentByOthers } from './session';
import { sync } from './sync';
import { useLatest } from './useLatest';

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);
const USER_KEY = 'notes.user';
const STALE_GAP = 3000; // see refresh()

/** What login() and register() reject with when the person decided not to go on. */
// eslint-disable-next-line react-refresh/only-export-components
export const NOT_NOW = new Error('Not now');

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? loadUser() : null));
  const uid = user?.id ?? null;
  useEffect(() => void setAccount(uid), [uid]);
  useEffect(() => lockChanged(user), [user]);
  // (Before the browser draws, so nothing is shown in the look of whoever used this device before.)
  const answer = useRef(null); // the account as the server just gave it, not as it was kept or changed here
  useLayoutEffect(() => accountAppearance(user, user !== answer.current), [user]);

  const changes = useRef(0); // how often the user was changed here, or asked for
  const saveUser = useCallback((u) => {
    changes.current++;
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_KEY);
    setUser(u);
  }, []);

  // Change the saved user from its latest value (several quick module switches in a row).
  const updateUser = useCallback((fn) => {
    changes.current++;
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

  /** Asks the server for the account. An answer from before a change made here, such as a new PIN, would undo that; one
   *  to an earlier question counts as old too. */
  const refreshUser = useCallback(async () => {
    const asked = ++changes.current;
    const res = await Api.me();
    if (getToken() && asked === changes.current) saveUser((answer.current = res.user || res));
  }, [saveUser]);

  // Refresh profile when online; offline keeps the cached user. Coming back to the app refreshes it
  // again (at most once a minute), so an admin's change to the feature modules shows up without a reload,
  // and so does a module the server just refused (every few seconds at most, or it could ask without end; a refusal
  // right after an answer is looked into a moment later). After something was changed from here it always asks: an
  // admin may switch on a module right after installing it.
  useEffect(() => {
    let last = 0;
    let later;
    const refresh = (gap) => {
      if (!getToken() || !navigator.onLine) return;
      const wait = last + gap - Date.now();
      if (wait > 0 && gap !== STALE_GAP) return;
      clearTimeout(later);
      if (wait > 0) return void (later = setTimeout(refresh, wait, 0));
      last = Date.now();
      // (A 401 is up to api.js, which asks once more before it ends the session: another window may just have signed out
      // other devices, while this question was still on its way with the token from before.)
      refreshUser().catch(() => {});
    };
    refresh(0);
    const onVisible = () => document.visibilityState === 'visible' && refresh(60_000);
    const onStale = (e) => refresh(e.detail === 'changed' ? 0 : STALE_GAP);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(MODULES_STALE, onStale);
    return () => {
      clearTimeout(later);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(MODULES_STALE, onStale);
    };
  }, [refreshUser]);

  // Another window signed out, or in as someone else (all windows share the sign-in): this one follows, before
  // anything in it is saved to the wrong account. A window that was asleep finds out when it is shown again.
  const uidRef = useLatest(uid);
  useEffect(() => {
    const check = (e) => {
      const now = signedInAccount();
      if (String(now ?? '') === String(uidRef.current ?? '')) {
        // The same account, changed there: another PIN, for one.
        if (now == null || e?.key !== USER_KEY) return;
        changes.current++;
        setUser(loadUser());
        return;
      }
      leaveSession();
      if (now == null) setUser(null);
      else window.location.reload();
    };
    const onStorage = (e) => (e.key === null || e.key === 'notes.token' || e.key === USER_KEY) && check(e);
    const onShow = () => document.visibilityState === 'visible' && check();
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', check);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [uidRef]);

  // Signing in while this device still has someone else's unsent notes or files: { notes, files, name, answer(go on?) }.
  const [unsent, setUnsent] = useState(null);
  const finishAuth = useCallback(
    async (res) => {
      const before = loadUser();
      const left = await unsentByOthers(res.user.id, before?.id);
      if (left.notes || left.files) {
        const goOn = await new Promise((answer) => setUnsent({ ...left, name: before?.username, answer }));
        setUnsent(null);
        if (!goOn) throw NOT_NOW;
      }
      // Data left by any other account is wiped before this one's first sync.
      await claimDevice(res.user.id, { signIn: true, previousUserId: before?.id });
      registerAgain();
      sessionStorage.removeItem('notes.sessionExpired');
      setAccount(res.user.id);
      setToken(res.token);
      saveUser((answer.current = res.user));
      sync();
    },
    [saveUser],
  );

  const value = useMemo(
    () => ({
      user,
      setUser: saveUser,
      updateUser,
      refreshUser,
      login: async (u, p) => finishAuth(await Api.login(u, p)),
      register: async (u, p, d) => finishAuth(await Api.register(u, p, d)),
      logout,
      signingOut,
    }),
    [user, saveUser, updateUser, refreshUser, finishAuth, logout, signingOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <UnsentNotesDialog
        open={!!unsent}
        title={unsent?.notes ? t("Delete another user's unsynced notes?") : t("Delete another user's files?")}
        text={
          unsent &&
          sentences(
            unsent.notes > 0 &&
              (unsent.name
                ? tn(
                    unsent.notes,
                    "{n} note of @{name} on this device isn't synced yet. Signing in with another account deletes it.",
                    "{n} notes of @{name} on this device aren't synced yet. Signing in with another account deletes them.",
                    { name: unsent.name },
                  )
                : tn(
                    unsent.notes,
                    "{n} note of another user on this device isn't synced yet. Signing in deletes it.",
                    "{n} notes of another user on this device aren't synced yet. Signing in deletes them.",
                  )),
            unsent.files > 0 &&
              (unsent.name
                ? tn(
                    unsent.files,
                    "{n} file of @{name} on this device isn't uploaded yet. Signing in with another account deletes it.",
                    "{n} files of @{name} on this device aren't uploaded yet. Signing in with another account deletes them.",
                    { name: unsent.name },
                  )
                : tn(
                    unsent.files,
                    "{n} file of another user on this device isn't uploaded yet. Signing in deletes it.",
                    "{n} files of another user on this device aren't uploaded yet. Signing in deletes them.",
                  )),
          )
        }
        notes={unsent?.notes}
        action={t('Sign in anyway')}
        onCancel={() => unsent?.answer(false)}
        onContinue={() => unsent?.answer(true)}
      />
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
