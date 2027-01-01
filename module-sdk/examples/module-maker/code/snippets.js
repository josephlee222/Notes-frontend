// Pieces of code to put in, made for this module: with its own parts, screens and data in them where there are any. ${…} is a gap to fill in, and Tab goes to the next.
import { language, t } from '../../../kit/texts.js';
import { kindOf } from '../model/catalogue.js';
import { allParts } from '../model/project.js';
import { partWords } from './complete.js';

/** What of the project fits into a piece: the names of the first ones, or what stands for them. */
function first(project, screen) {
  const own = project.screens[screen];
  const parts = own ? [...allParts(own.parts), ...own.bar] : Object.values(project.screens).flatMap((s) => [...allParts(s.parts), ...s.bar]);
  const data = Object.entries(project.data);
  const kind = (...kinds) => data.find(([, d]) => kinds.includes(d.kind))?.[0];
  return {
    parts,
    // (Buttons first: those are what one presses.)
    pressed: parts.filter((p) => !p.type || kindOf(p.type)?.pressed).sort((a, b) => /utton$/.test(b.type || '') - /utton$/.test(a.type || '')),
    edited: parts.filter((p) => p.type && kindOf(p.type)?.edited),
    number: kind('number'),
    list: kind('list', 'records'),
    records: kind('records'),
    words: kind('text'),
  };
}

const GAPS = { text: "'${}'", number: '${}', yesno: 'false', date: "'${}'", list: '[]' };
const fieldsFor = (fields) => Object.entries(fields || {}).slice(0, 5).map(([name, { kind }]) => `${name}: ${GAPS[kind] || '${}'}`).join(', ') || '${}';

/**
 * Groups of pieces: [{ name, items: [{ name, code, uses: ['when', …], top?, choose?: [{ name, code }] }] }]. uses: what has to be imported; top: it stands by itself, outside
 * of everything else. screen: whose parts come first.
 */
export function piecesFor(project, screen) {
  const has = first(project, screen);
  // (Words that end up in the module are in its language.)
  const own = (english, here) => (project.language === language() ? here : english);
  const count = has.number ? `data.${has.number} += 1;` : '${}';
  const pressed = (name) => `when.pressed('${name}', () => {\n  \${${count === '${}' ? '' : count}}\n});`;
  const edited = (name) => `when.edited('${name}', (value) => {\n  \${}\n});`;
  const choose = (parts, code) => parts.slice(0, 40).map((p) => ({ name: p.name, hint: partWords(p), code: code(p.name) }));
  return [
    {
      name: t('When something happens'),
      items: [
        { name: t('When something is pressed'), code: pressed(has.pressed[0]?.name || '${button}'), choose: has.pressed.length > 1 ? choose(has.pressed, pressed) : null, uses: has.number ? ['when', 'data'] : ['when'], top: true },
        { name: t('When something is filled in'), code: edited(has.edited[0]?.name || '${field}'), choose: has.edited.length > 1 ? choose(has.edited, edited) : null, uses: ['when'], top: true },
        { name: t('When the module opens'), code: 'when.opens(() => {\n  ${}\n});', uses: ['when'], top: true },
        { name: t('When data changes'), code: `when.changes('\${${has.number || Object.keys(project.data)[0] || 'name'}}', (now, before) => {\n  \${}\n});`, uses: ['when'], top: true },
        { name: t('When a new day begins'), code: 'when.newDay(() => {\n  ${}\n});', uses: ['when'], top: true },
        { name: t('Every minute'), code: 'when.every(${1:60}, () => {\n  ${2}\n});', uses: ['when'], top: true },
      ],
    },
    {
      name: t('Say and ask'),
      items: [
        { name: t('A short message'), code: `toast('\${${own('Done', t('Done'))}}');`, uses: ['toast'] },
        { name: t('Ask whether to go on'), code: `if (await confirm('\${${own('Delete this?', t('Delete this?'))}}', { ok: '\${${own('Delete', t('Delete'))}}', danger: true })) {\n  \${}\n}`, uses: ['confirm'] },
        { name: t('Ask for a text'), code: `const \${answer} = await ask('\${${own('What is it called?', t('What is it called?'))}}');\nif (\${answer}) {\n  \${}\n}`, uses: ['ask'] },
      ],
    },
    {
      name: t('Data'),
      items: [
        { name: t('Change a number'), code: `data.\${${has.number || 'number'}} += \${1:1};`, uses: ['data'] },
        { name: t('Add to a list'), code: has.records ? `data.${has.records}.push({ ${fieldsFor(project.data[has.records].fields)} });` : `data.\${${has.list || 'list'}}.push(\${});`, uses: ['data'] },
        { name: t('For each in a list'), code: `for (const \${item} of data.\${${has.list || 'list'}}) {\n  \${}\n}`, uses: ['data'] },
      ],
    },
    {
      name: t('Notes and screens'),
      items: [
        { name: t('Make a note'), code: `const \${note} = await notes.create({ title: '\${${own('New note', t('New note'))}}', content: '\${}' });`, uses: ['notes'] },
        { name: t('Find notes'), code: "const { notes: ${found} } = await notes.list({ query: '${}', limit: 20 });", uses: ['notes'] },
        Object.keys(project.screens).length > 1 && { name: t('Open a screen'), code: `go('\${${Object.keys(project.screens).find((s) => s !== screen) || ''}}');`, uses: ['go'] },
        has.parts.length && { name: t('Show or hide a part'), code: `part('\${${has.parts[0].name}}').hide();`, uses: ['part'] },
      ].filter(Boolean),
    },
    {
      name: t('The language itself'),
      items: [
        { name: t('If … else'), code: 'if (${}) {\n  ${}\n} else {\n  ${}\n}', uses: [] },
        { name: t('A function of your own'), code: 'function ${name}(${}) {\n  ${}\n}', uses: [], top: true },
        { name: t('Try, and say when it fails'), code: 'try {\n  ${}\n} catch (error) {\n  toast(trouble(error));\n}', uses: ['toast', 'trouble'] },
      ],
    },
  ];
}

/** What a file with nothing in it shows as an example, as comments. */
export function exampleFor(project, name) {
  if (name.endsWith('.css')) return `/* ${t('How things look. The colours of the app have names:')} */\n\n.total {\n  color: var(--notes-primary);\n}`;
  if (name.includes('.') || name === 'shared') {
    const file = name.includes('.') ? name : 'shared.js';
    return `// ${t('Functions for other files. What they may use begins with export:')}\n\nexport function total(list) {\n  return sum(list, 'price');\n}\n\n// ${t('In another file:')} import { total } from './${file}';`;
  }
  const { pressed, number } = first(project, name);
  return `// ${t('What this screen does. For example:')}\n\nwhen.pressed('${pressed[0]?.name || 'add'}', () => {\n  ${number ? `data.${number} += 1;\n  ` : ''}toast('${t('Done')}');\n});`;
}
