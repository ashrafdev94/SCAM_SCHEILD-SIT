"""QR Code image decoder and payload security analyzer.

Uses OpenCV QRCodeDetector locally without making any outbound network requests.
"""
from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import cv2
import numpy as np
from PIL import Image

from app.services.url_scanner import scan_url

ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


class QrError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class QrScanResult:
    decoded_payload: str
    payload_type: str  # url | upi | text
    upi_details: dict[str, str] = field(default_factory=dict)
    qr_evidence: list[dict] = field(default_factory=list)
    url_evidence: list[dict] = field(default_factory=list)


def decode_qr_image(filename: str, data: bytes) -> str:
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise QrError("Unsupported image format. Upload a PNG, JPG, WebP, or BMP image.", 415)
    if not data:
        raise QrError("The uploaded image is empty.", 400)
    if len(data) > MAX_IMAGE_BYTES:
        raise QrError("Image is too large. Maximum size is 5 MB.", 413)

    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as exc:
        raise QrError("The uploaded file is not a valid image.", 415) from exc

    arr = np.array(img)[:, :, ::-1]  # RGB -> BGR for OpenCV
    detector = cv2.QRCodeDetector()
    text, _, _ = detector.detectAndDecode(arr)

    if not text:
        gray = cv2.cvtColor(arr, cv2.COLOR_BGR2GRAY)
        _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        text, _, _ = detector.detectAndDecode(thresh)

    if not text or not text.strip():
        raise QrError("No readable QR code was found in this image.", 422)
    return text.strip()


def analyze_qr_payload(payload: str) -> QrScanResult:
    qr_evidence: list[dict] = []
    url_evidence: list[dict] = []
    upi_details: dict[str, str] = {}

    lower = payload.lower()
    if lower.startswith("upi://"):
        payload_type = "upi"
        parsed = urlsplit(payload)
        qs = parse_qs(parsed.query)
        for key in ("pa", "pn", "am", "cu", "tn", "tr"):
            if key in qs and qs[key]:
                upi_details[key] = qs[key][0][:120]

        qr_evidence.append(
            {
                "rule_id": "QR-UPI-001",
                "category": "upi-fraud",
                "severity": "medium",
                "weight": 18,
                "explanation": (
                    "This QR code initiates a UPI payment request. Remember: scanning a QR code "
                    "sends money; you never need to scan a QR or enter a UPI PIN to receive money."
                ),
                "action": "Verify the payee VPA/name before approving any payment.",
                "matches": [{"evidence": f"UPI Payee: {upi_details.get('pa', 'unknown')}"}],
            }
        )
        if upi_details.get("am"):
            qr_evidence.append(
                {
                    "rule_id": "QR-UPI-AMOUNT-002",
                    "category": "upi-fraud",
                    "severity": "medium",
                    "weight": 16,
                    "explanation": f"The QR code pre-fills a payment amount ({upi_details['am']} {upi_details.get('cu', 'INR')}).",
                    "action": "Confirm you intend to pay this exact amount to the recipient.",
                    "matches": [{"evidence": f"Amount: {upi_details['am']}"}],
                }
            )
    elif re.match(r"(?i)^https?://", payload) or re.match(r"(?i)^www\.", payload):
        payload_type = "url"
        uscan = scan_url(payload)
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
    else:
        payload_type = "text"

    return QrScanResult(
        decoded_payload=payload,
        payload_type=payload_type,
        upi_details=upi_details,
        qr_evidence=qr_evidence,
        url_evidence=url_evidence,
    )
