import asyncio

from anthropic import AsyncAnthropic

from app.ai.gemini import RULES, AiResult, checked, context
from app.core.config import get_settings
from app.understand.schemas import ParsedResult, ParseMeta

# Haiku answers in about 2 s; the first call on a cold connection needs more.
UNDERSTAND_TIMEOUT_S = 5.0

_client: AsyncAnthropic | None = None


def _get_client() -> AsyncAnthropic:
    global _client
    if _client is None:
        # No SDK retries: a slow call falls back to the rule parser instead.
        _client = AsyncAnthropic(
            api_key=get_settings().anthropic_api_key,
            timeout=UNDERSTAND_TIMEOUT_S,
            max_retries=0,
        )
    return _client


async def understand(text: str, meta: ParseMeta) -> ParsedResult:
    call = _get_client().messages.parse(
        model=get_settings().anthropic_model,
        max_tokens=2048,
        thinking={"type": "disabled"},
        output_config={"effort": "low"},
        system=[{"type": "text", "text": RULES, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": f"{context(meta)}\n\nVoice note: {text}"}],
        output_format=AiResult,
    )
    response = await asyncio.wait_for(call, timeout=UNDERSTAND_TIMEOUT_S)
    if response.stop_reason != "end_turn" or response.parsed_output is None:
        raise ValueError(f"no parsed output: {response.stop_reason}")
    return checked(response.parsed_output, meta)
