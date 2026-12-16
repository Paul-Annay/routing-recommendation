---
name: django-api
description: Backend conventions for this repo's Django REST Framework API. Use when adding or changing anything under backend/, including risk rules, ranking, external API clients, serializers, views, settings or tests.
---

# Django API conventions

This API has no database, users or sessions. Don't add models, migrations, auth or the admin.

## Layers (imports only point downwards)
1. `trips/views.py`: HTTP only. Validate input, call one service function, return the result.
2. `trips/services/`: orchestration and external API clients (routing, weather, geocoding).
3. `trips/domain/`: pure functions and frozen dataclasses. Standard library only: no Django, network, clock or settings.

## Domain rules
- Every threshold in the brief lives in one place, `domain/risk.py`.
- Reject bad readings (missing, NaN, negative) with an error. Never let them fall through to Low.
- Units are in names: `wind_mph`, `rain_in_per_hr`, `load_lb`, `miles`.
- Times are timezone-aware UTC inside the backend. Convert to local time only in the response.

## External APIs
- One client module per provider, with a timeout, a typed error and cached responses.
- A provider failure becomes a clear 502 or 503 message, never a stack trace or a guess.
- Keys come from environment variables and stay out of logs, URLs in errors and responses.

## Validation
- Use DRF serializers for input. Error messages say what is wrong and what is allowed.

## Tests
- `uv run pytest` must pass with the network off. Use saved responses for API clients.
- Domain tests are tables of cases. Cover both sides of every threshold.
- Use Hypothesis for rules that must always hold.
