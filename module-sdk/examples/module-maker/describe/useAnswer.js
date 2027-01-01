// The talk as it is now, and what came of its answer, while that is written or pasted.
import { useDeferredValue, useEffect, useState, useSyncExternalStore } from 'react';

export const useTalk = (talk) => useSyncExternalStore(talk.onChange, () => talk.state);

/** Something of the maker that is only fetched now: { value, failed, again }. load: always the same function. */
export function useFetched(load, wanted = true) {
  const [state, setState] = useState({ value: null, failed: false });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!wanted) return undefined;
    let here = true;
    load().then((value) => here && setState({ value, failed: false }), () => here && setState({ value: null, failed: true }));
    return () => (here = false);
  }, [load, wanted, turn]);
  return { ...state, again: () => (setState({ value: null, failed: false }), setTurn((n) => n + 1)) };
}

const fetchReader = () => import('./answer.js');
/**
 * { answer, busy, failed, again }. answer: what answerOf() of answer.js gives, or null when there is nothing to read; the last one stays until the next is there. busy: that is on its way.
 * base: the project that it changes; known: what isn't right in that.
 */
export function useAnswer(talk, { base = null, known = null } = {}) {
  const { text, had, more, sent, wish, places, languages, step } = useTalk(talk);
  const now = useDeferredValue(text);
  const isThere = !!now.trim() || !!had;
  const { value: reader, failed, again } = useFetched(fetchReader, step === 'answer'); // (by the time that an answer comes it is there)
  const [read, setRead] = useState(null); // { answer, now, had, base }
  useEffect(() => {
    if (!reader || !isThere) return undefined;
    let here = true;
    reader
      .answerOf({ text: now, had, more, sent, wish }, { base, known, places, languages })
      .catch((error) => (console.error(error), { why: 'nothing' })) // (whatever somebody pastes)
      .then((answer) => {
        if (!here) return;
        setRead({ answer, now, had, base });
        if (answer.all && now.trim()) talk.came(answer.all, now);
      });
    return () => (here = false);
  }, [reader, isThere, now, had, more, sent, wish, base, known, places, languages, talk]);
  const isRead = !!read && read.now === text && read.had === had && read.base === base;
  return { answer: isThere ? (read?.answer ?? null) : null, busy: isThere && !isRead, failed: failed && isThere, again };
}
