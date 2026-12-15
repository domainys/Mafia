import { mafiaCountFor } from "./game.js";

const names = ["سامر", "ليلى", "مازن", "هالة", "نادر", "ريم", "فادي", "منى", "عادل", "جنى"];
const countNames = ["الأربعة", "الخمسة", "الستة", "السبعة", "الثمانية", "التسعة", "العشرة"];
const roleMotives = [
  "عرف تفاصيل المكان بحكم عمله، فكان قادراً على تنفيذ الخطة.",
  "كان لديه خلاف قديم مع الضحية حول قرار مهني.",
  "امتلك صلاحية دخول لم تكن متاحة لبقية الحاضرين.",
  "أراد حماية سمعته بعد خطأ سابق في العمل.",
  "كان موعده ومكانه موضع شك لدى الآخرين.",
  "وصلته معلومة ناقصة فتصرف بدافع القلق.",
  "أخفى تفصيلاً محرجاً لا علاقة له بالجريمة.",
  "كان آخر من راجع السجل قبل اكتشاف الحادث.",
  "حاول مساعدة زميله فبدا تصرفه مريباً.",
  "تعارضت شهادته مع توقيت شاهده شخص آخر."
];

function clueRationale(text) {
  if (/(مفتاح|قفل|باب|رمز|دخول|صلاحية|حساب)/.test(text)) return "طريقة الوصول أو تنفيذ الفعل من دون اقتحام";
  if (/(سجل|توقيت|ساعة|موعد|رسالة|إشعار|إعلان)/.test(text)) return "تسلسل الأحداث، وتكشف موضع الخلل في الرواية";
  if (/(صندوق|حقيبة|سلة|كتاب|رف|طاولة|بطاقة|غلاف|حامل|إطار|علبة|أصيص|قماش)/.test(text)) return "مكان نقل الغرض أو إخفائه";
  if (/(فاتورة|حساب|مبلغ|عمولة|عقد|توقيع|صفحة|ملف|ورقة|دفتر|قلم|حبر)/.test(text)) return "أثر التلاعب بالمستند أو الدافع المرتبط به";
  if (/(صورة|كاميرا|انعكاس|ظل)/.test(text)) return "وجود حركة قرب موقع الحادث وتوقيتها";
  if (/(سمع|صوت|رأى|لاحظ|قال|شهادة)/.test(text)) return "إفادة شاهد واختلافها عن الرواية المعلنة";
  return "تفصيلاً صغيراً لا يكتمل معناه إلا بجمعه مع بقية الأدلة";
}

function makeCharacter(seed, role, index, mafiaCount, nameOffset) {
  const name = names[(index + nameOffset) % names.length];
  const isMafia = index < mafiaCount;
  const relation = index === 0
    ? `لدى ${role} صلة مهنية مباشرة بـ${seed.victim} في ${seed.setting}.`
    : index < mafiaCount
      ? `تتيح مهنة ${role} الوصول إلى ${seed.setting}، ولديه صلة عمل بـ${seed.victim}.`
      : `لدى ${role} صلة عمل بـ${seed.setting}، وتعامل مع ${seed.victim} في الفترة الأخيرة.`;
  const backstory = index === 0
    ? `أنا ${name}، ${role} في ${seed.setting}. اختلفت مع ${seed.victim} بشأن ${seed.motive}، وأعرف تفاصيل المكان بحكم عملي.`
    : `أنا ${name}، ${role} في ${seed.setting}. ${roleMotives[(index + nameOffset) % roleMotives.length]} وكانت لي علاقة عمل مع ${seed.victim}.`;
  const secret = isMafia
    ? index === 0
      ? `أنت من المافيا وقائد المجموعة. ${seed.motive}. نسّقت مع شركائك لإخفاء آثار الخطة.`
      : `أنت من المافيا. ساعدت المجموعة في التمويه، وتعرف أنكم عملتم معاً؛ لا تعرف هوية بقية المافيا.`
    : `أنت بريء. سرّك الشخصي: ${roleMotives[(index + nameOffset + 3) % roleMotives.length]} لا تكشف هذا السر إلا إذا اخترت ذلك أثناء النقاش.`;
  return {
    name,
    profession: role,
    publicBackstory: backstory,
    relationship: relation,
    motivation: isMafia ? (index === 0 ? seed.motive : `مساندة المجموعة وحماية ${seed.motive}.`) : roleMotives[(index + nameOffset + 3) % roleMotives.length],
    isMafia,
    secret
  };
}

function createCase(seed, playerCount, seedIndex) {
  const mafiaCount = mafiaCountFor(playerCount);
  const nameOffset = (playerCount + seedIndex * 3) % names.length;
  const title = `${seed.title} — ${countNames[playerCount - 4]}`;
  const characters = seed.roles.slice(0, playerCount).map((role, index) =>
    makeCharacter(seed, role, index, mafiaCount, nameOffset));
  const caseTruth = seed.truth
    .split("،")
    .filter((clause) => !/(ساعد|اتفق|نسّ?ق|شارك)/.test(clause))
    .join("،")
    .replace(/[.،\s]+$/, "");
  const accomplices = characters.slice(1, mafiaCount);
  const accompliceRoles = accomplices.map((character) => character.profession);
  const collaborationDetail = mafiaCount === 1
    ? " ولم يشاركه أحد في تدبير الخطة."
    : ` تعاون في التمويه كلٌّ من ${accompliceRoles.join(" و")}.`;
  const truth = `${caseTruth}.${collaborationDetail}`;
  const timelineAction = mafiaCount === 1
    ? "استُخدمت صلاحيات العمل لتنفيذ الخطة دون مساعدة."
    : `استُخدمت صلاحيات العمل لتنفيذ الخطة، وأسهم في التمويه كلٌّ من ${accompliceRoles.join(" و")}.`;
  const clues = seed.clues.slice(0, playerCount - 1).map((text) => ({
    text,
    explanation: `توضح هذه القرينة ${clueRationale(text)}؛ وهذا ينسجم مع حقيقة القضية: ${truth}`
  }));
  const timeline = [
    `قبل الحادث بيوم، أصبحت الدوافع المرتبطة بـ${seed.motive} مصدر توتر بين ${seed.victim} وبعض الموجودين.`,
    `في يوم الحادث، اجتمع اللاعبون في ${seed.setting}، وكان لكل منهم سبب للوجود هناك.`,
    `خلال الفترة الفاصلة، ${timelineAction}`,
    `بعد اكتشاف الأمر، جُمعت القرائن وأقوال الحاضرين، فتضحت الصورة.`
  ];
  return {
    id: `${seed.id}-${playerCount}`,
    title,
    playerCount,
    category: seed.category,
    theme: seed.theme,
    setting: seed.setting,
    crime: seed.crime,
    victim: seed.victim,
    mafiaCount,
    truth,
    timeline,
    characters,
    clues,
    finale: {
      summary: `${truth} هذه القضية ملائمة تماماً لمجموعة من ${countNames[playerCount - 4]}، ولكل شخصية فيها دور وسبب مقنع للوجود في المكان.`,
      culprit: characters[0].name,
      collaboration: mafiaCount === 1
        ? `كان ${characters[0].name} فرد المافيا الوحيد، ولم يشاركه أحد في تدبير الخطة.`
        : `تعاون ${mafiaCount} من أفراد المافيا في هذه القضية. تولى ${characters[0].name} قيادة الخطة، وأسهم ${accomplices.map((character) => `${character.name} (${character.profession})`).join(" و")} في التمويه. لم يكن أحد منهم يعرف هوية الآخرين أثناء توزيع الأدوار.`,
      clueExplanations: clues.map((clue, index) => `القرينة ${index + 1}: ${clue.text} — ${clue.explanation}`),
      characterNotes: characters.map((character, index) => `${character.name}، ${character.profession} (${character.relationship}): ${character.isMafia ? index === 0 ? `كان وراء الخطة بدافع ${seed.motive}.` : "أسهم في التمويه بدافع التعاون مع المجموعة." : `لم يتورط. سبب الاشتباه به أن ${character.motivation}`}`)
    }
  };
}

export function buildCases(seeds) {
  return seeds.flatMap((seed, index) =>
    Array.from({ length: 7 }, (_, offset) => createCase(seed, offset + 4, index)));
}

export async function loadCases() {
  const response = await fetch(new URL("../data/cases.json", import.meta.url));
  if (!response.ok) throw new Error("تعذّر تحميل قاعدة القضايا.");
  return response.json();
}
