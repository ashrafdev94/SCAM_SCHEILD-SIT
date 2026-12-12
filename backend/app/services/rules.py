"""Configurable threat-intelligence rules.

Rules live in code as defaults and can be overridden in the detection_rules
table (enabled flag, weight, patterns). Matching is regex-based and runs on the
original message so the UI can highlight exact evidence spans.

Guard rails:
* A negation word shortly before a match ("never share your OTP") suppresses it.
* Quoted sample text introduced by "example:", "sample:" or "message:" is masked.
* A single keyword never decides the outcome; the risk engine combines all
  evidence and requires a minimum amount of corroboration.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from sqlalchemy.orm import Session

from app.models.intel import DetectionRule

NEGATION_RE = re.compile(
    r"(?i)\b(never|do not|don'?t|dont|does not|not|no need to|should not|shouldn'?t|avoid|never ever)\b"
)
SAMPLE_INTRO_RE = re.compile(r"(?i)\b(example|sample|quoted|quote|message)\s*[:\-]\s*$")

QUOTE_SPANS = [(chr(34), chr(34)), ("\u201c", "\u201d"), ("\u2018", "\u2019")]


@dataclass
class RuleSpec:
    rule_id: str
    category: str
    severity: str  # low / medium / high / critical
    weight: float
    patterns: list[str]
    explanation: str
    action: str
    applies_to: tuple[str, ...] = ("text", "audio")
    min_matches: int = 1
    enabled: bool = True
    effect: str = "risk"  # "risk" or "trust" (a benign-context signal)


DEFAULT_RULES: list[RuleSpec] = [
    # ---- OTP theft -------------------------------------------------------
    RuleSpec(
        "OTP-SHARE-001", "otp-theft", "critical", 34,
        [
            r"(?i)\b(?:share|send|forward|give|provide|tell|batao|bata dijiye|share karein)\b[^.\n]{0,45}\b(?:otp|o\.t\.p|one[- ]time password|verification code|6[- ]digit code|pin)\b",
            r"(?i)\b(?:otp|verification code|pin)\b[^.\n]{0,35}\b(?:share|send|forward|batao|bata dijiye|tell me|provide)\b",
            r"(?i)\b(?:read out|read me|read the|bol dijiye)\b[^.\n]{0,30}\b(?:otp|code|pin)\b",
        ],
        "The message asks you to share an OTP, PIN or verification code. Banks and legitimate services never ask for these.",
        "Never share an OTP or PIN. End the conversation and contact your bank using its official number.",
        min_matches=1,
    ),
    RuleSpec(
        "OTP-DELIVERY-002", "otp-theft", "high", 24,
        [
            r"(?i)\b(?:delivery|deliver|courier|parcel)\b[^.\n]{0,80}\b(?:otp|code)\b",
            r"(?i)\b(?:otp|code)\b[^.\n]{0,60}\b(?:delivery agent|courier|delivery boy)\b",
        ],
        "The message links an OTP to a parcel delivery. Delivery staff should not need your OTP.",
        "Do not share delivery OTPs. Track the parcel only in the official courier app.",
    ),
    # ---- Banking impersonation ------------------------------------------
    RuleSpec(
        "BANK-KYC-003", "kyc-fraud", "high", 26,
        [
            r"(?i)\bkyc\b[^.\n]{0,70}\b(?:expire|expired|pending|suspend|block|deactivat|freeze|update|verify)\b",
            r"(?i)\b(?:complete|update|re-?do|verify)\b[^.\n]{0,45}\b(?:kyc|re-?kyc|video kyc)\b",
            r"(?i)\bpan\b[^.\n]{0,50}\b(?:update|link|deactivat|block|suspend)\b",
        ],
        "The message asks you to update or verify KYC/PAN details. Fraudsters use this to steal credentials.",
        "Open your bank app or website directly. Do not use links in a message.",
    ),
    RuleSpec(
        "BANK-SUSPEND-004", "account-suspension", "high", 24,
        [
            r"(?i)\b(?:account|a/c|card|net ?banking|wallet|upi|sim)\b[^.\n]{0,55}\b(?:will be|has been|is|are)\b[^.\n]{0,20}\b(?:blocked|suspended|frozen|deactivated|disabled|closed|locked)\b",
            r"(?i)\b(?:blocked|suspended|frozen|deactivated|locked)\b[^.\n]{0,30}\b(?:within|in)\b[^.\n]{0,15}\b(?:\d+\s*(?:hours?|hrs?|minutes?)|today|tonight)\b",
            r"(?i)\b(?:band ho jayega|band kar diya jayega|freeze ho jayega)\b",
        ],
        "The message threatens that your account will be blocked. This is a common pressure tactic.",
        "Do not act through the message. Check your account status in the official app.",
    ),
    RuleSpec(
        "BANK-CREDENTIALS-005", "phishing", "critical", 30,
        [
            r"(?i)\b(?:enter|submit|confirm|share|provide)\b[^.\n]{0,40}\b(?:password|passcode|net ?banking id|user ?id|card number|cvv|debit card|credit card)\b",
            r"(?i)\b(?:click|login|log in|sign in)\b[^.\n]{0,40}\b(?:link|here)\b[^.\n]{0,45}\b(?:password|id|card|cvv)\b",
        ],
        "The message asks for banking credentials or card data. No bank should request these by message.",
        "Never enter credentials after following a link. Close it and contact your bank directly.",
    ),
    # ---- UPI fraud -------------------------------------------------------
    RuleSpec(
        "UPI-PIN-RECEIVE-006", "upi-fraud", "critical", 32,
        [
            r"(?i)\b(?:enter|type|submit)\b[^.\n]{0,30}\b(?:upi\s*pin|mpin|pin)\b[^.\n]{0,60}\b(?:receive|get|accept|refund|cashback|credit)\b",
            r"(?i)\b(?:receive|get|accept|refund|cashback)\b[^.\n]{0,55}\b(?:enter|type|submit)\b[^.\n]{0,20}\b(?:upi\s*pin|mpin|pin)\b",
            r"(?i)\b(?:scan|approve|accept)\b[^.\n]{0,35}\b(?:qr|request|collect request)\b[^.\n]{0,50}\b(?:receive|get money|payment)\b",
            r"(?i)\b(?:upi pin)\b[^.\n]{0,25}\b(?:receive|receive money|paise receive)\b",
        ],
        "UPI PINs are only needed to SEND money, never to receive it. This request can empty your account.",
        "Do not approve the request or enter your PIN. Reject unknown collect requests.",
    ),
    RuleSpec(
        "UPI-COLLECT-007", "upi-fraud", "high", 22,
        [
            r"(?i)\b(?:collect request|payment request|approve the request|accept the request)\b",
            r"(?i)\b(?:someone sent you|you have received)\b[^.\n]{0,40}\brs\.?\s?[\d,]+\b",
        ],
        "The message mentions a collect or payment request. Approving it can send money out of your account.",
        "Read every UPI request carefully in your payment app and reject anything you did not initiate.",
    ),
    # ---- Amounts / urgency ----------------------------------------------
    RuleSpec(
        "PAY-URGENT-008", "payment-urgency", "medium", 14,
        [
            r"(?i)\b(?:pay|transfer|send|deposit|bhejo|bhejein|jama)\b[^.\n]{0,45}\b(?:immediately|urgently|right now|within \d+\s*(?:minutes?|hours?)|today|turant|abhi)\b",
            r"(?i)\b(?:immediately|urgently|turant|abhi)\b[^.\n]{0,40}\b(?:pay|transfer|send|deposit|bhejo|bhejein)\b",
        ],
        "The message creates time pressure to pay or transfer money.",
        "Slow down. Verify the request through an official channel you find yourself.",
    ),
    RuleSpec(
        "PAY-FEE-009", "fake-rewards", "medium", 16,
        [
            r"(?i)\b(?:pay|send|deposit|bhejein|jama)\b[^.\n]{0,25}\b(?:processing|registration|joining|verification|clearance|customs|delivery|courier|tax|fee|charge|penalty)\b",
            r"(?i)\b(?:processing|registration|joining|verification|clearance|customs|delivery|courier)\b[^.\n]{0,20}\b(?:fee|charge|penalty)\b",
        ],
        "The message asks for a fee to release a reward, parcel or service.",
        "Do not pay to claim a prize. Genuine refunds and prizes never require an advance fee.",
    ),
    # ---- Rewards / lottery ----------------------------------------------
    RuleSpec(
        "REWARD-WON-010", "fake-rewards", "high", 24,
        [
            r"(?i)\b(?:you|your (?:number|mobile|entry))\b[^.\n]{0,20}\b(?:won|have won|has won|jeeta|jeet liya)\b",
            r"(?i)\b(?:congratulations|badhai ho)\b[^.\n]{0,50}\b(?:won|prize|inaam|lucky draw|lottery|kbc)\b",
            r"(?i)\b(?:lottery|jackpot|kbc|lucky draw|mega prize)\b",
        ],
        "The message claims you won a prize or lottery. Advance-fee prize scams are very common.",
        "Do not pay any fee or share details. Delete the message.",
    ),
    RuleSpec(
        "REWARD-REDEEM-011", "fake-rewards", "medium", 16,
        [
            r"(?i)\b(?:reward points?|cashback|voucher|gift card)\b[^.\n]{0,55}\b(?:expire|redeem|claim|verify|update)\b",
            r"(?i)\b(?:redeem|claim)\b[^.\n]{0,45}\b(?:reward|voucher|gift card)\b",
        ],
        "The message pushes you to redeem points or a voucher through a link.",
        "Redeem rewards only from the official app or website of the company.",
    ),
    # ---- Remote access ---------------------------------------------------
    RuleSpec(
        "REMOTE-ACCESS-012", "remote-access", "critical", 34,
        [
            r"(?i)\b(?:anydesk|team ?viewer|quick ?support|rustdesk|screen ?share|share your screen|remote access|remote support)\b",
            r"(?i)\b(?:install|download)\b[^.\n]{0,35}\b(?:apk|anydesk|team ?viewer|remote app|screen share)\b",
            r"(?i)\b(?:9|six|6)[- ]digit (?:code|id)\b[^.\n]{0,35}\b(?:anydesk|team ?viewer|remote)\b",
        ],
        "The message asks for remote access to your device. This lets a fraudster see your screen and banking details.",
        "Never install remote-access apps for someone who contacts you. End the call.",
    ),
    # ---- Government impersonation ---------------------------------------
    RuleSpec(
        "GOV-IMPERSONATE-013", "government-impersonation", "high", 22,
        [
            r"(?i)\b(?:income tax|gst|cbi|police|cyber police|trai|uidai|aadhaar|customs|enforcement directorate|ed)\b[^.\n]{0,70}\b(?:case|fir|arrest|notice|penalty|fine|suspend|block|deactivat|legal action|court)\b",
            r"(?i)\b(?:arrest warrant|fir|legal action|court notice|non[- ]bailable)\b",
            r"(?i)\b(?:aadhaar|pan)\b[^.\n]{0,50}\b(?:suspend|block|deactivat|link)\b",
        ],
        "The message impersonates a government authority and threatens action.",
        "Government agencies do not demand payment by message or call. Verify on the official portal.",
    ),
    RuleSpec(
        "GOV-SECRECY-014", "social-engineering", "high", 20,
        [
            r"(?i)\b(?:do not tell|don'?t tell|do not inform|don'?t inform|keep (?:this|it) confidential|kisi ko na batao)\b",
            r"(?i)\b(?:stay on the (?:call|line)|do not disconnect|do not hang up)\b",
        ],
        "The message asks you to keep the interaction secret or stay on the line. Genuine institutions do not do this.",
        "Tell a family member or friend. Contact your bank or the police using official numbers.",
    ),
    # ---- Investment / job / courier -------------------------------------
    RuleSpec(
        "INVEST-GUARANTEE-015", "investment-fraud", "high", 25,
        [
            r"(?i)\b(?:guaranteed|assured|risk[- ]free|fixed)\b[^.\n]{0,30}\b(?:return|profit|income|gain|percent|%)",
            r"(?i)\b(?:double|triple)\b[^.\n]{0,25}\b(?:money|investment|bitcoin|crypto|capital)\b",
            r"(?i)\b(?:daily profit|monthly returns?|trading tips?)\b",
        ],
        "The message promises guaranteed or very high returns. Such promises are a hallmark of investment fraud.",
        "Do not invest. Check SEBI registration and use only regulated platforms.",
    ),
    RuleSpec(
        "JOB-FEE-016", "job-fraud", "medium", 18,
        [
            r"(?i)\b(?:work from home|part[- ]time job|online job|ghar baithe)\b[^.\n]{0,60}\b(?:earn|income|salary|kamai|registration|fee)\b",
            r"(?i)\b(?:registration|joining|training|security)\s*(?:fee|charge|deposit)\b",
            r"(?i)\b(?:earn|kamai)\b[^.\n]{0,30}\b(?:daily|per day|roz)\b[^.\n]{0,40}\b(?:rs|rupees|₹)\b",
        ],
        "The message offers easy work for money or asks for a job fee.",
        "Never pay a fee to get a job. Verify the employer independently.",
    ),
    RuleSpec(
        "COURIER-CUSTOMS-017", "courier-fraud", "medium", 18,
        [
            r"(?i)\b(?:parcel|courier|shipment|package|consignment)\b[^.\n]{0,60}\b(?:customs|held|seized|illegal|duty|clearance|delivery failed|redelivery)\b",
            r"(?i)\b(?:customs|redelivery|clearance)\b[^.\n]{0,35}\b(?:fee|charge|pay|rs)\b",
        ],
        "The message claims a parcel problem and asks for payment.",
        "Track the parcel only on the official courier website. Do not pay unexpected fees by link.",
    ),
    RuleSpec(
        "SOCIAL-EMERGENCY-018", "social-engineering", "medium", 16,
        [
            r"(?i)\b(?:new number|lost my phone|hospital|accident|emergency)\b[^.\n]{0,70}\b(?:transfer|send|money|urgent|rs)\b",
            r"(?i)\b(?:papa|mummy|uncle|aunty|beta)\b[^.\n]{0,40}\b(?:money|transfer|urgent|hospital)\b",
        ],
        "The message claims a personal emergency and asks for money from a new number.",
        "Call the person on their known number before sending any money.",
    ),
    # ---- Links ------------------------------------------------------------
    RuleSpec(
        "LINK-SUSPICIOUS-019", "phishing", "medium", 16,
        [
            r"(?i)\b(?:https?://|www\.)[^\s]+\.(?:xyz|top|club|online|site|info|click|live|help|team|icu|buzz|rest|shop)\b",
            r"(?i)\b(?:https?://)?(?:\d{1,3}\.){3}\d{1,3}(?:[/:]\S*)?",
            r"(?i)\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|rb\.gy|cutt\.ly)\b",
            r"(?i)https?://[^\s]*\b(?:kyc|otp|verify|login|update|refund|reward|netbanking)[^\s]*",
        ],
        "The message contains a link with suspicious domain or URL characteristics.",
        "Do not open the link. Type the official website address yourself.",
        applies_to=("text", "audio", "url"),
    ),
    RuleSpec(
        "TXN-ALERT-021", "legitimate-context", "low", 0,
        [
            r"(?i)\b(?:debited|credited|spent|withdrawn|paid)\b[^.\n]{0,90}\b(?:a/c|account|card|upi)\b[^.\n]{0,120}\b(?:balance|limit|available)\b",
            r"(?i)\b(?:otp|one[- ]time password|verification code)\b[^.\n]{0,80}\b(?:do not share|never share|valid for)\b",
        ],
        "The message looks like a standard bank transaction or OTP notice. This lowers the score, but it does not prove the message is safe.",
        "Check the transaction in your bank app. If you did not make it, call the official number.",
        effect="trust",
    ),
    RuleSpec(
        "LINK-APK-020", "phishing", "high", 22,
        [
            r"(?i)\b(?:download|install)\b[^.\n]{0,40}\b(?:apk|from this link|from the link|app given)\b",
        ],
        "The message asks you to install an app or APK from a link. This is a common banking trojan method.",
        "Install apps only from the official Play Store or App Store.",
    ),
    RuleSpec(
        "MULTI-HI-SCAM-022", "otp-theft", "high", 26,
        [
            r"(?:ओटीपी|पिन|पासवर्ड)\s*(?:बताएं|बताओ|भेजें|शेयर करें)",
            r"(?:खाता|बैंक|केवाईसी)\s*[^\n.]{0,30}(?:बंद|ब्लॉक|फ्रीज|अपडेट)",
        ],
        "Hindi scam pattern detected requesting OTP/PIN or threatening account suspension.",
        "Never share OTPs or PINs in any language. Verify directly with your bank.",
    ),
    RuleSpec(
        "MULTI-KN-SCAM-023", "otp-theft", "high", 26,
        [
            r"(?:ಓಟಿಪಿ|ಪಿನ್|ಪಾಸ್‌ವರ್ಡ್)\s*(?:ಹೇಳಿ|ಕಳುಹಿಸಿ|ಶೇರ್ ಮಾಡಿ)",
            r"(?:ಖಾತೆ|ಬ್ಯಾಂಕ್|ಕೆವೈಸಿ)\s*[^\n.]{0,30}(?:ಬಂದ್|ಬ್ಲಾಕ್|ಅಪ್‌ಡೇಟ್)",
            r"(?i)\b(?:nimma\s+(?:khate|account)\s+(?:bandh|block)|otp\s+(?:heli|kodi))\b",
        ],
        "Kannada scam pattern detected requesting OTP/PIN or threatening account suspension.",
        "Never share OTPs or PINs. Verify your account status in the official banking app.",
    ),
    RuleSpec(
        "MULTI-UR-SCAM-024", "otp-theft", "high", 26,
        [
            r"(?:او ٹی پی|پن|پاس ورڈ)\s*(?:بتائیں|بھیجیں|شیئر کریں)",
            r"(?:اکاؤنٹ|بینک)\s*[^\n.]{0,30}(?:بند|بلاک|معطل)",
        ],
        "Urdu scam pattern detected requesting OTP/PIN or threatening account suspension.",
        "Never share OTPs or PINs. Contact your bank using its official helpline.",
    ),
]


def mask_sample_quotes(text: str) -> str:
    """Mask quoted text that is explicitly introduced as an example/sample."""
    masked = text
    for opener, closer in QUOTE_SPANS:
        start = 0
        while True:
            i = masked.find(opener, start)
            if i == -1:
                break
            j = masked.find(closer, i + 1)
            if j == -1:
                break
            prefix = masked[max(0, i - 18): i]
            if SAMPLE_INTRO_RE.search(prefix):
                span = masked[i: j + 1]
                masked = masked[:i] + (" " * len(span)) + masked[j + 1:]
            start = j + 1
    return masked


def _is_negated(text: str, start: int) -> bool:
    window = text[max(0, start - 45): start]
    return bool(NEGATION_RE.search(window)) and not re.search(r"(?i)\b(but|however)\b", window[-15:])


class RuleMatch(dict):
    pass


def _get_override(db: Session | None, rule_id: str) -> DetectionRule | None:
    if db is None:
        return None
    try:
        return db.query(DetectionRule).filter(DetectionRule.rule_id == rule_id).first()
    except Exception:
        return None


def evaluate_rules(
    text: str, analysis_type: str = "text", db: Session | None = None
) -> list[dict]:
    if not text:
        return []
    source = mask_sample_quotes(text)
    results: list[dict] = []
    for rule in DEFAULT_RULES:
        if not rule.enabled or analysis_type not in rule.applies_to:
            continue
        override = _get_override(db, rule.rule_id)
        if override is not None and not override.enabled:
            continue
        weight = float(override.weight) if override is not None else rule.weight
        patterns = rule.patterns
        if override is not None and isinstance(override.patterns, dict):
            patterns = override.patterns.get("regex") or patterns
        matched: list[tuple[int, int, str]] = []
        for pattern in patterns:
            try:
                for m in re.finditer(pattern, source):
                    if not m.group(0) or m.group(0).strip() == "":
                        continue
                    if _is_negated(source, m.start()):
                        continue
                    matched.append((m.start(), m.end(), text[m.start(): m.end()]))
            except re.error:
                continue
        if len(matched) < rule.min_matches:
            continue
        # Keep evidence readable: cap at 4 spans, de-duplicate overlaps.
        matched.sort(key=lambda x: x[0])
        spans: list[tuple[int, int, str]] = []
        for start, end, snippet in matched:
            if any(not (end <= s or start >= e) for s, e, _ in spans):
                continue
            spans.append((start, end, snippet))
            if len(spans) >= 4:
                break
        results.append(
            {
                "rule_id": rule.rule_id,
                "category": rule.category,
                "severity": rule.severity,
                "weight": weight,
                "explanation": rule.explanation,
                "action": rule.action,
                "matches": [
                    {"evidence": s[2][:280], "start": s[0], "end": s[1]} for s in spans
                ],
                "effect": rule.effect,
            }
        )
    results.sort(key=lambda r: r["weight"], reverse=True)
    return results
