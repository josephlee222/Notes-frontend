# Cloud Notepad (frontend)

A Markdown notepad that feels like a native Android app. Built with React (Vite) and MUI, in grey with amber accents.

- Installable PWA that works offline. Notes are stored on the device in IndexedDB and sync with the API when online.
- Markdown editing with a formatting toolbar and preview (GitHub-flavoured: tables, checklists).
- Image upload by button, paste or drag and drop. Viewed images are cached for offline use.
- Sign in and sign up, profile and password change, light/dark/system theme.
- Admin mode: list, create, disable, promote, reset passwords and delete users.

Backend: [Notes-backend](https://github.com/josephlee222/Notes-backend).

## Development

```bash
npm install
VITE_API_BASE_URL=http://localhost:5000 npm run dev
```

`VITE_API_BASE_URL` is read at build time and defaults to `https://notes-api.cat2.link`.

## Deploy

The `Dockerfile` builds the app and serves it with nginx on port 80. Pass `VITE_API_BASE_URL` as a build argument to point at another API. It is deployed on Coolify at https://notes.cat2.link.
