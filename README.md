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
- **MM Alam Road:** in the first cartoon version, the street plan is from OpenStreetMap, and building outlines and heights are from Google Open Buildings, simplified to boxes. Every shop is invented.
- **Buildings on the map:** 1.9 million outlines and heights inside Lahore District from Google Open Buildings (v3 outlines, 2.5D Temporal 2023 heights, CC BY 4.0). Checked against 92 buildings measured by hand at Mini Market: outlines line up, heights differ by 2.6 m on average. The hand figures are estimates too, and where a resident could check, Google's was closer. Rebuild with `tools/city-buildings`; tiles are in `public/b`.
- **Map markers and landmark models** were placed by hand and are approximate.
- **Traffic coverage** in Lahore depends on TomTom and has not been tested.

Map data is © OpenStreetMap contributors under the ODbL, so keep the credit. Open-Meteo, WAQI, TomTom and the news publishers each have their own terms. Read them before adding ads or charging.

## Data

Air and weather: Open-Meteo. The citywide figure is a model estimate, not a street reading.
News: Daily Times, Express Tribune and ProPakistani RSS, filtered to Lahore.
Basemap: OpenFreeMap and OpenStreetMap contributors.

## MM Alam Road, the realistic walk

`/walk` covers the whole road, about 2 km, from Mini Market past Hussain Chowk to the Firdous Market underpass (`game/mini.ts`, `game/signs.ts`, `components/MiniWalk.tsx`, files in `public/mm`). It is cut into five stretches. Only the ones within about 230 m of you are loaded, so a phone fetches 5 to 9 MB more per stretch as you go. The first cartoon version is still there as a second link.

**Traced by hand** from the Esri World Imagery photo of 8 October 2025 (Vantor, 0.46 m a pixel): road edges and widths, medians, side streets, both roundabouts, the underpass, Doongi Ground, plots, boundary walls and about 500 trees. The photo itself is not in this repository.

**From Google Open Buildings:** all heights, and building outlines south of Mini Market. Google draws tall buildings leaning sideways, so about 25 were moved to where they stand in the photo (`MOVE` in `plan3.py`). Plots cleared since 2023 were removed (`GONE`). Four buildings put up since, or missing from Google's data, were added with heights estimated from the photo (`est` in `ADD`).

**Shop names, live:** signs south of Mini Market use OpenStreetMap names (`lib/places.ts`), put on the nearest shopfront within 30 m. `data/places.json` is the fallback. Signs at Mini Market itself are part of the model.

**Not known, so made up:** shopfronts, wall colours, windows, interiors, lamp positions, kerb colours, how deep Doongi Ground and the underpass are, and how high the steps at Hussain Chowk are.

People and vehicles are left out for now. Billboards show live air quality and headlines instead of adverts. Sign lettering is plain type, not the shops' logos, and nothing here is linked to or endorsed by any shop.

Models and materials were made for this project, except tree shapes, bark and leaf pictures from [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT).

To rebuild, see `tools/mini-market`: `plan2.py` and `plan3.py` hold the traced plans, `build2.py` and `build3.py 1..4` make the shapes, `bake.py 28 2048 [sec=1..4]` works out the light in Blender, and `pk.sh` packs the files. Then raise `V` in `game/mini.ts` so phones fetch the new files.

## The Refresh button

`POST /api/refresh` asks the air, weather and news sources again. `POST /api/refresh?only=places` asks OpenStreetMap for shop names, which can take 20 seconds or fail when its volunteer-run servers are busy; the old names then stay. Each server asks for air and news at most once a minute, and for shop names at most once every 10 minutes, because the sources are free and shared. Without the button, air and news refresh by themselves within about half an hour, and shop names daily. Building heights, the street plan and the project list do not refresh: they are files in this repository.

## Satellite view on the map

The Satellite button on `/map` shows EOxCloudless 2025 by EOX IT Services. It is free for non-commercial use only (CC BY-NC-SA 4.0). Remove it, or buy a licence, before adding ads or charging.
