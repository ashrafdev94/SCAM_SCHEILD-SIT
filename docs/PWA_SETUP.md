# Progressive Web App (PWA) Architecture

## Implemented Files
- `frontend/public/manifest.json` — Web app manifest (`display: "standalone"`, `start_url: "/dashboard"`, shortcuts, 192px/512px/maskable icons).
- `frontend/public/icons/` — `icon-192.png`, `icon-512.png`, `icon-maskable.png`.
- `frontend/public/sw.js` — Service worker (`scamshield-static-v2`).
- `frontend/app/offline/page.tsx` — Dedicated offline fallback page.
- `frontend/components/providers/pwa-provider.tsx` — Install prompt capture, online/offline detection, and update notification banner (`"New ScamShield AI update available."` with **Update Now** and **Later**).

## Security & Caching Rules
- `sw.js` **never** caches `/api/*` responses, auth cookies, or private user data.
- Static assets (`/_next/static/*`, `/icons/*`, `/manifest.json`) use cache-first with safe cache invalidation on `CACHE_VERSION` bump.
- Navigation requests use network-first with `/offline` fallback when offline.
