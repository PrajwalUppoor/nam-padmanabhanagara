import textures from "./textures.json";
import { buildOuterTile } from "./outer.ts";

self.onmessage = (e: MessageEvent) => {
  const { key, buildings, roads, base, around, trees } = e.data, post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
  try {
    const t = buildOuterTile(key, buildings, roads, textures, base, around, trees);
    // Handed over instead of copied, so the game does not pause.
    post(t, [t.wires.buffer as ArrayBuffer, ...[...t.chunks, ...t.props, ...t.foliage].flatMap((c) => Object.values(c).filter((v) => ArrayBuffer.isView(v)).map((v) => (v as Float32Array).buffer as ArrayBuffer))]);
  } catch (err) { post({ key, chunks: [], solids: [], props: [], foliage: [], wires: new Float32Array(), shadows: [], lamps: [], things: [], posts: [], error: String(err) }); }
};
