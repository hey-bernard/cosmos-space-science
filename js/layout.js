// ── 공통 레이아웃: 모든 페이지의 헤더(메뉴)와 푸터를 여기서 한 번에 관리 ──
// 사용법: HTML에 <div id="site-header"></div>, <div id="site-footer"></div> 자리를 두고
//        <body data-page="페이지키"> 로 현재 페이지를 알려 준다.
//        이 파일은 main.js 보다 먼저 불러온다.

// 메뉴 항목 — 여기만 고치면 모든 페이지 메뉴가 바뀐다
// page: 이 메뉴가 가리키는 페이지 키 (현재 페이지면 강조 표시)
const SITE_MENU = [
  { label: '태양계',    href: 'solar.html',          page: 'solar' },
  { label: '태양계 3D', href: 'solar3d.html',        page: 'solar3d' },
  { label: '모의고사',  href: 'exam.html',           page: 'exam' },
  { label: '별과 은하', href: 'index.html#stars',    page: null },
  { label: '우주 탐사', href: 'index.html#explore',  page: null },
  { label: '문제',      href: 'index.html#quiz',     page: null }
];

const SITE_NAME = 'COSMOS · 우주과학 탐험';

(function renderLayout() {
  const current = document.body.dataset.page || '';

  // 홈에서는 'index.html#stars' 대신 '#stars' 로 — 새로고침 없이 같은 페이지 안에서 이동
  const link = href =>
    current === 'home' && href.startsWith('index.html#') ? href.slice('index.html'.length) : href;

  const items = SITE_MENU.map(m => {
    const active = m.page && m.page === current ? ' aria-current="page"' : '';
    return `<li><a href="${link(m.href)}"${active}>${m.label}</a></li>`;
  }).join('');

  const header = document.getElementById('site-header');
  if (header) {
    header.outerHTML = `
      <header>
        <div class="nav">
          <a href="${current === 'home' ? '#' : 'index.html'}" class="logo">COSM<span>O</span>S</a>
          <div class="nav-right">
            <nav aria-label="주 메뉴"><ul>${items}</ul></nav>
            ${typeof SFX !== 'undefined' ? '<button class="sound-toggle" id="sound-toggle" type="button"></button>' : ''}
          </div>
        </div>
      </header>`;
  }

  // 효과음 켜기/끄기 (설정은 브라우저에 저장되어 다음 방문에도 유지)
  const toggle = document.getElementById('sound-toggle');
  if (toggle) {
    const ON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const paint = () => {
      const muted = SFX.muted;
      toggle.innerHTML = muted ? OFF : ON;
      toggle.setAttribute('aria-pressed', String(!muted));
      toggle.setAttribute('aria-label', muted ? '효과음 켜기' : '효과음 끄기');
      toggle.title = muted ? '효과음 꺼짐 — 눌러서 켜기' : '효과음 켜짐 — 눌러서 끄기';
    };
    toggle.addEventListener('click', () => { SFX.muted = !SFX.muted; paint(); });
    paint();
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.outerHTML = `<footer>© ${new Date().getFullYear()} ${SITE_NAME}</footer>`;
  }
})();
