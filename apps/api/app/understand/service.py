"""AI first when a key is set, rules on any failure (decision 0008).

With recognizer alternatives, the rules parser scores each one and the best goes on
(contract: "Choosing an alternative").
"""

import logging

from app.ai import gemini
from app.core.config import get_settings
from app.rules.parser import parse
from app.understand.schemas import ParsedResult, UnderstandData, UnderstandRequest

logger = logging.getLogger("speakbook")

COMPLETE = 3


def _completeness(p: ParsedResult, answering: bool) -> int:
    if p.intent == "unclear":
        return 0
    if p.intent not in ("entry", "payment") or answering:
        return COMPLETE
    has_number = (
        p.quantity is not None
        or p.amount is not None
        or any(isinstance(v, int | float) for v in p.extra.values())
    )
    return 1 + (p.customer is not None) + has_number


def choose(req: UnderstandRequest) -> tuple[str, ParsedResult | None]:
    """The text to parse and, when it came from scoring, its rules parse."""
    if not req.alternatives:
        return req.text, None
    cands = [(a.text, a.confidence) for a in req.alternatives]
    if req.text not in (t for t, _ in cands):
        cands.append((req.text, 0.0))
    answering = req.awaiting is not None
    best: tuple[tuple[int, float, float, int], str, ParsedResult] | None = None
    for i, (text, conf) in enumerate(cands):
        parsed = parse(req.model_copy(update={"text": text}))
        score = (_completeness(parsed, answering), parsed.confidence, conf, -i)
        if best is None or score > best[0]:
            best = (score, text, parsed)
    assert best is not None
    return best[1], best[2]


async def understand(req: UnderstandRequest) -> UnderstandData:
    text, rules_result = choose(req)
    if get_settings().ai_enabled:
        try:
            result = await gemini.understand(text, req)
            return UnderstandData(source="ai", used_text=text, result=result)
        except Exception as exc:  # timeout, quota, network, schema: all fall back
            logger.warning("gemini understand failed, using rules: %s", type(exc).__name__)
    if rules_result is None:
        rules_result = parse(req.model_copy(update={"text": text}))
    return UnderstandData(source="rules", used_text=text, result=rules_result)
