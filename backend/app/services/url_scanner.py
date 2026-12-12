"""Offline URL / phishing heuristics.

The scanner never opens the submitted URL. It parses structure only and uses a
pluggable reputation provider that is disabled by default (no paid API, no
arbitrary outbound requests from the backend).
"""
from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from urllib.parse import parse_qsl, unquote, urlsplit

SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "ow.ly", "rb.gy",
    "cutt.ly", "bit.do", "shorturl.at", "tiny.cc", "tr.im", "cli.gs",
}
SUSPICIOUS_TLDS = {
    "xyz", "top", "club", "online", "site", "info", "click", "live", "help",
    "icu", "buzz", "rest", "shop", "link", "work", "loan", "download", "stream",
    "gq", "ml", "ga", "cf", "tk", "zip", "mov",
}
BRAND_WORDS = {
    "sbi", "hdfc", "icici", "axis", "kotak", "paytm", "phonepe", "gpay",
    "googlepay", "upi", "npci", "irctc", "amazon", "flipkart", "netflix",
    "whatsapp", "instagram", "facebook", "apple", "microsoft", "uidai",
    "aadhaar", "incometax", "lic", "jio", "airtel", "vi", "bses", "indiapost",
    "dhl", "fedex", "blue dart", "bank",
}
SENSITIVE_PATH_WORDS = {
    "login", "signin", "verify", "verification", "kyc", "otp", "update",
    "refund", "reward", "claim", "wallet", "netbanking", "account", "secure",
    "password", "card", "pin", "payment", "pay", "transfer", "freeze", "unlock",
}
LEGIT_DOMAINS = {
    "sbi.co.in", "onlinesbi.sbi", "hdfcbank.com", "icicibank.com", "axisbank.com",
    "kotak.com", "paytm.com", "phonepe.com", "npci.org.in", "irctc.co.in",
    "amazon.in", "flipkart.com", "gov.in", "nic.in", "uidai.gov.in",
    "incometax.gov.in", "cybercrime.gov.in", "google.com", "microsoft.com",
    "apple.com", "whatsapp.com", "instagram.com", "facebook.com", "jio.com",
    "airtel.in", "licindia.in", "indiapost.gov.in", "dhl.com", "fedex.com",
}
LOOKALIKE_SUBS = {
    "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b",
    "rn": "m", "vv": "w",
}


@dataclass
class UrlEvidence:
    rule_id: str
    severity: str
    weight: float
    title: str
    detail: str
    evidence: str


@dataclass
class UrlScanResult:
    valid: bool
    normalized_url: str | None
    scheme: str | None
    hostname: str | None
    registered_domain: str | None
    is_https: bool
    evidence: list[UrlEvidence]
    score: float
    limitations: list[str]
    reputation: dict


class ReputationProvider:
    """Interface for optional external reputation lookups."""

    name = "none"

    def lookup(self, hostname: str) -> dict:
        return {"provider": self.name, "available": False, "verdict": "unknown"}


class NullReputationProvider(ReputationProvider):
    def lookup(self, hostname: str) -> dict:
        return {
            "provider": "none",
            "available": False,
            "verdict": "unknown",
            "note": "No external reputation provider is configured. Only local heuristics were used.",
        }


reputation_provider: ReputationProvider = NullReputationProvider()


def _registered_domain(hostname: str) -> str:
    parts = hostname.split(".")
    if len(parts) <= 2:
        return hostname
    two_level = {"co.in", "org.in", "net.in", "gov.in", "ac.in", "co.uk", "org.uk", "com.au"}
    if ".".join(parts[-2:]) in two_level and len(parts) >= 3:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def _deleet(text: str) -> str:
    out = text
    for src, dst in LOOKALIKE_SUBS.items():
        out = out.replace(src, dst)
    return out


def scan_url(raw: str) -> UrlScanResult:
    limitations = [
        "This is a structural risk assessment. It does not prove that a site is safe or malicious.",
        "The URL was not opened or fetched. Content, certificates and live reputation are not checked.",
        "External reputation data is unavailable unless a provider is configured.",
    ]
    evidence: list[UrlEvidence] = []
    raw = (raw or "").strip()
    if not raw:
        return UrlScanResult(False, None, None, None, None, False, [], 0, limitations, reputation_provider.lookup(""))
    if len(raw) > 2048:
        return UrlScanResult(False, raw[:100] + "…", None, None, None, False, [], 0, limitations + ["URL exceeds 2048 characters."], reputation_provider.lookup(""))
    if re.search(r"[\x00-\x1f\x7f\s]", raw):
        evidence.append(UrlEvidence("URL-CONTROL-001", "high", 30, "Invalid characters", "The URL contains spaces or control characters that hide its target.", "control characters"))
    candidate = raw if re.match(r"(?i)^https?://", raw) else f"http://{raw}"
    try:
        parts = urlsplit(candidate)
        hostname = (parts.hostname or "").lower().rstrip(".")
    except ValueError:
        return UrlScanResult(False, raw, None, None, None, False, [], 0, limitations + ["The URL could not be parsed."], reputation_provider.lookup(""))

    if not parts.hostname:
        return UrlScanResult(False, raw, None, None, None, False, [], 0, limitations + ["The URL has no hostname."], reputation_provider.lookup(""))
    scheme = parts.scheme.lower()
    is_https = scheme == "https"
    hostname_ascii = hostname.encode("idna", errors="ignore").decode("ascii") if not hostname.isascii() else hostname
    registrable = _registered_domain(hostname_ascii)
    unquoted = unquote(parts.path + ("?" + parts.query if parts.query else ""))

    if scheme not in {"http", "https"}:
        evidence.append(UrlEvidence("URL-SCHEME-002", "high", 30, "Unsafe scheme", "Only HTTP and HTTPS are expected.", scheme))
    if not is_https:
        evidence.append(UrlEvidence("URL-HTTPS-003", "low", 6, "No HTTPS", "The link does not use HTTPS. Credentials sent here are not encrypted.", scheme or "http"))
    if parts.username or parts.password:
        evidence.append(UrlEvidence("URL-USERINFO-004", "high", 24, "Embedded credentials", "The URL contains an '@' user-info section, a common way to disguise the real host.", raw[:120]))

    try:
        ipaddress.ip_address(hostname)
        evidence.append(UrlEvidence("URL-IPHOST-005", "high", 22, "IP address host", "The link uses a raw IP address instead of a domain name.", hostname))
    except ValueError:
        pass

    if hostname.startswith("xn--") or any(part.startswith("xn--") for part in hostname.split(".")):
        evidence.append(UrlEvidence("URL-PUNYCODE-006", "medium", 16, "Punycode host", "The hostname uses punycode, which can imitate letters from other scripts.", hostname))
    elif not hostname.isascii():
        evidence.append(UrlEvidence("URL-HOMOGLYPH-007", "high", 22, "Non-ASCII host", "The hostname contains non-ASCII characters and may imitate a known brand.", hostname))

    hostname_labels_ok = re.fullmatch(
        r"(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+",
        hostname_ascii,
    ) is not None
    if not hostname_labels_ok:
        try:
            ipaddress.ip_address(hostname)
        except ValueError:
            return UrlScanResult(
                False, raw, scheme, hostname, None, is_https, evidence, 0,
                limitations + ["The hostname is not a valid domain name or IP address."],
                reputation_provider.lookup(hostname),
            )

    if registrable in SHORTENERS:
        evidence.append(UrlEvidence("URL-SHORTENER-008", "medium", 14, "URL shortener", "The real destination is hidden behind a shortener.", registrable))
    tld = registrable.rsplit(".", 1)[-1]
    if tld in SUSPICIOUS_TLDS:
        evidence.append(UrlEvidence("URL-TLD-009", "medium", 16, "Unusual top-level domain", f"'.{tld}' is often used in low-cost phishing campaigns.", registrable))

    labels = hostname_ascii.split(".")
    if len(labels) >= 5:
        evidence.append(UrlEvidence("URL-SUBDOMAINS-010", "low", 7, "Many subdomains", "A long subdomain chain can hide the real domain.", hostname))

    host_no_tld = labels[0]
    brand_hit = next((b for b in BRAND_WORDS if b.replace(" ", "") in _deleet(host_no_tld)), None)
    if brand_hit and registrable not in LEGIT_DOMAINS and not registrable.endswith(".gov.in"):
        evidence.append(UrlEvidence("URL-LOOKALIKE-011", "high", 32, "Brand look-alike host", f"The host name resembles '{brand_hit}' but is not the official domain.", hostname))
    elif brand_hit and registrable in LEGIT_DOMAINS:
        pass

    hyphen_count = host_no_tld.count("-")
    if hyphen_count >= 2:
        evidence.append(UrlEvidence("URL-HYPHENS-012", "low", 6, "Hyphenated host", "Several hyphens are often used to build fake brand domains.", hostname))

    path_lower = unquoted.lower()
    path_hits = sorted({w for w in SENSITIVE_PATH_WORDS if re.search(rf"\b{w}\b", path_lower)})
    if path_hits:
        weight = min(18.0, 4.0 * len(path_hits))
        evidence.append(UrlEvidence("URL-PATH-013", "medium" if len(path_hits) > 1 else "low", weight, "Sensitive words in path", "The path asks for login, KYC, payment or verification actions.", ", ".join(path_hits)))

    if re.search(r"\.(?:apk|exe|msi|scr|bat|jar)(?:$|\?)", unquoted, re.I):
        evidence.append(UrlEvidence("URL-EXECUTABLE-014", "critical", 36, "Executable download", "The link points to a downloadable executable or APK.", unquoted[-60:]))
    if parts.query and len(parse_qsl(parts.query)) >= 8:
        evidence.append(UrlEvidence("URL-PARAMS-015", "low", 6, "Many parameters", "A large number of parameters can hide tracking or redirect targets.", parts.query[:80]))
    if "%" in raw and re.search(r"%[0-9a-f]{2}", raw, re.I) and path_lower.count("%") >= 3:
        evidence.append(UrlEvidence("URL-ENCODING-016", "low", 6, "Heavy encoding", "The URL is heavily percent-encoded, which can obscure its target.", raw[:100]))
    if re.search(r"@", raw) and not (parts.username or parts.password):
        evidence.append(UrlEvidence("URL-AT-017", "medium", 12, "Misleading '@'", "An '@' in the path can make a URL look like it belongs to another site.", raw[:120]))

    score = 100.0 * (1.0 - _product(1.0 - min(0.99, e.weight / 100.0) for e in evidence))
    return UrlScanResult(
        valid=True,
        normalized_url=candidate,
        scheme=scheme,
        hostname=hostname,
        registered_domain=registrable,
        is_https=is_https,
        evidence=evidence,
        score=round(score, 2),
        limitations=limitations,
        reputation=reputation_provider.lookup(hostname),
    )


def _product(values) -> float:
    result = 1.0
    for v in values:
        result *= v
    return result
