"""Packs the Poly Haven surfaces for the game: colour, and normal.xy + roughness. Run fetch_polyhaven.py first."""
import json, pathlib
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; SRC = ROOT / ".cache" / "polyhaven"; OUT = ROOT / "public" / "we4"
# name, size of one repeat in metres
LAYERS = [("painted_plaster_wall", 2.0), ("concrete_pavement", 1.8), ("monastery_stone_floor", 1.8), ("dirt_floor", 2.07), ("bark_brown_02", 1.0), ("leafy_grass", 2.0), ("asphalt_02", 3.0)]
S = 1024
colour, detail = Image.new("RGB", (S * 4, S * 2)), Image.new("RGB", (S * 4, S * 2))
info = []
for i, (name, metres) in enumerate(LAYERS):
    at = ((i % 4) * S, (i // 4) * S)
    d, n, arm = (np.asarray(Image.open(SRC / f"{name}_{k}.jpg").convert("RGB").resize((S, S)), np.float32) for k in ("Diffuse", "nor_gl", "arm"))
    d = np.clip(d * (0.55 + 0.45 * arm[..., :1] / 255), 0, 255)  # crevices baked into the colour
    colour.paste(Image.fromarray(d.astype("uint8")), at)
    detail.paste(Image.fromarray(np.dstack([n[..., 0], n[..., 1], arm[..., 1]]).astype("uint8")), at)
    mean = d.reshape(-1, 3).mean(0); info.append({"name": name, "metres": metres, "mean": [round(float(c) / 255, 3) for c in mean], "rough": round(float(arm[..., 1].mean()) / 255, 3)})
OUT.mkdir(parents=True, exist_ok=True)
colour.save(OUT / "surfaces.webp", quality=86); detail.save(OUT / "surfaces_detail.webp", quality=92)
(ROOT / "src" / "we4" / "surfaces.json").write_text(json.dumps({"size": S, "columns": 4, "layers": info}, indent=1) + "\n", encoding="utf-8")
for k in ("Diffuse", "nor_gl", "arm"): pass
A = "asphalt_02"
Image.open(SRC / f"{A}_Diffuse.jpg").save(OUT / "asphalt.webp", quality=88); Image.open(SRC / f"{A}_nor_gl.jpg").save(OUT / "asphalt_normal.webp", quality=92); Image.open(SRC / f"{A}_arm.jpg").save(OUT / "asphalt_arm.webp", quality=88)
G = "leafy_grass"
Image.open(SRC / f"{G}_Diffuse.jpg").save(OUT / "grass.webp", quality=88); Image.open(SRC / f"{G}_nor_gl.jpg").save(OUT / "grass_normal.webp", quality=92)
for f in sorted(OUT.glob("*.webp")): print(f.name, f.stat().st_size // 1024, "KB")
print(info)
