// Seeds a LOCAL backend with the data the perf scripts expect: two accounts, about 300 notes of mixed
// kinds (checklists, code, tables, maths, long text), a long note and a note shared between the two
// accounts for live editing. Never point it at production.
//   node scripts/perf/seed.mjs            (accounts are made through sign-up)
//   PERF_ADMIN_USER=admin PERF_ADMIN_PASSWORD=... node scripts/perf/seed.mjs   (made by an admin instead)
import { API, USERS, PASSWORD, LONG_NOTE, SHARED_NOTE, apiLogin } from './lib.mjs';

if (!/localhost|127\.0\.0\.1/.test(API)) throw new Error(`Refusing to seed ${API}: use a local backend.`);
const post = (path, body, token) =>
  fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) });

let adminToken = null;
if (process.env.PERF_ADMIN_USER) {
  const r = await post('/auth/login', { username: process.env.PERF_ADMIN_USER, password: process.env.PERF_ADMIN_PASSWORD });
  adminToken = (await r.json()).access_token;
}
for (const username of Object.values(USERS)) {
  const r = adminToken ? await post('/admin/users', { username, password: PASSWORD }, adminToken) : await post('/auth/register', { username, password: PASSWORD });
  console.log(username, r.ok ? 'created' : `not created (${r.status}), probably exists`);
}
const ana = await apiLogin(USERS.ana);

const exists = await ana('GET', '/notes/' + LONG_NOTE).then(() => true, () => false);
if (exists) {
  console.log('Notes already seeded.');
  process.exit(0);
}
// Same random sequence every time, so runs compare like with like.
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const words = 'alpha beta gamma delta meeting project groceries idea plan travel budget code review design sprint garden recipe book film music workout'.split(' ');
const para = (n) => { const s = Array.from({ length: n }, () => pick(words)).join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; };
const labels = ['Work', 'Home', 'Ideas', 'Travel', 'Work/Projects', 'Recipes'];
const kinds = [
  () => Array.from({ length: int(3, 12) }, () => `- [${rand() < 0.3 ? 'x' : ' '}] ${para(4)}${rand() < 0.3 ? ` 📅 2026-12-${String(int(1, 28)).padStart(2, '0')}` : ''}`).join('\n'),
  (i) => `## ${para(3)}\n\n${para(40)}\n\n\`\`\`python\ndef f(x):\n    return x*${i}\n\`\`\`\n\n${para(30)}`,
  () => Array.from({ length: int(2, 8) }, () => para(int(20, 80))).join('\n\n'),
  (i) => `| a | b | c |\n|---|---|---|\n${Array.from({ length: 6 }, () => `| ${para(2)} | ${i} | ${para(2)} |`).join('\n')}\n\n**${para(5)}** _${para(4)}_ [[Note ${i - 1}]]`,
  () => `# ${para(3)}\n\n- ${para(6)}\n- ${para(6)}\n  - ${para(4)}\n\n> ${para(15)}\n\n$$E=mc^2$$\n\n${para(25)}`,
  () => para(int(5, 30)),
];
for (let i = 0; i < 300; i++) {
  const tags = [...labels].sort(() => rand() - 0.5).slice(0, int(0, 2));
  await ana('POST', '/notes', { title: `Note ${i} ${para(2)}`, content: kinds[i % kinds.length](i), tags, pinned: i < 4 });
  if (i % 50 === 49) console.log(`${i + 1} notes`);
}
await ana('POST', '/notes', { id: LONG_NOTE, title: 'Long note perf', content: Array.from({ length: 120 }, (_, i) => (i % 10 === 0 ? `## Part ${i / 10 + 1}\n\n` : '') + para(60)).join('\n\n') });
await ana('POST', '/notes', { id: SHARED_NOTE, title: 'Shared perf note', content: para(80) });
await ana('POST', `/notes/${SHARED_NOTE}/collaborators`, { username: USERS.ben, permission: 'edit' });
console.log('Seeded 302 notes; the shared note is shared with', USERS.ben);
