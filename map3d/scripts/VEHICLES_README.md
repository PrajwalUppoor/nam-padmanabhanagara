# Vehicle assets & traffic NPCs

## Sync GLBs from repo root

```bash
npm run sync:vehicles
```

Copies Bengaluru vehicle models into `public/` with short names (`auto.glb`, `tiago.glb`, `safari.glb`, …).

## Traffic mix (`src/game/trafficFleet.ts`)

Weighted spawn (higher = more common on Padmanabhanagar roads):

| Weight | Vehicles |
|--------|----------|
| High | Auto, Wagon R, Alto, Maruti 800, Tiago, RX115, Punch |
| Mid | Royal Enfield, i20, Brezza, Creta, Nano |
| Rare | Safari, Wheel loader (max 1) |

## Physics (`TrafficSystem.tsx`)

- Accel / brake toward cruise speed
- Brake for player ahead in lane + NPC ahead
- Soft collision impulse with player vehicle
- GLB loads only within ~90 m (proxy boxes farther away)
