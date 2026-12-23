"use strict";
/* مصريين في السويد — النسخة العامة (v20: تحديثات لحظية)
   وضعين للتشغيل:
   1) مربوط بـSupabase (بعد وضع القيم الحقيقية في config.js):
      دخول بجوجل/فيسبوك وبيانات كل عضو مربوطة بحسابه.
   2) معاينة محلية (طالما الإعدادات placeholders):
      الواجهة كاملة للتجربة، والبيانات على الجهاز بس، والبداية فاضية. */

const CFG = window.APP_CONFIG || {};
const CONFIGURED = CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes("PLACEHOLDER")
  && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.includes("PLACEHOLDER");

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* محتوى الأعضاء (أسماء مجموعات وأشخاص ومنشورات ورسايل): يظهر زي ما اتكتب
   في أي لغة واجهة، من غير ترجمة ولا لخبطة اتجاه */
const uesc = (s) => `<bdi class="ucontent" data-no-i18n>${esc(s)}</bdi>`;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const nowISO = () => new Date().toISOString();
const fmtDate = (iso) => iso ? new Date(iso).toLocaleString(window.MSRYYN_I18N ? MSRYYN_I18N.locale() : "ar-EG", { dateStyle: "medium", timeStyle: "short" }) : "";
const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString(window.MSRYYN_I18N ? MSRYYN_I18N.locale() : "ar-EG", { hour: "numeric", minute: "2-digit" }) : "";

const NEWS_KINDS = {
  wedding: "💍 فرح", success: "🎓 نجاح", condolence: "🕊️ عزاء",
  newborn: "👶 مولود", gathering: "🎉 تجمع", news: "📰 خبر", other: "📌 إعلان"
};
const SERVICE_CATS = {
  translation: "ترجمة", ride: "توصيلة", work: "شغل", housing: "سكن",
  lessons: "دروس", repair: "تصليح", food: "أكل", paperwork: "ورق ومعاملات", other: "حاجة تانية"
};
const EMOJIS = ["😂","❤️","👍","🙏","😍","😢","🎉","👏","🔥","😮","🤲","🌹","☕","🇪🇬","💪","😴","🤔","👌","💯","🥳"];
const STICKERS = ["السلام عليكم 👋","ألف مبروك 🎉","البقاء لله 🕊️","قهوة؟ ☕","وحشتونا ❤️","ربنا يخليك 🙏","تمام كده 👍","يا هلا بيك 🌹","عيد سعيد 🌙","بالهنا والشفا 🍽️"];
const GIFS = [
  { e: "🎉", label: "احتفال" }, { e: "👏", label: "تصفيق" }, { e: "😂", label: "ضحك" },
  { e: "❤️", label: "حب" }, { e: "🙏", label: "دعاء" }, { e: "☕", label: "قهوة" },
  { e: "🌹", label: "ورد" }, { e: "🇪🇬", label: "مصر" }
];
const SEED_GROUPS = [
  ["الوفاة والعزاء", "إعلانات الوفاة والعزاء ومواعيد الجنازة والدفن", "🕊️"],
  ["الزواج والخطوبة", "أخبار الخطوبة والزواج والتهاني", "💍"],
  ["الأفراح والمناسبات", "أفراح ومناسبات الجالية والدعوات", "🎉"],
  ["الأخبار", "أخبار المصريين في السويد والجالية", "📰"],
  ["النجاح والتخرج", "نجاح وتخرج وإنجازات ولادنا وبناتنا", "🎓"],
  ["المواليد", "مواليد جدد وتهاني", "👶"],
  ["الشغل والفرص", "فرص شغل ومساعدة في البحث عن عمل", "💼"],
  ["السكن", "سكن وتبادل معلومات عن المناطق", "🏠"],
  ["الرياضة والتجمعات", "كورة وتجمعات ونشاطات", "⚽"],
  ["أسئلة ومساعدة", "اسأل وساعد غيرك في أي حاجة", "🤝"]
];

let sb = null;               // عميل Supabase
let enteredSupabase = false;  // دخلنا بجلسة حقيقية ولا لسه
let mode = null;             // 'supabase' | 'preview'
let me = null;               // {id, name, photo, email}
const ADMIN_EMAIL = "miro@outlook.ie";
const isAdmin = () => mode === "supabase" && !!me && (me.is_admin === true || (me.email || "").toLowerCase() === ADMIN_EMAIL);
/* الأدمن الرئيسي ميرو وحده يرقّي وينزّل مساعدين الأدمن */
const isMainAdmin = () => mode === "supabase" && !!me && (me.email || "").toLowerCase() === ADMIN_EMAIL;
const isModerator = () => mode === "supabase" && !!me && me.is_moderator === true && !isAdmin();
const canModerate = () => isAdmin() || isModerator();
const roleBadge = (p) => !p ? "" : (p.is_admin ? ' <span class="tag tag-gold">🛡️ أدمن</span>'
  : (p.is_moderator ? ' <span class="tag">🛡️ مساعد أدمن</span>' : ""));
/* حالة الحساب: active / frozen / banned / closed / hidden — الأدمن الرئيسي وحده يغيّرها.
   المخفي: محظور فعلياً ومخفي عن الجميع، والأدمن الرئيسي وحده يشوفه بعلامة «مخفي». */
const accountStatus = (prof) => (prof && prof.account_status) || "active";
const statusBadge = (prof) => {
  const st = accountStatus(prof);
  if (st === "hidden") return isMainAdmin() ? ' <span class="tag tag-hidden">🙈 مخفي</span>' : "";
  return ({ frozen: ' <span class="tag tag-red">🧊 مجمد</span>',
    banned: ' <span class="tag tag-red">🚫 محظور</span>',
    closed: ' <span class="tag tag-red">🔒 حساب مقفول</span>' }[st] || "");
};
const isHiddenProfile = (prof) => accountStatus(prof) === "hidden";
const myStatus = () => (me && me.account_status) || "active";
const statusMessage = () => ({ frozen: "حسابك مجمد مؤقتاً من إدارة البرنامج، فمش هتقدر تنشر أو تعلّق أو تبعت رسايل دلوقتي. تقدر تتصفح بس، ولو شايف إن ده غلط تواصل مع الإدارة.",
  banned: "حسابك محظور من إدارة البرنامج عشان مخالفة التعليمات، فمش هتقدر تنشر أو تعلّق أو تبعت رسايل. تقدر تتصفح بس، ولو شايف إن ده غلط تواصل مع الإدارة.",
  closed: "حسابك مقفول من إدارة البرنامج، فمش هتقدر تنشر أو تعلّق أو تبعت رسايل. لو شايف إن ده غلط تواصل مع الإدارة.",
  hidden: "حسابك محظور من إدارة البرنامج، فمش هتقدر تنشر أو تعلّق أو تبعت رسايل. لو شايف إن ده غلط تواصل مع الإدارة." }[myStatus()] || "");
let view = { name: "home", params: {} };
let navStack = [];        // الشاشات السابقة، عشان زرار الرجوع يرجع خطوة لورا
let redoStack = [];       // شاشات رجعنا منها، لزرار التقدم في المتصفح
let historyIndex = 0;     // ترتيب خطوة المتصفح الحالية (لتمييز الرجوع من التقدم)
let modalHistoryEntry = false; // النافذة المفتوحة ليها خطوة في تاريخ المتصفح
let openSecretConvId = null;   // المحادثة السرية المفتوحة دلوقتي (للتحديث اللحظي)
let livePending = false;       // تحديث لحظي مستني قفل نافذة مفتوحة
let data = emptyData();

function emptyData() {
  return {
    profiles: [], photos: [], families: [], familyMembers: [],
    groups: [], groupMembers: [], posts: [], comments: [],
    reactions: [], rsvps: [], chat: [], dms: [], services: [],
    notifications: [], matchAds: [], matchPhotos: [], matchConvs: [], matchMsgs: []
  };
}

/* ---------- التخزين المحلي (وضع المعاينة) ---------- */
const LS_KEY = "msryyn-preview-v1";
function saveLocal() {
  if (mode !== "preview") return;
  try { localStorage.setItem(LS_KEY, JSON.stringify({ me, data })); } catch (e) { /* مساحة ممتلئة بسبب الصور */ }
}
function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) { const parsed = JSON.parse(raw); me = parsed.me; data = Object.assign(emptyData(), parsed.data); return true; }
  } catch (e) { /* تجاهل */ }
  return false;
}
function seedPreview() {
  data = emptyData();
  data.groups = SEED_GROUPS.map(([name, description, icon]) => ({ id: uid(), name, description, icon, created_by: null }));
  me = { id: uid(), name: "", photo: null };
  data.profiles = [{ id: me.id, display_name: "", photo_url: null, age: null, height_cm: null, city: "", origin_city: "", job: "", bio: "", address: "", phone: "", whatsapp: "", show_address: false, show_phone: false, show_whatsapp: false }];
}

/* ---------- أدوات واجهة ---------- */
// رسايل خطأ بالمصري البسيط بدل الرسايل التقنية
function friendlyError(error) {
  const msg = String((error && error.message) || error || "");
  if (/provider is not enabled|Unsupported provider/i.test(msg))
    return "طريقة الدخول دي لسه مش مفعّلة. جرّب الدخول بجوجل، أو استنى لما تتفعل.";
  if (/redirect/i.test(msg))
    return "الدخول وقف عشان إعداد رابط الرجوع لسه بيجهز. استنى دقايق وجرّب تاني.";
  if (/state parameter missing|bad_oauth|invalid_request/i.test(msg))
    return "رابط الدخول ده قديم أو اتفتح مرتين. افتح البرنامج من جديد ودوّس دخول مرة واحدة.";
  if (/network|fetch|Failed to fetch/i.test(msg))
    return "الاتصال بالإنترنت وقع. اتأكد من النت وجرّب تاني.";
  if (/duplicate|already exists|unique/i.test(msg))
    return "الحاجة دي موجودة أصلاً، فمش محتاجة تتضاف تاني.";
  if (/permission|row-level security|not authorized|42501/i.test(msg))
    return "معندكش صلاحية تعمل الخطوة دي. اتأكد إنك داخل بحسابك وجرّب تاني.";
  if (/bucket not found|nosuchbucket/i.test(msg))
    return "مخزن الصور لسه مش متفعل في البرنامج، فالصورة ما اترفعتش. دي خطوة إعداد من عندنا، مش غلطتك.";
  if (/jwt expired|invalid jwt|refresh token/i.test(msg))
    return "جلستك انتهت. سجّل دخولك تاني عشان تكمل.";
  if (/mime|invalid.*type|not supported/i.test(msg))
    return "نوع الصورة ده مش مدعوم. اختار صورة JPG أو PNG.";
  if (/bucket|storage/i.test(msg))
    return "معرفناش نرفع الصورة دلوقتي. اتأكد من النت وجرّب تاني.";
  if (/too large|payload/i.test(msg))
    return "الملف كبير قوي. اختار صورة أصغر من ٥ ميجا.";
  if (/access_denied|user denied|consent/i.test(msg))
    return "الدخول ما كملش عشان الموافقة اتلغت في صفحة جوجل. دوّس دخول بجوجل ووافق عشان تدخل.";
  if (/unable to exchange external code|exchange.*code|invalid_client|client secret/i.test(msg))
    return "جوجل وافق على دخولك، بس الربط بين البرنامج وجوجل وقف في آخر خطوة. دي مش غلطتك؛ جرّب مرة كمان، ولو فضلت كده قولي وأنا أراجع مفاتيح الربط.";
  if (/database error saving new user|error creating identity|unexpected_failure|server_error/i.test(msg))
    return "جوجل وافق على دخولك، بس إنشاء حسابك في البرنامج وقف من عندنا. دي مش غلطتك؛ جرّب مرة كمان، ولو فضلت كده قولي وأنا أصلحها من جوه.";
  if (/error getting user email|email.*not verified|no email/i.test(msg))
    return "جوجل ما بعتش إيميل حسابك للبرنامج، فالدخول وقف. جرّب حساب جوجل تاني إيميله مفعّل، أو قولي وأنا أراجع الإعدادات.";
  if (/code verifier|both auth code/i.test(msg))
    return "رابط الدخول اتفتح في متصفح غير اللي بدأت منه. افتح البرنامج هنا ودوّس دخول بجوجل من نفس المكان.";
  return "حصلت مشكلة ومكملتش الخطوة. جرّب تاني، ولو فضلت تحصل قولي عملت إيه بالظبط.";
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(t._timer); t._timer = setTimeout(() => { t.hidden = true; }, 3200);
}
// النشر والكتابة للمسجلين بس: الزائر والمعاينة يتصفحوا بس،
// وأي محاولة نشر ترجعهم لشاشة الدخول برسالة واضحة.
function requireAccount(what = "تنشر") {
  if (mode === "supabase" && me && me.id) {
    if (myStatus() !== "active" && !isMainAdmin()) { toast(statusMessage()); return false; }
    return true;
  }
  toast(`لازم تسجل دخولك بحسابك الأول عشان ${what}.`);
  exitToLogin();
  return false;
}
window.addEventListener("unhandledrejection", (e) => {
  console.warn("unhandled", e.reason && e.reason.message);
  toast(friendlyError(e.reason));
});
function openModal(title, html) {
  const wasHidden = $("#modal").hidden;
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modal").hidden = false;
  // على الموقع النافذة بتاخد خطوة في تاريخ المتصفح، فزرار رجوع
  // المتصفح يقفلها الأول بدل ما يخرج من البرنامج.
  if (wasHidden && !isNativeApp()) {
    try {
      history.pushState({ msryynModal: true, msryynIndex: ++historyIndex }, "", location.href);
      modalHistoryEntry = true;
    } catch (e) { /* تجاهل */ }
  }
}
function closeModal() {
  if ($("#modal").hidden) { openSecretConvId = null; return; }
  $("#modal").hidden = true; $("#modalBody").innerHTML = "";
  openSecretConvId = null;
  if (modalHistoryEntry && !isNativeApp()) {
    // القفل من جوه البرنامج: نبدّل خطوة النافذة بخطوة الشاشة الحالية
    // عشان تاريخ المتصفح يفضل متزامن مع تنقل البرنامج.
    modalHistoryEntry = false;
    try { history.replaceState({ msryynView: view.name, msryynIndex: historyIndex }, "", location.href); } catch (e) { /* تجاهل */ }
  }
  if (livePending) scheduleLiveRefresh(300);
}
// قفل النافذة بطلب المستخدم (✕ أو الخلفية): على الموقع نرجع خطوة
// المتصفح نفسها، وحدث الرجوع هو اللي يقفل، فالتاريخ يفضل سليم.
function requestCloseModal() {
  if (!isNativeApp() && modalHistoryEntry) { history.back(); return; }
  closeModal();
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-close-modal]")) requestCloseModal(); });

function avatarHTML(profile, small, linkId) {
  const cls = "avatar" + (small ? " avatar-sm" : "");
  const id = linkId || (profile && profile.id);
  const link = id ? ` data-profile="${esc(id)}" title="افتح البروفايل" role="button"` : "";
  if (profile && profile.photo_url) return `<span class="${cls}${id ? " profile-link" : ""}"${link}><img loading="lazy" decoding="async" src="${esc(profile.photo_url)}" alt=""></span>`;
  const initial = profile && profile.display_name ? esc(profile.display_name.trim().charAt(0)) : "👤";
  return `<span class="${cls}${id ? " profile-link" : ""}"${link}>${initial}</span>`;
}
// اسم قابل للدوس يفتح بروفايل صاحبه (ما يتعملش للمجهول أبداً)
const nameLink = (id, label) => {
  const txt = label ?? displayName(id);
  const inner = ["إنت", "عضو جديد", "عضو"].includes(txt) ? esc(txt) : uesc(txt);
  return id
    ? `<span class="profile-link" data-profile="${esc(id)}" title="افتح البروفايل" role="button">${inner}</span>`
    : inner;
};
// دوسة على اسم/صورة أي حد تفتح بروفايله، من أي مكان في البرنامج
document.addEventListener("click", (e) => {
  const el = e.target.closest ? e.target.closest("[data-profile]") : null;
  if (!el || !me) return;
  e.preventDefault(); e.stopPropagation();
  const id = el.dataset.profile;
  if (id === me.id) { closeModal(); go("profile"); return; }
  if (!profileById(id)) return;
  closeModal();
  go("person", { id });
}, true);
const profileById = (id) => data.profiles.find((p) => p.id === id);
const myProfile = () => profileById(me.id) || { id: me.id, display_name: me.name || "", photo_url: me.photo };
const displayName = (id) => { const p = profileById(id); return (p && p.display_name) || "عضو"; };
const cities = () => [...new Set(data.profiles.map((p) => p.city).filter(Boolean))].sort();

async function compressImage(file) {
  // GIF بيترفع زي ما هو عشان الحركة ما تضيعش، بس بحد حجم
  if (file.type === "image/gif") {
    if (file.size > 2 * 1024 * 1024) throw new Error("payload too large gif");
    return file;
  }
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type || "")) {
    // بعض الموبايلات ما بتبعتش نوع واضح؛ نحاول فك الصورة، ولو فشلت نرفض
    if (file.type && !file.type.startsWith("image/")) throw new Error("mime not supported");
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (!blob) return file;
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } catch (e) {
    if (e && /mime|payload/.test(e.message)) throw e;
    // لو المتصفح ما عرفش يفك الصورة، نرفع الأصل لو حجمه معقول
    if (file.size > 5 * 1024 * 1024) throw new Error("payload too large");
    return file;
  }
}
function readImageFile(file, cb) {
  if (!file) return;
  if (file.size > 12 * 1024 * 1024) { toast("الصورة كبيرة قوي، اختار صورة أصغر"); return; }
  if (mode !== "supabase") {
    // المعاينة: الصورة بتفضل على الجهاز بس ومش بتتنشر لأي حد
    compressImage(file).then((prepared) => {
      const reader = new FileReader();
      reader.onload = () => cb(reader.result);
      reader.readAsDataURL(prepared);
    }).catch((e) => toast(friendlyError(e)));
    return;
  }
  toast("بنجهز الصورة ونرفعها…");
  compressImage(file)
    .then((prepared) => uploadPhoto(prepared))
    .then(cb)
    .catch((e) => { console.warn("upload", e && e.message); toast(friendlyError(e)); });
}
async function uploadPhoto(file) {
  const ext = file.type === "image/gif" ? "gif" : (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${me.id}/${uid()}.${ext}`;
  const { error } = await sb.storage.from("photos").upload(path, file, {
    contentType: file.type || "image/jpeg", cacheControl: "3600", upsert: false
  });
  if (error) throw error;
  return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

/* ---------- طبقة البيانات ---------- */
// في وضع Supabase: القراءة من الجداول والـviews الآمنة، والكتابة للجداول
// وسياسات RLS هي اللي بتحمي. في المعاينة: كل حاجة محلية على الجهاز.
async function loadSupabaseData() {
  const q = async (table, order, limit) => {
    try {
      let query = sb.from(table).select("*");
      if (order) query = query.order(order, { ascending: false });
      // حد أقصى لكل جدول: الأحدث بس، عشان التحديث ما يجيبش كل التاريخ كل مرة
      if (limit) query = query.limit(limit);
      const { data: rows, error } = await query;
      if (error) { console.warn(table, error.message); return null; }
      return rows || [];
    } catch (e) { console.warn(table, e && e.message); return null; }
  };
  const [profiles, photos, families, familyMembers, groups, groupMembers, posts,
    comments, reactions, rsvps, chat, dms, services, notifications,
    matchAds, matchPhotos, matchConvs, matchMsgs, myPrivate] = await Promise.all([
    q("public_profiles").then(async (rows) => rows ?? (await q("profiles")) ?? []),
    q("member_photos", "created_at", 500), q("families", "created_at", 200),
    q("family_members"), q("groups", "created_at"), q("group_members"),
    q("posts", "created_at", 150), q("comments", "created_at", 500), q("reactions", null, 1000), q("rsvps", null, 1000),
    q("chat_messages", "created_at", 400), q("direct_messages", "created_at", 400),
    q("service_listings", "created_at", 200), q("notifications", "created_at", 100),
    q("public_match_ads", "created_at", 200), q("match_photos", "created_at", 500),
    q("match_conversations", "created_at", 200), q("match_messages", "created_at", 400),
    sb.from("profile_private").select("*").eq("id", me.id).maybeSingle().then((r) => r.data).catch(() => null)
  ]);
  const arr = (x) => Array.isArray(x) ? x : [];
  // الحساب المخفي ما يظهرش لحد غير الأدمن الرئيسي: لا بروفايله ولا
  // منشوراته وتعليقاته ورسايله وخدماته وإعلاناته. الفلترة هنا في
  // الواجهة، وقاعدة البيانات بتقفل نفس الباب بسياسات RLS.
  const hideHidden = (rows) => {
    if (isMainAdmin()) return rows;
    const hiddenIds = new Set(arr(profiles).filter((pr) => pr.account_status === "hidden").map((pr) => pr.id));
    if (!hiddenIds.size) return rows;
    const ownerOf = (r) => r.author_id || r.owner_id || r.user_id || r.created_by
      || r.sender_id || r.member_id || r._owner || r.id;
    const out = {};
    for (const [k, v] of Object.entries(rows)) {
      out[k] = Array.isArray(v) ? v.filter((r) => {
        if (k === "profiles") return !hiddenIds.has(r.id) || r.id === me.id;
        if (k === "dms" || k === "matchMsgs") return !hiddenIds.has(r.sender_id);
        if (k === "notifications") return !hiddenIds.has(r.actor_id || r.from_id || r.sender_id);
        if (k === "matchConvs") return !hiddenIds.has(r.profile_a) && !hiddenIds.has(r.profile_b);
        return !hiddenIds.has(ownerOf(r));
      }) : v;
    }
    return out;
  };
  data = hideHidden({ profiles: arr(profiles).map((p) => ({ photo_url: p.photo_url || p.avatar_url || null, ...p })),
    photos: arr(photos), families: arr(families), familyMembers: arr(familyMembers),
    groups: arr(groups), groupMembers: arr(groupMembers), posts: arr(posts),
    comments: arr(comments), reactions: arr(reactions), rsvps: arr(rsvps),
    chat: arr(chat), dms: arr(dms), services: arr(services), notifications: arr(notifications),
    matchAds: arr(matchAds), matchPhotos: arr(matchPhotos),
    matchConvs: arr(matchConvs), matchMsgs: arr(matchMsgs) });
  if (!profileById(me.id)) {
    data.profiles.push({ id: me.id, display_name: me.name || "", photo_url: me.photo || null,
      age: null, height_cm: null, city: "", origin_city: "", job: "", bio: "",
      address: "", phone: "", whatsapp: "", show_address: false, show_phone: false, show_whatsapp: false });
  }
  // بياناتي الخاصة (العنوان/الرقم) بتتقرا من الجدول الخاص لصاحبها بس
  const mine = profileById(me.id);
  if (mine && myPrivate) { mine.address = myPrivate.address || ""; mine.phone = myPrivate.phone || ""; mine.whatsapp = myPrivate.whatsapp || ""; }
  if (mine) { me.name = mine.display_name; me.photo = mine.photo_url; if (mine.is_admin) me.is_admin = true; if (mine.is_moderator) me.is_moderator = true; me.account_status = mine.account_status || "active"; }
  try {
    // اختيارات الخصوصية بتتقرا من حساب صاحبها مباشرة، مش من العرض العام،
    // عشان تفضل متعلمة بعد قفل البرنامج وفتحه حتى لو العرض العام ناقص أعمدة.
    let { data: own, error } = await sb.from("profiles")
      .select("is_admin,is_moderator,account_status,show_address,show_phone,show_whatsapp")
      .eq("id", me.id).maybeSingle();
    if (error) ({ data: own } = await sb.from("profiles")
      .select("is_admin,is_moderator,account_status,show_address,show_whatsapp")
      .eq("id", me.id).maybeSingle());
    if (!own) ({ data: own } = await sb.from("profiles").select("is_admin").eq("id", me.id).maybeSingle());
    if (own && own.is_admin) me.is_admin = true;
    if (own && own.is_moderator) me.is_moderator = true;
    if (own && own.account_status) me.account_status = own.account_status;
    if (mine && own) {
      if ("show_address" in own) mine.show_address = own.show_address === true;
      if ("show_phone" in own) mine.show_phone = own.show_phone === true;
      if ("show_whatsapp" in own) mine.show_whatsapp = own.show_whatsapp === true;
    }
  } catch (e) {}
}

async function sbInsert(table, row) {
  const { data: inserted, error } = await sb.from(table).insert(row).select().single();
  if (error) { toast(friendlyError(error)); throw error; }
  return inserted;
}
async function sbUpdate(table, id, patch, idCol = "id") {
  const { error } = await sb.from(table).update(patch).eq(idCol, id);
  if (error) { toast(friendlyError(error)); throw error; }
}
async function sbDelete(table, id, idCol = "id") {
  const { error } = await sb.from(table).delete().eq(idCol, id);
  if (error) { toast(friendlyError(error)); throw error; }
}
/* حذف المحتوى المنشور: صاحب المحتوى يمسح حاجته، والأدمن وحده يمسح حاجة غيره */
const canDelete = (ownerId) => {
  if (!me) return false;
  if (ownerId === me.id) return true;
  if (!canModerate()) return false;
  const owner = profileById(ownerId);
  return !(owner && owner.is_admin) || isMainAdmin();
};
async function deleteContent(table, id, ownerId, confirmMsg, localRemove) {
  if (!canDelete(ownerId)) { toast("مسح حاجة غيرك للأدمن أو مساعد الأدمن بس"); return false; }
  if (!confirm(confirmMsg)) return false;
  try {
    if (mode === "supabase") {
      const { data: gone, error } = await sb.from(table).delete().eq("id", id).select();
      if (error) { toast(friendlyError(error)); return false; }
      if (!gone || !gone.length) { toast("مسح حاجة غيرك للأدمن أو مساعد الأدمن بس"); return false; }
    } else if (localRemove) localRemove();
  } catch (e) { return false; }
  toast("اتمسح");
  refresh();
  return true;
}
async function refresh() {
  if (mode === "supabase") await loadSupabaseData();
  saveLocal();
  render();
}


/* ---------- تحديثات لحظية: أي حاجة جديدة تظهر على طول ----------
   بنسمع تغييرات قاعدة البيانات (Supabase Realtime) على الجداول المهمة،
   وأول ما يوصل تغيير بنحدّث البيانات والشاشة من غير تحديث يدوي،
   مع الحفاظ على مكانك واللي بتكتبه. ولو الريل تايم مش متفعل في
   المشروع، فيه فحص دوري خفيف كبديل عشان الجديد يظهر برضه. */
const LIVE_TABLES = ["direct_messages", "match_messages", "match_conversations",
  "chat_messages", "posts", "comments", "reactions", "rsvps", "notifications",
  "groups", "group_members", "service_listings", "profiles"];
let liveChannel = null, livePollTimer = null, liveDebounce = null;
let liveRefreshing = false, liveSubscribed = false;

let lastLiveRefreshAt = 0;
function dataHash() {
  try {
    const d = data || {};
    return ["profiles","posts","comments","reactions","rsvps","chat","dms","notifications","groups","groupMembers","services","matchAds","matchMsgs","matchConvs","families","photos"]
      .map((k) => { const a = d[k] || []; const last = a[0] || a[a.length-1] || {};
        return k + ":" + a.length + ":" + (last.id || "") + ":" + (last.created_at || last.updated_at || ""); }).join("|");
  } catch (e) { return String(Date.now()); }
}
function scheduleLiveRefresh(delay = 450) {
  if (mode !== "supabase") return;
  clearTimeout(liveDebounce);
  liveDebounce = setTimeout(liveRefresh, delay);
}
async function liveRefresh() {
  if (mode !== "supabase" || !me) return;
  // منع التحديثات المتكررة ورا بعض (focus + visibility + polling)
  const now = Date.now();
  if (now - lastLiveRefreshAt < 4000) { livePending = false; setTimeout(() => scheduleLiveRefresh(0), 4100 - (now - lastLiveRefreshAt)); return; }
  lastLiveRefreshAt = now;
  if (liveRefreshing) { livePending = true; return; }
  // نافذة نموذج مفتوحة (نشر/تعديل): ما نعطّلش اللي بيكتب، نأجل لحد ما تقفل
  const modalOpen = !$("#modal").hidden;
  if (modalOpen && !openSecretConvId) { livePending = true; return; }
  liveRefreshing = true; livePending = false;
  // نحفظ مكان الشاشة واللي بيتكتب عشان التحديث ما يزعجش
  const scrollY = window.scrollY;
  const active = document.activeElement;
  const activeId = active && active.id ? active.id : null;
  const activeVal = activeId && "value" in active ? active.value : null;
  const secretInput = openSecretConvId ? (($("#chatInput") || {}).value || "") : null;
  const beforeHash = dataHash();
  try {
    await loadSupabaseData();
    if (mode !== "supabase" || !me) return;
    // البيانات ما اتغيرتش: ما نعيدش رسم الشاشة على الفاضي
    if (dataHash() === beforeHash && !openSecretConvId) return;
    // لو فاتح محادثة خاصة، الرسايل اللي وصلت وانت فيها تتعلّم مقروءة
    if (view.name === "dm") {
      const other = view.params.id;
      const unread = data.dms.filter((m) => m.sender_id === other && m.receiver_id === me.id && !m.read_at);
      if (unread.length) {
        unread.forEach((m) => { m.read_at = nowISO(); });
        sb.from("direct_messages").update({ read_at: nowISO() })
          .eq("sender_id", other).eq("receiver_id", me.id).is("read_at", null)
          .then(() => {}, () => {});
      }
    }
    render();
    if (openSecretConvId && !$("#modal").hidden) openSecretChat(openSecretConvId, secretInput);
    window.scrollTo(0, scrollY);
    if (activeId && activeVal !== null && activeId !== "chatInput") {
      const el = document.getElementById(activeId);
      if (el && "value" in el && el.value !== activeVal) { el.value = activeVal; el.focus(); }
    } else if (activeId === "chatInput" && !openSecretConvId) {
      const el = $("#chatInput");
      if (el && activeVal) { el.value = activeVal; el.focus(); }
      const box = $("#chatBox"); if (box) box.scrollTop = box.scrollHeight;
    }
  } catch (e) {
    console.warn("live refresh", e && e.message);
  } finally {
    liveRefreshing = false;
    if (livePending) scheduleLiveRefresh(600);
  }
}
function onLiveChange(table, payload) {
  const row = (payload && (payload.new || payload.old)) || {};
  if (payload && payload.eventType === "INSERT" && me) {
    if (table === "direct_messages" && row.receiver_id === me.id && row.sender_id !== me.id
        && !(view.name === "dm" && view.params.id === row.sender_id)) {
      toast("💬 وصلتك رسالة جديدة");
    }
    if (table === "match_messages" && row.sender_id !== me.id && openSecretConvId !== row.conversation_id) {
      toast("💬 وصلتك رسالة في المحادثة السرية");
    }
  }
  scheduleLiveRefresh();
}
async function startRealtime() {
  if (!sb || mode !== "supabase" || liveChannel) return;
  try {
    const { data: sess } = await sb.auth.getSession();
    if (sess && sess.session && sb.realtime && sb.realtime.setAuth) {
      sb.realtime.setAuth(sess.session.access_token);
    }
  } catch (e) { /* الريل تايم هيحاول بالجلسة الحالية */ }
  try {
    let channel = sb.channel("msryyn-live");
    LIVE_TABLES.forEach((table) => {
      channel = channel.on("postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => onLiveChange(table, payload));
    });
    liveChannel = channel.subscribe((status) => {
      liveSubscribed = status === "SUBSCRIBED";
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        console.warn("realtime", status);
      }
    });
  } catch (e) {
    console.warn("realtime start", e && e.message);
    liveSubscribed = false;
  }
  // فحص دوري خفيف: سريع لو الريل تايم مش شغال، وبطيء كشبكة أمان لو شغال
  clearInterval(livePollTimer);
  let ticks = 0;
  livePollTimer = setInterval(() => {
    if (mode !== "supabase" || document.hidden) return;
    ticks++;
    if (!liveSubscribed) scheduleLiveRefresh(0);          // كل 8 ثواني
    else if (ticks % 8 === 0) scheduleLiveRefresh(0);     // كل 64 ثانية تأكيد
  }, 8000);
}
function stopRealtime() {
  clearInterval(livePollTimer); livePollTimer = null;
  clearTimeout(liveDebounce);
  liveSubscribed = false; livePending = false;
  if (liveChannel && sb) { try { sb.removeChannel(liveChannel); } catch (e) {} }
  liveChannel = null;
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) scheduleLiveRefresh(0);
});
window.addEventListener("focus", () => scheduleLiveRefresh(0));

/* ---------- اسحب لتحت للتحديث ---------- */
(function pullToRefresh() {
  const THRESHOLD = 72;
  let startY = null, pulling = false, refreshing = false;
  const indicator = () => $("#pullRefresh");
  const label = () => $("#pullRefreshText");
  function setPull(px, text) {
    const el = indicator(); if (!el) return;
    el.style.transform = `translate(-50%, ${Math.min(px, 96) - 64}px)`;
    el.classList.toggle("ready", px >= THRESHOLD);
    if (text && label()) label().textContent = text;
    const main = $("#main");
    if (main) main.style.transform = px > 0 ? `translateY(${Math.min(px * 0.45, 44)}px)` : "";
  }
  function reset() {
    startY = null; pulling = false;
    const el = indicator();
    if (el) { el.classList.remove("ready", "refreshing"); el.style.transform = "translate(-50%, -64px)"; }
    const main = $("#main"); if (main) main.style.transform = "";
  }
  document.addEventListener("touchstart", (e) => {
    if (refreshing || e.touches.length !== 1) return;
    if ($("#app").hidden || !$("#modal").hidden) return;
    if (window.scrollY > 0) return;
    startY = e.touches[0].clientY; pulling = false;
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (startY === null || refreshing || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0) { if (pulling) reset(); return; }
    if (window.scrollY > 0) { reset(); return; }
    pulling = true;
    if (dy > 8 && e.cancelable) e.preventDefault();
    setPull(dy, dy >= THRESHOLD ? "سيب عشان تحدّث" : "اسحب للتحديث");
  }, { passive: false });
  document.addEventListener("touchend", async (e) => {
    if (startY === null || refreshing) return;
    const dy = (e.changedTouches[0] ? e.changedTouches[0].clientY : startY) - startY;
    if (!pulling || dy < THRESHOLD) { reset(); return; }
    refreshing = true; startY = null; pulling = false;
    const el = indicator();
    if (el) { el.classList.add("refreshing"); el.classList.remove("ready"); el.style.transform = "translate(-50%, 8px)"; }
    if (label()) label().textContent = "بيحدّث دلوقتي...";
    const main = $("#main"); if (main) main.style.transform = "";
    try { await refresh(); }
    catch (err) { toast("معرفناش نحدّث دلوقتي، جرّب تاني"); }
    refreshing = false; reset();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { if (!refreshing) reset(); }, { passive: true });
})();

/* ---------- التنقل والرجوع ---------- */
const sameView = (a, b) => a.name === b.name
  && JSON.stringify(a.params || {}) === JSON.stringify(b.params || {});
function go(name, params = {}, opts = {}) {
  const next = { name, params };
  if (sameView(view, next) && !opts.fromBack) { render(); window.scrollTo(0, 0); return; }
  if (!opts.fromBack) {
    navStack.push(view);
    if (navStack.length > 50) navStack.shift();
    redoStack = [];
  }
  view = next;
  if (name === "match") data._myMatchAdLoaded = false;
  render(); window.scrollTo(0, 0);
  // على الموقع كل شاشة خطوة في تاريخ المتصفح، فزرار رجوع المتصفح
  // يمشي جوه البرنامج خطوة خطوة بدل ما يخرج منه.
  if (!opts.fromBack && !isNativeApp()) {
    try { history.pushState({ msryynView: name, msryynIndex: ++historyIndex }, "", location.href); } catch (e) { /* تجاهل */ }
  }
}
// منطق الرجوع نفسه: النافذة المفتوحة الأول، بعدين خطوة لورا في
// الشاشات، ومن الرئيسية بس الرجوع يخرج من البرنامج (بيرجع false).
function handleBack() {
  if (!$("#modal").hidden) { closeModal(); return true; }
  if ($("#app").hidden) return false;
  if (navStack.length) {
    redoStack.push(view);
    const prev = navStack.pop();
    go(prev.name, prev.params, { fromBack: true });
    return true;
  }
  if (view.name !== "home") {
    redoStack.push(view);
    go("home", {}, { fromBack: true });
    return true;
  }
  return false;
}
// زرار الرجوع الظاهر جوه البرنامج: على الموقع يرجع خطوة المتصفح
// نفسها عشان التاريخ يفضل متزامن، وفي التطبيق يستخدم المنطق الداخلي.
function goBack() {
  if (!isNativeApp() && history.state
      && (history.state.msryynView || history.state.msryynModal)) {
    history.back();
    return true;
  }
  return handleBack();
}
window.addEventListener("popstate", (e) => {
  const idx = e.state && typeof e.state.msryynIndex === "number" ? e.state.msryynIndex : null;
  const forward = idx !== null && idx > historyIndex;
  if (idx !== null) historyIndex = idx;
  if (forward) {
    // تقدم في المتصفح: نرجع للشاشة اللي رجعنا منها لو موجودة،
    // وخطوة نافذة قديمة ما بتتفتحش تاني.
    if ($("#modal").hidden && !$("#app").hidden && redoStack.length) {
      navStack.push(view);
      const next = redoStack.pop();
      go(next.name, next.params, { fromBack: true });
    }
    return;
  }
  if (!$("#modal").hidden) { modalHistoryEntry = false; closeModal(); return; }
  if ($("#app").hidden) return;
  handleBack();
});
$$(".nav-item").forEach((btn) => btn.addEventListener("click", () => go(btn.dataset.nav)));
$("#notifBtn").addEventListener("click", () => go("notifications"));
$("#settingsBtn").addEventListener("click", () => go("settings"));
$("#backBtn").addEventListener("click", goBack);
const loginSettingsBtn = $("#loginSettingsBtn");
if (loginSettingsBtn) loginSettingsBtn.addEventListener("click", openSettingsModal);

function render() {
  const navName = ["home", "groups", "people", "match", "messages", "profile"].includes(view.name)
    ? view.name
    : ({ group: "groups", person: "people", dm: "messages", services: "home", calendar: "home", notifications: "home" }[view.name] || "home");
  $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.nav === navName));
  const backBtn = $("#backBtn");
  if (backBtn) backBtn.hidden = view.name === "home";
  updateBadges();
  const views = { home: viewHome, groups: viewGroups, group: viewGroup, people: viewPeople,
    person: viewPerson, messages: viewMessages, dm: viewDM, profile: viewProfile,
    services: viewServices, match: viewMatch, calendar: viewCalendar, notifications: viewNotifications, settings: viewSettings };
  const banner = (mode === "supabase" && myStatus() !== "active" && !isMainAdmin())
    ? `<div class="status-banner" role="alert">${esc(statusMessage())}</div>` : "";
  $("#main").innerHTML = banner + (views[view.name] || viewHome)();
  // الصور اللي تحت الشاشة تتحمل على مهلها، ما تعطّلش فتح الصفحة
  $$("#main img:not(.home-hero img)").forEach((img) => { img.loading = "lazy"; img.decoding = "async"; });
  const after = { home: afterHome, groups: afterGroups, group: afterGroup, people: afterPeople,
    messages: afterMessages, dm: afterDM, profile: afterProfile, services: afterServices,
    match: afterMatch, calendar: afterCalendar, notifications: afterNotifications, person: afterPerson, settings: afterSettings };
  if (after[view.name]) after[view.name]();
  maybeOpenSharedPost();
}
// عدد الرسائل الخاصة غير المقروءة + تحديث العدّادات (التنبيهات ورسايلي)
const unreadDMCount = () => (me ? data.dms.filter((m) => m.receiver_id === me.id && !m.read_at).length : 0);
function updateBadges() {
  if (!me) return;
  const unread = data.notifications.filter((n) => n.member_id === me.id && !n.read_at).length;
  const badge = $("#notifBadge");
  if (badge) { badge.hidden = unread === 0 || localStorage.getItem("msryyn-notif") === "off"; badge.textContent = unread; }
  const dmUnread = unreadDMCount();
  const msgBadge = $("#msgBadge");
  if (msgBadge) { msgBadge.hidden = dmUnread === 0; msgBadge.textContent = dmUnread > 99 ? "99+" : dmUnread; }
}
const sectionHead = (title, btnHtml = "") => `<div class="section-head"><h2>${title}</h2>${btnHtml}</div>`;
const emptyBox = (msg) => `<div class="empty">${msg}</div>`;

/* ---------- الرئيسية: مناسبات جاية وآخر أخبار ---------- */
let homeFilter = "all";
function upcomingEvents() {
  return data.posts.filter((p) => p.event_at && new Date(p.event_at) >= new Date(Date.now() - 864e5))
    .sort((a, b) => new Date(a.event_at) - new Date(b.event_at));
}
function viewHome() {
  const events = upcomingEvents().slice(0, 3);
  const publishBtn = `<button class="btn btn-primary btn-small" id="newPostBtn">${mode === "supabase" ? "+ انشر خبر أو مناسبة" : "سجّل دخولك عشان تنشر خبر"}</button>`;
  let news = data.posts.filter((p) => !p.group_id);
  if (homeFilter !== "all") news = news.filter((p) => p.kind === homeFilter);
  return `
  ${window.LOGIN_HERO_IMAGE ? `<figure class="home-hero"><img loading="lazy" decoding="async" src="${window.LOGIN_HERO_IMAGE}" alt="رسم كرتوني مبهج لتجمع مصريين وعائلاتهم في السويد وسط أجواء فرح"><figcaption><span class="flag flag-eg flag-inline" aria-hidden="true"></span> من قلب مصر… لبيوتنا في السويد <span class="flag flag-se flag-inline" aria-hidden="true"></span></figcaption></figure>` : ""}
  <div class="quick-grid">
    <button class="quick" data-go="groups"><span>👥</span>المجموعات<small>${data.groups.length} مجموعة</small></button>
    <button class="quick" data-go="people"><span>🧑‍🤝‍🧑</span>الناس والعائلات<small>${data.profiles.length} عضو</small></button>
    <button class="quick" data-go="services"><span>🤝</span>مساعدة وخدمات<small>${data.services.length} إعلان</small></button>
    <button class="quick quick-match" data-go="match"><span>💍</span>ارتباط وزواج<small>بيدور على زوجة · بتدور على زوج</small></button>
    <button class="quick" data-go="calendar"><span>📅</span>تقويم المناسبات<small>${upcomingEvents().length} مناسبة جاية</small></button>
    <button class="quick" data-go="messages"><span>💬</span>رسايلي<small>${unreadDMCount() ? unreadDMCount() + " رسالة جديدة" : "محادثاتك الخاصة"}</small></button>
  </div>
  ${isAdmin() ? `${sectionHead("📅 مناسبات جاية", publishBtn)}
  ${events.length ? events.map(postCard).join("") : emptyBox("لسه مفيش مناسبات جاية. أول فرح أو تجمع هيظهر هنا.")}` : ""}
  ${sectionHead("📰 آخر أخبار الجالية", isAdmin() ? "" : publishBtn)}
  <div class="chips">
    <button class="chip ${homeFilter === "all" ? "active" : ""}" data-filter="all">الكل</button>
    ${Object.entries(NEWS_KINDS).map(([k, v]) => `<button class="chip ${homeFilter === k ? "active" : ""}" data-filter="${k}">${v}</button>`).join("")}
  </div>
  ${news.length ? news.map(postCard).join("") : emptyBox("لسه مفيش أخبار منشورة. انشر أول خبر: فرح، نجاح، عزاء، مولود أو تجمع، والكل هيعرف.")}`;
}
function afterHome() {
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  $$("[data-filter]").forEach((b) => b.addEventListener("click", () => { homeFilter = b.dataset.filter; render(); }));
  $("#newPostBtn").addEventListener("click", () => postForm(null));
  bindPostCards();
}

function postCard(p) {
  const author = profileById(p.author_id);
  const congrats = data.reactions.filter((r) => r.post_id === p.id).length;
  const myReaction = data.reactions.some((r) => r.post_id === p.id && r.member_id === me.id);
  const attendees = data.rsvps.filter((r) => r.post_id === p.id && r.status === "coming");
  const iAmComing = attendees.some((r) => r.member_id === me.id);
  const comments = data.comments.filter((c) => c.post_id === p.id);
  const reactionLabel = p.kind === "condolence" ? "🕊️ البقاء لله" : "🎉 ألف مبروك";
  return `<article class="card" data-post="${p.id}">
    <div class="row">${avatarHTML(author, true)}
      <div><strong>${nameLink(p.author_id)}</strong>
      <div class="muted">${fmtDate(p.created_at)}</div></div>
      <span class="tag ${p.kind === "condolence" ? "tag-red" : "tag-gold"}" style="margin-inline-start:auto">${NEWS_KINDS[p.kind] || NEWS_KINDS.other}</span>
    </div>
    <h3>${uesc(p.title)}</h3>
    ${p.body ? `<p>${uesc(p.body)}</p>` : ""}
    ${window.MSRYYN_SHARE ? MSRYYN_SHARE.linkPreviewHTML((p.title || "") + " " + (p.body || "")) : ""}
    ${p.event_at ? `<p>🗓️ ${fmtDate(p.event_at)}${p.place ? ` — 📍 ${uesc(p.place)}` : ""}</p>` : ""}
    <div class="actions">
      <button class="btn btn-small ${myReaction ? "btn-primary" : ""}" data-react="${p.id}">${reactionLabel}${congrats ? ` (${congrats})` : ""}</button>
      ${p.event_at ? `<button class="btn btn-small ${iAmComing ? "btn-primary" : ""}" data-rsvp="${p.id}">${iAmComing ? "✅ هحضر أكيد" : "هحضر"}</button>` : ""}
      <button class="btn btn-small" data-comments="${p.id}">💬 تعليقات (${comments.length})</button>
      <button class="btn btn-small" data-share-post="${p.id}">🔗 مشاركة</button>
      ${(p.author_id === me.id || canDelete(p.author_id)) ? `<button class="btn btn-small" data-edit-post="${p.id}">✏️ تعديل</button>` : ""}
      ${canDelete(p.author_id) ? `<button class="btn btn-small btn-danger" data-del-post="${p.id}">🗑️ مسح</button>` : ""}
    </div>
    ${attendees.length ? `<p class="muted">الحاضرين: ${attendees.map((r) => nameLink(r.member_id)).join("، ")}</p>` : ""}
    <div data-comments-box="${p.id}" hidden>
      ${comments.map((c) => `<div class="row" style="margin:.45rem 0">${avatarHTML(profileById(c.author_id), true)}
        <div><strong>${nameLink(c.author_id)}</strong> <span class="muted">${fmtTime(c.created_at)}</span><div>${uesc(c.body)}</div></div>${canDelete(c.author_id) ? `<button class="btn btn-small btn-danger" style="margin-inline-start:auto" data-del-comment="${c.id}">🗑️ مسح</button>` : ""}</div>`).join("")}
      <div class="chat-composer"><input data-comment-input="${p.id}" placeholder="اكتب تعليق...">
      <button class="btn btn-primary btn-small" data-send-comment="${p.id}">ابعت</button></div>
    </div>
  </article>`;
}
/* مشاركة بوست + فتح بوست من رابط مشترك (?post=...) */
let pendingSharedPostId = (() => {
  try { return new URLSearchParams(location.search).get("post"); } catch (e) { return null; }
})();
function sharePost(post) {
  if (!post || !window.MSRYYN_SHARE) return;
  const url = MSRYYN_SHARE.postUrl(post.id);
  const title = post.title || "مصريين في السويد";
  const text = (post.body || "").slice(0, 240);
  const t = MSRYYN_SHARE.shareTargets(title, text, url);
  const item = (href, label) =>
    `<a class="btn share-item" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  openModal("مشاركة البوست", `
    <p class="muted">${uesc(title)}</p>
    <div class="share-grid">
      ${navigator.share ? `<button type="button" class="btn btn-primary share-item" id="shareNative">📲 مشاركة من التليفون</button>` : ""}
      ${item(t.whatsapp, "💬 واتساب")}
      ${item(t.facebook, "📘 فيسبوك")}
      ${item(t.x, "𝕏 إكس")}
      ${item(t.telegram, "✈️ تيليجرام")}
      ${item(t.email, "✉️ إيميل")}
      <button type="button" class="btn share-item" id="shareCopy">📋 نسخ الرابط</button>
    </div>
    <input readonly dir="ltr" value="${esc(url)}" aria-label="رابط البوست">`);
  const nativeBtn = $("#shareNative");
  if (nativeBtn) nativeBtn.addEventListener("click", async () => {
    try { await navigator.share({ title, text, url }); } catch (e) { /* اتلغت */ }
  });
  $("#shareCopy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); toast("اتنسخ الرابط"); }
    catch (e) { toast("انسخ الرابط من الخانة اللي تحت"); }
  });
}
let sharedPostOpening = false;
function maybeOpenSharedPost() {
  if (!pendingSharedPostId || sharedPostOpening || $("#app").hidden) return;
  const post = data.posts.find((p) => String(p.id) === String(pendingSharedPostId));
  if (!post) return; // البيانات لسه بتتحمل، أو البوست مش متاح للحساب ده
  if (post.group_id && !(view.name === "group" && String(view.params.id) === String(post.group_id))) {
    sharedPostOpening = true;
    go("group", { id: post.group_id });
    sharedPostOpening = false;
    return;
  }
  if (!post.group_id && view.name !== "home" && view.name !== "calendar") {
    sharedPostOpening = true;
    go("home");
    sharedPostOpening = false;
    return;
  }
  const card = document.querySelector(`[data-post="${CSS.escape(String(post.id))}"]`);
  if (!card) return;
  pendingSharedPostId = null;
  const box = card.querySelector("[data-comments-box]");
  if (box) box.hidden = false;
  card.classList.add("post-highlight");
  setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  setTimeout(() => card.classList.remove("post-highlight"), 4000);
}
function bindPostCards() {
  $$("[data-react]").forEach((b) => b.addEventListener("click", async () => {
    if (!requireAccount("تتفاعل مع الأخبار")) return;
    const postId = b.dataset.react;
    const existing = data.reactions.find((r) => r.post_id === postId && r.member_id === me.id);
    if (mode === "supabase") {
      if (existing) await sb.from("reactions").delete().eq("post_id", postId).eq("member_id", me.id);
      else await sbInsert("reactions", { post_id: postId, member_id: me.id, kind: "congrats" });
    } else {
      if (existing) data.reactions = data.reactions.filter((r) => r !== existing);
      else data.reactions.push({ post_id: postId, member_id: me.id, kind: "congrats" });
    }
    refresh();
  }));
  $$("[data-rsvp]").forEach((b) => b.addEventListener("click", async () => {
    if (!requireAccount("تأكد حضورك")) return;
    const postId = b.dataset.rsvp;
    const existing = data.rsvps.find((r) => r.post_id === postId && r.member_id === me.id);
    if (mode === "supabase") {
      if (existing) await sb.from("rsvps").delete().eq("post_id", postId).eq("member_id", me.id);
      else await sbInsert("rsvps", { post_id: postId, member_id: me.id, status: "coming" });
    } else {
      if (existing) data.rsvps = data.rsvps.filter((r) => r !== existing);
      else data.rsvps.push({ post_id: postId, member_id: me.id, status: "coming" });
    }
    refresh();
  }));
  $$("[data-comments]").forEach((b) => b.addEventListener("click", () => {
    const box = $(`[data-comments-box="${b.dataset.comments}"]`); box.hidden = !box.hidden;
  }));
  $$("[data-share-post]").forEach((b) => b.addEventListener("click", () => {
    sharePost(data.posts.find((p) => String(p.id) === String(b.dataset.sharePost)));
  }));
  $$("[data-send-comment]").forEach((b) => b.addEventListener("click", async () => {
    if (!requireAccount("تعلق")) return;
    const postId = b.dataset.sendComment;
    const input = $(`[data-comment-input="${postId}"]`);
    if (!input.value.trim()) return;
    await sbInsert("comments", { post_id: postId, author_id: me.id, body: input.value.trim() });
    refresh();
  }));
  $$("[data-edit-post]").forEach((b) => b.addEventListener("click", () => {
    const post = data.posts.find((x) => x.id === b.dataset.editPost);
    if (!post) return;
    if (!canDelete(post.author_id)) { toast("تعديل البوست لصاحبه أو الأدمن أو مساعد الأدمن بس"); return; }
    postForm(post.group_id || null, post);
  }));
  $$("[data-del-post]").forEach((b) => b.addEventListener("click", async () => {
    const post = data.posts.find((x) => x.id === b.dataset.delPost);
    await deleteContent("posts", b.dataset.delPost, post && post.author_id,
      "تمسح المنشور ده نهائياً؟", () => { data.posts = data.posts.filter((p) => p.id !== b.dataset.delPost); });
  }));
  $$("[data-del-comment]").forEach((b) => b.addEventListener("click", async () => {
    const comment = data.comments.find((x) => x.id === b.dataset.delComment);
    await deleteContent("comments", b.dataset.delComment, comment && comment.author_id,
      "تمسح التعليق ده نهائياً؟", () => { data.comments = data.comments.filter((c) => c.id !== b.dataset.delComment); });
  }));
}
function postForm(groupId, existing = null) {
  if (!requireAccount(existing ? "تعدّل البوست" : "تنشر خبر")) return;
  if (existing && !canDelete(existing.author_id)) { toast("تعديل البوست لصاحبه أو الأدمن أو مساعد الأدمن بس"); return; }
  const localValue = (iso) => {
    if (!iso) return "";
    const d = new Date(iso); if (isNaN(d)) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  openModal(existing ? "تعديل البوست" : (groupId ? "منشور جديد في المجموعة" : "انشر خبر أو مناسبة"), `
    <label>نوع الخبر</label>
    <select id="pf-kind">${Object.entries(NEWS_KINDS).map(([k, v]) => `<option value="${k}"${existing && existing.kind === k ? " selected" : ""}>${v}</option>`).join("")}</select>
    <label>العنوان</label><input id="pf-title" placeholder="مثال: فرح أحمد وسارة" value="${existing ? esc(existing.title || "") : ""}">
    <label>التفاصيل</label><textarea id="pf-body" placeholder="اكتب التفاصيل اللي الناس محتاجة تعرفها">${existing ? esc(existing.body || "") : ""}</textarea>
    <label>معاد المناسبة (اختياري)</label><input id="pf-event" type="datetime-local" value="${existing ? localValue(existing.event_at) : ""}">
    <label>المكان (اختياري)</label><input id="pf-place" placeholder="مثال: قاعة ... في مالمو" value="${existing ? esc(existing.place || "") : ""}">
    <button class="btn btn-primary" id="pf-save">${existing ? "احفظ التعديل" : "انشر"}</button>`);
  $("#pf-save").addEventListener("click", async () => {
    const title = $("#pf-title").value.trim();
    if (!title) { toast("اكتب عنوان الأول"); return; }
    const fields = { kind: $("#pf-kind").value, title, body: $("#pf-body").value.trim(),
      event_at: $("#pf-event").value ? new Date($("#pf-event").value).toISOString() : null,
      place: $("#pf-place").value.trim() };
    try {
      if (existing) {
        if (mode === "supabase") {
          const { data: updated, error } = await sb.from("posts").update(fields).eq("id", existing.id).select();
          if (error) { toast(friendlyError(error)); return; }
          if (!updated || !updated.length) { toast("تعديل البوست لصاحبه أو الأدمن أو مساعد الأدمن بس"); return; }
        } else Object.assign(existing, fields);
      } else {
        await sbInsert("posts", { author_id: me.id, group_id: groupId, ...fields });
      }
    } catch (e) { return; }
    closeModal(); toast(existing ? "اتحفظ التعديل" : "اتنشر، والكل هيعرف"); refresh();
  });
}
function notifyGroupMembers(groupId, title, body) {
  if (!groupId) return;
  data.groupMembers.filter((g) => g.group_id === groupId && g.member_id !== me.id)
    .forEach((g) => data.notifications.unshift({ id: uid(), member_id: g.member_id, kind: "group_post",
      title, body: (body || "").slice(0, 140), read_at: null, created_at: nowISO() }));
}

/* ---------- الشات (مجموعات / خاص / سري) ---------- */
function messageBubble(m, senderProfile, senderLabel, anonymous, deletable) {
  const mine = m.sender_id === me.id;
  let content = "";
  if (m.kind === "image" && m.media_url) content = `<img loading="lazy" decoding="async" class="chat-img" src="${esc(m.media_url)}" alt="صورة">`;
  else if (m.kind === "gif") content = `<span class="big-emoji">${esc(m.body)}</span>`;
  else if (m.kind === "sticker") content = `<span class="sticker">${esc(m.body)}</span>`;
  else if (m.kind === "emoji") content = `<span class="big-emoji">${esc(m.body)}</span>`;
  else content = uesc(m.body);
  return `<div class="msg ${mine ? "mine" : ""}">
    ${anonymous && !mine ? `<span class="avatar avatar-sm">🕶️</span>` : avatarHTML(senderProfile, true)}
    <div class="bubble">
      <div class="sender">${mine ? nameLink(me.id, "إنت") : (anonymous ? uesc(senderLabel) : nameLink(m.sender_id, senderLabel))} · ${fmtTime(m.created_at)}${mine && "read_at" in m
        ? (m.read_at ? '<span class="read-tick seen">✓✓ اتقرت</span>' : '<span class="read-tick">✓ اتبعتت</span>') : ""}</div>
      <div>${content}</div>
      ${deletable && isMainAdmin() ? `<button class="btn-del-msg" data-del-chat="${m.id}">🗑️ مسح</button>` : ""}
    </div></div>`;
}
// مكوّن شات عام: onSend(kind, body, mediaUrl)
// anonymous=true للمحادثة السرية: صورة الطرف التاني ما تظهرش أبداً
function chatHTML(messages, labelFor, anonymous, deletable) {
  return `<div class="chat-box" id="chatBox">
      ${messages.length ? messages.map((m) => messageBubble(m, anonymous ? null : profileById(m.sender_id), labelFor(m), anonymous, deletable)).join("")
        : `<p class="muted" style="text-align:center">لسه مفيش رسايل. ابعت أول رسالة 👋</p>`}
    </div>
    <div id="mediaPanel" class="media-panel" hidden>
      <div class="chips">
        <button class="chip active" data-media-tab="emoji">😀 إيموجي</button>
        <button class="chip" data-media-tab="sticker">🏷️ استيكرات</button>
        <button class="chip" data-media-tab="gif">🎞️ GIF</button>
        <button class="chip" data-media-tab="image">🖼️ صورة</button>
      </div>
      <div data-media-pane="emoji"><div class="emoji-grid">${EMOJIS.map((e) => `<button data-emoji="${e}">${e}</button>`).join("")}</div></div>
      <div data-media-pane="sticker" hidden><div class="sticker-grid">${STICKERS.map((s) => `<button class="sticker" data-sticker="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>
      <div data-media-pane="gif" hidden>
        <div class="gif-grid">${GIFS.map((g) => `<button class="gif-tile" data-gif="${g.e}">${g.e}<small>${g.label}</small></button>`).join("")}</div>
        <label class="btn btn-small" style="margin-top:.6rem">ارفع GIF من موبايلك<input type="file" accept="image/gif" data-gif-upload hidden></label>
      </div>
      <div data-media-pane="image" hidden>
        <label class="btn btn-small">اختار صورة من موبايلك<input type="file" accept="image/*" data-image-upload hidden></label>
      </div>
    </div>
    <div class="chat-composer">
      <button class="icon-btn" id="mediaToggle" type="button" aria-label="إيموجي واستيكرات">😀</button>
      <input id="chatInput" placeholder="اكتب رسالة...">
      <button class="btn btn-primary btn-small" id="chatSend">ابعت</button>
    </div>`;
}
function bindChat(onSend) {
  const box = $("#chatBox"); if (box) box.scrollTop = box.scrollHeight;
  const sendText = () => {
    const input = $("#chatInput");
    if (!input.value.trim()) return;
    const onlyEmoji = /^[\p{Emoji}\s]+$/u.test(input.value.trim());
    onSend(onlyEmoji ? "emoji" : "text", input.value.trim(), null);
    input.value = "";
  };
  $("#chatSend").addEventListener("click", sendText);
  $("#chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter") sendText(); });
  $("#mediaToggle").addEventListener("click", () => { $("#mediaPanel").hidden = !$("#mediaPanel").hidden; });
  $$("[data-media-tab]").forEach((tab) => tab.addEventListener("click", () => {
    $$("[data-media-tab]").forEach((t) => t.classList.toggle("active", t === tab));
    $$("[data-media-pane]").forEach((p) => { p.hidden = p.dataset.mediaPane !== tab.dataset.mediaTab; });
  }));
  $$("[data-emoji]").forEach((b) => b.addEventListener("click", () => { $("#chatInput").value += b.dataset.emoji; $("#chatInput").focus(); }));
  $$("[data-sticker]").forEach((b) => b.addEventListener("click", () => onSend("sticker", b.dataset.sticker, null)));
  $$("[data-gif]").forEach((b) => b.addEventListener("click", () => onSend("gif", b.dataset.gif, null)));
  const gifUpload = $("[data-gif-upload]");
  if (gifUpload) gifUpload.addEventListener("change", () => readImageFile(gifUpload.files[0], (url) => onSend("image", "", url)));
  const imgUpload = $("[data-image-upload]");
  if (imgUpload) imgUpload.addEventListener("change", () => readImageFile(imgUpload.files[0], (url) => onSend("image", "", url)));
}

/* ---------- المجموعات ---------- */
const isGroupMember = (gid) => data.groupMembers.some((g) => g.group_id === gid && g.member_id === me.id);
const groupMemberCount = (gid) => data.groupMembers.filter((g) => g.group_id === gid).length;

function viewGroups() {
  return `${sectionHead("👥 مجموعات الجالية", canModerate() ? `<button class="btn btn-primary btn-small" id="newGroupBtn">+ مجموعة جديدة</button>` : "")}
  <p class="muted">كل مجموعة لها منشوراتها وشاتها. انضم للمجموعات اللي تهمك عشان توصلك تنبيهاتها.</p>
  <div class="groups-circles">
  ${data.groups.map((g, i) => `<div class="group-circle-wrap">
    <button class="group-circle gc-${i % 6}${isGroupMember(g.id) ? " joined" : ""}" data-open-group="${g.id}">
      <span class="group-circle-icon">${esc(g.icon || "👥")}</span>
      <span class="group-circle-name">${uesc(g.name)}</span>
      <span class="group-circle-count">${groupMemberCount(g.id)} عضو</span>
    </button>
    <div class="group-circle-actions">
      <button class="btn btn-small ${isGroupMember(g.id) ? "" : "btn-primary"}" data-join-group="${g.id}">${isGroupMember(g.id) ? "اخرج" : "انضم"}</button>
      ${isMainAdmin() ? `<button class="btn btn-small" data-edit-group="${g.id}">✏️ تعديل الاسم</button>` : ""}
      ${canModerate() ? `<button class="btn btn-small btn-danger" data-del-group="${g.id}">🗑️ حذف</button>` : ""}
    </div></div>`).join("")}
  </div>`;
}
function afterGroups() {
  $$("[data-open-group]").forEach((b) => b.addEventListener("click", () => {
    if (b.classList.contains("opening")) return;
    b.classList.add("opening");
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => go("group", { id: b.dataset.openGroup, tab: "posts" }), reduced ? 0 : 480);
  }));
  $$("[data-join-group]").forEach((b) => b.addEventListener("click", () => toggleGroup(b.dataset.joinGroup)));
  $$("[data-edit-group]").forEach((b) => b.addEventListener("click", () => editGroupForm(b.dataset.editGroup)));
  $$("[data-del-group]").forEach((b) => b.addEventListener("click", async () => {
    if (!canModerate()) { toast("حذف المجموعات للأدمن أو مساعد الأدمن بس."); return; }
    const g = data.groups.find((x) => x.id === b.dataset.delGroup);
    if (!confirm(`تحذف مجموعة «${g ? g.name : ""}» نهائياً؟ منشوراتها وشاتها هيتمسحوا.`)) return;
    try { await sbDelete("groups", b.dataset.delGroup); toast("المجموعة اتحذفت"); refresh(); } catch (e) {}
  }));
  const newGroupBtn = $("#newGroupBtn");
  if (newGroupBtn) newGroupBtn.addEventListener("click", () => {
    if (!requireAccount("تعمل مجموعة")) return;
    if (!canModerate()) { toast("إنشاء المجموعات للأدمن أو مساعد الأدمن بس."); return; }
    openModal("مجموعة جديدة", `
      <label>اسم المجموعة</label><input id="ng-name" placeholder="مثال: مصريين مالمو">
      <label>وصف بسيط</label><input id="ng-desc">
      <label>أيقونة (إيموجي)</label><input id="ng-icon" value="👥" maxlength="4">
      <button class="btn btn-primary" id="ng-save">اعمل المجموعة</button>`);
    $("#ng-save").addEventListener("click", async () => {
      const name = $("#ng-name").value.trim(); if (!name) { toast("اكتب اسم المجموعة"); return; }
      const row = { id: uid(), name, description: $("#ng-desc").value.trim(), icon: $("#ng-icon").value.trim() || "👥", created_by: me.id };
      if (mode === "supabase") {
        const created = await sbInsert("groups", { name: row.name, description: row.description, icon: row.icon, created_by: me.id });
        await sbInsert("group_members", { group_id: created.id, member_id: me.id });
      } else {
        data.groups.push(row);
        data.groupMembers.push({ group_id: row.id, member_id: me.id });
      }
      closeModal(); refresh();
    });
  });
}
async function toggleGroup(gid) {
  if (!requireAccount("تنضم للمجموعات")) return;
  if (mode === "supabase") {
    if (isGroupMember(gid)) await sb.from("group_members").delete().eq("group_id", gid).eq("member_id", me.id);
    else await sbInsert("group_members", { group_id: gid, member_id: me.id });
  } else {
    if (isGroupMember(gid)) data.groupMembers = data.groupMembers.filter((g) => !(g.group_id === gid && g.member_id === me.id));
    else data.groupMembers.push({ group_id: gid, member_id: me.id });
  }
  refresh();
}

/* تعديل اسم المجموعة ووصفها وأيقونتها — للأدمن الرئيسي وحده */
function editGroupForm(gid) {
  if (!isMainAdmin()) { toast("تعديل أسماء المجموعات للأدمن الرئيسي بس."); return; }
  const g = data.groups.find((x) => x.id === gid);
  if (!g) return;
  openModal("تعديل المجموعة", `
    <label>اسم المجموعة</label><input id="eg-name" value="${esc(g.name)}">
    <label>وصف بسيط</label><input id="eg-desc" value="${esc(g.description || "")}">
    <label>أيقونة (إيموجي)</label><input id="eg-icon" value="${esc(g.icon || "👥")}" maxlength="4">
    <button class="btn btn-primary" id="eg-save">احفظ التعديل</button>`);
  $("#eg-save").addEventListener("click", async () => {
    const name = $("#eg-name").value.trim();
    if (!name) { toast("اكتب اسم المجموعة"); return; }
    const patch = { name, description: $("#eg-desc").value.trim(), icon: $("#eg-icon").value.trim() || "👥" };
    try {
      if (mode === "supabase") {
        const { data: updated, error } = await sb.from("groups").update(patch).eq("id", gid).select();
        if (error) throw error;
        if (!updated || !updated.length) { toast("معرفناش نحفظ التعديل. اتأكد إنك داخل بحساب الأدمن وجرّب تاني."); return; }
      }
      Object.assign(g, patch);
      closeModal(); toast("اتحفظ تعديل المجموعة"); refresh();
    } catch (e) { toast(friendlyError(e)); }
  });
}
function viewGroup() {
  const g = data.groups.find((x) => x.id === view.params.id);
  if (!g) return emptyBox("المجموعة دي مش موجودة.");
  const tab = view.params.tab || "posts";
  const member = isGroupMember(g.id);
  const posts = data.posts.filter((p) => p.group_id === g.id);
  const messages = data.chat.filter((m) => m.group_id === g.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const members = data.groupMembers.filter((x) => x.group_id === g.id);
  let body = "";
  if (tab === "posts") body = (member ? `<button class="btn btn-primary" id="groupPostBtn">+ منشور جديد</button>` : "")
    + (posts.length ? posts.map(postCard).join("") : emptyBox("لسه مفيش منشورات في المجموعة دي."));
  else if (tab === "chat") body = member ? chatHTML(messages, (m) => displayName(m.sender_id), false, true)
    : emptyBox("انضم للمجموعة الأول عشان تشارك في الشات.");
  else body = members.length ? members.map((m) => `<div class="card person-card"><div class="person-main">${avatarHTML(profileById(m.member_id))}
      <div class="person-info"><div class="person-name"><strong>${nameLink(m.member_id)}</strong></div><div class="muted person-meta">${uesc((profileById(m.member_id) || {}).city || "")}</div></div>
      ${m.member_id !== me.id ? `<button class="btn btn-small person-profile-btn" data-dm="${m.member_id}">رسالة خاصة</button>` : ""}</div></div>`).join("")
    : emptyBox("لسه مفيش أعضاء. كن أول واحد ينضم.");
  return `<button class="btn btn-small" id="backGroups">→ كل المجموعات</button>
  <div class="card group-hero"><div class="group-hero-circle"><span>${esc(g.icon || "👥")}</span></div>
    <h2 class="group-hero-name">${uesc(g.name)}</h2>
    <div class="muted group-hero-meta">${g.description ? uesc(g.description) + " · " : ""}${members.length} عضو</div>
    <div class="group-hero-actions">
      <button class="btn btn-small ${member ? "" : "btn-primary"}" id="joinBtn">${member ? "اخرج من المجموعة" : "انضم"}</button>
      <button class="btn btn-small btn-primary" data-tab="chat">💬 الشات</button>
      ${isMainAdmin() ? '<button class="btn btn-small" id="editGroupBtn">✏️ تعديل اسم المجموعة</button>' : ""}
      ${canModerate() ? '<button class="btn btn-small btn-danger" id="delGroupBtn">🗑️ حذف المجموعة</button>' : ""}
    </div></div>
  <div class="chips">
    <button class="chip ${tab === "posts" ? "active" : ""}" data-tab="posts">المنشورات</button>
    <button class="chip ${tab === "chat" ? "active" : ""}" data-tab="chat">الشات</button>
    <button class="chip ${tab === "members" ? "active" : ""}" data-tab="members">الأعضاء</button>
  </div>${body}`;
}
function afterGroup() {
  const gid = view.params.id;
  $("#backGroups").addEventListener("click", () => go("groups"));
  $("#joinBtn").addEventListener("click", () => toggleGroup(gid));
  const editGroupBtn = $("#editGroupBtn");
  if (editGroupBtn) editGroupBtn.addEventListener("click", () => editGroupForm(gid));
  const delGroupBtn = $("#delGroupBtn");
  if (delGroupBtn) delGroupBtn.addEventListener("click", async () => {
    if (!canModerate()) { toast("حذف المجموعات للأدمن أو مساعد الأدمن بس."); return; }
    if (!confirm("تحذف المجموعة دي نهائياً؟ منشوراتها وشاتها هيتمسحوا.")) return;
    try { await sbDelete("groups", gid); toast("المجموعة اتحذفت"); go("groups"); refresh(); } catch (e) {}
  });
  $$("[data-tab]").forEach((b) => b.addEventListener("click", () => go("group", { id: gid, tab: b.dataset.tab })));
  const postBtn = $("#groupPostBtn");
  if (postBtn) postBtn.addEventListener("click", () => postForm(gid));
  bindPostCards();
  $$("[data-dm]").forEach((b) => b.addEventListener("click", () => go("dm", { id: b.dataset.dm })));
  if ((view.params.tab || "posts") === "chat" && isGroupMember(gid)) {
    $$("[data-del-chat]").forEach((b) => b.addEventListener("click", async () => {
      if (!isMainAdmin()) { toast("حذف رسايل الشات للأدمن الرئيسي بس"); return; }
      if (!confirm("تمسح الرسالة دي نهائياً؟")) return;
      try {
        if (mode === "supabase") {
          const { data: gone, error } = await sb.from("chat_messages").delete().eq("id", b.dataset.delChat).select();
          if (error) { toast(friendlyError(error)); return; }
          if (!gone || !gone.length) { toast("حذف رسايل الشات للأدمن الرئيسي بس"); return; }
        } else data.chat = data.chat.filter((x) => x.id !== b.dataset.delChat);
      } catch (e) { return; }
      toast("اتمسح"); refresh();
    }));
    bindChat(async (kind, body, mediaUrl) => {
      if (!requireAccount("تكتب في الشات")) return;
      const row = { id: uid(), group_id: gid, sender_id: me.id, kind, body, media_url: mediaUrl, created_at: nowISO() };
      if (mode === "supabase") await sbInsert("chat_messages", { group_id: gid, sender_id: me.id, kind, body, media_url: mediaUrl });
      else data.chat.push(row);
      refresh();
    });
  }
}

/* ---------- الناس والعائلات ---------- */
let peopleTab = "people", peopleCity = "all", peopleSearch = "";
function viewPeople() {
  let body = "";
  if (peopleTab === "people") {
    let list = data.profiles.slice();
    if (peopleCity !== "all") list = list.filter((p) => p.city === peopleCity);
    if (peopleSearch) list = list.filter((p) =>
      [p.display_name, p.city, p.job].filter(Boolean).join(" ").includes(peopleSearch));
    body = `<input id="peopleSearch" placeholder="🔎 دور بالاسم أو المدينة أو الشغل" value="${esc(peopleSearch)}">
    <div class="chips">
      <button class="chip ${peopleCity === "all" ? "active" : ""}" data-city="all">كل المدن</button>
      ${myProfile().city ? `<button class="chip ${peopleCity === myProfile().city ? "active" : ""}" data-city="${esc(myProfile().city)}">📍 مدينتي: ${uesc(myProfile().city)}</button>` : ""}
      ${cities().map((c) => `<button class="chip ${peopleCity === c ? "active" : ""}" data-city="${esc(c)}">${uesc(c)} (${data.profiles.filter((p) => p.city === c).length})</button>`).join("")}
    </div>
    <p class="muted">${list.length} عضو</p>
    ${list.length ? list.map((p) => `<div class="card person-card">
      <div class="person-main">${avatarHTML(p)}
        <div class="person-info">
          <div class="person-name"><strong>${nameLink(p.id, p.display_name || "عضو جديد")}</strong>${roleBadge(p)}${statusBadge(p)}</div>
          <div class="muted person-meta">${[p.city, p.job].filter(Boolean).map(uesc).join(" · ")}${p.age ? ` · ${p.age} سنة` : ""}</div>
        </div>
        <button class="btn btn-small person-profile-btn" data-person="${p.id}">البروفايل</button>
      </div>
      ${isMainAdmin() && p.id !== me.id && !p.is_admin ? `<div class="admin-manage"><span class="admin-manage-label">⋯ إدارة</span><div class="admin-manage-btns"><button class="btn btn-small ${p.is_moderator ? "btn-danger" : "btn-primary"}" data-toggle-mod="${p.id}">${p.is_moderator ? "شيل الترقية" : "رقّيه مساعد أدمن"}</button>${adminStatusButtons(p)}</div></div>` : ""}
    </div>`).join("")
      : emptyBox("مفيش أعضاء مطابقين لسه. البرنامج بيبدأ فاضي وبيكبر بأعضائه.")}`;
  } else {
    body = `<button class="btn btn-primary" id="newFamilyBtn">+ اعمل عيلة</button>
    ${data.families.length ? data.families.map((f) => {
      const members = data.familyMembers.filter((m) => m.family_id === f.id);
      const joined = members.some((m) => m.member_id === me.id);
      return `<div class="card"><h3>👨‍👩‍👧‍👦 ${uesc(f.name)}</h3>
        <p class="muted">${uesc(f.city || "")}${f.description ? " — " + uesc(f.description) : ""}</p>
        <p>${members.length ? members.map((m) => nameLink(m.member_id) + (m.relation ? ` (${uesc(m.relation)})` : "")).join("، ") : "لسه مفيش أعضاء"}</p>
        <div class="actions"><button class="btn btn-small ${joined ? "" : "btn-primary"}" data-join-family="${f.id}">${joined ? "اخرج من العيلة" : "انضم للعيلة"}</button>${canDelete(f.created_by || f.owner_id) ? `<button class="btn btn-small btn-danger" data-del-family="${f.id}">🗑️ مسح</button>` : ""}</div></div>`;
    }).join("") : emptyBox("لسه مفيش عائلات مسجلة. اعمل عيلتك واربط أفرادها ببعض.")}`;
  }
  return `${sectionHead("🧑‍🤝‍🧑 الناس والعائلات")}
  <div class="chips">
    <button class="chip ${peopleTab === "people" ? "active" : ""}" data-people-tab="people">الناس</button>
    <button class="chip ${peopleTab === "families" ? "active" : ""}" data-people-tab="families">العائلات</button>
  </div>${body}`;
}
/* أزرار تجميد/حظر/إغلاق الحساب — للأدمن الرئيسي فقط */
function adminStatusButtons(prof) {
  if (!isMainAdmin() || !prof || prof.id === me.id || prof.is_admin) return "";
  const st = accountStatus(prof);
  const btn = (action, label, danger) => `<button class="btn btn-small ${danger ? "btn-danger" : "btn-primary"}" data-account-status="${action}" data-target="${prof.id}">${label}</button>`;
  return `<span class="admin-status-actions">${st === "frozen" ? btn("active", "فك التجميد") : btn("frozen", "🧊 تجميد الحساب", true)}${st === "banned" ? btn("active", "فك الحظر") : btn("banned", "🚫 حظر الحساب", true)}${st === "closed" ? btn("active", "إعادة فتح الحساب") : btn("closed", "🔒 إغلاق الحساب", true)}${st === "hidden" ? btn("active", "إلغاء الإخفاء") : btn("hidden", "🙈 إخفاء الحساب", true)}</span>`;
}
function bindAccountStatus() {
  $$("[data-account-status]").forEach((b) => b.addEventListener("click", async () => {
    if (!isMainAdmin()) { toast("إجراءات الحسابات للأدمن الرئيسي بس"); return; }
    const target = profileById(b.dataset.target);
    if (!target || target.id === me.id || target.is_admin) return;
    const next = b.dataset.accountStatus;
    const asks = { frozen: "تجمّد حساب العضو ده؟ مش هيقدر ينشر أو يعلّق أو يبعت رسايل لحد ما تفك التجميد.",
      banned: "تحظر حساب العضو ده؟ مش هيقدر ينشر أو يعلّق أو يبعت رسايل لحد ما تفك الحظر.",
      closed: "تقفل حساب العضو ده نهائياً؟ مش هيقدر يستخدم البرنامج لحد ما تعيد فتحه.",
      hidden: "تخفي حساب العضو ده عن الجميع؟ مش هيظهر لأي حد غيرك، ومش هيقدر ينشر أو يكتب أو يعمل أي حاجة لحد ما تلغي الإخفاء.",
      active: "ترجع حساب العضو ده نشط من جديد؟" };
    if (!confirm(asks[next] || asks.active)) return;
    try {
      const { data: updated, error } = await sb.from("profiles")
        .update({ account_status: next }).eq("id", target.id).select();
      if (error) { toast(friendlyError(error)); return; }
      if (!updated || !updated.length) { toast("إجراءات الحسابات للأدمن الرئيسي بس"); return; }
    } catch (e) { return; }
    toast({ frozen: "اتجمد الحساب", banned: "اتحظر الحساب", closed: "اتقفل الحساب", hidden: "اتخفى الحساب عن الجميع", active: "رجع الحساب نشط" }[next]);
    refresh();
  }));
}
function bindToggleModerator() {
  $$("[data-toggle-mod]").forEach((b) => b.addEventListener("click", async () => {
    if (!isMainAdmin()) { toast("الترقية للأدمن الرئيسي بس"); return; }
    const target = profileById(b.dataset.toggleMod);
    if (!target || target.id === me.id || target.is_admin) return;
    const promote = !target.is_moderator;
    if (!confirm(promote ? "ترقّي العضو ده لمساعد أدمن؟ هيقدر يساعد في حذف وتعديل المحتوى وإدارة المجموعات."
                         : "تشيل ترقية مساعد الأدمن من العضو ده؟")) return;
    try {
      const { data: updated, error } = await sb.from("profiles")
        .update({ is_moderator: promote }).eq("id", target.id).select();
      if (error) { toast(friendlyError(error)); return; }
      if (!updated || !updated.length) { toast("الترقية للأدمن الرئيسي بس"); return; }
    } catch (e) { return; }
    toast(promote ? "بقى مساعد أدمن" : "اتشالت الترقية");
    refresh();
  }));
}
function afterPeople() {
  bindToggleModerator(); bindAccountStatus();
  $$("[data-people-tab]").forEach((b) => b.addEventListener("click", () => { peopleTab = b.dataset.peopleTab; render(); }));
  const search = $("#peopleSearch");
  if (search) search.addEventListener("input", () => { peopleSearch = search.value; const pos = search.selectionStart; render(); const s = $("#peopleSearch"); s.focus(); s.setSelectionRange(pos, pos); });
  $$("[data-city]").forEach((b) => b.addEventListener("click", () => { peopleCity = b.dataset.city; render(); }));
  $$("[data-person]").forEach((b) => b.addEventListener("click", () => go("person", { id: b.dataset.person })));
  const nf = $("#newFamilyBtn");
  if (nf) nf.addEventListener("click", () => {
    if (!requireAccount("تعمل عيلة")) return;
    openModal("عيلة جديدة", `
      <label>اسم العيلة</label><input id="fam-name" placeholder="مثال: عيلة حسن">
      <label>المدينة</label><input id="fam-city">
      <label>وصف بسيط</label><input id="fam-desc">
      <button class="btn btn-primary" id="fam-save">اعمل العيلة</button>`);
    $("#fam-save").addEventListener("click", async () => {
      const name = $("#fam-name").value.trim(); if (!name) { toast("اكتب اسم العيلة"); return; }
      const row = { id: uid(), name, city: $("#fam-city").value.trim(), description: $("#fam-desc").value.trim(), created_by: me.id };
      if (mode === "supabase") {
        const created = await sbInsert("families", { name: row.name, city: row.city, description: row.description, created_by: me.id });
        await sbInsert("family_members", { family_id: created.id, member_id: me.id, relation: "" });
      } else {
        data.families.push(row);
        data.familyMembers.push({ family_id: row.id, member_id: me.id, relation: "" });
      }
      closeModal(); refresh();
    });
  });
  $$("[data-del-family]").forEach((btn) => btn.addEventListener("click", async () => {
    const fam = data.families.find((x) => x.id === btn.dataset.delFamily);
    await deleteContent("families", btn.dataset.delFamily, fam && (fam.created_by || fam.owner_id),
      "تمسح العيلة دي نهائياً؟", () => { data.families = data.families.filter((x) => x.id !== btn.dataset.delFamily); });
  }));
  $$("[data-join-family]").forEach((b) => b.addEventListener("click", async () => {
    if (!requireAccount("تنضم لعيلة")) return;
    const fid = b.dataset.joinFamily;
    const joined = data.familyMembers.some((m) => m.family_id === fid && m.member_id === me.id);
    if (mode === "supabase") {
      if (joined) await sb.from("family_members").delete().eq("family_id", fid).eq("member_id", me.id);
      else await sbInsert("family_members", { family_id: fid, member_id: me.id, relation: "" });
    } else {
      if (joined) data.familyMembers = data.familyMembers.filter((m) => !(m.family_id === fid && m.member_id === me.id));
      else data.familyMembers.push({ family_id: fid, member_id: me.id, relation: "" });
    }
    refresh();
  }));
}

function viewPerson() {
  const p = profileById(view.params.id);
  if (!p) return emptyBox("العضو ده مش موجود.");
  const gallery = data.photos.filter((x) => x.owner_id === p.id);
  const isMe = p.id === me.id;
  return `<button class="btn btn-small" id="backPeople">→ الناس</button>
  <div class="card" style="text-align:center">
    <div style="display:flex;justify-content:center">${avatarHTML(p)}</div>
    <h2>${p.display_name ? uesc(p.display_name) : "عضو جديد"}${roleBadge(p)}${statusBadge(p)}</h2>
    <p class="muted">${[p.city, p.origin_city ? "من " + p.origin_city : "", p.job].filter(Boolean).map(esc).join(" · ")}</p>
    <p>${[p.age ? "السن: " + p.age : "", p.height_cm ? "الطول: " + p.height_cm + " سم" : ""].filter(Boolean).join(" · ")}</p>
    ${p.bio ? `<p>${uesc(p.bio)}</p>` : ""}
    <p>${p.address ? `📍 ${uesc(p.address)}` : `<span class="muted">العنوان مخفي باختيار صاحبه</span>`}</p>
    ${p.phone ? `<p>📞 تليفون: <a href="tel:${esc(p.phone.replace(/[^+0-9]/g, ""))}">${esc(p.phone)}</a></p>` : ""}
    ${p.whatsapp ? `<p>💬 واتساب: <a href="https://wa.me/${esc(p.whatsapp.replace(/[^0-9]/g, ""))}" target="_blank" rel="noopener">${esc(p.whatsapp)}</a></p>` : ""}
    ${!isMe && isMainAdmin() ? `<div class="admin-private-box">
      <p class="muted">🔐 بيانات خاصة — مش باينة للأعضاء.</p>
      <button class="btn btn-small" id="adminPrivateBtn" type="button">عرض العنوان والأرقام</button>
      <div id="adminPrivateData" role="status"></div>
    </div>` : ""}
    ${!isMe ? `<div class="actions" style="justify-content:center">
      <button class="btn btn-primary btn-small" id="dmBtn">💬 رسالة خاصة</button>
      <button class="btn btn-small" id="reportBtn">🚩 إبلاغ</button>
      </div>
      ${isMainAdmin() && !p.is_admin ? `<div class="admin-manage admin-manage-center"><span class="admin-manage-label">⋯ إدارة</span><div class="admin-manage-btns"><button class="btn btn-small ${p.is_moderator ? "btn-danger" : "btn-primary"}" data-toggle-mod="${p.id}">${p.is_moderator ? "شيل ترقية مساعد الأدمن" : "رقّيه مساعد أدمن"}</button>${adminStatusButtons(p)}</div></div>` : ""}` : ""}
  </div>
  ${sectionHead("🖼️ معرض الصور")}
  ${gallery.length ? `<div class="gallery">${gallery.map((g) => `<img loading="lazy" decoding="async" src="${esc(g.photo_url)}" alt="" data-zoom="${esc(g.photo_url)}">`).join("")}</div>`
    : emptyBox("لسه مفيش صور في المعرض.")}`;
}
function afterPerson() {
  bindToggleModerator(); bindAccountStatus();
  const adminPrivateBtn = $("#adminPrivateBtn");
  if (adminPrivateBtn) adminPrivateBtn.addEventListener("click", async () => {
    const box = $("#adminPrivateData");
    if (!isMainAdmin() || !sb) return;
    adminPrivateBtn.disabled = true;
    if (box) box.innerHTML = `<p class="muted">بنجهز البيانات الخاصة…</p>`;
    try {
      const { data: priv, error } = await sb.rpc("admin_member_private", { member_id: view.params.id });
      if (error || !priv) throw error || new Error("no private data");
      const line = (label, value, shown) => `<p>${label}: <strong>${value ? esc(value) : "مش مكتوب"}</strong> <span class="muted">(${shown ? "باين للأعضاء" : "مخفي عن الأعضاء"})</span></p>`;
      if (box) box.innerHTML =
        line("📍 العنوان", priv.address, priv.show_address) +
        line("📞 التليفون", priv.phone, priv.show_phone) +
        line("💬 واتساب", priv.whatsapp, priv.show_whatsapp);
    } catch (e) {
      if (box) box.innerHTML = `<p class="muted">البيانات الخاصة لسه بتجهز، هتشتغل أول ما تتفعّل في قاعدة البيانات.</p>`;
    }
    adminPrivateBtn.disabled = false;
  });
  $("#backPeople").addEventListener("click", () => go("people"));
  const dm = $("#dmBtn"); if (dm) dm.addEventListener("click", () => go("dm", { id: view.params.id }));
  const rep = $("#reportBtn");
  if (rep) rep.addEventListener("click", async () => {
    if (!requireAccount("تبلغ")) return;
    const reason = prompt("سبب الإبلاغ؟");
    if (reason === null) return;
    try {
      if (mode === "supabase") await sbInsert("reports", { reporter_id: me.id, target_type: "member", target_id: view.params.id, reason });
    } catch (e) { toast("معرفناش نبعت البلاغ دلوقتي، جرّب تاني"); return; }
    toast("وصلنا بلاغك، شكراً إنك بتحافظ على المجتمع");
  });
  $$("[data-zoom]").forEach((img) => img.addEventListener("click", () =>
    openModal("صورة", `<img loading="lazy" decoding="async" src="${esc(img.dataset.zoom)}" style="width:100%;border-radius:14px" alt="">`)));
}

/* ---------- الرسايل الخاصة ---------- */
function conversations() {
  const map = new Map();
  data.dms.filter((m) => m.sender_id === me.id || m.receiver_id === me.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .forEach((m) => {
      const other = m.sender_id === me.id ? m.receiver_id : m.sender_id;
      if (!map.has(other)) map.set(other, { other, last: m, unread: 0 });
      if (m.receiver_id === me.id && !m.read_at) map.get(other).unread++;
    });
  return [...map.values()];
}
const msgPreview = (m) => ({ text: m.body, image: "📷 صورة", gif: "🎞️ GIF", sticker: "🏷️ استيكر", emoji: m.body }[m.kind] || m.body);
function viewMessages() {
  const convs = conversations();
  return `${sectionHead("💬 رسايلي")}
  ${convs.length ? convs.map((c) => `<div class="card person-card" data-open-dm="${c.other}" style="cursor:pointer"><div class="person-main">
    ${avatarHTML(profileById(c.other))}
    <div class="person-info"><div class="person-name"><strong>${nameLink(c.other)}</strong></div>
    <div class="muted person-meta">${uesc(msgPreview(c.last))}</div></div>
    ${c.unread ? `<span class="tag tag-red">جديد ${c.unread}</span>` : ""}
    <small class="muted msg-time">${fmtTime(c.last.created_at)}</small></div></div>`).join("")
    : emptyBox("لسه مفيش محادثات. ادخل بروفايل أي عضو وابعتله رسالة خاصة.")}`;
}
function afterMessages() {
  $$("[data-open-dm]").forEach((el) => el.addEventListener("click", () => go("dm", { id: el.dataset.openDm })));
}
function viewDM() {
  const other = view.params.id;
  const messages = data.dms.filter((m) =>
    (m.sender_id === me.id && m.receiver_id === other) || (m.sender_id === other && m.receiver_id === me.id))
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  return `<button class="btn btn-small" id="backMsgs">→ رسايلي</button>
  <div class="card row">${avatarHTML(profileById(other), true)}<strong>${nameLink(other)}</strong></div>
  ${chatHTML(messages, () => displayName(other))}`;
}
async function afterDM() {
  const other = view.params.id;
  $("#backMsgs").addEventListener("click", () => go("messages"));
  // تعليم رسايل الطرف التاني كمقروءة
  const unread = data.dms.filter((m) => m.sender_id === other && m.receiver_id === me.id && !m.read_at);
  if (unread.length) {
    try {
      if (mode === "supabase") await sb.from("direct_messages").update({ read_at: nowISO() })
        .eq("sender_id", other).eq("receiver_id", me.id).is("read_at", null);
    } catch (e) { console.warn("mark read", e && e.message); }
    unread.forEach((m) => { m.read_at = nowISO(); });
    saveLocal(); updateBadges();
  }
  bindChat(async (kind, body, mediaUrl) => {
    if (!requireAccount("تبعت رسايل")) return;
    const row = { id: uid(), sender_id: me.id, receiver_id: other, kind, body, media_url: mediaUrl, read_at: null, created_at: nowISO() };
    if (mode === "supabase") await sbInsert("direct_messages", { sender_id: me.id, receiver_id: other, kind, body, media_url: mediaUrl });
    else data.dms.push(row);
    refresh();
  });
}

/* ---------- مساعدة وخدمات ---------- */
let serviceFilter = { type: "all", cat: "all", city: "all" };
function viewServices() {
  let list = data.services.slice();
  if (serviceFilter.type !== "all") list = list.filter((s) => s.listing_type === serviceFilter.type);
  if (serviceFilter.cat !== "all") list = list.filter((s) => s.category === serviceFilter.cat);
  if (serviceFilter.city !== "all") list = list.filter((s) => s.city === serviceFilter.city);
  return `${sectionHead("🤝 مساعدة وخدمات", `<button class="btn btn-primary btn-small" id="newServiceBtn">+ إعلان جديد</button>`)}
  <p class="muted">اطلب مساعدة أو اعرض خدمة: ترجمة، توصيلة، شغل، سكن، دروس، تصليح، أكل، أو ورق ومعاملات.</p>
  <div class="chips">
    <button class="chip ${serviceFilter.type === "all" ? "active" : ""}" data-svc-type="all">الكل</button>
    <button class="chip ${serviceFilter.type === "need" ? "active" : ""}" data-svc-type="need">محتاج مساعدة</button>
    <button class="chip ${serviceFilter.type === "offer" ? "active" : ""}" data-svc-type="offer">بعرض خدمة</button>
  </div>
  <div class="chips">
    <button class="chip ${serviceFilter.cat === "all" ? "active" : ""}" data-svc-cat="all">كل الأنواع</button>
    ${Object.entries(SERVICE_CATS).map(([k, v]) => `<button class="chip ${serviceFilter.cat === k ? "active" : ""}" data-svc-cat="${k}">${v}</button>`).join("")}
  </div>
  <div class="chips">
    <button class="chip ${serviceFilter.city === "all" ? "active" : ""}" data-svc-city="all">كل المدن</button>
    ${cities().map((c) => `<button class="chip ${serviceFilter.city === c ? "active" : ""}" data-svc-city="${esc(c)}">${uesc(c)}</button>`).join("")}
  </div>
  ${list.length ? list.map((s) => {
    const owner = profileById(s.owner_id);
    return `<div class="card">
      <div class="row">${avatarHTML(owner, true)}<div><strong>${nameLink(s.owner_id)}</strong>
      <div class="muted">${uesc(s.city || "")} · ${fmtDate(s.created_at)}</div></div>
      <span class="tag ${s.listing_type === "need" ? "tag-red" : ""}" style="margin-inline-start:auto">${s.listing_type === "need" ? "محتاج" : "بعرض"} · ${SERVICE_CATS[s.category] || s.category}</span></div>
      <h3>${uesc(s.title)}</h3>${s.body ? `<p>${uesc(s.body)}</p>` : ""}
      <div class="actions">
        ${s.owner_id !== me.id ? `<button class="btn btn-primary btn-small" data-svc-dm="${s.owner_id}">💬 رسالة خاصة</button>` : ""}
        ${owner && owner.whatsapp ? `<a class="btn btn-small" href="https://wa.me/${esc(owner.whatsapp.replace(/[^0-9]/g, ""))}" target="_blank" rel="noopener">واتساب</a>` : ""}
        ${canDelete(s.owner_id) ? `<button class="btn btn-small btn-danger" data-del-service="${s.id}">🗑️ مسح</button>` : ""}
      </div></div>`;
  }).join("") : emptyBox("لسه مفيش إعلانات مطابقة. انشر أول طلب أو عرض.")}`;
}
function afterServices() {
  $$("[data-svc-type]").forEach((b) => b.addEventListener("click", () => { serviceFilter.type = b.dataset.svcType; render(); }));
  $$("[data-svc-cat]").forEach((b) => b.addEventListener("click", () => { serviceFilter.cat = b.dataset.svcCat; render(); }));
  $$("[data-svc-city]").forEach((b) => b.addEventListener("click", () => { serviceFilter.city = b.dataset.svcCity; render(); }));
  $$("[data-svc-dm]").forEach((b) => b.addEventListener("click", () => go("dm", { id: b.dataset.svcDm })));
  $$("[data-del-service]").forEach((b) => b.addEventListener("click", async () => {
    const svc = data.services.find((x) => x.id === b.dataset.delService);
    await deleteContent("service_listings", b.dataset.delService, svc && svc.owner_id,
      "تمسح الإعلان ده نهائياً؟", () => { data.services = data.services.filter((s) => s.id !== b.dataset.delService); });
  }));
  $("#newServiceBtn").addEventListener("click", () => {
    if (!requireAccount("تنشر إعلان خدمة")) return;
    openModal("إعلان مساعدة أو خدمة", `
      <label>النوع</label>
      <select id="svc-type"><option value="need">محتاج مساعدة</option><option value="offer">بعرض خدمة</option></select>
      <label>التصنيف</label>
      <select id="svc-cat">${Object.entries(SERVICE_CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      <label>العنوان</label><input id="svc-title" placeholder="مثال: محتاج ترجمة جواب من البلدية">
      <label>التفاصيل</label><textarea id="svc-body"></textarea>
      <label>المدينة</label><input id="svc-city" value="${esc(myProfile().city || "")}">
      <button class="btn btn-primary" id="svc-save">انشر</button>`);
    $("#svc-save").addEventListener("click", async () => {
      const title = $("#svc-title").value.trim(); if (!title) { toast("اكتب عنوان الأول"); return; }
      const row = { id: uid(), owner_id: me.id, listing_type: $("#svc-type").value, category: $("#svc-cat").value,
        title, body: $("#svc-body").value.trim(), city: $("#svc-city").value.trim(), created_at: nowISO() };
      if (mode === "supabase") { const { id, created_at, ...r } = row; await sbInsert("service_listings", r); }
      else data.services.unshift(row);
      closeModal(); refresh();
    });
  });
}

/* ---------- تقويم المناسبات ---------- */
let calCursor = new Date(); calCursor.setDate(1);
function viewCalendar() {
  const year = calCursor.getFullYear(), month = calCursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const events = upcomingEvents();
  const eventDays = new Set(events.filter((e) => {
    const d = new Date(e.event_at); return d.getFullYear() === year && d.getMonth() === month;
  }).map((e) => new Date(e.event_at).getDate()));
  let cells = ["الأحد","الاتنين","التلات","الأربع","الخميس","الجمعة","السبت"].map((d) => `<div class="dow">${d}</div>`).join("");
  for (let i = 0; i < firstDay; i++) cells += "<div></div>";
  for (let d = 1; d <= daysInMonth; d++) {
    cells += `<div class="day ${eventDays.has(d) ? "has-event" : ""}">${d}${eventDays.has(d) ? '<span class="dot"></span>' : ""}</div>`;
  }
  return `${sectionHead("📅 تقويم المناسبات")}
  <div class="card">
    <div class="row-between">
      <button class="btn btn-small" id="calPrev">الشهر اللي فات</button>
      <strong>${calCursor.toLocaleDateString(window.MSRYYN_I18N ? MSRYYN_I18N.locale() : "ar-EG", { month: "long", year: "numeric" })}</strong>
      <button class="btn btn-small" id="calNext">الشهر الجاي</button>
    </div>
    <div class="calendar-grid" style="margin-top:.7rem">${cells}</div>
  </div>
  ${sectionHead("كل اللي جاي")}
  ${events.length ? events.map(postCard).join("") : emptyBox("لسه مفيش مناسبات جاية بمعاد محدد.")}`;
}
function afterCalendar() {
  $("#calPrev").addEventListener("click", () => { calCursor.setMonth(calCursor.getMonth() - 1); render(); });
  $("#calNext").addEventListener("click", () => { calCursor.setMonth(calCursor.getMonth() + 1); render(); });
  bindPostCards();
}

/* ---------- التنبيهات ---------- */
function viewNotifications() {
  const mine = data.notifications.filter((n) => n.member_id === me.id);
  return `${sectionHead("🔔 التنبيهات", mine.some((n) => !n.read_at) ? `<button class="btn btn-small" id="readAllBtn">علّم الكل مقروء</button>` : "")}
  ${mine.length ? mine.map((n) => `<div class="card" style="${n.read_at ? "opacity:.65" : ""}">
    <strong>${uesc(n.title)}</strong>${n.read_at ? "" : ' <span class="tag tag-red">جديد</span>'}
    ${n.body ? `<p>${uesc(n.body)}</p>` : ""}<small class="muted">${fmtDate(n.created_at)}</small></div>`).join("")
    : emptyBox("مفيش تنبيهات. لما ينزل خبر في مجموعة انت فيها أو توصلك رسالة، هيظهر هنا.")}`;
}
function afterNotifications() {
  const btn = $("#readAllBtn");
  if (btn) btn.addEventListener("click", async () => {
    if (mode === "supabase") await sb.from("notifications").update({ read_at: nowISO() }).eq("member_id", me.id).is("read_at", null);
    data.notifications.forEach((n) => { n.read_at = n.read_at || nowISO(); });
    refresh();
  });
}

/* ---------- بروفايلي ---------- */
function viewProfile() {
  const p = myProfile();
  const gallery = data.photos.filter((x) => x.owner_id === me.id);
  return `${sectionHead("👤 بروفايلي")}
  <div class="card" style="text-align:center">
    <div style="display:flex;justify-content:center">${avatarHTML(p)}</div>
    <h2>${p.display_name ? uesc(p.display_name) : "لسه مكتبتش اسمك"}${isAdmin() ? ' <span class="tag tag-gold">🛡️ أدمن</span>' : (isModerator() ? ' <span class="tag">🛡️ مساعد أدمن</span>' : "")}</h2>
    <div class="actions" style="justify-content:center">
      <button class="btn btn-small" data-go="services">🤝 مساعدة وخدمات</button>
      <button class="btn btn-small" data-go="match">💍 ارتباط وزواج</button>
      <button class="btn btn-small" data-go="calendar">📅 التقويم</button>
      <button class="btn btn-small" data-go="notifications">🔔 التنبيهات</button>
    </div>
  </div>
  <div class="card">
    <h3>بياناتي</h3>
    <label>الاسم</label><input id="pr-name" value="${esc(p.display_name || "")}">
    <label>صورة البروفايل</label>
    <label class="btn btn-small">اختار صورة<input type="file" accept="image/*" id="pr-photo" hidden></label>
    <label>السن</label><input id="pr-age" type="number" min="16" max="110" value="${p.age ?? ""}">
    <label>الطول (سم)</label><input id="pr-height" type="number" min="100" max="230" value="${p.height_cm ?? ""}">
    <label>المدينة في السويد</label><input id="pr-city" value="${esc(p.city || "")}" placeholder="مثال: مالمو">
    <label>منين في مصر</label><input id="pr-origin" value="${esc(p.origin_city || "")}" placeholder="مثال: المنصورة">
    <label>الشغل</label><input id="pr-job" value="${esc(p.job || "")}">
    <label>نبذة عني</label><textarea id="pr-bio">${esc(p.bio || "")}</textarea>
    <label>العنوان (اختياري)</label><input id="pr-address" value="${esc(p.address || "")}">
    <div class="check-row"><input type="checkbox" id="pr-show-address" ${p.show_address ? "checked" : ""}>
      <label for="pr-show-address" style="margin:0">إظهار العنوان للأعضاء</label></div>
    <label>رقم التليفون (اختياري)</label><input id="pr-phone" value="${esc(p.phone || "")}" placeholder="+46...">
    <div class="check-row"><input type="checkbox" id="pr-show-phone" ${p.show_phone ? "checked" : ""}>
      <label for="pr-show-phone" style="margin:0">إظهار رقم التليفون للأعضاء</label></div>
    <label>رقم الواتساب (اختياري)</label><input id="pr-whatsapp" value="${esc(p.whatsapp || "")}" placeholder="+46...">
    <div class="check-row"><input type="checkbox" id="pr-show-whatsapp" ${p.show_whatsapp ? "checked" : ""}>
      <label for="pr-show-whatsapp" style="margin:0">إظهار رقم الواتساب للأعضاء</label></div>
    <p class="muted">خصوصيتك أولوية عندنا. العنوان والأرقام مخفيين أصلاً، ومش هيظهروا للأعضاء إلا لو فعّلت إظهار كل واحد بنفسك، وتقدر تغيّر اختيارك في أي وقت. بياناتك محفوظة بسرية ومحمية، ومش بتتشارك مع أي طرف خارجي.</p>
    <button class="btn btn-primary" id="pr-save">احفظ البروفايل</button>
  </div>
  <div class="card">
    <h3>🖼️ معرض صوري (${gallery.length}/12)</h3>
    ${gallery.length ? `<div class="gallery">${gallery.map((g) => `<span><img loading="lazy" decoding="async" src="${esc(g.photo_url)}" alt="" data-zoom="${esc(g.photo_url)}">
      <button class="btn btn-small btn-danger" data-del-photo="${g.id}">مسح</button></span>`).join("")}</div>`
      : `<p class="muted">لسه مفيش صور. ضيف صورك عشان الناس تعرفك.</p>`}
    ${gallery.length < 12 ? `<label class="btn btn-small" style="margin-top:.6rem">+ ضيف صورة<input type="file" accept="image/*" id="gallery-add" hidden></label>` : ""}
  </div>
  <button class="btn btn-danger" id="logoutBtn">تسجيل الخروج</button>`;
}
function afterProfile() {
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  let pendingPhoto = null;
  $("#pr-photo").addEventListener("change", (e) =>
    readImageFile(e.target.files[0], (url) => { pendingPhoto = url; toast("الصورة جاهزة، دوس احفظ"); }));
  $("#pr-save").addEventListener("click", async () => {
    const patch = {
      display_name: $("#pr-name").value.trim(),
      age: $("#pr-age").value ? Number($("#pr-age").value) : null,
      height_cm: $("#pr-height").value ? Number($("#pr-height").value) : null,
      city: $("#pr-city").value.trim(), origin_city: $("#pr-origin").value.trim(),
      job: $("#pr-job").value.trim(), bio: $("#pr-bio").value.trim(),
      show_address: $("#pr-show-address").checked, show_phone: $("#pr-show-phone").checked, show_whatsapp: $("#pr-show-whatsapp").checked
    };
    if (pendingPhoto) patch.photo_url = pendingPhoto;
    const address = $("#pr-address").value.trim(), phone = $("#pr-phone").value.trim(), whatsapp = $("#pr-whatsapp").value.trim();
    if (mode === "supabase") {
      try {
        await sbUpdate("profiles", me.id, patch);
      } catch (e) {
        // لو قاعدة البيانات لسه ناقصها أعمدة، نحفظ الأساسي بدل ما يضيع الكل
        if (/column|schema cache/i.test(String(e && e.message))) {
          const { show_phone, ...withoutPhoneFlag } = patch;
          await sbUpdate("profiles", me.id, withoutPhoneFlag);
          toast("اتحفظ البروفايل، وإظهار التليفون هيتفعل بعد تحديث قاعدة البيانات");
        } else return;
      }
      let { error: privErr } = await sb.from("profile_private").upsert({ id: me.id, address, phone, whatsapp });
      if (privErr && /phone|column|schema cache/i.test(String(privErr.message || ""))) {
        ({ error: privErr } = await sb.from("profile_private").upsert({ id: me.id, address, whatsapp }));
      }
      if (privErr) console.warn("profile_private", privErr.message);
    } else {
      Object.assign(myProfile(), patch, { address, phone, whatsapp });
      me.name = patch.display_name; if (pendingPhoto) me.photo = pendingPhoto;
    }
    toast("اتحفظ البروفايل"); refresh();
  });
  const add = $("#gallery-add");
  if (add) add.addEventListener("change", () => readImageFile(add.files[0], async (url) => {
    const row = { id: uid(), owner_id: me.id, photo_url: url, created_at: nowISO() };
    if (mode === "supabase") await sbInsert("member_photos", { owner_id: me.id, photo_url: url });
    else data.photos.push(row);
    refresh();
  }));
  $$("[data-del-photo]").forEach((b) => b.addEventListener("click", async () => {
    if (mode === "supabase") await sbDelete("member_photos", b.dataset.delPhoto);
    else data.photos = data.photos.filter((x) => x.id !== b.dataset.delPhoto);
    refresh();
  }));
  $$("[data-zoom]").forEach((img) => img.addEventListener("click", () =>
    openModal("صورة", `<img loading="lazy" decoding="async" src="${esc(img.dataset.zoom)}" style="width:100%;border-radius:14px" alt="">`)));
  $("#logoutBtn").addEventListener("click", async () => {
    if (mode === "supabase" && sb) { try { await sb.auth.signOut(); } catch (e) { /* تجاهل */ } }
    exitToLogin();
    toast("سجلت خروجك، نشوفك قريب");
  });
}

/* ---------- ارتباط وزواج ---------- */
let matchFilter = { seeking: "all", city: "all" };
function myMatchAd() {
  // في وضع Supabase الإعلان الخاص بيتقرا من الجدول لصاحبه بس عند فتح القسم
  return data._myMatchAd || null;
}
function viewMatch() {
  let ads = data.matchAds.slice();
  if (matchFilter.seeking !== "all") ads = ads.filter((a) => a.seeking === matchFilter.seeking);
  if (matchFilter.city !== "all") ads = ads.filter((a) => a.city === matchFilter.city);
  const mine = myMatchAd();
  const myConvs = data.matchConvs.filter((c) => c.owner_id === me.id || c.interested_id === me.id);
  return `${sectionHead("💍 ارتباط وزواج", `<button class="btn btn-primary btn-small" id="newMatchBtn">${mine ? "عدّل إعلاني" : "+ اعمل إعلان"}</button>`)}
  <p class="muted">ارتباط جاد وباحترام. صاحب الإعلان هو اللي بيختار: ينزله مجهول من غير اسم ولا صورة ولا رقم، أو ببروفايله. والتواصل في محادثة سرية، والهوية ما تتكشفش إلا بموافقة الطرفين.</p>
  <div class="chips">
    <button class="chip ${matchFilter.seeking === "all" ? "active" : ""}" data-match-seeking="all">الكل</button>
    <button class="chip ${matchFilter.seeking === "wife" ? "active" : ""}" data-match-seeking="wife">بيدور على زوجة</button>
    <button class="chip ${matchFilter.seeking === "husband" ? "active" : ""}" data-match-seeking="husband">بتدور على زوج</button>
  </div>
  <div class="chips">
    <button class="chip ${matchFilter.city === "all" ? "active" : ""}" data-match-city="all">كل المدن</button>
    ${[...new Set(data.matchAds.map((a) => a.city).filter(Boolean))].map((c) =>
      `<button class="chip ${matchFilter.city === c ? "active" : ""}" data-match-city="${esc(c)}">${uesc(c)}</button>`).join("")}
  </div>
  ${mine ? `<div class="card"><span class="tag">إعلانك</span>
    <p>${mine.anonymous ? "🕶️ إعلانك مجهول الهوية" : "👤 إعلانك ظاهر ببروفايلك"}${mine.paused ? " — ومخفي حالياً" : ""}</p>
    <div class="actions">
      <button class="btn btn-small" id="togglePauseBtn">${mine.paused ? "إظهار الإعلان" : "إخفاء الإعلان"}</button>
      <button class="btn btn-small btn-danger" id="deleteMatchBtn">مسح الإعلان</button>
    </div></div>` : ""}
  ${myConvs.length ? sectionHead("🔒 محادثاتي السرية") + myConvs.map((c) => {
    const ad = data.matchAds.find((a) => a.id === c.match_id);
    const revealed = c.owner_revealed && c.interested_revealed;
    return `<div class="card group-card"><div class="person-info">
      <div class="person-name"><strong>${ad ? (ad.anonymous ? "إعلان مجهول" : ad.display_name ? uesc(ad.display_name) : "إعلان") : "إعلان"}</strong></div>
      <div class="muted person-meta">${revealed ? "الهوية اتكشفت بموافقة الطرفين" : "محادثة سرية، الهوية لسه مخفية"}</div></div>
      <div class="actions"><button class="btn btn-small btn-primary" data-open-conv="${c.id}">افتح المحادثة</button></div></div>`;
  }).join("") : ""}
  ${sectionHead("الإعلانات")}
  ${ads.length ? ads.map((a, i) => {
    const gallery = a.anonymous ? [] : data.matchPhotos.filter((x) => x.match_id === a.id);
    const ownerGallery = (!a.anonymous && a.owner_id) ? data.photos.filter((x) => x.owner_id === a.owner_id) : [];
    const isMine = mine && mine.id === a.id;
    return `<div class="card">
      <div class="person-main">
        ${a.anonymous ? `<span class="avatar">🕶️</span>` : avatarHTML({ display_name: a.display_name, photo_url: a.photo_url }, false, a.owner_id)}
        <div class="person-info"><div class="person-name"><strong>${a.anonymous ? `إعلان رقم ${i + 1} (مجهول)` : nameLink(a.owner_id, a.display_name || "عضو")}</strong></div>
        <div class="muted person-meta">${[a.age ? a.age + " سنة" : "", a.city, a.job].filter(Boolean).map(esc).join(" · ")}</div></div>
        <span class="tag tag-gold person-tag">${a.seeking === "wife" ? "بيدور على زوجة" : "بتدور على زوج"}</span>
      </div>
      ${a.about ? `<p><strong>عن نفسه:</strong> ${uesc(a.about)}</p>` : ""}
      ${a.partner_criteria ? `<p><strong>مواصفات شريك الحياة:</strong> ${uesc(a.partner_criteria)}</p>` : ""}
      ${(gallery.length || ownerGallery.length) ? `<div class="gallery">${[...gallery, ...ownerGallery].map((g) => `<img loading="lazy" decoding="async" src="${esc(g.photo_url)}" alt="" data-zoom="${esc(g.photo_url)}">`).join("")}</div>` : ""}
      ${a.phone ? `<p>📞 ${esc(a.phone)}</p>` : ""}
      <div class="actions">
        ${isMine ? `<span class="muted">ده إعلانك</span>` : `
          <button class="btn btn-primary btn-small" data-interest="${a.id}">أنا مهتم</button>
          ${!a.anonymous && a.owner_id ? `<button class="btn btn-small" data-match-dm="${a.owner_id}">💬 رسالة خاصة</button>` : ""}`}
        ${canModerate() && !isMine ? `<button class="btn btn-small btn-danger" data-del-match="${a.id}">🗑️ مسح الإعلان</button>` : ""}
      </div></div>`;
  }).join("") : emptyBox("لسه مفيش إعلانات. القسم بيبدأ فاضي، وأول إعلان هيظهر هنا.")}`;
}
async function loadMyMatchAd() {
  if (mode === "supabase") {
    try {
      const { data: row } = await sb.from("match_profiles").select("*").eq("owner_id", me.id).maybeSingle();
      data._myMatchAd = row || null;
    } catch (e) { data._myMatchAd = null; }
  } else {
    data._myMatchAd = data.matchAds.find((a) => a._owner === me.id) || null;
  }
}
function afterMatch() {
  $$("[data-match-seeking]").forEach((b) => b.addEventListener("click", () => { matchFilter.seeking = b.dataset.matchSeeking; render(); }));
  $$("[data-match-city]").forEach((b) => b.addEventListener("click", () => { matchFilter.city = b.dataset.matchCity; render(); }));
  $$("[data-match-dm]").forEach((b) => b.addEventListener("click", () => go("dm", { id: b.dataset.matchDm })));
  $$("[data-zoom]").forEach((img) => img.addEventListener("click", () =>
    openModal("صورة", `<img loading="lazy" decoding="async" src="${esc(img.dataset.zoom)}" style="width:100%;border-radius:14px" alt="">`)));
  $("#newMatchBtn").addEventListener("click", matchForm);
  const pauseBtn = $("#togglePauseBtn");
  if (pauseBtn) pauseBtn.addEventListener("click", async () => {
    const mine = myMatchAd();
    if (mode === "supabase") await sbUpdate("match_profiles", mine.id, { paused: !mine.paused });
    else { mine.paused = !mine.paused; syncPreviewMatchAd(mine); }
    await loadMyMatchAd(); refresh();
  });
  const delBtn = $("#deleteMatchBtn");
  if (delBtn) delBtn.addEventListener("click", async () => {
    if (!confirm("تمسح إعلانك نهائياً؟")) return;
    const mine = myMatchAd();
    if (mode === "supabase") await sbDelete("match_profiles", mine.id);
    else data.matchAds = data.matchAds.filter((a) => a.id !== mine.id);
    data._myMatchAd = null; refresh();
  });
  $$("[data-del-match]").forEach((b) => b.addEventListener("click", async () => {
    if (!canModerate()) { toast("مسح حاجة غيرك للأدمن أو مساعد الأدمن بس"); return; }
    await deleteContent("match_profiles", b.dataset.delMatch, "__admin__",
      "تمسح إعلان الارتباط ده نهائياً؟", () => { data.matchAds = data.matchAds.filter((a) => a.id !== b.dataset.delMatch); });
  }));
  $$("[data-interest]").forEach((b) => b.addEventListener("click", () => expressInterest(b.dataset.interest)));
  $$("[data-open-conv]").forEach((b) => b.addEventListener("click", () => openSecretChat(b.dataset.openConv)));
  // تحميل إعلاني مرة واحدة عند دخول القسم، من غير حلقة إعادة رسم
  if (!data._myMatchAdLoaded) {
    data._myMatchAdLoaded = true;
    loadMyMatchAd().then(() => { if (view.name === "match") render(); });
  }
}
// في المعاينة بس: نسخة عامة من الإعلان من غير هوية لو مجهول
function syncPreviewMatchAd(mine) {
  const p = myProfile();
  const pub = { id: mine.id, anonymous: mine.anonymous, seeking: mine.seeking, age: mine.age,
    city: mine.city, job: mine.job, about: mine.about, partner_criteria: mine.partner_criteria,
    created_at: mine.created_at, _owner: me.id,
    owner_id: mine.anonymous ? null : me.id,
    display_name: mine.anonymous ? null : p.display_name,
    photo_url: mine.anonymous ? null : p.photo_url,
    phone: mine.anonymous ? null : (mine.phone || null) };
  const idx = data.matchAds.findIndex((a) => a.id === mine.id);
  if (mine.paused) { if (idx >= 0) data.matchAds.splice(idx, 1); }
  else if (idx >= 0) data.matchAds[idx] = pub; else data.matchAds.unshift(pub);
  data._myMatchAd = mine;
}
function matchForm() {
  if (!requireAccount("تنزل إعلان ارتباط")) return;
  const mine = myMatchAd() || { anonymous: true, seeking: "wife", age: "", city: myProfile().city || "", job: "", about: "", partner_criteria: "", phone: "" };
  let anonymous = mine.anonymous !== false;
  openModal(mine.id ? "تعديل إعلان الارتباط" : "إعلان ارتباط جديد", `
    <label>تنزّل الإعلان إزاي؟ إنت اللي تختار</label>
    <div class="radio-cards">
      <button type="button" class="radio-card ${anonymous ? "active" : ""}" data-anon="1" aria-pressed="${anonymous}"><span class="radio-check" aria-hidden="true">✓</span>🕶️ مجهول الهوية<br><small>من غير اسم ولا صورة ولا رقم</small></button>
      <button type="button" class="radio-card ${anonymous ? "" : "active"}" data-anon="0" aria-pressed="${!anonymous}"><span class="radio-check" aria-hidden="true">✓</span>👤 ببروفايلي<br><small>اسمي وصورتي ومعرضي ظاهرين</small></button>
    </div>
    <label>بدور على</label>
    <select id="mf-seeking">
      <option value="wife" ${mine.seeking === "wife" ? "selected" : ""}>زوجة</option>
      <option value="husband" ${mine.seeking === "husband" ? "selected" : ""}>زوج</option>
    </select>
    <label>السن</label><input id="mf-age" type="number" min="18" max="90" value="${mine.age ?? ""}">
    <label>المدينة</label><input id="mf-city" value="${esc(mine.city || "")}">
    <label>الشغل</label><input id="mf-job" value="${esc(mine.job || "")}">
    <label>عن نفسك</label><textarea id="mf-about">${esc(mine.about || "")}</textarea>
    <label>مواصفات شريك الحياة</label><textarea id="mf-criteria">${esc(mine.partner_criteria || "")}</textarea>
    <div id="mf-phone-row" ${anonymous ? "hidden" : ""}>
      <label>رقم التليفون (اختياري، بيظهر في الإعلان العلني بس)</label>
      <input id="mf-phone" value="${esc(mine.phone || "")}">
    </div>
    <button class="btn btn-primary" id="mf-save">احفظ الإعلان</button>`);
  $$("[data-anon]").forEach((b) => b.addEventListener("click", () => {
    anonymous = b.dataset.anon === "1";
    $$("[data-anon]").forEach((x) => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
    $("#mf-phone-row").hidden = anonymous;
  }));
  $("#mf-save").addEventListener("click", async () => {
    const row = { anonymous, seeking: $("#mf-seeking").value,
      age: $("#mf-age").value ? Number($("#mf-age").value) : null,
      city: $("#mf-city").value.trim(), job: $("#mf-job").value.trim(),
      about: $("#mf-about").value.trim(), partner_criteria: $("#mf-criteria").value.trim(),
      phone: anonymous ? "" : $("#mf-phone").value.trim(), paused: false };
    if (mode === "supabase") {
      if (mine.id) await sbUpdate("match_profiles", mine.id, row);
      else await sbInsert("match_profiles", { ...row, owner_id: me.id });
      // التحويل لمجهول بيمسح صور الإعلان
      if (anonymous && mine.id) await sb.from("match_photos").delete().eq("match_id", mine.id);
    } else {
      const full = { ...mine, ...row, id: mine.id || uid(), created_at: mine.created_at || nowISO() };
      syncPreviewMatchAd(full);
    }
    closeModal(); toast(anonymous ? "إعلانك نزل مجهول، من غير أي هوية" : "إعلانك نزل ببروفايلك");
    await loadMyMatchAd(); refresh();
  });
}
async function expressInterest(adId) {
  if (!requireAccount("تبدي اهتمامك")) return;
  const ad = data.matchAds.find((a) => a.id === adId);
  if (!ad) return;
  if (mode === "supabase") {
    // المحادثة السرية بتتنشأ من ناحية السيرفر عشان هوية صاحب
    // الإعلان المجهول ما تتكشفش للمهتم أبداً
    const { data: convId, error } = await sb.rpc("start_match_conversation", { ad_id: adId });
    if (error) { toast(friendlyError(error)); return; }
    await refresh();
    if (convId) openSecretChat(convId);
  } else {
    toast("في وضع المعاينة مفيش أعضاء تانيين، الاهتمام والمحادثة السرية بيشتغلوا في النسخة المربوطة بحسابات حقيقية.");
  }
}
async function markSecretRead(convId) {
  const unread = data.matchMsgs.filter((m) => m.conversation_id === convId && m.sender_id !== me.id && "read_at" in m && !m.read_at);
  if (!unread.length) return;
  unread.forEach((m) => { m.read_at = nowISO(); });
  if (mode === "supabase") {
    try {
      await sb.from("match_messages").update({ read_at: nowISO() })
        .eq("conversation_id", convId).neq("sender_id", me.id).is("read_at", null);
    } catch (e) { console.warn("mark secret read", e && e.message); }
  }
}
function openSecretChat(convId, keepInput) {
  const conv = data.matchConvs.find((c) => c.id === convId);
  if (!conv) { toast("المحادثة مش موجودة"); return; }
  openSecretConvId = convId;
  markSecretRead(convId);
  const iAmOwner = conv.owner_id === me.id;
  const myReveal = iAmOwner ? conv.owner_revealed : conv.interested_revealed;
  const bothRevealed = conv.owner_revealed && conv.interested_revealed;
  const messages = data.matchMsgs.filter((m) => m.conversation_id === convId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  openModal("🔒 محادثة سرية", `
    <p class="muted">${bothRevealed
      ? "الهوية اتكشفت بموافقة الطرفين، وتقدروا تكملوا في رسايلي."
      : "إنتوا الاتنين مجهولين لبعض هنا. الهوية ما تتكشفش إلا لما الاتنين يوافقوا."}</p>
    ${chatHTML(messages, () => "الطرف التاني", !bothRevealed)}
    ${bothRevealed ? "" : `<button class="btn ${myReveal ? "" : "btn-primary"}" id="revealBtn" ${myReveal ? "disabled" : ""}>
      ${myReveal ? "إنت وافقت تكشف هويتك، مستني موافقة الطرف التاني" : "أوافق أكشف هويتي"}</button>`}`);
  bindChat(async (kind, body, mediaUrl) => {
    const row = { id: uid(), conversation_id: convId, sender_id: me.id, kind, body, media_url: mediaUrl, read_at: null, created_at: nowISO() };
    if (mode === "supabase") await sbInsert("match_messages", { conversation_id: convId, sender_id: me.id, kind, body, media_url: mediaUrl });
    else data.matchMsgs.push(row);
    await refresh(); openSecretChat(convId);
  });
  if (keepInput) { const ci = $("#chatInput"); if (ci) { ci.value = keepInput; ci.focus(); } }
  const revealBtn = $("#revealBtn");
  if (revealBtn && !myReveal) revealBtn.addEventListener("click", async () => {
    const patch = iAmOwner ? { owner_revealed: true } : { interested_revealed: true };
    if (mode === "supabase") await sbUpdate("match_conversations", convId, patch);
    else Object.assign(conv, patch);
    await refresh(); openSecretChat(convId);
  });
}


/* ---------- الإعدادات ---------- */
const SET = {
  get(k, d) { try { return localStorage.getItem("msryyn-" + k) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("msryyn-" + k, v); } catch (e) {} }
};
const THEMES = [["default", "مصر والسويد"], ["pharaoh", "𓂀 فرعوني دهبي"], ["dark", "🌙 ليلي"],
  ["calm", "☀️ نهاري هادي"], ["nile", "🌿 أخضر النيل"], ["cairo", "🌃 ليالي القاهرة"],
  ["aurora", "🌌 شفق السويد الشمالي"], ["sand", "🏜️ رمال ودهب"], ["midnight", "🌊 نيل منتصف الليل"]];
function govThemeOf(t) {
  if (!t || !t.startsWith("gov-") || !window.GOV_THEMES) return null;
  return GOV_THEMES.find((g) => "gov-" + g.code === t) || null;
}
/* صور المحافظات الحقيقية بتتحمل كسولاً عند اختيار الثيم بس (ملف صغير
   لكل محافظة من الموقع)، فحجم البرنامج والتحميل الأول ما يتقلوش.
   لحد ما الصورة توصل، الرسم الخفيف بيظهر كخلفية مؤقتة. */
const GOV_ASSET_BASE = (() => {
  const native = window.Capacitor && window.Capacitor.isNativePlatform
    && window.Capacitor.isNativePlatform();
  return native || location.protocol === "file:"
    ? "https://svuru.github.io/msryyn-fy-lswyd/" : "";
})();
const govScriptCache = {};
function loadGovScript(path) {
  if (!govScriptCache[path]) {
    govScriptCache[path] = new Promise((resolve) => {
      const el = document.createElement("script");
      el.src = GOV_ASSET_BASE + path;
      el.onload = () => resolve(true);
      el.onerror = () => { delete govScriptCache[path]; resolve(false); };
      document.head.appendChild(el);
    });
  }
  return govScriptCache[path];
}
const savedTheme = () => {
  const t = SET.get("theme", "default");
  return t === "light" ? "default" : t;
};
function applyTheme() {
  let t = savedTheme();
  const gov = govThemeOf(t);
  const root = document.documentElement;
  if (gov) {
    root.dataset.theme = "gov";
    root.dataset.gov = gov.code;
    root.style.setProperty("--gov-ink", gov.ink);
    root.style.setProperty("--gov-sky", gov.sky);
    const ready = window.GOV_PHOTO && window.GOV_PHOTO[gov.code];
    root.style.setProperty("--gov-img",
      `url("${ready || govThemeImage(gov)}")`);
    if (!ready) {
      loadGovScript("gov-photos/" + gov.code + ".js?v=32").then((ok) => {
        // طبّق الصورة الحقيقية بس لو لسه على نفس الثيم
        if (ok && root.dataset.gov === gov.code
            && window.GOV_PHOTO && window.GOV_PHOTO[gov.code]) {
          root.style.setProperty("--gov-img",
            `url("${window.GOV_PHOTO[gov.code]}")`);
        }
      });
    }
    return;
  }
  delete root.dataset.gov;
  root.style.removeProperty("--gov-img");
  if (!THEMES.some(([c]) => c === t)) t = "default";
  root.dataset.theme = t;
}
// مزامنة علامة الثيم المختار
function syncThemeChoiceUI() {
  const cur = savedTheme();
  $$("[data-theme-choice]").forEach((x) => {
    x.classList.toggle("active", x.dataset.themeChoice === cur);
  });
}
function govThemesHTML(lang) {
  if (!window.GOV_THEMES) return "";
  const cur = savedTheme();
  const name = (g) => g[lang] || g.en;
  const landmark = (g) => lang === "ar" ? g.landmarkAr : g.landmarkEn;
  const groups = Object.keys(GOV_REGIONS).map((region) => {
    const items = GOV_THEMES.filter((g) => g.region === region);
    if (!items.length) return "";
    return `<h4 class="gov-region">${GOV_REGIONS[region][lang] || GOV_REGIONS[region].en}</h4>
    <div class="gov-grid">${items.map((g) => `
      <button type="button" class="gov-btn ${cur === "gov-" + g.code ? "active" : ""}" data-theme-choice="gov-${g.code}"
        data-search="${esc((g.ar + " " + g.en + " " + g.sv + " " + g.da + " " + g.landmarkAr + " " + g.landmarkEn).toLowerCase())}">
        <span class="gov-thumb" data-gov-thumb="${g.code}" style="background-image:url('${govThemeImage(g)}')" aria-hidden="true"></span>
        <span class="gov-name">${esc(name(g))}</span>
        <small class="gov-landmark">${esc(landmark(g))}</small>
      </button>`).join("")}</div>`;
  }).join("");
  return `<div data-no-i18n class="theme-section" data-theme-section>
    <h4 class="theme-section-title gov-title"><span>${{ar:"🏺 محافظات مصر",en:"🏺 Egyptian governorates",sv:"🏺 Egyptiska guvernement",da:"🏺 Egyptiske guvernementer"}[lang] || "🏺 Egyptian governorates"}</span><span class="theme-count" dir="ltr">${GOV_THEMES.length}</span></h4>
    <p class="muted">${{ar:"ثيم لكل محافظة بصورة معلمها المشهور.",en:"A theme for every governorate with its famous landmark.",sv:"Ett tema för varje guvernement med dess kända landmärke.",da:"Et tema for hvert guvernement med dets kendte vartegn."}[lang] || ""}</p>
    <p class="muted gov-credits">${{ar:"صور المحافظات فوتوغرافية حقيقية من Wikimedia Commons بتراخيص حرة، ومصادرها موثقة في ملف GOV-PHOTOS-CREDITS.md في المستودع.",en:"Governorate photos are real photographs from Wikimedia Commons under free licences; sources are documented in GOV-PHOTOS-CREDITS.md in the repository.",sv:"Guvernementsbilderna är riktiga fotografier från Wikimedia Commons under fria licenser; källorna dokumenteras i GOV-PHOTOS-CREDITS.md i repot.",da:"Guvernementsbillederne er rigtige fotografier fra Wikimedia Commons under frie licenser; kilderne er dokumenteret i GOV-PHOTOS-CREDITS.md i repoet."}[lang] || ""}</p>
    <div id="gov-groups">${groups}</div>
    <p class="muted" id="gov-empty" hidden data-legacy-empty>${{ar:"مفيش محافظة بالاسم ده.",en:"No governorate matches that name.",sv:"Inget guvernement matchar det namnet.",da:"Intet guvernement matcher det navn."}[lang] || ""}</p>
  </div>`;
}
applyTheme();
function settingsHTML(inApp) {
  const lang = window.MSRYYN_I18N ? MSRYYN_I18N.lang : "ar";
  const p = inApp && me ? myProfile() : {};
  return `
  <div class="card"><h3>🌐 اللغة</h3>
    <div class="lang-grid" data-no-i18n>
      ${[["ar","العربية","eg"],["en","English","gb"],["sv","Svenska","se"],["da","Dansk","dk"]].map(([c,n,f]) =>
        `<button type="button" class="lang-btn ${lang===c?"active":""}" data-lang="${c}"><span class="flag flag-${f} flag-inline" aria-hidden="true"></span> ${n}</button>`).join("")}
    </div>
  </div>
  <div class="card themes-card"><h3>🎨 الثيمات والمظهر</h3>
    <p class="muted">اختار الثيم اللي يعجبك، هيتغير ويتحفظ على طول.</p>
    <input type="search" id="theme-search" data-no-i18n placeholder="${{ar:"🔍 دوّر على ثيم أو محافظة…",en:"🔍 Search a theme or governorate…",sv:"🔍 Sök ett tema eller guvernement…",da:"🔍 Søg et tema eller guvernement…"}[lang] || ""}" aria-label="search">
    <div class="theme-section" data-theme-section>
      <h4 class="theme-section-title"><span data-no-i18n>${{ar:"✨ الأساسية والخرافية",en:"✨ Core & legendary",sv:"✨ Grundläggande & legendariska",da:"✨ Grundlæggende & legendariske"}[lang] || ""}</span><span class="theme-count" dir="ltr">${THEMES.length}</span></h4>
      <div class="theme-grid">
        ${THEMES.map(([c, n]) => `<button type="button" class="theme-btn theme-swatch-${c} ${savedTheme()===c?"active":""}" data-theme-choice="${c}" data-search="${esc(n.toLowerCase())}"><span class="theme-preview" aria-hidden="true"></span>${c==="default"?'<span class="flag-pair" aria-hidden="true"><span class="flag flag-eg"></span><span class="flag flag-se"></span></span>':""}<span class="theme-name">${n}</span></button>`).join("")}
      </div>
    </div>
    ${govThemesHTML(lang)}
    <p class="muted" id="theme-empty" data-no-i18n hidden>${{ar:"مفيش ثيم بالاسم ده.",en:"No theme matches that name.",sv:"Inget tema matchar det namnet.",da:"Intet tema matcher det navn."}[lang] || ""}</p>
  </div>
  ${inApp ? `
  <div class="card"><h3>🔒 الخصوصية</h3>
    <div class="check-row"><input type="checkbox" id="set-show-address" ${p.show_address?"checked":""}>
      <label for="set-show-address" style="margin:0">إظهار العنوان للأعضاء</label></div>
    <div class="check-row"><input type="checkbox" id="set-show-phone" ${p.show_phone?"checked":""}>
      <label for="set-show-phone" style="margin:0">إظهار رقم التليفون للأعضاء</label></div>
    <div class="check-row"><input type="checkbox" id="set-show-whatsapp" ${p.show_whatsapp?"checked":""}>
      <label for="set-show-whatsapp" style="margin:0">إظهار رقم الواتساب للأعضاء</label></div>
    <p class="muted">خصوصيتك أولوية عندنا. العنوان والأرقام مخفيين أصلاً، ومش هيظهروا للأعضاء إلا لو فعّلت إظهار كل واحد بنفسك، وتقدر تغيّر اختيارك في أي وقت. بياناتك محفوظة بسرية ومحمية، ومش بتتشارك مع أي طرف خارجي.</p>
  </div>
  <div class="card"><h3>🔔 التنبيهات</h3>
    <div class="check-row"><input type="checkbox" id="set-notif" ${SET.get("notif","on")!=="off"?"checked":""}>
      <label for="set-notif" style="margin:0">إظهار عدد التنبيهات الجديدة</label></div>
  </div>
  <div class="card"><h3>👤 الحساب</h3>
    ${me && me.email ? `<p class="muted" dir="ltr">${esc(me.email)}</p>` : `<p class="muted">وضع المعاينة</p>`}
    <button class="btn btn-danger" id="set-logout">تسجيل الخروج</button>
    <p class="muted">حذف الحساب نهائي ومش بيتراجع عنه، وبيشيل حسابك وبروفايلك ومحتواك المرتبط بيه.</p>
    <button class="btn btn-danger" id="set-delete-account" type="button">🗑️ حذف حسابي نهائياً</button>
    <p class="muted" id="set-delete-result" role="status"></p>
  </div>` : ""}
  <div class="card"><h3>🔄 تحديث البرنامج</h3>
    <p class="muted">نسختك الحالية: <span dir="ltr">v${window.MSRYYN_UPDATE ? MSRYYN_UPDATE.version : ""}</span></p>
    <button class="btn btn-primary" id="set-check-update" type="button">البحث عن تحديث</button>
    <p class="muted" id="set-update-result" role="status"></p>
  </div>
  ${inApp && isMainAdmin() ? `
  <div class="card"><h3>💾 مساحة التخزين</h3>
    <div id="set-storage"><p class="muted">بنحسب مساحة التخزين…</p></div>
  </div>` : ""}
  ${inApp && isMainAdmin() ? `
  <div class="card"><h3>🚩 بلاغات الأعضاء</h3>
    <div id="set-reports"><p class="muted">بنحمّل البلاغات…</p></div>
  </div>` : ""}
  <div class="card about-pharaoh">
    <div class="about-glyphs" aria-hidden="true">𓂀 𓆣 𓋹 𓅓 𓆑 𓇋 𓏏 𓊵</div>
    <div class="about-pyramids" aria-hidden="true"><span class="pyr pyr-big"></span><span class="pyr pyr-small"></span><span class="about-sun"></span></div>
    <h3>ℹ️ حول البرنامج</h3>
    <p class="about-app">مصريين في السويد</p>
    <p class="about-desc">منصة مجتمعية بتجمع المصريين اللي عايشين في السويد في مكان واحد دافي: أخبار الجالية ومناسباتها، مجموعات وشات، ناس وعائلات، مساعدة وخدمات، وقسم ارتباط وزواج بخصوصية محفوظة. هدفنا نفضل قريبين من بعض، في الفرح والونس والسند وقت الاحتياج.</p>
    <p class="about-privacy"><strong>🔒 الخصوصية وحماية البيانات</strong><br>خصوصيتك أولوية عندنا، وبياناتك محفوظة بسرية تامة ومحمية. عنوانك ورقم تليفونك وواتسابك مخفيين أصلاً، ومش بيظهروا للأعضاء إلا لو فعّلت إظهار كل واحد بنفسك، وتقدر تغيّر اختيارك في أي وقت. إحنا ملتزمين بحماية بياناتك والحفاظ على سريتها، ومش بنشاركها مع أي طرف خارجي.</p>
    <p class="about-built">صُمم وطُوّر بواسطة</p>
    <p class="about-name" dir="ltr">Amir</p>
    <p class="about-brand">تحت مظلة <strong dir="ltr">Egy Cloud</strong> ☁️</p>
    <p class="about-contact">للتواصل والدعم: <a href="mailto:egycloud.tech@gmail.com" dir="ltr">egycloud.tech@gmail.com</a></p>
    <p class="about-version">الإصدار <span dir="ltr">${window.MSRYYN_UPDATE ? MSRYYN_UPDATE.version : ""}</span></p>
    <p class="about-copy" dir="ltr">© ${new Date().getFullYear()} Egy Cloud — Amir</p>
    <p class="about-rights">كل الحقوق محفوظة.</p>
    <div class="about-glyphs" aria-hidden="true">𓊵 𓏏 𓇋 𓆑 𓅓 𓋹 𓆣 𓂀</div>
  </div>`;
}
/* عدّاد مساحة التخزين — للأدمن الرئيسي بس، والبيانات من دالة آمنة
   في قاعدة البيانات (admin_storage_stats). لو الدالة لسه ما اتفعّلتش،
   الكارت بيقول كده بهدوء بدل ما يبوظ الإعدادات. */
async function loadStorageStats(root) {
  const box = $("#set-storage", root);
  if (!box || !isMainAdmin() || !sb) return;
  try {
    const { data: stats, error } = await sb.rpc("admin_storage_stats");
    if (error || !stats) throw error || new Error("no stats");
    const LIMIT = 1024 * 1024 * 1024; // 1 جيجا — حد الخطة المجانية
    const used = Number(stats.storage_bytes) || 0;
    const pct = Math.min(100, Math.round(used / LIMIT * 1000) / 10);
    const fmt = (b) => b >= 1024 * 1024
      ? (b / (1024 * 1024)).toFixed(b >= 100 * 1024 * 1024 ? 0 : 1) + " MB"
      : Math.round(b / 1024) + " KB";
    box.innerHTML = `
    <p class="muted">الصور والملفات: <strong dir="ltr">${fmt(used)} / 1 GB</strong> <span dir="ltr">(${pct}%)</span></p>
    <div class="storage-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span class="storage-fill${pct >= 80 ? " storage-fill-warn" : ""}" style="width:${pct}%"></span></div>
    <p class="muted">عدد الصور والملفات: <strong dir="ltr">${Number(stats.storage_files) || 0}</strong></p>
    <p class="muted">عدد الأعضاء: <strong dir="ltr">${Number(stats.members) || 0}</strong> · عدد البوستات: <strong dir="ltr">${Number(stats.posts) || 0}</strong></p>
    ${pct >= 80
      ? `<p class="storage-warn">⚠️ المساحة قربت تخلص، فكّر في ترقية الخطة قريب.</p>`
      : `<p class="muted">دي حدود الخطة المجانية، وهننبهك هنا لما الاستخدام يقرب من الحد.</p>`}`;
  } catch (e) {
    box.innerHTML = `<p class="muted">عدّاد المساحة لسه بيجهز، هيظهر هنا أول ما يتفعّل في قاعدة البيانات.</p>`;
  }
}
async function loadAdminReports(root) {
  const box = $("#set-reports", root);
  if (!box || !isMainAdmin() || !sb) return;
  try {
    const { data: rows, error } = await sb.from("reports")
      .select("id,reporter_id,target_type,target_id,reason,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    if (!rows || !rows.length) { box.innerHTML = `<p class="muted">مفيش بلاغات. المجتمع هادي ✅</p>`; return; }
    box.innerHTML = rows.map((r) => `
      <div class="row" style="align-items:flex-start;gap:.5rem;margin:.5rem 0">
        <div style="flex:1">
          <strong>${esc(displayName(r.target_id))}</strong>
          <span class="muted">(${esc(r.target_type)})</span>
          <p class="muted" style="margin:.2rem 0">${esc(r.reason || "من غير سبب مكتوب")}</p>
          <small class="muted">من ${esc(displayName(r.reporter_id))} · ${esc(new Date(r.created_at).toLocaleString("ar-EG"))}</small>
        </div>
        <button class="btn btn-small" type="button" data-del-report="${esc(r.id)}">اتعاملت معاه ✓</button>
      </div>`).join("");
    $$("[data-del-report]", box).forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      const { error } = await sb.from("reports").delete().eq("id", b.dataset.delReport);
      if (error) { b.disabled = false; toast("معرفناش نمسح البلاغ، جرّب تاني"); return; }
      toast("اتشال البلاغ"); loadAdminReports(root);
    }));
  } catch (e) {
    box.innerHTML = `<p class="muted">صفحة البلاغات لسه بتجهز، هتظهر هنا أول ما تتفعّل في قاعدة البيانات.</p>`;
  }
}
function bindSettings(root, inApp) {
  // الصور المصغرة الحقيقية للمحافظات تتحمل عند فتح الإعدادات بس
  if ($("[data-gov-thumb]", root)) {
    loadGovScript("gov-thumbs.js?v=32").then((ok) => {
      if (!ok || !window.GOV_THUMBS) return;
      $$("[data-gov-thumb]", root).forEach((el) => {
        const img = window.GOV_THUMBS[el.dataset.govThumb];
        if (img) el.style.backgroundImage = `url("${img}")`;
      });
    });
  }
  $$("[data-lang]", root).forEach((b) => b.addEventListener("click", () => {
    if (window.MSRYYN_I18N) MSRYYN_I18N.setLang(b.dataset.lang);
    $$("[data-lang]", root).forEach((x) => x.classList.toggle("active", x === b));
  }));
  // اختيار الثيم: النقر يغيّر ويحفظ على طول، من غير تأكيد.
  $$("[data-theme-choice]", root).forEach((b) => b.addEventListener("click", () => {
    SET.set("theme", b.dataset.themeChoice);
    applyTheme();
    syncThemeChoiceUI();
  }));
  syncThemeChoiceUI();
  const themeSearch = $("#theme-search", root);
  if (themeSearch) themeSearch.addEventListener("input", () => {
    const q = themeSearch.value.trim().toLowerCase();
    let visible = 0;
    $$("[data-theme-choice]", root).forEach((b) => {
      const show = !q || (b.dataset.search || "").includes(q);
      b.hidden = !show; if (show) visible++;
    });
    $$(".gov-region", root).forEach((h) => {
      const grid = h.nextElementSibling;
      h.hidden = grid ? ![...grid.children].some((b) => !b.hidden) : true;
    });
    $$("[data-theme-section]", root).forEach((sec) => {
      sec.hidden = ![...sec.querySelectorAll("[data-theme-choice]")].some((b) => !b.hidden);
    });
    const empty = $("#theme-empty", root);
    if (empty) empty.hidden = visible > 0;
  });
  const updBtn = $("#set-check-update", root);
  if (updBtn) updBtn.addEventListener("click", async () => {
    const out = $("#set-update-result", root);
    updBtn.disabled = true;
    if (out) out.textContent = "بنبحث عن تحديث…";
    try {
      const r = window.MSRYYN_UPDATE && MSRYYN_UPDATE.checkNow
        ? await MSRYYN_UPDATE.checkNow() : null;
      if (!r) { if (out) out.textContent = "ما عرفناش نتحقق دلوقتي، جرّب تاني كمان شوية."; }
      else if (r.updateAvailable) {
        if (out) out.innerHTML = "فيه تحديث جديد 🎉 ";
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn btn-small btn-primary";
        b.textContent = r.native ? "نزّل التحديث" : "حدّث دلوقتي";
        b.addEventListener("click", () => MSRYYN_UPDATE.openUpdate(r.info));
        if (out) out.appendChild(b);
      } else if (out) out.textContent = "انت على أحدث نسخة ✅";
    } catch (e) {
      if (out) out.textContent = "ما عرفناش نتحقق دلوقتي، جرّب تاني كمان شوية.";
    }
    updBtn.disabled = false;
  });
  loadStorageStats(root);
  loadAdminReports(root);
  if (!inApp) return;
  const delAcc = $("#set-delete-account", root);
  if (delAcc) delAcc.addEventListener("click", async () => {
    if (!requireAccount("تحذف حسابك")) return;
    if (!confirm("متأكد؟ حذف الحساب نهائي ومش بيتراجع عنه.")) return;
    if (!confirm("آخر تأكيد: هيتمسح حسابك وبروفايلك ومحتواك. تكمل؟")) return;
    delAcc.disabled = true;
    const out = $("#set-delete-result", root);
    try {
      const { error } = await sb.rpc("delete_my_account");
      if (error) throw error;
      try { await sb.auth.signOut(); } catch (e) {}
      exitToLogin(); toast("اتحذف حسابك. نشوفك على خير");
    } catch (e) {
      delAcc.disabled = false;
      if (out) out.innerHTML = 'الحذف من جوه البرنامج لسه بيجهز. ابعت طلب حذف من بريد حسابك إلى <a href="mailto:egycloud.tech@gmail.com?subject=%D8%AD%D8%B0%D9%81%20%D8%AD%D8%B3%D8%A7%D8%A8%D9%8A">egycloud.tech@gmail.com</a> وهنحذفه خلال 30 يوم كحد أقصى.';
    }
  });
  const savePrivacy = async () => {
    const patch = { show_address: $("#set-show-address", root).checked,
      show_phone: $("#set-show-phone", root).checked,
      show_whatsapp: $("#set-show-whatsapp", root).checked };
    if (mode === "supabase") {
      try { await sbUpdate("profiles", me.id, patch); }
      catch (e) {
        if (/show_phone|column|schema cache/i.test(String(e && e.message))) {
          const { show_phone, ...withoutPhoneFlag } = patch;
          try { await sbUpdate("profiles", me.id, withoutPhoneFlag); } catch (e2) { return; }
          Object.assign(myProfile(), withoutPhoneFlag);
          toast("اتحفظت الخصوصية، وإظهار التليفون هيتفعل بعد تحديث قاعدة البيانات");
          return;
        }
        return;
      }
    }
    Object.assign(myProfile(), patch); saveLocal(); toast("اتحفظت إعدادات الخصوصية");
  };
  ["#set-show-address", "#set-show-phone", "#set-show-whatsapp"].forEach((sel) => { const el = $(sel, root); if (el) el.addEventListener("change", savePrivacy); });
  const notif = $("#set-notif", root);
  if (notif) notif.addEventListener("change", () => { SET.set("notif", notif.checked ? "on" : "off"); render(); });
  const logout = $("#set-logout", root);
  if (logout) logout.addEventListener("click", async () => {
    if (mode === "supabase" && sb) { try { await sb.auth.signOut(); } catch (e) {} }
    exitToLogin(); toast("سجلت خروجك، نشوفك قريب");
  });
}
function viewSettings() { return sectionHead("⚙️ الإعدادات") + settingsHTML(true); }
function afterSettings() { bindSettings($("#main"), true); }
function openSettingsModal() {
  openModal("⚙️ الإعدادات", settingsHTML(false));
  bindSettings($("#modalBody"), false);
}

/* ---------- الدخول والتشغيل ---------- */
function enterApp() {
  $("#loginScreen").hidden = true;
  const errBox = $("#loginError"); if (errBox) errBox.hidden = true;
  $("#app").hidden = false;
  view = { name: "home", params: {} };
  navStack = []; redoStack = []; historyIndex = 0;
  if (!isNativeApp()) {
    try { history.replaceState({ msryynView: "home", msryynIndex: 0 }, "", location.href); } catch (e) { /* تجاهل */ }
  }
  render();
  window.scrollTo(0, 0);
}
function exitToLogin() {
  stopRealtime();
  closeModal();
  $("#app").hidden = true;
  $("#loginScreen").hidden = false;
  enteredSupabase = false;
  mode = null;
  me = null;
  data = emptyData();
  view = { name: "home", params: {} };
  navStack = []; redoStack = []; historyIndex = 0; modalHistoryEntry = false;
  if (!isNativeApp()) {
    try { history.replaceState({ msryynLogin: true, msryynIndex: 0 }, "", location.href); } catch (e) { /* تجاهل */ }
  }
  window.scrollTo(0, 0);
}
const NATIVE_REDIRECT = "org.egycloud.msryyn://login-callback";
function isNativeApp() {
  return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}
function capPlugin(name) {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
}
async function oauthLogin(provider) {
  if (!CONFIGURED) {
    toast("الدخول لسه بيجهز. تقدر تجرب البرنامج من غير حساب لحد ما يتفعل.");
    return;
  }
  const btns = [$("#googleLoginBtn"), $("#facebookLoginBtn")];
  btns.forEach((b) => { b.disabled = true; });
  try {
    if (isNativeApp()) {
      // جوه التطبيق: الدخول يفتح في متصفح الجهاز والرجوع ييجي على رابط
      // خاص بالتطبيق، عشان الجلسة تتكمل هنا مش على الموقع.
      const { data, error } = await sb.auth.signInWithOAuth({
        provider,
        options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true }
      });
      if (error || !data || !data.url) {
        toast(friendlyError(error || new Error("oauth url missing")));
        btns.forEach((b) => { b.disabled = false; });
        return;
      }
      const browser = capPlugin("Browser");
      if (browser && browser.open) await browser.open({ url: data.url });
      else window.open(data.url, "_system");
      btns.forEach((b) => { b.disabled = false; });
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: location.origin + location.pathname }
    });
    if (error) { toast(friendlyError(error)); btns.forEach((b) => { b.disabled = false; }); }
  } catch (e) {
    toast(friendlyError(e));
    btns.forEach((b) => { b.disabled = false; });
  }
}
// استقبال رجوع الدخول على رابط التطبيق وتبديل الكود بجلسة هنا
let deepLinkHandled = "";
async function handleDeepLink(url) {
  if (!url || !url.startsWith(NATIVE_REDIRECT) || url === deepLinkHandled) return;
  deepLinkHandled = url;
  const browser = capPlugin("Browser");
  if (browser && browser.close) { try { await browser.close(); } catch (e) { /* تجاهل */ } }
  let params;
  try { params = new URL(url).searchParams; } catch (e) { params = new URLSearchParams(); }
  const hashParams = new URLSearchParams((url.split("#")[1] || ""));
  const code = params.get("code");
  const errDesc = params.get("error_description") || hashParams.get("error_description");
  const err = params.get("error") || hashParams.get("error");
  const box = $("#loginError");
  if (err || errDesc) {
    if (box) { box.textContent = friendlyError({ message: `${err || ""} ${errDesc || ""}` }); box.hidden = false; }
    return;
  }
  if (!code || !sb) return;
  if (box) { box.textContent = "رجعنا من جوجل، بنكمّل دخولك…"; box.hidden = false; }
  try {
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (error) throw error;
    if (data && data.session && data.session.user) await startSupabaseSession(data.session.user);
  } catch (e) {
    console.warn("deep link exchange", e && e.message);
    if (box) { box.textContent = friendlyError(e); box.hidden = false; }
  }
}
// زرار الرجوع في تليفون أندرويد: يقفل النافذة، يرجع خطوة في الشاشات،
// وما يخرجش من البرنامج إلا من الرئيسية.
function registerBackButton() {
  if (!isNativeApp()) return;
  const app = capPlugin("App");
  if (!app || !app.addListener) return;
  app.addListener("backButton", () => {
    if (!handleBack() && app.exitApp) app.exitApp();
  });
}
function registerDeepLink() {
  if (!isNativeApp()) return;
  const app = capPlugin("App");
  if (!app) return;
  if (app.addListener) app.addListener("appUrlOpen", (event) => handleDeepLink(event && event.url));
  if (app.getLaunchUrl) app.getLaunchUrl().then((res) => handleDeepLink(res && res.url)).catch(() => {});
}
// لو الدخول رجع بخطأ في الرابط، نعرضه بالمصري وننضف الرابط
function showOAuthReturnError() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const code = params.get("error_code") || hash.get("error_code");
  const err = params.get("error") || hash.get("error");
  const desc = params.get("error_description") || hash.get("error_description");
  if (!code && !err) return false;
  // نحتفظ بالسبب الحقيقي على الجهاز للتشخيص، ونعرض لميرو معناه بالمصري بس.
  // ما ننضفش الرابط هنا: التنضيف بعد ما نتأكد إن مفيش جلسة، عشان ما نمسحش
  // أي توكن راجع مع الخطأ قبل ما مكتبة الدخول تقراه.
  try {
    localStorage.setItem("msryyn-last-auth-error",
      JSON.stringify({ at: new Date().toISOString(), code, err, desc }));
  } catch (e) { /* تجاهل */ }
  console.warn("oauth return error", code, err, desc);
  const box = $("#loginError");
  if (box) {
    box.textContent = friendlyError({ message: `${code || ""} ${err || ""} ${desc || ""}` });
    box.hidden = false;
  }
  return true;
}
$("#googleLoginBtn").addEventListener("click", () => oauthLogin("google"));
$("#facebookLoginBtn").addEventListener("click", () =>
  toast("الدخول بفيسبوك لسه مش متفعل. ادخل بجوجل دلوقتي، وفيسبوك جاي قريب."));
$("#previewBtn").addEventListener("click", async () => {
  mode = "preview";
  if (!loadLocal()) seedPreview();
  saveLocal();
  enterApp();
  if (!myProfile().display_name) toast("ابدأ بعمل بروفايلك من قسم بروفايلي");
});

// الدخول للبرنامج ما يستناش جلب البيانات: نفتح الواجهة فوراً أول ما
// الجلسة تتأكد، والبيانات تيجي بعدها. ولو الجلب فشل أو علّق،
// البرنامج يفضل مفتوح ورسالة بالمصري تظهر بدل شاشة ثابتة.
async function startSupabaseSession(user) {
  if (enteredSupabase || !user) return;
  enteredSupabase = true;
  mode = "supabase";
  const meta = user.user_metadata || {};
  me = { id: user.id, name: meta.full_name || meta.name || "", photo: meta.avatar_url || meta.picture || null, email: (user.email || "").toLowerCase(), is_admin: (user.email || "").toLowerCase() === ADMIN_EMAIL };
  enterApp();
  // ننضف رابط الرجوع من أي كود/توكن بعد ما الجلسة اتحفظت
  if (/[?#].*(code|access_token)=/.test(location.href)) {
    history.replaceState(null, "", location.pathname);
  }
  try {
    // إنشاء البروفايل لو التريجر ما عملهوش، من غير ما يعلّق الدخول
    await Promise.race([
      sb.from("profiles").upsert(
        { id: user.id, display_name: me.name || (user.email || "").split("@")[0] || "عضو جديد" },
        { onConflict: "id", ignoreDuplicates: true }),
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
    await Promise.race([
      loadSupabaseData(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("network timeout")), 12000))
    ]);
    render();
    startRealtime();
  } catch (e) {
    console.warn("load after login", e && e.message);
    toast("دخلت حسابك، بس معرفناش نجيب البيانات دلوقتي. اتأكد من النت وحدّث الصفحة.");
    render();
  }
}

async function boot() {
  const hadReturnError = showOAuthReturnError();
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const isOAuthReturn = !!(params.get("code") || hash.get("access_token") || hadReturnError);
  if (isOAuthReturn && !hadReturnError) {
    const box = $("#loginError");
    if (box) { box.textContent = "رجعنا من جوجل، بنكمّل دخولك…"; box.hidden = false; }
  }
  // تسجيل الـservice worker بعد ما الدخول يستقر، وممنوع إعادة تحميل أثناء
  // رجوع OAuth عشان ما تضيعش الجلسة وهي بتتحفظ.
  const registerSW = () => {
    if (!("serviceWorker" in navigator) || !location.protocol.startsWith("http")) return;
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading || sessionStorage.getItem("msryyn-sw-reloaded")) return;
      if (/[?#].*(code|access_token|error)=/.test(location.href)) return;
      reloading = true;
      sessionStorage.setItem("msryyn-sw-reloaded", "1");
      location.reload();
    });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then((reg) => reg.update())
      .catch(() => {});
  };
  if (!CONFIGURED) {
    $("#setupNotice").hidden = false;
    registerSW();
    return;
  }
  if (!window.supabase) {
    const box = $("#loginError");
    if (box && box.hidden) {
      box.textContent = "معرفناش نحمّل خدمة الدخول. اتأكد من النت وحدّث الصفحة، أو جرّب البرنامج من غير حساب.";
      box.hidden = false;
    }
    registerSW();
    return;
  }
  // PKCE صريح: الكود الراجع بيتبدل بجلسة جوه المكتبة نفسها مرة واحدة بس،
  // ومفيش تبادل يدوي تاني ينافسه على نفس الكود.
  sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true,
      autoRefreshToken: true, storageKey: "msryyn-auth" }
  });
  registerDeepLink();
  let sessionSeen = false;
  sb.auth.onAuthStateChange((event, newSession) => {
    if (event === "SIGNED_OUT") {
      if (mode === "supabase") exitToLogin();
      return;
    }
    if (newSession && newSession.user && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED")) {
      sessionSeen = true;
      setTimeout(() => startSupabaseSession(newSession.user), 0);
    }
  });
  try {
    // ندي المكتبة وقتها تكمل تبادل الكود وحفظ الجلسة، ونعيد المحاولة
    // كام مرة قبل ما نقول إن الدخول ما كملش.
    let session = null;
    for (let attempt = 0; attempt < 4 && !session; attempt++) {
      const { data: sessionData } = await Promise.race([
        sb.auth.getSession(),
        new Promise((resolve) => setTimeout(() => resolve({ data: { session: null } }), 8000))
      ]);
      session = sessionData && sessionData.session;
      if (!session && isOAuthReturn && !hadReturnError) {
        await new Promise((resolve) => setTimeout(resolve, 700));
      } else if (!session) break;
    }
    if (session && session.user) {
      await startSupabaseSession(session.user);
    } else if (isOAuthReturn && !hadReturnError && !sessionSeen) {
      const box = $("#loginError");
      if (box) {
        box.textContent = "رجعنا من جوجل بس الدخول ما كملش. دوّس دخول بجوجل مرة واحدة تانية من نفس المتصفح ده.";
        box.hidden = false;
      }
    }
    if (isOAuthReturn && !session) history.replaceState(null, "", location.pathname);
  } catch (e) {
    console.warn("boot session", e && e.message);
    const box = $("#loginError");
    if (box && box.hidden) {
      box.textContent = friendlyError(e);
      box.hidden = false;
    }
  } finally {
    registerSW();
  }
}
registerBackButton();
boot();
