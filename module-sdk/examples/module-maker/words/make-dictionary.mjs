// Makes common.js, the words of dictionary.js: those the app has already, in its own wording, and own-words.mjs for the rest. Run it after changing either:
//   node module-sdk/examples/module-maker/words/make-dictionary.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { OWN_WORDS } from './own-words.mjs';

// As they are called in the app, and after "=" the key where the app keeps several meanings apart.
const FROM_APP = `Save|Cancel|Close|Open|Done|Add|Edit|Rename|Delete|Remove|Settings|Search|Name|Title|Description|Today|Tomorrow|Yesterday|Undo|Redo|Back|Copy|Copied|Share|Select|Select all
Clear|Clear all|Move|Move up|Move down|Archive|Archived=Archived||state|Pin|Unpin|Restore|Retry|Try again|Loading|Not now|Got it|Show|Hide|More|More options|Menu|Filter|Sort|Newest first|Category
Colour|No colour|Size|Large|Medium|Small|Text|Bold|Italic|Link|Image|File|Files|Notes|Note|New note|Open note|Labels|Label|Add labels|Tasks|Task|New task|Add a task|Add task|Checklist|List item
Reminder|Reminders|Remind me|Repeat|Calendar|Date|Date and time|Due date|Overdue|Previous month|Every day|Status|Progress|Chart|Table|Details|General|Account|Theme|Language|Light=Light||theme
Dark=Dark||theme|System default|Storage|Sign in|Sign out|Password|Username|Comments|Add a comment|Send|Download|Export|Install|Update|Refresh|Reload|On|Off|Offline|Errors|Problems|Activity
Templates|Template|Untitled|Other|None=None||colour|All|Everyone|Shopping list|Groceries|Milk|Household|To-do list|Meeting notes|Agenda|Topic|Decisions|Action items|Black|Yellow|Red|Orange|Amber
Green|Teal|Blue|Purple|Grey|Pink|Trash|Empty trash|This can't be undone.|Couldn't copy|No reminders|No tasks yet|No notes yet|No matches|Completed|Saved|Created|Edited|Create|Change|Replace|View|View all
Keyboard shortcuts|Contents|Next 7 days|Last 7 days|This evening|Repeats|Doesn't repeat|Zoom in|Zoom out|Heading|Quote|Code|Bulleted list|Numbered list|Grateful for|Journal=journal|Work=work
Personal=personal|Study=study|Planning=planning|Security|Sharing|Nothing on this day.|Recently used|Popular|Cards|Packing list|Selected day|Please wait…|Unlock|Close menu|Open menu|Search notes|Clear search
All notes|All files|Hidden|Chapters|Cancelled|Failed|just now|{n} notes|{n} files|{n} days|{n} years|{n} of {total}|Page {n}|{n} days left|{n} min ago|{n} h ago|{n} days ago`;

const LANGUAGES = ['ja', 'zh-Hans', 'zh-Hant'];
const app = LANGUAGES.map((id) => JSON.parse(readFileSync(new URL(`../../../../src/i18n/locales/${id}.json`, import.meta.url), 'utf8')));
const all = new Map();
for (const entry of FROM_APP.split(/\n|(?<!\|)\|(?!\|)/)) {
  const [word, key = word] = entry.split(/=(.*)/);
  const words = app.map((texts) => texts[key]);
  if (words.every(Boolean)) all.set(word, words);
  else console.warn(`The app has no "${key}" any more: put it into own-words.mjs`);
}
const plain = (word) => word.toLowerCase().replace(/[.…:!?]$/, '');
const has = new Set([...all.keys()].map(plain));
for (const entry of OWN_WORDS.split(/[;\n]/).filter((line) => line.trim())) {
  const [word, ...words] = entry.split(' = ').map((part) => part.trim());
  if (words.length !== LANGUAGES.length || !words.every(Boolean)) throw new Error(`This doesn't have three languages: ${entry}`);
  if (has.has(plain(word))) throw new Error(`It is there twice: ${word}`);
  has.add(plain(word));
  all.set(word, words);
}
const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const lines = [...all].map(([word, words]) => `  ${/^[a-z]+$/i.test(word) ? word : quote(word)}: [${words.map(quote).join(', ')}],`);
writeFileSync(new URL('./common.js', import.meta.url), `// Made by make-dictionary.mjs: ${LANGUAGES.join(', ')}.\nexport const COMMON = {\n${lines.join('\n')}\n};\n`);
console.log(`${all.size} words`);
