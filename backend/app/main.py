from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import profile, campaigns, companies, contacts, emails, analytics, webhooks, user_settings

app = FastAPI(title="EasySourcing API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(profile.router, prefix="/api/profile", tags=["profile"])
app.include_router(campaigns.router, prefix="/api/campaigns", tags=["campaigns"])
app.include_router(companies.router, prefix="/api/companies", tags=["companies"])
app.include_router(contacts.router, prefix="/api/contacts", tags=["contacts"])
app.include_router(emails.router, prefix="/api/emails", tags=["emails"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(webhooks.router, prefix="/api/webhooks", tags=["webhooks"])
app.include_router(user_settings.router, prefix="/api/user-settings", tags=["user-settings"])


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/health/integrations")
def integrations_health():
    from app.config import settings
    return {
        "anthropic": bool(settings.anthropic_api_key and settings.anthropic_api_key.startswith("sk-")),
        "apollo": bool(settings.apollo_api_key and len(settings.apollo_api_key) > 5),
        "hunter": bool(settings.hunter_api_key and len(settings.hunter_api_key) > 5),
        "sendgrid": bool(settings.sendgrid_api_key and settings.sendgrid_api_key.startswith("SG.")),
    }
