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
- **MM Alam Road:** in the first version, the street plan is from OpenStreetMap, and building outlines and heights are from Google Open Buildings, simplified to boxes. Every shop is invented.
- **Buildings on the map:** 1.9 million outlines and heights inside Lahore District from Google Open Buildings (v3 outlines, 2.5D Temporal 2023 heights, CC BY 4.0). Checked against 92 buildings measured by hand at Mini Market: outlines line up, heights differ by 2.6 m on average. The hand figures are estimates too, and where a resident could check, Google's was closer. Rebuild with `tools/city-buildings`; tiles are in `public/b`.
- **Map markers and landmark models** were placed by hand and are approximate.
- **Traffic coverage** in Lahore depends on TomTom and has not been tested.

Map data is © OpenStreetMap contributors under the ODbL, so keep the credit. Open-Meteo, WAQI, TomTom and the news publishers each have their own terms. Read them before adding ads or charging.

## Data

Air and weather: Open-Meteo. The citywide figure is a model estimate, not a street reading.
News: Daily Times, Express Tribune and ProPakistani RSS, filtered to Lahore.
Basemap: OpenFreeMap and OpenStreetMap contributors.

## Mini Market, the realistic walk

`/walk` opens at the Mini Market roundabout (`game/mini.ts`, `components/MiniWalk.tsx`, files in `public/mm`). The first cartoon version of the whole road is still there as a second link.

**Traced by hand** from the Esri World Imagery photo of 8 October 2025 (Vantor, 0.46 m a pixel): roads and their widths, medians, the roundabout garden, building outlines, the mosque, Doongi Ground's paths, fields and sheds, walls, larger trees, roof tanks and solar panels. The photo itself is not in this repository.

**Measured from the photo:** building heights, from how much wall shows and how long the shadow is. Expect an error of about a storey, sometimes more. A Lahore resident found Tenth Avenue Mall was set far too tall (22 m, really 2 to 3 floors), so it and three others were lowered in December 2026.

**Not known, so made up:** shopfronts, wall colours, windows, interiors, lamp positions, kerb colours, how deep Doongi Ground is (1.6 m here), and the houses on the south-west edge (`UNSEEN` in `plan2.py`). Shop names come from OpenStreetMap and may be out of date.

People and vehicles are left out for now. Billboards show live air quality and headlines instead of adverts. Sign lettering is plain type, not the shops' logos, and nothing here is linked to or endorsed by any shop.

Models and materials were made for this project, except tree shapes, bark and leaf pictures from [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT).

To rebuild, see `tools/mini-market`: `plan2.py` holds the traced plan, `build2.py` makes the shapes, `bake.py` works out the light in Blender, and `pk.sh` packs the files. Then raise `V` in `game/mini.ts` so phones fetch the new files.

## Satellite view on the map

The Satellite button on `/map` shows EOxCloudless 2025 by EOX IT Services. It is free for non-commercial use only (CC BY-NC-SA 4.0). Remove it, or buy a licence, before adding ads or charging.
