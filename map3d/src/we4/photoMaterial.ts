import * as THREE from "three";
import info from "./textures.json";
import surfaces from "./surfaces.json";

/** Which scanned surface lies under each photo piece (-1 = none, relief is taken from the photo itself). */
const surfaceOf = info.layers.map(({ name }) => /^(wall|comp)_/.test(name) ? 0 : name === "slabs" || name === "dirt" ? 1 : name === "bark" ? 4 : name === "road" ? 6 : -1);
const glass = info.layers.map(({ name }) => (/^win_/.test(name) ? 1 : 0));
export type StreetUniforms = { photos: { value: THREE.Texture }; surf: { value: THREE.Texture }; detail: { value: THREE.Texture }; night: { value: number }; wet: { value: number } };

export function plainArray(colors: number[][]) {
  const d = new Uint8Array(colors.length * 4); colors.forEach((c, i) => d.set([...c.map((v) => Math.round(v * 255)), 255], i * 4));
  return array(d, 1, colors.length, false, true);
}
function array(data: Uint8Array, size: number, n: number, mips: boolean, srgb: boolean) {
  const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, size, size, n);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Cuts a sheet of equal squares into a stacked texture. */
export async function loadSheet(url: string, S: number, columns: number, n: number, srgb: boolean) {
  const res = await fetch(url); if (!res.ok || !(res.headers.get("content-type") || "").includes("image")) throw new Error(`${url} unavailable (${res.status})`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none" }), data = new Uint8Array(S * S * 4 * n), canvas = document.createElement("canvas"); canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  for (let i = 0; i < n; i++) { ctx.drawImage(bmp, (i % columns) * S, Math.floor(i / columns) * S, S, S, 0, 0, S, S); data.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4); }
  bmp.close(); return array(data, S, n, true, srgb);
}
export function streetUniforms(): StreetUniforms {
  return {
    photos: { value: plainArray(info.layers.map((l) => [1, 3, 5].map((k) => parseInt(l.color.slice(k, k + 2), 16) / 255))) },
    surf: { value: plainArray(surfaces.layers.map((l) => l.mean)) }, detail: { value: (() => { const t = plainArray(surfaces.layers.map((l) => [0.5, 0.5, l.rough])); t.colorSpace = THREE.NoColorSpace; return t; })() },
    night: { value: 0 }, wet: { value: 0 },
  };
}

/** Photo-textured walls, ground and street things with scanned relief and roughness on top. */
export function streetMaterial(u: StreetUniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.85 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { surfaceOf: { value: surfaceOf }, glass: { value: glass }, metres: { value: surfaces.layers.map((l) => l.metres) } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float layer; attribute vec2 puv; varying vec2 vPuv; varying float vLayer; varying vec3 vAt; varying vec3 vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPuv = puv; vLayer = layer; vAt = position; vFace = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray photos, surf, detail; uniform float surfaceOf[${info.layers.length}], glass[${info.layers.length}], metres[${surfaces.layers.length}], night, wet;
      varying vec2 vPuv; varying float vLayer; varying vec3 vAt; varying vec3 vFace;
      float h31(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
      float soft(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace("#include <map_fragment>", `
      int ly = int(vLayer + .5), sf = int(surfaceOf[ly] + (surfaceOf[ly] < 0. ? -.5 : .5));
      vec3 N0 = normalize(vFace), T0 = abs(N0.y) > .7 ? vec3(1,0,0) : normalize(cross(vec3(0,1,0), N0)), B0 = cross(N0, T0);
      vec3 photo = texture(photos, vec3(vPuv, float(ly))).rgb, d3 = vec3(.5, .5, .85);
      float puddle = 0.;
      if (sf >= 0) {
        vec2 q = vec2(dot(vAt, T0), dot(vAt, B0)); d3 = texture(detail, vec3(q / metres[sf], float(sf))).rgb; vec3 s = texture(surf, vec3(q / metres[sf], float(sf))).rgb;
        if (sf == 1) {
          // Paving that breaks up into bare earth, never in a repeating pattern.
          float bare = smoothstep(.5, .62, soft(vAt * .13) * .7 + soft(vAt * .9) * .3); vec2 e = q / metres[3];
          s = mix(s, texture(surf, vec3(e, 3.)).rgb * vec3(.62, .6, .6), bare); d3 = mix(d3, texture(detail, vec3(e, 3.)).rgb, bare);
          photo = s * 1.15; puddle = wet * smoothstep(.55, .75, soft(vAt * .35));
        } else if (sf == 4) photo = s * 1.5; else if (sf == 0) photo *= mix(vec3(1.), s / vec3(.35, .32, .3) * .9, .45);
      }
      diffuseColor.rgb *= photo;
      // Rain streaks and patchy grime, so no two walls look freshly painted.
      diffuseColor.rgb *= mix(.80, 1.06, soft(vec3(vAt.x*.9, vAt.y*.16, vAt.z*.9)) * .55 + soft(vAt * .33) * .45);
      diffuseColor.rgb *= 1. - wet * .3;`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = sf >= 0 ? d3.b : mix(.72, .3, glass[ly]);
      roughnessFactor = mix(roughnessFactor, roughnessFactor * .55, wet); roughnessFactor = mix(roughnessFactor, .06, puddle);`)
      .replace("#include <normal_fragment_maps>", `if (sf >= 0) {
        vec2 b = (d3.rg * 2. - 1.) * (sf == 0 ? .8 : 1.1) * (1. - puddle);
        normal = normalize(mat3(viewMatrix) * (T0 * b.x + B0 * b.y + N0));
      } else {
        // Relief for gates, windows and balconies, read from light and dark in the photo.
        float hgt = dot(photo, vec3(.33)) * .035; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 g = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal - clamp(g, -abs(det), abs(det)));
      }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      // Some windows are lit after dark.
      totalEmissiveRadiance += vec3(1., .62, .28) * photo * glass[ly] * night * 2.6 * step(.5, h31(floor(vAt * vec3(.31, .32, .31))));`);
  };
  return mat;
}
