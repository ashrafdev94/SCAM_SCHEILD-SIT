"""Document security scanner for PDF, DOCX, and TXT files.

Extracts text and metadata safely without executing embedded scripts, macros, or links.
"""
from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass, field
from pathlib import Path

from app.services.url_scanner import scan_url

ALLOWED_DOC_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_DOC_BYTES = 10 * 1024 * 1024  # 10 MB
URL_EXTRACT_RE = re.compile(r"https?://[^\s<>'\"()]+", re.IGNORECASE)


class DocumentError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class DocumentScanResult:
    filename: str
    file_type: str
    size_bytes: int
    extracted_text: str
    page_count: int | None
    metadata: dict[str, str]
    urls: list[str] = field(default_factory=list)
    doc_evidence: list[dict] = field(default_factory=list)
    url_evidence: list[dict] = field(default_factory=list)
    limitations: list[str] = field(default_factory=list)


def validate_document_upload(filename: str, data: bytes) -> str:
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_DOC_EXTENSIONS:
        raise DocumentError("Unsupported document type. Upload a PDF, DOCX, or TXT file.", 415)
    if not data:
        raise DocumentError("The uploaded document is empty.", 400)
    if len(data) > MAX_DOC_BYTES:
        raise DocumentError("Document is too large. Maximum size is 10 MB.", 413)

    if ext == ".pdf" and not data.lstrip().startswith(b"%PDF-"):
        raise DocumentError("File signature does not match a valid PDF document.", 415)
    if ext == ".docx" and not data.startswith(b"PK\x03\x04"):
        raise DocumentError("File signature does not match a valid DOCX archive.", 415)
    if ext == ".txt":
        sample = data[:4096]
        if b"\x00" in sample:
            raise DocumentError("The TXT file appears to contain binary data.", 415)
    return ext


def scan_document(filename: str, data: bytes) -> DocumentScanResult:
    ext = validate_document_upload(filename, data)
    metadata: dict[str, str] = {}
    doc_evidence: list[dict] = []
    limitations: list[str] = []
    page_count: int | None = None
    extracted_text = ""

    if ext == ".txt":
        try:
            extracted_text = data.decode("utf-8")
        except UnicodeDecodeError:
            extracted_text = data.decode("latin-1", errors="replace")
        file_type = "TXT"

    elif ext == ".pdf":
        file_type = "PDF"
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            page_count = len(reader.pages)
            if reader.metadata:
                for k, v in reader.metadata.items():
                    if v is not None:
                        metadata[str(k).lstrip("/")] = str(v)[:200]
            pages_text = []
            for page in reader.pages[:50]:
                pages_text.append(page.extract_text() or "")
            extracted_text = "\n".join(pages_text).strip()

            # Safe static check for active PDF triggers without executing anything.
            raw_lower = data[:500000].lower()
            if b"/javascript" in raw_lower or b"/js" in raw_lower:
                doc_evidence.append(
                    {
                        "rule_id": "DOC-PDF-JS-001",
                        "category": "phishing",
                        "severity": "high",
                        "weight": 28,
                        "explanation": "The PDF contains embedded JavaScript tags (/JavaScript or /JS).",
                        "action": "Do not open this PDF in a viewer with JavaScript enabled.",
                        "matches": [{"evidence": "/JavaScript tag in PDF structure"}],
                    }
                )
            if b"/openaction" in raw_lower or b"/launch" in raw_lower:
                doc_evidence.append(
                    {
                        "rule_id": "DOC-PDF-ACTION-002",
                        "category": "phishing",
                        "severity": "high",
                        "weight": 26,
                        "explanation": "The PDF contains automatic trigger actions (/OpenAction or /Launch).",
                        "action": "Inspect the document in an isolated sandbox before trusting it.",
                        "matches": [{"evidence": "/OpenAction or /Launch tag in PDF"}],
                    }
                )
        except Exception as exc:
            raise DocumentError(f"Could not parse PDF document: {exc}", 422) from exc

        if not extracted_text:
            limitations.append(
                "No selectable text was extracted from this PDF (it may be a scanned image). "
                "OCR is not enabled in this offline environment."
            )

    else:  # .docx
        file_type = "DOCX"
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                names = zf.namelist()
                if any("vbaproject.bin" in n.lower() for n in names):
                    doc_evidence.append(
                        {
                            "rule_id": "DOC-MACRO-003",
                            "category": "phishing",
                            "severity": "critical",
                            "weight": 34,
                            "explanation": "The Word document contains a VBA macro project (vbaProject.bin).",
                            "action": "Never enable macros in untrusted documents.",
                            "matches": [{"evidence": "vbaProject.bin"}],
                        }
                    )
            import docx

            document = docx.Document(io.BytesIO(data))
            parts = [p.text for p in document.paragraphs if p.text.strip()]
            for table in document.tables:
                for row in table.rows:
                    parts.append(" | ".join(cell.text.strip() for cell in row.cells if cell.text.strip()))
            extracted_text = "\n".join(parts).strip()
            cp = document.core_properties
            if cp.author:
                metadata["author"] = str(cp.author)[:120]
            if cp.title:
                metadata["title"] = str(cp.title)[:160]
        except Exception as exc:
            raise DocumentError(f"Could not parse DOCX document: {exc}", 422) from exc

    urls = list(dict.fromkeys(URL_EXTRACT_RE.findall(extracted_text)))[:20]
    url_evidence: list[dict] = []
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

    return DocumentScanResult(
        filename=Path(filename).name,
        file_type=file_type,
        size_bytes=len(data),
        extracted_text=extracted_text[:20000],
        page_count=page_count,
        metadata=metadata,
        urls=urls,
        doc_evidence=doc_evidence,
        url_evidence=url_evidence,
        limitations=limitations,
    )
