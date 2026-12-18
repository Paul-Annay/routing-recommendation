# Weather-aware truck routing

Helps a truck driver pick the safest of three routes, using the forecast at the hour the truck reaches each point, the load weight and the drive time.

**Live app:** https://routing-recommendation.vercel.app (API: https://routing-recommendation-api.vercel.app/api/places?q=denver)

**Status:** in progress. The API and a working map UI are done and tested. Final visual design comes next.

## Run it

You need [uv](https://docs.astral.sh/uv/) and Node 22 or newer.

```sh
cp .env.example .env
cd backend
uv sync
uv run --env-file ../.env python manage.py runserver
```

```sh
cd frontend
npm install
npm run dev
```

It works without any keys. Add a free [TomTom](https://developer.tomtom.com) key to `.env` as `TOMTOM_API_KEY` for trips over about 930 miles and more reliable alternatives.

Run the tests with `uv run pytest` in `backend`. They need no network or keys.

## API

| Request | Returns |
|---|---|
| `GET /api/places?q=denver` | Up to 6 matching US places |
| `GET /api/trip-plan?origin=39.7392,-104.9903&destination=40.7608,-111.8910&departure=2026-12-18T06:00&load_lb=42000&interval_miles=25` | Three routes with checkpoints, weather, risk and the recommendation, plus hourly weather for the 48-hour slider |

`departure` is local time at the origin. Errors always look like `{"error": {"code", "message", "fields"}}`.

## How a route is chosen

1. **Classify each checkpoint** ([`risk.py`](backend/trips/domain/risk.py)). Wind, rain and snow each get a level from the brief's table, the load rules can raise the wind level, and the worst of the three wins.
2. **Add up each route** ([`ranking.py`](backend/trips/domain/ranking.py)). Every checkpoint stands for the miles halfway to its neighbours.
3. **Rank the routes** by fewest No Travel miles, fewest Severe miles, fewest High miles, lowest average risk, then shortest drive time. Each rule only breaks a tie in the one before.

## Assumptions

| Where the brief is silent | What this app does |
|---|---|
| The load rules give mph without naming what it measures | Reads it as wind speed. The bands match the wind table, and wind is an external constraint the driver can't control, whereas vehicle speed could simply be reduced. |
| How wind, rain and snow combine | A checkpoint takes the worst of the three. Good conditions in one don't offset danger in another. |
| Values shared by two bands, such as 0.25 in/hr of rain | The higher level wins. 1.00 in/hr of rain and 3.0 in/hr of snow stay Severe, because the table says No Travel is above them. |
| Gaps between bands, such as 34.5 mph | Each band runs up to the start of the next, so 34.5 mph is Moderate. |
| Where No Travel fits in the ranking | It comes first. A route with any No Travel miles is never recommended. If all three have some, the app says not to depart and shows the least bad. |
| How to score average risk | Low 0, Moderate 1, High 2, Severe 3, No Travel 4, weighted by miles. |
| Sustained wind or gusts | Sustained wind sets the level. Gusts are shown beside it. |
| Who picks the 10, 25 or 50 mile interval | The driver. The default is 25. |
| Time zones | Departure is local time at the origin. Each arrival is local time at that checkpoint. |
| What the slider's hour 0 means | Departure, so the weather matches the trip. |
| Whether load affects the route itself | Yes. Routing uses a 35,000 lb empty truck plus the load, up to the 80,000 lb legal limit. |
| Truck speed | At most 65 mph, driving without stops. Rest breaks aren't added to arrival times. |
| How far ahead a trip can start | 11 days, so the whole trip stays inside the 16-day forecast. |
| Where trips can go | The 48 connected US states. |
| Limits for load weight | Cargo only, 0-48,000 lb, based on the 80,000 lb US gross limit. Overweight permits are out of scope. |

## Hosting

Two Vercel projects from this repo. `backend` runs Django as a Python function. `frontend` is a static Vite build, and `frontend/vercel.json` forwards `/api/*` to the API project, so the browser only talks to one address and needs no CORS. The API project needs `DJANGO_SECRET_KEY` and `TOMTOM_API_KEY`. Django trusts Vercel's own addresses automatically.

## Outside services

| Service | Used for | Limits handled |
|---|---|---|
| TomTom | Truck routes | Valhalla takes over if it fails, and fills in when it finds fewer than three |
| Valhalla (FOSSGIS) | Backup truck routes | Trips up to about 930 miles |
| Open-Meteo | Hourly forecasts | Counts each location as a call, 600 a minute. One request covers all checkpoints, readings are cached for 30 minutes, and a trip can use at most 500 locations |
| Photon | Address search | Searches are cached for a day |
| OpenFreeMap | Base map | None |

## Use of AI

This project is built with Claude Code. The author made the product decisions and reviews the code.
