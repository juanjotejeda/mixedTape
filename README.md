# mixedTape

Send a song to a friend. Pick one song from a pile of cassettes, dress up the case, write a note, and share the link.

- What we're building: [docs/prd.md](docs/prd.md)
- The clickable prototype: [prototype/pile.html](prototype/pile.html) (open it with any static server)

## Layout

| Folder | What |
|---|---|
| `apps/web` | The web app (React + Vite) |
| `apps/server` | The server (Fastify). Serves the API under `/api` and the built web app |
| `packages/shared` | Rules shared by both, e.g. what a valid tape is |

## Run it

```bash
npm install
npm run dev        # web on :5173, server on :3000
npm test
npm run build && npm start   # production mode on :3000
```

Database: set `DATABASE_URL` (see `.env.example`); migrations run on start. After changing `apps/server/src/db/schema.ts`, run `npm run db:generate`.

## Rules

- No secrets in this repo, it is public. Keys go in Railway variables.
- Audius content (titles, artwork, audio) is never stored or copied; tapes keep the track id only.
