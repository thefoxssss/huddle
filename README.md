# Huddle

Our own chat app: servers, text channels, DMs, voice/video calls, screen sharing, file uploads, and a saved-GIF library.

- `public/` — the app (served at `/app`) and the invite/download page (`/`)
- `src/index.js` — the server: a Cloudflare Worker + one SQLite Durable Object (accounts, messages, files, realtime WebSockets, call signaling)

## Deploy
Cloudflare dashboard → Workers & Pages → Create → Import a repository → this repo → Deploy. Every push to `main` redeploys.

Optional variables (Worker → Settings → Variables): `GIPHY_KEY` (GIF search), `SIGNUP_CODE` (require a code to sign up), `TURN_URL`/`TURN_USER`/`TURN_PASS` (relay for strict networks), `DOWNLOAD_URL` (override the Windows download link).

## Local
`npm install && npm run dev` → http://localhost:8787
