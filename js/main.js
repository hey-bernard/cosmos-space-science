// ── 별 배경 생성 ──
(function makeStars() {
  const sky = document.getElementById('sky');
  if (!sky) return;                       // 별 배경이 없는 페이지(태양계 3D)
  const count = Math.round((innerWidth * innerHeight) / 6000);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    const size = Math.random() < 0.85 ? 1 : 2;
    s.className = 'star' + (Math.random() < 0.3 ? ' twinkle' : '');
    s.style.cssText =
      `left:${Math.random() * 100}%;top:${Math.random() * 100}%;` +
      `width:${size}px;height:${size}px;opacity:${0.25 + Math.random() * 0.6};` +
      `--d:${3 + Math.random() * 5}s;animation-delay:${Math.random() * 5}s`;
    frag.appendChild(s);
  }
  sky.appendChild(frag);
})();

// ── 문제 데이터: data/quiz.csv 에서 불러오기 ──
// CSV 열: 세트, 문제, 보기1~보기4, 정답번호(1~4), 해설
const QUIZ_CSV = "data/quiz.csv";
let quizCache = null;

// 따옴표·쉼표·줄바꿈을 처리하는 간단한 CSV 파서
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "");
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim()));
}

// { home: [...], mercury: [...], venus: [...] } 형태로 돌려준다
function loadQuiz() {
  if (!quizCache) {
    quizCache = fetch(QUIZ_CSV)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(text => {
        const sets = {};
        parseCSV(text).slice(1).forEach(([set, q, o1, o2, o3, o4, ans, exp]) => {
          const opts = [o1, o2, o3, o4].map(v => (v || "").trim()).filter(Boolean);
          const a = parseInt(ans, 10) - 1;
          if (!set || !q || isNaN(a) || !opts[a]) return; // 잘못된 줄은 건너뜀
          (sets[set.trim()] ||= []).push({ q: q.trim(), opts, a, exp: (exp || "").trim() });
        });
        return sets;
      })
      .catch(err => { quizCache = null; throw err; });
  }
  return quizCache;
}

function quizError(list) {
  list.innerHTML = "<p class=\"quiz-error\">문제를 불러오지 못했어요.<br>폴더의 <b>start.bat</b>을 실행해서 열어 주세요.</p>";
}

// ── 문제 카드 한 장 만들기 (목록형·슬라이드형 공용) ──
// onAnswer(맞았는지, 고른 보기 번호 0~3) 는 보기를 고른 직후 한 번 불린다
function buildQuizCard(item, i, onAnswer) {
  const card = document.createElement('div');
  card.className = 'quiz';
  card.innerHTML = `
    <span class="label">Q${String(i + 1).padStart(2, '0')}</span>
    <p class="q"></p>
    <div class="opts"></div>
    <p class="exp"></p>`;
  card.querySelector('.q').textContent = item.q;
  card.querySelector('.exp').textContent = item.exp;
  const opts = card.querySelector('.opts');
  item.opts.forEach((text, j) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.textContent = text;
    b.addEventListener('click', () => {
      if (card.classList.contains('done')) return;
      const buttons = opts.querySelectorAll('.opt');
      buttons.forEach(x => (x.disabled = true));
      buttons[item.a].classList.add('correct');
      if (j !== item.a) b.classList.add('wrong');
      card.classList.add('done');
      onAnswer(j === item.a, j);
    });
    opts.appendChild(b);
  });
  return card;
}

// ── 목록형: 문제를 위에서 아래로 쭉 (홈 사이드바) ──
// els: { list, correct, total, bar, reset } / data: 문제 배열
function mountQuiz(els, data) {
  let correct = 0, answered = 0;
  els.total.textContent = data.length;

  function update() {
    els.correct.textContent = correct;
    els.bar.style.width = (answered / data.length) * 100 + '%';
  }

  function render() {
    correct = 0; answered = 0; update();
    els.list.innerHTML = '';
    data.forEach((item, i) => {
      els.list.appendChild(buildQuizCard(item, i, ok => {
        answered++; if (ok) correct++;
        update();
      }));
    });
  }

  els.reset.onclick = render;
  render();
  return { reset: render };
}

// ── 슬라이드형: 한 번에 한 문제, 풀면 다음으로 (태양계 팝업) ──
// els: { viewport, step, correct, total, bar, prev, next, dots, end, retry, done, onClose }
// 돌려주는 값: { next, prev, choose(번호 1~4), reset }
function mountSlideQuiz(els, data) {
  const total = data.length;
  let index = 0, correct = 0, answered = 0, results = [], picks = [];
  let track, slides = [], foldTimer = null;

  function message() {
    if (correct === total) return '완벽해요! 모든 문제를 맞혔어요.';
    if (correct / total >= 0.6) return '잘했어요! 틀린 문제는 해설을 다시 확인해 보세요.';
    return '다시 도전해 볼까요? 해설을 읽고 풀면 금방 늘어요.';
  }

  function update() {
    const onResult = index === total;
    els.correct.textContent = correct;
    els.total.textContent = total;
    els.bar.style.width = (answered / total) * 100 + '%';
    els.step.textContent = onResult ? '결과' : `${index + 1} / ${total}`;

    els.prev.disabled = index === 0;
    els.next.hidden = onResult;
    if (els.end) els.end.hidden = !onResult;       // 결과 화면: 다시 풀기 / 닫기
    els.next.disabled = index >= answered;          // 현재 문제를 풀어야 넘어갈 수 있음
    els.next.textContent = index === total - 1 ? '결과 보기' : '다음 문제 →';

    els.dots.querySelectorAll('.dot').forEach((d, k) => {
      d.className = 'dot' +
        (results[k] === true ? ' ok' : results[k] === false ? ' bad' : '') +
        (k === index ? ' current' : '');
      d.disabled = k > answered;                    // 아직 못 가는 문제
    });

    const end = track.querySelector('.slide-result');
    end.querySelector('.r-correct').textContent = correct;
    end.querySelector('.result-msg').textContent = message();
    if (onResult) renderReview(end.querySelector('.review'));
  }

  // 오답 노트: 틀린 문제를 한 장씩 (Q 번호 탭으로 전환) — 스크롤 없이 보기
  function renderReview(box) {
    const wrong = data.map((item, i) => ({ item, i })).filter(({ i }) => results[i] === false);
    box.innerHTML = '';
    box.closest('.result').classList.toggle('has-review', wrong.length > 0);
    if (!wrong.length) return;

    box.innerHTML = `
      <div class="review-head">
        <span>오답 노트 · ${wrong.length}문제</span>
        <div class="review-tabs" role="tablist" aria-label="틀린 문제"></div>
      </div>
      <div class="review-item">
        <p class="q"></p>
        <p class="pick bad"><span>✕ 내 답</span><b></b></p>
        <p class="pick ok"><span>✓ 정답</span><b></b></p>
        <p class="why"><span>왜 그럴까?</span><em></em></p>
      </div>`;
    const tabs = box.querySelector('.review-tabs');
    const card = box.querySelector('.review-item');

    function show(k) {
      const { item, i } = wrong[k];
      card.querySelector('.q').textContent = item.q;
      card.querySelector('.bad b').textContent = item.opts[picks[i]];
      card.querySelector('.ok b').textContent = item.opts[item.a];
      card.querySelector('.why em').textContent = item.exp;
      tabs.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-selected', n === k));
    }

    wrong.forEach(({ i }, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.textContent = 'Q' + String(i + 1).padStart(2, '0');
      b.onclick = () => show(k);
      tabs.appendChild(b);
    });
    show(0);
  }

  // instant: 애니메이션 없이 바로 (처음 열 때)
  function go(i, instant) {
    index = Math.max(0, Math.min(i, answered, total));
    // 넘어가는 동안은 모든 슬라이드를 펼쳐 두고, 끝나면 안 보이는 슬라이드를 접는다
    // → 팝업 높이가 항상 지금 문제 높이에 맞음
    clearTimeout(foldTimer);
    slides.forEach((s, k) => { s.inert = k !== index; s.classList.remove('folded'); });
    track.style.transition = instant ? 'none' : '';
    track.style.transform = `translateX(-${index * 100}%)`;
    const fold = () => slides.forEach((s, k) => s.classList.toggle('folded', k !== index));
    if (instant) fold(); else foldTimer = setTimeout(fold, 380);
    update();
  }

  function render() {
    index = 0; correct = 0; answered = 0;
    results = new Array(total).fill(null);
    picks = new Array(total).fill(null);
    els.viewport.innerHTML = '<div class="slide-track"></div>';
    track = els.viewport.firstChild;

    data.forEach((item, i) => {
      const slide = document.createElement('div');
      slide.className = 'slide';
      slide.appendChild(buildQuizCard(item, i, (ok, pick) => {
        results[i] = ok; picks[i] = pick; answered++; if (ok) correct++;
        update();
        els.next.focus();
      }));
      track.appendChild(slide);
    });

    const end = document.createElement('div');
    end.className = 'slide slide-result';
    end.innerHTML = `
      <div class="result">
        <span class="label">Result</span>
        <p class="result-score"><b class="r-correct">0</b> / ${total}</p>
        <p class="result-msg"></p>
        <div class="review"></div>
      </div>`;
    track.appendChild(end);
    slides = Array.from(track.children);

    els.dots.innerHTML = data
      .map((_, k) => `<button class="dot" aria-label="${k + 1}번 문제"></button>`)
      .join('');
    els.dots.querySelectorAll('.dot').forEach((d, k) => (d.onclick = () => go(k)));

    go(0, true);
  }

  const api = {
    next: () => { if (index < answered) go(index + 1); },
    prev: () => go(index - 1),
    choose: n => {
      const btn = slides[index] && slides[index].querySelectorAll('.opt')[n - 1];
      if (btn && !btn.disabled) btn.click();
    },
    reset: render
  };

  els.prev.onclick = api.prev;
  els.next.onclick = api.next;
  if (els.retry) els.retry.onclick = render;
  if (els.done) els.done.onclick = () => els.onClose && els.onClose();

  // 터치·마우스 드래그로 넘기기
  let startX = null;
  els.viewport.onpointerdown = e => { startX = e.clientX; };
  els.viewport.onpointerup = e => {
    if (startX === null) return;
    const dx = e.clientX - startX; startX = null;
    if (dx < -50) api.next(); else if (dx > 50) api.prev();
  };

  render();
  return api;
}

// 사이드바가 있는 페이지(홈)에서만 실행
if (document.getElementById('quiz-list')) {
  const els = {
    list: document.getElementById('quiz-list'),
    correct: document.getElementById('correct'),
    total: document.getElementById('total'),
    bar: document.getElementById('bar'),
    reset: document.getElementById('reset')
  };
  loadQuiz()
    .then(sets => mountQuiz(els, sets.home || []))
    .catch(() => quizError(els.list));
}

