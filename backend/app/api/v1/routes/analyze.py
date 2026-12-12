import asyncio
import logging
import re
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.database.session import get_db
from app.models.user import User
from app.schemas.analysis import (
    AnalysisRead,
    BatchTextAnalyzeRequest,
    BulkUrlAnalyzeRequest,
    EmailAnalyzeRequest,
    TextAnalyzeRequest,
    UniversalAnalyzeRequest,
    UrlAnalyzeRequest,
)
from app.services import analysis_service, audio_service, document_scanner, email_scanner, qr_scanner

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/analyze", tags=["analysis"])


@router.post("/text", response_model=AnalysisRead)
def analyze_text(
    payload: TextAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    try:
        analysis = analysis_service.analyze_text(db, user, payload.text)
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    if payload.is_demo:
        analysis.meta = {**(analysis.meta or {}), "demo_data": True}
        db.commit()
        db.refresh(analysis)
    return AnalysisRead.model_validate(analysis)


@router.post("/url", response_model=AnalysisRead)
def analyze_url(
    payload: UrlAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    try:
        analysis = analysis_service.analyze_url(db, user, payload.url)
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    if payload.is_demo:
        analysis.meta = {**(analysis.meta or {}), "demo_data": True}
        db.commit()
        db.refresh(analysis)
    return AnalysisRead.model_validate(analysis)


@router.post("/audio", response_model=AnalysisRead)
async def analyze_audio(
    file: UploadFile = File(...),
    consent: bool = Form(...),
    is_demo: bool = Form(False),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    if not consent:
        raise HTTPException(
            400,
            "You must confirm consent to process this audio before uploading.",
        )

    max_bytes = settings.max_audio_mb * 1024 * 1024
    header = await file.read(16)
    size = (file.size or 0) if getattr(file, "size", None) else None
    if size is not None and size > max_bytes:
        raise HTTPException(413, f"File is too large. Maximum size is {settings.max_audio_mb} MB.")
    data = header + await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(413, f"File is too large. Maximum size is {settings.max_audio_mb} MB.")

    try:
        audio_service.validate_upload(file.filename or "", file.content_type, len(data), data[:16])
    except audio_service.AudioError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc

    if not settings.whisper_enabled:
        raise HTTPException(503, "Voice transcription is disabled on this server.")

    path = audio_service.save_temp_audio(file.filename or "audio.wav", data)
    try:
        result = await asyncio.wait_for(
            asyncio.to_thread(audio_service.transcribe_file, path),
            timeout=settings.audio_timeout_seconds,
        )
    except asyncio.TimeoutError:
        Path(path).unlink(missing_ok=True)
        raise HTTPException(
            504,
            "Transcription took too long. Try a shorter recording or a smaller audio file.",
        )
    except audio_service.AudioError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc

    try:
        analysis = analysis_service.analyze_audio_transcript(
            db,
            user,
            result.text,
            language=result.language,
            duration=result.duration_seconds,
            is_demo=is_demo,
        )
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    analysis.meta = {
        **(analysis.meta or {}),
        "language_probability": round(result.language_probability, 3)
        if result.language_probability
        else None,
        "segment_count": result.segment_count,
        "segments": result.segments or [],
    }
    db.commit()
    db.refresh(analysis)
    return AnalysisRead.model_validate(analysis)


@router.post("/email", response_model=AnalysisRead)
def analyze_email(
    payload: EmailAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    try:
        analysis = analysis_service.analyze_email(
            db,
            user,
            sender=payload.sender,
            display_name=payload.display_name,
            reply_to=payload.reply_to,
            subject=payload.subject,
            body=payload.body,
            raw_headers=payload.raw_headers,
        )
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    if payload.is_demo:
        analysis.meta = {**(analysis.meta or {}), "demo_data": True}
        db.commit()
        db.refresh(analysis)
    return AnalysisRead.model_validate(analysis)


@router.post("/email-file", response_model=AnalysisRead)
async def analyze_email_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    ext = Path(file.filename or "").suffix.lower()
    if ext != ".eml":
        raise HTTPException(415, "Unsupported email file. Upload a .eml file.")
    max_bytes = 5 * 1024 * 1024
    data = await file.read(max_bytes + 1)
    if not data:
        raise HTTPException(400, "The uploaded email file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(413, "Email file is too large. Maximum size is 5 MB.")
    parsed = email_scanner.parse_eml_bytes(data)
    try:
        analysis = analysis_service.analyze_email(
            db,
            user,
            sender=parsed.get("sender"),
            display_name=parsed.get("display_name"),
            reply_to=parsed.get("reply_to"),
            subject=parsed.get("subject", ""),
            body=parsed.get("body", ""),
            auth_headers=parsed.get("auth_headers"),
            attachments=parsed.get("attachments"),
        )
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    return AnalysisRead.model_validate(analysis)


@router.post("/document", response_model=AnalysisRead)
async def analyze_document_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    max_bytes = document_scanner.MAX_DOC_BYTES
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(413, "Document is too large. Maximum size is 10 MB.")
    try:
        analysis = analysis_service.analyze_document(db, user, file.filename or "document.txt", data)
    except (document_scanner.DocumentError, analysis_service.AnalysisError) as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    return AnalysisRead.model_validate(analysis)


@router.post("/qr", response_model=AnalysisRead)
async def analyze_qr_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    max_bytes = qr_scanner.MAX_IMAGE_BYTES
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(413, "Image is too large. Maximum size is 5 MB.")
    try:
        analysis = analysis_service.analyze_qr(db, user, file.filename or "qr.png", data)
    except (qr_scanner.QrError, analysis_service.AnalysisError) as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    return AnalysisRead.model_validate(analysis)


@router.post("/batch-text", response_model=list[AnalysisRead])
def analyze_batch_text(
    payload: BatchTextAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[AnalysisRead]:
    results: list[AnalysisRead] = []
    for msg in payload.messages:
        clean = (msg or "").strip()
        if len(clean) < 3:
            continue
        try:
            a = analysis_service.analyze_text(db, user, clean[: settings.max_text_chars])
            results.append(AnalysisRead.model_validate(a))
        except analysis_service.AnalysisError:
            continue
    if not results:
        raise HTTPException(422, "No valid messages (at least 3 characters each) were provided.")
    return results


@router.post("/bulk-url", response_model=list[AnalysisRead])
def analyze_bulk_url(
    payload: BulkUrlAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[AnalysisRead]:
    results: list[AnalysisRead] = []
    for raw_url in payload.urls:
        clean = (raw_url or "").strip()
        if len(clean) < 4:
            continue
        try:
            a = analysis_service.analyze_url(db, user, clean[: settings.max_url_chars])
            results.append(AnalysisRead.model_validate(a))
        except analysis_service.AnalysisError:
            continue
    if not results:
        raise HTTPException(422, "No valid URLs were provided.")
    return results


@router.post("/universal", response_model=AnalysisRead)
def analyze_universal(
    payload: UniversalAnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    raw = (payload.content or "").strip()
    mode = payload.input_type.lower().strip()
    if mode == "auto":
        if re.fullmatch(r"(?i)(?:https?://|www\.)\S+", raw) and "\n" not in raw:
            mode = "url"
        elif re.search(r"(?im)^(from|subject|reply-to):", raw):
            mode = "email"
        else:
            mode = "text"

    try:
        if mode == "url":
            analysis = analysis_service.analyze_url(db, user, raw[: settings.max_url_chars])
        elif mode == "email":
            from_m = re.search(r"(?im)^from:\s*(.+)$", raw)
            subj_m = re.search(r"(?im)^subject:\s*(.+)$", raw)
            reply_m = re.search(r"(?im)^reply-to:\s*(.+)$", raw)
            body = re.sub(r"(?im)^(?:from|to|subject|reply-to|date):.*$", "", raw).strip()
            analysis = analysis_service.analyze_email(
                db,
                user,
                sender=from_m.group(1).strip() if from_m else None,
                reply_to=reply_m.group(1).strip() if reply_m else None,
                subject=subj_m.group(1).strip() if subj_m else "",
                body=body or raw,
            )
        else:
            analysis = analysis_service.analyze_text(db, user, raw[: settings.max_text_chars])
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc

    if payload.is_demo:
        analysis.meta = {**(analysis.meta or {}), "demo_data": True}
        db.commit()
        db.refresh(analysis)
    return AnalysisRead.model_validate(analysis)
