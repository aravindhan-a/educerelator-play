import { ALL_CLASSES, CURRICULA, getSubjectsForClass } from "../../../content/curriculum.js";
import { getRegionLabel } from "../../../content/regions.js";
import { EXAMS, topicLabel } from "../../../content/exams.js";
import { getNextQuestion, getQuestionsByIds } from "./question-bank.js";
import { checkPremium, isPremiumCached, getPremiumInfo, openRazorpayCheckout } from "./premium.js";
import { recordResult } from "./progress.js";
import { recordAnswer, recordScreenTime, loadStats, getLast7Days, formatDuration, effectiveDayStreak, adoptStats } from "./stats.js";
import { playCorrectChime, playWrongBuzz, playToggleBlip, unlockAudio } from "./sound-fx.js";
import { drawSessionCard, drawStreakCard, drawReportCard, shareCard } from "./share-cards.js";
import { playAudio, unlockSpeech } from "../../../shared-lib/audio-player.js";
import { track, recencyBucket, countVisit } from "./usage.js";
import { INDIA, savedCountry, saveCountry, detectCountry } from "../../../content/countries.js";
import { LANGUAGES, getLanguage, isPreview } from "../../../content/languages.js";
import { openWorldPicker } from "./world.js";
import {
  createAdaptiveState,
  recordAttempt,
  getDifficulty,
} from "../../../shared-lib/adaptive-engine.js";
import {
  onAuthChange,
  loginWithGoogle,
  registerUser,
  loginUser,
  logoutUser,
  loadUserProgress,
  saveUserProgress,
  resetPassword,
} from "./auth.js";

// ── UI strings for supported languages (English + 12 Indian languages) ──
const UI_STRINGS = {
  en:  { pickClass:"Choose your class", pickSubject:"Choose a subject", morning:"Good morning! ☀️", afternoon:"Good afternoon! 🌤️", evening:"Good evening! 🌙", wellDone:"Well done! 🎉", tryAgain:"Try again next time!", continueLabel:"Continue where you left off" },
  hi:  { pickClass:"अपनी कक्षा चुनें", pickSubject:"एक विषय चुनें", morning:"शुभ प्रभात! ☀️", afternoon:"शुभ दोपहर! 🌤️", evening:"शुभ संध्या! 🌙", wellDone:"शाबाश! 🎉", tryAgain:"अगली बार फिर कोशिश करें!", continueLabel:"जहाँ छोड़ा वहाँ से जारी रखें" },
  ta:  { pickClass:"உங்கள் வகுப்பைத் தேர்ந்தெடுங்கள்", pickSubject:"ஒரு பாடத்தைத் தேர்ந்தெடுங்கள்", morning:"காலை வணக்கம்! ☀️", afternoon:"மதிய வணக்கம்! 🌤️", evening:"மாலை வணக்கம்! 🌙", wellDone:"மிகவும் நல்லது! 🎉", tryAgain:"அடுத்த முறை முயற்சிக்கவும்!", continueLabel:"நிறுத்திய இடத்தில் தொடரவும்" },
  bn:  { pickClass:"আপনার শ্রেণী বেছে নিন", pickSubject:"একটি বিষয় বেছে নিন", morning:"শুভ সকাল! ☀️", afternoon:"শুভ দুপুর! 🌤️", evening:"শুভ সন্ধ্যা! 🌙", wellDone:"চমৎকার! 🎉", tryAgain:"পরের বার আবার চেষ্টা করুন!", continueLabel:"যেখানে ছেড়েছিলেন সেখান থেকে চালিয়ে যান" },
  gu:  { pickClass:"તમારો વર્ગ પસંદ કરો", pickSubject:"એક વિષય પસંદ કરો", morning:"સુપ્રભાત! ☀️", afternoon:"શુભ બપોર! 🌤️", evening:"શુભ સાંજ! 🌙", wellDone:"શાબાશ! 🎉", tryAgain:"આગળ વખત ફરી પ્રયાસ કરો!", continueLabel:"જ્યાં છોડ્યું ત્યાંથી ચાલુ રાખો" },
  kn:  { pickClass:"ನಿಮ್ಮ ತರಗತಿ ಆಯ್ಕೆ ಮಾಡಿ", pickSubject:"ಒಂದು ವಿಷಯ ಆಯ್ಕೆ ಮಾಡಿ", morning:"ಶುಭೋದಯ! ☀️", afternoon:"ಶುಭ ಮಧ್ಯಾಹ್ನ! 🌤️", evening:"ಶುಭ ಸಂಜೆ! 🌙", wellDone:"ಭಲೇ! 🎉", tryAgain:"ಮುಂದಿನ ಬಾರಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ!", continueLabel:"ನಿಲ್ಲಿಸಿದ ಕಡೆಯಿಂದ ಮುಂದುವರಿಸಿ" },
  ml:  { pickClass:"നിങ്ങളുടെ ക്ലാസ് തിരഞ്ഞെടുക്കുക", pickSubject:"ഒരു വിഷയം തിരഞ്ഞെടുക്കുക", morning:"ശുഭപ്രഭാതം! ☀️", afternoon:"ശുഭ ഉച്ചനേരം! 🌤️", evening:"ശുഭ സന്ധ്യ! 🌙", wellDone:"നന്നായി! 🎉", tryAgain:"അടുത്ത തവണ വീണ്ടും ശ്രമിക്കൂ!", continueLabel:"നിർത്തിയ ഇടത്ത് നിന്ന് തുടരുക" },
  mr:  { pickClass:"तुमचा वर्ग निवडा", pickSubject:"एक विषय निवडा", morning:"शुभ प्रभात! ☀️", afternoon:"शुभ दुपार! 🌤️", evening:"शुभ संध्या! 🌙", wellDone:"शाबास! 🎉", tryAgain:"पुढच्या वेळी पुन्हा प्रयत्न करा!", continueLabel:"सोडलेल्या जागेपासून सुरू ठेवा" },
  pa:  { pickClass:"ਆਪਣੀ ਕਲਾਸ ਚੁਣੋ", pickSubject:"ਇੱਕ ਵਿਸ਼ਾ ਚੁਣੋ", morning:"ਸ਼ੁਭ ਸਵੇਰ! ☀️", afternoon:"ਸ਼ੁਭ ਦੁਪਹਿਰ! 🌤️", evening:"ਸ਼ੁਭ ਸ਼ਾਮ! 🌙", wellDone:"ਸ਼ਾਬਾਸ਼! 🎉", tryAgain:"ਅਗਲੀ ਵਾਰ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ!", continueLabel:"ਜਿੱਥੇ ਛੱਡਿਆ ਉੱਥੋਂ ਜਾਰੀ ਰੱਖੋ" },
  te:  { pickClass:"మీ తరగతిని ఎంచుకోండి", pickSubject:"ఒక సబ్జెక్ట్ ఎంచుకోండి", morning:"శుభోదయం! ☀️", afternoon:"శుభ మధ్యాహ్నం! 🌤️", evening:"శుభ సాయంత్రం! 🌙", wellDone:"చాలా బాగు! 🎉", tryAgain:"తదుపరి సారి మళ్ళీ ప్రయత్నించు!", continueLabel:"ఆగిన చోటి నుండి కొనసాగించు" },
  ur:  { pickClass:"اپنی کلاس منتخب کریں", pickSubject:"ایک مضمون منتخب کریں", morning:"صبح بخیر! ☀️", afternoon:"سہ پہر بخیر! 🌤️", evening:"شام بخیر! 🌙", wellDone:"شاباش! 🎉", tryAgain:"اگلی بار پھر کوشش کریں!", continueLabel:"جہاں چھوڑا وہاں سے جاری رکھیں" },
  as:  { pickClass:"আপোনাৰ শ্ৰেণী বাছক", pickSubject:"এটা বিষয় বাছক", morning:"শুভ ৰাতিপুৱা! ☀️", afternoon:"শুভ দুপৰীয়া! 🌤️", evening:"শুভ সন্ধিয়া! 🌙", wellDone:"চমৎকাৰ! 🎉", tryAgain:"পৰৱৰ্তী বাৰ আকৌ চেষ্টা কৰক!", continueLabel:"য'ত এৰি থৈছিল তাৰ পৰা আৰম্ভ কৰক" },
  or:  { pickClass:"ଆପଣଙ୍କ ଶ୍ରେଣୀ ବାଛନ୍ତୁ", pickSubject:"ଏକ ବିଷୟ ବାଛନ୍ତୁ", morning:"ଶୁଭ ସକାଳ! ☀️", afternoon:"ଶୁଭ ଅପରାହ୍ନ! 🌤️", evening:"ଶୁଭ ସନ୍ଧ୍ୟା! 🌙", wellDone:"ବଢ଼ିଆ! 🎉", tryAgain:"ପରବର୍ତ୍ତୀ ଥର ଆଉ ଚେଷ୍ଟା କର!", continueLabel:"ଯେଉଁଠୁ ଛାଡ଼ିଥିଲ ସେଠୁ ଜାରି ରଖ" },
  ne:  { pickClass:"आफ्नो कक्षा छान्नुहोस्", pickSubject:"एउटा विषय छान्नुहोस्", morning:"शुभ प्रभात! ☀️", afternoon:"शुभ दिउँसो! 🌤️", evening:"शुभ साँझ! 🌙", wellDone:"साबाश! 🎉", tryAgain:"अर्को पटक फेरि कोशिश गर्नुहोस्!", continueLabel:"छाडेकोबाट जारी राख्नुहोस्" },
  si:  { pickClass:"ඔබේ ශ්‍රේණිය තෝරන්න", pickSubject:"විෂයයක් තෝරන්න", morning:"සුබ උදෑසනක්! ☀️", afternoon:"සුබ දහවලක්! 🌤️", evening:"සුබ සන්ධ්‍යාවක්! 🌙", wellDone:"ඉතා හොඳයි! 🎉", tryAgain:"ඊළඟ වතාවේ නැවත උත්සාහ කරන්න!", continueLabel:"නතර කළ තැනින් දිගටම කරගෙන යන්න" },
  ar:  { pickClass:"اختر صفّك", pickSubject:"اختر مادة", morning:"صباح الخير! ☀️", afternoon:"نهارك سعيد! 🌤️", evening:"مساء الخير! 🌙", wellDone:"أحسنت! 🎉", tryAgain:"حاول مرة أخرى في المرة القادمة!", continueLabel:"تابع من حيث توقفت" },
  ms:  { pickClass:"Pilih kelas anda", pickSubject:"Pilih satu subjek", morning:"Selamat pagi! ☀️", afternoon:"Selamat tengah hari! 🌤️", evening:"Selamat petang! 🌙", wellDone:"Syabas! 🎉", tryAgain:"Cuba lagi lain kali!", continueLabel:"Sambung dari tempat anda berhenti" },
  zh:  { pickClass:"选择你的年级", pickSubject:"选择一个科目", morning:"早上好！☀️", afternoon:"下午好！🌤️", evening:"晚上好！🌙", wellDone:"做得好！🎉", tryAgain:"下次再试试！", continueLabel:"从上次停下的地方继续" },
  es:  { pickClass:"Elige tu grado", pickSubject:"Elige una materia", morning:"¡Buenos días! ☀️", afternoon:"¡Buenas tardes! 🌤️", evening:"¡Buenas noches! 🌙", wellDone:"¡Muy bien! 🎉", tryAgain:"¡Inténtalo otra vez la próxima!", continueLabel:"Sigue donde lo dejaste" },
  sa:  { pickClass:"स्वकक्षां चिनुत", pickSubject:"एकं विषयं चिनुत", morning:"सुप्रभातम्! ☀️", afternoon:"शुभं मध्याह्नम्! 🌤️", evening:"शुभं सायाह्नम्! 🌙", wellDone:"साधु! 🎉", tryAgain:"पुनः प्रयत्नं करोतु!", continueLabel:"यत्र अत्यक्षत तत्र पुनरारभत" },
};
// Praise variety (happiness polish): correct answers rotate through short,
// warm phrases instead of one fixed "Well done!", never repeating the last
// one. Each language's own wellDone string is always part of its set.
// Short phrases on purpose; queued for the native-speaker UI audit (D3).
const PRAISE = {
  en: ["Brilliant! 🌟", "You got it! ✅", "Super! 🚀", "Great thinking! 🧠", "Spot on! 🎯", "Nailed it! 💪"],
  hi: ["बहुत बढ़िया! 🌟", "सही जवाब! ✅", "कमाल कर दिया! 🚀", "बहुत अच्छे! 💪", "एकदम सही! 🎯"],
  ta: ["சூப்பர்! 🌟", "சரியான பதில்! ✅", "அருமை! 🚀", "பிரமாதம்! 💪", "சபாஷ்! 🎯"],
  bn: ["দারুণ! 🌟", "সঠিক উত্তর! ✅", "অসাধারণ! 🚀", "খুব ভালো! 💪", "একদম ঠিক! 🎯"],
  gu: ["ખૂબ સરસ! 🌟", "સાચો જવાબ! ✅", "અદ્ભુત! 🚀", "બહુ સારું! 💪", "એકદમ સાચું! 🎯"],
  kn: ["ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! 🌟", "ಸರಿಯಾದ ಉತ್ತರ! ✅", "ಅದ್ಭುತ! 🚀", "ಶಭಾಷ್! 💪", "ಸರಿಯಾಗಿದೆ! 🎯"],
  ml: ["കൊള്ളാം! 🌟", "ശരിയായ ഉത്തരം! ✅", "അടിപൊളി! 🚀", "ഗംഭീരം! 💪", "കൃത്യം! 🎯"],
  mr: ["खूप छान! 🌟", "बरोबर उत्तर! ✅", "अप्रतिम! 🚀", "मस्तच! 💪", "अगदी बरोबर! 🎯"],
  pa: ["ਬਹੁਤ ਵਧੀਆ! 🌟", "ਸਹੀ ਜਵਾਬ! ✅", "ਕਮਾਲ ਹੈ! 🚀", "ਬਹੁਤ ਖੂਬ! 💪", "ਬਿਲਕੁਲ ਸਹੀ! 🎯"],
  te: ["అద్భుతం! 🌟", "సరైన సమాధానం! ✅", "సూపర్! 🚀", "శభాష్! 💪", "చాలా చక్కగా! 🎯"],
  ur: ["بہت خوب! 🌟", "صحیح جواب! ✅", "کمال کر دیا! 🚀", "بہت اچھے! 💪", "بالکل ٹھیک! 🎯"],
  as: ["অতি সুন্দৰ! 🌟", "শুদ্ধ উত্তৰ! ✅", "চমৎকাৰ! 🚀", "বহুত ভাল! 💪", "একেবাৰে শুদ্ধ! 🎯"],
  or: ["ଚମତ୍କାର! 🌟", "ଠିକ୍ ଉତ୍ତର! ✅", "ଅଦ୍ଭୁତ! 🚀", "ସାବାସ୍! 💪", "ଏକଦମ୍ ଠିକ୍! 🎯"],
  ne: ["धेरै राम्रो! 🌟", "सही उत्तर! ✅", "अद्भुत! 🚀", "कमाल! 💪", "एकदम सही! 🎯"],
  si: ["නියමයි! 🌟", "හරි උත්තරය! ✅", "සුපිරි! 🚀", "ශාබාශ්! 💪", "හරියටම හරි! 🎯"],
  ar: ["رائع! 🌟", "إجابة صحيحة! ✅", "ممتاز! 🚀", "عمل عظيم! 💪", "تمامًا! 🎯"],
  ms: ["Hebat! 🌟", "Betul! ✅", "Bagus sekali! 🚀", "Pandai! 💪", "Tepat sekali! 🎯"],
  zh: ["太棒了！🌟", "答对了！✅", "真厉害！🚀", "好极了！💪", "完全正确！🎯"],
  es: ["¡Genial! 🌟", "¡Correcto! ✅", "¡Súper! 🚀", "¡Qué bien pensado! 🧠", "¡Exacto! 🎯"],
  sa: ["अतिशोभनम्! 🌟", "सम्यक् उत्तरम्! ✅", "उत्तमम्! 🚀", "शोभनम्! 💪", "सुष्ठु! 🎯"],
};
let lastPraise = "";
function pickPraise() {
  const own = (UI_STRINGS[lang] || UI_STRINGS.en).wellDone || UI_STRINGS.en.wellDone;
  const set = [own, ...(PRAISE[lang] || PRAISE.en)].filter((p, i, a) => a.indexOf(p) === i);
  const options = set.filter((p) => p !== lastPraise);
  lastPraise = options[Math.floor(Math.random() * options.length)] || own;
  return lastPraise;
}

function t(key) { return (UI_STRINGS[lang] || UI_STRINGS.en)[key] || UI_STRINGS.en[key]; }

function applyUIStrings() {
  document.querySelectorAll(".pick-title").forEach(el => { el.textContent = t("pickClass"); });
  const subjectTitle = document.querySelector("#subject-picker .screen-title");
  if (subjectTitle) subjectTitle.textContent = t("pickSubject");
  const contLabel = document.querySelector(".continue-label");
  if (contLabel) contLabel.textContent = t("continueLabel");
}

// ── persisted state keys ──
const ADAPTIVE_KEY = "adaptiveState";
const LANG_KEY     = "lang";
const CURR_KEY     = "curriculum";
const GUEST_KEY    = "ecplay_guest";
const REGION_KEY   = "ecplay_region";   // cached auto-detected region { id, ts }
const SOUND_KEY    = "ecplay_sound";
// EC Play is fully free (founder decision, Nov 2026): no premium tier, no
// payments, no upsell. This flag keeps the old premium/checkout code dormant
// in the repo; do not flip it without a new founder decision and updated
// Terms and Privacy pages. (Backend endpoints stay deployed but unused.)
const PAYMENTS_ENABLED = false;
// Prices live here, NOT in the static HTML, so no ₹ pricing is ever shipped in
// the crawlable markup while payments are paused (compliance + clean SEO — a
// search engine can't pull "₹149" into a snippet). When PAYMENTS_ENABLED flips
// to true, applyPricingUI() injects them into the pre-built (hidden) UI.
const PRICES = { monthly: "₹149", yearly: "₹999" };
function applyPricingUI() {
  if (!PAYMENTS_ENABLED) return;
  document.querySelectorAll("[data-plan-price]").forEach((el) => {
    el.textContent = PRICES[el.dataset.planPrice] || "";
  });
  const sb = document.getElementById("upgrade-from-session");
  if (sb) sb.textContent = `Upgrade · ${PRICES.monthly}/mo`;
}
applyPricingUI();
const API_BASE     = "https://educerelator-backend.vercel.app";
const REGION_TTL   = 7 * 24 * 60 * 60 * 1000; // re-detect at most weekly

// ── session progress ──
const SESSION_TOTAL = 10;
let sessionCount   = 0;
let sessionCorrect = 0;
let sessionFixed   = 0;   // earlier mistakes answered right this session
let sessionSeenIds = new Set();
// ── game state ──
let sessionScore   = 0;
let sessionCombo   = 0;
let sessionHearts  = 3;
let sessionAnswers = []; // true/false per question answered
let comboBannerTimer = null;
let advanceTimer     = null; // pending next-question timer (cancelled on navigation)
let lastSessionStars  = 1;   // for the share card
let lastSessionRecord = false;

// ── runtime state ──
let guestMode       = localStorage.getItem(GUEST_KEY) === "1";
let lang            = localStorage.getItem(LANG_KEY) || "en";
let curriculum      = localStorage.getItem(CURR_KEY) || "cbse";
let region          = "all"; // resolved from the user's location by detectRegion()
// Country ("Built for the world"): India keeps every class; other countries
// start with Class 1. Anyone who has already played on this device is an
// existing India user, so they never get asked; only new visitors see the
// world picker.
let country         = savedCountry();
if (!country) {
  const hasHistory = (() => { try { return !!localStorage.getItem("lastPlayed") || (loadStats().totalAnswered || 0) > 0; } catch { return false; } })();
  if (hasHistory) { country = INDIA; saveCountry("IN"); }
}
const activeCountry = () => country || INDIA;
const gradeName     = (n) => activeCountry().grade(n);
let soundOn         = localStorage.getItem(SOUND_KEY) !== "0"; // default on
let adaptiveState   = loadJSON(ADAPTIVE_KEY, createAdaptiveState);
let currentClass    = null;
let currentSubject  = null;
let currentQuestion = null;
let questionStartedAt = null;
let sessionStartedAt  = null;   // for screen-time tracking
let currentUser     = null;
let profilePrevScreen = null;   // which screen to restore when leaving profile

// ── DOM refs ──
const classPickerEl    = document.getElementById("class-picker");
const subjectPickerEl  = document.getElementById("subject-picker");
const playScreenEl     = document.getElementById("play-screen");
const classGridEl      = document.getElementById("class-grid");
const subjectGridEl    = document.getElementById("subject-grid");
const currTabsEl       = document.getElementById("curriculum-tabs");
const classBadgeEl     = document.getElementById("class-badge");
const playBadgeEl      = document.getElementById("play-badge");
const langSwitcher     = document.getElementById("lang-switcher");
const backToClassBtn   = document.getElementById("back-to-class");
const backToSubjectsBtn= document.getElementById("back-to-subjects");
const repeatAudioBtn   = document.getElementById("repeat-audio-btn");
const questionVisual   = document.getElementById("question-visual");
const questionPrompt   = document.getElementById("question-prompt");
const choicesEl        = document.getElementById("choices");
const feedbackEl       = document.getElementById("feedback");
const confettiLayer    = document.getElementById("confetti-layer");
const streakDisplay    = document.getElementById("streak-display");
const streakCountEl    = document.getElementById("streak-count");
const mascotPlay       = document.getElementById("mascot-play");
const aboutLink        = document.getElementById("about-link");
const aboutModal       = document.getElementById("about-modal");
const aboutClose       = document.getElementById("about-close");
// auth
const authModalEl      = document.getElementById("auth-modal");
const loginFormEl      = document.getElementById("login-form");
const registerFormEl   = document.getElementById("register-form");
const loginErrorEl     = document.getElementById("login-error");
const registerErrorEl  = document.getElementById("register-error");
const userInfoEl       = document.getElementById("user-info");
const userInitialsEl   = document.getElementById("user-initials");
const userAvatarBtn    = document.getElementById("user-avatar-btn");
const signoutBtnEl     = document.getElementById("signout-btn");
const profileScreenEl  = document.getElementById("profile-screen");
const backFromProfile  = document.getElementById("back-from-profile");
// session complete + premium
const sessionCompleteEl    = document.getElementById("session-complete");
const completeScoreEl      = document.getElementById("complete-score");
const completeTitleEl      = document.getElementById("complete-title");
const scoreRevealValEl     = document.getElementById("score-reveal-val");
const newRecordBadgeEl     = document.getElementById("new-record-badge");
const playAgainBtn         = document.getElementById("play-again-btn");
const newSubjectBtn        = document.getElementById("new-subject-btn");
const upgradeStripEl       = document.getElementById("upgrade-strip");
const upgradeFromSessionBtn= document.getElementById("upgrade-from-session");
const premiumModalEl       = document.getElementById("premium-modal");
const premiumCloseBtn      = document.getElementById("premium-close");
const checkoutBtn          = document.getElementById("checkout-btn");

const CONFETTI_EMOJI = ["🎉", "⭐", "✨", "🎈", "🏆"];

const GROUP_EMOJI = {
  "group-primary-low": "🐣",
  "group-primary":     "🌱",
  "group-middle":      "🚀",
  "group-secondary":   "⚡",
  "group-senior":      "🏆",
};

// ── helpers ──
function loadJSON(key, defaultFn) {
  try { return JSON.parse(localStorage.getItem(key)) || defaultFn(); }
  catch { return defaultFn(); }
}
function saveAdaptiveState() {
  localStorage.setItem(ADAPTIVE_KEY, JSON.stringify(adaptiveState));
}
function adaptiveKey(classNum, subject) { return `${classNum}:${subject}`; }

// ── HUD rendering ──
function renderHUD() {
  // Hearts
  const heartsEl = document.getElementById("hud-hearts");
  if (heartsEl) {
    heartsEl.innerHTML = "";
    heartsEl.setAttribute("role", "img");
    heartsEl.setAttribute("aria-label", `${sessionHearts} of 3 lives remaining`);
    for (let i = 0; i < 3; i++) {
      const h = document.createElement("span");
      h.className = "hud-heart" + (i >= sessionHearts ? " broken" : "");
      h.textContent = "❤️";
      h.setAttribute("aria-hidden", "true");
      heartsEl.appendChild(h);
    }
  }
  // Score
  const scoreEl = document.getElementById("hud-score-val");
  if (scoreEl) {
    scoreEl.textContent = sessionScore.toLocaleString();
    scoreEl.classList.remove("pop");
    void scoreEl.offsetWidth;
    scoreEl.classList.add("pop");
    setTimeout(() => scoreEl.classList.remove("pop"), 200);
  }
  // Dots
  const dotsEl = document.getElementById("hud-dots");
  if (dotsEl) {
    dotsEl.innerHTML = "";
    for (let i = 0; i < SESSION_TOTAL; i++) {
      const d = document.createElement("div");
      d.className = "hud-dot";
      if (i < sessionCount) {
        d.classList.add(sessionAnswers[i] ? "dot-correct" : "dot-wrong");
      }
      dotsEl.appendChild(d);
    }
  }
}

function showComboBanner(multiplier) {
  const el = document.getElementById("combo-banner");
  if (!el) return;
  const labels = { 2: "🔥 Combo ×2!", 3: "🔥🔥 Combo ×3!", 4: "⚡ MAX COMBO ×4!" };
  el.textContent = labels[multiplier] || `×${multiplier}`;
  el.classList.add("show");
  clearTimeout(comboBannerTimer);
  comboBannerTimer = setTimeout(() => el.classList.remove("show"), 1500);
}

function flyScore(points, fromEl) {
  const rect = fromEl.getBoundingClientRect();
  const el   = document.createElement("div");
  el.className   = "fly-score";
  el.textContent = `+${points}`;
  el.style.left  = `${rect.left + rect.width / 2}px`;
  el.style.top   = `${rect.top}px`;
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

function sparkleAnswer(fromEl) {
  const rect   = fromEl.getBoundingClientRect();
  const cx     = rect.left + rect.width / 2;
  const cy     = rect.top  + rect.height / 2;
  const sparks = ["✨","⭐","💫","🌟","✦"];
  for (let i = 0; i < 8; i++) {
    const s   = document.createElement("span");
    s.className   = "sparkle-piece";
    const angle   = (i / 8) * Math.PI * 2;
    const dist    = 50 + Math.random() * 60;
    s.style.left  = `${cx}px`;
    s.style.top   = `${cy}px`;
    s.style.setProperty("--sdx", `${Math.cos(angle) * dist}px`);
    s.style.setProperty("--sdy", `${Math.sin(angle) * dist}px`);
    s.style.setProperty("--srot", `${(Math.random() - 0.5) * 360}deg`);
    s.textContent = sparks[Math.floor(Math.random() * sparks.length)];
    document.body.appendChild(s);
    s.addEventListener("animationend", () => s.remove());
  }
}

function launchEndConfetti() {
  const container = document.getElementById("end-confetti");
  if (!container) return;
  container.innerHTML = "";
  const colors = ["#f59e0b","#10b981","#3b82f6","#ec4899","#8b5cf6","#ef4444","#fbbf24"];
  for (let i = 0; i < 80; i++) {
    const p = document.createElement("div");
    p.className      = "end-confetti-piece";
    p.style.left     = `${Math.random() * 100}%`;
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.setProperty("--fdx",  `${(Math.random() - 0.5) * 200}px`);
    p.style.setProperty("--frot", `${(Math.random() - 0.5) * 720}deg`);
    p.style.animationDuration = `${1.5 + Math.random() * 2}s`;
    p.style.animationDelay   = `${Math.random() * 0.6}s`;
    p.style.width  = `${6 + Math.random() * 8}px`;
    p.style.height = `${6 + Math.random() * 8}px`;
    container.appendChild(p);
    p.addEventListener("animationend", () => p.remove());
  }
}

function animateStars(count) {
  for (let i = 1; i <= 3; i++) {
    const el = document.getElementById(`star${i}`);
    if (!el) continue;
    if (i <= count) {
      setTimeout(() => el.classList.add("earned"), i * 220);
    } else {
      el.classList.remove("earned");
    }
  }
}

function countUpScore(target) {
  const el = document.getElementById("score-reveal-val");
  if (!el) return;
  let current = 0;
  const step  = Math.ceil(target / 40);
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = current.toLocaleString();
    if (current >= target) clearInterval(timer);
  }, 30);
}

// Guest personalization: an optional nickname, stored on this device only —
// never synced, never sent to a server. Asked once, after the first
// completed session; skipping is always fine.
const GUEST_NAME_KEY  = "ecplay_name";
const NAME_ASKED_KEY  = "ecplay_name_asked";
function guestName() {
  const v = (localStorage.getItem(GUEST_NAME_KEY) || "").replace(/\s+/g, " ").trim().slice(0, 20);
  return v || null;
}
function maybeOfferNameAsk() {
  const card = document.getElementById("name-ask-card");
  if (!card) return;
  const show = !currentUser && !guestName() && !localStorage.getItem(NAME_ASKED_KEY);
  card.classList.toggle("hidden", !show);
  if (show) document.getElementById("name-ask-input").value = "";
}

function updateWelcomeBanner() {
  if (!currentUser && !guestMode) return;
  const banner = document.getElementById("welcome-banner");
  banner.classList.remove("hidden");

  const hour = new Date().getHours();
  document.getElementById("time-greeting").textContent =
    hour < 12 ? t("morning") : hour < 17 ? t("afternoon") : t("evening");
  document.getElementById("time-greeting").dir = "auto"; // Arabic/Urdu punctuation on the right side

  const name = currentUser
    ? (currentUser.displayName || currentUser.email.split("@")[0])
    : guestName();
  document.getElementById("welcome-name").textContent =
    name ? `Hi, ${name.split(" ")[0]}! 👋` : "Welcome! 👋";

  // Deliberately no accuracy here — the home screen celebrates showing up and
  // playing (streaks, volume), never how often a student is wrong.
  const s = loadStats();
  document.getElementById("home-streak").textContent      = effectiveDayStreak(s);
  document.getElementById("home-stars").textContent       = s.totalAnswered || 0;
  document.getElementById("home-best-streak").textContent = s.longestDayStreak || 0;
  document.getElementById("home-stats").classList.toggle("hidden", s.totalAnswered === 0);

  // Gentle streak restore: after a missed day, welcome the student back
  // instead of silently showing a 0. No guilt, just a fresh start.
  const restoreEl = document.getElementById("streak-restore");
  if (restoreEl) {
    const broken = (s.dayStreak || 0) >= 2 && effectiveDayStreak(s) === 0;
    restoreEl.textContent = broken
      ? `Welcome back! 🌱 Your ${s.dayStreak}-day streak took a little rest. One set today starts a fresh one.`
      : "";
    restoreEl.classList.toggle("hidden", !broken);
  }

  // Continue bar
  const last = loadJSON("lastPlayed", () => null);
  const continueBar = document.getElementById("continue-bar");
  if (last && activeCountry().classes.includes(last.classNum)) {
    const subjects = getSubjectsForClass(last.classNum);
    const meta = subjects.find((s) => s.id === last.subject);
    const label = meta ? `${meta.emoji} ${gradeName(last.classNum)} · ${meta.label}` : `${gradeName(last.classNum)} · ${last.subject}`;
    document.getElementById("continue-btn").textContent = label;
    continueBar.classList.remove("hidden");
  } else {
    continueBar.classList.add("hidden");
  }
}

async function startPlayFromContinue(classNum, subject) {
  currentClass = classNum;
  await startPlay(subject);
}

function syncProgress() {
  if (!currentUser) return;
  const prog = JSON.parse(localStorage.getItem("progress") || '{"skills":{}}');
  // Stats (streak, totals) ride inside the synced progress object so they
  // follow the account across devices — Firestore rules already allow it.
  prog.stats = loadStats();
  saveUserProgress(currentUser.uid, prog);
}

function friendlyAuthError(code) {
  if (["auth/user-not-found", "auth/wrong-password", "auth/invalid-credential"].includes(code))
    return "Incorrect email or password.";
  if (code === "auth/email-already-in-use") return "An account with this email already exists.";
  if (code === "auth/weak-password")        return "Password must be at least 6 characters.";
  if (code === "auth/invalid-email")        return "Please enter a valid email address.";
  return "Something went wrong. Please try again.";
}

// ── Google sign-in ──
document.getElementById("google-signin-btn").addEventListener("click", async () => {
  const btn = document.getElementById("google-signin-btn");
  btn.disabled = true;
  btn.textContent = "Signing in…";
  try {
    await loginWithGoogle();
  } catch (err) {
    btn.disabled = false;
    btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg"><path fill="#4285F4" d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 0 0 2.38-5.88c0-.57-.05-.66-.15-1.18z"/><path fill="#34A353" d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2a4.8 4.8 0 0 1-7.18-2.54H1.83v2.07A8 8 0 0 0 8.98 17z"/><path fill="#FBBC05" d="M4.5 10.52a4.8 4.8 0 0 1 0-3.04V5.41H1.83a8 8 0 0 0 0 7.18l2.67-2.07z"/><path fill="#EA4335" d="M8.98 4.18c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 0 0 1.83 5.4L4.5 7.49a4.77 4.77 0 0 1 4.48-3.31z"/></svg> Continue with Google`;
    loginErrorEl.textContent = friendlyAuthError(err.code);
  }
});

// ── auth tabs ──
document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const which = tab.dataset.tab;
    document.querySelectorAll(".auth-tab").forEach((t) =>
      t.classList.toggle("active", t.dataset.tab === which)
    );
    loginFormEl.classList.toggle("hidden",   which !== "login");
    registerFormEl.classList.toggle("hidden", which !== "register");
  });
});

// ── login form ──
loginFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginErrorEl.textContent = "";
  const btn = loginFormEl.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    await loginUser(
      document.getElementById("login-email").value,
      document.getElementById("login-password").value
    );
  } catch (err) {
    loginErrorEl.textContent = friendlyAuthError(err.code);
    btn.disabled = false;
  }
});

// ── register form ──
registerFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  registerErrorEl.textContent = "";
  const btn = registerFormEl.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    await registerUser(
      document.getElementById("reg-name").value.trim(),
      document.getElementById("reg-email").value,
      document.getElementById("reg-password").value
    );
  } catch (err) {
    registerErrorEl.textContent = friendlyAuthError(err.code);
    btn.disabled = false;
  }
});

// ── password visibility toggles ──
document.querySelectorAll(".pw-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const show  = input.type === "password";
    input.type  = show ? "text" : "password";
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    btn.classList.toggle("showing", show);
  });
});

// ── forgot password ──
document.getElementById("forgot-password-btn").addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim();
  loginErrorEl.classList.remove("auth-success");
  if (!email) {
    loginErrorEl.textContent = "Type your email above first, then tap 'Forgot password?'";
    return;
  }
  try {
    await resetPassword(email);
    loginErrorEl.textContent =
      `If an account exists for ${email}, a reset link is on its way — check your inbox and spam folder. ` +
      `If you signed up with Google, use "Continue with Google" instead.`;
    loginErrorEl.classList.add("auth-success");
  } catch (err) {
    loginErrorEl.textContent =
      err.code === "auth/invalid-email" ? "Please enter a valid email address."
      : err.code === "auth/user-not-found" ? "No account found with this email. Try creating an account instead."
      : "Could not send the reset email. Please try again in a minute.";
  }
});

// ── signout ──
signoutBtnEl.addEventListener("click", () => logoutUser());

// ── auth state listener (entry point of the app) ──
const topbarSigninBtn = document.getElementById("topbar-signin");

onAuthChange(async (user) => {
  // Demo mode (?demo=1, see index.html) always runs as a seeded guest, even
  // on a signed-in device, so pitch data can never sync into a real account.
  if (window.EC_DEMO) user = null;
  countVisit(!!user);
  if (user) {
    currentUser = user;
    guestMode = false;
    localStorage.removeItem(GUEST_KEY);
    const name = user.displayName || user.email.split("@")[0];
    const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
    userInitialsEl.textContent = initials;
    userInfoEl.classList.remove("hidden");
    topbarSigninBtn.classList.add("hidden");
    authModalEl.classList.add("hidden");

    // Load cloud progress. Cloud wins only if it has real data — a fresh
    // account (e.g. a guest upgrading) must not wipe local progress.
    try {
      const serverProgress = await loadUserProgress(user.uid);
      const hasServerData  = serverProgress && Object.keys(serverProgress.skills || {}).length > 0;
      const local          = loadJSON("progress", () => null);
      const hasLocalData   = local && Object.keys(local.skills || {}).length > 0;
      // Streak/stats follow the account: adopt the cloud snapshot when it has
      // seen more play than this device (fresh phone, reinstall, new browser).
      const cloudStats = serverProgress && serverProgress.stats;
      if (cloudStats && (cloudStats.totalAnswered || 0) > (loadStats().totalAnswered || 0)) {
        adoptStats(cloudStats);
      }
      if (hasServerData) {
        localStorage.setItem("progress", JSON.stringify(serverProgress));
      } else if (hasLocalData) {
        local.stats = loadStats();
        saveUserProgress(user.uid, local);
      }
    } catch { /* offline */ }

    // Background premium check (non-blocking)
    if (PAYMENTS_ENABLED) checkPremium(user).catch(() => {});

    applyUIStrings();
    showClassPicker();
    updateWelcomeBanner();
  } else {
    currentUser = null;
    userInfoEl.classList.add("hidden");
    // Guest-first: a brand-new visitor lands straight in the app — the product
    // is the landing page. Sign-in stays one tap away in the topbar; the auth
    // modal opens only on explicit request. (Was: auth wall on first visit —
    // the single biggest bounce point for organic arrivals.)
    if (!guestMode) { guestMode = true; localStorage.setItem(GUEST_KEY, "1"); }
    authModalEl.classList.add("hidden");
    topbarSigninBtn.classList.remove("hidden");
    applyUIStrings();
    showClassPicker();
  }
});

// ── guest mode ──
document.getElementById("guest-btn").addEventListener("click", () => {
  guestMode = true;
  localStorage.setItem(GUEST_KEY, "1");
  authModalEl.classList.add("hidden");
  topbarSigninBtn.classList.remove("hidden");
  applyUIStrings();
  showClassPicker();
});

document.getElementById("review-mistakes-btn")?.addEventListener("click", () => {
  sessionCompleteEl.classList.add("hidden");
  startReview(currentClass);
});

// Name-ask card (guest personalization) — both paths mark it answered so it
// never nags twice.
document.getElementById("name-ask-save")?.addEventListener("click", () => {
  const v = document.getElementById("name-ask-input").value.replace(/\s+/g, " ").trim().slice(0, 20);
  if (v) localStorage.setItem(GUEST_NAME_KEY, v);
  localStorage.setItem(NAME_ASKED_KEY, "1");
  const card = document.getElementById("name-ask-card");
  if (v) {
    card.innerHTML = "";
    const p = document.createElement("p");
    p.className = "name-ask-text";
    p.textContent = `Nice to meet you, ${v}! 🎉`;
    card.appendChild(p);
    setTimeout(() => card.classList.add("hidden"), 2500);
  } else {
    card.classList.add("hidden");
  }
  updateWelcomeBanner();
});
document.getElementById("name-ask-input")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("name-ask-save").click();
});
document.getElementById("name-ask-skip")?.addEventListener("click", () => {
  localStorage.setItem(NAME_ASKED_KEY, "1");
  document.getElementById("name-ask-card").classList.add("hidden");
});

topbarSigninBtn.addEventListener("click", () => {
  authModalEl.classList.remove("hidden");
});

// ── lang switcher ──
// The country's own languages come first; every other language stays one
// step away under "More languages". Preview languages (AI-drafted, not yet
// reviewed by native speakers) say so in the menu and in a note on screen.
function langOption(l) {
  const o = document.createElement("option");
  o.value = l.code;
  o.textContent = l.status === "preview" ? `${l.native} · Preview` : l.native;
  return o;
}
function renderLangSwitcher() {
  const own = (country || INDIA).langs || ["en"];
  langSwitcher.innerHTML = "";
  const g1 = document.createElement("optgroup");
  g1.label = `${(country || INDIA).flag} ${(country || INDIA).name}`;
  own.map(getLanguage).filter(Boolean).forEach((l) => g1.appendChild(langOption(l)));
  const g2 = document.createElement("optgroup");
  g2.label = "More languages";
  LANGUAGES.filter((l) => !own.includes(l.code)).forEach((l) => g2.appendChild(langOption(l)));
  langSwitcher.append(g1, g2);
  langSwitcher.value = getLanguage(lang) ? lang : "en";
}
function showPreviewNote() {
  const el = document.getElementById("preview-note");
  if (!el) return;
  const l = getLanguage(lang);
  const on = isPreview(lang);
  el.classList.toggle("hidden", !on);
  if (on) el.innerHTML = `<strong>${l.native}</strong> is new. ${l.english} is in <strong>preview</strong>: our translations are being checked by native speakers. Spot a mistake? Tap <strong>⚑ Report this question</strong>.`;
}
renderLangSwitcher();
langSwitcher.value = getLanguage(lang) ? lang : "en";
document.documentElement.lang = lang;
showPreviewNote();
langSwitcher.addEventListener("change", () => {
  lang = langSwitcher.value;
  localStorage.setItem(LANG_KEY, lang);
  document.documentElement.lang = lang;
  showPreviewNote();
  applyUIStrings();
  updateWelcomeBanner();
  if (currentQuestion) renderQuestion(currentQuestion);
});

// ── class grid (filtered and named for the learner's country) ──
function renderClassGrid() {
  const c = activeCountry();
  classGridEl.innerHTML = "";
  ALL_CLASSES.filter(({ num }) => c.classes.includes(num)).forEach(({ num, groupLabel, colorClass }) => {
    const btn = document.createElement("button");
    btn.className = `class-btn ${colorClass}`;
    const emoji = GROUP_EMOJI[colorClass] || "⭐";
    // India keeps "1 · Primary"; elsewhere show the local name ("Grade 1", "Year 1").
    const small = c.code === "IN" ? groupLabel : gradeName(num).replace(/\s*\d+[–-]?\d*$/, "") || groupLabel;
    btn.innerHTML = `<span class="class-emoji">${emoji}</span><span class="class-num">${num}</span><span class="class-label">${small}</span>`;
    btn.setAttribute("aria-label", gradeName(num));
    btn.addEventListener("click", () => showSubjectPicker(num));
    classGridEl.appendChild(btn);
  });
  const coming = document.getElementById("grades-coming");
  if (coming) {
    coming.textContent = c.code === "IN" ? "" : `${gradeName(1)} is ready for ${c.name} ${c.flag}. More grades are coming soon.`;
    coming.classList.toggle("hidden", c.code === "IN");
  }
  document.getElementById("exam-section")?.classList.toggle("hidden", !c.exams);
  document.getElementById("exam-grid")?.classList.toggle("hidden", !c.exams);
  const flagBtn = document.getElementById("country-btn");
  if (flagBtn) {
    flagBtn.textContent = c.flag;
    flagBtn.setAttribute("aria-label", `Country: ${c.name}. Change country`);
    flagBtn.classList.remove("hidden");
  }
}
renderClassGrid();

function setCountry(c, { setLanguage = true } = {}) {
  country = c;
  saveCountry(c.code);
  if (setLanguage && c.defaultLang && c.defaultLang !== lang) {
    langSwitcher.value = c.defaultLang;
    langSwitcher.dispatchEvent(new Event("change"));
  }
  renderLangSwitcher();
  renderClassGrid();
  updateWelcomeBanner();
  if (c.regions) detectRegion(); else { region = "all"; showRegionLabel(); }
}

document.getElementById("country-btn")?.addEventListener("click", () => {
  openWorldPicker({ current: activeCountry(), onChoose: (c) => setCountry(c) });
});
// First visit: ask where the learner is, with the device's best guess ready.
if (!country && !window.EC_DEMO) {
  openWorldPicker({ onChoose: (c) => setCountry(c) });
}

// ── NEET / JEE / UPSC revision (in-app, parallel to the K-12 loop) ──
const examGridEl   = document.getElementById("exam-grid");
const examScreenEl  = document.getElementById("exam-screen");
const examBadgeEl   = document.getElementById("exam-badge");
const examBodyEl    = document.getElementById("exam-body");
const EXAM_REVIEW_KEY = "ecplay_pyq_review";
const EXAM_DAY = 86400000;
const EXAM_INTERVALS = [0, 1, 3, 7, 16]; // Leitner box → days
let exState = { id: null, subject: null, bank: [], queue: [], idx: 0, answered: false, right: 0, total: 0, mode: "all", returnClass: null };

// Board-exam tracks (cbse-10 / cbse-12) live INSIDE their class's subject
// picker, not on the home screen — only competitive exams get home tiles.
EXAMS.forEach((ex) => {
  if (ex.category === "board") return;
  const btn = document.createElement("button");
  btn.className = "class-btn exam-btn";
  btn.innerHTML = `<span class="class-emoji">${ex.emoji}</span><span class="class-num">${ex.label}</span><span class="class-label">Exam Prep</span>`;
  btn.addEventListener("click", () => openExam(ex.id, null));
  examGridEl.appendChild(btn);
});
const BOARD_EXAM_BY_CLASS = { 10: "cbse-10", 12: "cbse-12" };

const exLoadReview = () => { try { return JSON.parse(localStorage.getItem(EXAM_REVIEW_KEY) || "{}"); } catch { return {}; } };
const exSaveReview = (r) => localStorage.setItem(EXAM_REVIEW_KEY, JSON.stringify(r));
const exReviewIds  = () => Object.keys(exLoadReview());
function exMarkWrong(id) {
  const r = exLoadReview(); const e = r[id] || { misses: 0, box: 0 };
  e.misses++; e.box = 1; e.lastSeen = Date.now(); e.nextReview = Date.now() + EXAM_INTERVALS[1] * EXAM_DAY;
  r[id] = e; exSaveReview(r);
}
function exMarkRight(id) {
  const r = exLoadReview(); if (!r[id]) return;
  r[id].box = Math.min(r[id].box + 1, EXAM_INTERVALS.length - 1);
  if (r[id].box >= EXAM_INTERVALS.length - 1) delete r[id];
  else r[id].nextReview = Date.now() + EXAM_INTERVALS[r[id].box] * EXAM_DAY;
  exSaveReview(r);
}
const exShuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const exT = (obj) => (obj && (obj[lang] || obj.en)) || "";

function showExamScreen() {
  clearTimeout(advanceTimer);
  window.speechSynthesis?.cancel();
  document.body.classList.remove("focus-mode");
  window.scrollTo(0, 0);
  classPickerEl.classList.add("hidden");
  subjectPickerEl.classList.add("hidden");
  playScreenEl.classList.add("hidden");
  sessionCompleteEl.classList.add("hidden");
  profileScreenEl.classList.add("hidden");
  streakDisplay.classList.add("hidden");
  examScreenEl.classList.remove("hidden");
}

// returnClass: when a board track is opened from inside a class's subject
// picker, Back returns there instead of the home screen. Passing undefined
// (internal navigation) keeps the current returnClass.
function openExam(id, returnClass) {
  if (returnClass !== undefined) exState.returnClass = returnClass;
  else if (exState.id !== id) exState.returnClass = null;
  exState.id = id;
  const exam = EXAMS.find((e) => e.id === id);
  examBadgeEl.textContent = exam.label;
  showExamScreen();
  examBodyEl.innerHTML =
    `<h2 class="screen-title">${exam.label} · choose a subject</h2><div class="subject-grid" id="exam-subjects"></div>`;
  const grid = examBodyEl.querySelector("#exam-subjects");
  exam.subjects.forEach((s) => {
    const b = document.createElement("button");
    b.className = "subject-btn";
    b.innerHTML = `<span class="subject-emoji">${s.emoji}</span>${s.label}`;
    b.addEventListener("click", () => openExamSubject(id, s));
    grid.appendChild(b);
  });
}

async function openExamSubject(examId, subj) {
  exState.subject = subj.id;
  let data = null;
  try {
    const res = await fetch(`../../content/exams/${examId}/${subj.id}.json`);
    if (res.ok) data = await res.json();
  } catch { /* offline / missing */ }
  if (!data || !(data.questions || []).length) {
    examBodyEl.innerHTML =
      `<div class="exam-empty"><div class="exam-empty-emoji">📚</div>
        <strong>${subj.label} questions are coming soon.</strong>
        <p>NEET · Biology is available now to try the revision experience.</p>
        <button class="mode-btn" id="exam-empty-back">← Back</button></div>`;
    examBodyEl.querySelector("#exam-empty-back").addEventListener("click", () => openExam(examId));
    return;
  }
  exState.bank = data.questions;
  renderExamHome();
}

function renderExamHome() {
  const exam = EXAMS.find((e) => e.id === exState.id);
  const subj = exam.subjects.find((s) => s.id === exState.subject);
  const due = exReviewIds().length;
  const counts = {}; exState.bank.forEach((q) => (counts[q.topic] = (counts[q.topic] || 0) + 1));
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map((r) => r[1]), 1);
  examBodyEl.innerHTML =
    `<div class="exam-note">✍️ Original exam-pattern practice questions — not from official past papers.</div>
     <div class="exam-modes">
       <button class="mode-btn primary" data-m="all">Practice all questions <b>${exState.bank.length}</b></button>
       <button class="mode-btn" data-m="review">🔁 Revise my mistakes ${due ? `<b class="ex-badge">${due}</b>` : '<span class="ex-muted">none yet</span>'}</button>
       <button class="mode-btn" id="exam-subj-back">← Other subjects</button>
     </div>
     <h3 class="exam-hy-title">High-yield topics</h3>
     ${rows.map(([t, n]) => `<div class="exam-hy-row"><span>${topicLabel(t)}</span><span>${n}</span></div><div class="exam-hy-bar" style="width:${Math.round(n / max * 100)}%"></div>`).join("")}`;
  examBadgeEl.textContent = `${exam.label} · ${subj.label}`;
  examBodyEl.querySelector("#exam-subj-back").addEventListener("click", () => openExam(exState.id));
  examBodyEl.querySelectorAll(".mode-btn[data-m]").forEach((b) => b.addEventListener("click", () => startExamSession(b.dataset.m)));
}

function startExamSession(mode) {
  exState.mode = mode;
  if (mode === "review") {
    const ids = new Set(exReviewIds());
    exState.queue = exShuffle(exState.bank.filter((q) => ids.has(q.id)));
    if (!exState.queue.length) return;
  } else {
    exState.queue = exShuffle(exState.bank);
  }
  exState.idx = 0; exState.right = 0; exState.total = 0;
  renderExamQuestion();
}

// ── report-a-question: opens a prefilled email — the correction loop our
// Terms promise ("if you find an error, report it"). No backend needed.
function reportQuestion({ id, context, prompt, shown }) {
  const subject = encodeURIComponent(`${isPreview(lang) ? "Translation" : "Question"} report: ${id} (${lang})`);
  const body = encodeURIComponent(
    `I want to report a problem with this question.\n\n` +
    `Question ID: ${id}\nWhere: ${context}\nLanguage: ${lang}${isPreview(lang) ? " (preview)" : ""}\n` +
    `Question: ${String(prompt || "").slice(0, 200)}\n` +
    (shown && shown !== prompt ? `As shown: ${String(shown).slice(0, 200)}\n` : "") + `\n` +
    `What seems wrong (wrong answer / confusing wording / translation issue / other):\n`
  );
  window.location.href = `mailto:hello@educerelator.com?subject=${subject}&body=${body}`;
}
document.getElementById("report-question").addEventListener("click", () => {
  if (!currentQuestion) return;
  reportQuestion({
    id: currentQuestion.id,
    context: `Class ${currentClass} / ${currentSubject}`,
    prompt: currentQuestion.prompt.en,
    shown: [currentQuestion.prompt[lang], ...currentQuestion.choices.map((c) => c[lang])].filter(Boolean).join(" | "),
  });
});

function renderExamQuestion() {
  const q = exState.queue[exState.idx];
  exState.answered = false;
  const order = exShuffle(q.choices.map((_, i) => i));
  examBodyEl.innerHTML =
    `<div class="exam-qmeta">
       <span class="tag">${topicLabel(q.topic)}</span><span class="tag">${q.source || "PYQ"}</span>
       <span class="tag">Q ${exState.idx + 1} / ${exState.queue.length}</span>
     </div>
     <div class="exam-prompt">${exT(q.prompt)}</div>
     <div id="exam-choices">${order.map((oi) => `<button class="exam-choice" data-oi="${oi}">${exT(q.choices[oi])}</button>`).join("")}</div>
     <div id="exam-sol" class="exam-solution hidden"></div>
     <div class="exam-row"><span class="ex-muted" id="exam-score">Score: <b>0</b> / 0</span><button class="mode-btn primary hidden" id="exam-next" style="width:auto">Next →</button></div>
     <button class="report-btn" type="button" data-report-exam="1" title="Tell us if something is wrong with this question">⚑ Report this question</button>`;
  examBodyEl.querySelector('[data-report-exam]').addEventListener("click", () => reportQuestion({
    id: q.id, context: `${exState.id} / ${exState.subject}`, prompt: q.prompt.en,
  }));
  examBodyEl.querySelectorAll(".exam-choice").forEach((b) => b.addEventListener("click", () => examAnswer(parseInt(b.dataset.oi, 10), b)));
  examBodyEl.querySelector("#exam-next").addEventListener("click", () => {
    exState.idx++;
    (exState.idx >= exState.queue.length) ? renderExamSummary() : renderExamQuestion();
  });
}

function examAnswer(oi, btn) {
  if (exState.answered) return;
  exState.answered = true;
  const q = exState.queue[exState.idx];
  const correct = oi === q.answerIndex;
  exState.total++;
  examBodyEl.querySelectorAll(".exam-choice").forEach((b) => {
    b.disabled = true;
    const i = parseInt(b.dataset.oi, 10);
    if (i === q.answerIndex) b.classList.add("correct");
    else if (b === btn) b.classList.add("wrong");
  });
  if (correct) { exState.right++; if (exState.mode === "review") exMarkRight(q.id); }
  else exMarkWrong(q.id);
  examBodyEl.querySelector("#exam-score").innerHTML = `Score: <b>${exState.right}</b> / ${exState.total}`;
  const sol = examBodyEl.querySelector("#exam-sol");
  sol.innerHTML = `<div class="exam-sol-h">${correct ? "✅ Correct" : "❌ " + exT(q.choices[q.answerIndex]) + " is correct"}</div>${exT(q.solution)}`;
  sol.classList.remove("hidden");
  examBodyEl.querySelector("#exam-next").classList.remove("hidden");
}

function renderExamSummary() {
  const pct = exState.total ? Math.round(exState.right / exState.total * 100) : 0;
  const due = exReviewIds().length;
  examBodyEl.innerHTML =
    `<div class="exam-summary">
       <div class="exam-big">${exState.right} / ${exState.total}</div>
       <p class="ex-muted">${pct}% correct</p>
       ${due ? `<p>📒 <b>${due}</b> question${due > 1 ? "s" : ""} in your revision notebook.</p>` : `<p>🎉 Nothing to revise — clean run!</p>`}
       <div class="exam-modes">
         ${due ? `<button class="mode-btn primary" id="exam-rev">🔁 Revise my mistakes now <b class="ex-badge">${due}</b></button>` : ""}
         <button class="mode-btn" id="exam-again">← Back to ${EXAMS.find((e) => e.id === exState.id)?.label} subjects</button>
       </div>
     </div>`;
  const rev = examBodyEl.querySelector("#exam-rev");
  if (rev) rev.addEventListener("click", () => startExamSession("review"));
  examBodyEl.querySelector("#exam-again").addEventListener("click", () => openExam(exState.id));
}

document.getElementById("exam-back").addEventListener("click", () => {
  if (exState.returnClass) showSubjectPicker(exState.returnClass);
  else showClassPicker();
});

// ── continue button ──
document.getElementById("continue-btn").addEventListener("click", () => {
  const last = loadJSON("lastPlayed", () => null);
  if (last) startPlayFromContinue(last.classNum, last.subject);
});

// ── region (auto-detected from the user's location, never chosen) ──
const regionLabelEl = document.getElementById("region-label");

function showRegionLabel() {
  if (!regionLabelEl) return;
  if (region && region !== "all") {
    regionLabelEl.textContent = `📍 Local questions for ${getRegionLabel(region)}`;
    regionLabelEl.classList.remove("hidden");
  } else {
    regionLabelEl.classList.add("hidden");
  }
}

async function detectRegion() {
  // Reuse a recent detection so we don't hit the network on every visit.
  try {
    const cached = JSON.parse(localStorage.getItem(REGION_KEY) || "null");
    if (cached && cached.id && Date.now() - cached.ts < REGION_TTL) {
      region = cached.id;
      showRegionLabel();
      return;
    }
  } catch { /* ignore malformed cache */ }

  try {
    const res = await fetch(`${API_BASE}/api/detect-region`);
    if (res.ok) {
      const data = await res.json();
      region = data.region || "all";
      localStorage.setItem(REGION_KEY, JSON.stringify({ id: region, ts: Date.now() }));
    }
  } catch {
    region = "all"; // offline or backend unreachable → generic all-India content
  }
  showRegionLabel();
}
if (activeCountry().regions) detectRegion();

// ── curriculum tabs ──
currTabsEl.querySelectorAll(".curr-tab").forEach((tab) => {
  tab.classList.toggle("active", tab.dataset.curr === curriculum);
  tab.addEventListener("click", () => {
    curriculum = tab.dataset.curr;
    localStorage.setItem(CURR_KEY, curriculum);
    currTabsEl.querySelectorAll(".curr-tab").forEach((t) =>
      t.classList.toggle("active", t.dataset.curr === curriculum)
    );
  });
});

// ── about modal ──
aboutLink.addEventListener("click", () => aboutModal.classList.remove("hidden"));
aboutClose.addEventListener("click", () => aboutModal.classList.add("hidden"));
aboutModal.addEventListener("click", (e) => {
  if (e.target === aboutModal) aboutModal.classList.add("hidden");
});

// ── Escape closes overlays ──
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  aboutModal.classList.add("hidden");
  premiumModalEl.classList.add("hidden");
  if (guestMode || currentUser) authModalEl.classList.add("hidden");
});

// ── back buttons ──
backToClassBtn.addEventListener("click", showClassPicker);
backToSubjectsBtn.addEventListener("click", () => showSubjectPicker(currentClass));

// ── sound toggle (gates auto-narration + effects; repeat stays available) ──
const soundToggleEl = document.getElementById("sound-toggle");
function renderSoundToggle() {
  soundToggleEl.textContent = soundOn ? "🔊" : "🔇";
  soundToggleEl.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
  soundToggleEl.setAttribute("aria-pressed", String(soundOn));
}
renderSoundToggle();
soundToggleEl.addEventListener("click", () => {
  soundOn = !soundOn;
  localStorage.setItem(SOUND_KEY, soundOn ? "1" : "0");
  renderSoundToggle();
  if (soundOn) {
    unlockSpeech();       // allow narration to play later this session
    playToggleBlip();     // immediate audible confirmation the switch worked
    // if a question is on screen, read it now so the effect is obvious
    if (currentQuestion) speakPrompt(currentQuestion, true);
  } else {
    window.speechSynthesis?.cancel();
  }
});

// Unlock audio + speech on the very first tap anywhere, so chimes and narration
// are allowed to play during the session (browsers gate both behind a gesture).
document.addEventListener("pointerdown", () => {
  unlockAudio();
  unlockSpeech();
}, { once: true });

// ── repeat audio ──
repeatAudioBtn.addEventListener("click", () => {
  // explicit request: speak even when the sound toggle is off
  if (currentQuestion) speakPrompt(currentQuestion, true);
});

// ── navigation ──
function showClassPicker() {
  clearTimeout(advanceTimer);           // leaving mid-session: no ghost next question
  window.speechSynthesis?.cancel();
  recordAbandonedScreenTime();
  document.body.classList.remove("focus-mode");
  window.scrollTo(0, 0);
  classPickerEl.classList.remove("hidden");
  subjectPickerEl.classList.add("hidden");
  playScreenEl.classList.add("hidden");
  sessionCompleteEl.classList.add("hidden");
  profileScreenEl.classList.add("hidden");
  examScreenEl.classList.add("hidden");
  streakDisplay.classList.add("hidden");
  updateWelcomeBanner();
}

document.getElementById("topbar-brand").addEventListener("click", showClassPicker);

// A student who leaves mid-session still spent that time learning — count it.
// (Session completion records and nulls sessionStartedAt itself, so this can
// never double-count.)
function recordAbandonedScreenTime() {
  if (sessionStartedAt && !playScreenEl.classList.contains("hidden")) {
    recordScreenTime(Date.now() - sessionStartedAt);
    sessionStartedAt = null;
  }
}

// ── classic-mode mistake review ──
// Wrong answers land in a per-class/subject queue (localStorage only; never
// synced — it's a practice aid, not a report card). Answering the same
// question correctly later — in review or any normal session — clears it.
const MISTAKES_KEY = "ecplay_mistakes";
const MISTAKES_CAP = 40; // per class+subject, oldest evicted first
const loadMistakes = () => { try { return JSON.parse(localStorage.getItem(MISTAKES_KEY) || "{}"); } catch { return {}; } };
const saveMistakes = (m) => localStorage.setItem(MISTAKES_KEY, JSON.stringify(m));
function recordMistake(cls, subj, qid) {
  const m = loadMistakes(); const k = `${cls}|${subj}`;
  const bucket = m[k] || {};
  bucket[qid] = { misses: (bucket[qid]?.misses || 0) + 1, last: Date.now() };
  const ids = Object.keys(bucket);
  if (ids.length > MISTAKES_CAP) {
    ids.sort((a, b) => bucket[a].last - bucket[b].last)
      .slice(0, ids.length - MISTAKES_CAP)
      .forEach((id) => delete bucket[id]);
  }
  m[k] = bucket; saveMistakes(m);
}
function clearMistake(cls, subj, qid) {
  const m = loadMistakes(); const k = `${cls}|${subj}`;
  if (!m[k]?.[qid]) return false;
  delete m[k][qid];
  if (!Object.keys(m[k]).length) delete m[k];
  saveMistakes(m);
  return true;
}
function classMistakes(cls) {
  const m = loadMistakes(); const out = [];
  for (const k of Object.keys(m)) {
    const [c, subj] = k.split("|");
    if (+c !== cls) continue;
    for (const qid of Object.keys(m[k])) out.push({ subj, qid });
  }
  return out;
}

let reviewQueue = null; // non-null while a review session is running

async function startReview(classNum) {
  const entries = classMistakes(classNum);
  if (!entries.length) return;
  const bySubj = {};
  entries.forEach(({ subj, qid }) => (bySubj[subj] = bySubj[subj] || []).push(qid));
  let qs = [];
  for (const subj of Object.keys(bySubj)) {
    const got = await getQuestionsByIds(classNum, subj, bySubj[subj], region);
    qs.push(...got.map((q) => ({ ...q, _subj: subj })));
  }
  if (!qs.length) return;
  qs = exShuffle(qs).slice(0, SESSION_TOTAL);

  currentClass   = classNum;
  currentSubject = qs[0]._subj;
  reviewQueue    = qs;
  playBadgeEl.textContent = `${gradeName(classNum)} · 🔁 Review`;

  sessionCount     = 0;
  sessionCorrect   = 0;
  sessionFixed     = 0;
  sessionSeenIds   = new Set();
  sessionScore     = 0;
  sessionCombo     = 0;
  sessionHearts    = 3;
  sessionAnswers   = [];
  sessionStartedAt = Date.now();
  renderHUD();

  document.body.classList.add("focus-mode");
  classPickerEl.classList.add("hidden");
  subjectPickerEl.classList.add("hidden");
  sessionCompleteEl.classList.add("hidden");
  playScreenEl.classList.remove("hidden");
  streakDisplay.classList.remove("hidden");
  await loadNextQuestion();
}

function showSubjectPicker(classNum) {
  clearTimeout(advanceTimer);
  window.speechSynthesis?.cancel();
  recordAbandonedScreenTime();
  document.body.classList.remove("focus-mode");
  window.scrollTo(0, 0);
  reviewQueue = null;
  currentClass = classNum;
  const subjects = getSubjectsForClass(classNum);

  classBadgeEl.textContent = gradeName(classNum);
  subjectGridEl.innerHTML = "";
  subjects.forEach(({ id, label, emoji }) => {
    const btn = document.createElement("button");
    btn.className = "subject-btn";
    btn.innerHTML = `<span class="subject-emoji">${emoji}</span>${label}`;
    btn.addEventListener("click", () => startPlay(id));
    subjectGridEl.appendChild(btn);
  });

  // Board-exam revision lives inside its class, alongside the subjects.
  const boardExamId = BOARD_EXAM_BY_CLASS[classNum];
  if (boardExamId) {
    const btn = document.createElement("button");
    btn.className = "subject-btn board-subject-btn";
    btn.innerHTML = `<span class="subject-emoji">🎓</span>Board Exam PYQs`;
    btn.addEventListener("click", () => openExam(boardExamId, classNum));
    subjectGridEl.appendChild(btn);
  }

  // Mistake review appears once there's a real queue (≥3) — a single slip
  // shouldn't follow a student around.
  const mistakes = classMistakes(classNum);
  if (mistakes.length >= 3) {
    const btn = document.createElement("button");
    btn.className = "subject-btn review-subject-btn";
    btn.innerHTML = `<span class="subject-emoji">🔁</span>Practice my mistakes <span class="review-count">${mistakes.length}</span>`;
    btn.addEventListener("click", () => startReview(classNum));
    subjectGridEl.appendChild(btn);
  }

  classPickerEl.classList.add("hidden");
  subjectPickerEl.classList.remove("hidden");
  playScreenEl.classList.add("hidden");
}

async function startPlay(subject) {
  reviewQueue    = null;
  currentSubject = subject;
  const subjects = getSubjectsForClass(currentClass);
  const meta = subjects.find((s) => s.id === subject);
  playBadgeEl.textContent = `${gradeName(currentClass)} · ${meta?.label ?? subject}`;
  localStorage.setItem("lastPlayed", JSON.stringify({ classNum: currentClass, subject }));

  sessionCount     = 0;
  sessionCorrect   = 0;
  sessionFixed     = 0;
  sessionSeenIds   = new Set();
  sessionScore     = 0;
  sessionCombo     = 0;
  sessionHearts    = 3;
  sessionAnswers   = [];
  sessionStartedAt = Date.now();
  renderHUD();
  track("start", { c: currentClass, s: subject, r: recencyBucket(loadStats()) });

  document.body.classList.add("focus-mode");
  subjectPickerEl.classList.add("hidden");
  sessionCompleteEl.classList.add("hidden");
  playScreenEl.classList.remove("hidden");
  streakDisplay.classList.remove("hidden");
  await loadNextQuestion();
}

// ── question loop ──
async function loadNextQuestion() {
  feedbackEl.textContent = "";
  feedbackEl.className   = "feedback";
  questionPrompt.textContent = "…";
  choicesEl.innerHTML = "";

  // Review session: serve straight from the mistake queue.
  if (reviewQueue) {
    if (!reviewQueue.length) { showSessionComplete(); return; }
    currentQuestion = reviewQueue.shift();
    if (currentQuestion._subj) currentSubject = currentQuestion._subj;
    sessionSeenIds.add(currentQuestion.id);
    renderQuestion(currentQuestion);
    questionStartedAt = Date.now();
    return;
  }

  const key        = adaptiveKey(currentClass, currentSubject);
  const difficulty = getDifficulty(adaptiveState, key, 1);

  const getToken = (currentUser && isPremiumCached())
    ? () => currentUser.getIdToken()
    : null;

  try {
    currentQuestion = await getNextQuestion(
      currentClass, currentSubject, curriculum, difficulty, sessionSeenIds, getToken, region
    );
    sessionSeenIds.add(currentQuestion.id);
  } catch (err) {
    questionPrompt.textContent =
      "⚠️ Connect to the internet to load questions for this class and subject.";
    console.error(err);
    return;
  }

  renderQuestion(currentQuestion);
  questionStartedAt = Date.now();
}

let displayOrder = []; // shuffled original-index per button position

function renderQuestion(question) {
  questionVisual.textContent = question.visual;
  questionPrompt.textContent = question.prompt[lang] || question.prompt.en;
  // "auto" lets each line pick its own direction, so Arabic and Urdu read right
  // to left (question mark included) while English answers stay left to right.
  questionPrompt.dir = "auto";
  choicesEl.innerHTML = "";

  // Shuffle choice order at render time so the correct answer's position
  // is unpredictable even for AI-generated batches.
  displayOrder = question.choices.map((_, i) => i);
  for (let i = displayOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [displayOrder[i], displayOrder[j]] = [displayOrder[j], displayOrder[i]];
  }

  const labels = displayOrder.map(
    (i) => question.choices[i][lang] || question.choices[i].en
  );
  // sentence-length answers stack full-width instead of cramping into columns
  choicesEl.classList.toggle("choices-long", labels.some((l) => l.length > 24));

  displayOrder.forEach((origIndex, pos) => {
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.dir = "auto";
    btn.textContent = labels[pos];
    btn.addEventListener("click", () => handleAnswer(origIndex, btn));
    choicesEl.appendChild(btn);
  });

  speakPrompt(question);
}

function speakPrompt(question, force = false) {
  if (!soundOn && !force) return;
  playAudio({
    id:   question.audioId || question.id,
    lang,
    text: question.prompt[lang] || question.prompt.en,
  });
}

function handleAnswer(selectedIndex, selectedBtn) {
  const correct   = selectedIndex === currentQuestion.answerIndex;
  const elapsedMs = Date.now() - questionStartedAt;
  const key       = adaptiveKey(currentClass, currentSubject);

  const btns = [...choicesEl.children];
  btns.forEach((btn, pos) => {
    btn.disabled = true;
    const origIndex = displayOrder[pos];
    if (origIndex === currentQuestion.answerIndex) btn.classList.add("correct");
    else if (origIndex === selectedIndex)          btn.classList.add("wrong");
  });

  feedbackEl.textContent = correct ? pickPraise() : t("tryAgain");
  feedbackEl.classList.toggle("correct", correct);
  feedbackEl.classList.toggle("wrong",   !correct);

  // ── game logic ──
  sessionCount = Math.min(sessionCount + 1, SESSION_TOTAL);
  sessionAnswers.push(correct);
  if (correct) {
    sessionCorrect++;
    sessionCombo++;
    const multiplier = sessionCombo >= 6 ? 4 : sessionCombo >= 4 ? 3 : sessionCombo >= 2 ? 2 : 1;
    const points     = 100 * multiplier;
    sessionScore    += points;
    flyScore(points, selectedBtn);
    sparkleAnswer(selectedBtn);
    if (sessionCombo >= 2) showComboBanner(multiplier);
  } else {
    sessionCombo  = 0;
    sessionHearts = Math.max(0, sessionHearts - 1);
  }
  renderHUD();

  const stats = recordResult(key, correct);
  streakCountEl.textContent = stats.streak;
  recordAnswer({ correct, subject: currentSubject });
  track("answer", { c: currentClass, s: currentSubject, ok: correct ? 1 : 0 });
  syncProgress();

  mascotPlay.classList.remove("celebrate", "oops");
  if (correct) {
    burstConfetti();
    if (soundOn) playCorrectChime();
    mascotPlay.classList.add("celebrate");
  } else {
    if (soundOn) playWrongBuzz();
    mascotPlay.classList.add("oops");
  }

  recordAttempt(adaptiveState, key, { correct, ms: elapsedMs, startingDifficulty: 1 });
  saveAdaptiveState();

  // Mistake queue: wrong answers enter it; a correct answer to the same
  // question — here or in a review session — clears it.
  if (correct) { if (clearMistake(currentClass, currentSubject, currentQuestion.id)) sessionFixed++; }
  else         recordMistake(currentClass, currentSubject, currentQuestion.id);

  if (sessionCount >= SESSION_TOTAL || (reviewQueue && !reviewQueue.length)) {
    // Completion always fires — it saves the high score and shows the
    // (exclusive) score screen even if the student taps away meanwhile.
    setTimeout(showSessionComplete, 1400);
  } else {
    advanceTimer = setTimeout(loadNextQuestion, 1400);
  }
}

// ── Session Complete ──
function showSessionComplete() {
  track("complete", { c: currentClass, s: currentSubject });
  const wasReview = !!reviewQueue;
  reviewQueue = null;
  document.body.classList.remove("focus-mode");
  window.speechSynthesis?.cancel();

  if (sessionStartedAt) {
    recordScreenTime(Date.now() - sessionStartedAt);
    sessionStartedAt = null;
  }

  // Exclusive screen: the student may have tapped home/back during the
  // 1.4 s celebration delay — hide everything else so the score is never
  // stacked below another screen.
  classPickerEl.classList.add("hidden");
  subjectPickerEl.classList.add("hidden");
  profileScreenEl.classList.add("hidden");
  playScreenEl.classList.add("hidden");
  sessionCompleteEl.classList.remove("hidden");
  window.scrollTo(0, 0);
  updateWelcomeBanner();

  // Stars: 3 = ≥80% right, 2 = ≥50%, 1 = below. A share of what was
  // answered, so a short mistake-review set can earn its 3 stars too.
  const answered = Math.max(sessionCount, sessionCorrect, 1);
  const ratio    = sessionCorrect / answered;
  const stars    = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
  const titles = { 3: "Brilliant! 🏆", 2: "Well done! 🎉", 1: "Keep going! 💪" };
  if (completeTitleEl) completeTitleEl.textContent = titles[stars];
  // Lead with what the student gained, not only the raw score: mistakes
  // fixed are real learning; misses are framed as saved for practice.
  const missed   = answered - sessionCorrect;
  completeScoreEl.textContent = `${sessionCorrect} of ${answered} right`;
  const learnedEl = document.getElementById("complete-learned");
  if (learnedEl) {
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    learnedEl.textContent =
      sessionFixed > 0 ? `🧠 You learned ${plural(sessionFixed, "new thing")}: earlier mistakes you now get right!`
      : missed === 0   ? "✨ Every answer right. Wonderful!"
      : `🌱 ${plural(missed, "question")} saved to practise next. That's how learning grows.`;
  }
  const mascotEl = document.getElementById("complete-mascot");
  if (mascotEl) {
    mascotEl.classList.toggle("hidden", stars !== 3);
    if (stars === 3) { mascotEl.style.animation = "none"; void mascotEl.offsetWidth; mascotEl.style.animation = ""; }
  }

  // High score per class+subject (review sessions mix subjects, so they
  // don't compete for a subject's high score)
  const hsKey  = `ecplay_hs_${currentClass}_${currentSubject}`;
  const prevHs = parseInt(localStorage.getItem(hsKey) || "0");
  const isNew  = !wasReview && sessionScore > prevHs;
  if (isNew) localStorage.setItem(hsKey, sessionScore);
  if (newRecordBadgeEl) newRecordBadgeEl.classList.toggle("hidden", !isNew);

  maybeOfferNameAsk();

  // Offer mistake review when a real queue exists — the kindest moment to
  // offer it is right after a session, while the misses are fresh.
  const reviewBtn = document.getElementById("review-mistakes-btn");
  if (reviewBtn) {
    const n = classMistakes(currentClass).length;
    reviewBtn.classList.toggle("hidden", n < 3);
    reviewBtn.textContent = `🔁 Practice my mistakes (${n})`;
  }
  lastSessionStars  = stars;
  lastSessionRecord = isNew;

  // Streak milestone celebration — the share moment that works
  const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
  const sNow = loadStats();
  const milestoneStrip = document.getElementById("milestone-strip");
  const hitMilestone = MILESTONES.includes(sNow.dayStreak)
    && localStorage.getItem("ecplay_milestone_done") !== String(sNow.dayStreak);
  if (hitMilestone) {
    document.getElementById("milestone-text").textContent = `🔥 ${sNow.dayStreak}-day streak!`;
    localStorage.setItem("ecplay_milestone_done", String(sNow.dayStreak));
  }
  milestoneStrip.classList.toggle("hidden", !hitMilestone);

  // Animate in order: confetti → stars → score count-up → badge
  launchEndConfetti();
  animateStars(stars);
  setTimeout(() => countUpScore(sessionScore), 400);

  // EC Play is fully free: no upsell is ever shown to students. The strip and
  // checkout stay in the codebase behind PAYMENTS_ENABLED, switched off.
  upgradeStripEl.classList.add("hidden");
  if (PAYMENTS_ENABLED) {
    const UPSELL_KEY = "ecplay_upsell_last";
    const lastUpsell = parseInt(localStorage.getItem(UPSELL_KEY) || "0");
    const showUpsell = !isPremiumCached()
      && sessionCorrect >= 5
      && Date.now() - lastUpsell > 24 * 60 * 60 * 1000;
    if (showUpsell) localStorage.setItem(UPSELL_KEY, Date.now());
    upgradeStripEl.classList.toggle("hidden", !showUpsell);
  }
}

// ── Social Share ──
async function shareContent(text) {
  const url = "https://educerelator.com";
  if (navigator.share) {
    try { await navigator.share({ title: "EC Play", text, url }); return; } catch { /* cancelled */ }
  }
  // Fallback: WhatsApp
  window.open(`https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`, "_blank", "noopener");
}

// ── Share cards (image-first, Duolingo-style) ──
async function shareSessionCard() {
  const s   = loadStats();
  const pct = s.totalAnswered > 0 ? Math.round(s.totalCorrect / s.totalAnswered * 100) : 0;
  const canvas = await drawSessionCard({
    score:      sessionScore,
    correct:    sessionCorrect,
    total:      SESSION_TOTAL,
    stars:      lastSessionStars,
    badgeLabel: playBadgeEl.textContent,
    streak:     effectiveDayStreak(s),
    accuracy:   pct,
    newRecord:  lastSessionRecord,
  });
  await shareCard(canvas,
    `I scored ${sessionScore.toLocaleString()} pts (${sessionCorrect}/${SESSION_TOTAL}) on EC Play! 🎯 Can you beat me?`,
    "ecplay-score.png");
}

async function shareStreakCard() {
  const s = loadStats();
  const streakNow = effectiveDayStreak(s);
  if (streakNow === 0) {
    alert("Play one session today to light your streak 🔥 — then share it!");
    return;
  }
  const canvas = await drawStreakCard({ streak: streakNow });
  await shareCard(canvas,
    `🔥 ${streakNow}-day learning streak on EC Play! Learning every single day.`,
    "ecplay-streak.png");
}

async function shareReportCard() {
  const s   = loadStats();
  const pct = s.totalAnswered > 0 ? Math.round(s.totalCorrect / s.totalAnswered * 100) : 0;
  const canvas = await drawReportCard({
    totalAnswered: s.totalAnswered || 0,
    accuracy:      pct,
    dayStreak:     effectiveDayStreak(s),
    longestStreak: s.longestDayStreak || 0,
  });
  await shareCard(canvas,
    `My EC Play report card 📋 ${s.totalAnswered} questions · ${pct}% accuracy · ${effectiveDayStreak(s)}-day streak!`,
    "ecplay-report-card.png");
}

function shareApp() {
  shareContent(
    `🌟 EC Play — adaptive learning games for Indian students, Class 1–12!\n` +
    `Questions in 13 languages · Free to play →`
  );
}

document.getElementById("share-score-btn").addEventListener("click", shareSessionCard);
document.getElementById("milestone-share").addEventListener("click", shareStreakCard);
// Streak sharing is first-class: from the home chip and the profile, any day.
document.getElementById("home-streak-chip").addEventListener("click", shareStreakCard);
document.getElementById("profile-share-streak").addEventListener("click", shareStreakCard);

// ── Profile Screen ──
function openProfileScreen() {
  // Remember which screen was active
  profilePrevScreen = [classPickerEl, subjectPickerEl, playScreenEl, sessionCompleteEl]
    .find(el => !el.classList.contains("hidden")) || classPickerEl;
  profilePrevScreen.classList.add("hidden");
  profileScreenEl.classList.remove("hidden");
  renderProfileScreen();
}

function closeProfileScreen() {
  profileScreenEl.classList.add("hidden");
  (profilePrevScreen || classPickerEl).classList.remove("hidden");
}

// Premium status / upgrade option shown inside the account (profile) screen.
function renderProfilePremium() {
  const el = document.getElementById("profile-premium");
  if (!el) return;
  if (!PAYMENTS_ENABLED) {
    // EC Play is fully free: nothing to show here.
    el.innerHTML = "";
    return;
  }
  const info = getPremiumInfo();
  const active = info && info.premium && info.expiresAt > Date.now();
  if (active) {
    const dateStr = new Date(info.expiresAt).toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric",
    });
    el.innerHTML =
      `<div class="premium-active-card">` +
        `<span class="premium-card-icon">⚡</span>` +
        `<div class="premium-card-text">` +
          `<strong>Premium is active</strong>` +
          `<p>Fresh AI questions unlocked · valid till ${dateStr}</p>` +
        `</div>` +
      `</div>`;
  } else {
    el.innerHTML =
      `<div class="premium-offer-card">` +
        `<span class="premium-card-icon">⚡</span>` +
        `<div class="premium-card-text">` +
          `<strong>Go Premium</strong>` +
          `<p>Fresh AI-generated questions every day, tuned to your level.</p>` +
        `</div>` +
        `<button id="profile-upgrade-btn" class="btn-upgrade">Upgrade · ${PRICES.monthly}/mo</button>` +
      `</div>`;
    const btn = document.getElementById("profile-upgrade-btn");
    if (btn) btn.addEventListener("click", openPremiumModal);
  }
}

function renderProfileScreen() {
  if (!currentUser) return;
  const name = currentUser.displayName || currentUser.email.split("@")[0];
  const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

  document.getElementById("profile-avatar-lg").textContent   = initials;
  document.getElementById("profile-fullname").textContent    = name;
  document.getElementById("profile-useremail").textContent   = currentUser.email || "";

  renderProfilePremium();
  // Refresh premium status from the server, then re-render if it changed.
  if (PAYMENTS_ENABLED) checkPremium(currentUser).then(() => renderProfilePremium()).catch(() => {});

  // Streaks and volume lead; accuracy is demoted to a small row below —
  // the founder wants students encouraged to play and try, not graded.
  const s   = loadStats();
  const pct = s.totalAnswered > 0 ? Math.round(s.totalCorrect / s.totalAnswered * 100) : 0;
  document.getElementById("stat-day-streak").textContent  = effectiveDayStreak(s);
  document.getElementById("stat-total-q").textContent     = s.totalAnswered || 0;
  document.getElementById("stat-best-streak").textContent = s.longestDayStreak || 0;
  document.getElementById("stat-screen-time").textContent = formatDuration(s.screenTimeMs || 0);
  document.getElementById("stat-accuracy").textContent    = s.totalAnswered > 0 ? `${pct}%` : "—";

  // 7-day calendar
  const calEl = document.getElementById("profile-calendar");
  calEl.innerHTML = "";
  getLast7Days().forEach(({ dayName, answered }) => {
    const div = document.createElement("div");
    div.className = "cal-day";
    div.innerHTML =
      `<div class="cal-dot ${answered > 0 ? "played" : "empty"}">${answered > 0 ? "✓" : ""}</div>` +
      `<div class="cal-day-name">${dayName}</div>`;
    calEl.appendChild(div);
  });

  // Subject breakdown
  const subEl = document.getElementById("profile-subjects");
  subEl.innerHTML = "";
  const subjects = Object.entries(s.subjectStats || {})
    .sort((a, b) => b[1].answered - a[1].answered)
    .slice(0, 6);
  if (subjects.length === 0) {
    subEl.innerHTML = `<p style="color:rgba(255,255,255,0.7);font-size:0.9rem;text-align:center">Play a few sessions to see your breakdown!</p>`;
  } else {
    subjects.forEach(([subj, data]) => {
      const acc = data.answered > 0 ? Math.round(data.correct / data.answered * 100) : 0;
      const label = subj.replace(/-/g, " ");
      const row = document.createElement("div");
      row.className = "subject-bar-row";
      row.innerHTML =
        `<span class="subject-bar-label">${label}</span>` +
        `<div class="subject-bar-track"><div class="subject-bar-fill" style="width:${acc}%"></div></div>` +
        `<span class="subject-bar-pct">${acc}%</span>` +
        `<span class="subject-bar-count">${data.answered}q</span>`;
      subEl.appendChild(row);
    });
  }
}

userAvatarBtn.addEventListener("click", openProfileScreen);
backFromProfile.addEventListener("click", closeProfileScreen);
document.getElementById("profile-share-score").addEventListener("click", shareReportCard);
document.getElementById("profile-share-app").addEventListener("click", shareApp);

playAgainBtn.addEventListener("click", () => startPlay(currentSubject));
newSubjectBtn.addEventListener("click", () => {
  sessionCompleteEl.classList.add("hidden");
  showSubjectPicker(currentClass);
});
upgradeFromSessionBtn.addEventListener("click", openPremiumModal);

// ── Premium Modal ──
function openPremiumModal() {
  if (!PAYMENTS_ENABLED) return; // payments paused until compliance + GST
  if (!currentUser) {
    authModalEl.classList.remove("hidden");
    return;
  }
  premiumModalEl.classList.remove("hidden");
}

premiumCloseBtn.addEventListener("click", () => premiumModalEl.classList.add("hidden"));

let selectedPlan = null;
document.querySelectorAll(".plan-card").forEach(card => {
  card.addEventListener("click", () => {
    document.querySelectorAll(".plan-card").forEach(c => c.classList.remove("selected"));
    card.classList.add("selected");
    selectedPlan = card.dataset.plan;
    checkoutBtn.textContent = selectedPlan === "yearly"
      ? `Pay ${PRICES.yearly} / year`
      : `Pay ${PRICES.monthly} / month`;
    checkoutBtn.disabled = false;
  });
});

checkoutBtn.addEventListener("click", async () => {
  if (!selectedPlan || !currentUser) return;
  checkoutBtn.disabled = true;
  checkoutBtn.textContent = "Opening checkout…";
  await openRazorpayCheckout(currentUser, selectedPlan, () => {
    premiumModalEl.classList.add("hidden");
    upgradeStripEl.classList.add("hidden");
    alert("Welcome to EC Play Premium! 🎉 Fresh AI questions are now unlocked for you.");
  });
  checkoutBtn.disabled = false;
  checkoutBtn.textContent = selectedPlan === "yearly" ? `Pay ${PRICES.yearly} / year` : `Pay ${PRICES.monthly} / month`;
});

function burstConfetti() {
  for (let i = 0; i < 14; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.textContent = CONFETTI_EMOJI[Math.floor(Math.random() * CONFETTI_EMOJI.length)];
    const angle = Math.random() * Math.PI * 2;
    const dist  = 80 + Math.random() * 100;
    piece.style.setProperty("--dx",  `${Math.cos(angle) * dist}px`);
    piece.style.setProperty("--dy",  `${Math.sin(angle) * dist}px`);
    piece.style.setProperty("--rot", `${(Math.random() - 0.5) * 360}deg`);
    confettiLayer.appendChild(piece);
    piece.addEventListener("animationend", () => piece.remove());
  }
}
