# Lahore Ledger

Lahore's air by the hour, the city in 3D, building work near you, and a walk down MM Alam Road.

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

## Where things are

| Folder | Holds |
| --- | --- |
| `app` | One folder per page: today, map, walk, projects, news, help |
| `components` | Page parts. `City3D.tsx` is the map |
| `game` | The walk. `places.ts` has every shop, sign and side street |
| `data` | Projects, Lahore's border, and MM Alam Road's buildings |

## What is real and what is not

- **Border:** Lahore District, traced from OpenStreetMap relation 16117666 in December 2026. The LDA's 2050 urban boundary is not drawn, because no published map of it was found.
- **North and South line:** approximate, from the older tehsil borders.
- **MM Alam Road:** the street plan and most building outlines are traced from OpenStreetMap. Buildings south of Hussain Chowk, all heights, and every shop are invented.
- **Map markers and landmark models** were placed by hand and are approximate.
- **Traffic coverage** in Lahore depends on TomTom and has not been tested.

Map data is © OpenStreetMap contributors under the ODbL, so keep the credit. Open-Meteo, WAQI, TomTom and the news publishers each have their own terms. Read them before adding ads or charging.

## Data

Air and weather: Open-Meteo. The citywide figure is a model estimate, not a street reading.
News: Daily Times, Express Tribune and ProPakistani RSS, filtered to Lahore.
Basemap: OpenFreeMap and OpenStreetMap contributors.

## Mini Market, the realistic walk

`/walk` opens at the Mini Market roundabout (`game/mini.ts`, `components/MiniWalk.tsx`, files in `public/mm`). The first cartoon version of the whole road is still there as a second link.

- **Real:** the road layout, building plots and shop names, traced from OpenStreetMap (© contributors, ODbL). Khaadi, Café Zouk, Lahore Chatkhara and Oxford University Press were also checked against web listings in December 2026. Crumble comes from a web listing for the roundabout, so its exact spot is a guess.
- **Imagined:** building heights, fronts, colours, interiors, billboards' positions and the round garden. Sign lettering is plain type, not the shops' logos. Nothing here is linked to or endorsed by any shop.
- **Billboards** show live air quality and headlines instead of adverts.
- **Models and materials** were made for this project, except tree shapes, bark and leaf pictures from [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT).
- **Rebuilding:** `tools/mini-market` holds the scripts: `tex` (materials), `build` (geometry from `plan`), `bake` (light, needs `bpy`), `actors`, `people`, `trees`, then `pk.sh`. Paths inside point at the original workspace. After changing files in `public/mm`, raise `V` in `game/mini.ts`.
