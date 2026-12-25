# Namma Padmanabhanagara

An open-world game set in Padmanabhanagar, Bengaluru, built on the real street map. Walk, run, drive, eat at SLV, pull the Ganesha ratha, dance dandiya in Lakshmikanta Park, burst crackers on Carmel ground. It runs in a web browser.

There are two ways to play, in one world: **Start story** and **Explore freely**.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer and [Git](https://git-scm.com).

```bash
git clone https://github.com/PrajwalUppoor/nam-padmanabhanagara.git
cd nam-padmanabhanagara/map3d
npm install
npm run dev
```

Open the address it prints, normally http://localhost:5173. No account, key or database is needed: the map is included. For live weather, put your own OpenWeather key in `map3d/.env.local` as `VITE_OPENWEATHER_KEY=...`; that file is never uploaded. The download is large because the vehicle models are included. A computer with its own graphics card is best.

## Controls

Move with W A S D and look with the mouse. **Shift** runs, **Enter** gets in, opens doors, buys and talks, **Tab** opens the phone. The full list is in the pause menu.

## Where things are

| Folder | What is in it |
|---|---|
| `map3d/src/we4/` | Streets, houses, shops, festivals, light and people |
| `map3d/src/three/` | Player, traffic, passers-by, police, day and night |
| `map3d/src/game/` | Missions, map positions, controls |
| `map3d/public/` | Models, pictures, sounds and the map |
| `map3d/scripts/` | Checks, measurements and the Blender scripts that make the models |
| `map3d/models-source/` | Earlier steps of the people models, needed to rebuild them |
| `docs/` | Design, local knowledge and the history of the work |
| `agent-engine/` | Helper tools for coding agents |

## Check it

From `map3d`:

```bash
npx tsc -p tsconfig.app.json --noEmit
node --experimental-strip-types scripts/test-places.mjs   # and the other scripts/test-*.mjs
node scripts/verify-game.mjs                              # plays the game in a real browser
npm run build
```

## Carry on with Claude

Open this folder in Claude Code. It reads `CLAUDE.md` by itself, which points to [the handoff](docs/history/HANDOFF.md) (what is done, what is next, decisions made) and [the conversation](docs/history/CONVERSATION.md). Then say: *"Read the handoff and carry on."*

## Credits

Map data © OpenStreetMap contributors. Weather and heights: Open-Meteo, Copernicus DEM. Ground and wall scans: Poly Haven (CC0). Started from [map3d](https://github.com/cartesiancs/map3d); see `map3d/LICENSE`. The vehicle models came from other makers and their terms have not all been checked.
