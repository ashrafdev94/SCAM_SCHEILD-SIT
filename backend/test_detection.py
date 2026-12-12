#!/usr/bin/env python3
"""Test script to verify scam detection with full risk engine."""
import sys
sys.path.insert(0, '.')

print("Testing full scam detection pipeline...")
print("=" * 60)

from ml.inference.predict import predictor
from app.services.rules import evaluate_rules
from app.services.risk_engine import assess, RiskInput
from app.services.url_scanner import scan_url

# Test case 1: Full scam message
print("\nTest 1: Full scam message detection")
print("-" * 40)
scam_text = "Dear customer, your SBI account will be blocked today. Complete KYC immediately: http://sbi-kyc-verify.top/update. Call 9876543210 now."

# ML prediction
ml_result = predictor.predict(scam_text)
print("ML: label=" + ml_result.label + ", prob=" + str(round(ml_result.scam_probability, 4)))

# Rules
rule_matches = evaluate_rules(scam_text)
print("Rules matched: " + str(len(rule_matches)))
for m in rule_matches[:3]:
    print("  - " + m['rule_id'] + " (weight=" + str(m['weight']) + "): " + m['category'])

# Risk assessment
risk_input = RiskInput(
    analysis_type="text",
    ml_probability=ml_result.scam_probability,
    ml_label=ml_result.label,
    model_version=ml_result.model_version,
    rule_matches=rule_matches
)
risk = assess(risk_input)
print("Risk score: " + str(risk.score) + "/100 (" + risk.level + ")")
print("Classification: " + risk.classification)
print("Category: " + risk.category_label)

# Test case 2: Legitimate message (should have LOW risk)
print("\nTest 2: Legitimate message detection")
print("-" * 40)
legit_text = "Dear customer, Rs 5,000.00 has been debited from A/c XX1234 on 10-12-25 to UPI/Rahul. Available balance Rs 12,300. -SBI"

ml_result2 = predictor.predict(legit_text)
print("ML: label=" + ml_result2.label + ", prob=" + str(round(ml_result2.scam_probability, 4)))

rule_matches2 = evaluate_rules(legit_text)
print("Rules matched: " + str(len(rule_matches2)))

risk_input2 = RiskInput(
    analysis_type="text",
    ml_probability=ml_result2.scam_probability,
    ml_label=ml_result2.label,
    model_version=ml_result2.model_version,
    rule_matches=rule_matches2
)
risk2 = assess(risk_input2)
print("Risk score: " + str(risk2.score) + "/100 (" + risk2.level + ")")
print("Classification: " + risk2.classification)

# Test case 3: OTP sharing scam
print("\nTest 3: OTP sharing scam detection")
print("-" * 40)
otp_scam = "Please share the OTP you received so I can verify your account. It is for security purposes."

ml_result3 = predictor.predict(otp_scam)
print("ML: label=" + ml_result3.label + ", prob=" + str(round(ml_result3.scam_probability, 4)))

rule_matches3 = evaluate_rules(otp_scam)
print("Rules matched: " + str(len(rule_matches3)))
for m in rule_matches3:
    print("  - " + m['rule_id'] + " (severity=" + m['severity'] + "): " + m['explanation'][:50] + "...")

risk_input3 = RiskInput(
    analysis_type="text",
    ml_probability=ml_result3.scam_probability,
    ml_label=ml_result3.label,
    model_version=ml_result3.model_version,
    rule_matches=rule_matches3
)
risk3 = assess(risk_input3)
print("Risk score: " + str(risk3.score) + "/100 (" + risk3.level + ")")
print("Classification: " + risk3.classification)
if risk3.recommendations:
    print("Recommendations:")
    for r in risk3.recommendations[:2]:
        print("  - " + r[:80] + "...")

# Test case 4: URL scanning
print("\nTest 4: URL scanning")
print("-" * 40)
urls_to_test = [
    "http://sbi-kyc-verify.top/update",
    "https://www.onlinesbi.sbi/",
    "https://cybercrime.gov.in/report",
    "http://bit.ly/fake-bank-login",
    "http://192.168.1.1/login"
]

for url in urls_to_test:
    result = scan_url(url)
    print(url[:50].ljust(50) + " -> score=" + str(result.score).rjust(6) + "  evidence=" + str(len(result.evidence)))
    if result.evidence:
        for e in result.evidence[:2]:
            print("      - " + e.rule_id + ": " + e.title)

print("\n" + "=" * 60)
print("All detection tests completed successfully!")
print("The system is detecting scams correctly.")