# Model card — text scam classifier

## Intended use

Estimate whether a short message shows signs of a scam, as one signal inside a hybrid risk
assessment. It supports a human decision. It does not make one alone.

## Not intended for

- Proving that a message is fraudulent or safe.
- Legal, financial or law-enforcement decisions.
- Language coverage beyond what has been validated.
- Detecting fraud in long documents, images or speech directly (speech is transcribed first).

## Data

| Source | Rows | Notes |
| --- | --- | --- |
| UCI SMS Spam Collection | 5,574 | Public English SMS benchmark, labelled ham/spam |
| Curated Indian demonstration set | ~110 | Hand-written KYC, OTP, UPI, job, courier, government, investment examples plus legitimate bank alerts |

The curated set is **demonstration data**, not real customer data. It is small and cannot represent
all Indian financial fraud. The benchmark's English SMS spam is not a proxy for Indian banking
fraud.

Deduplication removes repeated texts and contradictory labels. The curated rows are duplicated in
the **training split only** (factor 6) so that the small domain set has more influence. Because the
duplication happens after the stratified split, validation and test remain untouched.

## Pipeline

1. Normalise Unicode, lowercase, collapse whitespace.
2. Replace URLs, emails, phone numbers and long digit runs with generic tokens.
3. TF-IDF features: word unigrams/bigrams (60k) and character 3–5-grams (80k).
4. Linear SVM (`class_weight=balanced`, C=0.5), calibrated with `CalibratedClassifierCV(cv=3)`.
5. Compare with TF-IDF + Logistic Regression and char-only SVM on the validation split.
6. Refit the winner on train + validation, then evaluate once on the test split.
7. Persist the entire pipeline (vectorizer + classifier) with Joblib.

## Current metrics (seed 42, latest artifact)

| Metric | Value |
| --- | --- |
| Accuracy | 0.9860 |
| Precision (scam) | 0.9700 |
| Recall (scam) | 0.9238 |
| F1 (scam) | 0.9463 |
| False-positive rate | 0.44% (3 of 683 negatives) |
| False-negative rate | 7.62% (8 of 105 positives) |
| Test support | 788 |

Confusion matrix: TN 680, FP 3, FN 8, TP 97.

These numbers are reproducible with `python -m ml.training.train_model`. They describe the held-out
split of this specific dataset, not real-world performance.

## Calibration and confidence

The SVM is wrapped in a calibrator, so `predict_proba` is a calibrated model score for this
training distribution. It is **not** a probability that the user will lose money. The UI labels it
"Model confidence" and the risk score is separate.

## Known weaknesses

- English SMS spam dominates the data. Hinglish and other Indian-language patterns are thin.
- Short legitimate alerts that look similar to spam can score as suspicious.
- Novel scam wording may be missed (false negatives).
- Numbers, URLs and names are normalised away, so very specific attacks need rules.
- The benign-context rule can be mimicked by an attacker; it only lowers a model-only score when no
  risk rule matched.
- The dataset needs expansion with independently reviewed, consented, current examples.

## Evaluation requirements before production

- Collect a reviewed holdout from the target population, including legitimate bank alerts.
- Measure precision/recall per category, not only overall accuracy.
- Re-tune risk bands against this holdout.
- Monitor drift and review false positives monthly.
- Document every model version and its training metadata (already stored in `model_versions` and
  `model_metadata.json`).
