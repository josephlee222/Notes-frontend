// What is fetched before it is asked for: the page on which one works on a module, as that is where nearly everyone goes from the first page. Only once that one is there and the
// browser has nothing else to do.
let coming = null;
/** The file with <ProjectPage>, and with it the planner, which it opens with. */
export function fetchAhead() {
  coming ||= import('../ProjectPage.jsx').catch((e) => {
    coming = null; // (it is tried again when it is needed)
    throw e;
  });
  import('../layout/LayoutTab.jsx').catch(() => {});
  return coming;
}

/** For an effect of the first page. */
export function aheadWhenIdle() {
  const go = () => fetchAhead().catch(() => {});
  const timer = setTimeout(() => (globalThis.requestIdleCallback ? requestIdleCallback(go, { timeout: 3000 }) : go()), 600);
  return () => clearTimeout(timer);
}
