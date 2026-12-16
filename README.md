# Weather-aware truck routing

Helps a truck driver pick the safest of three routes, using the forecast at the hour the truck reaches each point, the load weight and the drive time.

**Status:** in progress. The risk and ranking rules are done and tested. The API and the map UI come next.

## Run it

You need [uv](https://docs.astral.sh/uv/) and Node 22 or newer.

```sh
cd backend
uv sync
uv run pytest
```

```sh
cd frontend
npm install
npm run dev
```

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
| Limits for load weight | Cargo only, 0-48,000 lb, based on the 80,000 lb US gross limit. Overweight permits are out of scope. |

## Use of AI

This project is built with Claude Code. The author made the product decisions and reviews the code.
