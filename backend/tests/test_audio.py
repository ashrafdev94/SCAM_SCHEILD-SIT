import io
import uuid


def make_user(factory):
    return factory()


def test_audio_requires_consent(user_factory):
    session = user_factory()
    files = {"file": ("call.wav", b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x00" * 40, "audio/wav")}
    response = session["client"].post(
        "/api/v1/analyze/audio",
        files=files,
        data={"consent": "false"},
        headers=session["headers"],
    )
    assert response.status_code == 400


def test_audio_rejects_wrong_extension(user_factory):
    session = user_factory()
    files = {"file": ("malware.exe", b"MZ" + b"\x00" * 64, "application/octet-stream")}
    response = session["client"].post(
        "/api/v1/analyze/audio",
        files=files,
        data={"consent": "true"},
        headers=session["headers"],
    )
    assert response.status_code == 415


def test_audio_rejects_fake_signature(user_factory):
    session = user_factory()
    files = {"file": ("fake.mp3", b"not really audio at all" * 4, "audio/mpeg")}
    response = session["client"].post(
        "/api/v1/analyze/audio",
        files=files,
        data={"consent": "true"},
        headers=session["headers"],
    )
    assert response.status_code == 415


def test_audio_rejects_empty_file(user_factory):
    session = user_factory()
    files = {"file": ("empty.wav", b"", "audio/wav")}
    response = session["client"].post(
        "/api/v1/analyze/audio",
        files=files,
        data={"consent": "true"},
        headers=session["headers"],
    )
    assert response.status_code in {400, 415}


def test_audio_upload_requires_authentication(client):
    files = {"file": ("call.wav", b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x00" * 40, "audio/wav")}
    response = client.post("/api/v1/analyze/audio", files=files, data={"consent": "true"})
    assert response.status_code == 401
