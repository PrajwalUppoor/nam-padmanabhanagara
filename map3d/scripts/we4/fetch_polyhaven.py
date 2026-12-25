"""Downloads the Poly Haven surfaces (all CC0) used by the streets. Usage: python scripts/we4/fetch_polyhaven.py"""
import json, pathlib, hashlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
SURFACES = ["asphalt_02", "painted_plaster_wall", "concrete_pavement", "monastery_stone_floor", "dirt_floor", "leafy_grass", "bark_brown_02"]
OUT = pathlib.Path(__file__).resolve().parents[2] / ".cache" / "polyhaven"
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "texture-fetch"}), timeout=60).read()
def surface(name):
    files, done = json.loads(get(f"https://api.polyhaven.com/files/{name}")), []
    for kind in ["Diffuse", "nor_gl", "arm"]:
        f = files[kind]["1k"]["jpg"]; path = OUT / f"{name}_{kind}.jpg"
        if not path.exists() or hashlib.md5(path.read_bytes()).hexdigest() != f["md5"]:
            data = get(f["url"]); assert hashlib.md5(data).hexdigest() == f["md5"], path.name; path.write_bytes(data)
        done.append(f"{path.name} {f['size'] // 1024} KB")
    return done
OUT.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(4) as pool:
    for done in pool.map(surface, SURFACES): print("\n".join(done))
