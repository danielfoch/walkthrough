import { COURSE, COURSE_STATS, buildPaper, isValidPaper, grade } from "../src/lib/course";
const seen = new Set<string>(); const problems: string[] = [];
for (const m of COURSE) for (const q of m.questions) {
  if (seen.has(q.id)) problems.push(`duplicate ${q.id}`); seen.add(q.id);
  if (q.answer < 0 || q.answer >= q.options.length) problems.push(`bad answer index ${q.id}`);
  if (q.options.length < 3) problems.push(`too few options ${q.id}`);
}
const paper = buildPaper(7);
const all = COURSE.flatMap((m) => m.questions);
const perfect = Object.fromEntries(paper.map((id) => [id, all.find((q) => q.id === id)!.answer]));
console.log("course:", JSON.stringify(COURSE_STATS));
console.log("paper:", paper.length, "questions, valid:", isValidPaper(paper), "modules covered:", new Set(paper.map((id) => id.split("-")[0])).size);
console.log("perfect paper grades:", JSON.stringify(grade(paper, perfect)).slice(0, 70));
if (problems.length) { console.error(problems); process.exit(1); }
console.log("ok");
