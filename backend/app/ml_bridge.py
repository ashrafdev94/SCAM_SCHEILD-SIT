"""Single place the backend talks to the ML package."""
from ml.inference.predict import ModelUnavailable, predictor


def model_available() -> bool:
    return predictor.is_available


def model_info() -> dict:
    metadata = predictor.metadata
    return {
        "available": predictor.is_available,
        "version": metadata.get("version"),
        "algorithm": metadata.get("algorithm"),
        "trained_at": metadata.get("trained_at"),
        "test_metrics": metadata.get("test_metrics"),
        "dataset": metadata.get("dataset"),
        "limitations": metadata.get("limitations", []),
    }


__all__ = ["model_available", "model_info", "ModelUnavailable", "predictor"]
