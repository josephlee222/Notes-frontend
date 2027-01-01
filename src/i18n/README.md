# Languages

The app speaks English, Japanese, Simplified Chinese and Traditional Chinese. It follows the browser's language,
or the one chosen in Settings › Language (kept on the device, `notes.lang`).

The English text in the code is the key. `t('Settings')` is "Settings" in English and looks up
`locales/<language>.json` in the others, so English needs no download, the code stays readable, and a text
without a translation still shows in English. Each other language is one file, fetched before the app is drawn.

## Writing text

```jsx
import { aside, commas, listOf, msg, num, sentences, t, tn, tx, txn } from '../i18n';

t('Settings')
t('Shared by {name}', { name })                       // values go in {braces}
tn(count, '{n} note', '{n} notes')                    // {n} is the count, written like 1,234
tn(count, 'Exported {n} note to {place}', 'Exported {n} notes to {place}', { place })
tx('Press <k>Enter</k> to add {name}', { k: (c) => <kbd>{c}</kbd>, name: <b>{name}</b> })   // elements
txn(count, '<b>{n}</b> note', '<b>{n}</b> notes', { b: (c) => <b>{c}</b> })
t('Open', { ctx: 'status' })                          // same English, another meaning

// Commas, brackets and the space after a full stop differ too:
listOf(names)                                         // Ana, Ben and Cara, in a sentence
commas(labels)                                        // Work, Home, in a list
aside(name, num(count))                               // Edited a note (3)
sentences(t('Note locked.'), t('Only you can open it.'))
```

- **Short and simple.** Say a thing in as few words as possible, in every language: a button in one or two, a hint in one short sentence. Leave out
  what one sees anyway, and the whole hint if nobody would miss it. Keep what people have to know before they decide.
- **Whole sentences.** Other languages order words differently, so never build a sentence from pieces
  (`'Delete ' + n + ' notes'`, a word that changes inside a template, text split around an element). Two
  sentences side by side can be two texts.
- **Written out.** The first argument is a plain string, so the check below can find it. `t(on ? 'Turn off' : 'Turn on')`
  is fine.
- **Not when a file loads.** The language isn't known yet and can change later, so constants at the top of a file
  mark their text with `msg('Tasks')` and the place that shows it calls `t(item.label)`. Module manifests do this.
- **Only for showing.** Compare ids, not translated text, and never store a translation as data (tags in a note,
  file markers, keys). Text that becomes a note's content (templates, "Voice note" names) is fine.
- **Dates and numbers** come from `src/format.js` and `num()`, never `toLocaleString([])`, which follows the browser's
  language instead of the app's.
- **Texts that bring their own translations**, like the name of a custom module: `localized(from, 'name')` takes the best of
  `from.name_localized`, else `from.name`. For modules it has been done in `translated()` (`src/modules/custom/info.js`).
- **Server messages** are English. `ApiError` puts them through `serverText()`; list new ones that people can meet in
  `serverTexts.js`.
- **Enter in text fields**: use `isEnter(e)` (`src/keys.js`). Japanese and Chinese are typed with an input method, where Enter
  picks a word and must not submit.

Components needn't listen for a language change: the whole app is drawn again when it changes (`main.jsx`).

## Checks

`npm run i18n` lists text that isn't wrapped, missing or leftover translations, and translations that lost a
`{name}` or a `<tag>`. `npm test` fails on the same things. `npm run i18n -- --write` adds new texts to the language
files, empty, to be filled in; `npm run i18n -- --context` prints every text with the code that shows it.
A name that stays the same in every language goes in `SAME` in `scripts/i18n.mjs`; one line of code can opt out with an
`i18n-ignore` comment.

## Translations

- `locales/<id>.json`: `{ "English": "translation" }`, in the order of the code. `"Open||status"` is "Open" in the context
  "status". A language with plural forms can give an object by `Intl.PluralRules` category:
  `{ "one": "…", "few": "…", "other": "…" }`.
- `GLOSSARY.md`: the words chosen for the app's terms in each language, and the tone. Read it before translating.

## Adding a language

Add it to `languages.js` (tag, its own name, fonts for its script, the Tasks note's title), make `locales/<id>.json` with `{}`
in it, run `npm run i18n -- --write`, fill the file in and add its column to `GLOSSARY.md`. The Settings page, the sign-in page,
browser detection, offline use and the checks follow from the list. The installed app's own name and shortcuts are in `vite.config.js`
(`*_localized`), and the backend's `TASKS_NOTE_TITLES` needs the Tasks note's title.

## Offline

A language's file isn't in the service worker's precache (most people need none, or one). It is cached when it is
first used, and the service worker fetches the new one while it installs an app update (`public/push-sw.js`, from `locales.json`, which
the build writes), so an updated app opens in the right language offline.
