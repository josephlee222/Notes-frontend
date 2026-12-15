// Module dependencies, for tests and tools (not part of the start-up code).

/** Modules in dependency order: a module comes after the ones it requires (ties by id). */
export function sortModules(list) {
  const byId = new Map(list.map((m) => [m.id, m]));
  const out = [];
  const state = new Map(); // id -> 'visiting' | 'done'
  const visit = (m, path) => {
    if (state.get(m.id) === 'done') return;
    if (state.get(m.id) === 'visiting') throw new Error(`Module dependency loop: ${[...path, m.id].join(' → ')}`);
    state.set(m.id, 'visiting');
    for (const dep of [...m.requires].sort()) {
      const d = byId.get(dep);
      if (!d) throw new Error(`Module "${m.id}" requires "${dep}", which doesn't exist`);
      visit(d, [...path, m.id]);
    }
    state.set(m.id, 'done');
    out.push(m);
  };
  [...list].sort((a, b) => a.id.localeCompare(b.id)).forEach((m) => visit(m, []));
  return out;
}
