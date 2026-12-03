// 태양계 페이지: 지구형 / 목성형 행성 탭 전환
(function () {
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));

  function select(id, focus) {
    tabs.forEach((tab, i) => {
      const on = panels[i].id === id;
      tab.setAttribute('aria-selected', on);
      tab.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
      if (on && focus) tab.focus();
    });
    history.replaceState(null, '', '#' + id);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(panels[i].id));
    // 키보드 좌우 화살표로 탭 이동
    tab.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      select(panels[next].id, true);
    });
  });

  // 주소 끝이 #jovian 이면 목성형 탭으로 시작
  const start = location.hash.slice(1);
  if (panels.some(p => p.id === start)) select(start);
})();

// 행성 카드 클릭 → 문제 팝업은 js/quiz-modal.js 가 data-quiz 를 보고 자동으로 연결한다
