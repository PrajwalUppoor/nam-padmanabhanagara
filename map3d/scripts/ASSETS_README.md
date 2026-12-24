# Padmanabhanagar Asset Generator

Bake South-Bangalore street textures so the game stops looking like generic / NYC blocks.

## Quick start

```bash
cd map3d
npm run generate:assets
# or with real shop names from Supabase places + DB seed:
npm run generate:assets:places
```

Outputs land in `public/textures/pnagar/` (49+ PNGs + `manifest.json`).

The game loads them automatically via `src/game/pnagarTextures.ts`.

## What gets generated

| Asset | Look |
|-------|------|
| Residential facades | Cream plaster, grilled windows, AC box, Mangalore roof stripe |
| Commercial / shopfronts | Roll-up shutters, Kannada + English boards (Darshini, Medicals…) |
| Place-named shops | Real names from `places` table when `--with-places` |
| Apartments | Balcony slabs, clothes lines — not glass towers |
| Temple / school / hospital / BBMP | Typed archetypes |
| Asphalt | Dark BBMP road + yellow dashes + potholes |
| Sidewalk | Grey pavers |
| Laterite ground | Red South-Bangalore soil |
| Compound wall | Painted concrete + grill spikes |
| Mangalore roof | Tile pattern |

## Scripts

| Command | File |
|---------|------|
| `npm run generate:assets` | `scripts/generate_padmanabhanagar_assets.js` |
| `npm run generate:assets:places` | same + `--with-places --seed-db` |
| `npm run generate:pnagar` | `scripts/generate_pnagar_from_places.js` |
| `npm run ingest:streetview` | Real Google/Mapillary photos (needs API keys) |
| `npm run ingest:osm` | OSM buildings/roads/trees/landuse |

Drawing recipes live in `scripts/lib/pnagarAssets.js` (shared canvas recipes).

## Optional: real Street View photos

```bash
# Needs GOOGLE_MAPS_API_KEY in ../.env
npm run ingest:streetview
```

Photo capture is separate from procedural bake. Procedural assets are the default so you always get a Padmanabhanagar look without API spend.
