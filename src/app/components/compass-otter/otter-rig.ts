// Native WebGL2 rig for the Compass Otter mascot (adapted from 06-compass-otter with full cleanup & zero Three.js dependency).

export const RIG = {
  size: [835, 1624] as const,
  visTop: 35,
  feetY: 1609,
  midX: 418,
  head: { mask: [418, 330, 400, 330] as const, neck: [418, 682] as const },
  depth: {
    head: [418, 400, 330, 330] as const,
    muzzle: [415, 529, 170, 112] as const,
    nose: [413.5, 487, 62, 54] as const,
    z: [1.0, 0.45, 0.25] as const,
  },
  earL: { pivot: [140, 249] as const, c: [90, 204] as const, r: 64 },
  earR: { pivot: [695, 249] as const, c: [734, 204] as const, r: 64 },
  browL: [215, 235, 92, 40] as const,
  browR: [593, 235, 92, 40] as const,
  tail: { pivot: [140, 1486] as const, c: [63, 1458] as const, r: 95 },
  feet: [[213, 1606], [543, 1606]] as const,
  eyeMask: { origin: [173.72, 320.79] as const, size: [488.4, 155.4] as const },
  eyeL: { c: [263.95, 396.74] as const, half: 75.98, rx: 80.14, ry: 69.3, iris: 59.02, gain: 1.0, mirror: 1 },
  eyeR: { c: [570.14, 397.49] as const, half: 75.73, rx: 79.03, ry: 67.78, iris: 59.9, gain: 0.93, mirror: -1 },
  pupil: 0.579,
};

export const PAD = 48;
export const DT = 1 / 120;

const QUAD_VERT = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aUv;
uniform vec2 uViewport;
uniform vec4 uRect;
out vec2 vUv;
void main() {
  vec2 px = uRect.xy + aPos * uRect.zw;
  vec2 ndc = vec2((px.x / uViewport.x) * 2.0 - 1.0, 1.0 - (px.y / uViewport.y) * 2.0);
  vUv = aUv;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const SHADOW_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform vec4 uQuad;
uniform vec2 uC, uF1, uF2;
uniform float uLift, uSpread;
uniform vec3 uShadowCol;
void main() {
  vec2 q = uQuad.xy + vUv * uQuad.zw;
  vec2 d0 = (q - uC) / vec2(330.0 * uSpread, 46.0 * uSpread);
  float broad = exp(-dot(d0, d0) * 2.2) * 0.30;
  vec2 d1 = (q - uF1) / vec2(118.0, 17.0);
  vec2 d2 = (q - uF2) / vec2(118.0, 17.0);
  float feet = (exp(-dot(d1, d1) * 2.6) + exp(-dot(d2, d2) * 2.6)) * 0.42 * (1.0 - uLift);
  vec2 d3 = (q - uC) / vec2(250.0, 20.0);
  float core = exp(-dot(d3, d3) * 3.0) * 0.22 * (1.0 - uLift);
  float a = clamp(broad * (1.0 - 0.45 * uLift) + feet + core, 0.0, 0.85);
  fragColor = vec4(uShadowCol * a, a);
}`;

const OTTER_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex, uIris, uMask;
uniform vec2 uSize;
uniform vec4 uQuad;
uniform float uLod;
uniform vec2 uFeet, uBodyScale, uBodyT;
uniform float uLean;
uniform vec4 uTail;
uniform float uTailR, uTailAng;
uniform vec4 uHeadMask;
uniform vec2 uNeck, uHeadT, uYawPitch;
uniform float uRoll;
uniform vec4 uDHead, uDMuzzle, uDNose;
uniform vec3 uDepthZ;
uniform vec4 uEarL, uEarR;
uniform float uEarRad;
uniform vec2 uEarAng;
uniform vec4 uBrowL, uBrowR;
uniform vec2 uBrowLift;
uniform vec4 uMaskRect;
uniform vec4 uEyeL, uEyeR;
uniform vec4 uEyePL, uEyePR;
uniform vec4 uGazeL, uGazeR;
uniform vec4 uCatchL, uCatchR;
uniform vec2 uBlink;

vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float bump(vec2 p, vec4 e) { vec2 d = (p - e.xy) / e.zw; float k = max(0.0, 1.0 - dot(d, d)); return k * k; }

vec4 tex(vec2 s) {
  vec2 uv = s / uSize;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return textureLod(uTex, uv, uLod);
}

vec2 warp(vec2 q) {
  vec2 v = rot(q - uFeet - uBodyT, -uLean) / uBodyScale;
  vec2 s = uFeet + v;
  float wt = 1.0 - smoothstep(0.5, 1.0, length((s - uTail.zw) / uTailR));
  s = uTail.xy + rot(s - uTail.xy, -uTailAng * wt);
  float wh = 1.0 - smoothstep(0.82, 1.22, length((s - uHeadMask.xy) / uHeadMask.zw));
  if (wh > 0.0) {
    s -= uHeadT * wh;
    s = uNeck + rot(s - uNeck, -uRoll * wh);
    float z = uDepthZ.x * bump(s, uDHead) + uDepthZ.y * bump(s, uDMuzzle) + uDepthZ.z * bump(s, uDNose);
    s -= uYawPitch * z * wh;
    float wl = 1.0 - smoothstep(0.45, 1.0, length(s - uEarL.zw) / uEarRad);
    s = uEarL.xy + rot(s - uEarL.xy, -uEarAng.x * wl);
    float wr = 1.0 - smoothstep(0.45, 1.0, length(s - uEarR.zw) / uEarRad);
    s = uEarR.xy + rot(s - uEarR.xy, -uEarAng.y * wr);
    s.y += (uBrowLift.x * bump(s, uBrowL) + uBrowLift.y * bump(s, uBrowR)) * wh;
  }
  return s;
}

vec4 eye(vec2 s, vec4 E, vec4 P, vec4 G, vec4 C, float bl, float md) {
  vec2 e = (s - E.xy) / E.zw;
  float sq = sqrt(max(0.0, 1.0 - e.x * e.x));
  float U = mix(-1.0, 0.62, bl) * sq;
  float Lo = mix(1.0, 0.62, smoothstep(0.25, 1.0, bl)) * sq;
  if (e.y < U) {
    float D = U + sq, off = min(D, 0.24), band = min(D, 0.3);
    float sy = e.y >= -sq ? -sq - off - band * (U - e.y) / max(D, 1e-4)
                          : e.y - (off + band) * max(0.0, 1.0 - (-sq - e.y) / 0.16);
    vec4 f = tex(vec2(s.x, E.y + sy * E.w));
    float edge = U - e.y;
    float w = smoothstep(0.02, 0.18, bl);
    vec3 c = f.rgb * (1.0 - w * 0.22 * (1.0 - smoothstep(0.0, 0.5, edge)));
    c = mix(c, vec3(0.14, 0.08, 0.045) * f.a, w * 0.92 * (1.0 - smoothstep(0.01, 0.10, edge)));
    return vec4(c, f.a);
  }
  if (e.y > Lo) {
    float D = sq - Lo, off = min(D, 0.06), band = min(D, 0.14);
    float sy = e.y <= sq ? sq + off + band * (e.y - Lo) / max(D, 1e-4)
                         : e.y + (off + band) * max(0.0, 1.0 - (e.y - sq) / 0.16);
    vec4 f = tex(vec2(s.x, E.y + sy * E.w));
    float edge = e.y - Lo;
    vec3 c = mix(f.rgb, vec3(0.24, 0.15, 0.10) * f.a, smoothstep(0.30, 0.60, bl) * 0.7 * (1.0 - smoothstep(0.01, 0.08, edge)));
    return vec4(c, f.a);
  }
  vec2 l = (s - E.xy) / P.x;
  float z = sqrt(max(0.0, 1.0 - dot(l, l)));
  vec3 n = vec3(l, z);
  vec3 g = G.xyz;
  float ca = clamp(dot(n, g), -1.0, 1.0);
  float r = acos(ca) / P.y;
  const vec3 LD = vec3(-0.45, -0.53, 0.72);
  float dif = clamp(dot(n, LD), 0.0, 1.0);
  vec3 col = vec3(0.955, 0.922, 0.882) * P.z * mix(0.80, 1.03, dif);
  col *= mix(vec3(1.0), vec3(0.985, 0.925, 0.89), smoothstep(0.30, 0.90, length(l)));
  col *= 1.0 - 0.10 * (1.0 - smoothstep(1.0, 1.15, r));
  if (r < 1.08) {
    vec3 t1 = normalize(vec3(g.z, 0.0, -g.x));
    vec3 t2 = cross(g, t1);
    vec3 nd = n - g * ca;
    float th = atan(dot(nd, t2), dot(nd, t1));
    float p = G.w;
    float rt = 0.579 + max(r - p, 0.0) / (1.0 - p) * (1.0 - 0.579);
    vec3 ic = texture(uIris, 0.5 + 0.5 * 0.9709 * rt * vec2(cos(th) * P.w, sin(th))).rgb;
    ic *= mix(1.0, 0.48, smoothstep(0.76, 1.0, r));
    vec2 v = (s - E.xy - P.x * g.xy) / (P.x * sin(P.y));
    float side = dot(v, vec2(0.52, 0.85));
    ic *= 0.78 + 0.24 * smoothstep(-0.9, 0.9, side);
    float ann = smoothstep(p - 0.02, p + 0.16, r) * (1.0 - smoothstep(0.66, 0.94, r));
    ic += ic * vec3(0.26, 0.20, 0.06) * smoothstep(0.05, 0.85, side) * ann;
    vec3 pupil = vec3(0.030, 0.019, 0.013) + vec3(0.07, 0.04, 0.015) * smoothstep(0.1, 0.9, dot(v, vec2(0.3, 0.95)));
    ic = mix(pupil, ic, smoothstep(p - 0.025, p + 0.02, r));
    col = mix(col, ic * mix(0.88, 1.0, dif), 1.0 - smoothstep(0.955, 1.045, r));
  }
  float t = e.y - U;
  float occ = 0.72 * pow(1.0 - smoothstep(0.0, 0.60, t), 1.4) + 0.14 * (1.0 - smoothstep(0.0, 1.1, t));
  occ = max(occ, 0.28 * pow(1.0 - smoothstep(0.0, 0.26, Lo - e.y), 1.5));
  col *= mix(vec3(1.0), vec3(0.50, 0.38, 0.31), occ);
  float rim = 0.92 * pow(1.0 - clamp(md * 12.0 / 9.0, 0.0, 1.0), 1.6);
  vec3 rimTone = mix(vec3(0.30, 0.19, 0.13), vec3(0.47, 0.34, 0.26), smoothstep(-0.2, 0.7, e.y));
  col = mix(col, rimTone, rim);
  vec2 lc = l - 0.22 * g.xy;
  float zc2 = 0.3844 - dot(lc, lc);
  if (zc2 > 0.0) {
    vec3 nc = vec3(lc, sqrt(zc2)) / 0.62;
    const vec3 HK = vec3(-0.4013, -0.4414, 0.8026);
    vec3 ax = normalize(vec3(HK.z, 0.0, -HK.x));
    vec3 ay = cross(HK, ax);
    vec2 tp = vec2(dot(nc, ax), dot(nc, ay)) / C.xy;
    float box = pow(pow(abs(tp.x), 4.0) + pow(abs(tp.y), 4.0), 0.25);
    float hk = (1.0 - smoothstep(0.78, 1.04, box)) * step(0.0, dot(nc, HK));
    float gk = 1.0 - 0.28 * clamp(0.5 + 0.35 * (tp.x + tp.y), 0.0, 1.0);
    float sheen = pow(max(dot(nc, HK), 0.0), 18.0) * 0.10;
    const vec3 HF = vec3(0.4986, 0.3390, 0.7978);
    float hf = 1.0 - smoothstep(0.035, 0.075, acos(clamp(dot(nc, HF), -1.0, 1.0)));
    col = 1.0 - (1.0 - col) * (1.0 - sheen);
    col = 1.0 - (1.0 - col) * (1.0 - hk * C.z * gk);
    col = 1.0 - (1.0 - col) * (1.0 - hf * C.w);
  }
  return vec4(col, 1.0);
}

void main() {
  vec2 q = uQuad.xy + vUv * uQuad.zw;
  vec2 s = warp(q);
  vec4 base = tex(s);
  vec2 mUv = (s - uMaskRect.xy) / uMaskRect.zw;
  if (mUv.x > 0.0 && mUv.y > 0.0 && mUv.x < 1.0 && mUv.y < 1.0) {
    vec3 md = texture(uMask, mUv).rgb;
    if (md.b > 0.003) {
      bool left = s.x < 0.5 * (uEyeL.x + uEyeR.x);
      vec4 E = left ? uEyeL : uEyeR;
      float bl = left ? uBlink.x : uBlink.y;
      vec2 e = (s - E.xy) / E.zw;
      float sq = sqrt(max(0.0, 1.0 - e.x * e.x));
      bool lid = e.y < mix(-1.0, 0.62, bl) * sq || e.y > mix(1.0, 0.62, smoothstep(0.25, 1.0, bl)) * sq;
      float cov = lid ? md.b : md.r;
      if (cov > 0.003) {
        vec4 ec = left ? eye(s, uEyeL, uEyePL, uGazeL, uCatchL, bl, md.g)
                       : eye(s, uEyeR, uEyePR, uGazeR, uCatchR, bl, md.g);
        base = mix(base, ec, cov);
      }
      float socket = pow(smoothstep(0.05, 1.0, md.b), 1.5) * (1.0 - md.r) * (1.0 - smoothstep(0.24, 0.42, bl));
      base.rgb *= mix(vec3(1.0), vec3(0.58, 0.45, 0.37), 0.62 * socket);
    }
  }
  fragColor = base;
}`;

interface SpringState { x: number; v: number }
export interface OtterState {
  t: number;
  ex: SpringState; ey: SpringState;
  hx: SpringState; hy: SpringState;
  cam: SpringState;
  earL: SpringState; earR: SpringState;
  lean: SpringState; brow: SpringState; joy: SpringState; pupil: SpringState;
  lastHead: number | null;
}
export interface OtterKick { earL?: number; earR?: number; joy?: number }

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function stepSpring(o: SpringState, target: number, k: number, c: number) {
  o.v += ((target - o.x) * k - o.v * c) * DT;
  o.x += o.v * DT;
}
export function newOtterState(px: number, py: number): OtterState {
  return {
    t: 0,
    ex: { x: px, v: 0 }, ey: { x: py, v: 0 },
    hx: { x: px, v: 0 }, hy: { x: py, v: 0 },
    cam: { x: 0, v: 0 },
    earL: { x: 0, v: 0 }, earR: { x: 0, v: 0 },
    lean: { x: 0, v: 0 }, brow: { x: 0, v: 0 }, joy: { x: 0, v: 0 },
    pupil: { x: RIG.pupil, v: 0 },
    lastHead: null,
  };
}
export function blinkAt(t: number, t0: number): number {
  const d = t - t0;
  if (d < 0 || d > 0.2) return 0;
  if (d < 0.06) return smooth(0, 0.06, d);
  if (d < 0.085) return 1;
  return 1 - smooth(0.085, 0.2, d);
}
export function headYawNorm(s: OtterState, headX: number): number {
  return Math.tanh((s.hx.x - headX) / 480) * (1 - s.cam.x * 0.85);
}
export function stepOtter(
  s: OtterState,
  px: number,
  py: number,
  cam: number,
  vw: number,
  headPos: [number, number],
  kick: OtterKick | null,
): void {
  s.t += DT;
  stepSpring(s.ex, px, 280, 26); stepSpring(s.ey, py, 280, 26);
  stepSpring(s.hx, px, 110, 18); stepSpring(s.hy, py, 110, 18);
  stepSpring(s.cam, cam, 70, 16);
  const head = headYawNorm(s, headPos[0]);
  const headVel = s.lastHead === null ? 0 : (head - s.lastHead) / DT;
  s.lastHead = head;
  s.earL.v += (-headVel * 1.6 + (kick?.earL ?? 0)) * DT * 60;
  s.earR.v += (headVel * 1.6 + (kick?.earR ?? 0)) * DT * 60;
  stepSpring(s.earL, 0, 85, 9); stepSpring(s.earR, 0, 85, 9);
  const leanTarget = Math.max(-1, Math.min(1, (px - vw / 2) / Math.max(1, vw * 0.5))) * 0.032 * (1 - s.cam.x * 0.6);
  stepSpring(s.lean, leanTarget, 40, 12);
  if (kick?.joy) s.joy.v += kick.joy;
  stepSpring(s.joy, 0, 60, 7.5);
  const up = Math.max(0, -(s.hy.x - headPos[1]) / 420);
  stepSpring(s.brow, Math.min(1, up) * 0.6 + Math.max(0, s.joy.x) * 1.2 + s.cam.x * 0.25, 120, 16);
  stepSpring(s.pupil, RIG.pupil + 0.07 * Math.min(1, Math.max(0, s.joy.x)) + 0.02 * s.cam.x, 90, 14);
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh) || 'Shader compile error';
    gl.deleteShader(sh);
    throw new Error(info);
  }
  return sh;
}
function createProgram(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || 'Program link error';
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
function uploadTexture(gl: WebGL2RenderingContext, img: HTMLImageElement, premultiply: boolean, mipmaps: boolean): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply ? 1 : 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mipmaps) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  return tex;
}

export class OtterRenderer {
  private readonly otterProg: WebGLProgram;
  private readonly shadowProg: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buf: WebGLBuffer;
  private readonly textures: WebGLTexture[] = [];
  private readonly oLoc = new Map<string, WebGLUniformLocation | null>();
  private readonly sLoc = new Map<string, WebGLUniformLocation | null>();
  private disposed = false;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.otterProg = createProgram(gl, QUAD_VERT, OTTER_FRAG);
    this.shadowProg = createProgram(gl, QUAD_VERT, SHADOW_FRAG);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1]), gl.STATIC_DRAW);

    for (const prog of [this.otterProg, this.shadowProg]) {
      const aPos = gl.getAttribLocation(prog, 'aPos');
      const aUv = gl.getAttribLocation(prog, 'aUv');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  async loadAssets(base = 'assets/otter'): Promise<void> {
    const [otter, iris, mask] = await Promise.all([
      loadImage(`${base}/otter.webp`),
      loadImage(`${base}/otter-iris.webp`),
      loadImage(`${base}/otter-eyes.png`),
    ]);
    if (this.disposed) return;
    this.textures.push(
      uploadTexture(this.gl, otter, true, true),
      uploadTexture(this.gl, iris, false, true),
      uploadTexture(this.gl, mask, false, false),
    );
  }

  draw(
    vw: number,
    vh: number,
    k: number,
    ox: number,
    oy: number,
    dpr: number,
    state: OtterState,
    blink: number,
    time: number,
    eyeL: [number, number],
    eyeR: [number, number],
    headPos: [number, number],
    isDark: boolean,
  ): void {
    if (this.disposed || this.textures.length < 3) return;
    const gl = this.gl;
    gl.viewport(0, 0, Math.round(vw * dpr), Math.round(vh * dpr));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.vao);

    const hop = Math.max(0, state.joy.x);
    const hyN = headYawNorm(state, headPos[0]);
    const hpN = Math.tanh((state.hy.x - headPos[1]) / 420) * (1 - state.cam.x * 0.85);
    const shadowQuad = [RIG.midX - 520, RIG.feetY - 110, 1040, 220] as const;

    // 1. Contact shadow pass
    gl.useProgram(this.shadowProg);
    const su = (n: string) => {
      if (!this.sLoc.has(n)) this.sLoc.set(n, gl.getUniformLocation(this.shadowProg, n));
      return this.sLoc.get(n)!;
    };
    gl.uniform2f(su('uViewport'), vw, vh);
    gl.uniform4f(su('uRect'), ox + shadowQuad[0] * k, oy + shadowQuad[1] * k, shadowQuad[2] * k, shadowQuad[3] * k);
    gl.uniform4f(su('uQuad'), ...shadowQuad);
    gl.uniform2f(su('uC'), RIG.midX + 6 + state.lean.x * 260, RIG.feetY - 4);
    gl.uniform2f(su('uF1'), ...RIG.feet[0]);
    gl.uniform2f(su('uF2'), ...RIG.feet[1]);
    gl.uniform1f(su('uLift'), Math.min(0.6, hop * 0.9));
    gl.uniform1f(su('uSpread'), 1 + hop * 0.1);
    gl.uniform3f(su('uShadowCol'), isDark ? 0.03 : 0.28, isDark ? 0.04 : 0.22, isDark ? 0.09 : 0.45);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Otter rig pass
    gl.useProgram(this.otterProg);
    const ou = (n: string) => {
      if (!this.oLoc.has(n)) this.oLoc.set(n, gl.getUniformLocation(this.otterProg, n));
      return this.oLoc.get(n)!;
    };
    this.textures.forEach((tex, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    });
    gl.uniform1i(ou('uTex'), 0);
    gl.uniform1i(ou('uIris'), 1);
    gl.uniform1i(ou('uMask'), 2);
    const oQuad = [-PAD, -PAD, RIG.size[0] + PAD * 2, RIG.size[1] + PAD * 2] as const;
    gl.uniform2f(ou('uViewport'), vw, vh);
    gl.uniform4f(ou('uRect'), ox + oQuad[0] * k, oy + oQuad[1] * k, oQuad[2] * k, oQuad[3] * k);
    gl.uniform2f(ou('uSize'), ...RIG.size);
    gl.uniform4f(ou('uQuad'), ...oQuad);
    gl.uniform1f(ou('uLod'), Math.max(0, Math.log2(1 / Math.max(0.05, k * dpr)) - 0.35));
    const breath = Math.sin(time * Math.PI * 2 * 0.28);
    gl.uniform2f(ou('uFeet'), RIG.midX, RIG.feetY);
    gl.uniform2f(ou('uBodyScale'), 1 - 0.002 * breath - 0.006 * hop, 1 + 0.0055 * breath + 0.012 * hop);
    gl.uniform2f(ou('uBodyT'), 0, -hop * 14);
    gl.uniform1f(ou('uLean'), state.lean.x);
    gl.uniform4f(ou('uTail'), ...RIG.tail.pivot, ...RIG.tail.c);
    gl.uniform1f(ou('uTailR'), RIG.tail.r);
    gl.uniform1f(ou('uTailAng'), 0.05 * Math.sin(time * Math.PI * 2 * 0.45 + 0.6) + state.lean.x * 0.6);
    gl.uniform4f(ou('uHeadMask'), ...RIG.head.mask);
    gl.uniform2f(ou('uNeck'), ...RIG.head.neck);
    gl.uniform2f(ou('uHeadT'), hyN * 12, hpN * 8 - hop * 3);
    gl.uniform2f(ou('uYawPitch'), hyN * 20, hpN * 12);
    gl.uniform1f(ou('uRoll'), hyN * 0.07 + Math.sin(time * 0.9) * 0.008 + state.joy.x * 0.02);
    gl.uniform4f(ou('uDHead'), ...RIG.depth.head);
    gl.uniform4f(ou('uDMuzzle'), ...RIG.depth.muzzle);
    gl.uniform4f(ou('uDNose'), ...RIG.depth.nose);
    gl.uniform3f(ou('uDepthZ'), ...RIG.depth.z);
    gl.uniform4f(ou('uEarL'), ...RIG.earL.pivot, ...RIG.earL.c);
    gl.uniform4f(ou('uEarR'), ...RIG.earR.pivot, ...RIG.earR.c);
    gl.uniform1f(ou('uEarRad'), RIG.earL.r);
    gl.uniform2f(ou('uEarAng'), state.earL.x * 0.09 - hop * 0.1, state.earR.x * 0.09 + hop * 0.1);
    gl.uniform4f(ou('uBrowL'), ...RIG.browL);
    gl.uniform4f(ou('uBrowR'), ...RIG.browR);
    gl.uniform2f(ou('uBrowLift'), state.brow.x * 7.5, state.brow.x * 7.5);
    gl.uniform4f(ou('uMaskRect'), ...RIG.eyeMask.origin, ...RIG.eyeMask.size);
    gl.uniform4f(ou('uEyeL'), ...RIG.eyeL.c, RIG.eyeL.rx, RIG.eyeL.ry);
    gl.uniform4f(ou('uEyeR'), ...RIG.eyeR.c, RIG.eyeR.rx, RIG.eyeR.ry);

    const rsL = 1.24 * RIG.eyeL.half;
    const rsR = 1.24 * RIG.eyeR.half;
    gl.uniform4f(ou('uEyePL'), rsL, Math.asin(RIG.eyeL.iris / rsL), RIG.eyeL.gain, RIG.eyeL.mirror);
    gl.uniform4f(ou('uEyePR'), rsR, Math.asin(RIG.eyeR.iris / rsR), RIG.eyeR.gain, RIG.eyeR.mirror);
    gl.uniform4f(ou('uCatchL'), 0.2, 0.16, 0.97, 0.32);
    gl.uniform4f(ou('uCatchR'), 0.2, 0.16, 0.9, 0.32);

    const headYaw = hyN * 0.22;
    const headPitch = hpN * 0.16;
    const Dz = 640;
    const gazeFor = (ec: [number, number]) => {
      let yaw = Math.atan2(state.ex.x - ec[0], Dz) - headYaw;
      let pitch = Math.atan2(state.ey.x - ec[1], Dz) - headPitch;
      yaw = 0.52 * Math.tanh(yaw / 0.52) * (1 - state.cam.x);
      pitch = 0.36 * Math.tanh(pitch / 0.36) * (1 - state.cam.x);
      return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch), state.pupil.x] as const;
    };
    gl.uniform4f(ou('uGazeL'), ...gazeFor(eyeL));
    gl.uniform4f(ou('uGazeR'), ...gazeFor(eyeR));

    const look = Math.atan2(state.ey.x - (eyeL[1] + eyeR[1]) / 2, Dz) - headPitch;
    const droop = 0.22 * smooth(0.06, 0.36, look * (1 - state.cam.x));
    const b = Math.max(blink, droop);
    gl.uniform2f(ou('uBlink'), b, b);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void {
    this.disposed = true;
    const gl = this.gl;
    this.textures.forEach((t) => gl.deleteTexture(t));
    this.textures.length = 0;
    gl.deleteBuffer(this.buf);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.otterProg);
    gl.deleteProgram(this.shadowProg);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
