// Every module manifest is checked here instead of at run time, so the start-up code stays small.
import fs from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { CATEGORIES } from './defineModule';
import { MODULES, MODULE_NAV, MODULE_ROUTES } from './index';
import { sortModules } from './deps';
import { NAV_ITEMS } from '../components/navItems';

// navItems.js reaches the notes store (IndexedDB) for its New note helper; the list itself doesn't.
vi.mock('../notes', () => ({ addLabel: () => [], createNote: () => null, labelKey: (s) => s }));

const DIR = path.dirname(new URL(import.meta.url).pathname);
const KEYS = ['id', 'version', 'name', 'summary', 'category', 'Icon', 'offText', 'requires', 'enhances', 'nav', 'routes'];
const NAV_KEYS = ['id', 'to', 'label', 'short', 'Icon', 'group', 'order', 'also', 'prefix', 'count', 'admin'];
const ROUTE_KEYS = ['path', 'load', 'preload', 'redirect'];
const ids = MODULES.map((m) => m.id);
const folders = fs.readdirSync(DIR).filter((f) => fs.existsSync(path.join(DIR, f, 'manifest.js')));

describe('module manifests', () => {
  it('one manifest per folder, named after it', () => {
    expect([...ids].sort()).toEqual([...folders].sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const m of MODULES) {
    describe(m.id, () => {
      it('holds only known keys, with the basics filled in', () => {
        expect(Object.keys(m).filter((k) => !KEYS.includes(k))).toEqual([]);
        expect(m.id).toMatch(/^[a-z][a-z0-9-]*$/);
        expect(m.version).toMatch(/^\d+\.\d+\.\d+$/);
        expect(m.name).toBeTruthy();
        expect(m.summary).toBeTruthy();
        expect(CATEGORIES).toContain(m.category);
      });

      it('depends only on modules that exist, and not on itself', () => {
        for (const dep of [...m.requires, ...m.enhances]) {
          expect(ids).toContain(dep);
          expect(dep).not.toBe(m.id);
        }
      });

      it('has well-formed nav items and routes', () => {
        for (const n of m.nav) {
          expect(Object.keys(n).filter((k) => !NAV_KEYS.includes(k))).toEqual([]);
          expect(n.id && n.label && n.Icon && n.group).toBeTruthy();
          expect(Number.isFinite(n.order)).toBe(true);
        }
        for (const r of m.routes) {
          expect(Object.keys(r).filter((k) => !ROUTE_KEYS.includes(k))).toEqual([]);
          expect(r.path).toMatch(/^\//);
          expect(!!r.load !== !!r.redirect).toBe(true); // a page or a redirect, never both
          if (r.load) expect(Number.isFinite(r.preload)).toBe(true);
        }
      });

      it('imports nothing heavy (only icons, defineModule and msg)', () => {
        const src = fs.readFileSync(path.join(DIR, m.id, 'manifest.js'), 'utf8');
        const statics = [...src.matchAll(/^import\s[^'"]*['"]([^'"]+)['"]/gm)].map((x) => x[1]);
        for (const s of statics) expect(['../defineModule', '../../i18n/msg'].includes(s) || s.startsWith('@mui/icons-material/')).toBe(true);
      });
    });
  }
});

describe('registry', () => {
  it('has no dependency loops, and orders a module after the ones it requires', () => {
    const order = sortModules(MODULES).map((m) => m.id);
    MODULES.forEach((m) => m.requires.forEach((dep) => expect(order.indexOf(dep)).toBeLessThan(order.indexOf(m.id))));
  });

  it('refuses loops and missing modules', () => {
    const mod = (id, requires = []) => ({ id, requires });
    expect(() => sortModules([mod('a', ['b']), mod('b', ['a'])])).toThrow(/loop/);
    expect(() => sortModules([mod('a', ['zzz'])])).toThrow(/doesn't exist/);
  });

  it('gives every nav item and route a unique id and path', () => {
    const navIds = NAV_ITEMS.map((n) => n.id);
    expect(new Set(navIds).size).toBe(navIds.length);
    const paths = MODULE_ROUTES.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(MODULE_NAV.every((n) => n.module)).toBe(true);
  });

  it('keeps the menu in the same order as before modules', () => {
    expect(NAV_ITEMS.map((n) => n.id)).toEqual([
      'notes', 'reminders', 'tasks', 'calendar', 'labels', 'shared', 'graph', 'templates', 'archive', 'trash', 'admin', 'settings',
    ]);
  });
});
