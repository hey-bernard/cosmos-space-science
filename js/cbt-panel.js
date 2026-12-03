// ── CBT 모의고사 (오른쪽 사이드바) ──
// 컴퓨터 시험(CBT)처럼: 시험 안내 → 제한 시간 안에 풀기(답 바꾸기 가능, 채점은 제출 후) → 점수·합격 여부 → 문제별 해설
// 필요: main.js (loadQuiz), 선택: sfx.js
//
// 사용법 1) 카드에 data-exam="mercury" (+ data-sfx="mercury") 를 붙이면 클릭 시 오른쪽에 열림
// 사용법 2) 코드에서 CBTPanel.open({ key: 'mercury', name: '수성' })

const CBTPanel = (() => {
  const SEC_PER_Q = 60;      // 문제당 제한 시간(초)
  const PASS = 60;           // 합격 기준 점수
  const MARKS = ['①', '②', '③', '④'];

  const MARKUP = `
  <div class="cbt" id="cbt-panel" role="complementary" aria-labelledby="cbt-title" hidden>
    <div class="cbt-head">
      <div>
        <span class="label">CBT 모의고사</span>
        <h2 id="cbt-title">태양계 모의고사</h2>
      </div>
      <button class="cbt-x" id="cbt-x" type="button" aria-label="모의고사 닫기">✕</button>
    </div>

    <div class="cbt-info">
      <dl>
        <dt>수험번호</dt><dd id="cbt-no">-</dd>
        <dt>수험자</dt><dd>게스트</dd>
      </dl>
      <div class="cbt-timer" id="cbt-timer" role="timer" aria-live="off">
        <span>남은 시간</span><b id="cbt-time">00:00</b>
      </div>
    </div>

    <div class="cbt-tools">
      <div class="cbt-zoom" role="group" aria-label="글자 크기">
        <button type="button" data-zoom="-1" aria-label="글자 작게">가</button>
        <button type="button" data-zoom="0" aria-label="글자 보통">가</button>
        <button type="button" data-zoom="1" aria-label="글자 크게">가</button>
      </div>
      <span class="cbt-count" id="cbt-count"></span>
    </div>

    <div class="cbt-body" id="cbt-body" aria-live="polite"></div>

    <div class="cbt-sheet-wrap" id="cbt-sheet-wrap" hidden>
      <h3>답안 표기란</h3>
      <ol class="cbt-sheet" id="cbt-sheet"></ol>
    </div>

    <div class="cbt-foot" id="cbt-foot"></div>

    <div class="cbt-confirm" id="cbt-confirm" hidden role="alertdialog" aria-labelledby="cbt-confirm-msg">
      <div class="cbt-confirm-box">
        <p id="cbt-confirm-msg"></p>
        <div class="cbt-confirm-btns">
          <button class="btn ghost" type="button" id="cbt-cancel">계속 풀기</button>
          <button class="btn" type="button" id="cbt-submit-ok">답안 제출</button>
        </div>
      </div>
    </div>
  </div>`;

  let panel = null, returnFocus = null;
  let exam = null;   // { key, name, data, picks, index, phase:'intro'|'test'|'result', left, timer, startedAt, usedSec }
  let zoom = 0;
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const mmss = s => pad(Math.floor(s / 60)) + ':' + pad(s % 60);

  function setup() {
    if (panel) return;
    document.body.insertAdjacentHTML('beforeend', MARKUP);
    panel = $('cbt-panel');
    $('cbt-x').addEventListener('click', close);
    $('cbt-cancel').addEventListener('click', hideConfirm);
    $('cbt-submit-ok').addEventListener('click', () => { hideConfirm(); submit(false); });
    panel.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
      zoom = Number(b.dataset.zoom);
      panel.dataset.zoom = zoom;
      markZoom();
    }));
    markZoom();
    panel.addEventListener('keydown', onKey);
  }

  function markZoom() {
    panel.querySelectorAll('[data-zoom]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.zoom) === zoom)));
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (!$('cbt-confirm').hidden) hideConfirm(); else close();
      e.preventDefault(); return;
    }
    if (!exam || exam.phase === 'intro' || !$('cbt-confirm').hidden) return;
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(exam.index + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(exam.index - 1); }
    else if (exam.phase === 'test' && /^[1-4]$/.test(e.key)) pick(exam.index, Number(e.key) - 1);
  }

  // ── 열기 / 닫기 ──
  async function open({ key, name, sfx, from }) {
    setup();
    returnFocus = from || document.activeElement;
    if (sfx && typeof SFX !== 'undefined') SFX.play(sfx);
    stopTimer();
    $('cbt-title').textContent = '태양계 모의고사 · ' + name;
    panel.hidden = false;
    document.body.classList.add('cbt-open');
    requestAnimationFrame(() => panel.classList.add('show'));
    document.querySelectorAll('[data-exam]').forEach(c => c.classList.toggle('exam-active', c.dataset.exam === key));

    panel.classList.remove('reviewing');
    exam = { key, name, data: [], picks: [], index: 0, phase: 'intro', left: 0, timer: null, usedSec: 0 };
    $('cbt-no').textContent = examNumber();
    $('cbt-body').innerHTML = '<p class="cbt-loading">문제를 불러오는 중…</p>';
    $('cbt-foot').innerHTML = '';
    $('cbt-sheet-wrap').hidden = true;
    try {
      const sets = await loadQuiz();
      exam.data = sets[key] || [];
      exam.picks = exam.data.map(() => null);
      exam.left = exam.data.length * SEC_PER_Q;
      renderIntro();
    } catch (err) {
      quizError($('cbt-body'));
    }
    $('cbt-x').focus();
  }

  function close() {
    if (!panel || panel.hidden) return;
    stopTimer();
    hideConfirm();
    exam = null;
    panel.classList.remove('show');
    document.body.classList.remove('cbt-open');
    document.querySelectorAll('[data-exam].exam-active').forEach(c => c.classList.remove('exam-active'));
    setTimeout(() => { if (!document.body.classList.contains('cbt-open')) panel.hidden = true; }, 300);
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  }

  function examNumber() {
    const d = new Date();
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  }

  // ── 1) 시험 안내 ──
  function renderIntro() {
    const n = exam.data.length;
    $('cbt-time').textContent = mmss(exam.left);
    $('cbt-timer').classList.remove('warn');
    $('cbt-count').textContent = `전체 ${n}문제`;
    $('cbt-body').innerHTML = `
      <div class="cbt-intro">
        <h3>시험 안내</h3>
        <ul>
          <li><span>문항 수</span><b>${n}문제 (4지선다)</b></li>
          <li><span>제한 시간</span><b>${mmss(n * SEC_PER_Q)}</b></li>
          <li><span>합격 기준</span><b>${PASS}점 이상</b></li>
        </ul>
        <ol class="cbt-rules">
          <li>답은 제출 전까지 몇 번이든 바꿀 수 있어요.</li>
          <li>정답과 해설은 <b>답안 제출 후</b>에 공개돼요.</li>
          <li>시간이 끝나면 자동으로 제출돼요.</li>
          <li>키보드: <kbd>1</kbd>~<kbd>4</kbd> 답 고르기, <kbd>←</kbd> <kbd>→</kbd> 문제 이동</li>
        </ol>
      </div>`;
    $('cbt-foot').innerHTML = `<button class="btn cbt-start" type="button" id="cbt-start" ${n ? '' : 'disabled'}>시험 시작</button>`;
    $('cbt-start').addEventListener('click', start);
  }

  // ── 2) 시험 ──
  function start() {
    exam.phase = 'test';
    exam.index = 0;
    exam.startedAt = Date.now();
    buildSheet();
    $('cbt-sheet-wrap').hidden = false;
    $('cbt-foot').innerHTML = `
      <button class="btn ghost" type="button" id="cbt-prev">← 이전</button>
      <button class="btn ghost" type="button" id="cbt-next">다음 →</button>
      <button class="btn ghost" type="button" id="cbt-skip">안 푼 문제</button>
      <button class="btn" type="button" id="cbt-submit">답안 제출</button>`;
    $('cbt-prev').addEventListener('click', () => go(exam.index - 1));
    $('cbt-next').addEventListener('click', () => go(exam.index + 1));
    $('cbt-skip').addEventListener('click', goUnanswered);
    $('cbt-submit').addEventListener('click', askSubmit);
    go(0);
    startTimer();
  }

  function startTimer() {
    stopTimer();
    const end = Date.now() + exam.left * 1000;
    exam.timer = setInterval(() => {
      exam.left = Math.max(0, Math.round((end - Date.now()) / 1000));
      $('cbt-time').textContent = mmss(exam.left);
      $('cbt-timer').classList.toggle('warn', exam.left <= 60);
      if (exam.left === 0) { hideConfirm(); submit(true); }
    }, 250);
  }
  function stopTimer() { if (exam && exam.timer) { clearInterval(exam.timer); exam.timer = null; } }

  function buildSheet() {
    const sheet = $('cbt-sheet');
    sheet.innerHTML = '';
    exam.data.forEach((item, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="sheet-no" aria-label="${i + 1}번 문제로 이동">${i + 1}</button><span class="bubbles"></span><span class="sheet-mark" aria-hidden="true"></span>`;
      li.querySelector('.sheet-no').addEventListener('click', () => { if (exam.phase === 'result') showReviewFoot(); go(i); });
      const bubbles = li.querySelector('.bubbles');
      item.opts.forEach((_, j) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bubble';
        b.textContent = j + 1;
        b.setAttribute('aria-label', `${i + 1}번 답 ${j + 1}`);
        b.addEventListener('click', () => {
          if (exam.phase === 'test') pick(i, j);
          else if (exam.phase === 'result') showReviewFoot();
          go(i);
        });
        bubbles.appendChild(b);
      });
      sheet.appendChild(li);
    });
  }

  function pick(i, j) {
    if (exam.phase !== 'test' || j >= exam.data[i].opts.length) return;
    exam.picks[i] = j;
    renderQuestion();
    refreshSheet();
  }

  function go(i) {
    if (!exam || i < 0 || i >= exam.data.length) return;
    exam.index = i;
    renderQuestion();
    refreshSheet();
  }

  function goUnanswered() {
    const n = exam.data.length;
    for (let k = 1; k <= n; k++) {
      const i = (exam.index + k) % n;
      if (exam.picks[i] === null) return go(i);
    }
  }

  function renderQuestion() {
    const i = exam.index, item = exam.data[i], mine = exam.picks[i];
    const done = exam.phase === 'result';
    const body = $('cbt-body');
    body.innerHTML = `
      <div class="cbt-question">
        <p class="cbt-qno">문제 ${i + 1} <span>/ ${exam.data.length}</span>${done ? `<em class="${mine === item.a ? 'ok' : 'bad'}">${mine === item.a ? '정답' : mine === null ? '안 풂' : '오답'}</em>` : ''}</p>
        <p class="cbt-qtext"></p>
        <div class="cbt-opts" role="radiogroup"></div>
        ${done ? '<div class="cbt-exp"><b>해설</b><p></p></div>' : ''}
      </div>`;
    body.querySelector('.cbt-qtext').textContent = item.q;
    const box = body.querySelector('.cbt-opts');
    item.opts.forEach((text, j) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cbt-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(mine === j));
      b.innerHTML = `<span class="mk">${MARKS[j]}</span><span class="tx"></span>`;
      b.querySelector('.tx').textContent = text;
      if (mine === j) b.classList.add('picked');
      if (done) {
        b.disabled = true;
        if (j === item.a) b.classList.add('correct');
        else if (mine === j) b.classList.add('wrong');
      } else {
        b.addEventListener('click', () => pick(i, j));
      }
      box.appendChild(b);
    });
    if (done) body.querySelector('.cbt-exp p').textContent = item.exp || '해설이 없어요.';

    const prev = $('cbt-prev'), next = $('cbt-next');
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === exam.data.length - 1;
    updateCount();
  }

  function refreshSheet() {
    const done = exam.phase === 'result';
    [...$('cbt-sheet').children].forEach((li, i) => {
      const item = exam.data[i], mine = exam.picks[i];
      li.classList.toggle('current', i === exam.index);
      li.classList.toggle('empty', mine === null);
      li.querySelectorAll('.bubble').forEach((b, j) => {
        b.classList.toggle('filled', mine === j);
        b.classList.toggle('answer', done && j === item.a);
        b.classList.toggle('miss', done && mine === j && j !== item.a);
        b.disabled = false;
      });
      const mark = li.querySelector('.sheet-mark');
      mark.textContent = done ? (mine === item.a ? '○' : '✕') : '';
      mark.className = 'sheet-mark' + (done ? (mine === item.a ? ' ok' : ' bad') : '');
    });
  }

  function updateCount() {
    const left = exam.picks.filter(p => p === null).length;
    if (exam.phase === 'result') {
      $('cbt-count').textContent = `전체 ${exam.data.length}문제 · 채점 완료`;
    } else {
      $('cbt-count').innerHTML = `전체 ${exam.data.length}문제 · 안 푼 문제 <b>${left}</b>`;
      const skip = $('cbt-skip');
      if (skip) skip.disabled = left === 0;
    }
  }

  function askSubmit() {
    const left = exam.picks.filter(p => p === null).length;
    $('cbt-confirm-msg').innerHTML = left
      ? `안 푼 문제가 <b>${left}개</b> 있어요.<br>그래도 답안을 제출할까요?`
      : '모든 문제를 풀었어요.<br>답안을 제출할까요?';
    $('cbt-confirm').hidden = false;
    $('cbt-submit-ok').focus();
  }
  function hideConfirm() { if (panel) $('cbt-confirm').hidden = true; }

  // ── 3) 채점 ──
  function submit(timeUp) {
    if (!exam || exam.phase !== 'test') return;
    stopTimer();
    exam.phase = 'result';
    panel.classList.add('reviewing');
    exam.usedSec = Math.min(exam.data.length * SEC_PER_Q, Math.round((Date.now() - exam.startedAt) / 1000));
    const total = exam.data.length;
    const correct = exam.data.filter((item, i) => exam.picks[i] === item.a).length;
    const score = Math.round((correct / total) * 100);
    const pass = score >= PASS;
    if (typeof SFX !== 'undefined' && pass) SFX.play(exam.key);

    $('cbt-timer').classList.remove('warn');
    $('cbt-time').textContent = '종료';
    $('cbt-body').innerHTML = `
      <div class="cbt-result ${pass ? 'pass' : 'fail'}">
        ${timeUp ? '<p class="cbt-timeup">시간이 끝나 자동으로 제출되었어요.</p>' : ''}
        <span class="label">${pass ? 'PASS' : 'FAIL'}</span>
        <p class="cbt-score"><b>${score}</b>점</p>
        <p class="cbt-verdict">${pass ? '합격입니다!' : '불합격 — 다시 도전해 보세요'}</p>
        <ul>
          <li><span>맞은 문제</span><b>${correct} / ${total}</b></li>
          <li><span>걸린 시간</span><b>${mmss(exam.usedSec)}</b></li>
          <li><span>합격 기준</span><b>${PASS}점</b></li>
        </ul>
        <p class="cbt-tip">답안 표기란의 번호를 누르면 문제별 정답과 해설을 볼 수 있어요.</p>
      </div>`;
    $('cbt-foot').innerHTML = `
      <button class="btn ghost" type="button" id="cbt-review">해설 보기</button>
      <button class="btn ghost" type="button" id="cbt-retry">다시 풀기</button>
      <button class="btn" type="button" id="cbt-close">닫기</button>`;
    $('cbt-review').addEventListener('click', startReview);
    $('cbt-retry').addEventListener('click', retry);
    $('cbt-close').addEventListener('click', close);
    exam.index = -1;
    refreshSheet();
    updateCount();
  }

  // 해설 보기: 틀린 문제(없으면 1번)부터
  function startReview() {
    showReviewFoot();
    const firstWrong = exam.data.findIndex((item, i) => exam.picks[i] !== item.a);
    go(firstWrong < 0 ? 0 : firstWrong);
  }

  function showReviewFoot() {
    if ($('cbt-prev')) return;
    $('cbt-foot').innerHTML = `
      <button class="btn ghost" type="button" id="cbt-prev">← 이전</button>
      <button class="btn ghost" type="button" id="cbt-next">다음 →</button>
      <button class="btn ghost" type="button" id="cbt-retry">다시 풀기</button>
      <button class="btn" type="button" id="cbt-close">닫기</button>`;
    $('cbt-prev').addEventListener('click', () => go(exam.index - 1));
    $('cbt-next').addEventListener('click', () => go(exam.index + 1));
    $('cbt-retry').addEventListener('click', retry);
    $('cbt-close').addEventListener('click', close);
  }

  function retry() {
    exam.picks = exam.data.map(() => null);
    exam.left = exam.data.length * SEC_PER_Q;
    exam.phase = 'intro';
    panel.classList.remove('reviewing');
    $('cbt-no').textContent = examNumber();
    $('cbt-sheet-wrap').hidden = true;
    renderIntro();
  }

  // data-exam 카드 자동 연결
  document.querySelectorAll('[data-exam]').forEach(card => {
    const go = () => open({
      key: card.dataset.exam,
      name: (card.querySelector('h3') ? card.querySelector('h3').textContent : card.dataset.exam).split(' (')[0],
      sfx: card.dataset.sfx,
      from: card
    });
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  return { open, close, get isOpen() { return !!(panel && !panel.hidden); } };
})();
window.CBTPanel = CBTPanel;
