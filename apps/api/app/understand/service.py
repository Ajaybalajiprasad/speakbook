"""AI first when a key is set, rules on any failure (decision 0008)."""

import logging

from app.ai import gemini
from app.core.config import get_settings
from app.rules.parser import parse
from app.understand.schemas import UnderstandData, UnderstandRequest

logger = logging.getLogger("speakbook")


async def understand(req: UnderstandRequest) -> UnderstandData:
    if get_settings().ai_enabled:
        try:
            result = await gemini.understand(req.text, req)
            return UnderstandData(source="ai", result=result)
        except Exception as exc:  # timeout, quota, network, schema: all fall back
            logger.warning("gemini understand failed, using rules: %s", type(exc).__name__)
    return UnderstandData(source="rules", result=parse(req))
