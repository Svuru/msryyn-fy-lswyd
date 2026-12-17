"use strict";
/* تنبيه التحديث جوه البرنامج — مصريين في السويد
   البرنامج عارف رقم نسخته (APP_VERSION)، وبيقارنه بأحدث نسخة منشورة
   في version.json على الموقع الحي. لو فيه أحدث، يظهر بانر واضح:
   في التطبيق زرار تحميل أحدث APK، وعلى الموقع زرار تحديث الصفحة.
   مع كل إصدار جديد: ارفع APP_VERSION هنا ورقم version في version.json
   لنفس الرقم (الشرح الكامل في README، قسم «نشر تحديث جديد»). */
(function () {
  const APP_VERSION = 24;
  const VERSION_URL = window.MSRYYN_VERSION_URL
    || "https://svuru.github.io/msryyn-fy-lswyd/version.json";
  const FALLBACK_APK_URL =
    "https://nightly.link/Svuru/msryyn-fy-lswyd/workflows/build-apk/main/msryyn-debug-apk.zip";
  const DISMISS_KEY = "msryyn-update-dismissed";
  const CHECK_EVERY_MS = 30 * 60 * 1000;

  const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform
    && window.Capacitor.isNativePlatform());
  const todayKey = () => new Date().toISOString().slice(0, 10);

  function shouldShow(latest, dismissed) {
    if (!latest || !(Number(latest) > APP_VERSION)) return false;
    // «بعدين» بيقفل التنبيه لليوم ده بس، وبيرجع تاني يوم لو لسه ما حدّثش
    return dismissed !== todayKey() + ":" + Number(latest);
  }

  function hideBanner() {
    const el = document.getElementById("updateBanner");
    if (el) el.remove();
  }

  function showBanner(info) {
    hideBanner();
    const native = isNative();
    const bar = document.createElement("div");
    bar.id = "updateBanner";
    bar.className = "update-banner";
    bar.setAttribute("role", "alert");
    bar.innerHTML =
      '<div class="update-banner-text"><strong>فيه تحديث جديد 🎉</strong>' +
      "<span>" + (native
        ? "نزّل النسخة الجديدة وثبّتها فوق القديمة، وحسابك وبياناتك هيفضلوا زي ما هما."
        : "حدّث الصفحة أو اسحب لتحت عشان توصلك أحدث نسخة.") +
      "</span></div>" +
      '<div class="update-banner-actions">' +
      '<button type="button" class="btn update-banner-main">' +
      (native ? "نزّل التحديث" : "حدّث دلوقتي") + "</button>" +
      '<button type="button" class="btn btn-ghost update-banner-later">بعدين</button>' +
      "</div>";
    document.body.appendChild(bar);
    bar.querySelector(".update-banner-main").addEventListener("click", () => {
      if (!native) { location.reload(); return; }
      const url = (info && info.apk) || FALLBACK_APK_URL;
      const browser = window.Capacitor && window.Capacitor.Plugins
        && window.Capacitor.Plugins.Browser;
      if (browser && browser.open) browser.open({ url });
      else window.open(url, "_blank");
    });
    bar.querySelector(".update-banner-later").addEventListener("click", () => {
      try { localStorage.setItem(DISMISS_KEY, todayKey() + ":" + Number(info.version)); } catch (e) {}
      hideBanner();
    });
  }

  async function check() {
    try {
      const res = await fetch(VERSION_URL + "?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return false;
      const info = await res.json();
      let dismissed = null;
      try { dismissed = localStorage.getItem(DISMISS_KEY); } catch (e) {}
      if (shouldShow(info && info.version, dismissed)) { showBanner(info); return true; }
      hideBanner();
      return false;
    } catch (e) { return false; }
  }

  function start() {
    check();
    setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else start();

  // فحص فوري من الإعدادات: يرجّع النتيجة من غير ما يفرض البانر
  async function checkNow() {
    const res = await fetch(VERSION_URL + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return null;
    const info = await res.json();
    const latest = Number(info && info.version) || APP_VERSION;
    return { version: APP_VERSION, latest, native: isNative(),
             updateAvailable: latest > APP_VERSION, info };
  }
  function openUpdate(info) {
    if (!isNative()) { location.reload(); return; }
    const url = (info && info.apk) || FALLBACK_APK_URL;
    const browser = window.Capacitor && window.Capacitor.Plugins
      && window.Capacitor.Plugins.Browser;
    if (browser && browser.open) browser.open({ url });
    else window.open(url, "_blank");
  }

  window.MSRYYN_UPDATE = { version: APP_VERSION, check, shouldShow, checkNow, openUpdate };
})();
