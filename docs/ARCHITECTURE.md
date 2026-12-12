# Architecture

## Request flow

```
Browser (Next.js App Router)
  │  same-origin fetch /api/v1/*  (Next rewrite proxy in development)
  ▼
FastAPI (/api/v1)
  │  middleware: request id → rate limit → CSRF → CORS
  │  dependencies: session cookie → user → role check
  ▼
Services
  ├── auth_service        Argon2id, sessions, reset tokens
  ├── analysis_service    orchestrates ML + rules + URL + persistence
  ├── rules               regex rule engine, DB overrides, negation guards
  ├── risk_engine         weighted scoring, bands, explanations
  ├── url_scanner         offline structure heuristics
  ├── audio_service       validation, Faster-Whisper, cleanup
  ├── report_service      ReportLab PDF
  └── stats_service       user and admin aggregates
  ▼
SQLAlchemy → SQLite (dev) / PostgreSQL (prod)
```

The backend never talks to a paid LLM. It loads one persisted scikit-learn pipeline at startup on
first use. If the artifact is missing, the text analysis path continues with rules only and returns
an explicit limitation.

## Frontend structure

- `app/` route trees: marketing, `(auth)` pages (as plain routes), `/dashboard`, `/admin`.
- `components/dashboard/shell.tsx` renders the sidebar and top bar and guards the route on the
  client. Every API call is still authorized again on the server.
- `components/dashboard/analysis-result.tsx` is shared by text, voice, URL and history detail.
- `components/ui/*` are shadcn-style primitives (Cva + Radix Slot) instead of a pre-built template.
- `lib/api.ts` is the only place that talks to the API. It adds the CSRF header and sends cookies.
- Recharts draws the dashboard charts from real API data. The landing page 3D shield loads with a
  dynamic import, only on desktop and only when reduced motion is off.

## Data model

| Table | Purpose |
| --- | --- |
| `users` | Identity, Argon2id hash, role, status |
| `sessions` | Hashed opaque tokens, expiry, last seen |
| `password_reset_tokens` | Hashed, single-use, 30-minute expiry |
| `analyses` | One row per scan; content/transcript, score, category, recommendations, metadata |
| `threat_indicators` | Rule evidence with optional character span for highlighting |
| `scam_categories` | Category catalogue |
| `detection_rules` | Runtime overrides (enabled, weight, patterns) |
| `model_versions` | Training metadata registered at startup |
| `audit_logs` | Security events, metadata only |

Indexes cover user/date, user/type, risk level, session token hash and analysis public IDs.
Foreign keys use `ON DELETE CASCADE` where appropriate.

## Analysis pipeline

1. **Validate** length, MIME, extension and magic bytes.
2. **Normalise** Unicode, mask sample quotes, detect negations.
3. **ML** TF-IDF word + char features → calibrated Linear SVM → probability.
4. **Rules** 21 rules across 12 fraud categories. Every rule has an ID, severity, weight,
   explanation, action and evidence spans.
5. **Risk** renormalise available components, blend, apply corroboration and floors, choose band.
6. **Persist** analysis + indicators; write an audit-safe record (no secrets).
7. **Explain** category, evidence, actions, model version and limitations.

## Audio pipeline

Upload → signature/size check → temp file → Faster-Whisper (CPU, int8) in a worker thread →
timeout guard → delete temp file → transcript into the text pipeline → store transcript only.

## URL pipeline

Parse → scheme/host/IDNA checks → registered domain → evidence collection (IP, punycode,
shortener, TLD, lookalike, hyphen count, path words, executable, parameters, encoding) →
probabilistic score. No DNS lookup, no page fetch, reputation provider is optional.

## Scaling notes

- SQLite is fine for a single-node demo. PostgreSQL + Alembic is the production path.
- Move rate limiting to Redis for multiple workers.
- Audio transcription is CPU bound. Add a queue (Celery/RQ) for concurrency limits and stronger
  timeouts.
- Serve the frontend and API behind one origin (reverse proxy) so cookies stay first-party and CORS
  can be strict.
