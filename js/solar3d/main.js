// ── 태양계 3D: 장면 · 움직임 · 조작 · 정보 패널 ──
// Three.js 는 solar3d.html 의 import map 에 적힌 주소(CDN)에서 불러온다.
// 공통 기능: SFX(sfx.js), QuizModal(quiz-modal.js), loadQuiz(main.js)

import { BODIES, TYPES, sizeOf, distOf, SECONDS_PER_YEAR, SECONDS_PER_EARTH_DAY } from './bodies.js';
import { paintBody, paintRing, paintGlow } from './textures.js';
import { sunShader, atmosphereShader, nebulaShader, starShader } from './shaders.js';

const $ = id => document.getElementById(id);
const loading = $('space-loading');
const status = text => { loading.querySelector('p').textContent = text; };
const tick = () => new Promise(r => setTimeout(r, 0));   // 화면이 멈추지 않게 잠깐 숨 돌리기

function fail(title, msg) {
  loading.classList.add('done');
  const box = $('space-error');
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = msg;
  box.hidden = false;
}

// ── 1. Three.js 불러오기 ─────────────────────────────
let THREE, OrbitControls, CSS2DRenderer, CSS2DObject, EffectComposer, RenderPass, UnrealBloomPass, OutputPass;
try {
  status('3D 엔진을 불러오는 중…');
  const mods = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/renderers/CSS2DRenderer.js'),
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/OutputPass.js')
  ]);
  THREE = mods[0];
  ({ OrbitControls } = mods[1]);
  ({ CSS2DRenderer, CSS2DObject } = mods[2]);
  ({ EffectComposer } = mods[3]);
  ({ RenderPass } = mods[4]);
  ({ UnrealBloomPass } = mods[5]);
  ({ OutputPass } = mods[6]);
} catch (e) {
  fail('3D 엔진을 불러오지 못했어요', 'Three.js 는 인터넷에서 불러옵니다. 인터넷 연결을 확인하고 start.bat 으로 다시 열어 주세요.');
  throw e;
}

const host = $('space-canvas');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fail('3D 그래픽을 쓸 수 없어요', '이 브라우저나 컴퓨터에서 WebGL(3D 그래픽)이 꺼져 있습니다. 최신 크롬에서 열어 주세요.');
  throw e;
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { MathUtils } = THREE;

// ── 2. 기본 무대: 렌더러 · 카메라 · 조작 ─────────────────
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(host.clientWidth, host.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(host.clientWidth, host.clientHeight);
labelRenderer.domElement.className = 'label-layer';
host.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, host.clientWidth / host.clientHeight, 0.1, 9000);
const HOME = { pos: new THREE.Vector3(0, 150, 290), target: new THREE.Vector3(0, 0, 0) };
camera.position.copy(HOME.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2;
controls.maxDistance = 1100;
controls.rotateSpeed = 0.6;
controls.zoomSpeed = 0.9;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(host.clientWidth, host.clientHeight), 0.75, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ── 3. 배경: 성운 + 별 ──────────────────────────────
status('별을 뿌리는 중…');
await tick();

const nebula = new THREE.Mesh(
  new THREE.SphereGeometry(4000, 48, 32),
  new THREE.ShaderMaterial({ ...nebulaShader, uniforms: THREE.UniformsUtils.clone(nebulaShader.uniforms), side: THREE.BackSide, depthWrite: false })
);
scene.add(nebula);

const stars = (() => {
  const COUNT = 9000;
  const pos = new Float32Array(COUNT * 3), size = new Float32Array(COUNT), phase = new Float32Array(COUNT), color = new Float32Array(COUNT * 3);
  const palette = [[0.75, 0.85, 1], [1, 1, 1], [1, 0.95, 0.85], [1, 0.85, 0.7], [0.8, 0.75, 1]];
  for (let i = 0; i < COUNT; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 1800 + Math.random() * 1800;
    const s = Math.sqrt(1 - u * u);
    pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    size[i] = Math.random() < 0.94 ? 0.8 + Math.random() * 1.6 : 2.6 + Math.random() * 2.6;   // 가끔 큰 별
    phase[i] = Math.random();
    color.set(palette[Math.floor(Math.random() * palette.length)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  const m = new THREE.ShaderMaterial({
    ...starShader, uniforms: THREE.UniformsUtils.clone(starShader.uniforms),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  m.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  const p = new THREE.Points(g, m);
  scene.add(p);
  return p;
})();

// ── 4. 빛 ──────────────────────────────────────────
const sunLight = new THREE.PointLight(0xfff2e0, 3.2, 0, 0);   // 거리와 상관없이 고르게 (보기용)
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x3a3f5c, 0.35));           // 밤 쪽도 살짝 보이게

// ── 5. 천체 만들기 ─────────────────────────────────
const canvasTex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const orbitGroup = new THREE.Group();
scene.add(orbitGroup);
const entries = [];            // 천체마다 { data, size, pivot, tilt, mesh, label, orbit, theta0 }
const byId = {};
const hitTargets = [];

// 궤도 위의 위치 (단순화: 일정한 속도로 도는 타원)
function orbitPoint(b, theta, out) {
  const e = b.ecc || 0;
  const rAU = (b.au * (1 - e * e)) / (1 + e * Math.cos(theta));
  const r = distOf(rAU);
  const x = r * Math.cos(theta), z = -r * Math.sin(theta);          // 위에서 볼 때 시계 반대 방향
  const i = MathUtils.degToRad(b.incl || 0), n = MathUtils.degToRad(b.node || 0);
  const y2 = -z * Math.sin(i), z2 = z * Math.cos(i);
  return out.set(x * Math.cos(n) + z2 * Math.sin(n), y2, -x * Math.sin(n) + z2 * Math.cos(n));
}

const sunGlowTex = canvasTex(paintGlow('rgba(255,236,190,1)', 'rgba(255,150,40,0.45)'));
let sunMaterial = null;

for (let k = 0; k < BODIES.length; k++) {
  const b = BODIES[k];
  status(`천체를 만드는 중… ${b.name} (${k + 1}/${BODIES.length})`);
  await tick();

  const size = sizeOf(b);
  const pivot = new THREE.Group();        // 궤도 위치
  const tilt = new THREE.Group();         // 자전축 기울기
  tilt.rotation.z = MathUtils.degToRad(b.tilt || 0);
  pivot.add(tilt);
  scene.add(pivot);

  let mesh;
  if (b.type === 'star') {
    sunMaterial = new THREE.ShaderMaterial({ ...sunShader, uniforms: THREE.UniformsUtils.clone(sunShader.uniforms) });
    mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 96, 64), sunMaterial);
    const glow1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow1.scale.setScalar(size * 6.5);
    const glow2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.2 }));
    glow2.scale.setScalar(size * 14);
    pivot.add(glow1, glow2);
  } else {
    const map = canvasTex(paintBody(b.id));
    const mat = new THREE.MeshStandardMaterial({ map, roughness: b.type === 'jovian' ? 0.8 : 0.95, metalness: 0 });
    mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 64, 48), mat);
    if (b.stretch) mesh.scale.set(...b.stretch);
  }
  tilt.add(mesh);

  // 대기 빛
  if (b.atmo) {
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.12, 64, 48),
      new THREE.ShaderMaterial({
        ...atmosphereShader(new THREE.Color(b.atmo), b.id === 'earth' ? 1.3 : 0.8, 1.12),
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    tilt.add(atmo);
  }

  // 지구 구름
  let clouds = null;
  if (b.clouds) {
    await tick();
    clouds = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.015, 64, 48),
      new THREE.MeshStandardMaterial({ map: canvasTex(paintBody('earthClouds')), transparent: true, depthWrite: false, roughness: 1 })
    );
    tilt.add(clouds);
  }

  // 고리 (토성, 천왕성)
  if (b.rings) {
    const inner = size * b.rings.inner, outer = size * b.rings.outer;
    const g = new THREE.RingGeometry(inner, outer, 160, 1);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    const ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      map: canvasTex(paintRing(!!b.rings.faint)), side: THREE.DoubleSide, transparent: true, depthWrite: false, color: 0xdddddd
    }));
    ring.rotation.x = -Math.PI / 2;
    tilt.add(ring);
  }

  // 클릭하기 쉽게 보이지 않는 큰 공을 하나 더
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(b.type === 'star' ? size : Math.max(size * 1.5, 1.8), 12, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hit.userData.id = b.id;
  pivot.add(hit);
  hitTargets.push(hit);

  // 이름표
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'body-label' + (b.type === 'dwarf' ? ' dwarf' : '') + (b.type === 'star' ? ' star' : '');
  el.textContent = b.name;
  el.dataset.id = b.id;
  el.addEventListener('click', () => select(b.id));
  const label = new CSS2DObject(el);
  label.position.set(0, size * (b.stretch ? 1.4 : 1.12) + (b.type === 'star' ? 3 : 0.3), 0);
  label.center.set(0.5, 1);
  pivot.add(label);

  // 궤도선
  let orbit = null;
  if (b.au > 0) {
    const pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i <= 256; i++) pts.push(orbitPoint(b, (i / 256) * Math.PI * 2, v).clone());
    orbit = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: b.type === 'dwarf' ? 0x38bdf8 : 0x8b5cf6, transparent: true,
        opacity: b.type === 'dwarf' ? 0.16 : 0.28, depthWrite: false
      })
    );
    orbit.userData.baseOpacity = orbit.material.opacity;
    orbitGroup.add(orbit);
  }

  // 시작 위치는 천체마다 다르게 (매번 같은 배치)
  const theta0 = ((k * 137.5) % 360) * (Math.PI / 180);
  const entry = { data: b, size, pivot, tilt, mesh, clouds, label, el, orbit, theta0, world: new THREE.Vector3() };
  entries.push(entry);
  byId[b.id] = entry;
}

// 달 (지구 곁을 도는 모습만 — 문제는 없음)
const earth = byId.earth;
const moon = new THREE.Mesh(
  new THREE.SphereGeometry(earth.size * 0.27, 32, 24),
  new THREE.MeshStandardMaterial({ map: canvasTex(paintBody('moon')), roughness: 1 })
);
earth.pivot.add(moon);
const MOON_ORBIT = earth.size * 2.6;
const MOON_PERIOD_YEARS = (27.32 / 365.25) * 4;   // 보기 좋게 4배 느리게

// ── 6. 소행성대 · 카이퍼 벨트 ─────────────────────────
status('소행성대를 만드는 중…');
await tick();

const belt = (() => {
  const COUNT = 2400;
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a8178, roughness: 1, flatShading: true }),
    COUNT
  );
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const r0 = distOf(2.15), r1 = distOf(3.3);
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = r0 + (r1 - r0) * (0.5 + (Math.random() + Math.random() + Math.random() - 1.5) / 3);   // 가운데가 촘촘
    p.set(r * Math.cos(a), (Math.random() - 0.5) * 2.4, -r * Math.sin(a));
    e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    q.setFromEuler(e);
    const k = 0.07 + Math.random() ** 3 * 0.35;
    s.set(k * (0.7 + Math.random() * 0.6), k * (0.6 + Math.random() * 0.5), k);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  scene.add(mesh);
  return mesh;
})();

const kuiper = (() => {
  const COUNT = 3500;
  const pos = new Float32Array(COUNT * 3);
  const r0 = distOf(30), r1 = distOf(50);
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2, r = r0 + (r1 - r0) * Math.random();
    pos.set([r * Math.cos(a), (Math.random() - 0.5) * 14, -r * Math.sin(a)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fb3c8, size: 0.55, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(p);
  return p;
})();

// ── 7. 정보 패널 · 바로가기 · 조작 버튼 ───────────────
const panel = $('info-panel');
let quizSets = null;
if (typeof loadQuiz === 'function') loadQuiz().then(s => { quizSets = s; if (focus) fillInfo(focus); }).catch(() => {});

function fillInfo(E) {
  const b = E.data, T = TYPES[b.type];
  const typeEl = $('info-type');
  typeEl.textContent = `${T.ko} · ${T.en}`;
  typeEl.style.color = T.color;
  $('info-name').innerHTML = '';
  $('info-name').append(b.name, Object.assign(document.createElement('small'), { textContent: b.en }));
  $('info-desc').textContent = b.desc;
  const dl = $('info-facts');
  dl.innerHTML = '';
  b.facts.forEach(([k, v]) => {
    dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
  });
  const n = quizSets && quizSets[b.quiz] ? quizSets[b.quiz].length : 0;
  $('info-quiz').textContent = n ? `문제 풀기 (${n})` : '문제 풀기';
}

// 바로가기 칩
const chips = $('body-chips');
const chipOrder = [...BODIES.filter(b => b.type !== 'dwarf'), null, ...BODIES.filter(b => b.type === 'dwarf')];
chipOrder.forEach(b => {
  if (!b) { chips.append(Object.assign(document.createElement('span'), { className: 'chip-sep' })); return; }
  const c = document.createElement('button');
  c.type = 'button';
  c.className = 'chip';
  c.dataset.id = b.id;
  c.innerHTML = '<i></i>';
  c.append(b.name);
  c.querySelector('i').style.background = TYPES[b.type].color;
  c.addEventListener('click', () => select(b.id));
  chips.append(c);
});

function markActive(id) {
  document.querySelectorAll('.chip, .body-label').forEach(el => el.classList.toggle('active', el.dataset.id === id));
  entries.forEach(E => {
    if (!E.orbit) return;
    const on = E.data.id === id;
    E.orbit.material.opacity = on ? 0.9 : E.orbit.userData.baseOpacity;
    E.orbit.material.color.set(on ? 0x38bdf8 : (E.data.type === 'dwarf' ? 0x38bdf8 : 0x8b5cf6));
  });
}

// ── 8. 카메라 비행 · 따라가기 ───────────────────────
let focus = null;
let flight = null;
const clock = new THREE.Clock();
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// 햇빛을 받는 쪽에서 비스듬히 보는 방향: (태양 쪽) + (옆) + (위) → 낮과 밤의 경계가 보이게
// 천체 위치에 따라 매번 다시 계산하므로, 천체가 태양을 돌아도 밝은 쪽을 계속 본다
function litDirection(P, out) {
  const toSun = tmp2.copy(P).negate().setY(0).normalize();
  return out.set(toSun.x * 0.62 - toSun.z * 0.72, 0.32, toSun.z * 0.62 + toSun.x * 0.72).normalize();
}
const tmp2 = new THREE.Vector3(), dirTmp = new THREE.Vector3();

function select(id) {
  const E = byId[id];
  if (!E) return;
  focus = E;
  E.pivot.getWorldPosition(E.world);
  let dir = null;
  if (E.data.type === 'star') {
    dir = camera.position.clone().sub(controls.target).normalize();
    dir.y = Math.max(dir.y, 0.22);
    dir.normalize();
  }
  const dist = E.data.type === 'star' ? 34 : E.size * (E.data.rings ? 6.5 : 5) + 3;
  flight = { t0: clock.elapsedTime, dur: reduceMotion ? 0.01 : 1.6, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), dir, dist };
  controls.enabled = false;
  fillInfo(E);
  panel.hidden = false;
  markActive(id);
  if (typeof SFX !== 'undefined') SFX.play(E.data.sfx);
}

function goHome() {
  focus = null;
  flight = { t0: clock.elapsedTime, dur: reduceMotion ? 0.01 : 1.6, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), home: true };
  controls.enabled = false;
  panel.hidden = true;
  markActive(null);
}

$('info-quiz').addEventListener('click', e => {
  if (!focus) return;
  QuizModal.open({ key: focus.data.quiz, name: focus.data.name, from: e.currentTarget });
});
$('info-home').addEventListener('click', goHome);
$('info-x').addEventListener('click', goHome);
$('btn-home').addEventListener('click', goHome);

// 시간 속도
let speed = reduceMotion ? 0.25 : 1;
let simTime = 0;   // 배속이 반영된 누적 시간(초)
document.querySelectorAll('[data-speed]').forEach(btn => {
  btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === speed));
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed);
    document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  });
});

function toggle(id, apply) {
  const btn = $(id);
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    apply(on);
  });
}
toggle('toggle-orbits', on => { orbitGroup.visible = on; });
toggle('toggle-labels', on => { labelRenderer.domElement.style.display = on ? '' : 'none'; });

// 키보드: Esc 전체 보기, 스페이스 일시정지 (문제 팝업이 열려 있을 때는 무시)
addEventListener('keydown', e => {
  if (QuizModal.isOpen || e.target.closest('input, textarea')) return;
  if (e.key === 'Escape' && focus) goHome();
  if (e.key === ' ' && !e.target.closest('button')) {
    e.preventDefault();
    const target = document.querySelector(`[data-speed="${speed === 0 ? 1 : 0}"]`);
    if (target) target.click();
  }
});

// ── 9. 클릭으로 천체 고르기 ───────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null, hoverId = null;

function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(hitTargets, false)[0];
  return hit ? hit.object.userData.id : null;
}
renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 5) return;                // 드래그였으면 무시
  const id = pick(e);
  if (id) select(id);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (down) return;
  const id = pick(e);
  if (id === hoverId) return;
  hoverId = id;
  renderer.domElement.style.cursor = id ? 'pointer' : '';
  document.querySelectorAll('.body-label').forEach(el => el.classList.toggle('hover', el.dataset.id === id));
});

// ── 10. 매 프레임 ─────────────────────────────────
const tmp = new THREE.Vector3();
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const elapsedEl = $('elapsed');
let lastElapsedText = '';

function update(dt) {
  simTime += dt * speed;
  const years = simTime / SECONDS_PER_YEAR;

  for (const E of entries) {
    const b = E.data;
    if (b.au > 0) orbitPoint(b, E.theta0 + (2 * Math.PI * years) / b.period, E.pivot.position);
    const spin = (simTime * 2 * Math.PI * (23.93 / b.day)) / SECONDS_PER_EARTH_DAY;
    E.mesh.rotation.y = spin;
    if (E.clouds) E.clouds.rotation.y = spin * 1.08;
  }
  const ma = (2 * Math.PI * years) / MOON_PERIOD_YEARS;
  moon.position.set(MOON_ORBIT * Math.cos(ma), MOON_ORBIT * 0.09 * Math.sin(ma), -MOON_ORBIT * Math.sin(ma));
  moon.rotation.y = ma;                                           // 늘 같은 면이 지구를 봄
  belt.rotation.y = (2 * Math.PI * years) / 4.6;
  kuiper.rotation.y = (2 * Math.PI * years) / 250;

  if (sunMaterial) sunMaterial.uniforms.uTime.value += dt * (0.5 + 0.5 * Math.min(speed, 4));
  nebula.material.uniforms.uTime.value += dt;
  stars.material.uniforms.uTime.value += dt;

  const text = years < 1 ? `경과 ${Math.floor(years * 365.25)}일` : `경과 ${years.toFixed(1)}년`;
  if (text !== lastElapsedText) { elapsedEl.textContent = text; lastElapsedText = text; }
}

function updateCamera() {
  if (flight) {
    const t = Math.min(1, (clock.elapsedTime - flight.t0) / flight.dur);
    const k = ease(t);
    let goalTarget, goalPos;
    if (flight.home) {
      goalTarget = HOME.target;
      goalPos = HOME.pos;
    } else {
      focus.pivot.getWorldPosition(focus.world);
      goalTarget = focus.world;
      const dir = flight.dir || litDirection(focus.world, dirTmp);
      goalPos = tmp.copy(focus.world).addScaledVector(dir, flight.dist);
    }
    controls.target.lerpVectors(flight.fromTarget, goalTarget, k);
    camera.position.lerpVectors(flight.fromPos, goalPos, k);
    if (t >= 1) { flight = null; controls.enabled = true; }
  } else if (focus) {
    // 고른 천체를 따라가기: 천체가 움직인 만큼 카메라도 이동하고,
    // 태양 둘레를 돈 각도만큼 카메라도 함께 돌려서 보던 면(햇빛 받는 쪽)을 유지
    const prev = tmp.copy(focus.world);
    focus.pivot.getWorldPosition(focus.world);
    const offset = tmp2.copy(camera.position).sub(prev);
    if (focus.data.au > 0) {
      const turn = Math.atan2(-focus.world.z, focus.world.x) - Math.atan2(-prev.z, prev.x);
      offset.applyAxisAngle(Y_AXIS, turn);
    }
    camera.position.copy(focus.world).add(offset);
    controls.target.copy(focus.world);
  }
  controls.update();
}

function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  labelRenderer.setSize(w, h);
}
new ResizeObserver(resize).observe(host);

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  update(dt);
  updateCamera();
  composer.render();
  labelRenderer.render(scene, camera);
});

// 준비 완료
status('준비 완료');
loading.classList.add('done');
setTimeout(() => { loading.hidden = true; }, 700);

// 확인·디버깅용 (개발자 도구에서 SolarSystem3D.select('saturn') 처럼 사용)
window.SolarSystem3D = { select, goHome, get focus() { return focus && focus.data.id; }, get speed() { return speed; }, entries };
