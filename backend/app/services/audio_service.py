"""Audio validation and Faster-Whisper transcription.

The audio file is written only to a temporary directory and deleted after
processing. Whisper runs on CPU with a configurable model size.
"""
from __future__ import annotations

import logging
import os
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".wav", ".mp3", ".m4a", ".aac", ".ogg", ".flac", ".webm", ".mp4"}
ALLOWED_MIME_TYPES = {
    "audio/wav", "audio/x-wav", "audio/wave", "audio/mpeg", "audio/mp3",
    "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/ogg",
    "audio/flac", "audio/webm", "video/webm", "video/mp4",
    "application/octet-stream",
}


class AudioError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class TranscriptResult:
    text: str
    language: str | None
    language_probability: float | None
    duration_seconds: float | None
    segment_count: int
    segments: list[dict] | None = None


_model = None
_model_size = None
_model_lock = threading.Lock()
_whisper_import_error: str | None = None


def whisper_available() -> bool:
    global _whisper_import_error
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception as exc:  # pragma: no cover - optional dependency
        _whisper_import_error = str(exc)
        return False


def whisper_status() -> dict:
    return {
        "enabled": settings.whisper_enabled,
        "available": whisper_available() and settings.whisper_enabled,
        "model_size": settings.whisper_model_size,
        "device": "cpu",
        "compute_type": "int8",
        "error": _whisper_import_error,
    }


def get_model():
    global _model, _model_size
    if not settings.whisper_enabled:
        raise AudioError("Voice transcription is disabled on this server.", 503)
    if not whisper_available():
        raise AudioError(
            "Voice transcription is unavailable: faster-whisper is not installed on this server.",
            503,
        )
    with _model_lock:
        if _model is None or _model_size != settings.whisper_model_size:
            from faster_whisper import WhisperModel

            logger.info("Loading Whisper model '%s' on CPU", settings.whisper_model_size)
            _model = WhisperModel(
                settings.whisper_model_size, device="cpu", compute_type="int8"
            )
            _model_size = settings.whisper_model_size
    return _model


def validate_upload(filename: str, content_type: str | None, size_bytes: int, header: bytes) -> str:
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise AudioError("Unsupported file type. Upload a WAV, MP3 or M4A file.", 415)
    if content_type and content_type.split(";")[0].strip().lower() not in ALLOWED_MIME_TYPES:
        raise AudioError("The file's declared type is not a supported audio type.", 415)
    max_bytes = settings.max_audio_mb * 1024 * 1024
    if size_bytes <= 0:
        raise AudioError("The uploaded file is empty.", 400)
    if size_bytes > max_bytes:
        raise AudioError(f"File is too large. Maximum size is {settings.max_audio_mb} MB.", 413)
    if not _signature_matches(ext, header):
        raise AudioError(
            "The file content does not match its extension. Upload a valid audio recording.",
            415,
        )
    return ext


def _signature_matches(ext: str, header: bytes) -> bool:
    if len(header) < 12:
        return False
    if ext == ".wav":
        return header[:4] == b"RIFF" and header[8:12] == b"WAVE"
    if ext == ".mp3":
        return header[:3] == b"ID3" or (header[0] == 0xFF and (header[1] & 0xE0) == 0xE0)
    if ext in {".m4a", ".mp4"}:
        return header[4:8] == b"ftyp"
    if ext == ".ogg":
        return header[:4] == b"OggS"
    if ext == ".flac":
        return header[:4] == b"fLaC"
    if ext == ".webm":
        return header[:4] == b"\x1a\x45\xdf\xa3"
    if ext == ".aac":
        return header[:4] == b"ADIF" or (header[0] == 0xFF and (header[1] & 0xF0) == 0xF0)
    return False


def save_temp_audio(filename: str, data: bytes) -> Path:
    ext = Path(filename).suffix.lower()
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    path = upload_dir / f"{uuid.uuid4().hex}{ext}"
    with open(path, "wb") as f:
        f.write(data)
    return path


def _transcribe(path: Path) -> TranscriptResult:
    model = get_model()
    started = time.perf_counter()
    segments, info = model.transcribe(
        str(path), beam_size=5, vad_filter=True, vad_parameters={"min_silence_duration_ms": 500}
    )
    text_parts: list[str] = []
    segments_out: list[dict] = []
    for segment in segments:
        seg_text = segment.text.strip()
        text_parts.append(seg_text)
        if seg_text:
            segments_out.append(
                {
                    "start": round(float(getattr(segment, "start", 0.0)), 2),
                    "end": round(float(getattr(segment, "end", 0.0)), 2),
                    "text": seg_text,
                }
            )
    text = " ".join(p for p in text_parts if p).strip()
    duration = getattr(info, "duration", None)
    logger.info("Transcription finished in %.1fs", time.perf_counter() - started)
    return TranscriptResult(
        text=text,
        language=getattr(info, "language", None),
        language_probability=getattr(info, "language_probability", None),
        duration_seconds=duration,
        segment_count=len(text_parts),
        segments=segments_out,
    )


def transcribe_file(path: Path) -> TranscriptResult:
    try:
        result = _transcribe(path)
    except AudioError:
        raise
    except Exception as exc:
        logger.exception("Transcription failed")
        raise AudioError(f"Transcription failed: {exc}", 503) from exc
    finally:
        try:
            os.remove(path)
        except OSError:
            pass
    if result.duration_seconds and result.duration_seconds > settings.max_audio_seconds + 5:
        raise AudioError(
            f"Audio is longer than the {settings.max_audio_seconds // 60} minute limit.", 413
        )
    if not result.text:
        raise AudioError(
            "No speech was detected in this recording. Check that the audio is clear and try again.",
            422,
        )
    return result
