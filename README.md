# ScamShield AI

**Intelligence that protects. Security that empowers.**

ScamShield AI is a multimodal digital fraud detection platform for messages, voice calls and
links. It combines a trained text classifier, an explainable rule engine, Faster-Whisper
transcription, offline URL heuristics and a central risk engine.

> ScamShield provides a **risk assessment**, not a guarantee. It cannot detect every scam. A low
> score means "no strong indicators found", not "safe". Never share an OTP, PIN or password.

---

## What is implemented

| Area | Status |
| --- | --- |
| Public landing site (`/`, `/about`, `/how-it-works`, auth pages) | Working |
| Registration, login, logout, forgot/reset password, password change, account deletion | Working (real backend) |
| Session authentication | HTTP-only cookie + DB session, CSRF double-submit |
| Protected dashboard with real analytics | Working, computed from the user's rows |
| Text scam analysis | TF-IDF + calibrated linear SVM, 20 fraud rules + 1 benign-context rule, risk engine |
| ML training and evaluation | Reproducible scripts, persisted artifact, real metrics |
| Voice scanner | Faster-Whisper on CPU (WAV, MP3, M4A, AAC, OGG, FLAC, WebM, MP4), transcript analysis, temp audio deleted |
| URL scanner | Offline structure analysis, SSRF-safe, bulk URL scanning, no URL fetching |
| Universal, Email, Document & QR scanners | Auto-routing universal scanner, `.eml`/header spoof & SPF/DKIM/DMARC checks, PDF/DOCX/TXT static inspection, OpenCV QR/UPI decoding |
| Multilingual detection | Language identification and scam pattern rules for English, Hindi, Kannada, and Urdu |
| Incident management & notifications | Incident workflow (New -> Investigation -> Confirmed/False Positive -> Resolved/Archived), notes timeline, real-event threat alerts |
| 3D Cyber Command Center & Theme Studio | Interactive R3F 3D topology mapped to real module status + 10 enterprise cyber themes |
| History, filters, search, pagination, delete, bulk delete, CSV export | Working |
| PDF reports | ReportLab, owner/admin only, OTP/PIN/password redaction |
| Admin console | Stats, users, rules, system health, audit logs |
| Threat intelligence and education | Content pages with official reporting guidance |
| PWA & Mobile Ecosystem | Installable PWA (`manifest.json`, `sw.js`, `/offline`, update banner), native Kotlin/Compose Android project (`android/`), Phone OTP + Bearer auth, Devices & Permissions, Gmail/Outlook OAuth, SSE live sync, Demo replay |
| Tests | 58 backend tests (auth, Phone OTP, Bearer, devices, mobile events, integrations, ML, rules, risk, URL, audio, email, document, QR, incidents, notifications, reports) |
| Docker and deployment files | Included |

### Honest limitations

- The password-reset flow generates a one-time token. In development the token is returned to the
  page because **no email provider is configured**. Add SMTP/email delivery before production.
- Account verification is recorded (`is_verified`) and can be set by an admin. Email verification
  delivery is not implemented.
- The classifier is trained on the public **UCI SMS Spam Collection** plus a small, hand-written
  Indian demonstration set. It does not represent every Indian financial scam. See the model card.
- URL reputation providers are optional and disabled by default. No external API is called.
- The rate limiter is in-process. Use Redis or a gateway in a multi-instance deployment.
- Voice transcription accuracy depends on audio quality and language. It is not speaker
  verification or emotion detection.
- The first Whisper transcription downloads the model and needs network access.

---

## Quick start (Windows, PowerShell or Git Bash)

Requirements: Python 3.11+, Node.js 20+, ~4 GB free RAM. A CPU is enough.

```bash
# 1. Backend
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt
copy .env.example .env        # then edit values
.venv/Scripts/python.exe -m ml.training.train_model
.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

```bash
# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. API docs: <http://127.0.0.1:8000/docs>.

A local `backend/.env` is included with demo values. It creates the administrator
`admin@example.com` / `ChangeMe-Admin-2026` on startup **only when `DEBUG=true`**.
Change or remove these before deployment. You can also run:

```bash
cd backend
.venv/Scripts/python.exe -m scripts.seed_admin --email you@example.com --password "Strong-Pass-2026"
```

### macOS / Linux

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m ml.training.train_model
uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend && npm install && npm run dev
```

The Next.js dev server proxies `/api/*` to `http://127.0.0.1:8000`, so cookies stay first-party
and no CORS configuration is needed for local use.

---

## Repository layout

```
scamshield-ai/
├── frontend/               Next.js 15 App Router, TypeScript, Tailwind, Recharts, R3F
│   ├── app/                Routes: marketing, auth, dashboard, admin
│   ├── components/         ui/, dashboard/, auth/, landing/, providers/
│   ├── lib/                API client, utils, demo samples
│   └── types/              Shared TypeScript types
├── backend/
│   ├── app/
│   │   ├── api/v1/routes/  auth, analyze, history, dashboard, intel, admin, health
│   │   ├── core/           config, security, logging, rate limiting
│   │   ├── database/       engine, session, init
│   │   ├── middleware/     request ID, CSRF, rate limiting, security headers
│   │   ├── models/         users, sessions, analyses, indicators, rules, audit
│   │   ├── schemas/        Pydantic request/response models
│   │   ├── services/       auth, analysis, rules, risk_engine, url, audio, reports, stats
│   │   └── main.py
│   ├── ml/
│   │   ├── datasets/       sms.tsv (UCI) + curated_indian_scams.csv
│   │   ├── training/       prepare_dataset.py, train_model.py, evaluate_model.py
│   │   ├── inference/      preprocessing.py, predict.py
│   │   ├── artifacts/      text_scam_pipeline.joblib, model_metadata.json
│   │   └── evaluation/     latest_evaluation.json
│   ├── tests/              48 pytest tests
│   ├── alembic/            migration environment
│   └── scripts/            smoke, seed_admin, test_audio
├── docs/                   ARCHITECTURE, MODEL_CARD, SECURITY, DEPLOYMENT
├── docker/                 backend.Dockerfile, frontend.Dockerfile
├── docker-compose.yml
└── README.md
```

---

## Machine learning

Dataset preparation:

```bash
cd backend
.venv/Scripts/python.exe -m ml.training.prepare_dataset
```

Training performs stratified 70/15/15 splits, selection on validation, then one final test
evaluation. The curated Indian rows are duplicated **in the training set only** to give the small
domain set more influence without leaking into validation or test.

```bash
.venv/Scripts/python.exe -m ml.training.train_model
.venv/Scripts/python.exe -m ml.training.evaluate_model
```

Latest trained artifact in this repository (seed 42):

| Metric | Value |
| --- | --- |
| Algorithm | TF-IDF (word + char) + calibrated Linear SVM |
| Accuracy | 0.9860 |
| Precision (scam) | 0.9700 |
| Recall (scam) | 0.9238 |
| F1 (scam) | 0.9463 |
| False-positive rate | 0.44% |
| False-negative rate | 7.62% |
| Test rows | 788 (after deduplication) |

Metrics are re-generated by the scripts and stored in `backend/ml/artifacts/model_metadata.json`.
If the artifact is missing, the API does **not** fake a result: analysis runs with rules only and
says so in the limitations.

---

## Risk engine

`backend/app/services/risk_engine.py` combines available signals:

- calibrated model score (weight 0.5),
- rule evidence through a probabilistic-OR of rule weights (weight 0.5),
- URL structure for URL/text analyses (weight 0.55),
- corroboration boost when independent signals agree,
- critical-rule floor, multiple-high floor, and a cap for a single weak match.

Missing components are renormalised instead of being scored as zero. Bands:

| Score | Band |
| --- | --- |
| 0–24 | LOW |
| 25–49 | MEDIUM |
| 50–74 | HIGH |
| 75–100 | CRITICAL |

The model's calibrated confidence is stored and shown **separately**. It is not described as a
probability of financial loss.

---

## API

Base path: `/api/v1`. Interactive docs: `/docs` (OpenAPI at `/openapi.json`).

```
GET    /health
GET    /auth/csrf
POST   /auth/register            POST /auth/login             POST /auth/logout
GET    /auth/me                  POST /auth/forgot-password   POST /auth/reset-password
POST   /auth/change-password     DELETE /auth/account
POST /analyze/text             POST /analyze/audio          POST /analyze/url
POST /analyze/email            POST /analyze/email-file     POST /analyze/document
POST /analyze/qr               POST /analyze/batch-text     POST /analyze/bulk-url
POST /analyze/universal
GET  /history                  GET  /history/export.csv     GET  /history/{id}
DELETE /history/{id}           POST /history/bulk-delete    GET  /history/{id}/report.pdf
GET  /incidents                POST /incidents              GET  /incidents/{id}
PATCH /incidents/{id}          POST /incidents/{id}/notes
GET  /notifications            PATCH /notifications/{id}/read POST /notifications/read-all
GET    /dashboard/stats?range=7d|30d|90d|all
GET    /intel/categories
GET    /admin/stats              GET /admin/users             PATCH /admin/users/{id}
GET    /admin/system-health      GET /admin/rules             PATCH /admin/rules/{id}
GET    /admin/audit-logs
```

State-changing requests need the `X-CSRF-Token` header when a session exists. The browser reads
the readable `scamshield_csrf` cookie; the session cookie is HTTP-only.

---

## Security

- Argon2id password hashing; no plaintext passwords or tokens in storage.
- Opaque session tokens hashed (SHA-256) in the `sessions` table; HTTP-only, SameSite=Lax cookie.
- CSRF double-submit, strict CORS, security headers, request IDs and structured logs.
- Pydantic validation, SQLAlchemy parameterisation, upload extension + signature checks, size and
  duration limits, and temp-file cleanup.
- Per-user authorization on every history/report endpoint; admin role enforced server-side.
- Audit logs record metadata only (no messages, OTPs, PINs or tokens).
- SSRF safety: submitted URLs are parsed but never fetched.

See [docs/SECURITY.md](docs/SECURITY.md) for the threat model and production checklist.

---

## Tests

```bash
cd backend
.venv/Scripts/python.exe -m pytest tests -q
```

The suite covers registration/login/session/CSRF, authorization, account deletion, text and URL
analysis, history isolation and bulk delete, PDF reports, admin permissions, rule updates, negative
test cases (empty/oversized input, invalid audio), ML prediction, rule negation/quoted samples and
the risk engine.

```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## Docker

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

- Frontend: <http://localhost:3000>
- Backend: <http://localhost:8000/docs>
- PostgreSQL 16 with a named volume.
- Build the model before starting, or run training inside the backend container:
  `docker compose run --rm backend python -m ml.training.train_model`

The compose file is a local/demo configuration. Read [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
before exposing it to the internet.

---

## Demonstration flow (hackathon)

1. **Fake KYC message** — open Text Scanner, load “Fake KYC + suspension”, analyse. Show the
   CRITICAL/HIGH score, BANK-KYC-003 and BANK-SUSPEND-004 evidence, highlighted spans, model
   confidence and the PDF report.
2. **Synthetic scam call** — open Voice Scanner, click “Load demo call”, accept consent and analyse.
   Show the transcript, language, suspicious phrases and risk report. The audio is a synthetic
   recording and the result is labelled as demo data.
3. **Suspicious URL** — open URL Scanner, load “Lookalike bank domain”, analyse. Show the host,
   registered domain, lookalike/TLD/path evidence and the SSRF note.
4. **Admin** — sign in as the seeded admin. Show real counts, users, rule weights, system health and
   audit logs. Message contents are absent from admin analytics.

Sample buttons mark results with **Demonstration data**. No fake live statistics are shown.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | dev value | Change in production |
| `DATABASE_URL` | `sqlite:///./data/scamshield.db` | PostgreSQL-ready |
| `DEBUG` | `true` | Dev reset tokens, seeded admin |
| `CORS_ORIGINS` | localhost:3000 | JSON list |
| `SESSION_EXPIRE_DAYS` | 7 | Session lifetime |
| `COOKIE_SECURE` | false | Set true behind HTTPS |
| `WHISPER_ENABLED` | true | Disable audio transcription if needed |
| `WHISPER_MODEL_SIZE` | tiny | `tiny`, `base`, `small`, … |
| `MAX_AUDIO_MB` / `MAX_AUDIO_SECONDS` | 25 / 300 | Upload limits |
| `MAX_TEXT_CHARS` / `MAX_URL_CHARS` | 5000 / 2048 | Input limits |
| `RATE_LIMIT_*` | 10/30/8 per minute | Auth / analysis / upload |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | demo values | Startup admin seed in debug |

---

## License and data

The UCI SMS Spam Collection is a public benchmark. The curated Indian examples were written for
this project and are demonstration data, not real customer messages. Do not commit private
datasets, `.env` files or real call recordings.
