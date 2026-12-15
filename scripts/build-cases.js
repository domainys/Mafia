import { readFile, writeFile } from "node:fs/promises";
import { buildCases } from "../js/cases.js";

const seeds = JSON.parse(await readFile(new URL("../data/case-seeds.json", import.meta.url), "utf8"));
const cases = buildCases(seeds);
await writeFile(new URL("../data/cases.json", import.meta.url), `${JSON.stringify(cases, null, 2)}\n`);
console.log(`Generated ${cases.length} cases.`);
