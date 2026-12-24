import { callTool } from "../src/tools/handlers.ts";

const list = await callTool("landmark_list", { iconicOnly: true });
console.log("iconic", (list.data as any)?.landmarks?.map((l: any) => l.id));
const vis = await callTool("visual_set_preset", { preset: "cinematic" });
console.log("visual", vis.ok, (vis.data as any)?.preset);
const seed = await callTool("landmark_seed_dressing", { dryRun: true });
console.log("seed", seed.ok, (seed.data as any)?.createdCount);
process.exit(list.ok && vis.ok && seed.ok ? 0 : 1);
