"use strict";
/* موسيقى مصرية شرقية أصلية للبرنامج — لحن عود من تأليفنا على مقام الحجاز،
   بيتعزف جوه البرنامج نفسه بـWebAudio (وتر مقطوف) من غير أي ملف صوت
   خارجي ومن غير نسخ أي لحن محمي. ما بتشتغلش غير بعد ما المستخدم يدوس. */
(function () {
  const PREF_KEY = "msryyn-music";
  let ctx = null, master = null, verb = null, timer = null;
  let playing = false, step = 0, nextTime = 0;
  const STEP = 60 / 76 / 2; // نغمة ثُمن على إيقاع هادي 76

  // مقام الحجاز على الري: ري، مي بيمول، فا دييز، صول، لا، سي بيمول، دو
  const N = {
    D3: 146.83, A3: 220.0, D4: 293.66, Eb4: 311.13, Fs4: 369.99,
    G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25, D5: 587.33,
    Eb5: 622.25, Fs5: 739.99, G5: 783.99
  };
  // لحن أصلي من تأليفنا: جملة سؤال وجواب على الحجاز، 32 خطوة وبيتعاد بنعومة
  const MELODY = [
    "D4", null, "Eb4", "Fs4", "G4", null, "Fs4", "Eb4",
    "D4", null, null, "A3", "D4", null, "Eb4", null,
    "Fs4", null, "G4", "A4", "Bb4", null, "A4", "G4",
    "Fs4", "Eb4", "D4", null, null, null, null, null
  ];
  // خلفية هادية: نغمة أساس واطية في أول كل مازورة
  const BASS = { 0: "D3", 8: "D3", 16: "G4", 24: "A3" };

  function pluck(freq, time, gainVal, bright) {
    // وتر عود مقطوف: Karplus-Strong
    const sr = ctx.sampleRate;
    const len = Math.round(sr / freq);
    const buffer = ctx.createBuffer(1, sr * 2, sr);
    const data = buffer.getChannelData(0);
    let ring = new Float32Array(len);
    for (let i = 0; i < len; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0;
    const damp = bright ? 0.996 : 0.994;
    for (let i = 0; i < data.length; i++) {
      const cur = ring[idx];
      const nxt = ring[(idx + 1) % len];
      const val = damp * 0.5 * (cur + nxt);
      ring[idx] = val;
      data[i] = cur;
      idx = (idx + 1) % len;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = bright ? 3800 : 2400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 1.9);
    src.connect(filter).connect(g);
    g.connect(master);
    g.connect(verb);
    src.start(time);
    src.stop(time + 2);
  }

  function drone(freq, time) {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq / 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.05, time + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, time + STEP * 8);
    osc.connect(g).connect(master);
    osc.start(time);
    osc.stop(time + STEP * 8 + 0.1);
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.35) {
      const note = MELODY[step % MELODY.length];
      if (note) pluck(N[note], nextTime, 0.16, step % 8 === 0);
      const bass = BASS[step % MELODY.length];
      if (bass) { drone(N[bass], nextTime); pluck(N[bass], nextTime, 0.07, false); }
      step++;
      nextTime += STEP;
    }
  }

  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    // صدى خفيف يدي إحساس قاعة شرقية دافية
    verb = ctx.createConvolver();
    const sr = ctx.sampleRate, len = sr * 1.8;
    const impulse = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb.buffer = impulse;
    const verbGain = ctx.createGain();
    verbGain.gain.value = 0.35;
    verb.connect(verbGain).connect(master);
  }

  function updateButtons() {
    document.querySelectorAll("[data-music-btn]").forEach((b) => {
      b.textContent = playing ? "🎵 الموسيقى شغالة — اكتم" : "🎵 شغّل الموسيقى";
      b.classList.toggle("music-on", playing);
      b.setAttribute("aria-pressed", playing ? "true" : "false");
    });
    document.querySelectorAll("[data-music-icon]").forEach((b) => {
      b.textContent = playing ? "🎵" : "🔇";
      b.classList.toggle("music-on", playing);
      b.setAttribute("aria-pressed", playing ? "true" : "false");
      b.setAttribute("aria-label", playing ? "اكتم الموسيقى" : "شغّل الموسيقى");
    });
    const chk = document.getElementById("set-music");
    if (chk) chk.checked = playing;
    if (window.MSRYYN_I18N) MSRYYN_I18N.apply(document.body);
  }

  async function start() {
    if (playing) return;
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); buildGraph(); }
    await ctx.resume();
    playing = true;
    step = 0;
    nextTime = ctx.currentTime + 0.08;
    timer = setInterval(schedule, 90);
    schedule();
    try { localStorage.setItem(PREF_KEY, "on"); } catch (e) {}
    updateButtons();
  }

  function stop(savePref) {
    if (!playing) { updateButtons(); return; }
    playing = false;
    if (timer) clearInterval(timer);
    timer = null;
    if (savePref) { try { localStorage.setItem(PREF_KEY, "off"); } catch (e) {} }
    updateButtons();
  }

  function toggle() { playing ? stop(true) : start(); }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-music-btn],[data-music-icon]")) toggle();
  });
  // لو اختياره كان التشغيل، تبدأ مع أول دوسة منه في أي مكان
  document.addEventListener("pointerdown", function once() {
    document.removeEventListener("pointerdown", once);
    let pref = null;
    try { pref = localStorage.getItem(PREF_KEY); } catch (e) {}
    if (pref === "on" && !playing) start();
  });

  window.MSRYYN_MUSIC = { start, stop, toggle, isPlaying: () => playing };
  updateButtons();
})();
