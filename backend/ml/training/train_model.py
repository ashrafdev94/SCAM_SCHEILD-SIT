"""Train and evaluate the text scam classifier.

Pipeline: dataset -> validation -> dedup -> cleaning -> stratified 70/15/15 split
-> TF-IDF -> Logistic Regression vs calibrated Linear SVM -> model selection on
validation -> final test evaluation -> persisted pipeline + metadata.

Model selection never touches the test split.
"""
from __future__ import annotations

import argparse
import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

BASE_DIR = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = BASE_DIR / "ml" / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "text_scam_pipeline.joblib"
METADATA_PATH = ARTIFACT_DIR / "model_metadata.json"

sys.path.insert(0, str(BASE_DIR))

from ml.training import prepare_dataset  # noqa: E402


def metrics_dict(y_true, y_pred) -> dict:
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "false_positive_rate": round(float(fp / (fp + tn)) if (fp + tn) else 0.0, 4),
        "false_negative_rate": round(float(fn / (fn + tp)) if (fn + tp) else 0.0, 4),
        "support": int(len(y_true)),
    }


def build_candidates() -> dict[str, Pipeline]:
    word_tfidf = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=2,
        max_features=60000,
        sublinear_tf=True,
        strip_accents="unicode",
    )
    char_tfidf = TfidfVectorizer(
        analyzer="char_wb",
        ngram_range=(3, 5),
        min_df=2,
        max_features=80000,
        sublinear_tf=True,
    )
    return {
        "tfidf_logreg": Pipeline(
            [
                ("tfidf", word_tfidf),
                (
                    "clf",
                    LogisticRegression(
                        C=3.0, max_iter=2000, class_weight="balanced", solver="liblinear"
                    ),
                ),
            ]
        ),
        "tfidf_char_svm": Pipeline(
            [
                ("tfidf", char_tfidf),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=0.6, class_weight="balanced", max_iter=5000), cv=3
                    ),
                ),
            ]
        ),
        "tfidf_word_char_svm": Pipeline(
            [
                (
                    "features",
                    FeatureUnion(
                        [
                            ("word", TfidfVectorizer(
                                ngram_range=(1, 2), min_df=2, max_features=60000, sublinear_tf=True
                            )),
                            ("char", TfidfVectorizer(
                                analyzer="char_wb", ngram_range=(3, 5), min_df=3,
                                max_features=80000, sublinear_tf=True
                            )),
                        ]
                    ),
                ),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=0.5, class_weight="balanced", max_iter=5000), cv=3
                    ),
                ),
            ]
        ),
    }


def train(seed: int = 42, test_size: float = 0.15, val_size: float = 0.15) -> dict:
    df, prep_report = prepare_dataset.prepare(seed=seed)
    y = (df["label"] == "scam").astype(int).to_numpy()
    X = df["clean_text"].to_numpy()
    curated = (df["source"] == "curated-indian").to_numpy()

    X_rest, X_test, y_rest, y_test, c_rest, _c_test = train_test_split(
        X, y, curated, test_size=test_size, stratify=y, random_state=seed
    )
    val_fraction = val_size / (1.0 - test_size)
    X_train, X_val, y_train, y_val, c_train, _c_val = train_test_split(
        X_rest, y_rest, c_rest, test_size=val_fraction, stratify=y_rest, random_state=seed
    )

    # The curated Indian set is small but domain-critical. Duplicate it in the
    # TRAINING set only (never before the split, which would leak into test).
    curated_repeat = 6
    if c_train.any():
        X_train = np.concatenate([X_train] + [X_train[c_train]] * (curated_repeat - 1))
        y_train = np.concatenate([y_train] + [y_train[c_train]] * (curated_repeat - 1))

    candidates = build_candidates()
    selection: dict[str, dict] = {}
    best_name, best_score, best_model = None, -1.0, None
    for name, pipeline in candidates.items():
        pipeline.fit(X_train, y_train)
        val_pred = pipeline.predict(X_val)
        m = metrics_dict(y_val, val_pred)
        selection[name] = m
        if m["f1"] > best_score:
            best_name, best_score, best_model = name, m["f1"], pipeline

    # Refit the selected configuration on train + validation, then test once.
    X_fit = np.concatenate([X_train, X_val])
    y_fit = np.concatenate([y_train, y_val])
    final_model = build_candidates()[best_name]
    final_model.fit(X_fit, y_fit)
    test_pred = final_model.predict(X_test)
    test_metrics = metrics_dict(y_test, test_pred)

    version = datetime.now(timezone.utc).strftime("v%Y%m%d.%H%M%S")
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(final_model, MODEL_PATH)

    metadata = {
        "version": version,
        "algorithm": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "random_seed": seed,
        "split": {
            "train": int(len(X_train)),
            "validation": int(len(X_val)),
            "test": int(len(X_test)),
            "curated_repeat_in_train": curated_repeat,
        },
        "selection_metrics": selection,
        "test_metrics": test_metrics,
        "dataset": prep_report,
        "sklearn_version": sklearn.__version__,
        "python_version": platform.python_version(),
        "limitations": [
            "Trained mostly on public English SMS spam plus a small curated Indian set.",
            "A high confidence score is a calibrated model output, not a fraud probability.",
            "Transcription and multilingual errors can reduce accuracy.",
            "The model must be re-evaluated on independent, current fraud data.",
        ],
        "artifact": str(MODEL_PATH.relative_to(BASE_DIR)),
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the ScamShield text classifier")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    metadata = train(seed=args.seed)
    print(json.dumps({k: metadata[k] for k in ("version", "algorithm", "test_metrics")}, indent=2))


if __name__ == "__main__":
    main()
