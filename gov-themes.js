"use strict";
/* ثيمات محافظات مصر الـ27 — كل محافظة بلونها وصورة معلمها المشهور.
   الصور رسومات أصلية خفيفة (SVG) بتتولد هنا في الكود، فحجم البرنامج
   ما بيكبرش: 27 صورة معالم في ملف واحد صغير بدل 27 صورة فوتوغرافية تقيلة. */
(function () {
  // [الكود، الاسم بالعربي، بالإنجليزي، بالسويدي، بالدنمركي، المعلم بالعربي، المعلم بالإنجليزي، المنطقة، لون السماء، لون المعلم، نوع المشهد]
  const ROWS = [
    ["cairo","القاهرة","Cairo","Kairo","Kairo","برج القاهرة","Cairo Tower","capital","#f6c177","#7a3b2e","tower"],
    ["giza","الجيزة","Giza","Giza","Giza","أهرامات الجيزة","Giza Pyramids","capital","#f2d492","#8a6d1f","pyramid"],
    ["qalyubia","القليوبية","Qalyubia","Qalyubia","Qalyubia","قناطر القليوبية","Qalyubia Barrages","capital","#a8d8b9","#1f5c46","barrage"],
    ["alexandria","الإسكندرية","Alexandria","Alexandria","Alexandria","قلعة قايتباي","Qaitbay Citadel","coast","#9fd3e8","#24506b","citadel"],
    ["beheira","البحيرة","Beheira","Beheira","Beheira","رشيد والنيل","Rosetta & the Nile","delta","#b7e0c8","#2e6b4f","palms"],
    ["dakahlia","الدقهلية","Dakahlia","Dakahlia","Dakahlia","كوبري المنصورة","Mansoura Bridge","delta","#a9cdea","#2b4d7a","bridge"],
    ["gharbia","الغربية","Gharbia","Gharbia","Gharbia","مسجد السيد البدوي بطنطا","El-Badawi Mosque, Tanta","delta","#cdeac0","#33691e","mosque"],
    ["kafr-elsheikh","كفر الشيخ","Kafr El Sheikh","Kafr El Sheikh","Kafr El Sheikh","بحيرة البرلس","Lake Burullus","coast","#aee3dd","#17616b","boat"],
    ["menofia","المنوفية","Menofia","Menofia","Menofia","خضرة الدلتا","Delta Greenery","delta","#c4e7a5","#3d6b1f","palms"],
    ["sharqia","الشرقية","Sharqia","Sharqia","Sharqia","نخيل الزقازيق","Zagazig Palms","delta","#f0e0a8","#6b5a1f","palms"],
    ["damietta","دمياط","Damietta","Damietta","Damietta","رأس البر والميناء","Ras El Bar Port","coast","#a5d6f2","#1d4e79","crane"],
    ["portsaid","بورسعيد","Port Said","Port Said","Port Said","فنار بورسعيد","Port Said Lighthouse","canal","#ffd9a0","#8a4b1f","lighthouse"],
    ["ismailia","الإسماعيلية","Ismailia","Ismailia","Ismailia","قناة السويس","Suez Canal","canal","#a8e0e6","#14666e","ship"],
    ["suez","السويس","Suez","Suez","Suez","ميناء السويس","Suez Port","canal","#ffc9a3","#7a3d1f","crane"],
    ["north-sinai","شمال سيناء","North Sinai","Norra Sinai","Nordsinai","نخيل العريش","Arish Palms","canal","#ffe3ae","#7a5a1f","beach"],
    ["south-sinai","جنوب سيناء","South Sinai","Södra Sinai","Sydsinai","جبال سانت كاترين","Mount Catherine","canal","#e8b4a0","#6e3428","mountains"],
    ["faiyum","الفيوم","Faiyum","Faiyum","Faiyum","سواقي الفيوم","Faiyum Waterwheels","upper","#bfe3b4","#2f662e","wheel"],
    ["beni-suef","بني سويف","Beni Suef","Beni Suef","Beni Suef","كوبري بني سويف","Beni Suef Bridge","upper","#c9dcf2","#33527a","bridge"],
    ["minya","المنيا","Minya","Minya","Minya","تل العمارنة","Tell el-Amarna","upper","#f2d8a7","#7a5c1f","columns"],
    ["asyut","أسيوط","Asyut","Asyut","Asyut","قناطر أسيوط","Asyut Barrage","upper","#d8e6b8","#4a6626","barrage"],
    ["sohag","سوهاج","Sohag","Sohag","Sohag","معبد أبيدوس","Abydos Temple","upper","#f0cf9e","#7a4d1f","temple"],
    ["qena","قنا","Qena","Qena","Qena","معبد دندرة","Dendera Temple","upper","#eac9a8","#6e451f","columns"],
    ["luxor","الأقصر","Luxor","Luxor","Luxor","معبد الأقصر","Luxor Temple","upper","#ffd27a","#8a5a1f","obelisk"],
    ["aswan","أسوان","Aswan","Aswan","Aswan","فلوكة النيل","Nile Felucca","upper","#ffb98a","#7a3d2e","felucca"],
    ["red-sea","البحر الأحمر","Red Sea","Röda havet","Det Røde Hav","شعاب الغردقة","Hurghada Reefs","redsea","#8fd8e8","#0f5e73","coral"],
    ["new-valley","الوادي الجديد","New Valley","New Valley","New Valley","واحة الداخلة","Dakhla Oasis","redsea","#f6dd9e","#7a5c1f","oasis"],
    ["matrouh","مطروح","Matrouh","Matrouh","Matrouh","شاطئ كليوباترا","Cleopatra Beach","coast","#a5e8dd","#14665c","beach"]
  ];
  const REGIONS = {
    capital: { ar: "القاهرة الكبرى", en: "Greater Cairo", sv: "Storkairo", da: "Storkairo" },
    delta: { ar: "الدلتا", en: "The Delta", sv: "Deltat", da: "Deltaet" },
    coast: { ar: "الساحل الشمالي والبحر المتوسط", en: "Mediterranean Coast", sv: "Medelhavskusten", da: "Middelhavskysten" },
    canal: { ar: "القناة وسيناء", en: "Canal & Sinai", sv: "Kanalen & Sinai", da: "Kanalen & Sinai" },
    upper: { ar: "الصعيد والفيوم", en: "Upper Egypt & Faiyum", sv: "Övre Egypten & Faiyum", da: "Øvre Egypten & Faiyum" },
    redsea: { ar: "البحر الأحمر والواحات", en: "Red Sea & Oases", sv: "Röda havet & oaserna", da: "Det Røde Hav & oaserne" }
  };
  const SHAPES = {
    pyramid: "M60 200 L160 70 L260 200 Z M210 200 L290 110 L370 200 Z",
    tower: "M188 200 L196 60 Q200 40 204 60 L212 200 Z M172 78 Q200 58 228 78 L222 96 Q200 82 178 96 Z",
    citadel: "M110 200 V120 h24 v-18 h22 v18 h88 v-18 h22 v18 h24 v80 Z M186 120 v-34 h28 v34 Z",
    lighthouse: "M186 200 L194 84 h12 L214 200 Z M182 84 h36 v-16 h-36 Z M176 200 h48 v10 h-48 Z",
    temple: "M80 200 V110 h240 v90 h-24 V128 H104 v72 Z M70 110 h260 v-16 H70 Z",
    columns: "M70 200 V96 h260 v14 H70 Z M92 200 V122 h18 v78 Z M142 200 V122 h18 v78 Z M192 200 V122 h18 v78 Z M242 200 V122 h18 v78 Z M292 200 V122 h18 v78 Z",
    obelisk: "M150 200 V96 h240 v104 h-22 V114 H172 v86 Z M96 200 L104 60 L112 200 Z M98 60 L104 38 L110 60 Z",
    mosque: "M120 200 V150 Q120 104 200 96 Q280 104 280 150 V200 Z M88 200 V70 h14 v130 Z M80 70 h30 l-15 -26 Z M298 200 V70 h14 v130 Z M290 70 h30 l-15 -26 Z",
    ship: "M70 186 h260 l-34 26 H104 Z M150 186 V132 h90 v54 Z M196 132 V92 h10 v40 Z",
    crane: "M96 200 V70 h190 v14 H112 v116 Z M262 84 v44 h-8 V84 Z M238 128 h56 l-8 22 h-40 Z",
    bridge: "M30 168 Q200 96 370 168 v16 Q200 116 30 184 Z M70 200 v-34 h14 v34 Z M193 200 v-52 h14 v52 Z M316 200 v-34 h14 v34 Z",
    barrage: "M40 200 V150 h320 v50 h-36 v-26 a20 20 0 0 0 -40 0 v26 h-36 v-26 a20 20 0 0 0 -40 0 v26 h-36 v-26 a20 20 0 0 0 -40 0 v26 Z",
    palms: "M120 200 q6 -70 -8 -104 l12 -2 q14 40 10 106 Z M300 200 q-6 -70 8 -104 l-12 -2 q-14 40 -10 106 Z",
    beach: "M286 200 q-4 -56 8 -84 l10 2 q-10 34 -4 82 Z M120 200 l44 -52 44 52 Z M160 200 v-44 h8 v44 Z",
    oasis: "M96 200 q6 -64 -8 -96 l12 -2 q14 38 10 98 Z M310 200 q-6 -64 8 -96 l-12 -2 q-14 38 -10 98 Z M150 200 l50 -58 50 58 Z",
    mountains: "M20 200 L130 74 L210 158 L268 92 L380 200 Z",
    felucca: "M84 196 h232 l-40 20 H124 Z M196 196 V64 l66 108 Z M188 196 V84 l-48 92 Z",
    boat: "M90 192 h220 l-36 22 H126 Z M192 192 V96 h10 v96 Z M202 104 l54 66 h-54 Z",
    wheel: "M200 196 m-58 0 a58 58 0 1 0 116 0 a58 58 0 1 0 -116 0 M192 196 h16 v-58 h-16 Z M142 188 h116 v16 H142 Z M160 150 l80 92 v-16 l-80 -92 Z M240 150 l-80 92 v-16 l80 -92 Z",
    coral: "M60 214 q10 -44 30 -52 q4 26 16 34 q10 -34 30 -40 q2 34 18 58 Z M250 214 q8 -38 28 -46 q4 22 14 30 q10 -28 28 -34 q2 30 16 50 Z"
  };
  const EXTRA = {
    palms: "M112 92 q-44 -34 -78 -18 q36 4 62 30 Z M118 90 q-16 -48 -52 -58 q24 22 34 52 Z M122 88 q14 -48 50 -58 q-22 24 -32 54 Z M124 92 q44 -32 78 -16 q-36 4 -62 28 Z M308 92 q44 -34 78 -18 q-36 4 -62 30 Z M302 90 q16 -48 52 -58 q-24 22 -34 52 Z M298 88 q-14 -48 -50 -58 q22 24 32 54 Z M296 92 q-44 -32 -78 -16 q36 4 62 28 Z",
    beach: "M294 114 q-40 -30 -72 -16 q32 4 56 28 Z M300 112 q-14 -42 -48 -52 q22 20 30 48 Z M304 110 q14 -42 48 -52 q-20 22 -28 50 Z M306 114 q40 -28 72 -14 q-32 4 -56 26 Z",
    oasis: "M88 102 q-40 -30 -72 -16 q32 4 56 28 Z M94 100 q-14 -42 -48 -52 q22 20 30 48 Z M98 98 q14 -42 48 -52 q-20 22 -28 50 Z M100 102 q40 -28 72 -14 q-32 4 -56 26 Z M318 102 q40 -30 72 -16 q-32 4 -56 28 Z M312 100 q14 -42 48 -52 q-22 20 -30 48 Z M308 98 q-14 -42 -48 -52 q20 22 28 50 Z M306 102 q-40 -28 -72 -14 q32 4 56 26 Z"
  };
  window.GOV_THEMES = ROWS.map((r) => ({
    code: r[0], ar: r[1], en: r[2], sv: r[3], da: r[4],
    landmarkAr: r[5], landmarkEn: r[6], region: r[7], sky: r[8], ink: r[9], scene: r[10]
  }));
  window.GOV_REGIONS = REGIONS;
  window.govThemeImage = function (g) {
    const water = ["citadel","lighthouse","ship","crane","boat","felucca","coral","beach","bridge","barrage","wheel"].includes(g.scene);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">' +
      '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + g.sky + '"/><stop offset="1" stop-color="#fff8ec"/></linearGradient></defs>' +
      '<rect width="400" height="240" fill="url(#s)"/>' +
      '<circle cx="322" cy="52" r="26" fill="#f7c948" opacity=".9"/>' +
      '<path d="M0 196 Q110 168 220 190 T400 184 V240 H0 Z" fill="' + g.ink + '" opacity=".22"/>' +
      '<path d="' + (SHAPES[g.scene] || SHAPES.pyramid) + '" fill="' + g.ink + '"/>' +
      (EXTRA[g.scene] ? '<path d="' + EXTRA[g.scene] + '" fill="' + g.ink + '"/>' : "") +
      (water
        ? '<rect y="206" width="400" height="34" fill="#2e7ea6" opacity=".75"/><path d="M0 214 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#ffffff" stroke-width="3" fill="none" opacity=".7"/>'
        : '<rect y="206" width="400" height="34" fill="' + g.ink + '" opacity=".35"/>') +
      "</svg>";
    return "data:image/svg+xml," + encodeURIComponent(svg);
  };
})();
