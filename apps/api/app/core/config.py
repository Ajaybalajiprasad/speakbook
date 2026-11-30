from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-haiku-5-5"
    web_origin: str = "http://localhost:3000"
    voices_dir: str = "voices"

    @property
    def ai_enabled(self) -> bool:
        """Gemini key set: needed for audio transcription."""
        return bool(self.gemini_api_key.strip())

    @property
    def claude_enabled(self) -> bool:
        return bool(self.anthropic_api_key.strip())

    @property
    def understand_model(self) -> str | None:
        if self.claude_enabled:
            return self.anthropic_model
        return self.gemini_model if self.ai_enabled else None

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.web_origin.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
