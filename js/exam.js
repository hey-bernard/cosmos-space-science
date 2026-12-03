// ── 모의고사 시험지 페이지 (exam.html) ──
// 1) 시험 고르기 → 2) 왼쪽 시험지 + 오른쪽 답안지(OMR)로 풀기 → 3) 제출하면 채점·해설
// 문제는 data/quiz.csv 를 그대로 쓴다 (main.js 의 loadQuiz)
// 주소: exam.html?set=all  /  exam.html?set=mercury

(() => {
  const SEC_PER_Q = 60;   // 문제당 제한 시간(초)
  const PASS = 60;        // 합격 기준 점수

  // 천체별 세트 (CSV 의 세트 이름과 같아야 함)
  const BODIES = [
    { key: 'sun', name: '태양', color: '#fbbf24' },
    { key: 'mercury', name: '수성', color: '#a8a29e' },
    { key: 'venus', name: '금성', color: '#e9c46a' },
    { key: 'earth', name: '지구', color: '#3b82f6' },
    { key: 'mars', name: '화성', color: '#ef4444' },
    { key: 'jupiter', name: '목성', color: '#d4a373' },
    { key: 'saturn', name: '토성', color: '#e9d8a6' },
    { key: 'uranus', name: '천왕성', color: '#67e8f9' },
    { key: 'neptune', name: '해왕성', color: '#6366f1' },
    { key: 'ceres', name: '세레스', color: '#9ca3af' },
    { key: 'pluto', name: '명왕성', color: '#d6b38a' },
    { key: 'haumea', name: '하우메아', color: '#e5e7eb' },
    { key: 'makemake', name: '마케마케', color: '#c2410c' },
    { key: 'eris', name: '에리스', color: '#cbd5e1' }
  ];
  const DWARFS = ['ceres', 'pluto', 'haumea', 'makemake', 'eris'];

  // 종합 시험: 여러 세트에서 섞어서 n 문제
  const COMBOS = [
    { key: 'all', name: '태양계 종합', desc: '태양·행성·왜소행성 전체에서 골고루', sets: BODIES.map(b => b.key), n: 20, color: '#8b5cf6' },
    { key: 'terrestrial', name: '지구형 행성', desc: '수성 · 금성 · 지구 · 화성', sets: ['mercury', 'venus', 'earth', 'mars'], n: 20, color: '#38bdf8' },
    { key: 'jovian', name: '목성형 행성', desc: '목성 · 토성 · 천왕성 · 해왕성', sets: ['jupiter', 'saturn', 'uranus', 'neptune'], n: 20, color: '#d4a373' },
    { key: 'small', name: '태양과 왜소행성', desc: '태양 · 세레스 · 명왕성 · 하우메아 · 마케마케 · 에리스', sets: ['sun', ...DWARFS], n: 20, color: '#fbbf24' }
  ];

  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const mmss = s => pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  let sets = null;
  let exam = null;   // { def, data, picks, phase:'test'|'result', left, end, timer, startedAt }

  // ── 시험 정의 찾기 ──
  function findDef(key) {
    const combo = COMBOS.find(c => c.key === key);
    if (combo) return combo;
    const b = BODIES.find(x => x.key === key);
    return b ? { key: b.key, name: b.name, desc: '', sets: [b.key], n: null, color: b.color } : null;
  }
  function countOf(def) {
    const total = def.sets.reduce((s, k) => s + (sets[k] ? sets[k].length : 0), 0);
    return def.n ? Math.min(def.n, total) : total;
  }

  // ── 1) 시험 고르기 ──
  function renderPick() {
    const card = def => {
      const n = countOf(def);
      const a = document.createElement('a');
      a.className = 'pick-card';
      a.href = 'exam.html?set=' + def.key;
      a.style.setProperty('--c', def.color);
      a.innerHTML = `
        <i aria-hidden="true"></i>
        <b></b>
        ${def.desc ? '<span class="pick-desc"></span>' : ''}
        <span class="pick-meta">${n}문항 · ${Math.round((n * SEC_PER_Q) / 60)}분</span>`;
      a.querySelector('b').textContent = def.name;
      if (def.desc) a.querySelector('.pick-desc').textContent = def.desc;
      a.addEventListener('click', e => { e.preventDefault(); begin(def.key, true); });
      return a;
    };
    $('pick-main').replaceChildren(...COMBOS.map(card));
    $('pick-each').replaceChildren(...BODIES.map(b => card(findDef(b.key))));
  }

  function showPick(push) {
    stopTimer();
    exam = null;
    window.removeEventListener('beforeunload', guard);
    if (push) history.pushState({}, '', 'exam.html');
    document.title = '모의고사 시험지 · COSMOS 우주과학 탐험';
    $('exam-sheet').hidden = true;
    $('exam-pick').hidden = false;
    renderPick();
    window.scrollTo(0, 0);
  }

  // ── 2) 시험 시작 ──
  function begin(key, push) {
    const def = findDef(key);
    if (!def) return showPick(false);
    let pool = def.sets.flatMap(k => (sets[k] || []).map(q => ({ ...q, from: k })));
    if (def.n) pool = shuffle(pool).slice(0, def.n);       // 종합 시험은 섞어서 n 문제
    if (!pool.length) return showPick(false);
    if (push) history.pushState({ set: key }, '', 'exam.html?set=' + key);

    exam = { def, data: pool, picks: pool.map(() => null), phase: 'test', left: pool.length * SEC_PER_Q };
    document.title = def.name + ' 모의고사 · COSMOS';
    $('exam-pick').hidden = true;
    $('exam-sheet').hidden = false;
    $('paper').classList.remove('graded', 'only-wrong');
    $('omr').classList.remove('graded');

    $('paper-title').textContent = def.name + (def.n ? '' : ' 단원') + ' 모의고사';
    $('meta-subject').textContent = def.name;
    $('meta-count').textContent = pool.length + '문항';
    $('meta-time').textContent = Math.round((pool.length * SEC_PER_Q) / 60) + '분';
    $('omr-no').textContent = examNumber();
    $('omr-score').hidden = true;
    $('paper-result').hidden = true;
    $('omr-timer').classList.remove('warn', 'over');

    renderPaper();
    renderOMR();
    renderActions();
    refresh();
    startTimer();
    window.addEventListener('beforeunload', guard);
    window.scrollTo(0, 0);
  }

  function guard(e) {
    if (exam && exam.phase === 'test' && exam.picks.some(p => p !== null)) { e.preventDefault(); e.returnValue = ''; }
  }

  function examNumber() {
    const d = new Date();
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(Math.random() * 9000) + 1000}`;
  }

  // ── 왼쪽: 시험지 ──
  function renderPaper() {
    const list = $('paper-qs');
    list.innerHTML = '';
    exam.data.forEach((item, i) => {
      const li = document.createElement('li');
      li.className = 'pq';
      li.id = 'q' + (i + 1);
      const from = BODIES.find(b => b.key === item.from);
      li.innerHTML = `
        <div class="pq-head">
          <span class="pq-no">${i + 1}.</span>
          <p class="pq-text"></p>
          <span class="pq-stamp" aria-hidden="true"></span>
        </div>
        ${exam.def.sets.length > 1 && from ? `<span class="pq-tag" style="--c:${from.color}">${from.name}</span>` : ''}
        <div class="pq-opts" role="radiogroup" aria-label="${i + 1}번 보기"></div>
        <div class="pq-exp" hidden><b>해설</b><p></p></div>`;
      li.querySelector('.pq-text').textContent = item.q;
      li.querySelector('.pq-exp p').textContent = item.exp || '해설이 없어요.';
      const opts = li.querySelector('.pq-opts');
      item.opts.forEach((text, j) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pq-opt';
        b.setAttribute('role', 'radio');
        b.innerHTML = `<span class="mk">${j + 1}</span><span class="tx"></span>`;
        b.querySelector('.tx').textContent = text;
        b.addEventListener('click', () => pick(i, j));
        opts.appendChild(b);
      });
      list.appendChild(li);
    });
  }

  // ── 오른쪽: 답안지 ──
  function renderOMR() {
    const grid = $('omr-grid');
    grid.innerHTML = '';
    grid.classList.toggle('two-col', exam.data.length > 10);
    grid.style.setProperty('--rows', Math.ceil(exam.data.length / (exam.data.length > 10 ? 2 : 1)));
    exam.data.forEach((item, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<a class="omr-no" href="#q${i + 1}" aria-label="${i + 1}번 문제로 이동">${i + 1}</a><span class="omr-bubbles"></span><span class="omr-mark" aria-hidden="true"></span>`;
      li.querySelector('.omr-no').addEventListener('click', e => { e.preventDefault(); scrollToQ(i); });
      const box = li.querySelector('.omr-bubbles');
      item.opts.forEach((_, j) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bubble';
        b.textContent = j + 1;
        b.setAttribute('aria-label', `${i + 1}번 답 ${j + 1}`);
        b.addEventListener('click', () => (exam.phase === 'test' ? pick(i, j) : scrollToQ(i)));
        box.appendChild(b);
      });
      grid.appendChild(li);
    });
  }

  function renderActions() {
    const box = $('omr-actions');
    if (exam.phase === 'test') {
      box.innerHTML = `
        <button class="btn ghost" type="button" id="act-skip">안 푼 문제로</button>
        <button class="btn" type="button" id="act-submit">답안 제출</button>
        <button class="omr-quit" type="button" id="act-quit">시험 그만두기</button>`;
      $('act-skip').addEventListener('click', goUnanswered);
      $('act-submit').addEventListener('click', askSubmit);
      $('act-quit').addEventListener('click', () => {
        if (!exam.picks.some(p => p !== null) || confirm('시험을 그만두고 시험 고르기로 돌아갈까요? 표기한 답은 사라져요.')) showPick(true);
      });
    } else {
      box.innerHTML = `
        <button class="btn ghost" type="button" id="act-wrong" aria-pressed="false">틀린 문제만</button>
        <button class="btn" type="button" id="act-retry">다시 풀기</button>
        <button class="omr-quit" type="button" id="act-other">다른 시험 고르기</button>`;
      $('act-wrong').addEventListener('click', e => {
        const on = $('paper').classList.toggle('only-wrong');
        e.currentTarget.setAttribute('aria-pressed', String(on));
        e.currentTarget.textContent = on ? '전체 문제 보기' : '틀린 문제만';
      });
      $('act-retry').addEventListener('click', () => begin(exam.def.key, false));
      $('act-other').addEventListener('click', () => showPick(true));
    }
  }

  function pick(i, j) {
    if (!exam || exam.phase !== 'test') return;
    exam.picks[i] = exam.picks[i] === j ? null : j;     // 같은 보기를 다시 누르면 표기 지우기
    refresh();
  }

  function scrollToQ(i) {
    const el = $('q' + (i + 1));
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }

  function goUnanswered() {
    const i = exam.picks.findIndex(p => p === null);
    if (i >= 0) scrollToQ(i);
  }

  // 시험지와 답안지 표시를 한 번에 맞춤
  function refresh() {
    const done = exam.phase === 'result';
    const qs = $('paper-qs').children, rows = $('omr-grid').children;
    exam.data.forEach((item, i) => {
      const mine = exam.picks[i], ok = mine === item.a;
      const q = qs[i], row = rows[i];
      q.classList.toggle('answered', mine !== null);
      q.classList.toggle('is-ok', done && ok);
      q.classList.toggle('is-bad', done && !ok);
      q.querySelector('.pq-exp').hidden = !done;
      q.querySelectorAll('.pq-opt').forEach((b, j) => {
        b.classList.toggle('picked', mine === j);
        b.setAttribute('aria-checked', String(mine === j));
        b.classList.toggle('correct', done && j === item.a);
        b.classList.toggle('wrong', done && mine === j && !ok);
        b.disabled = done;
      });
      row.classList.toggle('empty', mine === null);
      row.querySelectorAll('.bubble').forEach((b, j) => {
        b.classList.toggle('filled', mine === j);
        b.classList.toggle('answer', done && j === item.a);
        b.classList.toggle('miss', done && mine === j && !ok);
      });
      const mark = row.querySelector('.omr-mark');
      mark.textContent = done ? (ok ? '○' : '✕') : '';
      mark.className = 'omr-mark' + (done ? (ok ? ' ok' : ' bad') : '');
      q.querySelector('.pq-stamp').textContent = done ? (ok ? '○' : '✕') : '';
    });
    const n = exam.data.length, marked = exam.picks.filter(p => p !== null).length;
    $('omr-progress-text').textContent = `표기 ${marked} / ${n}`;
    $('omr-bar').style.width = (marked / n) * 100 + '%';
    const skip = $('act-skip');
    if (skip) skip.disabled = marked === n;
  }

  // ── 시간 ──
  function startTimer() {
    stopTimer();
    exam.startedAt = Date.now();
    exam.end = Date.now() + exam.left * 1000;
    $('omr-time').textContent = mmss(exam.left);
    exam.timer = setInterval(() => {
      exam.left = Math.max(0, Math.round((exam.end - Date.now()) / 1000));
      $('omr-time').textContent = mmss(exam.left);
      $('omr-timer').classList.toggle('warn', exam.left <= 60);
      if (exam.left === 0) { closeConfirm(); submit(true); }
    }, 250);
  }
  function stopTimer() { if (exam && exam.timer) { clearInterval(exam.timer); exam.timer = null; } }

  // ── 제출 ──
  function askSubmit() {
    const left = exam.picks.filter(p => p === null).length;
    $('exam-confirm-msg').innerHTML = left
      ? `표기하지 않은 문항이 <b>${left}개</b> 있어요.<br>그래도 답안을 제출할까요?`
      : '모든 문항에 답을 표기했어요.<br>답안을 제출할까요?';
    $('exam-confirm').showModal();
    $('confirm-ok').focus();
  }
  function closeConfirm() { if ($('exam-confirm').open) $('exam-confirm').close(); }

  function submit(timeUp) {
    if (!exam || exam.phase !== 'test') return;
    stopTimer();
    exam.phase = 'result';
    window.removeEventListener('beforeunload', guard);
    const used = Math.min(exam.data.length * SEC_PER_Q, Math.round((Date.now() - exam.startedAt) / 1000));
    const total = exam.data.length;
    const correct = exam.data.filter((item, i) => exam.picks[i] === item.a).length;
    const score = Math.round((correct / total) * 100);
    const pass = score >= PASS;
    if (pass && typeof SFX !== 'undefined') SFX.play('earth');

    $('paper').classList.add('graded');
    $('omr').classList.add('graded');
    $('omr-timer').classList.remove('warn');
    $('omr-timer').classList.add('over');
    $('omr-time').textContent = '종료';

    $('omr-score').hidden = false;
    $('omr-score').className = 'omr-score ' + (pass ? 'pass' : 'fail');
    $('omr-score').innerHTML = `
      <span class="label">${pass ? 'PASS' : 'FAIL'}</span>
      <p><b>${score}</b>점</p>
      <span>${correct} / ${total} 정답<br>${mmss(used)}</span>`;

    const wrong = exam.data.map((item, i) => (exam.picks[i] === item.a ? null : i + 1)).filter(Boolean);
    $('paper-result').hidden = false;
    $('paper-result').className = 'paper-result ' + (pass ? 'pass' : 'fail');
    $('paper-result').innerHTML = `
      ${timeUp ? '<p class="timeup">시간이 끝나 자동으로 제출되었습니다.</p>' : ''}
      <p class="verdict">${pass ? '합격입니다!' : '불합격입니다 — 해설을 보고 다시 도전해 보세요.'}
        <span>${score}점 (합격 기준 ${PASS}점)</span></p>
      <p class="wrong-list">${wrong.length ? '틀린 문항: ' + wrong.map(n => `<a href="#q${n}" data-q="${n - 1}">${n}번</a>`).join(' ') : '모든 문항을 맞혔어요!'}</p>`;
    $('paper-result').querySelectorAll('[data-q]').forEach(a =>
      a.addEventListener('click', e => { e.preventDefault(); scrollToQ(Number(a.dataset.q)); }));

    renderActions();
    refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── 시작 ──
  $('confirm-cancel').addEventListener('click', closeConfirm);
  $('confirm-ok').addEventListener('click', () => { closeConfirm(); submit(false); });

  // 키보드: 1~4 는 지금 화면 가운데에 가장 가까운 문제에 표기
  document.addEventListener('keydown', e => {
    if (!exam || exam.phase !== 'test' || $('exam-confirm').open) return;
    if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!/^[1-4]$/.test(e.key)) return;
    const mid = innerHeight / 2;
    let best = 0, dist = Infinity;
    [...$('paper-qs').children].forEach((q, i) => {
      const r = q.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    pick(best, Number(e.key) - 1);
  });

  window.addEventListener('popstate', () => route(false));

  function route(push) {
    const key = new URLSearchParams(location.search).get('set');
    if (key) begin(key, push); else showPick(false);
  }

  loadQuiz()
    .then(s => { sets = s; route(false); })
    .catch(() => {
      $('exam-pick').hidden = false;
      quizError($('pick-main'));
    });
})();
