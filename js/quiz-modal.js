// ── 문제 팝업 (공통) ──
// 화면 가운데 슬라이드형 문제 팝업. 어느 페이지에서든 이 파일만 불러오면 쓸 수 있다.
// 필요: main.js (loadQuiz, mountSlideQuiz, quizError), 선택: sfx.js
//
// 사용법 1) 카드에 data-quiz="mercury" (+ data-sfx="mercury") 를 붙이면 클릭 시 자동으로 열림
// 사용법 2) 코드에서 QuizModal.open({ key: 'pluto', name: '명왕성', sfx: 'dwarf' })

const QuizModal = (() => {
  const MARKUP = `
  <dialog id="quiz-modal" aria-labelledby="modal-title">
    <div class="modal-head">
      <div>
        <span class="label" id="modal-sub">Solar System Quiz</span>
        <h2 id="modal-title">태양계 문제</h2>
      </div>
      <button class="modal-close" id="modal-close" aria-label="닫기">✕</button>
    </div>
    <div class="modal-score">
      <div class="modal-meta">
        <span class="score" id="m-step">1 / 5</span>
        <span class="score">정답 <b id="m-correct">0</b> / <span id="m-total">0</span></span>
      </div>
      <div class="progress"><div id="m-bar"></div></div>
    </div>
    <div class="slide-viewport" id="m-list" aria-live="polite"></div>
    <div class="modal-foot">
      <button class="btn ghost" id="m-prev">← 이전</button>
      <div class="dots" id="m-dots"></div>
      <button class="btn" id="m-next">다음 문제 →</button>
      <div class="foot-end" id="m-end" hidden>
        <button class="btn ghost" id="m-retry">다시 풀기</button>
        <button class="btn" id="m-done">닫기</button>
      </div>
    </div>
  </dialog>`;

  let modal = null, els = null, quiz = null, returnFocus = null;
  const $ = id => document.getElementById(id);

  function setup() {
    if (modal) return;
    if (!$('quiz-modal')) document.body.insertAdjacentHTML('beforeend', MARKUP);
    modal = $('quiz-modal');
    els = {
      viewport: $('m-list'), step: $('m-step'), correct: $('m-correct'), total: $('m-total'),
      bar: $('m-bar'), prev: $('m-prev'), next: $('m-next'), dots: $('m-dots'),
      end: $('m-end'), retry: $('m-retry'), done: $('m-done'),
      onClose: () => close()
    };

    modal.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      quiz = null;
      if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
      document.dispatchEvent(new CustomEvent('quizmodal:close'));
    });
    $('modal-close').addEventListener('click', close);
    // 팝업 바깥(어두운 배경) 클릭 시 닫기
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    // 키보드: ← → 로 이동, 1~4 로 보기 선택
    modal.addEventListener('keydown', e => {
      if (!quiz) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); quiz.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); quiz.prev(); }
      else if (/^[1-4]$/.test(e.key)) quiz.choose(Number(e.key));
    });
  }

  // key: CSV 세트 이름 / name: 제목에 쓸 이름 / sfx: 효과음 이름 / from: 닫은 뒤 돌아갈 요소
  async function open({ key, name, sfx, from }) {
    setup();
    returnFocus = from || document.activeElement;
    if (sfx && typeof SFX !== 'undefined') SFX.play(sfx);
    $('modal-title').textContent = '태양계 문제 · ' + name;
    if (!modal.open) modal.showModal();       // 먼저 열어야 슬라이드 높이가 맞음
    document.body.classList.add('modal-open');
    try {
      const sets = await loadQuiz();
      quiz = mountSlideQuiz(els, sets[key] || []);
    } catch (e) {
      quiz = null;
      quizError(els.viewport);
    }
  }

  function close() { if (modal && modal.open) modal.close(); }

  // data-quiz 카드 자동 연결
  document.querySelectorAll('[data-quiz]').forEach(card => {
    const go = () => open({
      key: card.dataset.quiz,
      name: (card.querySelector('h3') ? card.querySelector('h3').textContent : card.dataset.quiz).split(' (')[0],
      sfx: card.dataset.sfx,
      from: card
    });
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  return { open, close, get isOpen() { return !!(modal && modal.open); } };
})();
window.QuizModal = QuizModal;
