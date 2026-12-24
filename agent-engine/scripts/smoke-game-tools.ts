import { callTool } from "../src/tools/handlers.ts";

const a = await callTool("list_landmarks", {});
console.log("landmarks", Array.isArray(a.data) ? a.data.length : a.data);
const b = await callTool("geo_project", { lat: 12.9215, lng: 77.5601 });
console.log("geo", b.data);
const c = await callTool("draft_mission", {
  id: "test_m",
  title: "T",
  objectives: [{ kind: "enter_vehicle", targetLat: 1, targetLng: 2 }],
});
console.log("draft_blocked", c.ok, c.error);
process.exit(c.ok ? 1 : 0);
