# EasySourcing — Consulting Outreach Platform

A full-stack web app that automates consulting project sourcing for university consulting clubs.

## Quick Start

### 1. Prerequisites
- Python 3.11+
- Node 18+
- Redis (for Celery): `brew install redis && brew services start redis`
- A Supabase project

### 2. Configure environment
```bash
cp .env.example .env
# Fill in all API keys in .env
```

### 3. Run the Supabase schema
Copy the contents of `backend/schema.sql` and run it in the Supabase SQL editor.

### 4. Start the backend
```bash
cd backend
pip install -r requirements.txt
make dev          # FastAPI on :8000
make worker       # Celery worker (new terminal)
make beat         # Celery beat scheduler (new terminal)
```

### 5. Start the frontend
```bash
cd frontend
npm install
npm run dev       # React on :3000
```

Open http://localhost:3000 — you'll be taken through the onboarding flow on first visit.

## Architecture

```
frontend/          React + Tailwind + React Query
backend/
  app/
    routers/       FastAPI route handlers
    services/      Apollo, Hunter, Claude, SendGrid, email logic
    tasks/         Celery background jobs
    models/        Pydantic schemas
  celery_app/      Celery + beat config
  schema.sql       Supabase PostgreSQL schema
```

## Key Product Rules
- Auto-send is **off by default** — emails always go to the queue for review
- The Email Queue is the primary action surface
- Daily send limit is enforced strictly (no overrun)
- All API errors are caught and surfaced in the UI

## API Keys Needed
| Service | Purpose |
|---------|---------|
| Supabase | Database |
| Anthropic | Email generation (Claude) |
| Apollo.io | Company + contact discovery |
| Hunter.io | Email fallback finder |
| SendGrid | Email delivery + tracking |
