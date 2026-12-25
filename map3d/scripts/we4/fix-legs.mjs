// Separates the citizens' legs, gives them clean weights and adds foot bones. Reads untouched copies from .cache/models-original.
import fs from 'node:fs';
const SIZE = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, ARR = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const KNEE = 0.48, ANKLE = 0.08, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
for (const name of ['citizen-rigged', 'citizen-bandi-indigo', 'citizen-bandi-maroon']) {
  const file = `public/models/characters/${name}.glb`, buf = fs.readFileSync(`.cache/models-original/${name}.glb`), jl = buf.readUInt32LE(12), j = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl), extra = []; let end = bin.length;
  const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = COUNT[a.type], s = SIZE[a.componentType], stride = v.byteStride || n * s, out = new ARR[a.componentType](a.count * n);
    for (let k = 0; k < a.count; k++) { const at = (v.byteOffset || 0) + (a.byteOffset || 0) + k * stride; out.set(new ARR[a.componentType](bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * s)), k * n); } return out; };
  const write = (data, type, base = {}, target) => { const raw = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = Buffer.alloc((4 - raw.length % 4) % 4); j.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: raw.length, ...(target ? { target } : {}) }); extra.push(raw, pad); end += raw.length + pad.length;
    const ct = data instanceof Float32Array ? 5126 : data instanceof Uint32Array ? 5125 : data instanceof Uint16Array ? 5123 : 5121; j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: ct, count: data.length / COUNT[type], type, ...base }); return j.accessors.length - 1; };
  const skin = j.skins[0], node = n => j.nodes.findIndex(x => x.name === n), joint = n => skin.joints.indexOf(node(n)), ibm = [...read(skin.inverseBindMatrices)];
  for (const s of ['L', 'R']) {
    j.nodes.push({ name: `Foot.${s}`, translation: [0, 0.4, 0] }); const f = j.nodes.length - 1, shin = j.nodes[node(`Shin.${s}`)]; (shin.children ??= []).push(f); skin.joints.push(f);
    // Same axes as the shin, 40 cm further down it.
    const m = ibm.slice(joint(`Shin.${s}`) * 16, joint(`Shin.${s}`) * 16 + 16); m[13] -= 0.4; ibm.push(...m);
  }
  skin.inverseBindMatrices = write(new Float32Array(ibm), 'MAT4');
  let split = 0;
  for (const mesh of j.meshes) for (const p of mesh.primitives) {
    if (p.attributes.JOINTS_0 === undefined) continue;
    const A = Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [k, { a: j.accessors[i], d: [...read(i)] }])), idx = [...read(p.indices)], n0 = A.POSITION.a.count, pos = A.POSITION.d;
    const wn = { 5121: 255, 5123: 65535, 5126: 1 }[A.WEIGHTS_0.a.componentType]; if (wn !== 1) A.WEIGHTS_0.d = A.WEIGHTS_0.d.map(v => v / wn);
    // The gap between the shoes wanders off the centre line: follow the lowest point between them, slice by slice.
    const Z = z => Math.round(z / 0.01), top = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      const v = [0, 1, 2].map(k => pos.slice(idx[t + k] * 3, idx[t + k] * 3 + 3)); if (Math.min(...v.map(q => q[1])) > 0.2) continue;
      for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8 - a; b++) { const q = [0, 1, 2].map(c => (v[0][c] * a + v[1][c] * b + v[2][c] * (8 - a - b)) / 8), key = Z(q[2]) + ':' + Math.round(q[0] / 0.005); top.set(key, Math.max(top.get(key) ?? 0, q[1] + 0.001)); }
    }
    const gap = new Map(); for (let z = -20; z <= 20; z++) { let best = 0, low = 9; for (let x = 0; x <= 22; x++) { const cost = (top.get(z + ':' + x) ?? 0) + (top.get(z + ':' + (x + 1)) ?? 0) + x * 0.0004; if (cost < low) { low = cost; best = (x + 0.5) * 0.005; } } gap.set(z, best); }
    console.log(name, 'gap runs from', Math.min(...gap.values()).toFixed(3), 'to', Math.max(...gap.values()).toFixed(3));
    const side = Array.from({ length: n0 }, (_, i) => { const y = pos[i * 3 + 1]; return y >= 0.6 ? 0 : Math.sign(pos[i * 3] - (gap.get(Z(pos[i * 3 + 2])) ?? 0) * (1 - smooth(0.1, 0.2, y))) || 1; }), twins = new Map();
    // Which leg each triangle belongs to; small stray pieces go with the shoe around them.
    const T = idx.length / 3, leg = Array.from({ length: T }, (_, t) => { const s = [0, 1, 2].map(k => side[idx[t * 3 + k]]); return s.includes(1) || s.includes(-1) ? (s[0] + s[1] + s[2] >= 0 ? 1 : -1) : 0; });
    const spot = i => [0, 1, 2].map(k => pos[i * 3 + k].toFixed(4)).join();
    const root = Array.from({ length: T }, (_, t) => t), find = t => { while (root[t] !== t) t = root[t] = root[root[t]]; return t; }, seen = new Map(), size = new Map();
    for (let t = 0; t < T; t++) if (leg[t]) for (let k = 0; k < 3; k++) { const key = leg[t] + ':' + spot(idx[t * 3 + k]); if (seen.has(key)) root[find(t)] = find(seen.get(key)); else seen.set(key, t); }
    for (let t = 0; t < T; t++) if (leg[t]) size.set(find(t), (size.get(find(t)) || 0) + 1);
    let strays = 0; for (let t = 0; t < T; t++) if (leg[t] && size.get(find(t)) < 80) { leg[t] *= -1; strays++; }
    for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
      const o = idx[t * 3 + k], keep = leg[t]; if (!keep || !side[o] || side[o] === keep) continue; split++;
      const key = o + ':' + keep; if (!twins.has(key)) { twins.set(key, side.length); side.push(keep); for (const v of Object.values(A)) { const c = COUNT[v.a.type]; v.d.push(...v.d.slice(o * c, o * c + c)); } }
      idx[t * 3 + k] = twins.get(key);
    }
    console.log(name, 'stray triangles reassigned', strays);
    side.forEach((s, i) => {
      if (!s) return; const y = pos[i * 3 + 1], S = s > 0 ? 'L' : 'R', shin = 1 - smooth(KNEE - 0.07, KNEE + 0.07, y), foot = 1 - smooth(ANKLE - 0.01, ANKLE + 0.05, y), blend = 1 - smooth(0.54, 0.6, y);
      const own = new Map(); for (let k = 0; k < 4; k++) { const w = A.WEIGHTS_0.d[i * 4 + k] * (1 - blend); if (w > 0) own.set(A.JOINTS_0.d[i * 4 + k], w); }
      for (const [b, w] of [[`Thigh.${S}`, 1 - shin], [`Shin.${S}`, shin * (1 - foot)], [`Foot.${S}`, shin * foot]]) if (w * blend > 0) own.set(joint(b), (own.get(joint(b)) || 0) + w * blend);
      const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((q, e) => q + e[1], 0);
      for (let k = 0; k < 4; k++) { A.JOINTS_0.d[i * 4 + k] = top[k]?.[0] ?? 0; A.WEIGHTS_0.d[i * 4 + k] = (top[k]?.[1] ?? 0) / sum; }
    });
    for (const [k, v] of Object.entries(A)) { const Kind = k === 'WEIGHTS_0' ? Float32Array : ARR[v.a.componentType]; p.attributes[k] = write(new Kind(v.d), v.a.type, { ...(v.a.normalized && k !== 'WEIGHTS_0' ? { normalized: true } : {}), ...(v.a.min ? { min: v.a.min, max: v.a.max } : {}) }, 34962); }
    p.indices = write(new Uint32Array(idx), 'SCALAR', {}, 34963);
  }
  j.buffers[0].byteLength = end; let text = Buffer.from(JSON.stringify(j)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20), bh = Buffer.alloc(8), body = Buffer.concat([bin, ...extra]); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + body.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); bh.writeUInt32LE(body.length); bh.write('BIN\0', 4);
  fs.writeFileSync(file, Buffer.concat([head, text, bh, body])); console.log(name, 'legs separated at', split, 'corners, foot bones added');
}
