# Seashell Play (Google auth / Android + shared backend)

## Deploy policy
- If the backend builds/passes checks, deploy automatically without asking: `node scripts/deploy-api-vps.mjs` → `root@193.41.4.206:/root/seashell-server-new`, PM2 process `seashell-api`, health: `https://api.sishel.ru/api/health`.
- This machine cannot reach the VPS: AmneziaVPN drops traffic to the Aeza IP / RU ranges — SSH and HTTPS both time out. Always hand deploys off to the user's second machine instead of retrying: push the commits, then on the second machine `git pull` + run the deploy script. Same applies to password rotation and any SSH work.
- The VPN is never turned off — do not suggest disabling it as a workaround.
- Both dev machines may lose VPS access entirely. Working paths, in order of preference:
  1. GitHub Actions: `.github/workflows/deploy-api.yml` (manual `workflow_dispatch`, needs repo secret `VPS_SSH_PASSWORD`) — GitHub runners reach the VPS fine.
  2. Aeza panel → VNC console (my.aeza.net, works from phone over mobile data): the repo is public, so the server can `git pull` sources itself; pre-built artifacts are published on the `deploy-artifacts` branch (`raw.githubusercontent.com` needs no auth).
- The web frontend of this project is NOT the Telegram Mini App — do not deploy it to front.sishel.ru (that is served from `seashell_tg_clean`).
- Android builds go through `npm run build:android` + Android Studio.

## Verification
- `npm test` for server tests (needs Docker/Postgres for some suites; DB-dependent tests may skip).
- Lint changed files with `npx eslint <files>` — pre-existing lint debt lives in untouched `src/` files.
- `node scripts/check-locales.mjs` — locale coverage guard (modules, prompts, TTS/STT, reader dst).

## Locales policy
- English (`en`) is the primary development target. New UI i18n keys go into `src/i18n/messages/en.js` (optionally `ru.js`) only — `translate()` falls back to English for every other locale, so do NOT touch the other 9 locale files for routine English work.
- Non-English learning locales are frozen: don't edit `src/modules/<code>/` or `server/prompts/targets/<code>/` unless fixing a reported bug in that locale.
