"""Second repair of the citizens, after fix-legs.mjs: hands and forearms were tied to the thighs and the shirt.
Tells arm from clothes by skin colour, parts them where they touch, and gives the arms clean weights.
Usage: python fix_arms.py [--draw]"""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
DIR = Path('public/models/characters'); SRC = Path('.cache/models-legs')
DT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def repair(name, draw):
    raw = (SRC / f'{name}.glb').read_bytes(); jl = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + jl]); data = bytearray(raw[28 + jl:])
    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(DT[a['componentType']]); k = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * k
        q = np.lib.stride_tricks.as_strided(np.frombuffer(data, np.uint8, offset=o), (a['count'], t.itemsize * k), (st, 1)); return np.frombuffer(q.tobytes(), t).reshape(-1, k).copy()
    def write(q, like):
        while len(data) % 4: data.append(0)
        q = np.ascontiguousarray(q); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(data), 'byteLength': q.nbytes}); data.extend(q.tobytes()); a = {k: v for k, v in j['accessors'][like].items() if k not in ('bufferView', 'byteOffset', 'count', 'componentType', 'normalized')}
        ct = next(k for k, v in DT.items() if v == q.dtype.type); a.update(bufferView=len(j['bufferViews']) - 1, count=len(q), componentType=ct); j['accessors'].append(a); return len(j['accessors']) - 1
    names = [j['nodes'][q]['name'] for q in j['skins'][0]['joints']]; J = names.index
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            at = p['attributes']
            if 'JOINTS_0' not in at: continue
            A = {k: read(i) for k, i in at.items()}; I = read(p['indices']).reshape(-1, 3).astype(np.int64); P = A['POSITION']; n = len(P)
            W = A['WEIGHTS_0'].astype(float); W /= W.sum(1, keepdims=True); full = np.zeros((n, len(names)))
            for k in range(4): np.add.at(full, (np.arange(n), A['JOINTS_0'][:, k].astype(int)), W[:, k])
            tex = j['materials'][p['material']]['pbrMetallicRoughness'].get('baseColorTexture'); 
            if tex is None: print(name, 'part without a picture left alone', n); continue
            im = j['images'][j['textures'][tex['index']]['source']]; v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
            T = np.asarray(Image.open(io.BytesIO(bytes(data[o:o + v['byteLength']]))).convert('RGB'), float) / 255; H, Wd = T.shape[:2]
            uv = A['TEXCOORD_0'][I]; hit = np.zeros(len(I))  # share of each triangle that is skin
            for w in ((1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6)):
                q = np.tensordot(uv, np.array(w), axes=([1], [0])); c = T[(q[:, 1] % 1 * H).astype(int) % H, (q[:, 0] % 1 * Wd).astype(int) % Wd]; low = P[I].mean(1)[:, 1] < .86; hit += ((c[:, 0] - c[:, 2] > np.where(low, .035, .13)) & (c[:, 0] > np.where(low, .09, .22))) / 4  # fingers are in shade
            mid = P[I].mean(1); x, y = np.abs(mid[:, 0]), mid[:, 1]; cand = (hit >= .5) & (y < 1.2) & (y > .55) & (x > .12)
            # Keep only real arms: triangles that hang together. Marks on the clothes are small islands.
            key = np.unique(np.round(P, 4), axis=0, return_inverse=True)[1].reshape(-1); K = key[I]; root = np.arange(key.max() + 1)
            def find(a):
                while root[a] != a: root[a] = root[root[a]]; a = root[a]
                return a
            for t in np.flatnonzero(cand):
                a, b, c = (find(q) for q in K[t]); root[b] = a; root[find(c)] = a
            group = np.array([find(K[t, 0]) if cand[t] else -1 for t in range(len(I))]); ids, cnt = np.unique(group[group >= 0], return_counts=True)
            arm = np.isin(group, ids[cnt >= 40])
            # Fill holes (watch, thread on the wrist): anything surrounded by arm is arm.
            for _ in range(12):
                on = np.zeros(key.max() + 1, bool); on[K[arm]] = True; more = on[K].all(1) & ~arm & (y < 1.2) & (y > .55) & (x > .12); 
                if not more.any(): break
                arm |= more
            print(name, 'arm pieces', sorted(cnt[cnt >= 40].tolist()), 'triangles', int(arm.sum()), 'height', mid[arm, 1].min().round(2), mid[arm, 1].max().round(2))
            if draw:
                S = 900; out = Image.new('RGB', (S, S)); px = np.zeros((S, S, 3)); z = np.full((S, S), -9.); r = np.random.default_rng(0)
                for t in range(len(I)):
                    m = 60; b = r.random((m, 2)); f = b.sum(1) > 1; b[f] = 1 - b[f]; q = np.c_[1 - b.sum(1), b] @ P[I[t]]
                    for a, b_, zz in zip(((q[:, 0] + .45) * S).astype(int), ((1.45 - q[:, 1]) * S).astype(int), q[:, 2]):
                        if 0 <= a < S and 0 <= b_ < S and zz > z[b_, a]: z[b_, a] = zz; px[b_, a] = (1, .5, .2) if arm[t] else (.2 + hit[t] * .3, .3, .5)
                Image.fromarray((px * 255).astype('uint8')).save(f'.cache/r2/arm-{name}.png')
            # Part arm from clothes: corners shared by both get a twin.
            side = np.where(arm, np.where(mid[:, 0] < 0, 2, 1), 0); low = P[:, 1] < 1.13; order = {k: [v_] for k, v_ in A.items()}; label = np.full(n, -1); twins = {}; extra = []
            for t in range(len(I)):
                for k in range(3):
                    o_ = I[t, k]; s = side[t]
                    if label[o_] == -1: label[o_] = s
                    elif label[o_] != s and low[o_]:
                        if (o_, s) not in twins: twins[(o_, s)] = n + len(extra); extra.append((o_, s))
                        I[t, k] = twins[(o_, s)]
                    elif label[o_] != s: label[o_] = max(label[o_], s)
            src = np.r_[np.arange(n), [e[0] for e in extra]].astype(int); label = np.r_[label, [e[1] for e in extra]].astype(int); A = {k: v_[src] for k, v_ in A.items()}; full = full[src]; P = A['POSITION']; Y = P[:, 1]
            for s, S_ in ((1, 'L'), (2, 'R')):
                q = label == s; u = smooth(1.08, 1.2, Y); keep = smooth(1.13, 1.2, Y); new = np.zeros_like(full); new[:, J(f'UpperArm.{S_}')] = u; new[:, J(f'Forearm.{S_}')] = 1 - u; full[q] = (new * (1 - keep)[:, None] + full * keep[:, None])[q]
            # Clothes below the sleeve never follow an arm.
            arms = [J(f'{b}.{s}') for b in ('UpperArm', 'Forearm') for s in 'LR']; q = (label == 0) & (Y < 1.16); f = 1 - smooth(1.08, 1.16, Y); lost = full[:, arms].sum(1) * f; full[np.ix_(q, arms)] *= (1 - f)[q, None]; hip = 1 - smooth(.9, 1.02, Y)
            thigh = 1 - smooth(.8, .92, Y); L = P[:, 0] > 0
            for b, w in ((J('Spine'), 1 - hip), (J('Hips'), hip * (1 - thigh)), (J('Thigh.L'), hip * thigh * L), (J('Thigh.R'), hip * thigh * ~L)): full[q, b] += (lost * w)[q]
            top = np.argsort(-full, 1)[:, :4]; w = np.take_along_axis(full, top, 1); w /= w.sum(1, keepdims=True); A['JOINTS_0'] = np.where(w > 0, top, 0).astype(np.uint8 if len(names) < 256 else np.uint16); A['WEIGHTS_0'] = w.astype(np.float32)
            for k in at: at[k] = write(A[k], at[k])
            p['indices'] = write(I.reshape(-1, 1).astype(np.uint32), p['indices']); print(name, 'corners parted', len(extra))
    if draw: return
    while len(data) % 4: data.append(0)
    j['buffers'][0]['byteLength'] = len(data); text = json.dumps(j, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    (DIR / f'{name}.glb').write_bytes(b'glTF' + struct.pack('<II', 2, 28 + len(text) + len(data)) + struct.pack('<I', len(text)) + b'JSON' + text + struct.pack('<I', len(data)) + b'BIN\0' + bytes(data))
for n_ in ('citizen-rigged', 'citizen-bandi-indigo', 'citizen-bandi-maroon'): repair(n_, '--draw' in sys.argv)
