// ============================================================
// إعدادات الربط مع Supabase
// ------------------------------------------------------------
// الخطوات بالتفصيل في README.md.
// بعد إنشاء مشروع Supabase، حط هنا:
//   SUPABASE_URL      : رابط المشروع، شكله https://xxxx.supabase.co
//   SUPABASE_ANON_KEY : المفتاح العام (anon / publishable) من إعدادات المشروع
// دول مش أسرار: المفتاح العام مصمم يظهر في كود الواجهة،
// والحماية الحقيقية من سياسات RLS في schema.sql.
// ممنوع تحط هنا مفتاح service_role أو أي سر خاص بجوجل/فيسبوك،
// الأسرار دي بتتحط جوه Supabase بس ومش في الكود ولا في الشات.
// ============================================================
window.APP_CONFIG = {
  SUPABASE_URL: "https://coojxzucfzvtciripkss.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_m6S2nfv_Dv2z9qsJjl7kRg_Ed_lX1ft"
};
