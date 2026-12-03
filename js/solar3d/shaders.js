// ── 태양계 3D: 셰이더 (그래픽 카드에서 직접 그리는 특수 효과) ──

// 공통 GLSL 노이즈
const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return s;
  }
`;

// ── 태양 표면: 끓어오르는 플라스마 + 가장자리가 어두워지는 효과 ──
export const sunShader = {
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
    void main() {
      vPos = position;
      vNormal = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
    ${NOISE}
    void main() {
      vec3 p = normalize(vPos) * 3.0;
      float t = uTime * 0.08;
      float n = fbm(p + vec3(t, -t * 0.7, t * 0.4));
      float cells = fbm(p * 4.0 - vec3(t * 2.0));            // 쌀알 무늬
      float heat = n * 0.7 + cells * 0.45;
      vec3 deep = vec3(1.6, 0.35, 0.02);
      vec3 hot = vec3(3.2, 1.6, 0.35);
      vec3 white = vec3(4.0, 3.3, 2.2);
      vec3 col = mix(deep, hot, smoothstep(0.35, 0.65, heat));
      col = mix(col, white, smoothstep(0.68, 0.9, heat));
      float spots = smoothstep(0.30, 0.26, fbm(p * 1.3 + 40.0));   // 흑점
      col *= 1.0 - spots * 0.6;
      float limb = pow(max(dot(vNormal, vView), 0.0), 0.45);     // 가장자리 어둡게
      gl_FragColor = vec4(col * (0.55 + 0.6 * limb), 1.0);
    }`
};

// ── 대기 빛: 행성 가장자리에서 바깥으로 은은하게 번지는 빛 ──
// 행성보다 조금 큰 구의 '뒷면'만 그려서, 행성 테두리에서 가장 밝고 바깥으로 갈수록 사라지게 한다.
export function atmosphereShader(color, intensity = 1.2, scale = 1.12) {
  const edge = Math.sqrt(1 - 1 / (scale * scale));   // 행성 테두리 위치
  return {
    uniforms: { uColor: { value: color }, uIntensity: { value: intensity } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uIntensity;
      varying vec3 vNormal; varying vec3 vView;
      void main() {
        float d = -dot(vNormal, vView);                       // 뒷면: 바깥 0 → 안쪽 1
        float a = pow(clamp(d / ${edge.toFixed(4)}, 0.0, 1.0), 2.4) * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
      }`
  };
}

// ── 배경 성운: 아주 큰 구의 안쪽에 보라·하늘색 구름과 은하수 띠 ──
export const nebulaShader = {
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vDir;
    ${NOISE}
    void main() {
      vec3 d = normalize(vDir);
      // 은하수: 기울어진 띠
      vec3 axis = normalize(vec3(0.25, 1.0, 0.35));
      float band = exp(-pow(dot(d, axis) / 0.22, 2.0));
      float n1 = fbm(d * 2.2 + vec3(uTime * 0.003));
      float n2 = fbm(d * 4.5 + 20.0);
      float dust = smoothstep(0.45, 0.75, fbm(d * 7.0 + 5.0));     // 띠를 가르는 어두운 먼지
      vec3 purple = vec3(0.30, 0.16, 0.62);
      vec3 cyan = vec3(0.10, 0.36, 0.55);
      vec3 warm = vec3(0.55, 0.42, 0.35);
      vec3 col = purple * smoothstep(0.45, 0.85, n1) * 0.16;
      col += cyan * smoothstep(0.5, 0.9, n2) * 0.10;
      col += warm * band * (0.10 + 0.22 * n2) * (1.0 - dust * 0.7);
      gl_FragColor = vec4(col, 1.0);
    }`
};

// ── 별: 크기·색이 다른 점들이 제각각 반짝임 ──
export const starShader = {
  uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute float aSize; attribute float aPhase; attribute vec3 aColor;
    uniform float uTime; uniform float uPixelRatio;
    varying vec3 vColor; varying float vTwinkle;
    void main() {
      vColor = aColor;
      vTwinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aPhase * 1.8) + aPhase * 40.0);
      gl_PointSize = aSize * uPixelRatio;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor; varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d);
      a = pow(a, 1.6);
      gl_FragColor = vec4(vColor * vTwinkle * a * 1.6, a);
    }`
};
