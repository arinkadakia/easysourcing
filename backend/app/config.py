from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str
    supabase_service_key: str
    supabase_anon_key: str
    anthropic_api_key: str
    apollo_api_key: str
    hunter_api_key: str
    sendgrid_api_key: str
    sendgrid_from_email: str
    sendgrid_from_name: str
    redis_url: str = "redis://localhost:6379/0"
    gmail_user: str = ""
    gmail_app_password: str = ""
    secret_key: str = "change-me"
    frontend_url: str = "http://localhost:3000"
    backend_url: str = "http://localhost:8000"
    # Scheduler times (24h, local to timezone below)
    nightly_generation_hour: int = 21   # 9pm — fills queue with drafts for morning review
    followup_check_hour: int = 8        # 8am — generates followup drafts
    timezone: str = "America/Los_Angeles"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
