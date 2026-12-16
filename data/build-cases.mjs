import { readFile, writeFile } from "node:fs/promises";

const source = new URL("./case-seeds.json", import.meta.url);
const target = new URL("./cases.json", import.meta.url);
const seeds = JSON.parse(await readFile(source, "utf8"));
const activeSeeds = seeds.filter((seed) => seed.enabled !== false);
const adultSeeds = activeSeeds.filter((seed) => seed.category === "adult");
const childSeeds = activeSeeds.filter((seed) => seed.category === "child");
const countNames = ["الأربعة", "الخمسة", "الستة", "السبعة", "الثمانية", "التسعة", "العشرة"];
const countWords = ["أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"];
const maleNames = ["سامر", "مازن", "نادر", "فادي", "عادل", "يوسف", "جلال", "راشد", "باسل", "كريم"];
const femaleNames = ["ليلى", "هالة", "ريم", "منى", "جنى", "دلال", "سلوى", "أمل", "رنا", "نور"];
const feminineRolePattern = /مديرة|مرممة|قيّمة|مراقبة|مفتشة|موظفة|المحاسبة|الكاتبة|المصممة|مصممة|منسقة|المصورة|قائدة|رسامة|أمينة|مسؤولة|صانعة|قارئة|مشرفة|مساعدة|منظمة|مرشدة|مترجمة|مؤرخة|منظفة|طاهية|مدققة|مستشارة|عاملة|رئيسة|المحامية|الشريكة|المهندسة|القريبة|مدربة/;
const innocentSecrets = [
  "اطلعت على نسخة قديمة ولم تخبر الفريق.",
  "احتفظت برسالة جانبية خوفًا من سوء فهمها.",
  "دخلت المكان لسبب شخصي لا صلة له بالحادث.",
  "غيّرت موعدًا في جدولك ولم تسجل التعديل.",
  "رأيت تفصيلًا صغيرًا لكنك لم تدرك أهميته.",
  "ساعدت شخصًا آخر على نقل غرض من دون أن تعرف محتواه.",
  "أخفيت خطأً مهنيًا بسيطًا خشية اللوم.",
  "وصلت إلى المكان قبل الموعد ولم تذكر ذلك.",
  "احتفظت بأداة من المكان بعد استخدامها.",
  "سمعت جزءًا من حديث وفهمته على غير مقصده."
];

function mafiaCountFor(playerCount) {
  if (playerCount <= 5) return 1;
  if (playerCount <= 8) return 2;
  return 3;
}

function characterName(role, index, genderCounts) {
  const feminine = feminineRolePattern.test(role);
  const names = feminine ? femaleNames : maleNames;
  const nameIndex = genderCounts[feminine ? "f" : "m"];
  genderCounts[feminine ? "f" : "m"] += 1;
  return { name: names[nameIndex % names.length], gender: feminine ? "feminine" : "masculine" };
}

function buildCharacter(seed, role, index, mafiaIndexes, genderCounts, helperByIndex) {
  const { name, gender } = characterName(role, index, genderCounts);
  const isMafia = mafiaIndexes.includes(index);
  const hook = seed.hooks[index];
  const personalSecret = seed.secrets[index];
  const helper = helperByIndex.get(index);
  const feminine = gender === "feminine";
  const address = feminine
    ? { pronoun: "أنتِ", suffix: "ِ", lead: "تقودين", conceal: "لا تكشفي", know: "تعرفين", reveal: "يمكنكِ" }
    : { pronoun: "أنت", suffix: "", lead: "تقود", conceal: "لا تكشف", know: "تعرف", reveal: "يمكنك" };
  let secret;
  let motivation;

  if (index === 0) {
    motivation = seed.motive;
    secret = `هويتك${address.suffix} السرية: ${address.pronoun} ضمن المافيا و${address.lead} الخطة. هدفك${address.suffix}: ${seed.motive}. ${address.conceal} ما ${address.know} عن القضية قبل نهاية التحقيق.`;
  } else if (isMafia) {
    motivation = helper.action;
    secret = `هويتك${address.suffix} السرية: ${address.pronoun} ضمن المافيا. دورك${address.suffix} في الخطة: ${helper.action}. ${address.conceal} هويات بقية أفراد المافيا.`;
  } else {
    motivation = personalSecret;
    secret = `هويتك${address.suffix} السرية: ${address.pronoun} خارج المافيا. سرّك${address.suffix} الشخصي: ${personalSecret} ${address.reveal} كشفه أو الاحتفاظ به أثناء النقاش.`;
  }

  return {
    name,
    gender,
    profession: role,
    publicBackstory: `أنا ${name}. أعمل ضمن فريق ${seed.setting}، ومهمتي: ${role}. ${hook}`,
    relationship: `علاقتي مع ${seed.victim}: ${index === 0 ? seed.motive : hook}`,
    motivation,
    isMafia,
    secret
  };
}

function buildCase(seed, playerCount) {
  const mafiaCount = mafiaCountFor(playerCount);
  const genderCounts = { f: 0, m: 0 };
  const roles = seed.roles.slice(0, playerCount);
  const helperByIndex = new Map(seed.helpers.map((helper) => [roles.indexOf(helper.role), helper]));
  const mafiaIndexes = [0, ...seed.helpers.slice(0, mafiaCount - 1).map((helper) => roles.indexOf(helper.role))];
  if (mafiaIndexes.some((index) => index < 0)) throw new Error(`Missing a Mafia helper role in ${seed.id} for ${playerCount} players.`);
  const characters = roles.map((role, index) =>
    buildCharacter(seed, role, index, mafiaIndexes, genderCounts, helperByIndex));
  const collaborators = mafiaIndexes.slice(1).map((index) => ({
    ...characters[index],
    action: helperByIndex.get(index).action
  }));
  const collaboration = mafiaCount === 1
    ? `قاد${characters[0].gender === "feminine" ? "ت" : ""} ${characters[0].profession} الخطة بمفرد${characters[0].gender === "feminine" ? "ها" : "ه"}، وكانت بقية التصرفات في القضية مستقلة عنها.`
    : `إلى جانب ${characters[0].profession}، شملت الخطة أدوارًا أخرى: ${collaborators.map((character) => `${character.profession} (${character.action})`).join("؛ ")}. بطاقات اللعب لا تكشف هويات أفراد المافيا بعضهم لبعض.`;
  const addedCharacter = characters[playerCount - 1];
  const variantTwist = addedCharacter.isMafia
    ? `والكشف الإضافي في هذه المجموعة: شخصية ${addedCharacter.name} (${addedCharacter.profession}) كانت عضوًا آخر في المافيا؛ ودورها السري: ${addedCharacter.motivation}.`
    : `أما المفاجأة الجانبية في هذه المجموعة فهي السر الشخصي لشخصية ${addedCharacter.name} (${addedCharacter.profession}): «${seed.secrets[playerCount - 1]}». وقد جعل ذلك التصرف الآتي يبدو دليلًا على الخطة: «${seed.hooks[playerCount - 1]}»، مع أنه لا صلة له بها.`;
  const truth = `${seed.truth} ${collaboration} ${variantTwist}`;
  const clues = seed.clues.slice(0, playerCount - 1).map((clue) => ({
    text: clue.text,
    explanation: clue.why
  }));
  const timeline = [
    `قبل الحادث: ${seed.timeline[0]}`,
    `بداية القضية: ${seed.timeline[1]}`,
    `أثناء التحقيق: ${seed.timeline[2]}`,
    `انكشاف الحل: ${seed.timeline[3]}`
  ];
  const characterNotes = characters.map((character, index) =>
    `${character.name} — ${character.profession}: ${character.isMafia
      ? index === 0
        ? `قيادة الخطة؛ الدافع: ${seed.motive}.`
        : `المشاركة في التمويه؛ الدور: ${helperByIndex.get(index).action}.`
      : `خارج المافيا. سبب الاشتباه الظاهري: ${seed.hooks[index]}`}`
  );
  const clueExplanations = clues.map((clue, index) =>
    `القرينة ${index + 1}: ${clue.text} — ${clue.explanation}`
  );
  return {
    id: `${seed.id}-${playerCount}`,
    title: `${seed.title} — ${countNames[playerCount - 4]}`,
    playerCount,
    category: seed.category,
    theme: seed.theme,
    setting: seed.setting,
    crime: seed.crime,
    victim: seed.victim,
    mafiaCount,
    truth,
    twist: seed.twist,
    timeline,
    characters,
    clues,
    finale: {
      summary: `${seed.truth} ${seed.twist} ${variantTwist}`,
      culprit: characters[0].name,
      collaboration,
      variantTwist,
      clueExplanations,
      characterNotes
    }
  };
}

if (adultSeeds.length !== 10 || childSeeds.length !== 5) {
  throw new Error(`Expected 10 active adult and 5 active child seeds; found ${adultSeeds.length} and ${childSeeds.length}.`);
}

const cases = activeSeeds.flatMap((seed) =>
  Array.from({ length: 7 }, (_, index) => buildCase(seed, index + 4))
);
const ids = new Set(cases.map((item) => item.id));
if (cases.length !== 105 || ids.size !== 105) {
  throw new Error(`Expected 105 unique cases; generated ${cases.length}.`);
}
for (const item of cases) {
  if (item.characters.length !== item.playerCount || item.clues.length !== item.playerCount - 1) {
    throw new Error(`Invalid character or clue count for ${item.id}.`);
  }
  if (item.characters.filter((character) => character.isMafia).length !== item.mafiaCount || item.mafiaCount > 3) {
    throw new Error(`Invalid mafia assignment for ${item.id}.`);
  }
}

await writeFile(target, `${JSON.stringify(cases, null, 2)}\n`);
console.log(`Built ${cases.length} cases: ${adultSeeds.length * 7} adult and ${childSeeds.length * 7} child-safe.`);
