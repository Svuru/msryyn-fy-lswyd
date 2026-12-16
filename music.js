"use strict";
/* موسيقى خلفية أصلية هادية للبرنامج — لحن بيانو من تأليفنا،
   بيتعزف جوه البرنامج نفسه بـWebAudio من غير أي ملف صوت خارجي
   ومن غير نسخ أي لحن محمي. ما بتشتغلش غير بعد ما المستخدم يدوس. */
(function () {
  const PREF_KEY = "msryyn-music";
  let ctx = null, master = null, timer = null;
  let playing = false, step = 0, nextTime = 0;
  const STEP = 60 / 72 / 2; // نغمة ثُمن على إيقاع هادي 72

  // أكوردات دافية (أرقام MIDI) — تتابع أصلي بسيط
  const CHORDS = [
    [50, 57, 61, 66], // D
    [47, 54, 57, 62], // Bm
    [43, 50, 55, 59], // G
    [45, 52, 57, 61], // A
    [50, 57, 61, 66], // D
    [47, 54, 57, 62], // Bm
    [43, 50, 55, 59], // G
    [45, 52, 55, 61]  // A7
  ];
  // لحن أصلي هادي فوق الأكوردات: [خطوة، نغمة MIDI] وباقي الخطوات سكوت
  const MELODY = {
    0: 74, 3: 73, 6: 69, 10: 71, 14: 69,
    16: 67, 19: 71, 22: 74, 26: 73, 30: 69,
    32: 74, 35: 76, 38: 74, 42: 71, 46: 69,
    48: 67, 51: 66, 54: 64, 58: 66, 62: 69
  };
  const ARP = [0, 1, 2, 3, 2, 1, 2, 3];

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function ensureContext() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1900;
    // صدى خفيف يدي إحساس قاعة هادية
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.38;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.22;
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    master.connect(filter);
    filter.connect(ctx.destination);
    filter.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(ctx.destination);
    return true;
  }

  function pianoNote(midi, time, velocity, duration) {
    const f = freq(midi);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(velocity, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    gain.connect(master);
    [[1, 1, "sine"], [2, 0.35, "triangle"], [3, 0.12, "sine"]].forEach(([mult, amp, type]) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f * mult;
      const og = ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(gain);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    });
  }

  function scheduleStep(s, time) {
    const bar = Math.floor(s / 8) % CHORDS.length;
    const chord = CHORDS[bar];
    // أربيجو هادي من أكورد البار
    pianoNote(chord[ARP[s % 8]] + 12, time, 0.10, 2.2);
    if (s % 8 === 0) pianoNote(chord[0] - 12, time, 0.16, 3.4); // باص دافي أول كل بار
    if (MELODY[s]) pianoNote(MELODY[s], time, 0.22, 3.0);
  }

  function scheduler() {
    while (nextTime < ctx.currentTime + 0.35) {
      scheduleStep(step, nextTime);
      step = (step + 1) % 64;
      nextTime += STEP;
    }
  }

  function updateButtons() {
    document.querySelectorAll("[data-music-btn]").forEach((btn) => {
      btn.textContent = playing ? "🎵 الموسيقى شغالة — اكتم" : "🎵 شغّل الموسيقى";
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      btn.classList.toggle("music-on", playing);
    });
    document.querySelectorAll("[data-music-icon]").forEach((btn) => {
      btn.textContent = playing ? "🎵" : "🔇";
      btn.setAttribute("aria-label", playing ? "اكتم الموسيقى" : "شغّل الموسيقى");
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      btn.classList.toggle("music-on", playing);
    });
  }

  async function start(savePreference) {
    if (playing) return true;
    if (!ensureContext()) return false;
    try { await ctx.resume(); } catch (e) { /* تجاهل */ }
    playing = true;
    step = 0;
    nextTime = ctx.currentTime + 0.08;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.6); // دخول ناعم
    scheduler();
    timer = setInterval(scheduler, 120);
    if (savePreference !== false) {
      try { localStorage.setItem(PREF_KEY, "on"); } catch (e) { /* تجاهل */ }
    }
    updateButtons();
    return true;
  }

  function stop(savePreference) {
    if (!playing) { updateButtons(); return; }
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx && master) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 0.9); // خروج ناعم
      setTimeout(() => { if (!playing && ctx) ctx.suspend().catch(() => {}); }, 1000);
    }
    if (savePreference !== false) {
      try { localStorage.setItem(PREF_KEY, "off"); } catch (e) { /* تجاهل */ }
    }
    updateButtons();
  }

  function toggle() {
    if (playing) stop(true);
    else start(true);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-music-btn],[data-music-icon]").forEach((btn) => {
      btn.addEventListener("click", toggle);
    });
    updateButtons();
    // لو اختياره المحفوظ «شغالة»، تبدأ مع أول دوسة منه في البرنامج
    // (سياسات المتصفح بتمنع التشغيل التلقائي من غير تفاعل).
    let pref = null;
    try { pref = localStorage.getItem(PREF_KEY); } catch (e) { /* تجاهل */ }
    if (pref === "on") {
      const resume = (event) => {
        if (event.target.closest("[data-music-btn],[data-music-icon]")) return;
        document.removeEventListener("pointerdown", resume, true);
        start(false);
      };
      document.addEventListener("pointerdown", resume, true);
    }
    document.addEventListener("visibilitychange", () => {
      if (!ctx || !playing) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else ctx.resume().catch(() => {});
    });
  });

  window.MSRYYN_MUSIC = { start, stop, toggle, isPlaying: () => playing };
})();
