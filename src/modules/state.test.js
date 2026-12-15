import { describe, expect, it, vi } from 'vitest';
import { applySwitch, dependents, missingDeps, moduleOn, reasonText } from './state';
import { featureGroups, featureRows, featuresSummary } from './features';
import { navItemsFor } from '../components/navItems';

vi.mock('../notes', () => ({ addLabel: () => [], createNote: () => null, labelKey: (s) => s }));

const all = (over = {}) =>
  ['graph', 'marketplace', 'tasks', 'templates'].map((id) => ({ id, enabled: true, locked: false, reason: null, ...over[id] }));
const byId = (list) => Object.fromEntries(list.map((m) => [m.id, m]));

describe('module state', () => {
  it('counts unknown and unlisted modules as on (older servers, core features)', () => {
    expect(moduleOn(null, 'graph')).toBe(true);
    expect(moduleOn({ modules: [] }, 'graph')).toBe(true);
    expect(moduleOn({ modules: all({ graph: { enabled: false } }) }, 'graph')).toBe(false);
    expect(moduleOn({ modules: all({ graph: { enabled: false } }) }, undefined)).toBe(true);
  });

  it('switching off takes the modules that need it along, and on brings them back', () => {
    const off = byId(applySwitch(all(), 'templates', false));
    expect(off.templates.enabled).toBe(false);
    expect(off.marketplace).toMatchObject({ enabled: false, reason: 'requires:templates' });
    const on = byId(applySwitch(Object.values(off), 'templates', true));
    expect(on.marketplace).toMatchObject({ enabled: true, reason: null });
  });

  it('switching on brings what it needs', () => {
    const list = all({ templates: { enabled: false }, marketplace: { enabled: false } });
    expect(missingDeps(list, 'marketplace')).toEqual(['templates']);
    const on = byId(applySwitch(list, 'marketplace', true));
    expect(on.templates.enabled && on.marketplace.enabled).toBe(true);
    expect(dependents(all(), 'templates')).toEqual(['marketplace']);
  });

  it('explains why', () => {
    expect(reasonText({ reason: 'admin_off' })).toMatch(/admin/);
    expect(reasonText({ reason: 'requires:templates' })).toBe('Needs Templates');
    expect(reasonText({ reason: null })).toBe(null);
  });

  it('hides a module\'s places while it is off', () => {
    const ids = (u) => navItemsFor(u).map((i) => i.id);
    expect(ids({ modules: all() })).toContain('graph');
    expect(ids({ modules: all({ graph: { enabled: false }, tasks: { enabled: false } }) })).not.toContain('graph');
    expect(ids({ modules: all({ tasks: { enabled: false } }) })).not.toContain('tasks');
    expect(ids({ modules: all({ tasks: { enabled: false } }) })).toContain('calendar');
  });
});

describe('feature settings helpers', () => {
  it('lists each module before the ones that need it', () => {
    expect(featureRows(all()).map((r) => [r.id, r.depth])).toEqual([
      ['graph', 0],
      ['tasks', 0],
      ['templates', 0],
      ['marketplace', 1],
    ]);
  });

  it('groups the rows by category, keeping a module under the one it needs', () => {
    expect(featureGroups(all()).map((g) => [g.id, g.rows.map((r) => r.id)])).toEqual([
      ['organise', ['tasks', 'templates', 'marketplace']],
      ['explore', ['graph']],
    ]);
  });

  it('sums up what is off', () => {
    expect(featuresSummary(all())).toBe('Everything is on');
    expect(featuresSummary(all({ graph: { enabled: false } }))).toBe('Graph turned off');
    const three = all({ graph: { enabled: false }, tasks: { enabled: false }, templates: { enabled: false } });
    expect(featuresSummary(three)).toBe('Graph, Tasks and 1 more turned off');
  });
});
