/** Writes the checklist + route as JSON for the phone app to bundle (offline prompts). */
import { writeFileSync } from "node:fs";
import { CHECKLIST, CHECKLIST_STATS, ROUTE } from "../src/lib/checklist";
import { SECTIONS } from "../src/lib/domain";
writeFileSync("mobile/data/checklist.json", JSON.stringify({ version: 1, stats: CHECKLIST_STATS, sections: SECTIONS, items: CHECKLIST, route: ROUTE }, null, 0));
console.log("wrote mobile/data/checklist.json:", CHECKLIST.length, "items,", ROUTE.length, "stops");
