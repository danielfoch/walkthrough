/** Fails the build if the guided route references an item that doesn't exist, or an item is unreachable from the route. */
import { CHECKLIST, CHECKLIST_STATS, ROUTE, validateChecklist } from "../src/lib/checklist";

const { missing, unrouted } = validateChecklist();
const dupes = CHECKLIST.map((i) => i.id).filter((id, i, a) => a.indexOf(id) !== i);
console.log(`checklist: ${CHECKLIST_STATS.items} items, ${CHECKLIST_STATS.sections} sections, ${ROUTE.length} stops, ~${CHECKLIST_STATS.minutes} min route`);
if (missing.length) console.error("route references unknown items:", missing);
if (unrouted.length) console.error("items not on the route:", unrouted);
if (dupes.length) console.error("duplicate ids:", dupes);
const bySection = CHECKLIST.reduce<Record<string, number>>((m, i) => ((m[i.section] = (m[i.section] ?? 0) + 1), m), {});
console.log("per section:", JSON.stringify(bySection));
if (missing.length || unrouted.length || dupes.length) process.exit(1);
console.log("ok");
