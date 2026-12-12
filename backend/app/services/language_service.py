"""Lightweight offline language identification and multilingual scam indicators.

Supports English, Hindi (Devanagari & Romanized), Kannada (Kannada script & Romanized),
and Urdu (Arabic/Perso-Arabic script & Romanized) without external network calls.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
KANNADA_RE = re.compile(r"[\u0C80-\u0CFF]")
ARABIC_URDU_RE = re.compile(r"[\u0600-\u06FF]")
LATIN_RE = re.compile(r"[A-Za-z]")

HINGLISH_HINTS = {
    "aapka", "khata", "band", "batao", "bata", "dijiye", "karein", "karo",
    "turant", "paisa", "paise", "bhejo", "jama", "inaam", "jeeta", "kripaya",
    "bank", "se", "bol", "raha", "hoon", "nahi", "varna", "ho", "jayega",
}
KANNADA_ROMAN_HINTS = {
    "nimma", "khate", "bandh", "agutte", "kodi", "heli", "hana", "kalisi",
    "dayavittu", "tavarige", "beku", "illa", "maadi",
}
URDU_ROMAN_HINTS = {
    "aap", "ka", "account", "band", "ho", "jaye", "ga", "foran", "raqam",
    "bhejein", "shukriya", "meherbani", "batayein", "inaam",
}

LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi",
    "kn": "Kannada",
    "ur": "Urdu",
    "mixed": "Multilingual / Mixed",
}


@dataclass
class LanguageInfo:
    code: str
    name: str
    script: str
    confidence: float


def detect_language(text: str) -> LanguageInfo:
    if not text or not text.strip():
        return LanguageInfo("en", "English", "Latin", 0.5)

    dev_count = len(DEVANAGARI_RE.findall(text))
    kan_count = len(KANNADA_RE.findall(text))
    urd_count = len(ARABIC_URDU_RE.findall(text))
    lat_count = len(LATIN_RE.findall(text))
    total = max(1, dev_count + kan_count + urd_count + lat_count)

    if dev_count >= 4 and dev_count / total >= 0.2:
        conf = round(min(0.99, 0.65 + (dev_count / total) * 0.34), 2)
        return LanguageInfo("hi", "Hindi", "Devanagari", conf)
    if kan_count >= 4 and kan_count / total >= 0.2:
        conf = round(min(0.99, 0.65 + (kan_count / total) * 0.34), 2)
        return LanguageInfo("kn", "Kannada", "Kannada", conf)
    if urd_count >= 4 and urd_count / total >= 0.2:
        conf = round(min(0.99, 0.65 + (urd_count / total) * 0.34), 2)
        return LanguageInfo("ur", "Urdu", "Perso-Arabic", conf)

    words = set(re.findall(r"[a-z]+", text.lower()))
    hi_hits = len(words & HINGLISH_HINTS)
    kn_hits = len(words & KANNADA_ROMAN_HINTS)
    ur_hits = len(words & URDU_ROMAN_HINTS)

    if hi_hits >= 3 and hi_hits >= kn_hits and hi_hits >= ur_hits:
        return LanguageInfo("hi", "Hindi (Romanized)", "Latin", round(min(0.9, 0.55 + hi_hits * 0.06), 2))
    if kn_hits >= 3 and kn_hits >= hi_hits and kn_hits >= ur_hits:
        return LanguageInfo("kn", "Kannada (Romanized)", "Latin", round(min(0.9, 0.55 + kn_hits * 0.06), 2))
    if ur_hits >= 3 and ur_hits > hi_hits:
        return LanguageInfo("ur", "Urdu (Romanized)", "Latin", round(min(0.9, 0.55 + ur_hits * 0.06), 2))

    if dev_count + kan_count + urd_count > 0 and lat_count > 10:
        return LanguageInfo("mixed", "Multilingual / Mixed", "Mixed", 0.7)

    return LanguageInfo("en", "English", "Latin", 0.85 if lat_count >= 10 else 0.6)
