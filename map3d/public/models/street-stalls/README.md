# Indian Street Stalls (Unity → R3F)

We use free **[Indian Street Stalls](https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128)** (TSThumbSword Indi Studio) for chai / pani-puri / thela props.

The browser game is **React Three Fiber**, not Unity — you cannot drop a `.unitypackage` straight in. Export **GLB** models only.

## Steps (one-time)

1. Unity Hub → open any project.
2. Open [Indian Street Stalls](https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128) → **Add to My Assets** → **Open in Unity** → Import.
3. Install a GLTF exporter if needed (e.g. **glTFast** or Unity’s **glTF Exporter**).
4. For each stall prefab you want:
   - Drag into an empty scene
   - Export as **`.glb`** (embed textures)
5. Copy files into **this folder** and rename to match `manifest.json`:

| File | Use |
|------|-----|
| `stall_chai.glb` | Chai / tea stall |
| `stall_panipuri.glb` | Pani puri / golgappa |
| `stall_fruit.glb` | Fruit thela / cart |
| `stall_snack.glb` | Generic snack / street food |
| `stall_juice.glb` | Juice / sugarcane |

6. Hard-refresh `map3d`. Markets and seeded chai spots switch from procedural stalls to these GLBs.

Optional: edit `manifest.json` `placements` to move stalls (or use MCP `world_add_street_stall`).

## Alternative: Blender MCP (no Unity)

From `D:\gtapadmanabhnagar\VIGA`:

```powershell
.\scripts\make-stall.ps1 -Variant chai
```

Or Cursor MCP tool `blender_make_street_stall` — writes the same GLB filenames into this folder.

## License

Follow the [Unity Asset Store EULA](https://unity.com/legal/as-terms). Do not redistribute the raw Unity package as your own Asset Store product.

## Verify

```text
Ask agent: street_stalls_pack_status
Walk to Big Bazaar area / chai spawn near core
```
