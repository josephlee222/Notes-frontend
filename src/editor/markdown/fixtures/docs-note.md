Back to [[Backend docs: index]]

![frontend-share-comments](https://notes-api.cat2.link/uploads/2aa87ba7-0c7c-43d1-9149-67e4e1961a7d.webp)
*Share dialog (phone) and the comments panel (desktop).*

Defined in `app/config.py`. Names and defaults only; secret values live in Coolify.

## Core
| Variable | Default | Notes |
|---|---|---|
| `SECRET_KEY` / `JWT_SECRET_KEY` | random | **Must** be set in production |
| `DATA_DIR` | `/data` | SQLite, uploads, backups |

## Run locally
```bash
npm ci
VITE_API_BASE_URL=http://localhost:5000 npm run build
npx vite preview --port 4173
```
Without `VITE_API_BASE_URL` the build talks to production.

### Endpoints
1. Edit `app/models.py`.
2. `flask db migrate -m "describe change"`
3. Check the script, then `flask db upgrade`.

- API: https://notes-api.cat2.link
- MCP: <https://notes-mcp.cat2.link/mcp>
- Web app: [notes.cat2.link](https://notes.cat2.link "Notes")

> **Note:** offline edits are merged three ways.
> See [[Backend: Offline edits and three-way merge|merging]].

---

Footnote test[^1] and <kbd>Ctrl</kbd>+<kbd>S</kbd>.

[^1]: The footnote text.
