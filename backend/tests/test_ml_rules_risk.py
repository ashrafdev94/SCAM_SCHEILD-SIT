import json
from pathlib import Path

import pytest

from app.services import risk_engine
from app.services.rules import evaluate_rules, mask_sample_quotes
from app.services.url_scanner import scan_url
from ml.inference.predict import MODEL_PATH, ModelUnavailable, predictor
from ml.inference.preprocessing import clean_text, extract_urls, text_fingerprint


def test_artifact_exists_and_loads():
    assert MODEL_PATH.exists(), "Train the model before running tests"
    metadata = json.loads((Path(MODEL_PATH).parent / "model_metadata.json").read_text())
    assert metadata["version"]
    assert metadata["test_metrics"]["f1"] > 0.85
    assert metadata["dataset"]["rows_used"] > 5000


def test_predictor_returns_probability():
    result = predictor.predict("Your account will be blocked. Share your OTP immediately.")
    assert result.label in {"scam", "legit"}
    assert 0.0 <= result.scam_probability <= 1.0
    assert result.model_version


def test_predictor_rejects_empty_text():
    with pytest.raises(ValueError):
        predictor.predict("   ")


def test_model_unavailable_is_loud(tmp_path):
    from ml.inference.predict import TextScamPredictor

    missing = TextScamPredictor(tmp_path / "missing.joblib", tmp_path / "missing.json")
    with pytest.raises(ModelUnavailable):
        missing.predict("hello there")


def test_preprocessing_normalises():
    cleaned = clean_text(
        "Dear Customer! Call +91 9876543210 or visit https://sbi-kyc-verify.top/update ₹5,000 OTP 483920"
    )
    assert "urltoken" in cleaned
    assert "phonetoken" in cleaned
    assert "numtoken" in cleaned
    assert "483920" not in cleaned
    assert cleaned == cleaned.lower()


def test_extract_urls():
    urls = extract_urls("Visit https://sbi.co.in and http://bad-domain.top/pay")
    assert any("sbi.co.in" in url for url in urls)
    assert any("bad-domain.top" in url for url in urls)


def test_fingerprint_is_stable():
    assert text_fingerprint("Hello  World") == text_fingerprint("Hello World")


def test_otp_share_rule_matches():
    matches = evaluate_rules("Please share the OTP you received so I can verify your account.")
    ids = {match["rule_id"] for match in matches}
    assert "OTP-SHARE-001" in ids


def test_negation_suppresses_otp_rule():
    matches = evaluate_rules("Never share your OTP with anyone, not even bank staff.")
    ids = {match["rule_id"] for match in matches}
    assert "OTP-SHARE-001" not in ids


def test_quoted_sample_is_masked():
    text = 'Example: "Share the OTP with the officer to unblock the account."'
    masked = mask_sample_quotes(text)
    assert "OTP" not in masked
    matches = evaluate_rules(text)
    assert "OTP-SHARE-001" not in {match["rule_id"] for match in matches}


def test_single_keyword_does_not_create_high_risk():
    matches = evaluate_rules("Please call our customer care number for your query.")
    risk = risk_engine.assess(
        risk_engine.RiskInput(
            analysis_type="text", ml_probability=0.2, ml_label="legit", rule_matches=matches
        )
    )
    assert risk.level == "LOW"


def test_missing_ml_renormalises_and_reports_limitation():
    matches = evaluate_rules("Your KYC has expired. Complete KYC immediately at http://bank-kyc.top")
    risk = risk_engine.assess(
        risk_engine.RiskInput(analysis_type="text", ml_probability=None, rule_matches=matches)
    )
    assert risk.score > 0
    assert any("unavailable" in limitation.lower() for limitation in risk.limitations)
    assert risk.components["ml"] is None


def test_critical_rule_sets_floor():
    matches = [
        {
            "rule_id": "REMOTE-ACCESS-012",
            "category": "remote-access",
            "severity": "critical",
            "weight": 34,
            "explanation": "Remote access",
            "action": "Stop",
            "matches": [{"evidence": "anydesk", "start": 0, "end": 7}],
        }
    ]
    risk = risk_engine.assess(
        risk_engine.RiskInput(analysis_type="text", ml_probability=0.35, rule_matches=matches)
    )
    assert risk.score >= 74
    assert risk.level == "CRITICAL"


def test_risk_bands():
    assert risk_engine.band_for(0) == "LOW"
    assert risk_engine.band_for(24.9) == "LOW"
    assert risk_engine.band_for(25) == "MEDIUM"
    assert risk_engine.band_for(50) == "HIGH"
    assert risk_engine.band_for(75) == "CRITICAL"
    assert risk_engine.band_for(100) == "CRITICAL"


@pytest.mark.parametrize(
    "url,expected",
    [
        ("http://192.168.10.24/pay", True),
        ("http://bit.ly/abc", True),
        ("http://xn--80ak6aa92e.com", True),
        ("http://sbi-kyc-verify.top/update", True),
        ("https://www.onlinesbi.sbi/", False),
        ("https://cybercrime.gov.in/", False),
    ],
)
def test_url_evidence(url, expected):
    result = scan_url(url)
    assert result.valid is True
    assert bool(result.evidence) is expected


def test_invalid_url_is_reported():
    result = scan_url("not a url")
    assert result.valid is False
    assert result.score >= 0


def test_url_is_never_malicious_by_default():
    result = scan_url("https://example.com/about")
    assert result.valid
    assert result.score < 25
