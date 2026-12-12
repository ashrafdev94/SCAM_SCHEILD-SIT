from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BACKEND_DIR / "data"
ML_DIR = BACKEND_DIR / "ml"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"), env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "ScamShield AI"
    api_prefix: str = "/api/v1"
    debug: bool = True
    secret_key: str = "dev-only-change-me-in-production"
    frontend_url: str = "http://localhost:3000"

    database_url: str = f"sqlite:///{(DATA_DIR / 'scamshield.db').as_posix()}"

    session_cookie_name: str = "scamshield_session"
    csrf_cookie_name: str = "scamshield_csrf"
    session_expire_days: int = 7
    cookie_secure: bool = False
    cookie_domain: str | None = None

    cors_origins: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    upload_dir: str = str(ML_DIR / "tmp_audio")
    max_audio_mb: int = 50
    max_audio_seconds: int = 1800
    whisper_model_size: str = "tiny"
    whisper_enabled: bool = True
    audio_timeout_seconds: int = 600

    ml_artifact_dir: str = str(ML_DIR / "artifacts")
    ml_model_file: str = "text_scam_pipeline.joblib"
    ml_metadata_file: str = "model_metadata.json"

    max_text_chars: int = 5000
    max_url_chars: int = 2048
    rate_limit_auth_per_minute: int = 10
    rate_limit_analyze_per_minute: int = 30
    rate_limit_upload_per_minute: int = 8
    demo_mode: bool = True
    docs_url: str = "/docs"

    @property
    def dataset_dir(self) -> Path:
        return ML_DIR / "datasets"

    @property
    def artifact_path(self) -> Path:
        return Path(self.ml_artifact_dir) / self.ml_model_file

    @property
    def metadata_path(self) -> Path:
        return Path(self.ml_artifact_dir) / self.ml_metadata_file


@lru_cache
def get_settings() -> Settings:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    Path(ML_DIR / "artifacts").mkdir(parents=True, exist_ok=True)
    Path(ML_DIR / "tmp_audio").mkdir(parents=True, exist_ok=True)
    return Settings()


settings = get_settings()
