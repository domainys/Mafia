import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildCases } from "../js/cases.js";
import { mafiaCountFor, resolveWinner, validateCases, validateSelection } from "../js/game.js";

const seeds = JSON.parse(await readFile(new URL("../data/case-seeds.json", import.meta.url), "utf8"));
const generatedCases = buildCases(seeds);
const cases = JSON.parse(await readFile(new URL("../data/cases.json", import.meta.url), "utf8"));

test("the complete case database has the required count and distribution", () => {
  assert.deepEqual(cases, generatedCases);
  assert.deepEqual(validateCases(cases), []);
  for (let players = 4; players <= 10; players += 1) {
    const matching = cases.filter((item) => item.playerCount === players);
    assert.equal(matching.length, 15);
    assert.equal(matching.filter((item) => item.category === "adult").length, 10);
    assert.equal(matching.filter((item) => item.category === "child").length, 5);
  }
});

test("case player counts, roles, clues and identifiers are valid", () => {
  assert.equal(new Set(cases.map((item) => item.id)).size, 105);
  for (const item of cases) {
    assert.equal(item.characters.length, item.playerCount);
    assert.equal(item.clues.length, item.playerCount - 1);
    assert.equal(item.mafiaCount, mafiaCountFor(item.playerCount));
    assert.ok(item.mafiaCount <= 3);
    if (item.mafiaCount === 1) assert.match(item.truth, /لم يشاركه أحد في تدبير الخطة/);
    else for (const accomplice of item.characters.slice(1, item.mafiaCount)) assert.ok(item.truth.includes(accomplice.profession));
  }
});

test("Mafia counts stay bounded and reject unsupported group sizes", () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10].map(mafiaCountFor), [1, 1, 2, 2, 2, 3, 3]);
  assert.throws(() => mafiaCountFor(3), RangeError);
  assert.throws(() => mafiaCountFor(11), RangeError);
});

test("selection requires exactly one suspect", () => {
  assert.deepEqual(validateSelection(0), { valid: false, reason: "empty" });
  assert.deepEqual(validateSelection(2), { valid: false, reason: "multiple" });
  assert.deepEqual(validateSelection(1), { valid: true, reason: null });
});

test("both victory conditions are evaluated immediately", () => {
  assert.equal(resolveWinner([{ isMafia: false }, { isMafia: false }]), "town");
  assert.equal(resolveWinner([{ isMafia: true }, { isMafia: false }]), "mafia");
  assert.equal(resolveWinner([{ isMafia: true }, { isMafia: false }, { isMafia: false }]), null);
});
