from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    database_url_unpooled: str | None = None

    jwt_secret: str = Field(min_length=32)
    jwt_ttl_days: int = 7

    # Hugging Face router: an OpenAI-compatible chat completions endpoint.
    hf_token: str
    hf_api_url: str = "https://router.huggingface.co/v1/chat/completions"
    hf_model_id: str = "openai/gpt-oss-120b:together"

    cors_origins: str = "http://localhost:5173"
    environment: str = "development"

    generation_limit: int = 3
    lockout_hours: int = 24

    # Per-IP ceilings. These sit on top of the per-user quota and stop one
    # machine from minting accounts or hammering the LLM endpoint.
    login_rate: str = "10/hour"
    generate_rate: str = "20/hour"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
