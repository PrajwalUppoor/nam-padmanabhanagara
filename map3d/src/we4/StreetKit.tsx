import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import info from "./textures.json";
import { AREA } from "./area";
import { VERGE_Y, type DressedCity } from "./city";
import { CHUNK_M, HOUSES_M, THINGS_M } from "./mesher";
import OuterStreets from "./OuterStreets";
import PlaceSigns, { ShopGlass } from "./PlaceSigns";
import surfaces from "./surfaces.json";
import { loadSheet, streetMaterial, streetUniforms } from "./photoMaterial";
import { moodAt } from "./mood";
import { getGameHour } from "@/three/DayNightCycle";
import { useAdminStore } from "@/state/adminStore";
import { useVisualQualityStore } from "@/three/VisualQuality";
import { blossomTexture } from "./Blossom";
import { useSettingsStore } from "@/state/settingsStore";
import { seeded } from "./random";
import { toWorld } from "./streetBuilder";

function toGeometry(c: { position: number[]; normal: number[]; uv: number[]; color: number[]; index: number[]; layer?: number[]; bloom?: number[] }) {
  const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute("position", f(c.position, 3)); g.setAttribute("normal", f(c.normal, 3)); g.setAttribute("color", f(c.color, 3));
  if (c.bloom) g.setAttribute("bloom", f(c.bloom, 1));
  if (c.layer) { g.setAttribute("puv", f(c.uv, 2)); g.setAttribute("layer", f(c.layer, 1)); } else g.setAttribute("uv", f(c.uv, 2));
  g.setIndex(c.index); g.computeBoundingSphere(); return g;
}

/** Stone slabs and bare earth under everything; every square is turned differently so the pattern never lines up. */
function vergeGeometry() {
  const a = toWorld({ lat: AREA.north, lng: AREA.west }), b = toWorld({ lat: AREA.south, lng: AREA.east }), slab = info.layers.find((l) => l.name === "slabs")!.layer;
  const dirt = info.layers.find((l) => l.name === "dirt")!.layer, random = seeded("verge");
  const e = 45, step = 3.1, nx = Math.ceil((b.x - a.x + 2 * e) / step), nz = Math.ceil((b.z - a.z + 2 * e) / step), c = { position: [] as number[], normal: [] as number[], uv: [] as number[], color: [] as number[], layer: [] as number[], index: [] as number[] };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = a.x - e + i * step, z = a.z - e + j * step, turn = Math.floor(random() * 4), flip = random() < 0.5, layer = random() < 0.16 ? dirt : slab, k = 0.82 + random() * 0.14, q = c.position.length / 3;
    const corners = [[0, 0], [0, 1], [1, 1], [1, 0]];
    corners.forEach(([u, v], n) => { const [s, t] = corners[(n + turn) % 4]; c.position.push(x + u * step, VERGE_Y, z + v * step); c.normal.push(0, 1, 0); c.uv.push(0.02 + (flip ? 1 - s : s) * 0.96, 0.02 + t * 0.96); c.color.push(k * 1.02, k * 0.97, k * 0.9); c.layer.push(layer); });
    c.index.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  return toGeometry(c);
}
/** One mesh of soft dark patches: contact shade under parked things and dappled shade under trees. */
function shadowGeometry(s: number[]) {
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i < s.length; i += 6) {
    const [x, z, hw, hl, yaw, leafy] = s.slice(i, i + 6), sn = Math.sin(yaw), cs = Math.cos(yaw), b = position.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { position.push(x + cs * u * hw + sn * v * hl, VERGE_Y + 0.05 + (i % 60) * 0.0002, z - sn * u * hw + cs * v * hl); uv.push((leafy ? 0.75 : 0.25) + u * 0.24, 0.5 + v * 0.49); }
    index.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
function shadowTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d")!;
  const blob = (cx: number, cy: number, r: number, a: number) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(12,10,16,${a})`); g.addColorStop(0.55, `rgba(12,10,16,${a * 0.75})`); g.addColorStop(1, "rgba(12,10,16,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  blob(128, 128, 122, 0.62); let a = 0.5;
  for (let i = 0; i < 90; i++) { a = (a * 7.13 + 0.317) % 1; const q = Math.sqrt((i + 0.5) / 90) * 96, t = i * 2.39996; blob(384 + Math.cos(t) * q, 128 + Math.sin(t) * q, 12 + a * 16, 0.42); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const block = (c: Parameters<typeof toGeometry>[0] & { key: string }) => { const [x, z] = c.key.split("_").map(Number); return { key: c.key, x: (x + 0.5) * CHUNK_M, z: (z + 0.5) * CHUNK_M, g: toGeometry(c) }; };

export default function StreetKit({ city, buildings, roads, trees, playerRef }: { city: DressedCity; buildings: any[]; roads: any[]; trees: any[]; playerRef: RefObject<THREE.Group | null> }) {
  const kit = useMemo(() => {
    const uniforms = streetUniforms(), photo = streetMaterial(uniforms), leaves = new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true, color: "#47603a", side: THREE.DoubleSide, alphaTest: 0.5 });
    // Leaves right in front of the camera thin out, so trees never hide the player.
    const season = { value: 0 }, flowers = { value: blossomTexture() };
    leaves.onBeforeCompile = (sh) => { sh.uniforms.season = season; sh.uniforms.flowers = flowers;
      sh.vertexShader = "attribute float bloom; varying float vBloom;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBloom = bloom;");
      // In blossom season the trumpet trees swap leaves for bunches of flowers.
      sh.fragmentShader = "uniform float season; uniform sampler2D flowers; varying float vBloom;\n" + sh.fragmentShader.replace("#include <map_fragment>", `
      #ifdef USE_MAP
        if (vBloom > .5 && season > .5) { vec4 fl = texture2D(flowers, vec2(fract(vMapUv.x * 4.), vMapUv.y)); diffuseColor = vec4(fl.rgb * (vBloom > 1.5 ? vec3(1.15, .72, .05) : vec3(1.05, .27, .50)), fl.a); } else { diffuseColor *= texture2D(map, vMapUv); }
      #endif`).replace("#include <color_fragment>", "if (vBloom > .5 && season > .5) diffuseColor.rgb *= .45 + .6 * vColor.g; else { diffuseColor.rgb *= vColor; }").replace("#include <alphatest_fragment>", `#include <alphatest_fragment>
      float nearby = length(vViewPosition); if (nearby < 7. && fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) > (nearby - 4.) / 3.) discard;`); };
    const shade = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }), wire = new THREE.LineBasicMaterial({ color: "#1d1b1e" });
    const wires = new THREE.BufferGeometry(); wires.setAttribute("position", new THREE.Float32BufferAttribute(city.wires, 3));
    return { season, flowers, uniforms, photo, leaves, shade, wire, wires, verge: vergeGeometry(), shadows: shadowGeometry(city.shadows), solid: city.chunks.map(block), props: city.props.map(block), foliage: city.foliage.map(block) };
  }, [city]);

  useEffect(() => {
    let live = true;
    const put = (slot: { value: THREE.Texture }) => (t: THREE.Texture) => { if (!live) return t.dispose(); slot.value.dispose(); slot.value = t; };
    const n = surfaces.layers.length;
    loadSheet("/we4/surfaces.webp", surfaces.size, surfaces.columns, n, true).then(put(kit.uniforms.surf)).catch((e) => console.warn("Ground and wall scans not loaded.", e));
    loadSheet("/we4/surfaces_detail.webp", surfaces.size, surfaces.columns, n, false).then(put(kit.uniforms.detail)).catch((e) => console.warn("Relief not loaded.", e));
    loadSheet("/we4/facades.webp", info.size, info.columns, info.layers.length, true).then((t) => { put(kit.uniforms.photos)(t); (window as any).__WE4_PHOTOS__ = "loaded"; }).catch((e) => { (window as any).__WE4_PHOTOS__ = "plain"; console.warn("Street photos not loaded, using plain colours.", e); });
    new THREE.TextureLoader().load("/we4/foliage.webp", (t) => { if (!live) return t.dispose(); t.colorSpace = THREE.SRGBColorSpace; kit.leaves.map = t; kit.leaves.color.setRGB(1.7, 1.65, 1.35); kit.leaves.needsUpdate = true; }, undefined, () => console.warn("Leaf picture not loaded."));
    return () => { live = false; };
  }, [kit]);

  const shadows = useVisualQualityStore((s) => s.shadows);
  const blossom = useSettingsStore((s) => s.season === "blossom");
  useFrame((_, dt) => {
    kit.season.value = blossom ? 1 : 0;
    const u = kit.uniforms, sun = moodAt(getGameHour()).sun; u.night.value = THREE.MathUtils.clamp((1.5 - sun) / 1.1, 0, 1);
    u.wet.value = THREE.MathUtils.damp(u.wet.value, useAdminStore.getState().rainEnabled ? 1 : 0, 0.35, dt);
    kit.shade.opacity = shadows ? 0.35 : 1;
  });
  // Only blocks near the camera are drawn; the haze hides the rest.
  const near = useRef<{ mesh: THREE.Mesh; x: number; z: number; far: number }[]>([]);
  const track = (c: { x: number; z: number }, far: number) => (mesh: THREE.Mesh | null) => { if (!mesh) return; const e = { mesh, x: c.x, z: c.z, far }; near.current.push(e); return () => { near.current = near.current.filter((q) => q !== e); }; };
  useFrame(({ camera }) => { for (const e of near.current) e.mesh.visible = Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < e.far + CHUNK_M * 0.7; });

  return (
    <group name="we4-streets">
      <mesh receiveShadow geometry={kit.verge} material={kit.photo} />
      <mesh geometry={kit.shadows} material={kit.shade} renderOrder={1} />
      {kit.solid.map((c) => <mesh castShadow receiveShadow ref={track(c, HOUSES_M)} key={c.key} geometry={c.g} material={kit.photo} />)}
      {kit.props.map((c) => <mesh castShadow receiveShadow ref={track(c, THINGS_M)} key={c.key} geometry={c.g} material={kit.photo} />)}
      {kit.foliage.map((c) => <mesh castShadow receiveShadow ref={track(c, THINGS_M + 40)} key={c.key} geometry={c.g} material={kit.leaves} />)}
      <OuterStreets buildings={buildings} roads={roads} trees={trees} city={city} kit={kit} playerRef={playerRef} />
      <PlaceSigns signs={city.signs} />
      <ShopGlass sheets={city.glass} />
      <lineSegments geometry={kit.wires} material={kit.wire} />
    </group>
  );
}
