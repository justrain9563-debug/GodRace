// ============================================================================
// textures.js — procedural PBR texture generator (diffuse / roughness / normal
// / emissive) using tileable fBm value noise on offscreen canvases.
// ============================================================================
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Fbm {
  constructor(seed, base = 4, oct = 5, gain = 0.5) {
    const r = rng(seed);
    this.layers = [];
    let norm = 0;
    for (let o = 0; o < oct; o++) {
      const p = base << o;
      const v = new Float32Array(p * p);
      for (let i = 0; i < v.length; i++) v[i] = r();
      const amp = Math.pow(gain, o);
      norm += amp;
      this.layers.push({ p, v, amp });
    }
    this.norm = norm;
  }
  sample(u, v) {
    let s = 0;
    for (const L of this.layers) {
      const p = L.p;
      const x = u * p, y = v * p;
      const xi = Math.floor(x), yi = Math.floor(y);
      const fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const x0 = ((xi % p) + p) % p, x1 = (x0 + 1) % p;
      const y0 = ((yi % p) + p) % p, y1 = (y0 + 1) % p;
      const a = L.v[y0 * p + x0], b = L.v[y0 * p + x1], c = L.v[y1 * p + x0], d = L.v[y1 * p + x1];
      s += L.amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
    }
    return s / this.norm;
  }
}

function cracks(size, count, seed, len = 90) {
  const m = new Float32Array(size * size);
  const r = rng(seed);
  const put = (x, y, v) => {
    x = ((Math.round(x) % size) + size) % size; y = ((Math.round(y) % size) + size) % size;
    const i = y * size + x; if (m[i] < v) m[i] = v;
  };
  const walk = (x, y, a, n, w) => {
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.7;
      x += Math.cos(a) * 1.3; y += Math.sin(a) * 1.3;
      put(x, y, 1); if (w > 1) { put(x + 1, y, 0.6); put(x, y + 1, 0.6); }
      put(x - 1, y, 0.25); put(x, y - 1, 0.25);
      if (r() < 0.02 && n > 20) walk(x, y, a + (r() - 0.5) * 2.4, n * 0.5, 1);
    }
  };
  for (let c = 0; c < count; c++) walk(r() * size, r() * size, r() * Math.PI * 2, len * (0.5 + r()), r() < 0.5 ? 2 : 1);
  return m;
}

function blur(src, size, rad) {
  const tmp = new Float32Array(size * size), out = new Float32Array(size * size);
  const k = rad * 2 + 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0; for (let i = -rad; i <= rad; i++) s += src[y * size + ((x + i + size) % size)];
    tmp[y * size + x] = s / k;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0; for (let i = -rad; i <= rad; i++) s += tmp[((y + i + size) % size) * size + x];
    out[y * size + x] = s / k;
  }
  return out;
}

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }

function toTexture(cnv, srgb) {
  const t = new THREE.CanvasTexture(cnv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Generic PBR builder. fn(u,v,x,y) -> {h, c:[r,g,b] (0..255), ro (0..1), e?:[r,g,b]}
 */
function pbr(size, fn, normalStrength = 2.5, withEmissive = false) {
  const n = size * size;
  const H = new Float32Array(n);
  const cC = canvas(size), cR = canvas(size), cN = canvas(size);
  const cx = cC.getContext('2d'), rx = cR.getContext('2d'), nx = cN.getContext('2d');
  const iC = cx.createImageData(size, size), iR = rx.createImageData(size, size), iN = nx.createImageData(size, size);
  let cE, ex, iE;
  if (withEmissive) { cE = canvas(size); ex = cE.getContext('2d'); iE = ex.createImageData(size, size); }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const s = fn(x / size, y / size, x, y, i);
      H[i] = s.h;
      const o = i * 4;
      iC.data[o] = s.c[0]; iC.data[o + 1] = s.c[1]; iC.data[o + 2] = s.c[2]; iC.data[o + 3] = 255;
      const rv = Math.max(0, Math.min(255, s.ro * 255));
      iR.data[o] = rv; iR.data[o + 1] = rv; iR.data[o + 2] = rv; iR.data[o + 3] = 255;
      if (withEmissive) {
        const e = s.e || [0, 0, 0];
        iE.data[o] = e[0]; iE.data[o + 1] = e[1]; iE.data[o + 2] = e[2]; iE.data[o + 3] = 255;
      }
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = H[y * size + ((x - 1 + size) % size)], r = H[y * size + ((x + 1) % size)];
      const u = H[((y - 1 + size) % size) * size + x], d = H[((y + 1) % size) * size + x];
      let vx = (l - r) * normalStrength, vy = (d - u) * normalStrength, vz = 1;
      const len = Math.hypot(vx, vy, vz); vx /= len; vy /= len; vz /= len;
      const o = (y * size + x) * 4;
      iN.data[o] = (vx * 0.5 + 0.5) * 255; iN.data[o + 1] = (vy * 0.5 + 0.5) * 255; iN.data[o + 2] = (vz * 0.5 + 0.5) * 255; iN.data[o + 3] = 255;
    }
  }
  cx.putImageData(iC, 0, 0); rx.putImageData(iR, 0, 0); nx.putImageData(iN, 0, 0);
  const res = { map: toTexture(cC, true), roughnessMap: toTexture(cR, false), normalMap: toTexture(cN, false), canvas: cC };
  if (withEmissive) { ex.putImageData(iE, 0, 0); res.emissiveMap = toTexture(cE, true); }
  return res;
}

const clamp = (v, a = 0, b = 255) => (v < a ? a : v > b ? b : v);
const hash = (a, b) => { const r = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return r - Math.floor(r); };

// --------------------------------------------------------------------------------------
export function concrete(seed = 11, tint = [1, 1, 1], size = 512) {
  const f = new Fbm(seed, 4, 6), g = new Fbm(seed + 1, 2, 3), p = new Fbm(seed + 2, 32, 2);
  const cr = blur(cracks(size, 10, seed + 3), size, 1);
  return pbr(size, (u, v, x, y, i) => {
    const n = f.sample(u, v), st = g.sample(u, v), pores = p.sample(u, v);
    const crack = cr[i];
    const h = n * 0.6 + pores * 0.25 - crack * 0.7;
    let base = 112 + (n - 0.5) * 70 + (pores - 0.5) * 30;
    if (st > 0.58) base *= 1 - (st - 0.58) * 1.4;
    base *= 1 - crack * 0.6;
    const moss = st < 0.32 ? (0.32 - st) * 1.4 : 0;
    return { h, c: [clamp(base * tint[0] * (1 - moss * 0.3)), clamp(base * tint[1] * (1 + moss * 0.1)), clamp(base * tint[2] * (1 - moss * 0.4))], ro: 0.82 + n * 0.15 };
  }, 3);
}

export function bunkerFloor(seed = 51, size = 512) {
  const f = new Fbm(seed, 4, 6), p = new Fbm(seed + 2, 32, 2);
  const raw = cracks(size, 16, seed + 7, 140);
  const core = blur(raw, size, 1), glow = blur(raw, size, 5);
  return pbr(size, (u, v, x, y, i) => {
    const n = f.sample(u, v), pores = p.sample(u, v);
    const c = core[i], gl = glow[i];
    const h = n * 0.5 + pores * 0.2 - c * 0.9;
    let base = 70 + (n - 0.5) * 50 + (pores - 0.5) * 20;
    base *= 1 - c * 0.7;
    const hot = Math.min(1, c * 1.6), warm = Math.min(1, gl * 3.5);
    const e = [clamp(255 * hot + 200 * warm), clamp(150 * hot + 50 * warm), clamp(40 * hot + 120 * warm * 0.6)];
    return { h, c: [clamp(base + 30 * warm), clamp(base * 0.95 + 8 * warm), clamp(base * 1.05)], ro: 0.6 + n * 0.3, e };
  }, 3, true);
}

export function brick(seed = 21, size = 512) {
  const f = new Fbm(seed, 8, 5), d = new Fbm(seed + 1, 2, 3);
  const rows = 10, cols = 4;
  return pbr(size, (u, v, x, y) => {
    const row = Math.floor(v * rows);
    const off = row % 2 ? 0.5 / cols : 0;
    const uu = (u + off) % 1;
    const col = Math.floor(uu * cols);
    const bu = (uu * cols) % 1, bv = (v * rows) % 1;
    const edge = Math.min(bu * 4, (1 - bu) * 4, bv * 1.6 * 1, (1 - bv) * 1.6);
    const mortar = edge < 0.06;
    const n = f.sample(u, v), dirt = d.sample(u, v);
    const hv = hash(row, col);
    if (mortar) {
      const m = 85 + n * 40;
      return { h: 0.2 + n * 0.1, c: [m, m * 0.96, m * 0.9], ro: 0.95 };
    }
    const r = (120 + hv * 50) * (0.75 + n * 0.5), gch = (55 + hv * 25) * (0.75 + n * 0.5), b = (40 + hv * 15) * (0.75 + n * 0.5);
    const soot = dirt > 0.55 ? 1 - (dirt - 0.55) * 1.6 : 1;
    return { h: 0.7 + n * 0.3 - Math.max(0, 0.1 - edge) * 2, c: [clamp(r * soot), clamp(gch * soot), clamp(b * soot)], ro: 0.85 };
  }, 3);
}

export function tiles(seed = 27, size = 512) {
  const f = new Fbm(seed, 6, 5), grime = new Fbm(seed + 1, 3, 4);
  const cols = 8, rows = 16;
  return pbr(size, (u, v) => {
    const cu = (u * cols) % 1, cv = (v * rows) % 1;
    const ci = Math.floor(u * cols), cj = Math.floor(v * rows);
    const grout = cu < 0.04 || cv < 0.08;
    const n = f.sample(u, v), g = grime.sample(u, v);
    const dirt = Math.max(0, (g - 0.4) * 1.8) + (1 - v) * 0.15;
    const band = cj % 8 === 3 ? [70, 130, 120] : [205, 205, 190];
    const k = (0.85 + hash(ci, cj) * 0.15) * (1 - dirt * 0.6);
    if (grout) return { h: 0.1, c: [60 * (1 - dirt * 0.5), 58, 52], ro: 0.95 };
    return { h: 0.6 + n * 0.1, c: band.map((b) => clamp(b * k + (n - 0.5) * 20)), ro: 0.25 + dirt * 0.5 };
  }, 3);
}

export function corrugated(seed = 31, size = 512) {
  const f = new Fbm(seed, 4, 6), rust = new Fbm(seed + 1, 3, 5), streak = new Fbm(seed + 2, 4, 3);
  return pbr(size, (u, v) => {
    const ridge = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 14);
    const n = f.sample(u, v), r = rust.sample(u, v), s = streak.sample(u * 6, v * 0.3);
    const rr = Math.min(1, Math.max(0, (r - 0.46) * 4 + (s - 0.5) * 1.5));
    const paint = [62 + n * 30, 76 + n * 30, 74 + n * 25];
    const rustC = [120 + n * 60, 58 + n * 30, 28 + n * 12];
    const c = paint.map((p, k) => p * (1 - rr) + rustC[k] * rr);
    return { h: ridge * 0.8 + n * 0.15 + rr * 0.1, c: c.map((q) => clamp(q)), ro: 0.45 + rr * 0.5 };
  }, 4);
}

export function asphalt(seed = 41, size = 512) {
  const f = new Fbm(seed, 8, 6), g = new Fbm(seed + 1, 2, 4);
  const cr = blur(cracks(size, 14, seed + 3, 120), size, 1);
  const r = rng(seed + 5);
  const speck = new Float32Array(size * size);
  for (let i = 0; i < size * size * 0.03; i++) speck[Math.floor(r() * size * size)] = r();
  return pbr(size, (u, v, x, y, i) => {
    const n = f.sample(u, v), patch = g.sample(u, v), c = cr[i];
    let base = 42 + (n - 0.5) * 30 + speck[i] * 60;
    if (patch > 0.6) base *= 0.8;
    base *= 1 - c * 0.7;
    const wet = patch < 0.35 ? 0.5 : 0;
    return { h: n * 0.4 + speck[i] * 0.3 - c * 0.8, c: [clamp(base), clamp(base * 1.0), clamp(base * 1.06)], ro: 0.9 - wet };
  }, 2.5);
}

export function wood(seed = 61, size = 256) {
  const f = new Fbm(seed, 4, 5), w = new Fbm(seed + 1, 2, 4);
  return pbr(size, (u, v) => {
    const plank = Math.floor(v * 4);
    const pv = (v * 4) % 1;
    const warp = w.sample(u, v + plank * 0.3);
    const grain = 0.5 + 0.5 * Math.sin((pv * 18 + warp * 8 + u * 2) * Math.PI);
    const n = f.sample(u, v);
    const hv = hash(plank, 7);
    const seam = pv < 0.03 || pv > 0.97;
    const k = (0.55 + grain * 0.25 + n * 0.3) * (0.7 + hv * 0.5) * (seam ? 0.35 : 1);
    return { h: grain * 0.3 + n * 0.3 - (seam ? 0.6 : 0), c: [clamp(130 * k), clamp(92 * k), clamp(60 * k)], ro: 0.8 };
  }, 3);
}

export function diamondPlate(seed = 71, size = 512) {
  const f = new Fbm(seed, 4, 6), grime = new Fbm(seed + 1, 3, 4);
  const cells = 16;
  return pbr(size, (u, v) => {
    const cu = (u * cells) % 1, cv = (v * cells) % 1;
    const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
    const rot = (ci + cj) % 2 === 0;
    const a = rot ? Math.abs(cu - 0.5) * 1.0 + Math.abs(cv - 0.5) * 3.0 : Math.abs(cu - 0.5) * 3.0 + Math.abs(cv - 0.5) * 1.0;
    const bump = a < 0.6 ? 1 - a / 0.6 : 0;
    const n = f.sample(u, v), g = grime.sample(u, v);
    const base = 110 + n * 50 + bump * 30;
    const dirt = g > 0.5 ? 1 - (g - 0.5) * 1.2 : 1;
    return { h: Math.min(1, bump * 1.5) * 0.7 + n * 0.1, c: [clamp(base * dirt), clamp(base * dirt * 1.0), clamp(base * dirt * 1.05)], ro: 0.35 + g * 0.45 };
  }, 5);
}

export function cloth(seed = 81, color = [70, 60, 50], size = 256) {
  const f = new Fbm(seed, 8, 5), b = new Fbm(seed + 1, 3, 4);
  return pbr(size, (u, v, x, y) => {
    const weave = ((x + y) % 4 < 2 ? 0.08 : 0) + ((x - y + 1000) % 4 < 2 ? 0.05 : 0);
    const n = f.sample(u, v), blood = b.sample(u, v);
    const bl = blood > 0.62 ? Math.min(1, (blood - 0.62) * 6) : 0;
    const k = 0.7 + n * 0.5 + weave;
    const c = [color[0] * k * (1 - bl) + 90 * bl, color[1] * k * (1 - bl) + 10 * bl, color[2] * k * (1 - bl) + 8 * bl];
    return { h: n * 0.5 + weave, c: c.map((q) => clamp(q)), ro: 0.95 - bl * 0.4 };
  }, 2);
}

export function skin(seed = 91, tone = [120, 135, 110], size = 256) {
  const f = new Fbm(seed, 4, 6), vn = new Fbm(seed + 1, 6, 4), bl = new Fbm(seed + 2, 3, 3);
  return pbr(size, (u, v) => {
    const n = f.sample(u, v), vein = Math.abs(vn.sample(u, v) - 0.5) < 0.02 ? 1 : 0, b = bl.sample(u, v);
    const rot = b > 0.6 ? (b - 0.6) * 2 : 0;
    const k = 0.75 + n * 0.45;
    return {
      h: n * 0.6 - vein * 0.2 + rot * 0.3,
      c: [clamp(tone[0] * k - vein * 25 + rot * 40), clamp(tone[1] * k - vein * 20 - rot * 30), clamp(tone[2] * k + vein * 10 - rot * 40)],
      ro: 0.7 - rot * 0.3,
    };
  }, 2.5);
}

export function gunmetal(seed = 101, tint = [44, 46, 50], size = 256) {
  const f = new Fbm(seed, 8, 5);
  const r = rng(seed);
  const scr = new Float32Array(size * size);
  for (let s = 0; s < 60; s++) {
    let x = r() * size, y = r() * size; const a = r() * Math.PI, l = 10 + r() * 40;
    for (let i = 0; i < l; i++) { x += Math.cos(a); y += Math.sin(a); scr[((Math.round(y) + size) % size) * size + ((Math.round(x) + size) % size)] = 1; }
  }
  return pbr(size, (u, v, x, y, i) => {
    const n = f.sample(u, v);
    const k = 0.85 + n * 0.3 + scr[i] * 0.8;
    return { h: n * 0.2 - scr[i] * 0.2, c: tint.map((t) => clamp(t * k)), ro: 0.35 + n * 0.2 - scr[i] * 0.15 };
  }, 1.5);
}

export function chainLink(size = 256) {
  const c = canvas(size); const x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  x.strokeStyle = 'rgba(170,175,170,1)'; x.lineWidth = 2.2;
  const s = size / 8;
  for (let i = -8; i < 16; i++) {
    x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s + size, size); x.stroke();
    x.beginPath(); x.moveTo(i * s + size, 0); x.lineTo(i * s, size); x.stroke();
  }
  const t = toTexture(c, true);
  return t;
}

/** Pack-a-Punch / Aether Forge camo: circuit traces + lava cells. Animated via offset. */
export function aetherCamo(size = 256) {
  const c = canvas(size); const x = c.getContext('2d');
  const r = rng(777);
  x.fillStyle = '#12051c'; x.fillRect(0, 0, size, size);
  const f = new Fbm(778, 4, 4);
  const img = x.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const n = f.sample(u, v);
    if (n > 0.6) { const k = (n - 0.6) * 5; img.data[i * 4] = clamp(30 + 225 * k); img.data[i * 4 + 1] = clamp(10 + 100 * k * k); img.data[i * 4 + 2] = clamp(40 + 20 * k); }
  }
  x.putImageData(img, 0, 0);
  x.lineCap = 'round';
  for (let t = 0; t < 26; t++) {
    let px = Math.floor(r() * 16) * (size / 16), py = Math.floor(r() * 16) * (size / 16);
    x.strokeStyle = r() < 0.5 ? '#ff3cf0' : '#3cf0ff'; x.lineWidth = 2; x.shadowColor = x.strokeStyle; x.shadowBlur = 6;
    x.beginPath(); x.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      if (r() < 0.5) px += (r() < 0.5 ? -1 : 1) * (size / 16) * (1 + Math.floor(r() * 3));
      else py += (r() < 0.5 ? -1 : 1) * (size / 16) * (1 + Math.floor(r() * 3));
      x.lineTo(px, py);
    }
    x.stroke();
    x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(px, py, 3, 0, Math.PI * 2); x.fill();
  }
  const tex = toTexture(c, true);
  return tex;
}

/** Window-grid emissive texture for distant skyline buildings. */
export function windowsTex(seed = 5, size = 256) {
  const c = canvas(size); const x = c.getContext('2d');
  const r = rng(seed);
  x.fillStyle = '#07090b'; x.fillRect(0, 0, size, size);
  const cols = 8, rows = 16;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const lit = r();
    if (lit > 0.88) x.fillStyle = `rgb(${200 + r() * 55},${150 + r() * 60},${80 + r() * 40})`;
    else if (lit > 0.8) x.fillStyle = '#3d5a6a';
    else x.fillStyle = '#0d1114';
    x.fillRect(i * (size / cols) + 4, j * (size / rows) + 3, size / cols - 8, size / rows - 6);
  }
  return toTexture(c, true);
}

/** Simple canvas → texture helper for signs, chalk, labels. */
export function drawTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Soft round sprite for particles. */
export function dotTexture(size = 64) {
  return drawTexture(size, size, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  }, false);
}

export function smokeTexture(size = 128) {
  const f = new Fbm(99, 4, 5);
  return drawTexture(size, size, (x, w) => {
    const img = x.createImageData(w, w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const dx = i / w - 0.5, dy = j / w - 0.5;
      const d = Math.sqrt(dx * dx + dy * dy) * 2;
      const n = f.sample(i / w, j / w);
      const a = Math.max(0, 1 - d) * (0.4 + n * 0.8);
      const o = (j * w + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = clamp(a * 255);
    }
    x.putImageData(img, 0, 0);
  }, false);
}

/** Build the whole material texture library once. */
export function buildTextureLibrary() {
  const T = {
    concrete: concrete(11),
    concreteDark: concrete(13, [0.8, 0.82, 0.85]),
    roof: concrete(17, [1.05, 1.03, 0.98]),
    bunkerFloor: bunkerFloor(),
    brick: brick(),
    metal: corrugated(),
    tiles: tiles(),
    asphalt: asphalt(),
    wood: wood(),
    plate: diamondPlate(),
    skin: skin(91, [118, 132, 106]),
    skinPale: skin(93, [150, 140, 130]),
    clothDark: cloth(81, [55, 52, 48]),
    clothBlue: cloth(83, [45, 55, 75]),
    hazmat: cloth(85, [190, 170, 40]),
    gunmetal: gunmetal(),
    polymer: gunmetal(103, [28, 28, 30]),
    fence: chainLink(),
    camo: aetherCamo(),
    windows: windowsTex(),
    dot: dotTexture(),
    smoke: smokeTexture(),
  };
  return T;
}
