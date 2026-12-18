"use strict";
/* مشاركة البوستات ومعاينة روابط يوتيوب وفيسبوك — مصريين في السويد
   أمان: ما بنجيبش بيانات من فيسبوك/يوتيوب من المتصفح (CORS وخصوصية)،
   بنعرض صورة يوتيوب المصغرة الرسمية وبطاقة أنيقة لفيسبوك،
   والفيديو ما يتحملش إلا لما العضو يدوس تشغيل (تحميل كسول). */
(function () {
  const SITE_URL = "https://svuru.github.io/msryyn-fy-lswyd/";
  const esc = (s) => String(s ?? "").replace(/[&<>\"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const postUrl = (postId) => SITE_URL + "?post=" + encodeURIComponent(postId);

  function shareTargets(title, text, url) {
    const full = (text ? text + "\n" : "") + url;
    return {
      whatsapp: "https://wa.me/?text=" + encodeURIComponent(full),
      facebook: "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url),
      x: "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title || "") +
         "&url=" + encodeURIComponent(url),
      telegram: "https://t.me/share/url?url=" + encodeURIComponent(url) +
                "&text=" + encodeURIComponent(title || ""),
      email: "mailto:?subject=" + encodeURIComponent(title || "") +
             "&body=" + encodeURIComponent(full)
    };
  }

  /* استخراج أول رابط يوتيوب أو فيسبوك من نص البوست */
  const URL_RE = /https?:\/\/[^\s<>"']+/gi;
  function cleanUrl(u) { return u.replace(/[)\].,،؛!?]+$/u, ""); }
  function youtubeId(u) {
    let url;
    try { url = new URL(u); } catch (e) { return null; }
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    let id = null;
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0];
    else if (host === "youtube.com" || host === "music.youtube.com" ||
             host === "youtube-nocookie.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["shorts", "live", "embed", "v"].includes(parts[0])) id = parts[1];
      }
    }
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  }
  function isFacebook(u) {
    let url;
    try { url = new URL(u); } catch (e) { return false; }
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "").replace(/^web\./, "");
    return host === "facebook.com" || host === "fb.watch" || host === "fb.com";
  }
  function findLink(text) {
    const urls = String(text || "").match(URL_RE) || [];
    for (const raw of urls) {
      const u = cleanUrl(raw);
      const yt = youtubeId(u);
      if (yt) return { kind: "youtube", url: u, id: yt };
      if (isFacebook(u)) return { kind: "facebook", url: u };
    }
    return null;
  }

  function linkPreviewHTML(text) {
    const link = findLink(text);
    if (!link) return "";
    if (link.kind === "youtube") {
      return `<div class="link-preview link-preview-yt" data-no-i18n>
        <button type="button" class="yt-thumb" data-yt-play="${esc(link.id)}"
          aria-label="اضغط للتشغيل">
          <img src="https://i.ytimg.com/vi/${esc(link.id)}/hqdefault.jpg"
            alt="" loading="lazy" referrerpolicy="no-referrer">
          <span class="yt-play" aria-hidden="true">▶</span>
          <span class="yt-badge">▶ YouTube</span>
        </button>
      </div>`;
    }
    let label = "facebook.com";
    try {
      const u = new URL(link.url);
      label = u.hostname.replace(/^www\./, "") +
        (u.pathname && u.pathname !== "/" ? u.pathname : "");
      if (label.length > 64) label = label.slice(0, 61) + "…";
    } catch (e) { /* تجاهل */ }
    return `<a class="link-preview link-preview-fb" href="${esc(link.url)}"
      target="_blank" rel="noopener noreferrer" data-no-i18n>
      <span class="fb-logo" aria-hidden="true">f</span>
      <span class="fb-meta"><strong>منشور فيسبوك</strong>
      <small dir="ltr">${esc(label)}</small></span>
      <span class="fb-open">افتح على فيسبوك ↗</span>
    </a>`;
  }

  /* تشغيل يوتيوب جوه البوست عند الدوس بس (مفيش تحميل قبل كده) */
  if (typeof document !== "undefined") {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest && e.target.closest("[data-yt-play]");
      if (!btn) return;
      const id = btn.dataset.ytPlay;
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return;
      const wrap = btn.closest(".link-preview-yt") || btn.parentElement;
      wrap.innerHTML =
        `<iframe class="yt-frame" src="https://www.youtube-nocookie.com/embed/${esc(id)}?autoplay=1&rel=0"
          title="فيديو يوتيوب" loading="lazy" allowfullscreen
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
          referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    });
  }

  const api = { SITE_URL, postUrl, shareTargets, findLink, youtubeId, isFacebook, linkPreviewHTML };
  if (typeof window !== "undefined") window.MSRYYN_SHARE = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
