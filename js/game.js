export function mafiaCountFor(players) {
  if (!Number.isInteger(players) || players < 4 || players > 10) {
    throw new RangeError("يجب أن يكون عدد اللاعبين بين ٤ و١٠.");
  }
  if (players <= 5) return 1;
  if (players <= 8) return 2;
  return 3;
}

export function validateSelection(selectedCount) {
  if (selectedCount === 0) return { valid: false, reason: "empty" };
  if (selectedCount > 1) return { valid: false, reason: "multiple" };
  return { valid: true, reason: null };
}

export function resolveWinner(alive) {
  const mafia = alive.filter((player) => player.isMafia).length;
  const innocents = alive.length - mafia;
  if (mafia === 0) return "town";
  if (mafia >= innocents) return "mafia";
  return null;
}

export function validateCases(cases) {
  const errors = [];
  const ids = new Set();
  for (const item of cases) {
    if (ids.has(item.id)) errors.push(`معرّف مكرر: ${item.id}`);
    ids.add(item.id);
    if (item.characters.length !== item.playerCount) errors.push(`عدد الشخصيات غير صحيح: ${item.id}`);
    if (item.clues.length !== item.playerCount - 1) errors.push(`عدد القرائن غير صحيح: ${item.id}`);
    if (item.mafiaCount > 3 || item.mafiaCount < 1) errors.push(`عدد المافيا غير صالح: ${item.id}`);
    if (item.characters.filter((character) => character.isMafia).length !== item.mafiaCount) errors.push(`توزيع الأدوار غير صحيح: ${item.id}`);
  }
  if (cases.length !== 105) errors.push(`المتوقع ١٠٥ قضية، الموجود ${cases.length}.`);
  for (let count = 4; count <= 10; count += 1) {
    const group = cases.filter((item) => item.playerCount === count);
    if (group.filter((item) => item.category === "adult").length !== 10) errors.push(`توزيع قضايا الكبار غير صحيح: ${count}`);
    if (group.filter((item) => item.category === "child").length !== 5) errors.push(`توزيع قضايا الأطفال غير صحيح: ${count}`);
  }
  return errors;
}
