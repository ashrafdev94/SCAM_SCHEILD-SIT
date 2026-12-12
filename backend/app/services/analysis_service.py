from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.time import now_naive
from app.ml_bridge import model_available
from app.models.analysis import Analysis, ThreatIndicator
from app.models.user import User
from app.services import risk_engine
from app.services.document_scanner import scan_document
from app.services.email_scanner import scan_email
from app.services.language_service import detect_language
from app.services.notification_service import create_notification
from app.services.qr_scanner import analyze_qr_payload, decode_qr_image
from app.services.rules import evaluate_rules
from app.services.url_scanner import scan_url

logger = logging.getLogger(__name__)


class AnalysisError(Exception):
    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _persist(
    db: Session,
    user: User,
    analysis_type: str,
    content: str | None,
    transcript: str | None,
    risk: risk_engine.RiskResult,
    model_version: str | None,
    meta: dict,
) -> Analysis:
    analysis = Analysis(
        user_id=user.id,
        analysis_type=analysis_type,
        content=content,
        transcript=transcript,
        classification=risk.classification,
        risk_level=risk.level,
        risk_score=risk.score,
        model_confidence=risk.model_confidence,
        category=risk.category,
        explanation=risk.explanation,
        recommendations=risk.recommendations,
        model_version=model_version,
        meta={
            **meta,
            "components": risk.components,
            "limitations": risk.limitations,
            "assessment_confidence": risk.assessment_confidence,
        },
    )
    db.add(analysis)
    db.flush()
    for item in risk.evidence:
        matches = item.get("matches") or [{}]
        for match in matches[:4]:
            db.add(
                ThreatIndicator(
                    analysis_id=analysis.id,
                    rule_id=item.get("rule_id") or "UNKNOWN",
                    indicator_type=item.get("category") or "indicator",
                    evidence=str(match.get("evidence", ""))[:500],
                    severity=str(item.get("severity", "medium")),
                    explanation=str(item.get("explanation", ""))[:1000],
                    start_index=match.get("start"),
                    end_index=match.get("end"),
                )
            )
    db.commit()
    db.refresh(analysis)
    if risk.level in {"HIGH", "CRITICAL"}:
        create_notification(
            db,
            user.id,
            title=f"{risk.level} {analysis_type.upper()} threat detected",
            message=f"Risk score {risk.score}/100 ({risk.category_label}). {risk.explanation}",
            severity="critical" if risk.level == "CRITICAL" else "high",
            category="threat_alert",
            link=f"/dashboard/history/{analysis.public_id}",
            meta={"analysis_id": analysis.public_id, "risk_score": risk.score},
        )
        db.commit()
    return analysis


def analyze_text(db: Session, user: User, text: str, analysis_type: str = "text") -> Analysis:
    text = (text or "").strip()
    if len(text) < 3:
        raise AnalysisError("Enter at least 3 characters to analyze.")
    if len(text) > settings.max_text_chars:
        raise AnalysisError(f"Message is too long. Maximum is {settings.max_text_chars} characters.", 413)

    lang = detect_language(text)
    rule_matches = evaluate_rules(text, analysis_type="text", db=db)
    ml_probability = None
    ml_label = None
    model_version = None
    if model_available():
        from ml.inference.predict import ModelUnavailable, predict_text

        try:
            prediction = predict_text(text)
            ml_probability = prediction.scam_probability
            ml_label = prediction.label
            model_version = prediction.model_version
        except (ModelUnavailable, ValueError) as exc:
            logger.warning("ML unavailable during text analysis: %s", exc)
    else:
        logger.warning("ML artifact missing; using rules only")

    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="audio" if analysis_type == "audio" else "text",
            ml_probability=ml_probability,
            ml_label=ml_label,
            model_version=model_version,
            rule_matches=rule_matches,
            transcript_quality="short" if analysis_type == "audio" and len(text) < 60 else None,
        )
    )
    return _persist(
        db,
        user,
        analysis_type,
        None if analysis_type == "audio" else text,
        text if analysis_type == "audio" else None,
        risk,
        model_version,
        {
            "ml_used": ml_probability is not None,
            "rule_count": len(rule_matches),
            "language": lang.code,
            "language_name": lang.name,
            "script": lang.script,
        },
    )


def analyze_url(db: Session, user: User, url: str) -> Analysis:
    url = (url or "").strip()
    if not url:
        raise AnalysisError("Enter a URL to analyze.")
    if len(url) > settings.max_url_chars:
        raise AnalysisError(f"URL is too long. Maximum is {settings.max_url_chars} characters.", 413)

    scan = scan_url(url)
    url_evidence = [
        {
            "rule_id": e.rule_id,
            "severity": e.severity,
            "weight": e.weight,
            "title": e.title,
            "detail": e.detail,
            "evidence": e.evidence,
        }
        for e in scan.evidence
    ]
    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="url",
            url_evidence=url_evidence,
            url_valid=scan.valid,
        )
    )
    if scan.valid and scan.evidence:
        risk.category = "phishing"
        risk.category_label = risk_engine.CATEGORY_NAMES["phishing"]
    if not scan.valid:
        risk.limitations.append("The input could not be parsed as a valid web address.")
    return _persist(
        db,
        user,
        "url",
        url,
        None,
        risk,
        None,
        {
            "hostname": scan.hostname,
            "registered_domain": scan.registered_domain,
            "scheme": scan.scheme,
            "is_https": scan.is_https,
            "reputation": scan.reputation,
            "url_evidence_count": len(url_evidence),
            "url_valid": scan.valid,
        },
    )


def analyze_audio_transcript(
    db: Session,
    user: User,
    transcript: str,
    language: str | None,
    duration: float | None,
    is_demo: bool = False,
) -> Analysis:
    analysis = analyze_text(db, user, transcript, analysis_type="audio")
    meta = dict(analysis.meta or {})
    meta.update(
        {
            "language": language,
            "duration_seconds": round(duration, 1) if duration else None,
            "demo_data": is_demo,
            "transcription": "faster-whisper",
        }
    )
    analysis.meta = meta
    db.commit()
    db.refresh(analysis)
    return analysis


def _run_ml_for_text(text: str) -> tuple[float | None, str | None, str | None]:
    if not text.strip() or not model_available():
        return None, None, None
    from ml.inference.predict import ModelUnavailable, predict_text

    try:
        pred = predict_text(text[: settings.max_text_chars])
        return pred.scam_probability, pred.label, pred.model_version
    except (ModelUnavailable, ValueError) as exc:
        logger.warning("ML unavailable: %s", exc)
        return None, None, None


def analyze_email(
    db: Session,
    user: User,
    *,
    sender: str | None = None,
    display_name: str | None = None,
    reply_to: str | None = None,
    subject: str = "",
    body: str = "",
    raw_headers: str | None = None,
    auth_headers: dict[str, str] | None = None,
    attachments: list[dict] | None = None,
) -> Analysis:
    if not subject.strip() and not body.strip():
        raise AnalysisError("Provide an email subject or body to analyze.")

    escan = scan_email(
        sender=sender,
        display_name=display_name,
        reply_to=reply_to,
        subject=subject,
        body=body,
        raw_headers=raw_headers,
        auth_headers=auth_headers,
        attachments=attachments,
    )
    combined = f"{escan.subject}\n{escan.body_text}".strip()
    lang = detect_language(combined)
    rule_matches = evaluate_rules(combined, analysis_type="text", db=db) + escan.email_evidence
    ml_prob, ml_label, model_version = _run_ml_for_text(combined)

    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="email",
            ml_probability=ml_prob,
            ml_label=ml_label,
            model_version=model_version,
            rule_matches=rule_matches,
            url_evidence=escan.url_evidence,
            url_valid=True if escan.urls else None,
        )
    )
    preview_content = f"From: {escan.sender_email or 'unknown'}\nSubject: {escan.subject}\n\n{escan.body_text[:4000]}"
    return _persist(
        db,
        user,
        "email",
        preview_content,
        None,
        risk,
        model_version,
        {
            "sender_email": escan.sender_email,
            "display_name": escan.display_name,
            "reply_to": escan.reply_to,
            "subject": escan.subject,
            "urls_found": escan.urls,
            "attachments": escan.attachments,
            "auth_headers": escan.auth_headers,
            "language": lang.code,
            "language_name": lang.name,
            "ml_used": ml_prob is not None,
        },
    )


def analyze_document(db: Session, user: User, filename: str, data: bytes) -> Analysis:
    dscan = scan_document(filename, data)
    text = dscan.extracted_text
    lang = detect_language(text) if text else None
    rule_matches = (
        evaluate_rules(text[: settings.max_text_chars], analysis_type="text", db=db) if text else []
    ) + dscan.doc_evidence
    ml_prob, ml_label, model_version = _run_ml_for_text(text) if len(text) >= 10 else (None, None, None)

    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="document",
            ml_probability=ml_prob,
            ml_label=ml_label,
            model_version=model_version,
            rule_matches=rule_matches,
            url_evidence=dscan.url_evidence,
            url_valid=True if dscan.urls else None,
        )
    )
    risk.limitations.extend(dscan.limitations)
    return _persist(
        db,
        user,
        "document",
        text[:4500] if text else f"[{dscan.file_type} document: {dscan.filename}]",
        None,
        risk,
        model_version,
        {
            "filename": dscan.filename,
            "file_type": dscan.file_type,
            "size_bytes": dscan.size_bytes,
            "page_count": dscan.page_count,
            "doc_metadata": dscan.metadata,
            "urls_found": dscan.urls,
            "language": lang.code if lang else None,
            "language_name": lang.name if lang else None,
            "ml_used": ml_prob is not None,
        },
    )


def analyze_qr(db: Session, user: User, filename: str, data: bytes) -> Analysis:
    payload = decode_qr_image(filename, data)
    qscan = analyze_qr_payload(payload)
    lang = detect_language(payload)
    rule_matches = evaluate_rules(payload, analysis_type="text", db=db) + qscan.qr_evidence
    ml_prob, ml_label, model_version = (
        _run_ml_for_text(payload) if qscan.payload_type == "text" and len(payload) >= 10 else (None, None, None)
    )

    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="qr",
            ml_probability=ml_prob,
            ml_label=ml_label,
            model_version=model_version,
            rule_matches=rule_matches,
            url_evidence=qscan.url_evidence,
            url_valid=True if qscan.payload_type == "url" else None,
        )
    )
    return _persist(
        db,
        user,
        "qr",
        payload,
        None,
        risk,
        model_version,
        {
            "payload_type": qscan.payload_type,
            "upi_details": qscan.upi_details,
            "language": lang.code,
            "language_name": lang.name,
            "ml_used": ml_prob is not None,
        },
    )
