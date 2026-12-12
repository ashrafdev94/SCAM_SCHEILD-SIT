"""Evaluate a persisted model on a held-out split and report real metrics."""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BASE_DIR))

from ml.training import prepare_dataset  # noqa: E402
from ml.training.train_model import MODEL_PATH, metrics_dict  # noqa: E402

OUTPUT_DIR = BASE_DIR / "ml" / "evaluation"


def evaluate(seed: int = 42) -> dict:
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Model artifact not found. Run train_model.py first.")
    model = joblib.load(MODEL_PATH)
    df, _ = prepare_dataset.prepare(seed=seed)
    y = (df["label"] == "scam").astype(int).to_numpy()
    X = df["clean_text"].to_numpy()
    _, X_test, _, y_test = train_test_split(
        X, y, test_size=0.15, stratify=y, random_state=seed
    )
    pred = model.predict(X_test)
    metrics = metrics_dict(y_test, pred)
    metrics["classification_report"] = classification_report(
        y_test, pred, target_names=["legit", "scam"], output_dict=True
    )
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    payload = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "metrics": metrics,
    }
    (OUTPUT_DIR / "latest_evaluation.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate the persisted classifier")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    print(json.dumps(evaluate(seed=args.seed), indent=2))


if __name__ == "__main__":
    main()
