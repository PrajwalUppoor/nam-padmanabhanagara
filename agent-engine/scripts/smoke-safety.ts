import { callWorldTool } from "../src/tools/worldTools.ts";
import { findRepoRoot } from "../src/lib/repo.ts";

const root = findRepoRoot();
const tests: [string, Awaited<ReturnType<typeof callWorldTool>>][] = [
  ["bad env", await callWorldTool("world_set_env", { fogNear: 500, fogFar: 100 }, { repoRoot: root })],
  ["locked", await callWorldTool("world_remove_object", { id: "demo_tree_1" }, { repoRoot: root })],
  ["bad geo", await callWorldTool("world_add_prop", { lat: 1, lng: 1, label: "Far" }, { repoRoot: root })],
  [
    "dry run",
    await callWorldTool(
      "world_add_prop",
      { lat: 12.9215, lng: 77.5601, label: "Safe", dryRun: true },
      { repoRoot: root }
    ),
  ],
];

let failed = 0;
for (const [name, r] of tests) {
  const expectBlock = name !== "dry run";
  const ok = expectBlock ? !r.ok : r.ok;
  if (!ok) failed++;
  console.log(
    `${ok ? "PASS" : "FAIL"} ${name}:`,
    r.ok ? "allowed" : "blocked",
    (r.error || "").slice(0, 90)
  );
}
process.exit(failed ? 1 : 0);
