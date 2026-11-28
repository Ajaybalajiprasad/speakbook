"""POST /transcribe: queued audio -> Gemini transcript + ParsedResult. No rules fallback.

Check order (contract): size, validation, key, Gemini. Audio is held in memory and dropped.
"""

import logging

from fastapi import APIRouter, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile

from app.ai import gemini
from app.core.config import get_settings
from app.shared.envelope import AppError, field_errors, ok
from app.understand.schemas import ParseMeta, TranscribeData

router = APIRouter()
logger = logging.getLogger("speakbook")

MAX_AUDIO = 2 * 1024 * 1024
_MULTIPART_SLACK = 64 * 1024  # meta JSON and multipart headers
_EBML_MAGIC = b"\x1a\x45\xdf\xa3"


def _invalid(field: str, message: str) -> AppError:
    return AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid request",
        {"errors": [{"field": field, "message": message}]},
    )


def _too_large() -> AppError:
    return AppError(413, "PAYLOAD_TOO_LARGE", "Audio is over 2 MB")


@router.post("/transcribe")
async def transcribe(request: Request) -> dict:
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_AUDIO + _MULTIPART_SLACK:
        raise _too_large()

    try:
        form = await request.form(max_files=1, max_fields=2)
    except Exception as exc:
        raise _invalid("body", "must be multipart/form-data with audio and meta") from exc

    audio = form.get("audio")
    meta_raw = form.get("meta")
    upload = audio if isinstance(audio, UploadFile) else None
    data = await upload.read() if upload is not None else None
    if data is not None and len(data) > MAX_AUDIO:
        raise _too_large()

    if data is None:
        raise _invalid("audio", "required audio file")
    if not isinstance(meta_raw, str):
        raise _invalid("meta", "required JSON string")
    if not data:
        raise _invalid("audio", "empty file")
    ctype = (upload.content_type or "") if upload is not None else ""
    ctype = ctype.split(";")[0].strip().lower()
    if ctype not in ("audio/webm", "video/webm") and not data.startswith(_EBML_MAGIC):
        raise _invalid("audio", "must be audio/webm")
    try:
        meta = ParseMeta.model_validate_json(meta_raw)
    except ValidationError as exc:
        errors = field_errors(exc.errors(), prefix="meta")
        raise AppError(400, "VALIDATION_ERROR", "Invalid request", {"errors": errors}) from exc

    if not get_settings().ai_enabled:
        raise AppError(503, "AI_NOT_CONFIGURED", "Speech service is not configured")

    try:
        transcript, result = await gemini.transcribe(data, meta)
    except Exception as exc:
        logger.warning("gemini transcribe failed: %s", type(exc).__name__)
        raise AppError(502, "EXTERNAL_SERVICE_ERROR", "Speech service failed, try again") from exc
    finally:
        del data

    request.state.source = "ai"
    out = TranscribeData(transcript=transcript, result=result)
    return ok(out.model_dump(mode="json"))
