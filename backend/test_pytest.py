#!/usr/bin/env python3
"""Run pytest tests for scam detection."""
import subprocess
import sys

# Run pytest on specific test files
result = subprocess.run(
    [sys.executable, "-m", "pytest", "tests/test_analysis.py", "tests/test_ml_rules_risk.py", "-v", "--tb=short"],
    capture_output=True,
    text=True
)
print("STDOUT:")
print(result.stdout)
print("\nSTDERR:")
print(result.stderr)
print("\nReturn code:", result.returncode)