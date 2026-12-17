// توقيع ثابت لنسخ التجربة + رقم نسخة أندرويد يزيد مع كل إصدار.
// المشكلة اللي بيحلها: كل بناء GitHub Actions كان بيوقّع الـAPK بمفتاح
// debug جديد متولّد على جهاز البناء، فأندرويد يرفض تثبيت النسخة الجديدة
// تحديثاً فوق القديمة (توقيع مختلف). هنا بنستخدم مفتاح debug واحد ثابت
// للمشروع كله، فكل نسخة جاية تتثبت فوق اللي قبلها على طول.
//
// تنبيه أمان مهم: المفتاح ده مدمج في الكود والمستودع عام، فهو للتجربة
// والتوزيع المباشر بس، ومش سرّي. قبل النشر على Google Play لازم مفتاح
// release خاص يتحفظ في GitHub Actions secret (وما يتحطش في الكود أبداً)
// ويتعدّل ملف الـworkflow من المتصفح عشان يقراه.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

// مفتاح debug ثابت (PKCS12، alias: msryyn) — بصمة الشهادة SHA-256:
// 5C:4E:DA:E7:DD:08:A4:CD:E7:CD:01:E9:F5:DD:46:19:D7:B4:B7:2B:07:9E:7D:EC:EF:65:FF:3E:F9:0B:3E:46
const KEYSTORE_B64 =
  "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" ;
const KEYSTORE_FILE = "msryyn-debug.keystore";
const STORE_PASSWORD = "msryyn-debug";
const KEY_ALIAS = "msryyn";

const gradlePath = path.join(root, "android", "app", "build.gradle");
if (!fs.existsSync(gradlePath)) {
  console.log("مجلد أندرويد مش موجود، تخطي التوقيع");
  process.exit(0);
}

// رقم النسخة من version.json (نفس رقم نسخة البرنامج، v27 مثلاً)
let version = 1;
try {
  version = Number(JSON.parse(fs.readFileSync(path.join(root, "version.json"), "utf8")).version) || 1;
} catch (e) { /* نكمل برقم 1 لو الملف مش مقروء */ }

// كتابة ملف المفتاح الثابت في جذر المشروع
fs.writeFileSync(path.join(root, KEYSTORE_FILE), Buffer.from(KEYSTORE_B64, "base64"));

let gradle = fs.readFileSync(gradlePath, "utf8");

// versionCode يزيد مع كل إصدار وversionName يطابق نسخة البرنامج
gradle = gradle.replace(/versionCode\s+\d+/, "versionCode " + version);
gradle = gradle.replace(/versionName\s+"[^"]*"/, 'versionName "v' + version + '"');

// إعداد توقيع debug بالمفتاح الثابت (مرة واحدة بس، آمن للتكرار)
if (!gradle.includes("msryynSigning")) {
  const signing = [
    "    signingConfigs {",
    "        msryynSigning {",
    "            storeFile file('../../" + KEYSTORE_FILE + "')",
    "            storePassword '" + STORE_PASSWORD + "'",
    "            keyAlias '" + KEY_ALIAS + "'",
    "            keyPassword '" + STORE_PASSWORD + "'",
    "            storeType 'PKCS12'",
    "        }",
    "    }",
    ""
  ].join("\n");
  gradle = gradle.replace(/android\s*\{/, "android {\n" + signing);
  if (/buildTypes\s*\{/.test(gradle)) {
    gradle = gradle.replace(/buildTypes\s*\{/, "buildTypes {\n        debug { signingConfig signingConfigs.msryynSigning }");
  } else {
    gradle = gradle.replace(/android\s*\{/, "android {\n    buildTypes { debug { signingConfig signingConfigs.msryynSigning } }");
  }
}

fs.writeFileSync(gradlePath, gradle);
console.log("توقيع أندرويد ثابت جاهز، versionCode=" + version + " versionName=v" + version);
