// ── 태양계 3D: 행성 표면 텍스처를 코드로 그리기 ──
// 이미지 파일을 내려받지 않고, 노이즈(자연스러운 무작위 무늬)로 캔버스에 직접 그린다.
// 구(공) 위의 3D 좌표로 노이즈를 뽑기 때문에 텍스처 이음매가 생기지 않는다.

// ── 노이즈 ──
function makeNoise(seed) {
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const val = new Float32Array(256).map(() => rand());
  const fade = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const h = (x, y, z) => val[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];

  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = fade(xf), v = fade(yf), w = fade(zf);
    return lerp(
      lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
      lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
      w);
  }
  // 여러 겹(옥타브)을 겹쳐 자연스럽게
  function fbm(x, y, z, oct = 5) {
    let sum = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { sum += amp * noise(x * f, y * f, z * f); norm += amp; amp *= 0.5; f *= 2; }
    return sum / norm;
  }
  return { noise, fbm, rand };
}

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = t => Math.max(0, Math.min(1, t));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
// 여러 색을 0~1 위치에 따라 이어 붙인 색띠
function ramp(stops, t) {
  t = clamp01(t);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [p0, c0] = stops[i - 1], [p1, c1] = stops[i];
      return mix(c0, c1, (t - p0) / (p1 - p0 || 1));
    }
  }
  return stops[stops.length - 1][1];
}

// 캔버스 한 장에 fn(nx, ny, nz, lat, lon) → [r,g,b] 또는 [r,g,b,a] 로 칠한다
function paint(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const lat = Math.PI * (0.5 - (y + 0.5) / h);        // +90° ~ -90°
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = 2 * Math.PI * ((x + 0.5) / w);
      const nx = cl * Math.cos(lon), ny = sl, nz = cl * Math.sin(lon);
      const col = fn(nx, ny, nz, lat, lon);
      const i = (y * w + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col.length > 3 ? col[3] : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ── 천체별 그림 ──
const PAINTERS = {
  mercury(N) {
    const a = hex('#5f5b57'), b = hex('#a39d96'), crater = hex('#3e3b38');
    return paint(512, 256, (x, y, z) => {
      const n = N.fbm(x * 3 + 7, y * 3, z * 3);
      const c = 1 - Math.abs(N.noise(x * 14, y * 14, z * 14) * 2 - 1);   // 충돌구 테두리 느낌
      let col = mix(a, b, smooth(0.3, 0.75, n));
      col = mix(col, crater, smooth(0.86, 0.98, c) * 0.45);
      return col;
    });
  },
  venus(N) {
    const stops = [[0, hex('#a8783f')], [0.45, hex('#d9b26f')], [0.75, hex('#efd9a6')], [1, hex('#fbf0cf')]];
    return paint(512, 256, (x, y, z) => {
      const warp = N.fbm(x * 2, y * 2, z * 2) * 2.2;
      const n = N.fbm(x * 1.5 + warp, y * 4 + warp, z * 1.5);
      return ramp(stops, n * 1.15 - 0.05);
    });
  },
  earth(N) {
    const deep = hex('#0b2a5b'), shallow = hex('#1d5fa8'), grass = hex('#3d7a3a'), dry = hex('#a58b5a'),
      snow = hex('#f2f6fa'), desert = hex('#d1b27a');
    return paint(1024, 512, (x, y, z, lat) => {
      const n = N.fbm(x * 1.8 + 3, y * 1.8, z * 1.8, 6);
      const land = n > 0.52;
      const ice = Math.abs(lat) > 1.22 + (N.noise(x * 6, y * 6, z * 6) - 0.5) * 0.15;
      if (ice) return snow;
      if (!land) return mix(deep, shallow, smooth(0.38, 0.52, n));
      const m = N.fbm(x * 5, y * 5, z * 5, 4);
      const latDry = smooth(0.25, 0.55, 1 - Math.abs(Math.abs(lat) - 0.42) * 3);   // 위도 25° 근처 사막
      let col = mix(grass, dry, smooth(0.45, 0.7, m));
      col = mix(col, desert, latDry * 0.6);
      return mix(col, snow, smooth(0.72, 0.8, n) * 0.6);   // 높은 산
    });
  },
  earthClouds(N) {
    return paint(1024, 512, (x, y, z) => {
      const warp = N.fbm(x * 2 + 9, y * 2, z * 2) * 1.5;
      const n = N.fbm(x * 3 + warp, y * 6 + warp, z * 3 + warp, 5);
      const a = smooth(0.5, 0.75, n);
      return [255, 255, 255, Math.round(a * 235)];
    });
  },
  mars(N) {
    const a = hex('#7a2e17'), b = hex('#c1572e'), c = hex('#e3925e'), ice = hex('#f1ece6');
    return paint(512, 256, (x, y, z, lat) => {
      const n = N.fbm(x * 2.5 + 1, y * 2.5, z * 2.5);
      const dark = smooth(0.42, 0.3, N.fbm(x * 1.2, y * 1.2, z * 1.2, 3));
      let col = mix(b, c, smooth(0.35, 0.7, n));
      col = mix(col, a, dark * 0.7);
      if (Math.abs(lat) > 1.3 + (N.noise(x * 8, y * 8, z * 8) - 0.5) * 0.12) col = ice;
      return col;
    });
  },
  jupiter(N) {
    const stops = [[0, hex('#8a5a3b')], [0.25, hex('#c49a6c')], [0.45, hex('#efe2c8')], [0.6, hex('#d2a879')],
      [0.8, hex('#a46c44')], [1, hex('#f3ead7')]];
    const spot = hex('#b5532f');
    return paint(1024, 512, (x, y, z, lat, lon) => {
      const turb = N.fbm(x * 4, y * 4, z * 4) - 0.5;
      const band = 0.5 + 0.5 * Math.sin(lat * 18 + turb * 2.4 + Math.sin(lat * 7) * 1.3);
      let col = ramp(stops, band * 0.85 + N.fbm(x * 8, y * 2, z * 8) * 0.2);
      // 대적점: 남위 약 22°
      const dLat = (lat + 0.385) / 0.085, dLon = Math.atan2(Math.sin(lon - 1.2), Math.cos(lon - 1.2)) / 0.2;
      const r = dLat * dLat + dLon * dLon;
      if (r < 1.6) col = mix(col, spot, smooth(1.6, 0.5, r) * 0.85);
      return col;
    });
  },
  saturn(N) {
    const stops = [[0, hex('#b08d5a')], [0.35, hex('#d9c08e')], [0.6, hex('#efe0b5')], [0.85, hex('#c9a874')], [1, hex('#e8d6a6')]];
    return paint(512, 256, (x, y, z, lat) => {
      const turb = N.fbm(x * 3, y * 3, z * 3) - 0.5;
      const band = 0.5 + 0.5 * Math.sin(lat * 22 + turb * 1.2);
      return ramp(stops, band * 0.8 + 0.1);
    });
  },
  uranus(N) {
    const a = hex('#8fd6df'), b = hex('#b9eef2');
    return paint(256, 128, (x, y, z, lat) => {
      const band = 0.5 + 0.5 * Math.sin(lat * 10 + (N.fbm(x * 2, y * 2, z * 2) - 0.5));
      return mix(a, b, band * 0.35 + 0.2);
    });
  },
  neptune(N) {
    const a = hex('#1f3fa8'), b = hex('#3f6fe0'), c = hex('#86a6ff'), spot = hex('#122a73');
    return paint(512, 256, (x, y, z, lat, lon) => {
      const turb = N.fbm(x * 3, y * 3, z * 3) - 0.5;
      const band = 0.5 + 0.5 * Math.sin(lat * 14 + turb * 2);
      let col = mix(a, b, band);
      col = mix(col, c, smooth(0.72, 0.85, N.fbm(x * 6, y * 12, z * 6)) * 0.5);   // 흰 구름 줄
      const dLat = (lat + 0.35) / 0.08, dLon = Math.atan2(Math.sin(lon - 3.5), Math.cos(lon - 3.5)) / 0.16;
      const r = dLat * dLat + dLon * dLon;
      if (r < 1.5) col = mix(col, spot, smooth(1.5, 0.4, r) * 0.8);   // 대흑점
      return col;
    });
  },
  moon(N) {
    const a = hex('#5d5d5d'), b = hex('#b3b3b0');
    return paint(256, 128, (x, y, z) => mix(a, b, smooth(0.3, 0.72, N.fbm(x * 3, y * 3, z * 3))));
  },
  ceres(N) {
    const a = hex('#4c4a48'), b = hex('#7d7a76'), bright = hex('#f4f4f0');
    return paint(256, 128, (x, y, z, lat, lon) => {
      let col = mix(a, b, smooth(0.3, 0.75, N.fbm(x * 3, y * 3, z * 3)));
      const d = (lat - 0.35) ** 2 + Math.atan2(Math.sin(lon - 2), Math.cos(lon - 2)) ** 2;
      if (d < 0.004) col = bright;                                      // 오카토르의 밝은 점
      return col;
    });
  },
  pluto(N) {
    const base = hex('#b48c66'), dark = hex('#6b3d26'), heart = hex('#f1e7d6');
    return paint(512, 256, (x, y, z, lat, lon) => {
      let col = mix(base, hex('#d8bd9a'), N.fbm(x * 3, y * 3, z * 3));
      col = mix(col, dark, smooth(0.25, 0.05, Math.abs(lat + 0.15)) * smooth(0.45, 0.6, N.fbm(x * 2 + 5, y * 2, z * 2)));
      // 톰보 영역(하트)
      const dl = Math.atan2(Math.sin(lon - 3.1), Math.cos(lon - 3.1));
      const hx = dl / 0.55, hy = (lat - 0.15) / 0.5;
      const heartShape = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy * hy * hy;
      if (heartShape < 0) col = mix(col, heart, 0.85);
      return col;
    });
  },
  haumea(N) {
    const a = hex('#cfd3d8'), b = hex('#f5f7fa'), red = hex('#8e3b2d');
    return paint(256, 128, (x, y, z, lat, lon) => {
      let col = mix(a, b, N.fbm(x * 3, y * 3, z * 3));
      const d = lat * lat + Math.atan2(Math.sin(lon - 1), Math.cos(lon - 1)) ** 2;
      if (d < 0.06) col = mix(col, red, 0.6);                           // 붉은 점
      return col;
    });
  },
  makemake(N) {
    const a = hex('#8c5238'), b = hex('#c58d6a');
    return paint(256, 128, (x, y, z) => mix(a, b, smooth(0.3, 0.75, N.fbm(x * 3, y * 3, z * 3))));
  },
  eris(N) {
    const a = hex('#d6d6d8'), b = hex('#fbfbfc');
    return paint(256, 128, (x, y, z) => mix(a, b, N.fbm(x * 3, y * 3, z * 3)));
  }
};

// 이름으로 캔버스를 만든다 (천체마다 다른 씨앗값 → 매번 같은 모양)
export function paintBody(id) {
  const fn = PAINTERS[id];
  if (!fn) return null;
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return fn(makeNoise(seed));
}

// 토성 고리: 가로 1줄짜리 색·투명도 띠 (안쪽 → 바깥쪽)
export function paintRing(faint) {
  const w = 512, c = document.createElement('canvas');
  c.width = w; c.height = 1;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, 1);
  const N = makeNoise(77);
  for (let x = 0; x < w; x++) {
    const t = x / w;
    let a = 0.25 + 0.6 * N.fbm(t * 40, 0.5, 0.5, 4);
    if (t > 0.58 && t < 0.64) a *= 0.08;                                // 카시니 간극
    if (t < 0.08) a *= t / 0.08;
    if (t > 0.92) a *= (1 - t) / 0.08;
    if (faint) a *= 0.35;
    const col = faint ? [170, 210, 220] : mix(hex('#c9b38a'), hex('#f1e4c4'), N.noise(t * 60, 1, 1));
    const i = x * 4;
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = Math.round(clamp01(a) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// 둥근 빛 번짐 (태양 광채, 별빛용)
export function paintGlow(inner, outer, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
