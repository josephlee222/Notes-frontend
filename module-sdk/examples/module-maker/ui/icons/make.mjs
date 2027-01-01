// Makes icons.js from list.mjs and MUI's outlined icons:  node module-sdk/examples/module-maker/ui/icons/make.mjs
// An icon is one outline here (the `d` of a path in 24 by 24), as in module.json's icon.svg and in the app bar. Of MUI's icons with several paths or circles one is made.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { LIST } from './list.mjs';

const here = import.meta.dirname;
const from = join(here, '../../../../../node_modules/@mui/icons-material');
const NUMBER = String.raw`\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)`;

/** A path that is put behind another: an "m" at its start is from 0, 0 by itself, but would count from where the other one ends. */
export function fromZero(d) {
  const start = new RegExp(`^m${NUMBER}${NUMBER}`).exec(d);
  if (!start) return d;
  const rest = d.slice(start[0].length);
  // (More numbers after an "m" are lines, and these still count from there.)
  return `M${start[1]} ${start[2]}${/^\s*,?\s*[-.\d]/.test(rest) ? `l${rest.replace(/^\s*,?\s*/, '')}` : rest}`;
}
const circle = ({ cx, cy, r }) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/** The outline of one, or what is in the way of it. */
export function outline(source) {
  const parts = [...source.matchAll(/_jsxRuntime\.jsx\)\("(\w+)", \{([^}]*)\}/g)];
  if (!parts.length) throw new Error('nothing in it');
  return parts
    .map(([, tag, body]) => {
      const props = Object.fromEntries([...body.matchAll(/(\w+): "([^"]*)"/g)].map(([, k, v]) => [k, v]));
      const other = Object.keys(props).filter((k) => !['d', 'cx', 'cy', 'r', 'fillRule', 'clipRule'].includes(k));
      if (other.length) throw new Error(`it has ${other}`);
      // (A hole that only shows with this rule would be filled.)
      if (props.fillRule) throw new Error('it has fillRule');
      if (tag === 'circle') return circle(Object.fromEntries(Object.entries(props).map(([k, v]) => [k, Number(v)])));
      if (tag !== 'path') throw new Error(`it has a ${tag}`);
      return fromZero(props.d);
    })
    .join('');
}

if (process.argv[1] === import.meta.filename) {
  const groups = [];
  const icons = [];
  const seen = new Set();
  for (const [group, [title, lines]] of Object.entries(LIST)) {
    groups.push({ id: group, name: title });
    for (const line of lines.split('\n')) {
      const [called, ...find] = line.trim().split(' ');
      const [name, label] = called.split('=');
      const file = join(from, `${name}Outlined.js`);
      try {
        if (seen.has(name)) throw new Error('it is there twice');
        if (!existsSync(file)) throw new Error('there is none');
        icons.push([name, group, find.join(' '), outline(readFileSync(file, 'utf8')), ...(label ? [label.replace(/_/g, ' ')] : [])]);
        seen.add(name);
      } catch (e) {
        console.log(`${name}: ${e.message}`);
      }
    }
  }
  const quote = (s) => `'${s.replace(/['\\]/g, '\\$&')}'`;
  const text = `// Made by make.mjs from list.mjs and MUI's icons (Material Icons by Google, Apache License 2.0). Don't change it here.
export const GROUPS = [
${groups.map((g) => `  { id: ${quote(g.id)}, name: ${quote(g.name)} },`).join('\n')}
];
/** [name, group, words to find it by, outline, what people call it if that isn't its name] */
export const ICONS = [
${icons.map((i) => `  [${i.map(quote).join(', ')}],`).join('\n')}
];
`;
  writeFileSync(join(here, 'icons.js'), text);
  console.log(`${icons.length} icons, ${Math.round(text.length / 1024)} KB`);
}
