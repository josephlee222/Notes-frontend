// What is shared, as a list that goes on: the first ones, and more when one asks for them.
import { useMemo, useState } from 'react';
import { gallery } from 'notes-sdk';
import { snack, t, trouble, useLoad } from 'notes-kit/react';

export const SOME = 24; // at once

/** Each once, also when something came or went between two pages. */
const once = (items) => [...new Map(items.map((item) => [item.id, item])).values()];

/**
 * kind: 'module' or 'part'; sort: 'popular' or 'new'; mine: only what this person shared. Gives
 *   items, total    as far as they are here. about: what was asked for to get them, and isLate: that is something else now
 *   loading, error, reload()   of the first ones, as for <Load>
 *   isMore, more(), isComing   the next ones
 */
export function useGallery({ kind, query, sort, mine }) {
  const about = useMemo(() => ({ kind, sort, mine, ...(query && { query }) }), [kind, query, sort, mine]);
  const first = useLoad(async () => ({ about, ...(await gallery.list({ ...about, limit: SOME })) }), [about]);
  const [rest, setRest] = useState(null); // { about, items, total } of all that came after those, as they came
  const [isComing, setComing] = useState(false);
  const { data } = first;
  const further = rest && rest.about === data?.about ? rest : null;
  const items = useMemo(() => once([...(data?.items || []), ...(further?.items || [])]), [data, further]);
  const total = (further || data)?.total ?? 0;
  const came = (data?.items.length || 0) + (further?.items.length || 0);

  async function more() {
    setComing(true);
    try {
      const next = await gallery.list({ ...about, limit: SOME, offset: came });
      // (None came, whatever the number says: those are all.)
      setRest((now) => ({ about, items: [...(now?.about === about ? now.items : []), ...next.items], total: next.items.length ? next.total : 0 }));
    } catch (e) {
      snack(trouble(e, t("Couldn't load this. Try again.")));
    }
    setComing(false);
  }
  return { items, total, about: data?.about, isLate: !!data && data.about !== about, loading: first.loading, error: first.error, reload: first.reload, isMore: came < total, more, isComing };
}
