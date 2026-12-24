# Grass textures for Padmanabhanagar parks

We use textures from Unity’s free **[Grass Flowers Pack Free](https://assetstore.unity.com/packages/2d/textures-materials/nature/grass-flowers-pack-free-138810)** (AALP) when you export them here.

The browser game is **React Three Fiber**, not Unity — you cannot drop a `.unitypackage` straight in. Export **PNG textures** only.

## Steps (one-time)

1. Install/open **Unity Hub** → create or open any project.
2. Open the [Grass Flowers Pack Free](https://assetstore.unity.com/packages/2d/textures-materials/nature/grass-flowers-pack-free-138810) page → **Add to My Assets** → **Open in Unity** → Import.
3. In the Project window, find the pack’s grass/flower **textures** (usually under `Assets/.../Textures` or similar).
4. Select each useful texture → Inspector → check it’s a readable image.
5. Copy (or export) PNGs into this folder and **rename** to:

| File in this folder | Role |
|---------------------|------|
| `grass_diffuse.png` | **Required** — grass albedo |
| `grass_normal.png` | Optional normal map |
| `grass_roughness.png` | Optional (reserved) |
| `flowers_atlas.png` | Optional flower sheet for park scatter |

6. Restart / hard-refresh `map3d` (`npm run dev`). Parks (Banagiri, playgrounds) will switch from procedural turf to the pack.

## License

Follow the [Unity Asset Store EULA](https://unity.com/legal/as-terms) for that pack. Free assets are typically fine in your game if you comply with the store license — do **not** redistribute the raw pack as your own asset product.

## Verify

In-game: walk to **Banagiri Park**. Console:

```js
// after load, grass source is either unity-pack or procedural
```

Or ask the agent: `list_public_assets` and look for `/textures/nature/grass/`.
