// Ties the lines in the editor to what the preview says that runs (../preview/trace.js). Code that was made of blocks is told by its blocks: then it is the line that each begins with.
import { useEffect, useRef } from 'react';
import { codeOf } from '../model/logic.js';
import { useTrace } from '../preview/store.js';
import { codeIn, fileOf } from './files.js';
import { isInSight, linesOf, showRuns } from './runs.js';
import { showLine } from './setup.js';

/** Gives { inSight(places), show(place) } for ../logic/RunsAway.jsx: a place is a line, or the id of a block. */
export function useRuns({ view, name, projectKey }) {
  const trace = useTrace(projectKey);
  const lineOf = useRef(() => undefined); // place -> line, as the code is that ran
  useEffect(() => {
    if (!view || !trace) return undefined;
    const file = fileOf(name);
    let last = { blocks: new Map() }; // the project that ran, and what it has here
    const show = () => {
      const { project } = trace;
      if (project !== last.project) last = { project, code: project && codeIn(project, name), blocks: project && !name.includes('.') ? linesOf(codeOf(project, name)) : new Map() };
      const isThat = last.code === view.state.doc.toString();
      lineOf.current = (at) => (isThat ? (typeof at === 'number' ? at : last.blocks.get(at)) : undefined);
      const lit = [...(trace.state.lit.get(file) || [])].map(lineOf.current).filter(Boolean);
      const ran = new Map();
      for (const [at, { says }] of trace.state.ran.get(file) || []) {
        const line = lineOf.current(at);
        if (line) ran.set(line, ran.has(line) ? `${ran.get(line)}  ${says}` : says);
      }
      showRuns(view, { lit: [...new Set(lit)], ran });
    };
    const stop = trace.onChange(show);
    show();
    return stop;
  }, [view, trace, name]);
  return {
    inSight(places) {
      const lines = places.map((at) => lineOf.current(at)).filter(Boolean);
      return !lines.length || isInSight(view, lines);
    },
    show(at) {
      const line = lineOf.current(at);
      if (line) showLine(view, line);
    },
  };
}
