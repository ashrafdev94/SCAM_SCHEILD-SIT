#!/usr/bin/env python3
"""Run all pytest tests for scam detection."""
import subprocess
import sys

# Run pytest on all test files
result = subprocess.run(
    [sys.executable, "-m", "pytest", "tests/", "-v", "--tb=short", "-q"],
    capture_output=True,
    text=True
)
print("STDOUT:")
print(result.stdout[-3000:] if len(result.stdout) > 3000 else result.stdout)
print("\nSTDERR:")
print(result.stderr[-1000:] if len(result.stderr) > 1000 else result.stderr)
print("\nReturn code:", result.returncode)