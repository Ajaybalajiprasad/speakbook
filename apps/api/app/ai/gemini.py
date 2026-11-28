"""Gemini through google-genai (decision 0008): JSON output with a schema, temperature 0.

The output schema keeps `extra` as a list of key/value pairs because Gemini response schemas
do not take free-form objects; it is converted back to the contract's ParsedResult here.
"""

import asyncio
import json
from typing import Literal

from google import genai
from google.genai import types
from pydantic import BaseModel

from app.core.config import get_settings
from app.understand.schemas import (
    AnswerKind,
    Filter,
    Intent,
    ParsedResult,
    ParseMeta,
)

UNDERSTAND_TIMEOUT_S = 2.5
TRANSCRIBE_TIMEOUT_S = 15.0

_client: genai.Client | None = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=get_settings().gemini_api_key)
    return _client


class KeyValue(BaseModel):
    key: str
    value: str


class AiFilter(BaseModel):
    target: Literal["balances", "entries"]
    customer: str | None
    item: str | None
    extra: list[KeyValue]
    date_from: str | None
    date_to: str | None
    unpaid_only: bool
    sort: Literal["amount_desc", "date_desc"] | None
    limit: int | None
    answer: AnswerKind


class AiResult(BaseModel):
    intent: Intent
    customer: str | None
    item: str | None
    quantity: float | None
    unit: Literal["L", "kg", "cup", "pc"] | None
    amount: int | None
    paid: bool
    date: str | None
    due_date: str | None
    notes: str | None
    extra: list[KeyValue]
    choice_index: int | None
    filter: AiFilter | None
    confidence: float


class AiTranscript(BaseModel):
    transcript: str
    result: AiResult


_RULES = """You read short voice notes from Indian small vendors (milk, tea, tailor, mechanic)
in Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati or English, often mixed and
in native or Latin script. Return one ParsedResult as JSON.

Intents: entry (sale/service/order; also an answer to a missing field), payment (customer paid
money; paid=true), question (asks about records; set filter), correction (changes the last
entry; set ONLY the changed fields), undo, bills ("send bills"), yes, no, choice (picks one of
awaiting.options; choice_index 0-based), unclear (nothing usable; confidence 0).

Rules:
- Number words in any language become digits ("rendu"=2, "muppathi aaru"=36,
  "நூற்றி எண்பது"=180). quantity may be decimal; amount is integer rupees, only when spoken.
- customer: if it matches a context customer (same name or alias, any script or spelling),
  return the context spelling; else as heard.
- item: lower case; a context item key when it matches; if no item is spoken and context has
  exactly one item, that item (entry only); else as heard or null.
- unit: L, kg, cup or pc when spoken or implied by the item (tea/coffee=cup, milk=L).
- paid: true when paid now (cash, paid) and always for payment; default false (credit).
- date: context.today for entry and payment unless another date is spoken (yesterday etc.);
  null for every other intent. due_date: delivery/due date; a bare weekday means its next
  occurrence after today. Dates are YYYY-MM-DD.
- extra: trade fields (chest, waist, shoulder, length, vehicle_number, work...); values as
  strings of digits for numbers; vehicle_number upper case without spaces.
- awaiting field F: a bare number or short phrase -> intent entry with only extra[F] set.
  awaiting yes_no: yes or no. awaiting number: a bare number -> entry with only quantity.
  "No" followed by a new value is a correction, never "no".
- screen "ask": prefer question. Filter: target balances (customers with balance) or
  entries; "this month" = first of month to today; unpaid_only for who has not paid;
  sort amount_desc for unpaid lists, date_desc for latest/history; answer one of
  unpaid_list, latest, history, total, count (count when nothing else fits).
- Every field not used by the intent is null, false or an empty list.
- confidence: your own 0-1 estimate."""


def _prompt(meta: ParseMeta) -> str:
    ctx = {
        "today": meta.context.today.isoformat(),
        "weekday": meta.context.today.strftime("%A"),
        "trade": meta.context.trade,
        "customers": meta.context.customers,
        "items": meta.context.items,
        "language_hint": meta.language,
        "screen": meta.screen,
        "awaiting": meta.awaiting.model_dump() if meta.awaiting else None,
    }
    return f"{_RULES}\n\nContext:\n{json.dumps(ctx, ensure_ascii=False)}"


def _value(v: str) -> float | int | str:
    try:
        f = float(v)
    except ValueError:
        return v
    return int(f) if f.is_integer() else f


def _extra(pairs: list[KeyValue]) -> dict[str, float | int | str]:
    out: dict[str, float | int | str] = {}
    for kv in pairs:
        k = kv.key.strip()
        if not k:
            continue
        v = kv.value.replace(" ", "").upper() if k == "vehicle_number" else kv.value
        out[k] = _value(v)
    return out


def to_parsed(ai: AiResult) -> ParsedResult:
    flt = None
    if ai.filter is not None and ai.intent == "question":
        f = ai.filter
        flt = Filter.model_validate({**f.model_dump(exclude={"extra"}), "extra": _extra(f.extra)})
    qty = ai.quantity
    data = {
        **ai.model_dump(exclude={"extra", "filter", "quantity", "confidence"}),
        "quantity": (int(qty) if qty is not None and float(qty).is_integer() else qty),
        "extra": _extra(ai.extra),
        "filter": flt,
        "confidence": min(max(ai.confidence, 0.0), 1.0),
    }
    return ParsedResult.model_validate(data)  # raises on bad dates -> caller falls back


def _config(schema: type[BaseModel], timeout_s: float) -> types.GenerateContentConfig:
    return types.GenerateContentConfig(
        temperature=0,
        response_mime_type="application/json",
        response_schema=schema,
        thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW),
        http_options=types.HttpOptions(timeout=int(timeout_s * 1000)),
    )


async def understand(text: str, meta: ParseMeta) -> ParsedResult:
    """Raises on any failure; the caller falls back to rules."""
    client = _get_client()
    call = client.aio.models.generate_content(
        model=get_settings().gemini_model,
        contents=[_prompt(meta), f"Voice note: {text}"],
        config=_config(AiResult, UNDERSTAND_TIMEOUT_S),
    )
    response = await asyncio.wait_for(call, timeout=UNDERSTAND_TIMEOUT_S)
    ai = AiResult.model_validate_json(response.text or "")
    result = to_parsed(ai)
    if result.intent == "choice":
        options = getattr(meta.awaiting, "options", None)
        if options is None or result.choice_index is None:
            raise ValueError("choice without options")
        if not 0 <= result.choice_index < len(options):
            raise ValueError("choice out of range")
    return result


async def transcribe(audio: bytes, meta: ParseMeta) -> tuple[str, ParsedResult]:
    client = _get_client()
    call = client.aio.models.generate_content(
        model=get_settings().gemini_model,
        contents=[
            _prompt(meta)
            + "\n\nFirst write the exact transcript of the audio (empty string if nothing "
            "was said), then parse it.",
            types.Part.from_bytes(data=audio, mime_type="audio/webm"),
        ],
        config=_config(AiTranscript, TRANSCRIBE_TIMEOUT_S),
    )
    response = await asyncio.wait_for(call, timeout=TRANSCRIBE_TIMEOUT_S)
    out = AiTranscript.model_validate_json(response.text or "")
    transcript = out.transcript.strip()
    if not transcript:
        return "", ParsedResult(intent="unclear", confidence=0.0)
    return transcript, to_parsed(out.result)
