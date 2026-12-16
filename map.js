// LAST BLOCK — 월드 생성과 배경 렌더링
// 왼쪽 위 숲 / 오른쪽 위 신도시 / 왼쪽 아래 구시가지·공업지대 / 오른쪽 아래 시골.
// 지역 경계는 노이즈로 휘어 있고, 경계 부근에서는 두 지역의 지형이 서서히 섞인다.
window.LBMap = (() => {
  'use strict';

  const TILE = 48, MW = 128, MH = 128, WW = MW * TILE, WH = MH * TILE, N = MW * MH;
  const TAU = Math.PI * 2;
  const idx = (x, y) => y * MW + x;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const inMap = (x, y) => x > 0 && y > 0 && x < MW - 1 && y < MH - 1;
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- 노이즈 ----------
  function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(x0, y0, s), b = hash2(x0 + 1, y0, s), c = hash2(x0, y0 + 1, s), d = hash2(x0 + 1, y0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // ---------- 지역 가중치 ----------
  const FOREST = 0, CITY = 1, OLD = 2, RURAL = 3;
  const REGION_NAMES = ['숲', '신도시', '구시가지', '시골'];
  const weights = new Float32Array(N * 4);
  const region = new Uint8Array(N);
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const wx = (noise(x * 0.045, y * 0.045, 11) - 0.5) * 40 + (noise(x * 0.16, y * 0.16, 12) - 0.5) * 10;
    const wy = (noise(x * 0.045, y * 0.045, 21) - 0.5) * 40 + (noise(x * 0.16, y * 0.16, 22) - 0.5) * 10;
    const e = smooth((x + wx - MW / 2) / 20 + 0.5), s = smooth((y + wy - MH / 2) / 20 + 0.5);
    const i = idx(x, y) * 4;
    weights[i + FOREST] = (1 - e) * (1 - s); weights[i + CITY] = e * (1 - s);
    weights[i + OLD] = (1 - e) * s; weights[i + RURAL] = e * s;
    let b = 0; for (let k = 1; k < 4; k++) if (weights[i + k] > weights[i + b]) b = k;
    region[idx(x, y)] = b;
  }
  const W = (x, y, k) => weights[idx(clamp(x, 0, MW - 1), clamp(y, 0, MH - 1)) * 4 + k];

  // ---------- 지형 데이터 ----------
  // ground: 0 자연 지면 1 시내 도로 2 인도 3 광장 4 주차장 5 폐허 6 큰길·흙길(곡선) 7 밀밭 8 채소밭 9 갈아둔 밭
  // solid: 0 없음 1 건물 2 차량 3 나무 4 잔해 5 외곽 펜스 6 물 7 건초 8 컨테이너 9 울타리 10 바위 11 통나무
  const ground = new Uint8Array(N), solid = new Uint8Array(N);
  const lamps = [], objects = [], curves = [];
  const CX = MW / 2, CY = MH / 2;
  const START = { x: (CX + 0.5) * TILE, y: (CY + 0.5) * TILE };
  const R = mulberry32(20261215);
  const rr = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1));
  const nearStart = (x, y) => Math.abs(x - CX) <= 4 && Math.abs(y - CY) <= 4;
  const free = (x, y) => inMap(x, y) && !solid[idx(x, y)] && !nearStart(x, y);
  const isRoad = (x, y) => { const g = ground[idx(x, y)]; return g === 1 || g === 6; };
  const add = (type, x, y, w, h, extra) => { objects.push({ type, x, y, w, h, seed: objects.length * 7919 + 13, ...extra }); };
  function area(x, y, w, h, ok) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!ok(i, j)) return false; return true; }
  function block(x, y, w, h, s) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) solid[idx(i, j)] = s; }

  // ---------- 곡선 길: 지역들을 자연스럽게 잇는다 ----------
  function spline(pts) {
    const out = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
      for (let j = 0; j < 40; j++) {
        const t = j / 40, t2 = t * t, t3 = t2 * t;
        const f = (a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3);
        out.push([f(0), f(1)]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function carve(kind, half, pts) {
    const line = spline(pts); curves.push({ kind, half, line });
    const r = half + 0.7, c = Math.ceil(r);
    for (const [px, py] of line) {
      const bx = Math.floor(px), by = Math.floor(py);
      for (let y = by - c; y <= by + c; y++) for (let x = bx - c; x <= bx + c; x++)
        if (inMap(x, y) && Math.hypot(x + 0.5 - px, y + 0.5 - py) <= r) ground[idx(x, y)] = 6;
    }
  }
  const M = [CX + 0.5, CY + 0.5];
  carve('dirt', 0.95, [[-2, 20], [16, 28], [30, 18], [45, 31], [56, 25], [64, 25]]);
  carve('dirt', 0.95, [[22, 64], [20, 46], [30, 18], [25, -2]]);
  carve('dirt', 0.95, [[45, 31], [42, 46], [48, 60]]);
  carve('dirt', 1.05, [[57, 84], [68, 86], [86, 97], [105, 89], [130, 96]]);
  carve('dirt', 1.05, [[92, 70], [86, 97], [99, 115], [95, 130]]);
  carve('asphalt', 1.8, [[55, -2], [61, 16], [70, 38], M, [57, 86], [67, 107], [73, 130]]);
  carve('asphalt', 1.8, [[-2, 58], [20, 67], [42, 59], M, [88, 72], [109, 62], [130, 68]]);

  // ---------- 도시 격자 도로 (해당 지역 안에서만, 경계에서는 끊기듯 사라짐) ----------
  const linesA = []; for (let p = 4; p < MW - 4; p += 13) linesA.push(p);
  const oldLines = (start) => { const l = []; let p = start, k = 0; const gap = [12, 10, 14, 11, 13]; while (p < MW - 3) { l.push(p); p += gap[k++ % 5]; } return l; };
  const oldX = oldLines(3), oldY = oldLines(6);
  const onLine = (lines, w, v) => { for (const s of lines) if (v >= s && v < s + w) return s; return -1; };
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
    if (ground[idx(x, y)]) continue;
    const edge = 0.5 + (noise(x * 0.35, y * 0.35, 31) - 0.5) * 0.3;
    if (W(x, y, CITY) > edge && (onLine(linesA, 3, x) >= 0 || onLine(linesA, 3, y) >= 0)) ground[idx(x, y)] = 1;
    else if (W(x, y, OLD) > edge && (onLine(oldX, 2, x) >= 0 || onLine(oldY, 2, y) >= 0)) ground[idx(x, y)] = 1;
    else {
      // 포장된 땅: 도시 가중치에 비례해 흩뿌려져서 경계에서 풀밭으로 번진다
      const c = Math.max(W(x, y, CITY), W(x, y, OLD));
      if (c > 0.35 + hash2(x, y, 41) * 0.4) ground[idx(x, y)] = 2;
    }
  }

  // ---------- 물체 배치 ----------
  const CAR = ['#7a3b32', '#3c5568', '#6b6a5a', '#4f5f3c', '#8a7a4a', '#5a4a6a', '#2f3a40'];
  function addCar(x, y, w, h, color) {
    if (!area(x, y, w, h, free)) return;
    block(x, y, w, h, 2); add('car', x, y, w, h, { color: color || CAR[ri(0, CAR.length - 1)], burnt: !color && R() < 0.35 });
  }
  function single(type, code, x, y) { if (free(x, y) && !isRoad(x, y)) { block(x, y, 1, 1, code); add(type, x, y, 1, 1); } }
  function addBuilding(x, y, w, h, style, k) {
    if (!area(x, y, w, h, (i, j) => free(i, j) && !isRoad(i, j) && W(i, j, k) > 0.4)) return false;
    block(x, y, w, h, 1); add('building', x, y, w, h, { style, hue: ri(0, 4) }); return true;
  }
  function paint(x0, y0, x1, y1, g, k) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y) && !isRoad(x, y) && W(x, y, k) > 0.45) ground[idx(x, y)] = g; }
  function rubble(x0, y0, x1, y1, n) {
    for (let k = 0; k < n; k++) {
      let x = ri(x0, x1), y = ri(y0, y1); const horiz = R() < 0.5, len = ri(2, 4);
      for (let i = 0; i < len; i++) { if (x <= x1 && y <= y1) single('rubble', 4, x, y); if (horiz) x++; else y++; }
    }
  }
  function eachBlock(xs, ys, rw, k, fn) {
    const span = (l) => l.map((s, i) => [s + rw, (l[i + 1] ?? MW - 1) - 1]);
    for (const [x0, x1] of span(xs)) for (const [y0, y1] of span(ys)) {
      if (x1 - x0 < 6 || y1 - y0 < 6) continue;
      if (W((x0 + x1) >> 1, (y0 + y1) >> 1, k) > 0.45) fn(x0 + 1, y0 + 1, x1 - 1, y1 - 1);
    }
  }
  // 신도시: 큰 빌딩, 주차장, 광장, 공원
  eachBlock(linesA, linesA, 3, CITY, (x0, y0, x1, y1) => {
    const w = x1 - x0 + 1, h = y1 - y0 + 1, r = R();
    if (r < 0.6) {
      if (R() < 0.45) addBuilding(x0 + ri(0, 1), y0 + ri(0, 1), w - ri(1, 2), h - ri(1, 2), 'tower', CITY);
      else {
        const s = ri(3, w - 4);
        addBuilding(x0, y0, s, ri(4, h), 'tower', CITY);
        const bh = ri(3, h); addBuilding(x0 + s + 1, y0 + h - bh, w - s - 1, bh, 'tower', CITY);
      }
    } else if (r < 0.76) { paint(x0, y0, x1, y1, 4, CITY); for (const cy of [y0 + 1, y0 + 5]) for (let cx = x0; cx + 1 <= x1; cx += 3) if (R() < 0.65) addCar(cx, cy, 2, 1); }
    else if (r < 0.88) { paint(x0, y0, x1, y1, 3, CITY); for (let k = 0; k < 4; k++) single('rubble', 4, ri(x0, x1), ri(y0, y1)); }
    else { paint(x0, y0, x1, y1, 0, CITY); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (R() < 0.15) single('tree', 3, x, y); }
  });
  // 구시가지: 다닥다닥 붙은 벽돌 주택, 공장과 컨테이너 야적장, 폐허
  eachBlock(oldX, oldY, 2, OLD, (x0, y0, x1, y1) => {
    const w = x1 - x0 + 1, h = y1 - y0 + 1, r = R();
    if (r < 0.5) {
      for (const top of [true, false]) {
        let x = x0;
        while (x <= x1 - 1) { const bw = Math.min(ri(2, 3), x1 - x + 1), bh = ri(2, Math.max(2, Math.floor(h / 2) - 1)); if (R() < 0.88) addBuilding(x, top ? y0 : y1 - bh + 1, bw, bh, 'brick', OLD); x += bw + 1; }
      }
    } else if (r < 0.75) {
      paint(x0, y0, x1, y1, 4, OLD);
      const bh = Math.max(3, Math.floor(h * 0.5));
      addBuilding(x0, y0, w - ri(0, 2), bh, 'factory', OLD);
      for (let y = y0 + bh + 1; y <= y1; y += 2) for (let x = x0; x + 1 <= x1; x += 3)
        if (R() < 0.6 && area(x, y, 2, 1, (i, j) => free(i, j) && !isRoad(i, j) && W(i, j, OLD) > 0.4)) { block(x, y, 2, 1, 8); add('container', x, y, 2, 1, { color: ['#7a3f2c', '#2f5a66', '#6d6a35', '#4a4f58'][ri(0, 3)] }); }
    } else { paint(x0, y0, x1, y1, 5, OLD); rubble(x0, y0, x1, y1, ri(4, 7)); }
  });
  // 시골: 농가, 헛간, 사일로, 밭
  const fieldUsed = new Uint8Array(N);
  const ruralFree = (i, j) => free(i, j) && !isRoad(i, j) && !fieldUsed[idx(i, j)] && W(i, j, RURAL) > 0.55;
  // 연못
  function pond(cx, cy, r, k) {
    const cells = [];
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      if (Math.hypot(x - cx, (y - cy) * 1.25) > r * (0.7 + noise(x * 0.3, y * 0.3, 51) * 0.6)) continue;
      if (!free(x, y) || isRoad(x, y) || fieldUsed[idx(x, y)] || W(x, y, k) < 0.5) continue;
      solid[idx(x, y)] = 6; cells.push([x, y]);
    }
    if (cells.length) { const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys); add('pond', x0, y0, Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1, { cells }); }
  }
  pond(12, 42, 5.5, FOREST); pond(40, 12, 4.5, FOREST); pond(112, 106, 5, RURAL); pond(80, 112, 4, RURAL);
  for (let t = 0, made = 0; t < 400 && made < 5; t++) {
    const x = ri(66, MW - 14), y = ri(66, MH - 12);
    if (!area(x, y, 11, 8, ruralFree)) continue;
    // 좌우·상하로 뒤집어 농가마다 배치가 다르게
    const fx = R() < 0.5, fy = R() < 0.5;
    const at = (ox, oy, w, h) => [fx ? x + 11 - ox - w : x + ox, fy ? y + 8 - oy - h : y + oy, w, h];
    const hw = ri(3, 4), bh = ri(4, 5);
    addBuilding(...at(1, 1, hw, 3), 'house', RURAL); addBuilding(...at(6, 1, 4, bh), 'barn', RURAL);
    if (R() < 0.6) { const [sx, sy] = at(1, 5, 2, 2); block(sx, sy, 2, 2, 1); add('silo', sx, sy, 2, 2); }
    else for (let k = 0; k < 3; k++) single('hay', 7, ...at(1 + k, 5 + (k % 2), 1, 1));
    if (R() < 0.7) addCar(...at(4, 6, 2, 1), '#8a3a24');
    if (R() < 0.8) lamps.push({ x: (x + 5.5) * TILE, y: (y + 4.5) * TILE, f: R() * 10, broken: false });
    for (let j = y; j < y + 8; j++) for (let i = x; i < x + 11; i++) fieldUsed[idx(i, j)] = 1;
    made++;
  }
  for (let t = 0, made = 0; t < 8000 && made < 22; t++) {
    const w = ri(5, 12), h = ri(5, 9), x = ri(62, MW - w - 2), y = ri(62, MH - h - 2);
    if (!area(x - 1, y - 1, w + 2, h + 2, ruralFree)) continue;
    const g = 7 + ri(0, 2), gap = ri(2, w - 4), fenced = R() < 0.6;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { ground[idx(i, j)] = g; fieldUsed[idx(i, j)] = 1; if (g === 7 && R() < 0.035) single('hay', 7, i, j); }
    if (fenced) for (const fy of [y - 1, y + h]) if (R() < 0.8) for (let i = x; i < x + w; i++) if (i < x + gap || i > x + gap + 2) { if (free(i, fy)) { block(i, fy, 1, 1, 9); add('fence', i, fy, 1, 1); } }
    made++;
  }
  // 숲속 오두막
  for (let t = 0, made = 0; t < 200 && made < 4; t++) {
    const x = ri(5, 52), y = ri(5, 52);
    if (!area(x - 2, y - 2, 8, 7, (i, j) => free(i, j) && !isRoad(i, j) && W(i, j, FOREST) > 0.6)) continue;
    addBuilding(x, y, 4, 3, 'cabin', FOREST); lamps.push({ x: (x + 2) * TILE, y: (y + 3.4) * TILE, f: R() * 10, broken: false });
    for (let j = y - 2; j < y + 5; j++) for (let i = x - 2; i < x + 6; i++) fieldUsed[idx(i, j)] = 1;
    made++;
  }
  // 나무·바위·통나무: 숲 가중치에 비례해 빽빽해지고, 시골로 갈수록 듬성듬성
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
    const i = idx(x, y);
    if (ground[i] === 1 || ground[i] === 6 || ground[i] >= 3 || fieldUsed[i] || solid[i]) continue;
    const f = W(x, y, FOREST), dens = clamp((noise(x * 0.13, y * 0.13, 61) - 0.25) * 1.5, 0, 1);
    const p = f * (0.06 + 0.22 * dens) + W(x, y, RURAL) * 0.03 + 0.012, r = R();
    if (r < p) single('tree', 3, x, y);
    else if (r < p + f * 0.012) single('rock', 10, x, y);
    else if (r < p + f * 0.018 && free(x, y) && free(x + 1, y) && !isRoad(x + 1, y) && !fieldUsed[i + 1]) { block(x, y, 2, 1, 11); add('log', x, y, 2, 1); }
  }
  // 폐차
  for (let k = 0; k < 260; k++) {
    const x = ri(2, MW - 4), y = ri(2, MH - 4);
    if (ground[idx(x, y)] !== 1) continue;
    const ah = onLine(linesA, 3, y), av = onLine(linesA, 3, x), city = region[idx(x, y)] === CITY;
    if (!city || (ah >= 0) === (av >= 0)) continue;
    if (ah >= 0 && y !== ah + 1) addCar(x, y, 2, 1); else if (av >= 0 && x !== av + 1) addCar(x, y, 1, 2);
  }
  for (const c of curves) if (c.kind === 'asphalt') for (let k = 20; k < c.line.length - 20; k += ri(16, 30)) {
    const [px, py] = c.line[k], [qx, qy] = c.line[k + 1], horiz = Math.abs(qx - px) > Math.abs(qy - py), s = R() < 0.5 ? -1.3 : 1.1;
    if (R() < 0.6) { if (horiz) addCar(Math.floor(px), Math.floor(py + s), 2, 1); else addCar(Math.floor(px + s), Math.floor(py), 1, 2); }
    if (R() < 0.75) { const l = Math.hypot(qx - px, qy - py) || 1; lamps.push({ x: (px - ((qy - py) / l) * 2.3) * TILE, y: (py + ((qx - px) / l) * 2.3) * TILE, f: R() * 10, broken: R() < 0.3 }); }
  }
  const corner = (xs, ys, k) => { for (const x of xs) for (const y of ys) if (x > 1 && y > 1 && W(x, y, k) > 0.6 && !solid[idx(x - 1, y - 1)]) lamps.push({ x: (x - 0.5) * TILE, y: (y - 0.5) * TILE, f: R() * 10, broken: R() < (k === OLD ? 0.4 : 0.2) }); };
  corner(linesA, linesA, CITY); corner(oldX, oldY, OLD);
  // 외곽 펜스
  for (let i = 0; i < MW; i++) for (const [x, y] of [[i, 0], [i, MH - 1], [0, i], [MW - 1, i]]) solid[idx(x, y)] = 5;

  // ---------- 끼는 자리 없애기 ----------
  // 대각선으로만 맞닿아 틈처럼 보이는데 못 지나가는 곳과, 삼면이 막힌 구석을 만드는 작은 물체를 치운다.
  // 치울 수 없는 것(건물·물·외곽 펜스)끼리 만든 구석은 잔해로 메운다
  {
    const at = new Map(), EASY = [3, 10, 4, 7, 11, 9, 2, 8]; // 먼저 치울 순서: 나무, 바위, 잔해, 건초, 통나무, 울타리, 차량, 컨테이너
    const types = { tree: 1, rock: 1, rubble: 1, hay: 1, log: 1, fence: 1, car: 1, container: 1 };
    for (const o of objects) if (types[o.type]) for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) at.set(idx(i, j), o);
    const gone = new Set();
    const clear = (cells) => { // 후보 중 가장 치우기 쉬운 것 하나
      const c = cells.filter((i) => at.has(i)).sort((a, b) => EASY.indexOf(solid[a]) - EASY.indexOf(solid[b]))[0];
      if (c === undefined) return false;
      const o = at.get(c); gone.add(o);
      for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) { solid[idx(i, j)] = 0; at.delete(idx(i, j)); }
      return true;
    };
    for (let pass = 0, changed = true; changed && pass < 30; pass++) {
      changed = false;
      for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
        const a = idx(x, y), b = a + 1, c = a + MW, d = c + 1;
        if (solid[a] && solid[d] && !solid[b] && !solid[c]) changed = clear([a, d]) || changed;
        else if (solid[b] && solid[c] && !solid[a] && !solid[d]) changed = clear([b, c]) || changed;
        if (solid[a]) continue;
        const wall = [a + 1, a - 1, a + MW, a - MW].filter((i) => solid[i]);
        if (wall.length < 3) continue;
        if (!clear(wall)) { block(x, y, 1, 1, 4); add('rubble', x, y, 1, 1); }
        changed = true;
      }
    }
    for (let i = objects.length - 1; i >= 0; i--) if (gone.has(objects[i])) objects.splice(i, 1);
  }

  // ================= 배경 조각(청크) 렌더 =================
  const CT = 16, CPX = CT * TILE, CN = MW / CT, MAX_CHUNKS = 24;
  const ORDER = ['pond', 'fence', 'log', 'rock', 'rubble', 'hay', 'car', 'container', 'building', 'silo', 'tree'];
  const buckets = Array.from({ length: CN * CN }, () => []);
  for (const o of objects) {
    for (let cy = Math.floor((o.y - 1) / CT); cy <= Math.floor((o.y + o.h) / CT); cy++) for (let cx = Math.floor((o.x - 1) / CT); cx <= Math.floor((o.x + o.w) / CT); cx++)
      if (cx >= 0 && cy >= 0 && cx < CN && cy < CN) buckets[cy * CN + cx].push(o);
  }
  for (const b of buckets) b.sort((p, q) => ORDER.indexOf(p.type) - ORDER.indexOf(q.type));

  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const disc = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

  const BASE = [[36, 48, 27], [46, 47, 50], [54, 48, 41], [64, 66, 36]];
  function drawTile(c, x, y) {
    const i = idx(x, y), g = ground[i], px = x * TILE, py = y * TILE, r = mulberry32(i * 31 + 7);
    const col = [0, 0, 0];
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) col[j] += BASE[k][j] * weights[i * 4 + k];
    const city = weights[i * 4 + CITY] + weights[i * 4 + OLD];
    if (g === 0 || g === 6) { const t = city * 0.6; col[0] += (44 - col[0]) * t; col[1] += (54 - col[1]) * t; col[2] += (32 - col[2]) * t; }
    const sh = (noise(x * 0.25, y * 0.25, 71) - 0.5) * 9;
    rect(c, `rgb(${(col[0] + sh) | 0},${(col[1] + sh) | 0},${(col[2] + sh) | 0})`, px, py, TILE, TILE);
    if (g === 0 || g === 6) {
      for (let k = 0; k < 8; k++) { const s = r() * 6 + 2; rect(c, r() < 0.5 ? 'rgba(88,108,52,0.35)' : 'rgba(14,20,10,0.35)', px + r() * 42, py + r() * 42, s, s); }
      if (r() < weights[i * 4 + FOREST] * 0.5) for (let k = 0; k < 3; k++) rect(c, 'rgba(120,84,40,0.4)', px + r() * 44, py + r() * 44, 4, 3);
    } else {
      const over = { 1: '#25262a', 3: '#49443b', 4: '#2c2c2f', 5: '#39342d', 7: '#6e5f2c', 8: '#33461f', 9: '#4a3826' }[g];
      if (over) rect(c, over, px, py, TILE, TILE);
      if (g >= 7) {
        for (let k = 0; k < 4; k++) {
          const ly = py + k * 12;
          rect(c, 'rgba(0,0,0,0.22)', px, ly + 8, TILE, 4);
          if (g === 7) for (let j = 0; j < 7; j++) rect(c, r() < 0.5 ? '#93803c' : '#7d6c31', px + j * 7 + r() * 3, ly + r() * 3, 2, 7);
          if (g === 8) for (let j = 0; j < 4; j++) disc(c, r() < 0.5 ? '#4d6a2b' : '#3f5a25', px + j * 12 + 6, ly + 4, 4);
        }
      } else {
        for (let k = 0; k < 6; k++) { const s = r() * 10 + 2; rect(c, r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)', px + r() * 38, py + r() * 38, s, s); }
        c.lineWidth = 1;
        if (g === 2) {
          c.strokeStyle = 'rgba(0,0,0,0.2)';
          if (weights[i * 4 + OLD] > weights[i * 4 + CITY]) for (let k = 0; k < 4; k++) { c.strokeRect(px + 0.5, py + k * 12 + 0.5, 24, 12); c.strokeRect(px + 24.5, py + k * 12 + 0.5, 24, 12); }
          else { c.strokeRect(px + 0.5, py + 0.5, 24, 24); c.strokeRect(px + 24.5, py + 24.5, 24, 24); }
          if (r() < 1.1 - city) for (let k = 0; k < 5; k++) rect(c, 'rgba(70,88,42,0.7)', px + r() * 40, py + r() * 40, 5, 5);
        }
        if (g === 3) { c.strokeStyle = 'rgba(0,0,0,0.2)'; c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); }
        if (g === 4 && x % 3 === 0) rect(c, 'rgba(230,230,210,0.22)', px, py + 4, 2, TILE - 8);
        if (g === 1) {
          if (r() < 0.12) { c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.5; c.beginPath(); let a = px + r() * TILE, b = py + r() * TILE; c.moveTo(a, b); for (let k = 0; k < 4; k++) { a += r() * 28 - 14; b += r() * 28 - 14; c.lineTo(a, b); } c.stroke(); }
          if (region[i] === CITY) {
            const ah = onLine(linesA, 3, y), av = onLine(linesA, 3, x);
            if (ah === y - 1 && av < 0) rect(c, 'rgba(214,180,70,0.5)', px + 10, py + 22, 26, 4);
            if (av === x - 1 && ah < 0) rect(c, 'rgba(214,180,70,0.5)', px + 22, py + 10, 4, 26);
          }
        }
      }
    }
    if (hash2(x, y, 81) < 0.04) disc(c, 'rgba(0,0,0,0.16)', px + 24, py + 24, 14 + r() * 9);
  }
  function drawCurves(c) {
    c.lineJoin = c.lineCap = 'round';
    const path = (l) => { c.beginPath(); l.forEach(([x, y], k) => (k ? c.lineTo(x * TILE, y * TILE) : c.moveTo(x * TILE, y * TILE))); };
    for (const pass of ['dirt', 'asphalt']) for (const layer of [0, 1, 2]) for (const { kind, half, line } of curves) {
      if (kind !== pass) continue;
      const w = half * 2 * TILE;
      path(line);
      if (layer === 0) { c.lineWidth = w + 16; c.strokeStyle = kind === 'dirt' ? 'rgba(84,68,44,0.45)' : 'rgba(74,68,54,0.6)'; c.stroke(); }
      if (layer === 1) { c.lineWidth = w; c.strokeStyle = kind === 'dirt' ? '#5a4a32' : '#27282c'; c.stroke(); }
      if (layer === 2) {
        if (kind === 'dirt') { c.lineWidth = w * 0.62; c.strokeStyle = 'rgba(38,29,18,0.35)'; c.stroke(); c.lineWidth = w * 0.4; c.strokeStyle = '#5a4a32'; c.stroke(); }
        else { c.lineCap = 'butt'; c.lineWidth = 4; c.strokeStyle = 'rgba(214,180,70,0.5)'; c.setLineDash([24, 20]); c.stroke(); c.setLineDash([]); c.lineCap = 'round'; }
      }
    }
  }
  const ROOF = [['#4a4640', '#57524a'], ['#3e4448', '#4b5257'], ['#4b3f3a', '#5a4b44'], ['#3f4639', '#4b5444'], ['#454048', '#524c57']];
  const BRICK = [['#5a3428', '#6b4032'], ['#60442e', '#735238'], ['#4c3a34', '#5c4740'], ['#54302c', '#643a34'], ['#5a4c3c', '#6a5a47']];
  function pitched(c, x, y, w, h, a, b) { // 박공지붕
    rect(c, a, x, y, w, h / 2); rect(c, b, x, y + h / 2, w, h / 2);
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 1; for (let k = 10; k < w; k += 10) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k, y + h); c.stroke(); }
    rect(c, 'rgba(255,255,255,0.16)', x, y + h / 2 - 2, w, 4);
  }
  const DRAW = {
    pond(c, o) {
      for (const [x, y] of o.cells) disc(c, '#4a4630', (x + 0.5) * TILE, (y + 0.5) * TILE, 42);
      for (const [x, y] of o.cells) disc(c, '#1d3a44', (x + 0.5) * TILE, (y + 0.5) * TILE, 35);
      for (const [x, y] of o.cells) if (hash2(x, y, 91) < 0.4) rect(c, 'rgba(170,215,225,0.2)', x * TILE + hash2(x, y, 92) * 24, y * TILE + hash2(x, y, 93) * 40, 20, 2);
    },
    fence(c, o, x, y) { rect(c, 'rgba(0,0,0,0.3)', x + 3, y + 26, 48, 5); rect(c, '#6b5336', x, y + 16, 48, 4); rect(c, '#6b5336', x, y + 27, 48, 4); for (const k of [4, 26]) rect(c, '#80653f', x + k, y + 11, 7, 25); },
    log(c, o, x, y, w) { rect(c, 'rgba(0,0,0,0.35)', x + 8, y + 16, w - 8, 28); c.fillStyle = '#4f3a24'; rrect(c, x + 4, y + 10, w - 8, 27, 12); c.fill(); rect(c, '#614a2e', x + 14, y + 15, w - 34, 4); disc(c, '#8a6c45', x + w - 14, y + 23, 10); disc(c, '#6d5232', x + w - 14, y + 23, 5); },
    rock(c, o, x, y) { disc(c, 'rgba(0,0,0,0.4)', x + 30, y + 31, 21); disc(c, '#55584f', x + 24, y + 25, 21); disc(c, '#6b6e63', x + 19, y + 19, 12); disc(c, '#465039', x + 32, y + 32, 7); },
    hay(c, o, x, y) { disc(c, 'rgba(0,0,0,0.4)', x + 29, y + 31, 21); disc(c, '#a98c3c', x + 24, y + 24, 21); c.strokeStyle = '#7c6428'; c.lineWidth = 2; for (const k of [15, 9, 4]) { c.beginPath(); c.arc(x + 24, y + 24, k, 0, TAU); c.stroke(); } },
    rubble(c, o, x, y, w, h, r) { rect(c, 'rgba(0,0,0,0.45)', x + 5, y + 6, 48, 48); rect(c, '#5d5952', x + 2, y + 2, 44, 44); for (let k = 0; k < 4; k++) rect(c, '#77736a', x + 4 + r() * 26, y + 4 + r() * 26, 8 + r() * 10, 6 + r() * 10); rect(c, '#3e3a34', x + 2, y + 38, 44, 8); },
    car(c, o, x, y, w, h, r) {
      x += 4; y += 4; w -= 8; h -= 8; const wide = w > h;
      rect(c, 'rgba(0,0,0,0.5)', x + 6, y + 7, w, h);
      c.fillStyle = o.burnt ? '#2a2624' : o.color; rrect(c, x, y, w, h, 10); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.35)'; if (wide) rrect(c, x + w * 0.28, y + 5, w * 0.42, h - 10, 6); else rrect(c, x + 5, y + h * 0.28, w - 10, h * 0.42, 6); c.fill();
      c.fillStyle = o.burnt ? 'rgba(120,60,20,0.4)' : 'rgba(150,200,230,0.25)'; if (wide) c.fillRect(x + w * 0.3, y + 8, w * 0.12, h - 16); else c.fillRect(x + 8, y + h * 0.3, w - 16, h * 0.12);
      for (let k = 0; k < 5; k++) rect(c, 'rgba(110,60,30,0.35)', x + r() * (w - 5), y + r() * (h - 4), 5, 4);
    },
    container(c, o, x, y, w, h) { rect(c, 'rgba(0,0,0,0.5)', x + 9, y + 11, w - 4, h - 6); rect(c, o.color, x + 3, y + 4, w - 6, h - 8); for (let k = 8; k < w - 8; k += 8) rect(c, 'rgba(0,0,0,0.2)', x + k, y + 5, 3, h - 10); rect(c, 'rgba(255,255,255,0.12)', x + 3, y + 4, w - 6, 3); },
    silo(c, o, x, y) { disc(c, 'rgba(0,0,0,0.45)', x + 58, y + 60, 45); disc(c, '#7d8184', x + 48, y + 48, 45); disc(c, '#979b9e', x + 48, y + 48, 34); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(x + 48, y + 48); c.lineTo(x + 48 + Math.cos(k * TAU / 8) * 45, y + 48 + Math.sin(k * TAU / 8) * 45); c.stroke(); } disc(c, '#5d6164', x + 48, y + 48, 8); },
    building(c, o, x, y, w, h, r) {
      rect(c, 'rgba(0,0,0,0.5)', x + 12, y + 14, w, h);
      if (o.style === 'house') { rect(c, '#b3a88e', x, y, w, h); pitched(c, x + 2, y + 2, w - 4, h - 12, '#54433a', '#443630'); rect(c, '#6d4636', x + w - 42, y + 18, 17, 17); return; }
      if (o.style === 'barn') { rect(c, '#4a1a14', x, y, w, h); pitched(c, x + 3, y + 3, w - 6, h - 14, '#8a3226', '#70271d'); rect(c, '#d8cdb4', x + w / 2 - 24, y + h - 10, 48, 4); return; }
      if (o.style === 'cabin') { rect(c, '#38281a', x, y, w, h); pitched(c, x + 3, y + 3, w - 6, h - 12, '#5c4329', '#4b3621'); rect(c, '#6a6660', x + 22, y + 20, 18, 18); return; }
      const [dark, light] = (o.style === 'brick' ? BRICK : ROOF)[o.hue];
      rect(c, '#1e1d1b', x, y, w, h); rect(c, dark, x + 3, y + 3, w - 6, h - 12); rect(c, light, x + 9, y + 9, w - 18, h - 24); rect(c, '#2b2926', x + 3, y + h - 10, w - 6, 7);
      if (o.style === 'factory') { for (let k = 14; k < h - 30; k += 26) { rect(c, 'rgba(0,0,0,0.28)', x + 12, y + k, w - 24, 8); rect(c, 'rgba(160,190,200,0.18)', x + 12, y + k + 8, w - 24, 5); } disc(c, '#2a2826', x + w - 34, y + 34, 17); disc(c, '#0e0d0c', x + w - 34, y + 34, 10); return; }
      const n = o.style === 'brick' ? 1 : 1 + Math.floor((o.w * o.h) / 12);
      for (let k = 0; k < n; k++) { const ux = x + 16 + r() * (w - 56), uy = y + 16 + r() * (h - 60); rect(c, 'rgba(0,0,0,0.4)', ux + 4, uy + 4, 24, 18); rect(c, '#6f6c66', ux, uy, 24, 18); disc(c, '#55524d', ux + 12, uy + 9, 6); }
      if (o.style === 'tower' && o.w > 5 && o.h > 5 && r() < 0.6) { const hx = x + w / 2, hy = y + h / 2; c.strokeStyle = 'rgba(220,210,180,0.35)'; c.lineWidth = 4; c.beginPath(); c.arc(hx, hy, 40, 0, TAU); c.stroke(); rect(c, 'rgba(220,210,180,0.35)', hx - 16, hy - 18, 5, 36); rect(c, 'rgba(220,210,180,0.35)', hx + 11, hy - 18, 5, 36); rect(c, 'rgba(220,210,180,0.35)', hx - 12, hy - 2, 24, 5); }
    },
    tree(c, o, x, y, w, h, r) {
      const cx = x + 24, cy = y + 24, R0 = 26 * (0.85 + r() * 0.3), wf = W(o.x, o.y, FOREST), dead = r() < 0.12 + (1 - wf) * 0.15;
      disc(c, 'rgba(0,0,0,0.4)', cx + 8, cy + 10, R0);
      if (!dead && r() < wf * 0.55) { for (const [k, col] of [[1, '#17291a'], [0.72, '#213a24'], [0.42, '#2e5030']]) { c.fillStyle = col; c.beginPath(); for (let a = 0; a < 18; a++) { const q = R0 * 1.1 * k * (a % 2 ? 0.72 : 1), t = (a / 18) * TAU; c.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } c.fill(); } return; }
      const [a, b, d] = dead ? ['#3b3226', '#4a3f30', '#5a4c3a'] : ['#1f3319', '#2a4521', '#36592b'];
      disc(c, a, cx, cy, R0); for (let k = 0; k < 5; k++) disc(c, b, cx + (r() - 0.5) * R0, cy + (r() - 0.5) * R0, R0 * 0.45); disc(c, d, cx - R0 * 0.3, cy - R0 * 0.3, R0 * 0.35);
    },
  };
  const makeCanvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
  const chunks = new Map();
  function chunk(cx, cy) {
    const key = cy * CN + cx; let cv = chunks.get(key);
    if (cv) { chunks.delete(key); chunks.set(key, cv); return cv; }
    if (chunks.size >= MAX_CHUNKS) { const old = chunks.keys().next().value; cv = chunks.get(old); chunks.delete(old); } else cv = makeCanvas(CPX);
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, -cx * CPX, -cy * CPX);
    for (let y = cy * CT; y < (cy + 1) * CT; y++) for (let x = cx * CT; x < (cx + 1) * CT; x++) drawTile(c, x, y);
    drawCurves(c);
    for (const o of buckets[key]) DRAW[o.type](c, o, o.x * TILE, o.y * TILE, o.w * TILE, o.h * TILE, mulberry32(o.seed));
    for (let y = cy * CT; y < (cy + 1) * CT; y++) for (let x = cx * CT; x < (cx + 1) * CT; x++) if (solid[idx(x, y)] === 5) {
      const px = x * TILE, py = y * TILE; rect(c, '#17181b', px, py, TILE, TILE); c.strokeStyle = '#5a5d60'; c.lineWidth = 1;
      for (let k = 0; k <= TILE; k += 12) { c.beginPath(); c.moveTo(px + k, py); c.lineTo(px + TILE - k, py + TILE); c.moveTo(px, py + k); c.lineTo(px + TILE, py + TILE - k); c.stroke(); }
      if ((x + y) % 6 === 0) rect(c, '#8a3a2a', px + 14, py + 18, 20, 12);
    }
    for (const l of lamps) if (l.x > cx * CPX - 20 && l.x < (cx + 1) * CPX + 20 && l.y > cy * CPX - 20 && l.y < (cy + 1) * CPX + 20) { disc(c, 'rgba(0,0,0,0.5)', l.x + 4, l.y + 5, 9); disc(c, '#2d2f33', l.x, l.y, 8); disc(c, l.broken ? '#3a3a3a' : '#e8d9a0', l.x, l.y, 4); }
    chunks.set(key, cv);
    return cv;
  }

  // ---------- 핏자국: 배경과 분리된 층이라 통째로 지울 수 있다 (절반 해상도) ----------
  const decals = new Map();
  function decal(x, y, r, color) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (!inMap(tx, ty) || solid[idx(tx, ty)]) return;
    const blobs = [[x, y, r]];
    for (let k = 0; k < 6; k++) { const a = Math.random() * TAU, d = r * (1 + Math.random() * 1.2); blobs.push([x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + Math.random() * r * 0.33]); }
    const m = r * 2.7;
    for (let cy = Math.floor((y - m) / CPX); cy <= Math.floor((y + m) / CPX); cy++) for (let cx = Math.floor((x - m) / CPX); cx <= Math.floor((x + m) / CPX); cx++) {
      if (cx < 0 || cy < 0 || cx >= CN || cy >= CN) continue;
      const key = cy * CN + cx; let cv = decals.get(key);
      if (!cv) { cv = makeCanvas(CPX / 2); decals.set(key, cv); }
      const c = cv.getContext('2d'); c.setTransform(0.5, 0, 0, 0.5, (-cx * CPX) / 2, (-cy * CPX) / 2);
      for (const [bx, by, br] of blobs) disc(c, color, bx, by, br);
    }
  }
  function draw(ctx, x0, y0, w, h) {
    const a = clamp(Math.floor(x0 / CPX), 0, CN - 1), b = clamp(Math.floor((x0 + w) / CPX), 0, CN - 1), c = clamp(Math.floor(y0 / CPX), 0, CN - 1), d = clamp(Math.floor((y0 + h) / CPX), 0, CN - 1);
    // 0.5px 겹쳐 그려서 조각 사이 이음새를 감춘다
    for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) ctx.drawImage(chunk(cx, cy), cx * CPX, cy * CPX, CPX + 0.5, CPX + 0.5);
    ctx.globalAlpha = 0.7;
    for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) { const cv = decals.get(cy * CN + cx); if (cv) ctx.drawImage(cv, cx * CPX, cy * CPX, CPX, CPX); }
    ctx.globalAlpha = 1;
  }

  // ---------- 미니맵 ----------
  const mini = makeCanvas(MW);
  {
    const m = mini.getContext('2d'), img = m.createImageData(MW, MH);
    const S = { 1: [132, 122, 108], 2: [90, 70, 60], 3: [30, 62, 28], 4: [95, 90, 82], 5: [20, 20, 22], 6: [44, 92, 112], 7: [150, 126, 56], 8: [104, 74, 58], 9: [104, 84, 56], 10: [92, 94, 86], 11: [86, 64, 40] };
    const G = { 1: [56, 56, 62], 3: [74, 70, 62], 4: [62, 60, 60], 5: [66, 60, 52], 6: [98, 88, 70], 7: [112, 98, 48], 8: [56, 76, 36], 9: [78, 60, 42] };
    const B = [[36, 54, 28], [70, 70, 74], [80, 68, 56], [72, 78, 42]];
    for (let i = 0; i < N; i++) {
      let c = S[solid[i]] || G[ground[i]];
      if (!c) c = [0, 1, 2].map((j) => B.reduce((s, b, k) => s + b[j] * weights[i * 4 + k], 0));
      img.data.set([c[0], c[1], c[2], 255], i * 4);
    }
    m.putImageData(img, 0, 0);
  }

  return {
    TILE, MW, MH, WW, WH, START, ground, solid, lamps, mini, draw, decal,
    clearDecals: () => decals.clear(), decalCount: () => decals.size,
    // 물·울타리·통나무는 걸어서는 못 지나가지만 총알은 넘어간다
    stopsBullets: (s) => s !== 0 && s !== 6 && s !== 9 && s !== 11,
    regionName: (x, y) => REGION_NAMES[region[idx(clamp(Math.floor(x / TILE), 0, MW - 1), clamp(Math.floor(y / TILE), 0, MH - 1))]],
  };
})();
