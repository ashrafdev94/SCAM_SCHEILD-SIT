# ScamShield AI - Project Context

## Project Overview

**ScamShield AI** is a multimodal digital fraud detection platform designed to detect scams in messages, voice calls, and links. It combines machine learning, explainable rules, and heuristic analysis to provide risk assessments.

## Architecture

### Backend (Python/FastAPI)

The backend is organized as follows:

- **`app/main.py`** - FastAPI application entry point with lifespan management, middleware, and routing
- **`app/core/`** - Core utilities: config, security, logging, rate limiting, time
- **`app/database/`** - SQLAlchemy database setup, session management, init scripts
- **`app/models/`** - SQLAlchemy models: users, sessions, analyses, rules, audit logs
- **`app/schemas/`** - Pydantic request/response models
- **`app/api/v1/routes/`** - API route handlers:
  - `auth.py` - Authentication (register, login, logout, password reset)
  - `analyze.py` - Text, URL, and audio analysis endpoints
  - `dashboard.py` - User analytics and statistics
  - `history.py` - Analysis history CRUD operations
  - `admin.py` - Admin console endpoints
  - `health.py` - System health checks
  - `intel.py` - Threat intelligence content
- **`app/services/`** - Business logic:
  - `analysis_service.py` - Orchestrates ML + rules + email/doc/QR/language + notifications, persists results
  - `email_scanner.py` - `.eml` & header spoof/SPF/DKIM/DMARC/attachment inspection
  - `document_scanner.py` - Static PDF/DOCX/TXT extraction & macro/JS checks
  - `qr_scanner.py` - Local OpenCV QR & UPI payload decoding
  - `language_service.py` - Offline EN/HI/KN/UR language identification
  - `notification_service.py` - Real-event threat and incident notifications
  - `rules.py` - Configurable threat detection rules (regex-based, 24 rules)
  - `risk_engine.py` - Combines signals into risk scores with bands
  - `url_scanner.py` - Offline URL structure analysis (no fetching)
  - `audio_service.py` - Faster-Whisper transcription with timestamped segments
  - `auth_service.py` - User authentication logic
  - `audit_service.py` - Audit logging
- **`app/middleware/`** - Request middleware: CSRF protection, rate limiting, request IDs

### Machine Learning (Python/Scikit-learn)

- **`ml/artifacts/`** - Trained model artifacts:
  - `text_scam_pipeline.joblib` - TF-IDF + Linear SVM pipeline
  - `model_metadata.json` - Model metrics and configuration
- **`ml/training/`** - Training scripts:
  - `prepare_dataset.py` - Dataset preparation
  - `train_model.py` - Model training
  - `evaluate_model.py` - Model evaluation
- **`ml/inference/`** - Inference code:
  - `predict.py` - Thread-safe prediction with TextScamPredictor class
  - `preprocessing.py` - Text cleaning, URL extraction, fingerprinting

### Frontend (Next.js 15/TypeScript)

- **`app/`** - App Router pages:
  - `page.tsx`, `about/page.tsx`, `how-it-works/page.tsx` - Marketing pages
  - `login/page.tsx`, `register/page.tsx` - Auth pages
  - `dashboard/page.tsx` - Main dashboard with analytics
  - `dashboard/text-scanner/page.tsx` - Text analysis UI
  - `dashboard/voice-scanner/page.tsx` - Audio transcription UI
  - `dashboard/url-scanner/page.tsx` - URL analysis UI
  - `admin/page.tsx` - Admin console
- **`components/`** - Reusable components for UI

## Detection Mechanisms

### 1. Text Scam Detection

**Machine Learning Model:**
- Algorithm: TF-IDF (word + character n-grams) + calibrated Linear SVM
- Training data: UCI SMS Spam Collection + curated Indian scam examples
- Test accuracy: 98.6%, F1 (scam): 94.6%, Precision: 97.0%, Recall: 92.4%

**Rule Engine:**
- 21 configurable detection rules covering:
  - OTP sharing requests (critical)
  - Banking impersonation/KYC fraud
  - Account suspension threats
  - UPI payment fraud
  - Payment urgency/deception
  - Fake rewards/lottery scams
  - Remote access fraud
  - Government impersonation
  - Investment/job/courier frauds
  - Suspicious link patterns
- Negation handling: "Never share your OTP" suppresses the OTP-Share rule
- Sample quote masking: Quoted examples like "Example: 'Share OTP'" are masked

### 2. URL Scanner (Offline Heuristics)

Never fetches URLs - only structural analysis:
- IP address hosts
- Punycode/IDN homograph detection
- Shortener domains (bit.ly, t.co, etc.)
- Suspicious TLDs (.xyz, .top, .club, .online)
- Lookalike domains (sbi-kyc-verify.top vs sbi.co.in)
- Sensitive path keywords (login, verify, kyc, otp, pay)
- Executable downloads (.apk, .exe, .msi)
- Heavy URL encoding

### 3. Voice/Recording Analysis

- Faster-Whisper transcription on CPU
- Transcript analyzed through same ML + rules pipeline
- Language detection and confidence
- Audio file is temporary, deleted after processing

### 4. Risk Engine

Combines multiple signals:
- ML probability (weight 0.5)
- Rule evidence via probabilistic OR (weight 0.5)
- URL structure analysis (weight 0.55)
- Corroboration boost when independent signals agree
- Critical rule floor (75.0), multiple-high floor (60.0)
- Single weak match cap (48.0 maximum)

Risk Bands:
- 0-24: LOW
- 25-49: MEDIUM
- 50-74: HIGH
- 75-100: CRITICAL

## API Endpoints

```
GET    /health
GET    /auth/csrf
POST   /auth/register
POST   /auth/login
POST   /auth/logout
GET    /auth/me
POST   /auth/forgot-password
POST   /auth/reset-password
POST   /auth/change-password
DELETE /auth/account
POST   /analyze/text
POST   /analyze/audio
POST   /analyze/url
GET    /history
GET    /history/{id}
DELETE /history/{id}
POST   /history/bulk-delete
GET    /history/{id}/report.pdf
GET    /dashboard/stats?range=7d|30d|90d|all
GET    /intel/categories
GET    /admin/stats
GET    /admin/users
PATCH  /admin/users/{id}
GET    /admin/system-health
GET    /admin/rules
PATCH  /admin/rules/{id}
GET    /admin/audit-logs
```

## Database Models

- **User** - id, email, hashed_password, is_verified, created_at
- **Session** - id, user_id, token_hash, expires_at, created_at
- **Analysis** - id, user_id, analysis_type, content, transcript, classification, risk_level, risk_score, model_confidence, category, explanation, recommendations, model_version, meta
- **ThreatIndicator** - id, analysis_id, rule_id, indicator_type, evidence, severity, explanation, start_index, end_index
- **DetectionRule** - rule_id, name, enabled, weight, patterns (JSON), description
- **Incident / IncidentNote** - id, public_id, user_id, analysis_id, assigned_to_id, title, severity, status, notes timeline
- **Notification** - id, public_id, user_id, title, message, severity, category, link, is_read
- **AuditLog** - id, user_id, action, metadata (JSON), timestamp

## Configuration

Environment variables (from `.env`):
- `DEBUG` - Debug mode (seed admin, return reset tokens)
- `SECRET_KEY` - JWT/CSRF secret
- `DATABASE_URL` - SQLite/PostgreSQL connection string
- `CORS_ORIGINS` - Allowed origins
- `SESSION_EXPIRE_DAYS` - Session lifetime
- `COOKIE_SECURE` - HttpOnly cookie security
- `WHISPER_ENABLED` - Enable/disable transcription
- `WHISPER_MODEL_SIZE` - tiny/base/small/medium/large
- `MAX_AUDIO_MB` / `MAX_AUDIO_SECONDS` - Upload limits
- `MAX_TEXT_CHARS` / `MAX_URL_CHARS` - Input limits
- `RATE_LIMIT_*` - Rate limiting per minute

## Testing

- 58 backend tests covering auth, Phone OTP, Bearer tokens, authorization, ML inference, rules, risk engine, URL/email/document/QR/audio scanning, devices, mobile events, integrations, incidents, notifications, reports
- Tests in `backend/tests/`
- Run: `cd backend && python -m pytest tests -q`

## Running the Project

### Backend
```bash
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt  # Windows
# or: source .venv/bin/activate && pip install -r requirements.txt  # Linux/macOS
cp .env.example .env
# Train the ML model (creates artifacts)
.venv/Scripts/python -m ml.training.train_model
# Start the server
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

The Next.js dev server proxies `/api/*` to `http://localhost:8000`.

## Known Issues / Potential Improvements

1. **Demo admin seeding**: The `.env` has `DEBUG=true` and default admin credentials - security risk in production
2. **In-process rate limiter**: Not suitable for multi-instance deployments
3. **Email provider not configured**: Password reset tokens returned to frontend
4. **Small curated dataset**: Only 113 Indian scam examples used for training
5. **URL reputation providers**: Optional and disabled by default (no external API calls)
6. **Audio quality dependency**: Whisper accuracy varies with recording quality and language