"""Central, explainable risk assessment.

Weights and bands are configurable. Missing components are renormalised instead
of being treated as zero. The model's calibrated score is reported separately
from the risk score and is never described as a probability of financial loss.
"""
from __future__ import annotations

from dataclasses import dataclass, field

RISK_BANDS = [
    (75.0, "CRITICAL"),
    (50.0, "HIGH"),
    (25.0, "MEDIUM"),
    (0.0, "LOW"),
]

# Component weights (renormalised over whichever components are available).
ML_WEIGHT = 0.5
RULE_WEIGHT = 0.5

CATEGORY_NAMES = {
    "otp-theft": "OTP Theft",
    "banking-impersonation": "Banking Impersonation",
    "upi-fraud": "UPI Payment Fraud",
    "kyc-fraud": "KYC Fraud",
    "payment-urgency": "Payment Urgency",
    "account-suspension": "Account Suspension Threat",
    "fake-rewards": "Fake Rewards",
    "remote-access": "Remote Access Fraud",
    "government-impersonation": "Government Impersonation",
    "investment-fraud": "Investment Fraud",
    "job-fraud": "Job Fraud",
    "courier-fraud": "Courier Fraud",
    "social-engineering": "Social Engineering",
    "phishing": "Phishing",
    "general-sms-spam": "General SMS Spam",
    "unclassified": "Unclassified",
    "none": "No category",
}


@dataclass
class RiskInput:
    analysis_type: str
    ml_probability: float | None = None
    ml_label: str | None = None
    model_version: str | None = None
    rule_matches: list[dict] = field(default_factory=list)
    url_evidence: list[dict] = field(default_factory=list)
    url_valid: bool | None = None
    transcript_quality: str | None = None


@dataclass
class RiskResult:
    score: float
    level: str
    classification: str
    category: str
    category_label: str
    explanation: str
    recommendations: list[str]
    model_confidence: float | None
    assessment_confidence: str
    evidence: list[dict]
    limitations: list[str]
    components: dict


def band_for(score: float) -> str:
    for threshold, label in RISK_BANDS:
        if score >= threshold:
            return label
    return "LOW"


def _rule_component(rule_matches: list[dict]) -> float:
    if not rule_matches:
        return 0.0
    # Probabilistic OR: independent indicators reinforce each other with a cap.
    remaining = 1.0
    for r in rule_matches:
        remaining *= 1.0 - min(0.95, max(0.0, float(r.get("weight", 0)) / 100.0))
    score = (1.0 - remaining) * 100.0
    # A single low-weight keyword must not create a high score.
    return min(100.0, score)


def _url_component(url_evidence: list[dict], url_valid: bool | None) -> tuple[float, bool]:
    """Return (component score, valid flag). Falls back to structural score."""
    if url_valid is False:
        return 55.0, False
    if not url_evidence:
        return 0.0, True
    remaining = 1.0
    for e in url_evidence:
        remaining *= 1.0 - min(0.95, max(0.0, float(e.get("weight", 0)) / 100.0))
    return min(100.0, (1.0 - remaining) * 100.0), True


def _top_category(rule_matches: list[dict], analysis_type: str) -> str:
    if not rule_matches:
        return "unclassified" if analysis_type == "text" else "none"
    totals: dict[str, float] = {}
    for r in rule_matches:
        totals[r["category"]] = totals.get(r["category"], 0.0) + float(r["weight"])
    return max(totals.items(), key=lambda kv: kv[1])[0]


def _dedupe_actions(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        key = item.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append(item.strip())
    return out


def assess(risk_input: RiskInput) -> RiskResult:
    evidence: list[dict] = []
    limitations: list[str] = [
        "ScamShield AI provides a risk assessment, not a guarantee. Some scams will not be detected.",
    ]
    recommendations = [
        "Do not share OTPs, PINs, passwords or card details with anyone.",
        "Verify the sender through the official app or a number you find yourself.",
    ]

    components: dict[str, float | None] = {
        "ml": None,
        "rules": None,
        "url": None,
        "corroboration_boost": 0.0,
    }
    weighted: list[tuple[float, float]] = []

    risk_matches = [r for r in risk_input.rule_matches if r.get("effect") != "trust"]
    trust_matches = [r for r in risk_input.rule_matches if r.get("effect") == "trust"]

    if risk_input.ml_probability is not None:
        ml_probability = max(0.0, min(1.0, risk_input.ml_probability))
        # A standard transaction/OTP notice with no other evidence gets a
        # documented benign-context reduction. It never proves safety.
        if trust_matches and not risk_matches:
            ml_probability *= 0.35
            components["trust_context"] = 0.35
        ml_score = ml_probability * 100.0
        components["ml"] = round(ml_score, 1)
        weighted.append((ml_score, ML_WEIGHT))
    else:
        limitations.append(
            "The machine-learning classifier was unavailable for this analysis. "
            "The score uses rule evidence only."
        )

    if trust_matches:
        evidence.append(
            {
                "source": "trust",
                "rule_id": trust_matches[0]["rule_id"],
                "category": "legitimate-context",
                "severity": "low",
                "weight": 0,
                "explanation": trust_matches[0]["explanation"],
                "action": "Check the transaction in your bank app. Do not act on the message alone.",
                "matches": trust_matches[0].get("matches", []),
            }
        )
        limitations.append(
            "A standard transaction/OTP format was detected. This lowers the score but can be imitated by fraudsters."
        )

    if risk_matches:
        rule_score = _rule_component(risk_matches)
        components["rules"] = round(rule_score, 1)
        weighted.append((rule_score, RULE_WEIGHT))
        for r in risk_matches:
            evidence.append(
                {
                    "source": "rule",
                    "rule_id": r["rule_id"],
                    "category": r["category"],
                    "severity": r["severity"],
                    "weight": r["weight"],
                    "explanation": r["explanation"],
                    "action": r["action"],
                    "matches": r.get("matches", []),
                }
            )
            if r.get("action"):
                recommendations.append(r["action"])

    if risk_input.analysis_type in {"url", "text", "email", "document", "qr"} and (
        risk_input.url_evidence or risk_input.url_valid is not None
    ):
        url_score, _valid = _url_component(risk_input.url_evidence, risk_input.url_valid)
        components["url"] = round(url_score, 1)
        weighted.append((url_score, 0.55))
        for e in risk_input.url_evidence:
            evidence.append(
                {
                    "source": "url",
                    "rule_id": e.get("rule_id"),
                    "category": "phishing",
                    "severity": e.get("severity"),
                    "weight": e.get("weight"),
                    "explanation": f"{e.get('title')}: {e.get('detail')}",
                    "action": "Do not open or log in through this link.",
                    "matches": [{"evidence": str(e.get("evidence", ""))[:280]}],
                }
            )

    if weighted:
        total_weight = sum(w for _, w in weighted)
        score = sum(s * w for s, w in weighted) / total_weight

        # Corroboration: independent signals agreeing raises confidence.
        ml_high = risk_input.ml_probability is not None and risk_input.ml_probability >= 0.6
        rules_high = components.get("rules") is not None and float(components["rules"]) >= 50
        if ml_high and rules_high:
            score += 8.0
            components["corroboration_boost"] = 8.0

        # A lone weak keyword cannot make a message look dangerous.
        if len(risk_input.rule_matches) == 1 and not ml_high:
            score = min(score, 48.0)

        # Severe evidence overrides the weak-single-match cap.
        critical = [r for r in risk_matches if r.get("severity") == "critical"]
        if critical:
            score = max(score, 75.0)
        high_evidence = [r for r in risk_matches if r.get("severity") == "high"]
        if len(high_evidence) >= 2:
            score = max(score, 60.0)
    else:
        score = 0.0

    score = round(max(0.0, min(100.0, score)), 1)
    level = band_for(score)
    category = _top_category(risk_matches, risk_input.analysis_type)

    if risk_input.analysis_type == "url":
        classification = "scam" if score >= 50 else ("suspicious" if score >= 25 else "likely_safe")
    else:
        classification = "scam" if score >= 50 else ("suspicious" if score >= 25 else "likely_legit")
        if risk_input.ml_label == "legit" and not risk_matches and score < 25:
            classification = "likely_legit"

    # Confidence is about the assessment, not the chance of loss.
    signals = sum(
        1
        for present in (
            risk_input.ml_probability is not None,
            bool(risk_input.rule_matches),
            bool(risk_input.url_evidence),
        )
        if present
    )
    assessment_confidence = "high" if signals >= 2 and score >= 50 else ("medium" if signals >= 1 else "low")

    category_label = CATEGORY_NAMES.get(category, category)
    if classification in {"scam", "suspicious"}:
        headline = (
            f"Multiple fraud indicators were found ({category_label})."
            if len(risk_input.rule_matches) >= 2
            else f"A fraud indicator was found ({category_label})."
        )
        explanation = f"{headline} The combined risk score is {score}/100 ({level})."
    elif score >= 10:
        explanation = (
            f"Some weak indicators were found, but they are not enough to call this a scam "
            f"(risk {score}/100, {level}). Stay careful."
        )
    else:
        explanation = (
            f"No strong fraud indicators were found (risk {score}/100, {level}). "
            "This does not prove the message is safe."
        )

    if risk_input.analysis_type == "audio":
        limitations.append(
            "Speech-to-text errors can hide or add words. Check the transcript against the audio."
        )
        if risk_input.transcript_quality == "short":
            limitations.append("The transcript is very short, so the assessment has limited evidence.")

    if risk_input.analysis_type == "url":
        recommendations.append(
            "Type the official website address yourself instead of following the link."
        )
        limitations.append("The URL itself was not opened, so its content was not checked.")
    elif risk_input.analysis_type == "email":
        limitations.append("Email links and attachments were inspected statically and not executed or fetched.")
    elif risk_input.analysis_type == "document":
        limitations.append("Document text and metadata were extracted statically; macros and scripts were not executed.")
    elif risk_input.analysis_type == "qr":
        limitations.append("QR payload was decoded locally; destination URLs were not fetched.")

    if score < 25:
        recommendations = _dedupe_actions(recommendations)
    else:
        recommendations = _dedupe_actions(
            recommendations
            + [
                "If money was already sent, call your bank's official helpline and report the fraud.",
                "Report cyber fraud in India at cybercrime.gov.in or on the 1930 helpline.",
            ]
        )

    return RiskResult(
        score=score,
        level=level,
        classification=classification,
        category=category,
        category_label=category_label,
        explanation=explanation,
        recommendations=recommendations[:8],
        model_confidence=(
            round(float(risk_input.ml_probability), 4)
            if risk_input.ml_probability is not None
            else None
        ),
        assessment_confidence=assessment_confidence,
        evidence=evidence,
        limitations=limitations,
        components=components,
    )
