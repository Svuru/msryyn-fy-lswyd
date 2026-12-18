// بيجهز مجلد www اللي Capacitor بيغلفه جوه الـAPK،
// بينسخ ملفات الويب بس من غير ملفات المشروع التانية.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const www = path.join(root, "www");
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, "icons"), { recursive: true });
for (const f of ["index.html", "styles.css", "share-links.js", "app.js", "gov-themes.js", "i18n.js", "i18n-dict.js", "hero-image.js", "update.js", "version.json", "config.js", "manifest.webmanifest", "sw.js"]) {
  fs.copyFileSync(path.join(root, f), path.join(www, f));
}
for (const f of fs.readdirSync(path.join(root, "icons"))) {
  fs.copyFileSync(path.join(root, "icons", f), path.join(www, "icons", f));
}
console.log("www جاهز");
