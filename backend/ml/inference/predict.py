"""Thread-safe model loading and inference with explicit availability errors."""
from __future__ import annotations

import json
import logging
import threading
from dataclasses import dataclass
from pathlib import Path

import joblib

from ml.inference.preprocessing import clean_text

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = BASE_DIR / "ml" / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "text_scam_pipeline.joblib"
METADATA_PATH = ARTIFACT_DIR / "model_metadata.json"


class ModelUnavailable(RuntimeError):
    """Raised when the trained artifact is missing or cannot be loaded."""


@dataclass
class Prediction:
    label: str
    scam_probability: float
    model_version: str
    algorithm: str
    limitations: list[str]


class TextScamPredictor:
    def __init__(self, model_path: Path = MODEL_PATH, metadata_path: Path = METADATA_PATH):
        self.model_path = model_path
        self.metadata_path = metadata_path
        self._model = None
        self._metadata: dict = {}
        self._lock = threading.Lock()
        self._load_error: str | None = None

    def _load(self) -> None:
        if self._model is not None:
            return
        if not self.model_path.exists():
            self._load_error = (
                "ML model artifact is missing. Run: python -m ml.training.train_model"
            )
            raise ModelUnavailable(self._load_error)
        try:
            with self._lock:
                if self._model is None:
                    self._model = joblib.load(self.model_path)
                    if self.metadata_path.exists():
                        self._metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
        except Exception as exc:  # pragma: no cover - corrupted artifact path
            self._load_error = f"ML model could not be loaded: {exc}"
            logger.exception("Model load failed")
            raise ModelUnavailable(self._load_error) from exc

    @property
    def is_available(self) -> bool:
        return self.model_path.exists() and self._load_error is None

    @property
    def metadata(self) -> dict:
        if not self._metadata and self.metadata_path.exists():
            try:
                self._metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            except Exception:
                self._metadata = {}
        return self._metadata

    @property
    def version(self) -> str:
        return str(self.metadata.get("version", "unversioned"))

    def predict(self, text: str) -> Prediction:
        if not (text or "").strip():
            raise ValueError("Text is empty")
        self._load()
        cleaned = clean_text(text)
        model = self._model
        pred = int(model.predict([cleaned])[0])
        proba = float(model.predict_proba([cleaned])[0][1])
        return Prediction(
            label="scam" if pred == 1 else "legit",
            scam_probability=round(proba, 4),
            model_version=self.version,
            algorithm=str(self.metadata.get("algorithm", "unknown")),
            limitations=list(self.metadata.get("limitations", [])),
        )


predictor = TextScamPredictor()


def predict_text(text: str) -> Prediction:
    return predictor.predict(text)
