"""Transcribe a copy of the synthetic demo call (the service deletes its input)."""
import shutil
import sys
import tempfile
import time
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from app.services.audio_service import transcribe_file  # noqa: E402

demo = BACKEND.parent / "frontend" / "public" / "demo" / "scam-call-demo.wav"
if not demo.exists():
    raise SystemExit(f"Demo audio missing: {demo}")

workdir = Path(tempfile.mkdtemp(prefix="scamshield-audio-"))
copy = workdir / "demo-copy.wav"
shutil.copy2(demo, copy)
started = time.time()
try:
    result = transcribe_file(copy)
finally:
    shutil.rmtree(workdir, ignore_errors=True)

print(f"duration={result.duration_seconds} language={result.language} prob={result.language_probability}")
print(f"elapsed={time.time() - started:.1f}s")
print(result.text)
