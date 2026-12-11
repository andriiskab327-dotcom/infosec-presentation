/* =========================================================
   3D-сцена: одна хмара світлових частинок, що перетікає
   між формами під кожен слайд.  Three.js r128 (локально).
   ========================================================= */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const Scene = (window.Scene = { ok: false });

  const small = Math.min(innerWidth, innerHeight) < 700;
  // Кількість частинок під потужність пристрою
  const cores = navigator.hardwareConcurrency || 4;
  const N = small ? 6000 : cores <= 4 ? 8000 : 12000;
  // Випадкова перестановка: будь-яка «перша частина» масиву — рівномірна вибірка форми
  const PERM = new Uint32Array(N);
  for (let i = 0; i < N; i++) PERM[i] = i;
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; }

  /* ---------- Випадкові помічники ---------- */
  const R = Math.random;
  const rr = (a, b) => a + (b - a) * R();
  const ri = (n) => Math.floor(R() * n);
  const g = () => (R() + R() + R() + R() - 2) / 2; // дзвін ~[-1,1]
  const onSphere = (r) => { const u = R() * 2 - 1, t = R() * TAU, s = Math.sqrt(1 - u * u); return [r * s * Math.cos(t), r * u, r * s * Math.sin(t)]; };
  const inSphere = (r) => onSphere(r * Math.cbrt(R()));
  const jit = (p, j) => [p[0] + g() * j, p[1] + g() * j, p[2] + g() * j];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const dust = (r0, r1) => () => onSphere(rr(r0, r1));
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function build(parts) {
    const out = new Float32Array(N * 3);
    let tw = 0; parts.forEach((p) => (tw += p[0]));
    let i = 0;
    for (let k = 0; k < parts.length; k++) {
      const cnt = k === parts.length - 1 ? N - i : Math.round((N * parts[k][0]) / tw);
      const fn = parts[k][1];
      for (let c = 0; c < cnt && i < N; c++, i++) {
        const v = fn(), q = PERM[i] * 3;
        out[q] = v[0]; out[q + 1] = v[1]; out[q + 2] = v[2];
      }
    }
    return out;
  }

  /* =========================================================
     ФОРМИ
     ========================================================= */
  const SH = {};

  /* --- Щит із замковою щілиною --- */
  function shieldSamplers(s, oy) {
    s = s || 1; oy = oy || 0;
    const W = 1.6, yT = 1.62, yB = -2.15;
    const top = (x) => yT + 0.2 * (1 - (x / W) * (x / W));
    const half = (y) => { const t = (top(0) - y) / (top(0) - yB); if (t < 0 || t > 1) return 0; const u = t < 0.36 ? 0 : (t - 0.36) / 0.64; return W * (1 - Math.pow(u, 1.85)); };
    const key = (x, y) => x * x + (y - 0.42) * (y - 0.42) < 0.34 * 0.34 || (y < 0.25 && y > -0.78 && Math.abs(x) < 0.13 + (0.25 - y) * 0.1);
    const zb = (x, y) => 0.42 * (1 - (x / W) * (x / W)) * (0.75 + (0.25 * (y - yB)) / (top(0) - yB)) - 0.15;
    const T = (x, y, z) => [x * s, y * s + oy, z * s];
    const rim = (k, dy) => () => {
      let x, y;
      if (R() < 0.28) { x = rr(-W, W); y = top(x); } else { y = rr(yB, yT); x = (R() < 0.5 ? -1 : 1) * half(y); }
      x *= k; y = y * k + dy;
      return T(x + g() * 0.012, y + g() * 0.012, zb(x, y) + g() * 0.015);
    };
    const fill = () => {
      for (;;) {
        const x = rr(-W, W), y = rr(yB, top(0));
        if (Math.abs(x) < half(y) * 0.97 && y < top(x) - 0.03 && !key(x, y)) return T(x, y, zb(x, y) + g() * 0.05);
      }
    };
    const keyRim = () => {
      const r = R();
      if (r < 0.6) {
        let a; do { a = R() * TAU; } while (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) + Math.PI / 2) < 0.45);
        const x = 0.34 * Math.cos(a), y = 0.42 + 0.34 * Math.sin(a); return T(x, y, zb(x, y) + 0.03);
      }
      if (r < 0.92) { const y = rr(-0.78, 0.113), sg = R() < 0.5 ? -1 : 1, x = sg * (0.13 + (0.25 - y) * 0.1); return T(x, y, zb(x, y) + 0.03); }
      const x = rr(-0.233, 0.233), y = -0.78; return T(x, y, zb(x, y) + 0.03);
    };
    return { fill, rim: rim(1, 0), rim2: rim(0.86, -0.12), keyRim };
  }
  SH.shield = () => {
    const s = shieldSamplers(1, 0.12);
    return { pos: build([[0.42, s.fill], [0.24, s.rim], [0.12, s.rim2], [0.1, s.keyRim], [0.12, dust(2.4, 3.8)]]) };
  };

  /* --- Робоче місце: монітор + клавіатура --- */
  SH.monitor = () => {
    const sw = 1.75, sh = 1.08, cy = 0.55;
    const rp = (w, h) => { const d = R() * (4 * w + 4 * h); if (d < 2 * w) return [-w + d, h]; if (d < 4 * w) return [-w + d - 2 * w, -h]; if (d < 4 * w + 2 * h) return [-w, -h + d - 4 * w]; return [w, -h + d - 4 * w - 2 * h]; };
    const bez = () => { const p = rp(sw, sh); return [p[0] + g() * 0.01, p[1] + cy + g() * 0.01, g() * 0.02]; };
    const bez2 = () => { const p = rp(sw - 0.1, sh - 0.1); return [p[0], p[1] + cy, 0.03]; };
    const rows = []; let ind = 0;
    for (let k = 0; k < 15; k++) {
      ind = Math.max(0, Math.min(4, ind + (R() < 0.35 ? 1 : R() < 0.5 ? -1 : 0)));
      rows.push(R() < 0.12 ? null : [-sw + 0.32 + ind * 0.22, rr(0.35, 1.7)]);
    }
    const code = () => {
      let k, row; do { k = ri(rows.length); row = rows[k]; } while (!row);
      const x = Math.min(row[0] + R() * row[1], sw - 0.22);
      return [x, cy + sh - 0.27 - k * 0.128 + g() * 0.01, 0.05 + g() * 0.01];
    };
    const scan = () => [rr(-sw + 0.12, sw - 0.12), cy - sh + 0.12 + (ri(30) / 29) * (2 * sh - 0.24), -0.03];
    const neck = () => [rr(-0.14, 0.14), rr(-0.95, cy - sh), -0.25 + rr(-0.06, 0.06)];
    const base = () => { const a = R() * TAU, r = Math.sqrt(R()); return [Math.cos(a) * r * 0.85, -0.97 + g() * 0.01, -0.25 + Math.sin(a) * r * 0.38]; };
    const kb = () => {
      const cols = 14, rws = 4, kw = 3.1 / cols, kh = 0.9 / rws;
      const c = ri(cols), r = ri(rws), p = rp(kw * 0.38, kh * 0.36);
      const zz = 0.55 + kh * (r + 0.5) + p[1];
      return [-1.55 + kw * (c + 0.5) + p[0], -1.32 - (zz - 0.55) * 0.12, zz];
    };
    return { pos: build([[0.2, bez], [0.1, bez2], [0.2, code], [0.1, scan], [0.06, neck], [0.08, base], [0.16, kb], [0.1, dust(2.5, 3.8)]]) };
  };

  /* --- Блискавка --- */
  SH.bolt = () => {
    const P = [[0.25, 2.15], [-1.15, -0.05], [-0.12, -0.05], [-0.55, -2.15], [1.15, 0.35], [0.12, 0.35], [0.85, 2.15]];
    const inside = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const fill = () => { for (;;) { const x = rr(-1.2, 1.2), y = rr(-2.2, 2.2); if (inside(x, y)) return [x, y, rr(-0.18, 0.18)]; } };
    const lens = []; let L = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); lens.push(l); L += l; }
    const edge = (z) => () => { let d = R() * L, i = 0; while (d > lens[i]) { d -= lens[i]; i++; } const a = P[i], b = P[(i + 1) % P.length], t = d / lens[i]; return [a[0] + (b[0] - a[0]) * t + g() * 0.01, a[1] + (b[1] - a[1]) * t + g() * 0.01, z]; };
    const e0 = edge(0);
    const sparks = () => { const s = e0(); const a = R() * TAU, len = Math.pow(R(), 2) * 1.2; return [s[0] + Math.cos(a) * len, s[1] + Math.sin(a) * len, g() * 0.5 * len]; };
    return { pos: build([[0.38, fill], [0.22, edge(0.2)], [0.14, edge(-0.2)], [0.14, sparks], [0.12, dust(2.5, 3.8)]]) };
  };

  /* --- Тріада КЦД --- */
  SH.triad = () => {
    const r = 1.85;
    const V = [0, 1, 2].map((k) => { const a = Math.PI / 2 + (k * TAU) / 3; return [Math.cos(a) * r, Math.sin(a) * r - 0.15, 0]; });
    const node = () => add(V[ri(3)], onSphere(0.42));
    const halo = () => { const v = V[ri(3)], a = R() * TAU; return add(v, [Math.cos(a) * 0.68, Math.sin(a) * 0.2, Math.sin(a) * 0.64]); };
    const edges = () => { const k = ri(3); return jit(mix3(V[k], V[(k + 1) % 3], rr(0.14, 0.86)), 0.025); };
    const inner = () => { const k = ri(3); const a = V[k].map((c) => c * 0.42), b = V[(k + 1) % 3].map((c) => c * 0.42); return mix3(a, b, Math.floor(R() * 14) / 14 + R() * 0.035); };
    const spokes = () => { const k = ri(3); return mix3([0, -0.15, 0], V[k], rr(0.1, 0.75)); };
    const core = () => add([0, -0.15, 0], inSphere(0.2));
    return {
      pos: build([[0.32, node], [0.09, halo], [0.28, edges], [0.07, inner], [0.04, spokes], [0.05, core], [0.15, dust(2.5, 3.9)]]),
      anchors: V.map((v) => [v[0], v[1] + (v[1] > 0 ? 0.72 : -0.74), 0]),
    };
  };

  /* --- Замок --- */
  SH.lock = () => {
    const bx = 1.3, byT = 0.15, byB = -1.85, bz = 0.42, oy = 0.12;
    const inKey = (x, y) => x * x + (y + 0.72) * (y + 0.72) < 0.24 * 0.24 || (y < -0.72 && y > -1.32 && Math.abs(x) < 0.09);
    const face = () => {
      const ax = 2 * bx, ay = byT - byB, az = 2 * bz, A1 = ax * ay, A2 = ay * az, A3 = ax * az;
      for (;;) {
        let r = R() * 2 * (A1 + A2 + A3);
        const x = rr(-bx, bx), y = rr(byB, byT), z = rr(-bz, bz);
        if (r < 2 * A1) { if (r < A1 && inKey(x, y)) continue; return [x, y + oy, r < A1 ? bz : -bz]; }
        r -= 2 * A1; if (r < 2 * A2) return [r < A2 ? bx : -bx, y + oy, z];
        r -= 2 * A2; return [x, (r < A3 ? byT : byB) + oy, z];
      }
    };
    const edges = () => {
      const e = ri(12), sx = [-bx, bx], sy = [byB, byT], sz = [-bz, bz];
      let p;
      if (e < 4) p = [rr(-bx, bx), sy[e & 1], sz[e >> 1]];
      else if (e < 8) p = [sx[e & 1], rr(byB, byT), sz[(e >> 1) & 1]];
      else p = [sx[e & 1], sy[(e >> 1) & 1], rr(-bz, bz)];
      return jit([p[0], p[1] + oy, p[2]], 0.008);
    };
    const shackle = () => {
      const R0 = 0.82, tr = 0.16, legL = 0.6, arcL = Math.PI * R0, tot = 2 * legL + arcL;
      let d = R() * tot, c, tan;
      if (d < legL) { c = [-R0, byT + d, 0]; tan = [0, 1, 0]; }
      else if (d < legL + arcL) { const a = Math.PI - (d - legL) / R0; c = [Math.cos(a) * R0, byT + legL + Math.sin(a) * R0, 0]; tan = [-Math.sin(a), Math.cos(a), 0]; }
      else { c = [R0, byT + legL - (d - legL - arcL), 0]; tan = [0, -1, 0]; }
      const n1 = [tan[1], -tan[0], 0], b = R() * TAU;
      return [c[0] + n1[0] * Math.cos(b) * tr, c[1] + n1[1] * Math.cos(b) * tr + oy, Math.sin(b) * tr];
    };
    const keyh = () => {
      if (R() < 0.62) { let a; do { a = R() * TAU; } while (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) + Math.PI / 2) < 0.38); return [Math.cos(a) * 0.24, -0.72 + Math.sin(a) * 0.24 + oy, bz + 0.01]; }
      if (R() < 0.85) return [(R() < 0.5 ? -1 : 1) * 0.09, rr(-1.32, -0.95) + oy, bz + 0.01];
      return [rr(-0.09, 0.09), -1.32 + oy, bz + 0.01];
    };
    const glow = () => add([0, -0.9 + oy, bz + 0.05], inSphere(0.32));
    return { pos: build([[0.36, face], [0.16, edges], [0.24, shackle], [0.08, keyh], [0.03, glow], [0.13, dust(2.5, 3.9)]]) };
  };

  /* --- Глобус із мережею атак --- */
  SH.globe = () => {
    const r = 1.85;
    const land = (p) => { const x = p[0] / r, y = p[1] / r, z = p[2] / r; return Math.sin(x * 3.1 + 1.7) * Math.sin(y * 2.6 + 0.4) * Math.cos(z * 3.4 - 0.6) + 0.55 * Math.sin(x * 6.3 + y * 4.1) * Math.cos(z * 5.7 + 2.1) + 0.3 * Math.sin((x + z) * 9.1 + y * 3.3); };
    const surf = () => { for (;;) { const p = onSphere(r); if (land(p) > 0.15 || R() < 0.1) return p; } };
    const grid = () => {
      const rr2 = r * 1.01;
      if (R() < 0.5) { const lat = (ri(9) - 4) * 0.33, a = R() * TAU, cr = Math.cos(lat) * rr2; return [Math.cos(a) * cr, Math.sin(lat) * rr2, Math.sin(a) * cr]; }
      const lon = (ri(12) / 12) * TAU, lat = rr(-1.45, 1.45);
      return [Math.cos(lat) * Math.cos(lon) * rr2, Math.sin(lat) * rr2, Math.cos(lat) * Math.sin(lon) * rr2];
    };
    const named = [norm([-0.55, 0.45, 0.7]), norm([0.62, 0.12, 0.78]), norm([-0.05, -0.62, 0.78])];
    const arcs = [[named[0], named[1], Math.acos(named[0][0] * named[1][0] + named[0][1] * named[1][1] + named[0][2] * named[1][2])], [named[2], named[1], Math.acos(named[2][0] * named[1][0] + named[2][1] * named[1][1] + named[2][2] * named[1][2])]];
    while (arcs.length < 16) {
      const a = norm(onSphere(1)), b = norm(onSphere(1));
      const d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      if (d > 0.6 && d < 2.4) arcs.push([a, b, d]);
    }
    const arc = () => {
      const [a, b, d] = arcs[ri(arcs.length)], t = R(), s = Math.sin(d);
      const w1 = Math.sin((1 - t) * d) / s, w2 = Math.sin(t * d) / s;
      const h = r * (1 + 0.34 * Math.sin(Math.PI * t) * (d / Math.PI + 0.3));
      return jit([(a[0] * w1 + b[0] * w2) * h, (a[1] * w1 + b[1] * w2) * h, (a[2] * w1 + b[2] * w2) * h], 0.006);
    };
    const nodes = () => { const A = arcs[ri(arcs.length)], e = R() < 0.5 ? A[0] : A[1]; return add(e.map((c) => c * r), inSphere(0.07)); };
    const hubs = () => add(named[ri(3)].map((c) => c * r), onSphere(rr(0.03, 0.17)));
    const hot = () => { const A = arcs[ri(2)], t = R(), d = A[2], sn = Math.sin(d), w1 = Math.sin((1 - t) * d) / sn, w2 = Math.sin(t * d) / sn, h = r * (1 + 0.34 * Math.sin(Math.PI * t) * (d / Math.PI + 0.3)); return jit([(A[0][0] * w1 + A[1][0] * w2) * h, (A[0][1] * w1 + A[1][1] * w2) * h, (A[0][2] * w1 + A[1][2] * w2) * h], 0.012); };
    return {
      pos: build([[0.36, surf], [0.14, grid], [0.14, arc], [0.08, hot], [0.04, nodes], [0.08, hubs], [0.16, dust(2.6, 4)]]),
      anchors: named.map((n) => [n[0] * r, n[1] * r + 0.42, n[2] * r]),
    };
  };

  /* --- «Атом»: три джерела загроз на орбітах --- */
  SH.atom = () => {
    const orb = [{ tilt: 0, ph: 0.6 }, { tilt: Math.PI / 3, ph: 2.7 }, { tilt: (2 * Math.PI) / 3, ph: 4.0 }];
    const pt = (o, a) => { const x = Math.cos(a) * 2.05, y = Math.sin(a) * 0.72, c = Math.cos(o.tilt), s = Math.sin(o.tilt); return [x * c - y * s, x * s + y * c, Math.sin(a) * 0.9]; };
    const ring = () => jit(pt(orb[ri(3)], R() * TAU), 0.012);
    const core = () => onSphere(Math.pow(R(), 0.4) * 0.5);
    const bodies = () => { const o = orb[ri(3)]; return add(pt(o, o.ph), onSphere(rr(0.04, 0.24))); };
    const coreRings = () => { const a = R() * TAU, rad = rr(0.64, 0.68); return R() < 0.5 ? [Math.cos(a) * rad, g() * 0.01, Math.sin(a) * rad] : [Math.cos(a) * rad, Math.sin(a) * rad * 0.42, Math.sin(a) * rad * 0.9]; };
    return {
      pos: build([[0.36, ring], [0.15, core], [0.17, bodies], [0.12, coreRings], [0.2, dust(2.5, 4)]]),
      anchors: orb.map((o) => { const c = pt(o, o.ph); return [c[0], c[1] + 0.58, c[2]]; }),
    };
  };

  /* --- Шлях реалізації загрози: 4 вузли --- */
  SH.path = () => {
    const P = (s) => [-2.3 + 4.6 * s, 0.75 * Math.sin(s * TAU * 0.85 + 0.4), 0.9 * Math.cos(s * TAU * 0.6)];
    const S = [0.04, 0.35, 0.65, 0.96];
    const tube = () => jit(P(R()), 0.035);
    const flow = () => add(P(R()), onSphere(rr(0.08, 0.22)));
    const nodes = () => add(P(S[ri(4)]), onSphere(0.3));
    const rings = () => { const p = P(S[ri(4)]), a = R() * TAU; return [p[0] + Math.cos(a) * 0.52, p[1] + Math.sin(a) * 0.52, p[2]]; };
    const cores = () => add(P(S[ri(4)]), inSphere(0.12));
    return {
      pos: build([[0.28, tube], [0.14, flow], [0.22, nodes], [0.12, rings], [0.06, cores], [0.18, dust(2.6, 4)]]),
      anchors: S.map((s) => { const p = P(s); return [p[0], p[1] + 0.98, p[2]]; }),
    };
  };

  /* --- Вир: канали проникнення --- */
  SH.vortex = () => {
    const yT = 2.0, yB = -2.2;
    const rad = (u) => 0.1 + 1.95 * Math.pow(1 - u, 1.7);
    const arms = () => { const u = Math.pow(R(), 0.8), arm = ri(6), th = (arm * TAU) / 6 + u * 9.5 + g() * 0.12, r = rad(u) * (1 + g() * 0.05); return [Math.cos(th) * r, yT - (yT - yB) * u, Math.sin(th) * r]; };
    const rings = () => { const u = ri(7) / 7 + 0.04, th = R() * TAU, r = rad(u); return [Math.cos(th) * r, yT - (yT - yB) * u, Math.sin(th) * r]; };
    const core = () => [g() * 0.08, rr(yB - 0.2, yB + 1.2), g() * 0.08];
    const fall = () => { const th = R() * TAU, r = rr(2.1, 3.3); return [Math.cos(th) * r, yT + rr(-0.2, 0.5) + (r - 2) * 0.3, Math.sin(th) * r]; };
    return { pos: build([[0.5, arms], [0.18, rings], [0.08, core], [0.12, fall], [0.12, dust(2.6, 4)]]) };
  };

  /* --- Сфери захисту навколо ядра --- */
  SH.shells = () => {
    const core = () => jit(onSphere(0.42), 0.03);
    const s2 = () => {
      const r = 1.05;
      if (R() < 0.5) { const lat = (ri(7) - 3) * 0.4, a = R() * TAU; return [Math.cos(a) * Math.cos(lat) * r, Math.sin(lat) * r, Math.sin(a) * Math.cos(lat) * r]; }
      const lon = (ri(10) / 10) * Math.PI, t = R() * TAU; return [Math.cos(t) * Math.cos(lon) * r, Math.sin(t) * r, Math.cos(t) * Math.sin(lon) * r];
    };
    const s3 = () => { for (;;) { const p = onSphere(1.62); if (Math.sin(p[0] * 4) * Math.sin(p[1] * 4) * Math.sin(p[2] * 4) > 0.05) return p; } };
    const s4 = () => {
      const k = ri(3), a = R() * TAU, r = 2.15; let p = [Math.cos(a) * r, 0, Math.sin(a) * r];
      const an = [0.35, 1.2, -0.9][k], c = Math.cos(an), s = Math.sin(an); p = [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
      const an2 = [0, 0.8, -0.6][k], c2 = Math.cos(an2), s2_ = Math.sin(an2);
      return jit([p[0] * c2 - p[1] * s2_, p[0] * s2_ + p[1] * c2, p[2]], 0.012);
    };
    return { pos: build([[0.12, core], [0.26, s2], [0.3, s3], [0.18, s4], [0.14, dust(2.6, 4)]]), anchors: [[0, 0.68, 0], [0, 2.3, 0]] };
  };

  /* --- Решітка класифікації --- */
  SH.lattice = () => {
    const n = 5, sp = 0.8, co = (k) => (k - (n - 1) / 2) * sp;
    const nodes = () => jit([co(ri(n)), co(ri(n)), co(ri(n))], 0.045);
    const edges = () => { const ax = ri(3), a = [co(ri(n)), co(ri(n)), co(ri(n))]; a[ax] = rr(co(0), co(n - 1)); return jit(a, 0.008); };
    const center = () => inSphere(0.28);
    return { pos: build([[0.24, nodes], [0.56, edges], [0.04, center], [0.16, dust(2.7, 4)]]) };
  };

  /* --- Вірус --- */
  SH.virus = () => {
    const K = 42, dirs = [];
    for (let k = 0; k < K; k++) { const y = 1 - (2 * (k + 0.5)) / K, r = Math.sqrt(1 - y * y), th = k * 2.39996; dirs.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
    const body = () => jit(onSphere(1.12), 0.03);
    const stalk = () => { const d = dirs[ri(K)], t = rr(1.12, 1.78); return jit(d.map((c) => c * t), 0.02); };
    const tip = () => add(dirs[ri(K)].map((c) => c * 1.88), onSphere(rr(0.05, 0.13)));
    const inner = () => inSphere(0.8);
    return { pos: build([[0.36, body], [0.18, stalk], [0.22, tip], [0.08, inner], [0.16, dust(2.6, 4)]]), anchors: [[0, 2.35, 0]] };
  };

  /* --- 5 рівнів захисту --- */
  SH.layers = () => {
    const L = 5, ys = (k) => 1.6 - k * 0.8, R0 = 1.75;
    const rim = () => { const a = R() * TAU; return jit([Math.cos(a) * R0, ys(ri(L)), Math.sin(a) * R0], 0.01); };
    const fill = () => { for (;;) { const x = Math.round(rr(-R0, R0) / 0.16) * 0.16, z = Math.round(rr(-R0, R0) / 0.16) * 0.16; if (x * x + z * z < R0 * R0 * 0.9) return [x + g() * 0.008, ys(ri(L)), z + g() * 0.008]; } };
    const axis = () => [g() * 0.03, rr(-1.9, 1.9), g() * 0.03];
    const pillars = () => { const a = ri(6) * (TAU / 6) + 0.3; return [Math.cos(a) * R0, rr(-1.6, 1.6), Math.sin(a) * R0]; };
    return {
      pos: build([[0.3, rim], [0.42, fill], [0.04, axis], [0.04, pillars], [0.2, dust(2.7, 4)]]),
      anchors: [0, 1, 2, 3, 4].map((k) => [R0 + 0.42, ys(k), 0]),
    };
  };

  /* --- Радар-антена з хвилями --- */
  SH.radar = () => {
    const Rd = 1.5, f = 1.1, dz = (r) => (r * r) / (4 * f);
    const w = norm([-0.82, 0.38, 0.42]), u = norm(cross([0, 1, 0], w)), v = cross(w, u);
    const C = [0.25, 0.35, 0];
    const L = (x, y, z) => [C[0] + x * u[0] + y * v[0] + z * w[0], C[1] + x * u[1] + y * v[1] + z * w[1], C[2] + x * u[2] + y * v[2] + z * w[2]];
    const dish = () => {
      let a = R() * TAU, r;
      const m = R();
      if (m < 0.45) r = Math.sqrt(R()) * Rd;
      else if (m < 0.8) r = ((1 + ri(7)) / 7) * Rd;
      else { a = (ri(16) / 16) * TAU; r = R() * Rd; }
      return L(Math.cos(a) * r, Math.sin(a) * r, dz(r));
    };
    const rim = () => { const a = R() * TAU; return jit(L(Math.cos(a) * Rd, Math.sin(a) * Rd, dz(Rd)), 0.015); };
    const feed = () => { const a = (ri(3) * TAU) / 3 + 0.5; return jit(mix3(L(Math.cos(a) * Rd, Math.sin(a) * Rd, dz(Rd)), L(0, 0, f), R()), 0.01); };
    const head = () => add(L(0, 0, f), onSphere(rr(0.04, 0.14)));
    const back = L(0, 0, -0.1);
    const mount = () => {
      const m = R();
      if (m < 0.4) return jit(mix3(back, [C[0], -1.7, 0], R()), 0.03);
      const k = ri(3), a = (k * TAU) / 3 + 0.4, foot = [C[0] + Math.cos(a) * 0.95, -2.1, Math.sin(a) * 0.95];
      return jit(mix3([C[0], -1.5, 0], foot, R()), 0.015);
    };
    const waves = () => {
      const d = [0.8, 1.3, 1.8, 2.3][ri(4)], th = Math.pow(R(), 0.5) * 0.55, ps = R() * TAU;
      const dir = [Math.cos(th), Math.sin(th) * Math.cos(ps), Math.sin(th) * Math.sin(ps)];
      return jit(L(dir[1] * d, dir[2] * d, f + dir[0] * d), 0.01);
    };
    return { pos: build([[0.34, dish], [0.1, rim], [0.06, feed], [0.04, head], [0.09, mount], [0.25, waves], [0.12, dust(2.6, 4)]]) };
  };

  /* --- Звукова хвиля (акустичний канал) --- */
  SH.wave = () => {
    const rows = 34, X = 2.5, Z = 1.6;
    const h = (x, z) => { const r = Math.hypot(x, z); return 0.55 * Math.sin(r * 3.6) * Math.exp(-r * 0.55) + 0.12 * Math.sin(x * 2.1); };
    const lines = () => { const z = -Z + (2 * Z * ri(rows)) / (rows - 1), x = rr(-X, X); return [x, h(x, z) - 0.25, z]; };
    const src = () => add([0, 0.75, 0], onSphere(rr(0.05, 0.2)));
    const beam = () => [g() * 0.02, rr(0.3, 0.75), g() * 0.02];
    const bars = [];
    for (let k = 0; k < 26; k++) bars.push([-X + (2 * X * (k + 0.5)) / 26, 0.25 + Math.abs(Math.sin(k * 1.7) * Math.cos(k * 0.6)) * 1.5]);
    const eq = () => { const b = bars[ri(bars.length)]; return [b[0] + g() * 0.015, -0.1 + R() * b[1], -Z - 0.45]; };
    return { pos: build([[0.66, lines], [0.05, src], [0.02, beam], [0.12, eq], [0.15, dust(2.7, 4)]]) };
  };

  /* --- Подвійна спіраль коду --- */
  SH.helix = () => {
    const H = 2.2, r = 0.95, k = 1.55;
    const strand = () => { const y = rr(-H, H), th = y * k + ri(2) * Math.PI; return jit([Math.cos(th) * r, y, Math.sin(th) * r], 0.04); };
    const rungs = () => { const n = 28, y = -H + ((ri(n) + 0.5) * 2 * H) / n, th = y * k, a = [Math.cos(th) * r, y, Math.sin(th) * r], b = [-a[0], y, -a[2]]; return mix3(a, b, Math.floor(R() * 8) / 8 + R() * 0.07); };
    const rain = () => {
      for (;;) {
        const c = ri(22), th = (c * TAU) / 22 + 0.3, rad = 2.05 + (c % 3) * 0.25, y = Math.round(rr(-2.4, 2.4) / 0.16) * 0.16;
        const f = (y * 0.25 + c * 0.37) % 1;
        if ((f + 1) % 1 < 0.6) return [Math.cos(th) * rad, y + g() * 0.01, Math.sin(th) * rad];
      }
    };
    return { pos: build([[0.34, strand], [0.22, rungs], [0.3, rain], [0.14, dust(2.8, 4)]]) };
  };

  /* --- Купол-захист із щитом усередині --- */
  SH.dome = () => {
    const ico = new THREE.IcosahedronGeometry(2.05, 2);
    const pa = ico.attributes.position.array, T = pa.length / 9;
    ico.dispose();
    const edge = () => { const t = ri(T), e = ri(3), a = t * 9 + e * 3, b = t * 9 + ((e + 1) % 3) * 3, q = R(); return [pa[a] + (pa[b] - pa[a]) * q, pa[a + 1] + (pa[b + 1] - pa[a + 1]) * q, pa[a + 2] + (pa[b + 2] - pa[a + 2]) * q]; };
    const verts = () => { const t = ri(T * 3); return add([pa[t * 3], pa[t * 3 + 1], pa[t * 3 + 2]], inSphere(0.06)); };
    const s = shieldSamplers(0.5, 0.05);
    return { pos: build([[0.4, edge], [0.08, verts], [0.18, s.fill], [0.1, s.rim], [0.06, s.keyRim], [0.18, dust(2.7, 4.2)]]), anchors: [[0, 2.42, 0]] };
  };


  /* --- Сервер, у який проникають канали (НСД) --- */
  const bez3 = (a, c1, c2, b, t) => { const u = 1 - t; return [0, 1, 2].map((k) => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k]); };
  function boxSurf(hx, hy, hz, c) {
    const A1 = hx * hy, A2 = hy * hz, A3 = hx * hz, tot = A1 + A2 + A3;
    return () => {
      const r = R() * tot, x = rr(-hx, hx), y = rr(-hy, hy), z = rr(-hz, hz), sg = R() < 0.5 ? -1 : 1;
      if (r < A1) return [c[0] + x, c[1] + y, c[2] + sg * hz];
      if (r < A1 + A2) return [c[0] + sg * hx, c[1] + y, c[2] + z];
      return [c[0] + x, c[1] + sg * hy, c[2] + z];
    };
  }
  function boxEdges(hx, hy, hz, c) {
    return () => {
      const e = ri(12), sx = [-hx, hx], sy = [-hy, hy], sz = [-hz, hz];
      let p;
      if (e < 4) p = [rr(-hx, hx), sy[e & 1], sz[e >> 1]];
      else if (e < 8) p = [sx[e & 1], rr(-hy, hy), sz[(e >> 1) & 1]];
      else p = [sx[e & 1], sy[(e >> 1) & 1], rr(-hz, hz)];
      return jit([p[0] + c[0], p[1] + c[1], p[2] + c[2]], 0.006);
    };
  }
  SH.intrude = () => {
    const C = [0.35, 0, 0], hx = 0.55, hy = 1.0, hz = 0.5;
    const slots = () => { const k = ri(9), y = -0.8 + k * 0.2; return [C[0] + rr(-0.42, 0.3), y + g() * 0.008, hz + 0.01]; };
    const leds = () => add([C[0] + 0.4, -0.8 + ri(9) * 0.2, hz + 0.02], inSphere(0.035));
    const S = [[-2.2, 1.5, 0.3], [-2.5, 0.0, 0.5], [-2.2, -1.5, 0.2], [0.9, 2.15, 0.1], [1.0, -2.15, 0.2]];
    const T = S.map((s) => (Math.abs(s[0]) > 1.5 ? [C[0] - hx, s[1] * 0.35, 0.1] : [C[0] + s[0] * 0.2, Math.sign(s[1]) * hy, 0.1]));
    const curves = S.map((s, k) => {
      const t = T[k], horiz = Math.abs(s[0]) > 1.5;
      return horiz ? [s, [s[0] * 0.45, s[1], s[2]], [t[0] - 0.6, t[1], t[2]], t] : [s, [s[0], s[1] * 0.5, s[2]], [t[0], t[1] + Math.sign(s[1]) * 0.5, t[2]], t];
    });
    const stream = () => { const c = curves[ri(5)]; return jit(bez3(c[0], c[1], c[2], c[3], R()), 0.025); };
    const packets = () => { const c = curves[ri(5)]; const t = Math.floor(R() * 7) / 7 + R() * 0.03 + 0.05; return add(bez3(c[0], c[1], c[2], c[3], Math.min(t, 1)), onSphere(rr(0.02, 0.07))); };
    const src = () => add(S[ri(5)], onSphere(rr(0.04, 0.16)));
    const ring = () => { const s = S[ri(5)], a = R() * TAU; return [s[0] + Math.cos(a) * 0.28, s[1] + Math.sin(a) * 0.28, s[2]]; };
    return {
      pos: build([[0.2, boxSurf(hx, hy, hz, C)], [0.1, boxEdges(hx, hy, hz, C)], [0.08, slots], [0.02, leds], [0.24, stream], [0.1, packets], [0.07, src], [0.05, ring], [0.14, dust(2.8, 4.2)]]),
      anchors: S.map((s) => [s[0], s[1] + (s[1] < -1 ? -0.42 : 0.42), s[2]]),
    };
  };

  /* --- Дерево класифікації загроз --- */
  SH.tree = () => {
    const Rt = [-1.9, 0, 0];
    const B = [0, 1, 2, 3, 4].map((k) => [-0.25, 1.6 - k * 0.8, 0]);
    const leafN = [2, 2, 2, 4, 3], leaves = [];
    B.forEach((b, k) => { for (let j = 0; j < leafN[k]; j++) leaves.push({ k, p: [1.55, b[1] + (j - (leafN[k] - 1) / 2) * 0.2, 0] }); });
    const sc = (a, b, t) => bez3(a, [a[0] + (b[0] - a[0]) * 0.5, a[1], a[2]], [b[0] - (b[0] - a[0]) * 0.5, b[1], b[2]], b, t);
    const trunk = () => jit(sc(Rt, B[ri(5)], R()), 0.012);
    const twig = () => { const l = leaves[ri(leaves.length)]; return jit(sc(B[l.k], l.p, R()), 0.008); };
    const root = () => add(Rt, onSphere(rr(0.05, 0.26)));
    const br = () => add(B[ri(5)], onSphere(rr(0.03, 0.16)));
    const lf = () => add(leaves[ri(leaves.length)].p, onSphere(rr(0.01, 0.075)));
    const halo = () => { const a = R() * TAU; return [Rt[0] + Math.cos(a) * 0.42, Rt[1] + Math.sin(a) * 0.42, 0]; };
    return {
      pos: build([[0.22, trunk], [0.2, twig], [0.1, root], [0.14, br], [0.12, lf], [0.06, halo], [0.16, dust(2.8, 4.2)]]),
      anchors: [[Rt[0], Rt[1] + 0.62, 0]].concat(B.map((b) => [b[0] + 0.05, b[1] + 0.3, 0])),
    };
  };

  /* --- Мікрофон і звукові хвилі (акустичний канал) --- */
  SH.mic = () => {
    const Cc = [0.5, 0.85, 0], r = 0.72;
    const grille = () => {
      if (R() < 0.5) { const lat = (ri(9) - 4) * 0.33, a = R() * TAU, cr = Math.cos(lat) * r; return [Cc[0] + Math.cos(a) * cr, Cc[1] + Math.sin(lat) * r, Math.sin(a) * cr]; }
      const lon = (ri(12) / 12) * TAU, lat = rr(-1.5, 1.5);
      return [Cc[0] + Math.cos(lat) * Math.cos(lon) * r, Cc[1] + Math.sin(lat) * r, Math.cos(lat) * Math.sin(lon) * r];
    };
    const shell = () => add(Cc, onSphere(r));
    const band = () => { const a = R() * TAU, y = Cc[1] - 0.5, rb = 0.54; return jit([Cc[0] + Math.cos(a) * rb, y, Math.sin(a) * rb], 0.015); };
    const body = () => { const y = rr(-1.25, 0.3), t = (0.3 - y) / 1.55, rad = 0.46 - t * 0.14, a = R() * TAU; return [Cc[0] + Math.cos(a) * rad, y, Math.sin(a) * rad]; };
    const stand = () => (R() < 0.45 ? [Cc[0] + g() * 0.03, rr(-1.95, -1.25), g() * 0.03] : (() => { const a = R() * TAU, q = Math.sqrt(R()) * 0.75; return [Cc[0] + Math.cos(a) * q, -1.97, Math.sin(a) * q * 0.6]; })());
    const waves = () => { const rad = [1.15, 1.55, 1.95, 2.35][ri(4)], a = rr(Math.PI * 0.78, Math.PI * 1.22); return jit([Cc[0] + Math.cos(a) * rad, Cc[1] + Math.sin(a) * rad, 0], 0.02); };
    return {
      pos: build([[0.2, grille], [0.08, shell], [0.05, band], [0.18, body], [0.09, stand], [0.26, waves], [0.14, dust(2.8, 4.2)]]),
      anchors: [[Cc[0] + 1.05, -0.45, 0], [Cc[0] - 2.25, Cc[1] + 1.05, 0]],
    };
  };

  /* --- Ноутбук зі шпигунським «оком» на екрані --- */
  SH.laptop = () => {
    const W = 1.55, tilt = 0.2, ys = -1.0, zh = -0.25;
    const scr = (x, v, dz) => [x, ys + v * Math.cos(tilt), zh - v * Math.sin(tilt) + (dz || 0)];
    const rp = (w, h) => { const d = R() * (4 * w + 4 * h); if (d < 2 * w) return [-w + d, h]; if (d < 4 * w) return [-w + d - 2 * w, -h]; if (d < 4 * w + 2 * h) return [-w, -h + d - 4 * w]; return [w, -h + d - 4 * w - 2 * h]; };
    const bezel = () => { const p = rp(W, 1.0); return scr(p[0], 1.0 + p[1], 0); };
    const bezel2 = () => { const p = rp(W - 0.1, 0.9); return scr(p[0], 1.0 + p[1], 0.01); };
    const almond = (ex) => 0.52 * (1 - (ex / 1.05) * (ex / 1.05));
    const eyeL = () => { const ex = rr(-1.05, 1.05); return scr(ex, 1.0 + (R() < 0.5 ? 1 : -1) * almond(ex), 0.03); };
    const iris = () => { const a = R() * TAU; return scr(Math.cos(a) * 0.38, 1.0 + Math.sin(a) * 0.38, 0.04); };
    const pupil = () => { const a = R() * TAU, q = Math.sqrt(R()) * 0.17; return scr(Math.cos(a) * q, 1.0 + Math.sin(a) * q, 0.05); };
    const base = () => { const p = rp(W, 0.85); return [p[0], ys - 0.02, zh + 0.85 + p[1]]; };
    const keys = () => { const c = ri(13), rw = ri(4), kw = 2.6 / 13; const q = rp(kw * 0.36, 0.08); return [-1.3 + kw * (c + 0.5) + q[0], ys - 0.02, zh + 0.25 + rw * 0.22 + q[1]]; };
    const pad = () => { const q = rp(0.42, 0.22); return [q[0], ys - 0.02, zh + 1.38 + q[1]]; };
    return {
      pos: build([[0.17, bezel], [0.07, bezel2], [0.16, eyeL], [0.1, iris], [0.07, pupil], [0.1, base], [0.12, keys], [0.04, pad], [0.17, dust(2.8, 4.2)]]),
      anchors: [scr(0, 2.38, 0)],
    };
  };

  /* --- Напис «ДЯКУЮ» --- */
  SH.text = () => {
    const W = 1800, H = 460, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    let fs = 300;
    const setF = () => (x.font = `600 ${fs}px Unbounded, "Arial Black", sans-serif`);
    setF();
    while (x.measureText('ДЯКУЮ').width > W * 0.94 && fs > 80) { fs -= 10; setF(); }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('ДЯКУЮ', W / 2, H / 2);
    const d = x.getImageData(0, 0, W, H).data, pts = [], edgePts = [];
    const A = (xx, yy) => d[(yy * W + xx) * 4 + 3];
    for (let yy = 2; yy < H - 2; yy += 2) for (let xx = 2; xx < W - 2; xx += 2) {
      if (A(xx, yy) > 128) {
        pts.push([xx, yy]);
        if (A(xx - 3, yy) < 128 || A(xx + 3, yy) < 128 || A(xx, yy - 3) < 128 || A(xx, yy + 3) < 128) edgePts.push([xx, yy]);
      }
    }
    if (!pts.length) pts.push([W / 2, H / 2]);
    if (!edgePts.length) edgePts.push(pts[0]);
    const sc = 8.4 / W;
    const glyph = () => { const p = pts[ri(pts.length)]; return [(p[0] - W / 2) * sc + g() * 0.012, -(p[1] - H / 2) * sc + g() * 0.012, g() * 0.09]; };
    const edge = () => { const p = edgePts[ri(edgePts.length)]; return [(p[0] - W / 2) * sc, -(p[1] - H / 2) * sc, g() * 0.03]; };
    const halo = () => { const p = pts[ri(pts.length)]; return add([(p[0] - W / 2) * sc, -(p[1] - H / 2) * sc, 0], onSphere(rr(0.1, 0.5))); };
    return { pos: build([[0.6, glyph], [0.2, edge], [0.08, halo], [0.12, dust(4, 7)]]) };
  };

  /* =========================================================
     КОНФІГУРАЦІЯ СЛАЙДІВ
     ========================================================= */
  const PAL = {
    title: [[255, 96, 64], [236, 226, 208]],   // кіновар + кістяний
    t1: [[178, 204, 92], [228, 232, 204]],     // оливковий
    t2: [[255, 84, 56], [250, 196, 172]],      // червоний
    t3: [[120, 168, 196], [214, 226, 232]],    // сталевий синій
    t4: [[232, 176, 72], [244, 226, 188]],     // гірчичний
    safe: [[178, 204, 92], [228, 232, 204]],
    fin: [[236, 226, 208], [255, 96, 64]],
  };
  // px — зсув по X у частках півширини; s — масштаб; spin — швидкість обертання
  const CFG = [
    { shape: 'shield', pal: 'title', px: 0.5, s: 1.0, rx: 0.05, ry: -0.35 },
    { shape: 'monitor', pal: 't1', px: 0.5, s: 1.05, rx: 0.14, ry: -0.42 },
    { shape: 'monitor', pal: 't1', px: 0.64, s: 0.8, rx: 0.22, ry: -0.82 },
    { shape: 'bolt', pal: 't1', px: 0.62, s: 0.88, rx: 0.0, ry: -0.3 },
    { shape: 'triad', pal: 't1', px: 0.52, s: 0.84, rx: 0.0, ry: 0.0, sway: 0.18 },
    { shape: 'lock', pal: 't1', px: 0.64, s: 0.85, rx: 0.12, ry: -0.45 },
    { shape: 'globe', pal: 't2', px: 0.53, s: 0.94, rx: 0.12, ry: 0.0, sway: 0.22 },
    { shape: 'atom', pal: 't2', px: 0.6, s: 0.74, rx: 0.0, ry: 0.0, sway: 0.16 },
    { shape: 'path', pal: 't2', px: 0.5, s: 0.86, rx: 0.0, ry: 0.0, sway: 0.1 },
    { shape: 'intrude', pal: 't2', px: 0.66, s: 0.74, rx: 0.06, ry: -0.22, sway: 0.12 },
    { shape: 'shells', pal: 't3', px: 0.52, s: 0.98, rx: 0.2, spin: 0.1 },
    { shape: 'tree', pal: 't3', px: 0.66, s: 0.74, rx: 0.0, ry: 0.0, sway: 0.14 },
    { shape: 'virus', pal: 't3', px: 0.64, s: 0.95, rx: 0.1, spin: 0.12 },
    { shape: 'layers', pal: 't3', px: 0.53, s: 0.8, rx: 0.42, ry: 0.0, sway: 0.0 },
    { shape: 'radar', pal: 't4', px: 0.56, s: 0.92, rx: 0.0, ry: -0.1, sway: 0.15, wave: 1.0 },
    { shape: 'mic', pal: 't4', px: 0.66, s: 0.8, rx: 0.04, ry: 0.0, sway: 0.16, wave: 0.5 },
    { shape: 'laptop', pal: 't4', px: 0.65, s: 0.86, rx: 0.16, ry: -0.3, sway: 0.16 },
    { shape: 'dome', pal: 'safe', px: 0.64, s: 0.92, rx: 0.15, spin: 0.1 },
    { shape: 'text', pal: 'fin', px: 0, py: 0.52, s: 1.0, rx: 0, ry: 0, sway: 0.06, center: true, boost: 1.35, wave: 0.35 },
  ];
  Scene.count = CFG.length;

  /* =========================================================
     РЕНДЕР
     ========================================================= */
  let renderer, scene, camera, points, geo, mat, stars, starMat;
  const cache = {};
  let fromA, toA, rnd;
  let mStart = 0, mDur = 2100, morphing = false;
  let current = -1, curShape = null;
  const target = { x: 0, y: 0, s: 1, rx: 0, ry: 0, spin: 0, sway: 0.25 };
  const state = { x: 0, y: 0, s: 0.001, rx: 0, rotY: 0, spinV: 0, alpha: 0 };
  const colA = [255, 96, 64], colB = [236, 226, 208];
  let tColA = colA.slice(), tColB = colB.slice();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let anchors = [], anchorEls = [], anchorShowAt = 0;
  let alphaTarget = 0;
  const anchorLayer = document.getElementById('anchors');
  const root = document.documentElement;
  let lastCss = '', lastCssT = 0;

  /* ---------- Автоякість: якщо кадрів мало — менше частинок і пікселів ---------- */
  let drawN = 0, fpsT = 0, fpsF = 0, slowStreak = 0;
  function adapt(now) {
    if (/noadapt/.test(location.search)) return;
    if (!drawN) { drawN = N; fpsT = now; }
    fpsF++;
    if (now - fpsT < 1500) return;
    const fps = (fpsF * 1000) / (now - fpsT);
    fpsT = now; fpsF = 0;
    if (document.hidden || state.alpha < 0.05) return;
    if (fps < 48) slowStreak++; else slowStreak = 0;
    if (slowStreak >= 1) {
      slowStreak = 0;
      const pr = renderer.getPixelRatio();
      if (pr > 1) { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); mat.uniforms.uPixel.value = 1; starMat.uniforms.uPixel.value = 1; return; }
      if (drawN > N * 0.45) { drawN = Math.floor(drawN * 0.8); geo.setDrawRange(0, drawN); mat.uniforms.uSize.value *= 1.06; return; }
      if (pr > 0.75) { renderer.setPixelRatio(0.75); renderer.setSize(innerWidth, innerHeight, false); mat.uniforms.uPixel.value = 0.75; starMat.uniforms.uPixel.value = 0.75; }
    }
  }

  const shape = (name) => (cache[name] = cache[name] || SH[name]());

  const VERT = `
    attribute vec3 aFrom; attribute vec3 aTo; attribute float aRand; attribute float aSize;
    uniform float uMorph, uTime, uPixel, uSize, uScatter, uWave, uAlpha;
    varying float vA; varying float vMix; varying float vSpark;
    float ease(float t){ return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) * 0.5; }
    void main(){
      float t = clamp((uMorph - aRand*0.38) / 0.62, 0.0, 1.0);
      float e = ease(t);
      vec3 p = mix(aFrom, aTo, e);
      float fly = sin(e * 3.14159265);
      vec3 n = vec3(sin(aRand*91.7 + uTime*0.9), cos(aRand*57.3 + uTime*0.8), sin(aRand*33.1 + uTime*0.7));
      p += n * fly * 0.85 * uScatter;
      p += n * 0.016;
      float r = length(p);
      p += (r > 0.001 ? p / r : vec3(0.0)) * sin(r*3.2 - uTime*2.6) * 0.07 * uWave;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float tw = 0.72 + 0.28 * sin(uTime * (1.3 + aRand*3.0) + aRand*40.0);
      gl_PointSize = aSize * uSize * uPixel * (1.0 + fly*0.3) * tw / -mv.z;
      vSpark = step(0.985, aRand);
      vMix = clamp(0.5 + p.y*0.2 + p.x*0.06 + (aRand - 0.5)*0.55, 0.0, 1.0);
      vA = uAlpha * (0.6 + 0.4*tw) * (1.0 - fly*0.3);
    }`;
  const FRAG = `
    uniform vec3 uColA; uniform vec3 uColB;
    varying float vA; varying float vMix; varying float vSpark;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float d = length(c);
      if (d > 0.5) discard;
      float a = pow(smoothstep(0.5, 0.0, d), 1.7);
      float core = smoothstep(0.16, 0.0, d);
      vec3 col = mix(uColA, uColB, vMix);
      col = mix(col, vec3(1.0), core*0.5 + vSpark*0.55);
      gl_FragColor = vec4(col, (a + core*0.5) * vA);
    }`;

  function init() {
    const canvas = document.getElementById('gl');
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { document.body.classList.add('no-gl'); return; }
    if (!renderer.getContext()) { document.body.classList.add('no-gl'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 200);
    camera.position.set(0, 0, 10);

    geo = new THREE.BufferGeometry();
    fromA = new Float32Array(N * 3); toA = new Float32Array(N * 3); rnd = new Float32Array(N);
    const size = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const p = inSphere(0.04);
      fromA[i * 3] = toA[i * 3] = p[0]; fromA[i * 3 + 1] = toA[i * 3 + 1] = p[1]; fromA[i * 3 + 2] = toA[i * 3 + 2] = p[2];
      rnd[i] = R();
      size[i] = rnd[i] > 0.985 ? rr(2.2, 3.2) : rr(0.55, 1.35);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aFrom', new THREE.BufferAttribute(fromA, 3));
    geo.setAttribute('aTo', new THREE.BufferAttribute(toA, 3));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);

    mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uMorph: { value: 1 }, uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() },
        uSize: { value: small ? 32 : 30 }, uScatter: { value: 1 }, uWave: { value: 0 }, uAlpha: { value: 0 },
        uColA: { value: new THREE.Vector3() }, uColB: { value: new THREE.Vector3() },
      },
    });
    points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);

    // Далекі зорі
    const SN = 900, sp = new Float32Array(SN * 3), sr = new Float32Array(SN);
    for (let i = 0; i < SN; i++) { const p = onSphere(rr(22, 60)); sp[i * 3] = p[0]; sp[i * 3 + 1] = p[1]; sp[i * 3 + 2] = p[2] - 10; sr[i] = R(); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('aRand', new THREE.BufferAttribute(sr, 1));
    starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() }, uCol: { value: new THREE.Vector3(0.92, 0.88, 0.8) } },
      vertexShader: `attribute float aRand; uniform float uTime, uPixel; varying float vA;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
        vA = (0.25 + 0.75*aRand) * (0.55 + 0.45*sin(uTime*(0.6+aRand*1.6) + aRand*60.0));
        gl_PointSize = (0.8 + aRand*1.6) * uPixel; }`,
      fragmentShader: `uniform vec3 uCol; varying float vA;
        void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(uCol, smoothstep(0.5,0.0,d)*vA*0.7); }`,
    });
    stars = new THREE.Points(sg, starMat);
    stars.frustumCulled = false;
    scene.add(stars);

    addEventListener('resize', onResize);
    addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1; });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

    onResize();
    Scene.ok = true;
    requestAnimationFrame(frame);

    // Підготувати форми заздалегідь (поки йде інтро), крім напису
    const order = ['shield', 'monitor', 'bolt', 'triad', 'lock', 'globe', 'atom', 'path', 'vortex', 'shells', 'tree', 'virus', 'layers', 'radar', 'mic', 'laptop', 'dome', 'intrude', 'text'];
    let oi = 0;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    const pre = () => { if (oi < order.length) { shape(order[oi++]); setTimeout(() => idle(pre), 90); } };
    setTimeout(() => idle(pre), 5200);
  }

  function halfH() { return Math.tan((camera.fov * Math.PI) / 360) * camera.position.z; }
  const isNarrow = () => innerWidth / innerHeight < 1.25;

  function layout(i) {
    const c = CFG[i], hh = halfH(), hw = hh * camera.aspect;
    if (isNarrow()) {
      // Телефон: фігура у верхній частині екрана, текст — під нею
      target.x = 0;
      if (c.center) { target.y = hh * 0.3; target.s = Math.min(1, (hw * 0.92) / 4.3); }
      else { target.y = hh * 0.47; target.s = Math.min(c.s, (hw * 0.8) / 2.3, (hh * 0.31) / 2.3); }
    } else {
      target.x = hw * (c.px || 0);
      target.y = hh * (c.py || 0) * 0.5;
      const maxS = c.center ? (hw * 0.9) / 4.3 : (hw * (1 - (c.px || 0)) * 0.95) / 2.2;
      target.s = Math.min(c.s, maxS) * Math.min(1.05, hh / 3.0);
    }
    target.rx = c.rx || 0; target.ry = c.ry || 0; target.spin = c.spin || 0; target.sway = c.sway == null ? 0.22 : c.sway;
  }

  function onResize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    if (current >= 0) layout(current);
  }

  const easeJS = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function snapshot() {
    const m = mat.uniforms.uMorph.value, t = mat.uniforms.uTime.value, sc = mat.uniforms.uScatter.value;
    if (m >= 1) { fromA.set(toA); return; }
    for (let i = 0; i < N; i++) {
      const ar = rnd[i];
      const tt = Math.min(1, Math.max(0, (m - ar * 0.38) / 0.62));
      const e = easeJS(tt), fly = Math.sin(e * Math.PI) * 0.85 * sc;
      const j = i * 3;
      fromA[j] = fromA[j] + (toA[j] - fromA[j]) * e + Math.sin(ar * 91.7 + t * 0.9) * fly;
      fromA[j + 1] = fromA[j + 1] + (toA[j + 1] - fromA[j + 1]) * e + Math.cos(ar * 57.3 + t * 0.8) * fly;
      fromA[j + 2] = fromA[j + 2] + (toA[j + 2] - fromA[j + 2]) * e + Math.sin(ar * 33.1 + t * 0.7) * fly;
    }
  }

  /* Перехід до слайда i */
  Scene.go = function (i, labels, opts) {
    if (!Scene.ok) return;
    opts = opts || {};
    const c = CFG[i];
    const same = c.shape === curShape;
    current = i;
    layout(i);
    tColA = PAL[c.pal][0].slice(); tColB = PAL[c.pal][1].slice();
    Scene._waveT = c.wave || 0;
    if (!same) {
      snapshot();
      toA.set(shape(c.shape).pos);
      geo.attributes.aFrom.needsUpdate = true;
      geo.attributes.aTo.needsUpdate = true;
      mat.uniforms.uMorph.value = 0;
      mat.uniforms.uScatter.value = opts.burst ? 2.6 : (c.pal !== (CFG[opts.from] || {}).pal ? 1.35 : 1.0);
      mStart = performance.now(); morphing = true;
      mDur = opts.burst ? 2600 : 2100;
      curShape = c.shape;
    }
    if (opts.burst) { state.s = target.s * 0.6; state.x = target.x; state.y = target.y; }
    alphaTarget = (isNarrow() ? 0.95 : 1) * (c.boost || 1);
    setAnchors(shape(c.shape).anchors || [], labels || [], same ? 450 : opts.burst ? 2200 : 1350);
  };

  /* ---------- Підписи в 3D ---------- */
  function setAnchors(list, labels, delay) {
    anchorEls.forEach((el) => {
      el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => el.remove();
    });
    anchorEls = []; anchors = [];
    if (!labels.length || !list.length) return;
    anchors = list.slice(0, labels.length).map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    anchorEls = anchors.map((_, k) => {
      const el = document.createElement('div');
      el.className = 'anc'; el.textContent = labels[k];
      anchorLayer.appendChild(el);
      el.animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 900, delay: delay + k * 120, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
      return el;
    });
  }
  const tmpV = new THREE.Vector3();
  function updateAnchors() {
    if (!anchors.length) return;
    points.updateMatrixWorld();
    for (let k = 0; k < anchors.length; k++) {
      tmpV.copy(anchors[k]).applyMatrix4(points.matrixWorld).project(camera);
      const x = (tmpV.x * 0.5 + 0.5) * innerWidth, y = (-tmpV.y * 0.5 + 0.5) * innerHeight;
      anchorEls[k].style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  }

  /* ---------- Кадр ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const t = now / 1000;
    const U = mat.uniforms;
    U.uTime.value = t; starMat.uniforms.uTime.value = t;

    if (morphing) {
      const m = (now - mStart) / mDur;
      U.uMorph.value = Math.min(1, m);
      if (m >= 1) morphing = false;
    }
    const k = 1 - Math.exp(-dt * 2.4), k2 = 1 - Math.exp(-dt * 1.6);
    U.uWave.value += ((Scene._waveT || 0) - U.uWave.value) * k2;
    state.alpha += (alphaTarget - state.alpha) * (1 - Math.exp(-dt * 1.5));
    U.uAlpha.value = state.alpha;

    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 3));
    mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 3));

    state.x += (target.x - state.x) * k;
    state.y += (target.y - state.y) * k;
    state.s += (target.s - state.s) * k;
    state.rx += (target.rx - state.rx) * k;
    state.spinV += (target.spin - state.spinV) * k2;
    if (target.spin > 0.001) {
      state.rotY += dt * state.spinV;
    } else {
      const want = target.ry + Math.sin(t * 0.32) * target.sway;
      const tgt = want + TAU * Math.round((state.rotY - want) / TAU);
      state.rotY += dt * state.spinV + (tgt - state.rotY) * k;
    }
    points.position.set(state.x, state.y, 0);
    points.scale.setScalar(state.s);
    points.rotation.set(state.rx + mouse.y * 0.1, state.rotY + mouse.x * 0.22, 0);

    stars.rotation.y = t * 0.006 + mouse.x * 0.03;
    stars.rotation.x = mouse.y * 0.02;

    // кольори
    const kc = 1 - Math.exp(-dt * 3.2);
    for (let c = 0; c < 3; c++) { colA[c] += (tColA[c] - colA[c]) * kc; colB[c] += (tColB[c] - colB[c]) * kc; }
    U.uColA.value.set(colA[0] / 255, colA[1] / 255, colA[2] / 255);
    U.uColB.value.set(colB[0] / 255, colB[1] / 255, colB[2] / 255);
    const css = Math.round(colA[0]) + ' ' + Math.round(colA[1]) + ' ' + Math.round(colA[2]) + '|' + Math.round(colB[0]) + ' ' + Math.round(colB[1]) + ' ' + Math.round(colB[2]);
    if (css !== lastCss && now - lastCssT > 110) {
      lastCssT = now;
      lastCss = css;
      const p = css.split('|');
      root.style.setProperty('--acc', p[0]);
      root.style.setProperty('--acc2', p[1]);
    }

    updateAnchors();
    adapt(now);
    if (state.alpha > 0.003) renderer.render(scene, camera);
  }

  /* Колір без WebGL — щоб інтерфейс теж змінював акцент */
  Scene.palette = (i) => PAL[CFG[i].pal];
  Scene.init = init;
  Scene._dbg = () => ({ state: Object.assign({}, state), target: Object.assign({}, target), pos: points && points.position.toArray(), rot: points && points.rotation.toArray() });
})();
