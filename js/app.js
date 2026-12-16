import { loadCases } from "./cases.js";
import { resolveWinner, validateCases, validateSelection } from "./game.js";

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
const STORAGE_KEY = "mafia-game-v1";
const state = {
  cases: [],
  screen: "home",
  players: [],
  children: false,
  selectedCase: null,
  assigned: [],
  passIndex: 0,
  passPhase: "handoff",
  clueIndex: 0,
  selectedSuspects: new Set(),
  eliminated: [],
  alive: [],
  revealPlayer: null,
  winner: null,
  modal: null
};

function readStorage() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      names: Array.isArray(stored.names) ? stored.names.filter((name) => typeof name === "string").slice(0, 10) : [],
      played: Array.isArray(stored.played) ? stored.played.filter((id) => typeof id === "string") : [],
      children: stored.children === true
    };
  } catch (error) {
    console.error("تعذرت قراءة الحفظ المحلي:", error);
    return { names: [], played: [], children: false };
  }
}

const saved = readStorage();
state.players = saved.names;
state.children = saved.children;
state.playedCases = new Set(saved.played);

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      names: state.players,
      played: [...state.playedCases],
      children: state.children
    }));
  } catch (error) {
    console.error("تعذر حفظ تقدم اللعبة محلياً:", error);
    showToast("تعذّر الحفظ على هذا الجهاز.");
  }
}

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const arabicNumber = (value) => new Intl.NumberFormat("ar").format(value);
const phraseCount = (value) => ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"][value] || arabicNumber(value);

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function homeView() {
  return `
    <section class="hero">
      <span class="eyebrow">لعبة تحقيق جماعية</span>
      <h1>مافيا</h1>
      <p class="hero-subtitle">الحقيقة بين أيديكم. هل ستكتشفونها؟</p>
      <p class="hero-description">مرّروا الهاتف، اكشفوا القرائن، واتفقوا على المشتبه به. لكل شخص سرّ، ولكل قضية حكاية.</p>
      <div class="hero-actions">
        <button class="button" type="button" data-action="start-setup">ابدأ اللعب <span aria-hidden="true">←</span></button>
        <button class="button secondary how-button" type="button" data-action="guide"><span class="icon" aria-hidden="true">؟</span> كيف تلعب؟</button>
        <a class="button secondary" href="https://domainysdev.vercel.app" target="_blank" rel="noopener noreferrer" aria-label="زيارة موقع Domainys Dev">تواصل معي ↗</a>
      </div>
    </section>
    <section class="panel" aria-labelledby="welcome-title">
      <div class="section-heading">
        <div><h2 id="welcome-title">قضية جديدة، حكاية مختلفة</h2><p>من ٤ إلى ١٠ لاعبين على جهاز واحد.</p></div>
        <span class="tag">${state.cases.length ? `${arabicNumber(state.cases.length)} قضية` : "جارٍ التحميل"}</span>
      </div>
      <p class="home-footnote">لا تحتاجون إلى حساب أو اتصال دائم. احفظوا أسماء اللاعبين، واجتمعوا حول الهاتف.</p>
    </section>
    <p class="home-footnote"><button class="text-button" type="button" data-action="reset">مسح الأسماء والقضايا المحفوظة</button></p>
    ${state.modal === "guide" ? guideModal() : ""}
  `;
}

function guideModal() {
  return `
    <div class="modal-backdrop" data-action="close-guide">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="guide-title" data-modal-content>
        <button class="icon-button modal-close" type="button" data-action="close-guide" aria-label="إغلاق">✕</button>
        <span class="eyebrow">ثلاث خطوات فقط</span>
        <h2 class="page-title" id="guide-title">كيف تلعب؟</h2>
        <ol class="guide-list">
          <li><span class="guide-number">١</span><span><strong>مرّروا الهاتف</strong><span>كل لاعب يقرأ بطاقته الخاصة دون أن يراها الآخرون.</span></span></li>
          <li><span class="guide-number">٢</span><span><strong>اقرؤوا القرينة وتناقشوا</strong><span>اكتشفوا ما حدث، ثم اختاروا مشتبهًا واحدًا معًا.</span></span></li>
          <li><span class="guide-number">٣</span><span><strong>اكشفوا الحقيقة</strong><span>استبعدوا المافيا قبل أن تسيطر على المجموعة.</span></span></li>
        </ol>
        <button class="button" type="button" data-action="close-guide">فهمت، لنبدأ</button>
      </section>
    </div>`;
}

function setupView() {
  const rows = state.players.map((name, index) => `
    <li class="player-row">
      <span class="player-index">${arabicNumber(index + 1)}</span>
      <span class="player-name">${escapeHTML(name)}</span>
      <button class="icon-button" type="button" data-action="remove-player" data-index="${index}" aria-label="حذف ${escapeHTML(name)}">×</button>
    </li>`).join("");
  return `
    <header class="page-header">
      <span class="eyebrow">قبل أن تبدأ القضية</span>
      <h1 class="page-title">جهّزوا فريق التحقيق</h1>
      <p>أضيفوا أسماء اللاعبين واختاروا نوع القضية المناسبة لمجموعتكم.</p>
    </header>
    <div class="setup-layout">
      <section class="panel">
        <div class="section-heading"><h2>اللاعبون</h2><span class="counter">${arabicNumber(state.players.length)} / ١٠</span></div>
        <label class="field-label" for="player-name">أضيفوا اسمًا</label>
        <form class="input-row" data-form="add-player">
          <input class="input" id="player-name" name="name" maxlength="24" autocomplete="off" placeholder="مثال: أحمد" aria-label="اسم اللاعب">
          <button class="button small" type="submit" ${state.players.length >= 10 ? "disabled" : ""}>إضافة</button>
        </form>
        <p class="error-text" id="setup-error" role="status"></p>
        ${rows ? `<ul class="player-list">${rows}</ul>` : `<p class="empty-state">أضيفوا ٤ لاعبين على الأقل للبدء.</p>`}
      </section>
      <section class="panel">
        <div class="section-heading"><h2>نوع القضية</h2></div>
        <p class="muted" style="margin-top:0;line-height:1.8;font-size:14px">إذا كان أطفال يشاركون، ستظهر قضايا آمنة ومناسبة لهم فقط.</p>
        <div class="choice-grid">
          <label class="choice-card"><input type="radio" name="children" value="no" ${state.children ? "" : "checked"}><span><strong>لا يوجد أطفال</strong><small>قضايا للكبار، بلا وصف دموي أو صريح.</small></span></label>
          <label class="choice-card"><input type="radio" name="children" value="yes" ${state.children ? "checked" : ""}><span><strong>أطفال يشاركون</strong><small>ألغاز آمنة: أشياء مفقودة، حيل ومفاجآت.</small></span></label>
        </div>
      </section>
    </div>
    <div class="setup-actions">
      <button class="button ghost" type="button" data-action="home">رجوع</button>
      <button class="button" type="button" data-action="show-cases" ${state.players.length < 4 ? "disabled" : ""}>اختروا قضية <span aria-hidden="true">←</span></button>
    </div>`;
}

function casesView() {
  const category = state.children ? "child" : "adult";
  const available = state.cases
    .filter((item) => item.playerCount === state.players.length && item.category === category)
    .sort((left, right) => Number(state.playedCases.has(left.id)) - Number(state.playedCases.has(right.id)));
  const cards = available.map((item) => {
    const played = state.playedCases.has(item.id);
    return `
      <article class="case-card">
        <div class="case-topline"><span class="tag ${item.category === "child" ? "safe" : ""}">${item.category === "child" ? "مناسبة للأطفال" : "للكبار"}</span>${played ? '<span class="tag played">لُعبت سابقًا</span>' : ""}</div>
        <h3>${escapeHTML(item.title)}</h3>
        <p class="case-theme">${escapeHTML(item.theme)}</p>
        <p class="case-description">${escapeHTML(item.crime)}</p>
        <div class="case-card-footer"><span>المافيا: <b>${arabicNumber(item.mafiaCount)}</b></span><button class="button small" type="button" data-action="select-case" data-id="${escapeHTML(item.id)}">اختيار</button></div>
      </article>`;
  }).join("");
  return `
    <header class="page-header">
      <span class="eyebrow">الخطوة الثانية</span>
      <h1 class="page-title">اختاروا قضيتكم</h1>
      <p>قضايا لمجموعة من ${phraseCount(state.players.length)} لاعبين${state.children ? " — آمنة للأطفال" : ""}.</p>
    </header>
    ${available.length ? `<div class="case-grid">${cards}</div>` : `<section class="panel"><p class="empty-state">لا توجد قضايا مطابقة الآن. عودوا لتعديل عدد اللاعبين أو نوع القضية.</p></section>`}
    <div class="setup-actions"><button class="button ghost" type="button" data-action="setup">رجوع إلى اللاعبين</button><span class="count-note">${arabicNumber(available.length)} قضايا متاحة</span></div>`;
}

function getCurrentPlayer() {
  return state.assigned[state.passIndex];
}

function passView() {
  const character = getCurrentPlayer();
  if (!character) return "";
  const playerName = state.players[state.passIndex];
  if (state.passPhase === "handoff") {
    return `
      <div class="panel public-card">
        <div class="section-label">اقرأ بصوت عالٍ · هويتك العامة</div>
        <h1 class="page-title" style="margin-top:16px">${escapeHTML(character.name)} · ${escapeHTML(character.profession)}</h1>
        <p class="public-quote">${escapeHTML(character.publicBackstory)}</p>
        <p class="muted" style="line-height:1.8">${escapeHTML(character.relationship)}</p>
      </div>
      <section class="panel pass-card">
        <span class="eyebrow">ممنوع النظر إلى شاشة لاعب آخر</span>
        <p class="muted">سلّم الهاتف إلى</p>
        <h2 class="player-name-large">${escapeHTML(playerName)}</h2>
        <button class="button" type="button" data-action="pass-confirm">أنا ${escapeHTML(playerName)}</button>
      </section>`;
  }
  if (state.passPhase === "warning") {
    return `<section class="panel pass-card">
      <span class="eyebrow">لحظة خاصة</span><h2 class="player-name-large">هل أنت ${escapeHTML(playerName)}؟</h2>
      <p class="privacy-note">تأكد أن لا أحد غيرك يشاهد الشاشة.</p>
      <button class="button" type="button" data-action="reveal-secret">اكشف هويتي</button>
    </section>`;
  }
  return `<section class="panel pass-card">
      <span class="eyebrow">معلومة سرية — لا تعرضها لأحد</span>
      <div class="identity-badge ${character.isMafia ? "" : "innocent"}">${character.isMafia ? "أنت من المافيا" : "أنت بريء"}</div>
      <p class="public-quote">${escapeHTML(character.secret)}</p>
      <p class="muted">شاهدت هويتك وحدك. لا يمكن للاعب آخر كشفها من هذه الشاشة.</p>
      <button class="button secondary" type="button" data-action="hide-secret">أخفِ السر ومرّر الهاتف</button>
    </section>`;
}

function clueView() {
  const clue = state.selectedCase.clues[state.clueIndex];
  return `
    <header class="page-header">
      <span class="eyebrow">التحقيق · ${escapeHTML(state.selectedCase.title)}</span>
      <h1 class="page-title">قرينة ${arabicNumber(state.clueIndex + 1)}</h1>
      <p>اقرأوها جميعًا بصوت عالٍ، ثم ناقشوا ما تعنيه.</p>
    </header>
    <div class="round-indicator">الجولة ${arabicNumber(state.clueIndex + 1)} من ${arabicNumber(state.selectedCase.clues.length)}</div>
    <section class="panel clue-card">
      <div class="section-label">اقرأ بصوت عالٍ</div>
      <p class="clue-text">${escapeHTML(clue.text)}</p>
      <div class="clue-actions">
        <span class="muted">لا توجد قرائن خاصة — الجميع يعرف المعلومة نفسها.</span>
        <button class="button" type="button" data-action="discuss">ناقشوا واختاروا مشتبهًا <span aria-hidden="true">←</span></button>
      </div>
    </section>`;
}

function suspectView() {
  const active = state.alive;
  const cards = active.map((player, index) => `
    <button class="suspect-card ${state.selectedSuspects.has(index) ? "selected" : ""}" type="button" data-action="toggle-suspect" data-index="${index}" aria-pressed="${state.selectedSuspects.has(index)}">
      <span class="suspect-avatar" aria-hidden="true">${escapeHTML(player.playerName.trim().charAt(0) || "؟")}</span>
      <span class="suspect-info"><strong>${escapeHTML(player.playerName)}</strong><small>${escapeHTML(player.profession)}</small></span>
      <span class="suspect-check" aria-hidden="true">✓</span>
    </button>`).join("");
  return `
    <header class="page-header">
      <span class="eyebrow">النقاش الجماعي</span>
      <h1 class="page-title">من المشتبه به؟</h1>
      <p>اتفقوا على شخص واحد فقط. الاختيار جماعي وليس تصويتًا سريًا.</p>
    </header>
    <div id="suspect-area">
      <p class="error-banner" id="selection-error" role="alert"></p>
      <div class="discussion-header"><strong>اللاعبون المتبقون</strong><span class="counter">${arabicNumber(active.length)} لاعبين</span></div>
      <div class="suspect-grid">${cards}</div>
      <div class="discussion-footer"><span class="muted">يمكنكم تغيير الاختيار قبل التأكيد.</span><button class="button danger" type="button" data-action="check-suspect">تحقق</button></div>
    </div>`;
}

function revealView() {
  const player = state.revealPlayer;
  const remainMafia = state.alive.filter((person) => person.isMafia).length;
  return `
    <section class="reveal">
      <div class="reveal-mark" aria-hidden="true">!</div>
      <span class="eyebrow">اقرأ بصوت عالٍ</span>
      <h2>تم استبعاد ${escapeHTML(player.playerName)}!</h2>
      <p class="reveal-profession">${escapeHTML(player.profession)}</p>
      <div class="reveal-lines">
        <div class="reveal-line">كان ${player.isMafia ? "من المافيا" : "بريئًا"}.</div>
        <div class="reveal-line">المتبقي من المافيا: ${arabicNumber(remainMafia)}</div>
      </div>
      <button class="button" type="button" data-action="continue-after-reveal">${state.winner ? "اعرفوا الحقيقة" : "تابعوا التحقيق"}</button>
    </section>`;
}

function endingView() {
  const item = state.selectedCase;
  const wonByTown = state.winner === "town";
  return `
    <section class="story">
      <div class="reveal">
        <div class="reveal-mark" aria-hidden="true">${wonByTown ? "✓" : "!"}</div>
        <span class="eyebrow">نهاية القضية</span>
        <h2>${wonByTown ? "فاز فريق التحقيق" : "فازت المافيا"}</h2>
        <p class="reveal-profession">${wonByTown ? "كُشفت المجموعة كاملة." : "نجت المافيا حتى أصبحت مساوية للأبرياء أو أكثر."}</p>
      </div>
      <header class="page-header"><h1 class="page-title">${escapeHTML(item.title)}</h1><p>${escapeHTML(item.crime)}</p></header>
      <div class="story-intro">${escapeHTML(item.finale.summary)}</div>
      <section class="story-section"><h3>الحقيقة كاملة</h3><p>${escapeHTML(item.truth)}</p></section>
      <section class="story-section"><h3>كيف جرت الأحداث؟</h3><ul>${item.timeline.map((line) => `<li>${escapeHTML(line)}</li>`).join("")}</ul></section>
      <section class="story-section"><h3>من فعل ماذا؟</h3><ul>${item.finale.characterNotes.map((line) => `<li>${escapeHTML(line)}</li>`).join("")}</ul></section>
      <section class="story-section"><h3>هل تعاونوا؟</h3><p>${escapeHTML(item.finale.collaboration)}</p></section>
      <section class="story-section"><h3>لماذا بدت القرائن مريبة؟</h3><ul>${item.finale.clueExplanations.map((line) => `<li>${escapeHTML(line)}</li>`).join("")}</ul></section>
      <div class="game-actions">
        <button class="button" type="button" data-action="new-case">قضية جديدة</button>
        <button class="button secondary" type="button" data-action="home">القائمة الرئيسية</button>
      </div>
    </section>`;
}

function render() {
  const views = {
    home: homeView,
    setup: setupView,
    cases: casesView,
    pass: passView,
    clue: clueView,
    suspects: suspectView,
    reveal: revealView,
    ending: endingView
  };
  app.innerHTML = views[state.screen]();
}

function setScreen(screen) {
  state.screen = screen;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function startCase(caseId) {
  const selectedCase = state.cases.find((item) => item.id === caseId);
  if (!selectedCase || selectedCase.playerCount !== state.players.length || selectedCase.category !== (state.children ? "child" : "adult")) {
    showToast("هذه القضية لا تناسب إعدادات المجموعة.");
    return;
  }
  state.selectedCase = selectedCase;
  const shuffledCharacters = [...selectedCase.characters];
  for (let index = shuffledCharacters.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffledCharacters[index], shuffledCharacters[swap]] = [shuffledCharacters[swap], shuffledCharacters[index]];
  }
  state.assigned = shuffledCharacters.map((character, index) => ({ ...character, playerName: state.players[index] }));
  state.passIndex = 0;
  state.passPhase = "handoff";
  state.clueIndex = 0;
  state.selectedSuspects = new Set();
  state.eliminated = [];
  state.alive = [...state.assigned];
  state.winner = null;
  state.revealPlayer = null;
  state.playedCases.add(selectedCase.id);
  persist();
  setScreen("pass");
}

function updatePlayerList() {
  persist();
  render();
}

app.addEventListener("change", (event) => {
  if (event.target.name === "children") {
    state.children = event.target.value === "yes";
    persist();
  }
});

app.addEventListener("submit", (event) => {
  if (event.target.dataset.form !== "add-player") return;
  event.preventDefault();
  const input = event.target.elements.name;
  const name = input.value.trim();
  if (state.players.length >= 10) return showToast("الحد الأقصى عشرة لاعبين.");
  if (!name) return showToast("اكتبوا اسم اللاعب أولاً.");
  if (state.players.some((player) => player.toLocaleLowerCase() === name.toLocaleLowerCase())) return showToast("هذا الاسم موجود بالفعل.");
  state.players.push(name);
  updatePlayerList();
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "close-guide") {
    if (event.target.matches(".modal-backdrop") || button.closest(".modal")) {
      state.modal = null;
      render();
    }
    return;
  }
  if (action === "guide") { state.modal = "guide"; return render(); }
  if (action === "home") { state.modal = null; return setScreen("home"); }
  if (action === "start-setup") return setScreen("setup");
  if (action === "setup") return setScreen("setup");
  if (action === "remove-player") {
    state.players.splice(Number(button.dataset.index), 1);
    return updatePlayerList();
  }
  if (action === "show-cases") {
    if (state.players.length < 4) return showToast("أضيفوا أربعة لاعبين على الأقل.");
    return setScreen("cases");
  }
  if (action === "select-case") return startCase(button.dataset.id);
  if (action === "pass-confirm") { state.passPhase = "warning"; return render(); }
  if (action === "reveal-secret") { state.passPhase = "secret"; return render(); }
  if (action === "hide-secret") {
    state.passIndex += 1;
    state.passPhase = "handoff";
    if (state.passIndex >= state.assigned.length) return setScreen("clue");
    return render();
  }
  if (action === "discuss") {
    state.selectedSuspects.clear();
    return setScreen("suspects");
  }
  if (action === "toggle-suspect") {
    const index = Number(button.dataset.index);
    if (state.selectedSuspects.has(index)) state.selectedSuspects.delete(index);
    else state.selectedSuspects.add(index);
    button.classList.toggle("selected", state.selectedSuspects.has(index));
    button.setAttribute("aria-pressed", String(state.selectedSuspects.has(index)));
    return;
  }
  if (action === "check-suspect") {
    const result = validateSelection(state.selectedSuspects.size);
    const error = document.querySelector("#selection-error");
    if (!result.valid) {
      error.textContent = result.reason === "multiple" ? "لا يمكنك اختيار أكثر من شخص واحد!" : "اختاروا مشتبهًا واحدًا أولاً.";
      error.classList.add("visible");
      if (result.reason === "multiple") document.querySelector("#suspect-area").classList.add("shake");
      setTimeout(() => document.querySelector("#suspect-area")?.classList.remove("shake"), 430);
      return;
    }
    const [selectedIndex] = state.selectedSuspects;
    const eliminated = state.alive[selectedIndex];
    state.alive.splice(selectedIndex, 1);
    state.eliminated.push(eliminated);
    state.winner = resolveWinner(state.alive);
    state.revealPlayer = eliminated;
    return setScreen("reveal");
  }
  if (action === "continue-after-reveal") {
    if (state.winner) return setScreen("ending");
    state.clueIndex += 1;
    state.selectedSuspects.clear();
    if (!state.selectedCase.clues[state.clueIndex]) {
      state.winner = resolveWinner(state.alive) || "town";
      return setScreen("ending");
    }
    return setScreen("clue");
  }
  if (action === "new-case") return setScreen("cases");
  if (action === "reset") {
    const confirmed = window.confirm("هل تريد مسح أسماء اللاعبين وسجل القضايا من هذا الجهاز؟");
    if (!confirmed) return;
    state.players = [];
    state.playedCases.clear();
    state.children = false;
    persist();
    return render();
  }
});

async function init() {
  try {
    state.cases = await loadCases();
    const errors = validateCases(state.cases);
    if (errors.length) throw new Error(errors.join("\n"));
    render();
  } catch (error) {
    console.error("تعذر بدء اللعبة:", error);
    app.innerHTML = `<section class="panel"><h1 class="page-title">تعذّر تحميل اللعبة</h1><p class="public-quote">تأكدوا من تشغيل الموقع عبر خادم محلي، ثم حدّثوا الصفحة.</p></section>`;
  }
}

init();
