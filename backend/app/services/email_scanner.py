"""Email security analysis service.

Safely parses raw .eml files or structured email fields without executing scripts,
macros, or fetching remote images/links.
"""
from __future__ import annotations

import email
import html
import re
from dataclasses import dataclass, field
from email import policy
from email.utils import parseaddr

from app.services.url_scanner import BRAND_WORDS, LEGIT_DOMAINS, scan_url

URL_EXTRACT_RE = re.compile(r"https?://[^\s<>'\"()]+", re.IGNORECASE)
HTML_TAG_RE = re.compile(r"<[^>]+>")
DANGEROUS_EXTENSIONS = {".exe", ".apk", ".bat", ".cmd", ".scr", ".js", ".vbs", ".ps1", ".msi", ".iso", ".jar"}
FREE_WEBMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "protonmail.com",
    "proton.me", "aol.com", "mail.com", "yandex.com", "rediffmail.com",
}


@dataclass
class EmailScanResult:
    sender_email: str | None
    display_name: str | None
    reply_to: str | None
    subject: str
    body_text: str
    urls: list[str] = field(default_factory=list)
    attachments: list[dict] = field(default_factory=list)
    email_evidence: list[dict] = field(default_factory=list)
    url_evidence: list[dict] = field(default_factory=list)
    auth_headers: dict[str, str] = field(default_factory=dict)


def _strip_html(raw_html: str) -> str:
    text = re.sub(r"(?is)<(script|style).*?>.*?</\1>", " ", raw_html)
    text = HTML_TAG_RE.sub(" ", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def _domain_of(addr: str | None) -> str:
    if not addr or "@" not in addr:
        return ""
    return addr.rsplit("@", 1)[-1].strip().lower()


def parse_eml_bytes(raw_bytes: bytes) -> dict:
    msg = email.message_from_bytes(raw_bytes, policy=policy.default)
    from_hdr = str(msg.get("From", "") or "")
    display_name, sender_addr = parseaddr(from_hdr)
    reply_to_hdr = str(msg.get("Reply-To", "") or "")
    _, reply_to_addr = parseaddr(reply_to_hdr)
    subject = str(msg.get("Subject", "") or "")

    auth_headers = {}
    for hdr_name in ("Authentication-Results", "Received-SPF", "DKIM-Signature"):
        val = msg.get(hdr_name)
        if val:
            auth_headers[hdr_name.lower()] = str(val)[:500]

    body_parts: list[str] = []
    attachments: list[dict] = []

    if msg.is_multipart():
        for part in msg.walk():
            disposition = str(part.get_content_disposition() or "").lower()
            filename = part.get_filename()
            ctype = str(part.get_content_type() or "").lower()
            if disposition == "attachment" or filename:
                payload = part.get_payload(decode=True) or b""
                attachments.append(
                    {
                        "filename": str(filename or "unnamed"),
                        "content_type": ctype,
                        "size_bytes": len(payload),
                    }
                )
            elif ctype == "text/plain":
                try:
                    body_parts.append(part.get_content())
                except Exception:
                    pass
            elif ctype == "text/html" and not body_parts:
                try:
                    body_parts.append(_strip_html(str(part.get_content())))
                except Exception:
                    pass
    else:
        ctype = str(msg.get_content_type() or "").lower()
        try:
            content = str(msg.get_content())
            body_parts.append(_strip_html(content) if ctype == "text/html" else content)
        except Exception:
            payload = msg.get_payload(decode=True) or b""
            body_parts.append(payload.decode("utf-8", errors="replace"))

    return {
        "sender": sender_addr or from_hdr,
        "display_name": display_name,
        "reply_to": reply_to_addr or reply_to_hdr,
        "subject": subject,
        "body": "\n".join(p for p in body_parts if p).strip(),
        "auth_headers": auth_headers,
        "attachments": attachments,
    }


def scan_email(
    *,
    sender: str | None = None,
    display_name: str | None = None,
    reply_to: str | None = None,
    subject: str = "",
    body: str = "",
    raw_headers: str | None = None,
    auth_headers: dict[str, str] | None = None,
    attachments: list[dict] | None = None,
) -> EmailScanResult:
    parsed_name, parsed_sender = parseaddr(sender or "")
    sender_email = (parsed_sender or sender or "").strip().lower() or None
    eff_display_name = (display_name or parsed_name or "").strip() or None
    _, parsed_reply = parseaddr(reply_to or "")
    reply_to_email = (parsed_reply or reply_to or "").strip().lower() or None

    clean_body = _strip_html(body) if "<html" in body.lower() or "<body" in body.lower() else body.strip()
    combined_text = f"{subject.strip()}\n{clean_body}".strip()
    urls = list(dict.fromkeys(URL_EXTRACT_RE.findall(combined_text)))[:20]

    email_evidence: list[dict] = []
    url_evidence: list[dict] = []

    sender_dom = _domain_of(sender_email)
    reply_dom = _domain_of(reply_to_email)

    if sender_dom and reply_dom and sender_dom != reply_dom:
        email_evidence.append(
            {
                "rule_id": "EMAIL-REPLY-MISMATCH-001",
                "category": "phishing",
                "severity": "high",
                "weight": 26,
                "explanation": f"Reply-To domain ({reply_dom}) differs from sender domain ({sender_dom}).",
                "action": "Do not reply to this email. Verify the sender through official channels.",
                "matches": [{"evidence": f"From: {sender_email} | Reply-To: {reply_to_email}"}],
            }
        )

    if eff_display_name and sender_dom:
        dn_lower = eff_display_name.lower()
        brand_hit = next((b for b in BRAND_WORDS if b in dn_lower), None)
        if brand_hit and sender_dom not in LEGIT_DOMAINS and not sender_dom.endswith(".gov.in"):
            sev = "high" if sender_dom in FREE_WEBMAIL_DOMAINS else "medium"
            weight = 28 if sender_dom in FREE_WEBMAIL_DOMAINS else 20
            email_evidence.append(
                {
                    "rule_id": "EMAIL-BRAND-SPOOF-002",
                    "category": "banking-impersonation",
                    "severity": sev,
                    "weight": weight,
                    "explanation": (
                        f"Display name references '{brand_hit}' but sender domain '{sender_dom}' "
                        "is not an official domain."
                    ),
                    "action": "Treat this sender as unverified. Do not trust display names alone.",
                    "matches": [{"evidence": f"{eff_display_name} <{sender_email}>"}],
                }
            )

    headers_blob = (raw_headers or "") + " " + " ".join((auth_headers or {}).values())
    if headers_blob.strip():
        if re.search(r"(?i)\b(?:spf|dkim|dmarc)\s*=\s*(?:fail|softfail|permerror)\b", headers_blob):
            email_evidence.append(
                {
                    "rule_id": "EMAIL-AUTH-FAIL-003",
                    "category": "phishing",
                    "severity": "high",
                    "weight": 24,
                    "explanation": "Email authentication headers indicate an SPF, DKIM, or DMARC failure.",
                    "action": "This message may be spoofed. Do not click links or open attachments.",
                    "matches": [{"evidence": "SPF/DKIM/DMARC authentication failure"}],
                }
            )

    eff_attachments = attachments or []
    for att in eff_attachments:
        fname = str(att.get("filename") or "").lower()
        ext = "." + fname.rsplit(".", 1)[-1] if "." in fname else ""
        if ext in DANGEROUS_EXTENSIONS or fname.count(".") >= 2 and ext in {".exe", ".scr", ".js", ".html", ".apk"}:
            email_evidence.append(
                {
                    "rule_id": "EMAIL-DANGEROUS-ATT-004",
                    "category": "phishing",
                    "severity": "critical",
                    "weight": 34,
                    "explanation": f"Suspicious attachment type detected: '{att.get('filename')}'.",
                    "action": "Do not open or extract this attachment.",
                    "matches": [{"evidence": str(att.get("filename"))}],
                }
            )

    for u in urls[:5]:
        uscan = scan_url(u)
        for e in uscan.evidence:
            url_evidence.append(
                {
                    "rule_id": e.rule_id,
                    "severity": e.severity,
                    "weight": e.weight,
                    "title": e.title,
                    "detail": e.detail,
                    "evidence": e.evidence,
                }
            )

    return EmailScanResult(
        sender_email=sender_email,
        display_name=eff_display_name,
        reply_to=reply_to_email,
        subject=subject.strip(),
        body_text=clean_body,
        urls=urls,
        attachments=eff_attachments,
        email_evidence=email_evidence,
        url_evidence=url_evidence,
        auth_headers=auth_headers or {},
    )
