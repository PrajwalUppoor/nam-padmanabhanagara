# GDevelop hybrid — Padmanabhanagar

Use GDevelop **where it helps** (interiors, shops, cutscenes, multiplayer slices). Keep `map3d` for the OSM open world + agent craft.

## Architecture

| Layer | Role |
|-------|------|
| `map3d/` | Open world (R3F, Rapier, traffic, wanted, craft.json) |
| `map3d/src/gdevelop/` | Host iframe + postMessage protocol |
| `map3d/public/gdevelop/` | Scene catalog + island HTML (or GDJS exports) |
| `GDevelop/Extensions/PNagarBridge` | Editor/runtime actions for real GDJS exports |
| `agent-engine` `gd_*` tools | List/upsert scenes, link F-key interactions |

```
Street (map3d) --F--> GDevelopHost iframe --pnagar:*--> island / GDJS
                              ^-- cash/health/wanted --^
```

## Play the vertical slice

1. `cd map3d && npm run dev`
2. Walk to the **CHAI** sprite near spawn
3. Press **F** → Corner Chai Stall island
4. Buy chai (−₹40, +HP) or Leave / Esc

Console: `__GTA_GD__.open('provision-shop')` · `__GTA_GD__.catalog()`

## Add a scene (agent or human)

```bash
cd agent-engine
npm run agent -- tool gd_guidelines "{}"
npm run agent -- tool gd_list_scenes "{}"
npm run agent -- tool gd_upsert_scene "{\"scene\":{\"id\":\"temple\",\"title\":\"Temple\",\"kind\":\"interior\",\"entryUrl\":\"/gdevelop/islands/temple/index.html\"}}"
npm run agent -- tool gd_link_interaction "{\"lat\":12.9216,\"lng\":77.5602,\"sceneId\":\"temple\",\"prompt\":\"[F] Enter temple\"}"
```

Interaction payload written to craft.json:

```json
{
  "action": "open_shop",
  "payload": { "engine": "gdevelop", "gdevelopScene": "chai-stall" }
}
```

## Replace islands with real GDevelop exports

1. Author the scene in GDevelop desktop/web IDE (use **PNagarBridge** extension actions).
2. Export as HTML5 to e.g. `map3d/public/gdevelop/exports/chai-stall/`.
3. Set `gdjsExportUrl` on the scene entry (preferred over `entryUrl` by the host).
4. Call NotifyReady on scene start; ExitToWorld when leaving.

## Protocol (`pnagar:*`)

| Direction | Message |
|-----------|---------|
| Island → host | `pnagar:ready` |
| Host → island | `pnagar:init` + `{ cash, health, wantedStars, characterId }` |
| Island → host | `pnagar:exit` + `{ cashDelta?, setHealth?, setWantedStars?, toast? }` |
| Island → host | `pnagar:toast` |

## Do / don't

- **Do** use GDevelop for authored interiors & cutscenes
- **Do** keep street dressing on `world_*` / craft.json
- **Don't** import 17k OSM buildings into the GDevelop editor
- **Don't** run Rapier + Jolt on the same exterior scene
