# Security and privacy

## Authentication and sessions

- Passwords: Argon2id (time cost 2, 64 MB, parallelism 2). No plaintext storage. Rehash on login
  when parameters change.
- Password policy: at least 10 characters, three of four character classes, common-password and
  repeat checks. The same validator runs on the server.
- Sessions: 48-byte random token, only its SHA-256 hash is stored. HTTP-only, SameSite=Lax cookie,
  seven-day expiry, server-side revocation on logout, password reset and account deletion.
- CSRF: double-submit. The readable `scamshield_csrf` cookie must equal the `X-CSRF-Token` header on
  unsafe requests that carry a session. Login, register, forgot and reset are exempt because they
  have no existing session to ride on and are rate-limited.
- Reset tokens: 32-byte random, hashed, single use, 30-minute expiry. All sessions are revoked on
  reset.

## Authorization

- Every protected route resolves the user from the session cookie. Inactive accounts are rejected
  with 403.
- Admin routes depend on `require_admin`, which checks the database role. The frontend redirect is
  convenience only.
- History and report endpoints return 403 when the analysis belongs to another user. Administrators
  can view a specific analysis only through the same owner/admin check.
- An admin cannot disable or demote their own account.

## Input and output safety

- Pydantic length and type validation; SQLAlchemy parameterises all queries.
- SQLite foreign keys and WAL enabled.
- XSS: React escapes content by default. The PDF uses XML escaping for every user-controlled string.
- Uploads: extension allow-list, declared MIME check, magic-byte signature check, size limit, audio
  duration limit, random temp filename, deletion in `finally`.
- URLs are parsed but **never fetched**. There is no webhook or outbound request path, which removes
  the SSRF surface for URL analysis.
- Security headers: nosniff, frame deny, referrer policy, no-store on API responses.

## Rate limiting

Per-IP in-process sliding windows:

- auth endpoints: 10 per minute
- analysis endpoints: 30 per minute
- audio upload: 8 per minute

This is suitable for a single process only. Use Redis or an API gateway in production. Login
failures are also audited.

## Logs and audit

- Structured logs include a request ID, method, path and status. Passwords, OTPs, PINs, tokens and
  message bodies are not logged.
- Audit records store action, actor email, IP and safe metadata (for example, the changed user ID or
  rule weight). They never store message content.
- Admin analytics aggregate counts. They do not expose message text or transcripts.

## Data retention

- Text messages and transcripts remain until the user deletes them or the account.
- Audio is deleted after transcription; only the transcript is stored.
- Account deletion cascades to sessions, analyses, indicators and reset tokens.
- Operators should add scheduled retention for abandoned accounts and database backups with an
  explicit retention policy.

## Known limitations

- Email delivery is not configured; development returns the reset token to the requesting page.
  **Never expose this in production.** Set `DEBUG=false` and integrate an email provider.
- Email verification is recorded but not delivered.
- The in-process rate limiter resets on restart and is per worker.
- No WAF, bot detection or CAPTCHA on registration.
- Secrets are read from environment variables; use a secret manager in production.
- `.env` files must never be committed. The included backend/.env is a local demo file.

## Production checklist

1. `DEBUG=false`, strong `SECRET_KEY`, `COOKIE_SECURE=true`, HTTPS only.
2. PostgreSQL with a least-privilege user and tested backups.
3. Restrict `CORS_ORIGINS` to the real frontend origin.
4. Shared rate limiting and request size limits at the proxy.
5. Rotate the demo admin password or remove the admin seed.
6. Configure transactional email for reset and verification.
7. Add monitoring, error tracking and alerting on 5xx and auth failures.
8. Review data retention, privacy notice and user consent for audio.
9. Re-evaluate the model and rules against independent data.

## Reporting a vulnerability

Use the security contact configured for your deployment. Do not include other people's OTPs, PINs,
messages or recordings in a report.
