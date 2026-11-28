"""POST /speak: reply text -> WAV with Piper, on CPU, no key (decision 0016).

Nothing is stored or logged. The voice loads once, on first use.
"""

import io
import wave
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, Response
from fastapi.concurrency import run_in_threadpool
from piper import PiperVoice
from pydantic import BaseModel

from app.core.config import get_settings
from app.shared.envelope import AppError

router = APIRouter()

VOICES = {
    "ta": "ta_IN-rasa_female-medium.onnx",
    "te": "te_IN-maya-medium.onnx",
    "kn": "kn_IN-google-medium.onnx",
    "ml": "ml_IN-meera-medium.onnx",
    "bn": "bn_BD-google-medium.onnx",
    "mr": "mr_IN-google-medium.onnx",
    "gu": "gu_IN-google-medium.onnx",
}
MAX_TEXT = 500


class SpeakRequest(BaseModel):
    text: str
    language: str


def _invalid(field: str, message: str) -> AppError:
    return AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid request",
        {"errors": [{"field": field, "message": message}]},
    )


@lru_cache
def _voice(file: str) -> PiperVoice:
    return PiperVoice.load(Path(get_settings().voices_dir) / file)


def _synthesize(file: str, text: str) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        _voice(file).synthesize_wav(text, wav)
    return buf.getvalue()


@router.post("/speak")
async def speak(body: SpeakRequest) -> Response:
    text = body.text.strip()
    if not text:
        raise _invalid("text", "must not be empty")
    if len(text) > MAX_TEXT:
        raise _invalid("text", f"must be at most {MAX_TEXT} characters")
    file = VOICES.get(body.language)
    if file is None:
        raise _invalid("language", "must be one of ta te kn ml bn mr gu")
    if not (Path(get_settings().voices_dir) / file).is_file():
        raise AppError(503, "VOICE_NOT_AVAILABLE", "Voice is not installed on the server")
    audio = await run_in_threadpool(_synthesize, file, text)
    return Response(audio, media_type="audio/wav", headers={"Cache-Control": "no-store"})
