"""Prepare the labelled dataset used to train the text scam classifier.

Sources
1. UCI SMS Spam Collection (public benchmark, English) - general SMS phishing.
2. Curated Indian banking / UPI / impersonation examples reviewed by the project
   team. These are demonstration examples written for this project, not real
   customer messages.

The SMS benchmark is NOT a representation of Indian financial fraud. The curated
set is small and must be expanded with independently reviewed, consented data
before production use.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

import pandas as pd

from ml.inference.preprocessing import clean_text

BASE_DIR = Path(__file__).resolve().parents[2]
DATASET_DIR = BASE_DIR / "ml" / "datasets"
SMS_PATH = DATASET_DIR / "sms.tsv"
CURATED_PATH = DATASET_DIR / "curated_indian_scams.csv"
PREPARED_PATH = DATASET_DIR / "prepared.csv"
REPORT_PATH = DATASET_DIR / "preparation_report.json"


def _fingerprint(text: str) -> str:
    norm = re.sub(r"\s+", " ", (text or "").strip().lower())
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()


def load_sms(path: Path = SMS_PATH) -> pd.DataFrame:
    if not path.exists():
        raise FileNotFoundError(f"SMS dataset missing: {path}")
    df = pd.read_csv(path, sep="\t", header=None, names=["label", "text"])
    df["label"] = df["label"].str.strip().str.lower().map({"ham": "legit", "spam": "scam"})
    df["category"] = df["label"].map({"scam": "general-sms-spam", "legit": "legitimate-sms"})
    df["source"] = "uci-sms-spam-collection"
    return df.dropna(subset=["label", "text"])


def load_curated(path: Path = CURATED_PATH) -> pd.DataFrame:
    if not path.exists():
        raise FileNotFoundError(f"Curated dataset missing: {path}")
    df = pd.read_csv(path)
    missing = {"text", "label", "category"} - set(df.columns)
    if missing:
        raise ValueError(f"Curated dataset missing columns: {sorted(missing)}")
    df["label"] = df["label"].str.strip().str.lower()
    invalid = ~df["label"].isin({"scam", "legit"})
    if invalid.any():
        raise ValueError(f"{int(invalid.sum())} curated rows have an invalid label")
    if "source" not in df.columns:
        df["source"] = "curated-indian-examples"
    return df


def prepare(seed: int = 42) -> tuple[pd.DataFrame, dict]:
    sms = load_sms()
    curated = load_curated()
    combined = pd.concat([sms, curated], ignore_index=True)

    before = len(combined)
    combined["text"] = combined["text"].astype(str).str.strip()
    combined = combined[combined["text"].str.len() >= 8]
    combined = combined.drop_duplicates(subset=["text"], keep="first")

    # Remove contradictory duplicates (same text labelled both ways).
    grouped = combined.groupby("text")["label"].nunique()
    contradictions = set(grouped[grouped > 1].index)
    combined = combined[~combined["text"].isin(contradictions)]

    combined["clean_text"] = combined["text"].map(clean_text)
    combined = combined[combined["clean_text"].str.len() > 0]
    combined["fingerprint"] = combined["text"].map(_fingerprint)
    combined = combined.drop_duplicates(subset=["fingerprint"], keep="first")
    combined = combined.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    report = {
        "rows_before_dedup": before,
        "rows_used": int(len(combined)),
        "duplicates_removed": int(before - len(combined)),
        "contradictory_texts_removed": int(len(contradictions)),
        "label_counts": {k: int(v) for k, v in combined["label"].value_counts().items()},
        "sources": {k: int(v) for k, v in combined["source"].value_counts().items()},
        "curated_rows": int(len(curated)),
        "seed": seed,
        "note": (
            "UCI SMS Spam Collection + curated Indian demonstration examples. "
            "The benchmark does not represent all Indian financial scams."
        ),
    }
    combined[["text", "label", "category", "source", "clean_text", "fingerprint"]].to_csv(
        PREPARED_PATH, index=False
    )
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return combined, report


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare the scam text dataset")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    _, report = prepare(seed=args.seed)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
