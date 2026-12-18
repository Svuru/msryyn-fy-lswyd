// توقيع نسخة الإصدار الرسمية (Google Play) بمفتاح release خاص.
// المفتاح وكلمات سره بييجوا من متغيرات بيئة (GitHub Actions secrets)
// وما بيتحطوش في الكود ولا المستودع أبداً:
//   RELEASE_KEYSTORE_PATH  مسار ملف المفتاح على جهاز البناء
//   RELEASE_KEYSTORE_PASSWORD / RELEASE_KEY_ALIAS / RELEASE_KEY_PASSWORD
// بيشتغل بعد cap sync في بناء الإصدار بس، ومش بيأثر على نسخ التجربة.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const gradlePath = path.join(root, "android", "app", "build.gradle");
const varsPath = path.join(root, "android", "variables.gradle");

const keystore = process.env.RELEASE_KEYSTORE_PATH;
const storePassword = process.env.RELEASE_KEYSTORE_PASSWORD;
const keyAlias = process.env.RELEASE_KEY_ALIAS || "msryyn-release";
const keyPassword = process.env.RELEASE_KEY_PASSWORD || storePassword;
if (!keystore || !storePassword) {
  console.error("ناقص RELEASE_KEYSTORE_PATH أو RELEASE_KEYSTORE_PASSWORD");
  process.exit(1);
}
if (!fs.existsSync(gradlePath)) {
  console.error("مجلد أندرويد مش موجود، شغّل cap add/sync الأول");
  process.exit(1);
}

// متطلب Google Play الحالي: target API 36 (أندرويد 16)
if (fs.existsSync(varsPath)) {
  let vars = fs.readFileSync(varsPath, "utf8");
  vars = vars.replace(/compileSdkVersion\s*=\s*\d+/, "compileSdkVersion = 36");
  vars = vars.replace(/targetSdkVersion\s*=\s*\d+/, "targetSdkVersion = 36");
  fs.writeFileSync(varsPath, vars);
}

let gradle = fs.readFileSync(gradlePath, "utf8");
// القيم بتتقرا من البيئة وقت البناء، مش مكتوبة في الملف
if (!gradle.includes("msryynRelease")) {
  const signing = [
    "    signingConfigs {",
    "        msryynRelease {",
    "            storeFile file(System.getenv('RELEASE_KEYSTORE_PATH'))",
    "            storePassword System.getenv('RELEASE_KEYSTORE_PASSWORD')",
    "            keyAlias System.getenv('RELEASE_KEY_ALIAS') ?: 'msryyn-release'",
    "            keyPassword System.getenv('RELEASE_KEY_PASSWORD') ?: System.getenv('RELEASE_KEYSTORE_PASSWORD')",
    "            storeType 'PKCS12'",
    "        }",
    "    }",
    ""
  ].join("\n");
  gradle = gradle.replace(/android\s*\{/, "android {\n" + signing);
}
if (/buildTypes\s*\{/.test(gradle) && !gradle.includes("release { signingConfig signingConfigs.msryynRelease")) {
  gradle = gradle.replace(/buildTypes\s*\{/,
    "buildTypes {\n        release { signingConfig signingConfigs.msryynRelease\n            minifyEnabled false\n        }");
}
fs.writeFileSync(gradlePath, gradle);
console.log("توقيع الإصدار الرسمي جاهز (المفتاح من البيئة، مش من الكود)");
