// Whether this account can show interactive cards in AI apps (cached for the session), and app names.
import { useEffect, useState } from 'react';
import { Api } from '../api';

// Whether cards are on for this account at all (server switch and admin mode). Fetched once per page load
// and shared, since the app detail page needs it without owning the settings request.
let available = null;

export function rememberCardsAvailable(v) {
  available = Promise.resolve(!!v);
}

export function useCardsAvailable() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    available ||= Api.aiSettings().then((s) => !!s.views_available).catch(() => ((available = null), false));
    available.then((v) => alive && setOk(v));
    return () => {
      alive = false;
    };
  }, []);
  return ok;
}

export function clientText(g) {
  if (!g.client_name || g.client_name === g.name) return '';
  return [g.client_name, g.client_version].filter(Boolean).join(' ');
}
