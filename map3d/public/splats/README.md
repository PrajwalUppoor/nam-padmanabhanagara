# Gaussian splat tiles (Street View → 3DGS → game)

Drop **`.splat`** files here (not raw `.ply`). Drei’s `<Splat />` only loads `.splat`.

## Pipeline

1. Run [`streetview-to-3dgs`](../../streetview-to-3dgs/README.md) Gradio app → generate `final_output.ply` for a Padmanabhanagar lat/lng.
2. Convert:
   ```bash
   pip install plyfile numpy
   python map3d/scripts/convert_ply_to_splat.py path/to/final_output.ply -o map3d/public/splats/banagiri.splat
   ```
3. Register via MCP `splat_register` or edit `map3d/public/world/splats.json`.
4. Hard-refresh `map3d`. Walk near the lat/lng — splat appears as a photoreal backdrop.

## Important

- Splats have **no collision**. Cars/players still use OSM/Rapier meshes.
- Use for **landmark hero shots** (Banagiri Park entrance, Promont vista, Big Bazaar corner) — not the entire neighbourhood at once (VRAM).
- Keep tile `maxDistanceM` ~100–160 so only nearby tiles load.

See `streetview-to-3dgs/GAME_INTEGRATION.md`.
