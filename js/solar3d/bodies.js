// ── 태양계 3D: 천체 데이터 ──
// 실제 값(과학 데이터)과 화면용 값(보기 좋게 줄인 크기·거리)을 함께 둔다.
//
// au      태양으로부터 평균 거리 (천문단위 AU)
// radiusE 반지름 (지구 = 1)
// period  공전 주기 (지구 년)
// day     자전 주기 (시간)
// tilt    자전축 기울기 (°) — 90°보다 크면 거꾸로 도는 자전(역행)이 된다
// incl    궤도 경사 (°) — 행성들이 도는 평면에서 기울어진 정도
// ecc     궤도 이심률 — 0 = 원, 클수록 길쭉한 타원
// node    궤도 방향 (°) — 기울어진 궤도가 어느 쪽을 향하는지
// quiz    data/quiz.csv 의 세트 이름 / sfx: js/sfx.js 의 효과음 이름
// atmo    대기 빛 색 (없으면 대기 없음)

export const TYPES = {
  star: { ko: '항성', en: 'Star', color: '#fbbf24' },
  terrestrial: { ko: '지구형 행성', en: 'Terrestrial Planet', color: '#38bdf8' },
  jovian: { ko: '목성형 행성', en: 'Giant Planet', color: '#8b5cf6' },
  dwarf: { ko: '왜소행성', en: 'Dwarf Planet', color: '#a3a3b8' },
  moon: { ko: '위성', en: 'Moon', color: '#a3a3b8' }
};

export const BODIES = [
  {
    id: 'sun', name: '태양', en: 'Sun', type: 'star',
    au: 0, radiusE: 109, period: 0, day: 609, tilt: 7.25,
    desc: '태양계 전체 질량의 약 99.8%를 차지하는 별. 중심부의 핵융합으로 빛과 열을 냅니다.',
    facts: [['지름', '약 139만 km'], ['표면 온도', '약 5,500 °C'], ['나이', '약 46억 년']],
    quiz: 'sun', sfx: 'sun'
  },
  {
    id: 'mercury', name: '수성', en: 'Mercury', type: 'terrestrial',
    au: 0.387, radiusE: 0.383, period: 0.241, day: 1408, tilt: 0.03,
    desc: '태양에서 가장 가깝고 가장 작은 행성. 대기가 거의 없어 낮과 밤의 온도 차가 매우 큽니다.',
    facts: [['지름', '약 4,880 km'], ['공전 주기', '약 88일'], ['위성', '0개']],
    quiz: 'mercury', sfx: 'mercury'
  },
  {
    id: 'venus', name: '금성', en: 'Venus', type: 'terrestrial',
    au: 0.723, radiusE: 0.949, period: 0.615, day: 5832, tilt: 177.4,
    desc: '두꺼운 이산화탄소 대기의 온실효과로 가장 뜨거운 행성. 다른 행성과 반대 방향으로 자전합니다.',
    facts: [['지름', '약 12,104 km'], ['표면 온도', '약 465 °C'], ['자전', '반대 방향(역행)']],
    quiz: 'venus', sfx: 'venus', atmo: '#f5d48a'
  },
  {
    id: 'earth', name: '지구', en: 'Earth', type: 'terrestrial',
    au: 1, radiusE: 1, period: 1, day: 23.93, tilt: 23.44,
    desc: '표면에 액체 상태의 물이 있고, 생명체가 확인된 유일한 행성입니다.',
    facts: [['지름', '약 12,742 km'], ['공전 주기', '약 365.25일'], ['위성', '1개 (달)']],
    quiz: 'earth', sfx: 'earth', atmo: '#5ab0ff', clouds: true, moon: true
  },
  {
    id: 'mars', name: '화성', en: 'Mars', type: 'terrestrial',
    au: 1.524, radiusE: 0.532, period: 1.881, day: 24.62, tilt: 25.19,
    desc: '산화철 먼지로 붉게 보이는 행성. 태양계에서 가장 높은 화산인 올림푸스 산이 있습니다.',
    facts: [['지름', '약 6,779 km'], ['공전 주기', '약 687일'], ['위성', '2개']],
    quiz: 'mars', sfx: 'mars', atmo: '#e8906a'
  },
  {
    id: 'ceres', name: '세레스', en: 'Ceres', type: 'dwarf',
    au: 2.77, radiusE: 0.074, period: 4.6, day: 9.07, tilt: 4, incl: 10.6, ecc: 0.08, node: 80,
    desc: '화성과 목성 사이 소행성대에서 가장 큰 천체이자, 소행성대의 유일한 왜소행성입니다.',
    facts: [['지름', '약 940 km'], ['위치', '소행성대'], ['공전 주기', '약 4.6년']],
    quiz: 'ceres', sfx: 'dwarf'
  },
  {
    id: 'jupiter', name: '목성', en: 'Jupiter', type: 'jovian',
    au: 5.203, radiusE: 11.21, period: 11.86, day: 9.93, tilt: 3.13,
    desc: '태양계에서 가장 큰 행성. 지구보다 큰 폭풍인 대적점이 수백 년째 관측되고 있습니다.',
    facts: [['지름', '약 139,820 km'], ['공전 주기', '약 11.9년'], ['하루', '약 9시간 56분']],
    quiz: 'jupiter', sfx: 'jupiter', atmo: '#e8c9a0'
  },
  {
    id: 'saturn', name: '토성', en: 'Saturn', type: 'jovian',
    au: 9.537, radiusE: 9.45, period: 29.46, day: 10.66, tilt: 26.73,
    desc: '얼음과 암석 조각으로 된 화려한 고리를 가진 행성. 평균 밀도가 물보다 낮습니다.',
    facts: [['지름', '약 116,460 km'], ['공전 주기', '약 29.5년'], ['대표 위성', '타이탄']],
    quiz: 'saturn', sfx: 'saturn', atmo: '#f0dca8', rings: { inner: 1.25, outer: 2.3 }
  },
  {
    id: 'uranus', name: '천왕성', en: 'Uranus', type: 'jovian',
    au: 19.19, radiusE: 4.01, period: 84.01, day: 17.24, tilt: 97.77,
    desc: '자전축이 약 98° 기울어져 거의 옆으로 누운 채 도는 얼음 거대 행성입니다.',
    facts: [['지름', '약 50,724 km'], ['공전 주기', '약 84년'], ['자전축', '약 98° 기울어짐']],
    quiz: 'uranus', sfx: 'uranus', atmo: '#9ee8f0', rings: { inner: 1.6, outer: 2.0, faint: true }
  },
  {
    id: 'neptune', name: '해왕성', en: 'Neptune', type: 'jovian',
    au: 30.07, radiusE: 3.88, period: 164.8, day: 16.11, tilt: 28.32,
    desc: '태양에서 가장 먼 행성. 태양계에서 가장 강한 바람이 부는 곳입니다.',
    facts: [['지름', '약 49,244 km'], ['공전 주기', '약 165년'], ['대표 위성', '트리톤']],
    quiz: 'neptune', sfx: 'neptune', atmo: '#5b7cff'
  },
  {
    id: 'pluto', name: '명왕성', en: 'Pluto', type: 'dwarf',
    au: 39.48, radiusE: 0.186, period: 248, day: 153.3, tilt: 122.5, incl: 17.16, ecc: 0.249, node: 110,
    desc: '1930년 발견 후 아홉 번째 행성으로 불렸지만, 2006년 왜소행성으로 다시 분류되었습니다.',
    facts: [['지름', '약 2,377 km'], ['공전 주기', '약 248년'], ['위성', '카론 등 5개']],
    quiz: 'pluto', sfx: 'dwarf'
  },
  {
    id: 'haumea', name: '하우메아', en: 'Haumea', type: 'dwarf',
    au: 43.1, radiusE: 0.128, period: 284, day: 3.92, tilt: 0, incl: 28.2, ecc: 0.19, node: 122,
    desc: '아주 빠른 자전 때문에 길쭉한 럭비공 모양이 된 왜소행성. 고리도 있습니다.',
    facts: [['긴 지름', '약 2,300 km'], ['하루', '약 3.9시간'], ['공전 주기', '약 284년']],
    quiz: 'haumea', sfx: 'dwarf', stretch: [1.4, 0.65, 0.9]
  },
  {
    id: 'makemake', name: '마케마케', en: 'Makemake', type: 'dwarf',
    au: 45.4, radiusE: 0.112, period: 306, day: 22.8, tilt: 0, incl: 29, ecc: 0.16, node: 79,
    desc: '2005년 부활절 무렵 발견되어 이스터섬 신화의 창조신 이름을 얻은 왜소행성입니다.',
    facts: [['지름', '약 1,430 km'], ['공전 주기', '약 306년'], ['위성', '1개']],
    quiz: 'makemake', sfx: 'dwarf'
  },
  {
    id: 'eris', name: '에리스', en: 'Eris', type: 'dwarf',
    au: 67.7, radiusE: 0.182, period: 559, day: 378, tilt: 0, incl: 44, ecc: 0.44, node: 36,
    desc: '명왕성만큼 커서 "행성이란 무엇인가" 논쟁을 일으킨 왜소행성. 매우 길쭉한 궤도를 돕니다.',
    facts: [['지름', '약 2,326 km'], ['공전 주기', '약 560년'], ['위성', '디스노미아']],
    quiz: 'eris', sfx: 'dwarf'
  }
];

// ── 화면용 크기·거리 변환 ──
// 실제 비율대로면 행성이 점보다 작아 보이지 않으므로, 크기는 키우고 거리는 줄인다.
export const SUN_SIZE = 9;
export const sizeOf = b => (b.type === 'star' ? SUN_SIZE : Math.max(0.36, 1.15 * Math.pow(b.radiusE, 0.45)));
export const distOf = au => 16 + 24 * Math.sqrt(au);

// 시간: 배속 1× 에서 지구가 태양을 한 바퀴 도는 데 걸리는 실제 초
export const SECONDS_PER_YEAR = 12;
// 자전: 배속 1× 에서 지구가 한 바퀴 자전하는 데 걸리는 초 (보기 좋게 느리게)
export const SECONDS_PER_EARTH_DAY = 8;
