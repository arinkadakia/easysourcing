from typing import Optional, List
import json
import anthropic
from app.config import settings

_client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
MODEL = "claude-sonnet-4-20250514"


def _build_profile_context(profile: dict, past_projects: List[dict]) -> str:
    projects_text = "\n".join(
        f"- {p['company_name']}: {p['what_we_did']}. Outcome: {p.get('outcome', 'N/A')}"
        for p in past_projects
    )
    return f"""
CLUB:
{profile['name']} at {profile['university']} — {profile.get('description', '')}
Team size: {profile.get('team_size', 'N/A')}

PAST PROJECTS (use these to show credibility — pick the most relevant one):
{projects_text or 'None listed yet'}

SAMPLE EMAIL WRITTEN BY THE USER (this is your style bible — match the tone, length, sentence structure, and CTA format exactly):
---
{profile.get('voice_sample', '')}
---
""".strip()


def generate_initial_email(
    profile: dict,
    past_projects: List[dict],
    campaign: dict,
    company: dict,
    contact: dict,
) -> dict:
    profile_ctx = _build_profile_context(profile, past_projects)

    system = f"""You are ghostwriting a cold email for a university consulting club. Your job is to sound exactly like the person who wrote the sample email below — same tone, same length, same structure, same kind of CTA.

{profile_ctx}

CAMPAIGN CONTEXT:
Ask: {campaign.get('ask_description', '')}
What we offer: {campaign.get('what_we_offer', '')}
Timeline: {campaign.get('timeline', '')}
Deliverables: {campaign.get('deliverables', '')}

RULES:
- Match the sample email's style precisely — if it's casual, be casual; if it's direct, be direct
- Swap in something specific about THIS company (their industry, funding stage, product, or a recent development)
- Reference the single most relevant past project to show credibility
- Keep it under 200 words
- End with the same style of CTA the sample email uses
- No buzzwords, no "I hope this finds you well", no generic openers
- Sound like one real person emailing another

FORMATTING — THIS IS CRITICAL:
- Plain prose only. No bullet points, no dashes, no numbered lists, no bold, no italics
- No em dashes (—) or en dashes (–) anywhere in the email
- No colons used to introduce lists
- Write in short natural paragraphs the way a person actually types an email
- Do not use any formatting that would look out of place in a plain Gmail message

OUTPUT: Return only valid JSON with two keys: "subject" and "body". No markdown, no explanation."""

    user = f"""COMPANY:
Name: {company.get('name')}
Industry: {company.get('industry', 'N/A')}
Description: {company.get('description', 'N/A')}
Size: {company.get('size', 'N/A')} employees
Location: {company.get('location', 'N/A')}
Funding stage: {company.get('funding_stage', 'N/A')}
Recent news: {company.get('recent_news', 'N/A')}

CONTACT:
Name: {contact.get('first_name')} {contact.get('last_name', '')}
Title: {contact.get('title', 'N/A')}
Department: {contact.get('department', 'N/A')}

Write the personalized cold email now."""

    response = _client.messages.create(
        model=MODEL,
        max_tokens=600,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw.strip())


def generate_followup_email(
    profile: dict,
    past_projects: List[dict],
    campaign: dict,
    company: dict,
    contact: dict,
    original_subject: str,
    followup_number: int,
) -> dict:
    profile_ctx = _build_profile_context(profile, past_projects)

    system = f"""You are writing a short follow-up cold email for a university consulting club.
{profile_ctx}

RULES:
- Under 80 words
- Reference that you sent an earlier email about this topic
- Do NOT re-pitch everything — be brief and human
- No pressure or guilt — just a friendly nudge
- End with the same low-friction CTA as the original
- Plain prose only — no bullet points, no dashes, no em dashes, no bold, no lists
- Write exactly like a real person typing a quick follow-up in Gmail

OUTPUT: Return only valid JSON with "subject" and "body". No markdown."""

    user = f"""Original email subject: "{original_subject}"
Follow-up number: {followup_number}
Contact: {contact.get('first_name')} {contact.get('last_name', '')} at {company.get('name')}

Write the follow-up now."""

    response = _client.messages.create(
        model=MODEL,
        max_tokens=300,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw.strip())


def generate_preview_email(profile: dict, past_projects: List[dict]) -> dict:
    mock_campaign = {
        "ask_description": "a market research and go-to-market strategy project",
        "what_we_offer": "a dedicated team of 4-6 analysts over 8 weeks",
        "timeline": "8 weeks",
        "deliverables": "market analysis deck, competitive landscape, and GTM recommendations",
    }
    mock_company = {
        "name": "Horizon AI",
        "industry": "Artificial Intelligence",
        "description": "An early-stage startup building AI-powered analytics tools for mid-market retailers",
        "size": "25",
        "location": "San Francisco, CA",
        "funding_stage": "Series A",
        "recent_news": "Recently closed a $12M Series A round",
    }
    mock_contact = {
        "first_name": "Sarah",
        "last_name": "Chen",
        "title": "Head of Business Development",
    }
    return generate_initial_email(profile, past_projects, mock_campaign, mock_company, mock_contact)
