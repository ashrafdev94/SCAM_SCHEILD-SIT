"""Text normalisation shared by training and inference.

The model sees a normalised form of the message. The UI keeps the original
message so that evidence highlighting always matches what the user submitted.
"""
import re
import unicodedata

URL_RE = re.compile(r"(?i)\b(?:https?://|www\.)[^\s<>\"']+")
EMAIL_RE = re.compile(r"(?i)\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
PHONE_RE = re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)")
LONG_DIGITS_RE = re.compile(r"\b\d{6,}\b")
TOKEN_RE = re.compile(r"[a-zA-Z\u0900-\u097F]+|\d+")
WHITESPACE_RE = re.compile(r"\s+")
ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
SHORTENER_RE = re.compile(
    r"(?i)^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|rb\.gy|shorturl\.at|cutt\.ly|bit\.do)$"
)


def normalize_unicode(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    return ZERO_WIDTH_RE.sub("", text)


def extract_urls(text: str) -> list[str]:
    urls = URL_RE.findall(text or "")
    # Bare domains such as "sbi-kyc.top" are common in SMS scams.
    bare = re.findall(
        r"(?i)\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
        r"(?:com|net|org|in|co|io|xyz|top|club|online|site|info|help|click|link|live|app)\b",
        text or "",
    )
    seen: list[str] = []
    for u in urls + bare:
        if u.lower() not in {s.lower() for s in seen}:
            seen.append(u)
    return seen


def clean_text(text: str) -> str:
    """Return the feature string used by TF-IDF.

    Digits that form OTP/long codes and phone numbers are collapsed so the
    model generalises instead of memorising specific numbers.
    """
    if not text:
        return ""
    text = normalize_unicode(text).lower()
    text = URL_RE.sub(" urltoken ", text)
    text = EMAIL_RE.sub(" emailtoken ", text)
    text = PHONE_RE.sub(" phonetoken ", text)
    text = LONG_DIGITS_RE.sub(" numtoken ", text)
    text = text.replace("₹", " rs ").replace("$", " usd ")
    text = re.sub(r"[^\w\s\u0900-\u097F]", " ", text)
    text = WHITESPACE_RE.sub(" ", text).strip()
    return text


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(clean_text(text))


def text_fingerprint(text: str) -> str:
    import hashlib

    normalised = WHITESPACE_RE.sub(" ", normalize_unicode(text or "").strip().lower())
    return hashlib.sha256(normalised.encode("utf-8")).hexdigest()
