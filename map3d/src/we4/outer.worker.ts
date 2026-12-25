import textures from "./textures.json";
import { buildOuterTile } from "./outer.ts";

self.onmessage = (e: MessageEvent) => {
  const { key, buildings, roads, base } = e.data;
  try {
    const t = buildOuterTile(key, buildings, roads, textures, base);
    (self as unknown as Worker).postMessage(t, t.chunks.flatMap((c) => [c.position.buffer, c.normal.buffer, c.uv.buffer, c.layer.buffer, c.color.buffer, c.index.buffer]) as Transferable[]);
  } catch (err) { (self as unknown as Worker).postMessage({ key, chunks: [], solids: [], error: String(err) }); }
};
