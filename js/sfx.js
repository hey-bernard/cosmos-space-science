// ── 효과음(SFX) ──
// 음원 파일 없이 Web Audio API로 소리를 직접 합성한다.
// 사용법: SFX.play('mercury')  /  카드에 data-sfx="mercury" 를 붙이면 클릭 시 자동 재생 (solar.js)
// 새 효과음 추가: 아래 SOUNDS 에 함수를 하나 더 만든다.

const SFX = (() => {
  const KEY = 'cosmos-sfx-muted';
  let ctx = null;

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // ── 재료(도우미) ──────────────────────────────

  // 우주 느낌의 잔향(에코) — 소리를 out 에 연결하면 원음 + 메아리가 함께 난다
  function spaceBus(ac, volume, echo = 0.16) {
    const out = ac.createGain();
    out.gain.value = volume;
    out.connect(ac.destination);

    const delay = ac.createDelay(1);
    delay.delayTime.value = echo;
    const feedback = ac.createGain();
    feedback.gain.value = 0.38;
    const wet = ac.createGain();
    wet.gain.value = 0.35;
    const tone = ac.createBiquadFilter();       // 메아리는 점점 어둡게
    tone.type = 'lowpass';
    tone.frequency.value = 3500;

    out.connect(delay);
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(wet).connect(ac.destination);
    return out;
  }

  // 부드럽게 커졌다 사라지는 볼륨 모양
  // (시작 전에는 무음 — 소리가 envelope 보다 먼저 시작해도 튀지 않게)
  function envelope(g, t, peak, attack, release) {
    g.gain.setValueAtTime(0.0001, 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  // 백색 소음 (바람·먼지·파도 재료)
  function noise(ac, sec) {
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    return src;
  }

  function filter(ac, type, freq, q = 1) {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  // 음 하나: 시작 t, 길이 dur 동안 envelope 로 울림
  function note(ac, dest, { type = 'sine', freq, t, peak, attack = 0.01, release = 0.5, detune = 0 }) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    const g = ac.createGain();
    envelope(g, t, peak, attack, release);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + attack + release + 0.05);
    return o;
  }

  // 느린 흔들림(LFO): target(AudioParam)을 rate Hz 로 ±depth 만큼 흔든다
  function lfo(ac, target, rate, depth, t, dur) {
    const o = ac.createOscillator();
    o.frequency.value = rate;
    const g = ac.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start(t);
    o.stop(t + dur);
  }

  // ── 행성별 효과음 ─────────────────────────────
  const SOUNDS = {
    // 수성: 가장 빠른 행성 → 빠르게 스쳐 가는 "슝" + 반짝이는 상승 차임
    mercury(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.55);

      const n = noise(ac, 0.6);
      const sweep = filter(ac, 'bandpass', 300, 1.4);
      sweep.frequency.setValueAtTime(300, t);
      sweep.frequency.exponentialRampToValueAtTime(5200, t + 0.42);
      const ng = ac.createGain();
      envelope(ng, t, 0.7, 0.12, 0.42);
      n.connect(sweep).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 0.6);

      [880, 1318.5, 1760, 2637].forEach((freq, i) =>
        note(ac, out, { freq, t: t + 0.16 + i * 0.06, peak: 0.22, attack: 0.008, release: 0.55 }));
    },

    // 금성: 두꺼운 대기·뜨거운 열 → 묵직하고 따뜻한 화음이 부풀었다가
    //       거꾸로 도는 자전처럼 음이 아래로 미끄러짐
    venus(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.85, 0.22);
      const lp = filter(ac, 'lowpass', 400, 4);
      lp.frequency.setValueAtTime(350, t);
      lp.frequency.exponentialRampToValueAtTime(1800, t + 0.45);
      lp.frequency.exponentialRampToValueAtTime(300, t + 1.3);
      const g = ac.createGain();
      envelope(g, t, 0.09, 0.35, 1.0);
      lp.connect(g).connect(out);
      [196, 246.9, 293.7].forEach(f => {
        [-7, 7].forEach(det => {
          const o = ac.createOscillator();
          o.type = 'sawtooth';
          o.detune.value = det;
          o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * 0.84, t + 1.3);
          o.connect(lp);
          o.start(t);
          o.stop(t + 1.4);
        });
      });
    },

    // 지구: 바다와 생명 → 잔잔한 파도 소리 + 밝고 다정한 종소리 (도·미·솔·도)
    earth(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.7, 0.2);
      const n = noise(ac, 1.4);
      const lp = filter(ac, 'lowpass', 500, 0.7);
      lp.frequency.setValueAtTime(400, t);
      lp.frequency.exponentialRampToValueAtTime(1300, t + 0.5);
      lp.frequency.exponentialRampToValueAtTime(350, t + 1.3);
      const ng = ac.createGain();
      envelope(ng, t, 0.35, 0.5, 0.8);
      n.connect(lp).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 1.4);

      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const st = t + 0.12 + i * 0.11;
        note(ac, out, { type: 'triangle', freq, t: st, peak: 0.16, attack: 0.01, release: 0.7 });
        note(ac, out, { freq: freq * 2, t: st, peak: 0.04, attack: 0.01, release: 0.4 });   // 맑은 배음
      });
    },

    // 화성: 붉은 먼지 폭풍·전쟁의 신 → 거칠게 일그러진 낮은 "둥-둥" + 모래 먼지
    mars(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.85, 0.18);

      const shaper = ac.createWaveShaper();      // 소리를 일부러 거칠게 찌그러뜨림
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = ((1 + 20) * x) / (1 + 20 * Math.abs(x));
      }
      shaper.curve = curve;
      const lp = filter(ac, 'lowpass', 1400, 2);
      const g = ac.createGain();
      g.gain.value = 0.12;
      shaper.connect(lp).connect(g).connect(out);

      [[t, 110], [t + 0.22, 98]].forEach(([st, f]) => {
        [f, f * 1.5].forEach(freq =>
          note(ac, shaper, { type: 'square', freq, t: st, peak: 0.5, attack: 0.015, release: 0.45 }));
        lp.frequency.setValueAtTime(1600, st);
        lp.frequency.exponentialRampToValueAtTime(300, st + 0.4);
      });

      const n = noise(ac, 1.2);
      const dust = filter(ac, 'bandpass', 900, 0.8);
      const ng = ac.createGain();
      envelope(ng, t, 0.22, 0.2, 0.9);
      n.connect(dust).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 1.2);
    },

    // 목성: 가장 큰 행성·대적점 폭풍 → 땅이 울리는 깊은 "쿵" + 소용돌이치는 폭풍 소리
    jupiter(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.6, 0.25);

      const sub = ac.createOscillator();
      sub.frequency.setValueAtTime(140, t);
      sub.frequency.exponentialRampToValueAtTime(38, t + 0.9);
      const sg = ac.createGain();
      envelope(sg, t, 0.55, 0.01, 1.1);
      sub.connect(sg).connect(out);
      sub.start(t);
      sub.stop(t + 1.2);

      const n = noise(ac, 1.6);
      const storm = filter(ac, 'lowpass', 220, 3);
      lfo(ac, storm.frequency, 3, 90, t, 1.6);    // 폭풍이 빙글빙글
      const ng = ac.createGain();
      envelope(ng, t, 0.6, 0.25, 1.2);
      n.connect(storm).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 1.6);

      [55, 82.4].forEach(freq =>
        note(ac, out, { type: 'triangle', freq, t, peak: 0.14, attack: 0.3, release: 1.0 }));
    },

    // 토성: 고리 → 맑게 "띵—" 울리는 금속 고리 소리가 좌우로 빙글 도는 느낌
    saturn(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.7, 0.2);
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      const ring = ac.createGain();
      ring.gain.value = 1;
      lfo(ac, ring.gain, 7, 0.25, t, 1.6);       // 살짝 떨리는 울림
      if (pan) {
        lfo(ac, pan.pan, 1.1, 0.8, t, 1.6);       // 좌우로 빙글
        ring.connect(pan).connect(out);
      } else ring.connect(out);

      // 종처럼 어긋난 배음들 (금속 고리 느낌)
      [[1, 0.2, 1.4], [2.76, 0.09, 0.9], [5.4, 0.05, 0.5], [8.93, 0.025, 0.3]].forEach(([ratio, peak, rel]) =>
        note(ac, ring, { freq: 523.25 * ratio, t, peak, attack: 0.005, release: rel }));

      const n = noise(ac, 0.8);
      const hp = filter(ac, 'highpass', 6000, 0.7);
      const ng = ac.createGain();
      envelope(ng, t + 0.05, 0.08, 0.25, 0.5);
      n.connect(hp).connect(ng).connect(ring);
      n.start(t);
      n.stop(t + 0.8);
    },

    // 천왕성: 얼음 거대 행성·옆으로 누운 자전축 → 차갑게 반짝이는 유리 소리가
    //         한쪽으로 기우뚱 휘어짐
    uranus(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.85, 0.24);
      [1568, 1975.5, 2349.3].forEach((f, i) => {
        const st = t + i * 0.07;
        [-9, 9].forEach(det => {
          const o = note(ac, out, { freq: f, t: st, peak: 0.07, attack: 0.04, release: 1.1, detune: det });
          o.frequency.setValueAtTime(f, st);
          o.frequency.linearRampToValueAtTime(f * 1.03, st + 0.35);   // 기우뚱
          o.frequency.linearRampToValueAtTime(f * 0.98, st + 1.1);
        });
      });
      note(ac, out, { type: 'triangle', freq: 392, t, peak: 0.08, attack: 0.25, release: 1.0 });
    },

    // 해왕성: 가장 멀고 바람이 가장 강한 행성 → "휘이잉" 부는 강풍 + 아득히 먼 낮은 울림
    neptune(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.65, 0.3);
      [[700, 8, 1.2, 0.8, 380], [1400, 10, 0.55, 1.3, 500]].forEach(([base, q, peak, rate, depth]) => {
        const n = noise(ac, 1.6);
        const bp = filter(ac, 'bandpass', base, q);
        bp.frequency.setValueAtTime(base * 0.7, t);
        bp.frequency.linearRampToValueAtTime(base * 1.4, t + 0.8);
        bp.frequency.linearRampToValueAtTime(base * 0.8, t + 1.5);
        lfo(ac, bp.frequency, rate, depth, t, 1.6);
        const g = ac.createGain();
        envelope(g, t, peak, 0.35, 1.1);
        n.connect(bp).connect(g).connect(out);
        n.start(t);
        n.stop(t + 1.6);
      });
      note(ac, out, { freq: 73.4, t, peak: 0.22, attack: 0.4, release: 1.0 });
    },

    // 태양: 거대한 핵융합 용광로 → 낮게 웅웅 울리는 에너지 + 바깥으로 뿜어지는 태양풍 "쏴아"
    sun(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.6, 0.26);
      [65.4, 98, 130.8].forEach((freq, i) => {
        const o = note(ac, out, { type: 'sawtooth', freq, t, peak: 0.05 - i * 0.01, attack: 0.35, release: 1.0 });
        o.frequency.setValueAtTime(freq * 0.94, t);
        o.frequency.exponentialRampToValueAtTime(freq, t + 0.4);
      });
      const n = noise(ac, 1.5);
      const lp = filter(ac, 'lowpass', 300, 1.2);
      lp.frequency.setValueAtTime(250, t);
      lp.frequency.exponentialRampToValueAtTime(3800, t + 0.55);
      lp.frequency.exponentialRampToValueAtTime(500, t + 1.4);
      const ng = ac.createGain();
      envelope(ng, t, 0.45, 0.45, 0.95);
      n.connect(lp).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 1.5);
      note(ac, out, { freq: 1046.5, t: t + 0.4, peak: 0.05, attack: 0.2, release: 0.8 });
    },

    // 왜소행성: 아주 멀고 작고 차가운 천체 → 작게 "핑—" 하고 길게 메아리치는 얼음 소리
    dwarf(ac) {
      const t = ac.currentTime + 0.01;
      const out = spaceBus(ac, 0.75, 0.32);
      note(ac, out, { type: 'triangle', freq: 1174.7, t, peak: 0.2, attack: 0.005, release: 0.6 });
      note(ac, out, { freq: 2349.3, t: t + 0.09, peak: 0.08, attack: 0.005, release: 0.5 });
      note(ac, out, { freq: 1760, t: t + 0.18, peak: 0.06, attack: 0.005, release: 0.7 });
      note(ac, out, { freq: 146.8, t, peak: 0.12, attack: 0.3, release: 0.9 });
    }
  };

  return {
    play(name) {
      if (this.muted || !SOUNDS[name]) return;
      try { SOUNDS[name](audio()); }
      catch (e) { console.warn('효과음 재생 실패:', name, e); }
    },
    get muted() { return localStorage.getItem(KEY) === '1'; },
    set muted(v) { localStorage.setItem(KEY, v ? '1' : '0'); },
    has: name => name in SOUNDS
  };
})();
