import { callTool } from "../src/tools/handlers.ts";

const props = [
  {
    id: "pnagar_lamp_devegowda_1",
    kind: "prop",
    lat: 12.9176,
    lng: 77.5556,
    modelUrl: "/models/viga/lamp_post.glb",
    modelTargetLength: 1.0,
    label: "Devegowda Street Lamp",
  },
  {
    id: "pnagar_lamp_devegowda_2",
    kind: "prop",
    lat: 12.9178,
    lng: 77.5548,
    modelUrl: "/models/viga/lamp_post.glb",
    modelTargetLength: 1.0,
    label: "Flyover Street Lamp",
  },
  {
    id: "pnagar_billboard_bus_stand",
    kind: "prop",
    lat: 12.9152,
    lng: 77.5562,
    modelUrl: "/models/viga/billboard.glb",
    modelTargetLength: 2.5,
    label: "Padmanabhanagar Hoarding",
  },
  {
    id: "pnagar_crate_cluster_1",
    kind: "prop",
    lat: 12.92148,
    lng: 77.56018,
    modelUrl: "/models/viga/crate.glb",
    modelTargetLength: 0.8,
    label: "Chai Crates",
  },
];

for (const prop of props) {
  const res = await callTool("world_upsert_object", { object: prop });
  console.log("Upserted", prop.id, res.ok, res.error || "ok");
}
