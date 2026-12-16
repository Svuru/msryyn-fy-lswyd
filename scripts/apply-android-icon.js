// بيحط أيقونة البرنامج الجديدة (علم مصر والسويد) أيقونةً للتطبيق في أندرويد
// بعد كل cap sync، بدل أيقونة Capacitor الافتراضية.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const svg = fs.readFileSync(path.join(root, "icons", "icon.svg"), "utf8");
const match = svg.match(/base64,([A-Za-z0-9+/=]+)/);
if (!match) { console.error("مش لاقي بيانات الأيقونة في icons/icon.svg"); process.exit(1); }
const png = Buffer.from(match[1], "base64");
const res = path.join(root, "android", "app", "src", "main", "res");
if (!fs.existsSync(res)) { console.log("مجلد أندرويد مش موجود، تخطي الأيقونة"); process.exit(0); }
for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  const dir = path.join(res, `mipmap-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) {
    fs.writeFileSync(path.join(dir, name), png);
  }
}
const values = path.join(res, "values");
fs.mkdirSync(values, { recursive: true });
fs.writeFileSync(path.join(values, "ic_launcher_background.xml"),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F7C948</color>\n</resources>\n');
console.log("أيقونة أندرويد اتحدثت");
// الأيقونة التكيفية (أندرويد 8+) لازم تشاور على صورتنا مش رسم Capacitor الافتراضي
const adaptiveDir = path.join(res, "mipmap-anydpi-v26");
fs.mkdirSync(adaptiveDir, { recursive: true });
const adaptive = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n';
fs.writeFileSync(path.join(adaptiveDir, "ic_launcher.xml"), adaptive);
fs.writeFileSync(path.join(adaptiveDir, "ic_launcher_round.xml"), adaptive);
