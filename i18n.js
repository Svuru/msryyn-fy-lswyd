"use strict";
/* ترجمة واجهة مصريين في السويد: عربي، إنجليزي، سويدي، دنمركي.
   النص العربي هو المفتاح، والترجمة بتتطبق على كل نص ظاهر وبيتحدث. */
(function () {
  const DICT = window.I18N_DICT || {};
  const LANGS = { ar: "العربية", en: "English", sv: "Svenska", da: "Dansk" };
  const LOCALES = { ar: "ar-EG", en: "en-GB", sv: "sv-SE", da: "da-DK" };
  let lang = "ar";
  try { lang = localStorage.getItem("msryyn-lang") || "ar"; } catch (e) {}
  if (!LANGS[lang]) lang = "ar";

  // مقاطع ديناميكية فيها أرقام أو أسماء
  const PATTERNS = [
    [/^(\d+) مجموعة$/, { en: "$1 groups", sv: "$1 grupper", da: "$1 grupper" }],
    [/^(\d+) عضو$/, { en: "$1 members", sv: "$1 medlemmar", da: "$1 medlemmer" }],
    [/^(\d+) إعلان$/, { en: "$1 listings", sv: "$1 annonser", da: "$1 opslag" }],
    [/^(\d+) مناسبة جاية$/, { en: "$1 upcoming occasions", sv: "$1 kommande tillfällen", da: "$1 kommende begivenheder" }],
    [/^💬 تعليقات \((\d+)\)$/, { en: "💬 Comments ($1)", sv: "💬 Kommentarer ($1)", da: "💬 Kommentarer ($1)" }],
    [/^(\d+) رسالة جديدة$/, { en: "$1 new messages", sv: "$1 nya meddelanden", da: "$1 nye beskeder" }],
    [/^جديد (\d+)$/, { en: "New $1", sv: "Nytt $1", da: "Ny $1" }],
    [/^إعلان رقم (\d+)$/, { en: "Ad no. $1", sv: "Annons nr $1", da: "Opslag nr. $1" }],
    [/^السن: (\d+) سنة$/, { en: "Age: $1", sv: "Ålder: $1 år", da: "Alder: $1 år" }],
    [/^الطول: (\d+) سم$/, { en: "Height: $1 cm", sv: "Längd: $1 cm", da: "Højde: $1 cm" }],
    [/^🖼️ معرض صوري \((\d+)\/12\)$/, { en: "🖼️ My photo gallery ($1/12)", sv: "🖼️ Mitt fotogalleri ($1/12)", da: "🖼️ Mit fotogalleri ($1/12)" }],
    [/^تحذف مجموعة «(.+)» نهائياً؟$/, { en: "Delete the group “$1” permanently?", sv: "Ta bort gruppen ”$1” permanent?", da: "Slet gruppen »$1« permanent?" }],
    [/^لازم تسجل دخولك بحسابك الأول عشان (.+)\.$/, { en: "You need to sign in with your account first to $1.", sv: "Du måste logga in med ditt konto först för att $1.", da: "Du skal logge ind med din konto først for at $1." }]
  ];
  // أفعال requireAccount
  const ACTIONS = {
    "تنشر خبر": { en: "post news", sv: "publicera nyheter", da: "slå nyheder op" },
    "تعدّل البوست": { en: "edit the post", sv: "redigera inlägget", da: "redigere opslaget" },
    "تعمل مجموعة": { en: "create a group", sv: "skapa en grupp", da: "oprette en gruppe" },
    "تنضم للمجموعات": { en: "join groups", sv: "gå med i grupper", da: "blive medlem af grupper" },
    "تعمل عيلة": { en: "create a family", sv: "skapa en familj", da: "oprette en familie" },
    "تنضم لعيلة": { en: "join a family", sv: "gå med i en familj", da: "blive medlem af en familie" },
    "تبلغ": { en: "report", sv: "anmäla", da: "anmelde" },
    "تنشر إعلان خدمة": { en: "post a service listing", sv: "publicera en tjänsteannons", da: "slå en serviceannonce op" },
    "تبعت رسايل": { en: "send messages", sv: "skicka meddelanden", da: "sende beskeder" },
    "تكتب في الشات": { en: "write in the chat", sv: "skriva i chatten", da: "skrive i chatten" },
    "تتفاعل مع الأخبار": { en: "react to news", sv: "reagera på nyheter", da: "reagere på nyheder" },
    "تعلق": { en: "comment", sv: "kommentera", da: "kommentere" },
    "تأكد حضورك": { en: "confirm your attendance", sv: "bekräfta din närvaro", da: "bekræfte din deltagelse" },
    "تنزل إعلان ارتباط": { en: "post a matchmaking ad", sv: "publicera en matchningsannons", da: "slå en matchmaking-annonce op" },
    "تبدي اهتمامك": { en: "show your interest", sv: "visa ditt intresse", da: "vise din interesse" }
  };

  const sortedKeys = Object.keys(DICT).sort((a, b) => b.length - a.length);
  function translateText(text) {
    if (lang === "ar" || !text || !/[\u0600-\u06FF]/.test(text)) return text;
    const trimmed = text.trim();
    // تطابق كامل أولاً
    if (DICT[trimmed] && DICT[trimmed][lang]) return text.replace(trimmed, DICT[trimmed][lang]);
    for (const [re, tr] of PATTERNS) {
      const m = trimmed.match(re);
      if (m && tr[lang]) {
        let out = tr[lang];
        m.forEach((g, i) => { if (i) out = out.replace("$" + i, (ACTIONS[g] && ACTIONS[g][lang]) || g); });
        return text.replace(trimmed, out);
      }
    }
    // استبدال مقاطع معروفة جوه نص أطول (أطول مقطع الأول)
    let out = text;
    for (const k of sortedKeys) {
      if (k.length >= 3 && out.includes(k) && DICT[k][lang]) out = out.split(k).join(DICT[k][lang]);
    }
    return out;
  }

  const ATTRS = ["placeholder", "aria-label", "title", "alt"];
  function translateNode(root) {
    if (lang === "ar" || !root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      if (n.parentElement && n.parentElement.closest("[data-no-i18n]")) return;
      const t = translateText(n.nodeValue);
      if (t !== n.nodeValue) n.nodeValue = t;
    });
    (root.querySelectorAll ? root.querySelectorAll("[placeholder],[aria-label],[title],[alt]") : []).forEach((el) => {
      if (el.closest && el.closest("[data-no-i18n]")) return;
      ATTRS.forEach((a) => {
        const v = el.getAttribute(a);
        if (v) { const t = translateText(v); if (t !== v) el.setAttribute(a, t); }
      });
    });
    if (root === document.body) document.title = translateText("مصريين في السويد");
  }

  let observer = null;
  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    if (observer) observer.disconnect();
    translateNode(document.body);
    if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function setLang(next) {
    if (!LANGS[next]) return;
    lang = next;
    try { localStorage.setItem("msryyn-lang", lang); } catch (e) {}
    if (lang === "ar") { location.reload(); return; }
    apply();
    document.dispatchEvent(new CustomEvent("msryyn-lang", { detail: lang }));
  }

  document.addEventListener("DOMContentLoaded", () => {
    observer = new MutationObserver((muts) => {
      if (lang === "ar") return;
      observer.disconnect();
      muts.forEach((m) => {
        if (m.type === "characterData") {
          if (m.target.parentElement && m.target.parentElement.closest("[data-no-i18n]")) return;
          const t = translateText(m.target.nodeValue);
          if (t !== m.target.nodeValue) m.target.nodeValue = t;
        } else m.addedNodes.forEach((n) => { if (n.nodeType === 1) translateNode(n); else if (n.nodeType === 3) { if (n.parentElement && n.parentElement.closest("[data-no-i18n]")) return; const t = translateText(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } });
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    apply();
  });

  window.MSRYYN_I18N = { get lang() { return lang; }, setLang, translateText, LANGS, locale: () => LOCALES[lang] };
})();
