// A long list of rows, of which only those are there that can be seen, and some around them: forty at a time.
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const MANY = 40;
const AROUND = '900px 0px';

/**
 * rows: what is drawn, with row(one, index). guess: how high one is, until it was there once. Gives the list and reach(index), which draws a row that isn't there yet, at once.
 */
export function useRows({ rows, row, guess }) {
  const groups = Math.ceil(rows.length / MANY);
  const [near, setNear] = useState(() => new Set([0]));
  const [heights] = useState(() => new Map());
  const nodes = useRef(new Map());
  const watch = useRef(null);
  useEffect(() => {
    if (groups < 2) return undefined;
    const seen = new IntersectionObserver(
      (entries) =>
        setNear((now) => {
          const next = new Set(now);
          for (const { target, isIntersecting } of entries) {
            const at = +target.dataset.group;
            if (isIntersecting) next.add(at);
            // (Not while one is writing in it, and not unless it is known how much room it took.)
            else if (next.has(at) && !target.contains(document.activeElement) && target.offsetHeight) {
              heights.set(at, target.offsetHeight);
              next.delete(at);
            }
          }
          return next.size === now.size && [...next].every((at) => now.has(at)) ? now : next;
        }),
      { root: [...nodes.current.values()][0]?.closest('[data-scrolls]') || null, rootMargin: AROUND },
    );
    watch.current = seen;
    nodes.current.forEach((node) => seen.observe(node));
    return () => {
      seen.disconnect();
      watch.current = null;
    };
  }, [groups, heights]);
  const hold = useCallback((node) => {
    if (!node) return undefined;
    const { group } = node.dataset;
    nodes.current.set(group, node);
    watch.current?.observe(node);
    return () => {
      nodes.current.delete(group);
      watch.current?.unobserve(node);
    };
  }, []);
  const reach = useCallback(
    (index) => {
      const at = Math.floor(index / MANY);
      if (at >= 0 && at < groups && !near.has(at)) flushSync(() => setNear((now) => new Set(now).add(at)));
    },
    [groups, near],
  );
  const list = Array.from({ length: groups }, (_, at) => {
    const own = rows.slice(at * MANY, (at + 1) * MANY);
    const there = groups < 2 || near.has(at);
    return (
      <div key={at} ref={hold} data-group={at} role="presentation" style={there ? undefined : { height: heights.get(at) ?? own.length * guess }}>
        {there && own.map((one, i) => row(one, at * MANY + i))}
      </div>
    );
  });
  return { list, reach };
}
