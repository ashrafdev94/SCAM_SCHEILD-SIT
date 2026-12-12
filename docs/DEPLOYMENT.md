# Deployment

## Local development

```bash
# backend
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt
.venv/Scripts/python.exe -m ml.training.train_model
.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000

# frontend
cd frontend
npm install
npm run dev
```

The frontend proxies `/api/*` to `http://127.0.0.1:8000` using `BACKEND_URL`.

## Docker Compose (demo stack)

```bash
cp backend/.env.example backend/.env   # for local reference only
docker compose up --build
```

- Frontend: <http://localhost:3000>
- API docs: <http://localhost:8000/docs>
- PostgreSQL data persists in the `postgres_data` volume.
- Model artifacts live in `model_data`. Train inside the container:

```bash
docker compose run --rm backend python -m ml.training.train_model
```

For a non-debug admin, set `DEBUG=true` with `ADMIN_EMAIL`/`ADMIN_PASSWORD` for the first start, or
run the seed script:

```bash
docker compose run --rm backend python -m scripts.seed_admin \
  --email admin@example.com --password "Strong-Pass-2026"
```

## PostgreSQL and migrations

Set:

```
DATABASE_URL=postgresql+psycopg2://user:password@host:5432/scamshield
```

Apply migrations:

```bash
alembic upgrade head
```

Alembic is configured in `backend/alembic.ini`; `env.py` reads `DATABASE_URL` from the app settings.
The app also calls `create_all` at startup for local convenience. In production, prefer migrations
and disable automatic schema creation if you enforce a strict migration process.

## HTTPS and reverse proxy

Run the frontend and backend behind one origin, for example:

```
https://scamshield.example.com/        → Next.js :3000
https://scamshield.example.com/api/*   → FastAPI :8000
```

Set `COOKIE_SECURE=true`, `DEBUG=false`, a strong `SECRET_KEY`, and restrict CORS to the public
origin. The session cookie is `SameSite=Lax`; a same-origin proxy keeps it first-party.

Example nginx location:

```
location /api/ {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 30m;
}
```

## Background audio work

Whisper runs in a request thread with a timeout. For production traffic, move transcription to a
queue worker and keep the API as a job submitter. This avoids tying up web workers and makes retries
and limits easier.

## Model deployment

- The artifact (`ml/artifacts/text_scam_pipeline.joblib`) is loaded once per process.
- Retrain offline and replace the artifact, then update the metadata file. The app registers the
  model version at startup.
- Keep the scikit-learn version aligned with the training environment. Re-train when upgrading.
- The first Whisper transcription downloads the model. Pre-download it into the image/volume for
  offline deployments.

## Backups and monitoring

- Back up PostgreSQL daily and test restore.
- Back up model artifacts and datasets together with the training metadata.
- Monitor `/api/v1/health`, HTTP 5xx, auth failures, analysis latency and disk use.
- Add error tracking (Sentry or similar) and structured log shipping.
- Rate limits and request sizes should also be enforced at the proxy.

## Environment variables

See the table in the root README. Never commit `.env` files. The included `backend/.env` is local
demo configuration and must be replaced.
