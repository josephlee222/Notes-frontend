# Cloud Notepad (frontend)

A self-hostable Markdown notepad that feels like a native Android app. Built with React (Vite) and MUI.

- Common markdown features for notes (Formatting, LeTaX, Mermaid)
- Note labels, reminders, tasks with calendar view (for checklists), templates, locked with encryption notes
- User management and upload limits
- Live collaboration with other users (Google Doc style)
- MCP to connect to your preferred GPTs/agents
- PWA installable for offline use except for extensions
- Toggleable features (Enable/Disable features)
- Appearance settings: accent colour, tinted and black backgrounds, fonts, text size and line spacing, synced across devices
- Extendable with custom modules using the mini SDK (Can be human or AI created/Several examples available in this repo)

Backend: [Notes-backend](https://github.com/josephlee222/Notes-backend).

## Screenshots
Click to enlarge image

### Main App
<img width="320" height="200" alt="Main notes menu" src="https://github.com/user-attachments/assets/bd4bc4ec-3f4b-4dcc-8c04-990b28b7ccef" />
<img width="320" height="200" alt="Note" src="https://github.com/user-attachments/assets/d2b5f4e7-3a93-4408-9faf-4e148a82fb9a" />
<img width="320" height="200" alt="Note with reminder" src="https://github.com/user-attachments/assets/43e79aba-0bdd-4543-a4dc-6dc26a984bf9" />
<img width="320" height="200" alt="Tasks" src="https://github.com/user-attachments/assets/504cecfe-4a33-484d-a415-eade11111717" />
<img width="320" height="200" alt="Admin Dashboard" src="https://github.com/user-attachments/assets/08fdee4a-59a7-417a-bef7-2c7c33bafe5d" />
<img width="320" height="200" alt="Features toggles and custom modules" src="https://github.com/user-attachments/assets/28b5f81d-9537-4f6e-9416-8523dcfba837" />
<img width="320" height="200" alt="MCP connect" src="https://github.com/user-attachments/assets/d78eb8bd-9a38-4547-88df-3800de2064d3" />


### Custom Modules

#### Tables & Charts module inside a note  
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/d8be1d7c-86c9-4aca-bcd1-78413c97609c" />

#### Flashcards  
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/8feb70c8-dc06-475b-96c3-a4742b5ca0db" />
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/0127aca4-ea07-4c7a-ab04-343d4ac5aef2" />
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/be343132-17be-4d47-9116-4a5fb86bcc23" />

#### Mood Garden and Sticker Board Module  
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/e5cea504-7612-436e-879d-b96aed66de8a" />
<img width="320" height="200" alt="image" src="https://github.com/user-attachments/assets/59292735-1908-408a-a65a-d96d1fd004b9" />


## Development

```bash
npm install
VITE_API_BASE_URL=http://localhost:5000 npm run dev
```

`VITE_API_BASE_URL` is read at build time and defaults to `https://notes-api.cat2.link`.

Before a change goes in: `npm test`, `npm run lint`, and `npm run build && npm run size`, which keeps what a first visit downloads within its budget (`scripts/perf/`).

Where more is written down:

- `src/i18n/README.md`: the app is in English, Japanese and Chinese (Simplified and Traditional). `npm run i18n` says which texts have no translation yet, and `src/i18n/GLOSSARY.md` which words to use.
- `src/modules/README.md`: the features that can be switched off (Tasks, Graph, Reminders...), and how to add one.
- `module-sdk/README.md`: custom modules, which an admin installs as a zip under Admin › Features. They run in frames of their own, apart from the app.
- `index.html` has a small script that runs before the app: it sets the theme, colours and text size of the first frame (from `notes.look`, which `src/paint.js` keeps) and asks for the sign-in page early. The Content-Security-Policy in `nginx.conf` lets it run by its hash, and `npm test` gives the new one when it changes.

### Appearance

Settings › Appearance (`/settings?page=appearance`). What is chosen lives in `src/appearance.js`, and for the account on the server. The later change wins, and only touches the settings that it is about.

| | Kept |
| --- | --- |
| Accent colour, tinted background, black background, fonts, line spacing | Account (on the device alone with sync off) |
| Theme, text size, the sync switch | Device |

- **Colours:** `src/palette.js` makes every colour of the app from one accent, with enough contrast for text in light, dark and black. Take colours from the theme (`primary.main`, `theme.look`), never as a hex code. A new preset is a line in `ACCENTS`, and its name in `COLOR_NAMES` (`src/labels.js`).
- **Fonts:** a new one takes a package from `@fontsource`, a line in `src/fonts/list.js` and one in `src/fonts/load.js`, then `python3 scripts/fontNames.py`. A font is downloaded when it is chosen, and works offline from then on. The build puts the licences of all fonts into `font-licences.txt`.
- **Text size:** sizes are in `rem` or from the theme, so that they follow the setting. What is made of pixels asks `src/textScale.js`.
- **Notes:** text of a note uses `NOTE_FONT` and `leading()` from `src/noteText.js`.
- **Installed app:** nginx answers `/manifest-<colour>.webmanifest` with the page's colour, for the start screen and status bar on Android.

## Deploy

The `Dockerfile` builds the app and serves it with nginx on port 80. Pass `VITE_API_BASE_URL` as a build argument to point at another API. It is deployed on Coolify at https://notes.cat2.link.

nginx also passes `/api/` on to the API. It takes in each request completely before the API sees it, so a visitor with a slow connection never keeps the API waiting.
