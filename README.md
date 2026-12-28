# Lahore Ledger

Lahore's air today, and what the city was promised against what opened.

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000.

## Put it online

Push the folder to a GitHub repository, import it at vercel.com/new and deploy. No settings are needed.

## Optional keys

Copy `.env.example` to `.env.local`, or add the same names in Vercel and redeploy.

| Name | Adds |
| --- | --- |
| `WAQI_TOKEN` | Air stations on the map |
| `TOMTOM_KEY` | Live traffic on the map |

## Keep it current

Edit `data/projects.ts`. The rules are at the top of the file. Delays are counted only up to the opening date or the last report, so an old entry never claims a growing delay.

## Check before you launch

- **Map positions** were placed by hand and are approximate.
- **Traffic coverage** in Lahore depends on TomTom and has not been tested.
- **Terms of use:** Open-Meteo, WAQI, TomTom and the news publishers each have their own. Read them before adding ads or charging.

## Data

Air and weather: Open-Meteo. The citywide figure is a model estimate, not a street reading.
News: Daily Times, Express Tribune, ProPakistani and ARY News RSS, filtered to Lahore.
Basemap: OpenFreeMap and OpenStreetMap contributors.
