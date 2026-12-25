"""Straighten, even out and pack pieces of the we4 street pictures.
Usage: python build_textures.py SOURCE_DIR   (SOURCE_DIR is only read)
Writes public/we4/facades.webp, public/we4/foliage.webp and src/we4/textures.json"""
import json, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).parent; ROOT = HERE.parents[1]; SRC = Path(sys.argv[1]); N = 512; COLS = 8
spec = json.loads((HERE / 'crops.json').read_text()); cache = {}
def picture(name):
    if name not in cache: cache[name] = Image.open(SRC / f'{name}.png').convert('RGB')
    return cache[name]
def rectify(im, quad, size=N):
    W, H = im.size; dst = [(0, 0), (size, 0), (size, size), (0, size)]; A = []; b = []
    for (x, y), (u, v) in zip(dst, [(q[0] * W, q[1] * H) for q in quad]):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    c = np.linalg.solve(np.array(A, float), np.array(b, float))
    return np.asarray(im.transform((size, size), Image.PERSPECTIVE, tuple(c), Image.BICUBIC), float) / 255
def lum(a): return a @ np.array([.299, .587, .114])
def flatten(a, strength):
    """Remove broad shading from the photo so the game's own light can take over."""
    l = lum(a); broad = ndimage.gaussian_filter(l, N * .22, mode='nearest')
    return a * (1 + strength * (l.mean() / np.maximum(broad, .08) - 1))[..., None]
def expose(a, target, pull):
    return a * (1 + pull * (target / max(lum(a).mean(), .05) - 1))
def seamless(a, band=.22):
    k = int(N * band); out = a.copy(); ramp = np.linspace(0, 1, k)
    for ax in (0, 1):
        o = np.moveaxis(out, ax, 0).copy(); r = ramp.reshape(-1, 1, 1)
        o[-k:] = o[-k:] * (1 - r) + np.roll(o, 0, 0)[:k][::-1] * r
        out = np.moveaxis(o, 0, ax)
    return out
# The clean part of each wall (left, top, right, bottom); the rest shows roof edges, pipes and cracks that would repeat every few metres.
CLEAN = {'wall_ochre': (.12, .52, .66, .90), 'wall_pink': (.02, .53, .60, .79), 'wall_yellow': (.62, .06, .97, .94), 'wall_slate': (.08, .05, .92, .60), 'wall_cream': (.36, .06, .94, .94), 'wall_white': (.06, .04, .96, .96), 'wall_stain': (.30, .06, .92, .94)}
def patch(a, box):
    """Plaster with the colour and grain of the clean patch, its marks scattered afresh: it tiles with no seam and nothing to recognise."""
    x0, y0, x1, y1 = (int(v * N) for v in box); q = a[y0:y1, x0:x1]; mean = q.mean((0, 1)); q = q - mean
    h, w = q.shape[:2]; win = np.outer(np.hanning(h), np.hanning(w))[..., None]; big = np.zeros((N, N, 3)); big[:h, :w] = q * win
    f = np.fft.fft2(big, axes=(0, 1)); r = np.fft.fft2(np.random.default_rng(int(x0 + 7 * y1)).normal(size=(N, N))); f[0, 0] = 0
    out = np.real(np.fft.ifft2(f * (r / np.maximum(np.abs(r), 1e-9))[..., None], axes=(0, 1))); out -= out.mean((0, 1))
    return mean + np.clip(out / max(out.std(), 1e-6), -2.2, 2.2) * min(q.std(), .045)
layers = []; n = len(spec['crops']); sheet = np.zeros((-(-n // COLS) * N, COLS * N, 3))
for i, c in enumerate(spec['crops']):
    a = rectify(picture(c['src']), c['quad']); k = c['kind']
    if k in ('wall', 'ground'):
        a = flatten(a, .9)
        a = expose(a, {'road': .34, 'slabs': .46, 'dirt': .40, 'bark': .30, 'wall_slate': .33, 'wall_stone': .42}.get(c['name'], .68), .9)
        a = patch(a, CLEAN[c['name']]) if c['name'] in CLEAN else seamless(a)
    else: a = expose(flatten(a, .35), .50, .55)
    a = np.clip(a, 0, 1); y, x = divmod(i, COLS); sheet[y*N:(y+1)*N, x*N:(x+1)*N] = a
    r, g, b = (a.mean((0, 1)) * 255).round().astype(int)
    layers.append({'name': c['name'], 'kind': k, 'layer': i, 'm': c['m'], 'color': f'#{r:02x}{g:02x}{b:02x}'})
out = ROOT / 'public/we4'; out.mkdir(parents=True, exist_ok=True)
Image.fromarray((sheet * 255).astype('uint8')).save(out / 'facades.webp', quality=88)
F = 512; fol = np.zeros((F, F * len(spec['foliage']), 4))
for i, c in enumerate(spec['foliage']):
    im = picture(c['src']); W, H = im.size; b = c['box']
    a = np.asarray(im.crop((int(b[0]*W), int(b[1]*H), int(b[2]*W), int(b[3]*H))).resize((F, F), Image.LANCZOS), float) / 255
    l = lum(a); sky = np.clip((l - .52) / .16, 0, 1); yy, xx = np.mgrid[0:F, 0:F] / (F - 1) - .5
    rng = np.random.default_rng(zlib.crc32(c['name'].encode())); noise = ndimage.gaussian_filter(rng.random((F, F)), 14); noise = (noise - noise.mean()) / noise.std()
    edge = np.clip((.40 + .035 * noise - np.hypot(xx, yy * 1.05)) / .02, 0, 1)
    fine = ndimage.gaussian_filter(rng.random((F, F)), 4); fine = (fine - fine.mean()) / fine.std()
    alpha = edge * (1 - sky) * (np.clip((fine + 1.5 - 2.6 * np.clip(np.hypot(xx, yy) - .22, 0, 1) * 4) / .3, 0, 1))
    a = np.clip(expose(a, .30, .8) * [.96, 1.06, .86], 0, 1)
    fol[:, i*F:(i+1)*F, :3] = a; fol[:, i*F:(i+1)*F, 3] = alpha
Image.fromarray((fol * 255).astype('uint8'), 'RGBA').save(out / 'foliage.webp', quality=88, exact=True)
(ROOT / 'src/we4/textures.json').write_text(json.dumps({'size': N, 'columns': COLS, 'layers': layers, 'foliage': len(spec['foliage'])}, indent=1))
print(len(layers), 'pieces', {k: sum(l['kind'] == k for l in layers) for k in dict.fromkeys(l['kind'] for l in layers)})
