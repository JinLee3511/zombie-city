// LAST BLOCK — 탑다운 좀비 시티 생존
// 큰 도시 맵, 무한 웨이브(점점 어려워짐), 무기/터렛/바리케이드/지뢰 구매.
(() => {
  'use strict';

  // ================= 기본 설정 =================
  const TILE = 48, MW = 64, MH = 64, WW = MW * TILE, WH = MH * TILE;
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const lightCv = document.createElement('canvas');
  const lctx = lightCv.getContext('2d');
  let dpr = 1, cssW = 0, cssH = 0, view = 1, VW = 0, VH = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = window.innerWidth; cssH = window.innerHeight;
    cv.width = Math.floor(cssW * dpr); cv.height = Math.floor(cssH * dpr);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    view = Math.max(0.5, Math.min(cssW / 1250, cssH / 780));
    VW = cssW / view; VH = cssH / view;
    lightCv.width = Math.ceil(cssW / 2); lightCv.height = Math.ceil(cssH / 2);
  }
  window.addEventListener('resize', resize);
  resize();

  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const fmt = (n) => Math.floor(n).toLocaleString();
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';

  // ================= 사운드 =================
  let ac = null, muted = false, noiseBuf = null;
  const lastPlay = {};
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function canPlay(name, gap) { const t = performance.now(); if (lastPlay[name] && t - lastPlay[name] < gap) return false; lastPlay[name] = t; return true; }
  function tone(f0, f1, dur, type = 'square', vol = 0.1, delay = 0) {
    if (muted || !ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol = 0.2, freq = 1500, type = 'lowpass') {
    if (muted || !ac) return;
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  const sfx = {
    pistol: () => { noise(0.1, 0.22, 2500); tone(600, 150, 0.06, 'square', 0.05); },
    smg: () => canPlay('smg', 45) && (noise(0.06, 0.16, 3000), tone(500, 200, 0.04, 'square', 0.03)),
    shotgun: () => { noise(0.25, 0.35, 1200); tone(160, 50, 0.18, 'sawtooth', 0.1); },
    rifle: () => canPlay('rifle', 50) && (noise(0.12, 0.25, 2000), tone(300, 80, 0.08, 'square', 0.06)),
    launcher: () => { noise(0.2, 0.2, 600); tone(200, 400, 0.15, 'triangle', 0.1); },
    turret: () => canPlay('turret', 70) && noise(0.05, 0.09, 3500),
    cannon: () => { noise(0.25, 0.25, 700); tone(120, 40, 0.2, 'sine', 0.15); },
    boom: () => canPlay('boom', 60) && (noise(0.7, 0.45, 450), tone(90, 30, 0.6, 'sine', 0.25)),
    hurt: () => canPlay('hurt', 150) && (tone(220, 90, 0.2, 'sawtooth', 0.12)),
    reload: () => { tone(900, 700, 0.05, 'square', 0.04); tone(700, 1100, 0.06, 'square', 0.04, 0.12); },
    empty: () => canPlay('empty', 200) && tone(1400, 1200, 0.03, 'square', 0.04),
    buy: () => { tone(880, 880, 0.08, 'triangle', 0.1); tone(1320, 1320, 0.15, 'triangle', 0.1, 0.07); },
    nope: () => tone(200, 150, 0.15, 'square', 0.06),
    place: () => { noise(0.08, 0.2, 800); tone(300, 200, 0.08, 'square', 0.06); },
    pickup: () => { tone(700, 1400, 0.1, 'triangle', 0.1); },
    groan: () => canPlay('groan', 900) && tone(rand(80, 120), rand(50, 70), rand(0.5, 0.9), 'sawtooth', 0.04),
    wave: () => { tone(110, 110, 0.9, 'sawtooth', 0.08); tone(147, 147, 0.9, 'sawtooth', 0.06, 0.05); },
    clear: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.1, i * 0.1)); },
    acid: () => canPlay('acid', 120) && tone(300, 900, 0.12, 'sine', 0.06),
    hit: () => canPlay('hit', 35) && noise(0.04, 0.08, 900),
  };

  // ================= 맵 생성 =================
  const ground = new Uint8Array(MW * MH);   // 0 잔디 1 도로 2 인도 3 광장 4 주차장 5 폐허
  const solid = new Uint8Array(MW * MH);    // 0 없음 1 건물 2 차량 3 나무 4 잔해벽 5 펜스
  const structAt = new Array(MW * MH).fill(null);
  const buildings = [], cars = [], trees = [], rubbles = [], lamps = [];
  const ROADS = [6, 19, 32, 45, 58];
  const idx = (x, y) => y * MW + x;
  const isRoadLine = (v) => ROADS.some((s) => v >= s && v < s + 3);
  const START = { x: 33.5 * TILE, y: 33.5 * TILE };

  function genMap(seed) {
    const R = mulberry32(seed);
    const rr = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1));
    const free = (x, y) => x > 0 && y > 0 && x < MW - 1 && y < MH - 1 && !solid[idx(x, y)];
    const nearStart = (x, y) => Math.abs(x - 33) <= 4 && Math.abs(y - 33) <= 4;
    const CAR_COLORS = ['#7a3b32', '#3c5568', '#6b6a5a', '#4f5f3c', '#8a7a4a', '#5a4a6a', '#2f3a40'];

    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) ground[idx(x, y)] = isRoadLine(x) || isRoadLine(y) ? 1 : 0;

    const bounds = []; let prev = 1;
    for (const s of ROADS) { bounds.push([prev, s - 1]); prev = s + 3; }
    bounds.push([prev, MW - 2]);

    function addTree(x, y) { if (!free(x, y) || nearStart(x, y)) return; solid[idx(x, y)] = 3; trees.push({ x, y, s: rr(0.8, 1.15), h: R() }); }
    function addRubble(x, y) { if (!free(x, y) || nearStart(x, y)) return; solid[idx(x, y)] = 4; rubbles.push({ x, y, v: R() }); }
    function addCar(x, y, w, h) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!free(x + i, y + j) || nearStart(x + i, y + j)) return;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) solid[idx(x + i, y + j)] = 2;
      cars.push({ x, y, w, h, c: CAR_COLORS[ri(0, CAR_COLORS.length - 1)], burnt: R() < 0.35, v: R() });
    }

    for (const [x0, x1] of bounds) for (const [y0, y1] of bounds) {
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (w < 8 || h < 8) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (R() < 0.07) addTree(x, y); continue; }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) ground[idx(x, y)] = 2;
      const ix0 = x0 + 1, iy0 = y0 + 1, ix1 = x1 - 1, iy1 = y1 - 1, iw = ix1 - ix0 + 1, ih = iy1 - iy0 + 1;
      const fill = (g) => { for (let y = iy0; y <= iy1; y++) for (let x = ix0; x <= ix1; x++) ground[idx(x, y)] = g; };
      const isCenter = x0 === 22 && y0 === 22;
      const r = R();
      let type = isCenter ? 'plaza' : r < 0.42 ? 'building' : r < 0.6 ? 'park' : r < 0.75 ? 'lot' : r < 0.92 ? 'ruins' : 'plaza';
      if (type === 'building') {
        fill(2);
        const addB = (bx, by, bw, bh) => {
          for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) solid[idx(x, y)] = 1;
          buildings.push({ x: bx, y: by, w: bw, h: bh, hue: ri(0, 4), v: R() });
        };
        if (R() < 0.55) { const bw = ri(4, iw), bh = ri(4, ih); addB(ix0 + ri(0, iw - bw), iy0 + ri(0, ih - bh), bw, bh); }
        else if (R() < 0.5) { addB(ix0, iy0, 3, ri(3, ih)); const bh = ri(3, ih); addB(ix0 + 4, iy0 + ri(0, ih - bh), iw - 4, bh); }
        else { addB(ix0, iy0, ri(3, iw), 3); const bw = ri(3, iw); addB(ix0 + ri(0, iw - bw), iy0 + 4, bw, ih - 4); }
      } else if (type === 'park') {
        fill(0);
        for (let y = iy0; y <= iy1; y++) for (let x = ix0; x <= ix1; x++) if (R() < 0.16) addTree(x, y);
      } else if (type === 'lot') {
        fill(4);
        for (const ry of [iy0 + 1, iy0 + 5]) for (const sx of [ix0, ix0 + 3, ix0 + 6]) if (R() < 0.6 && sx + 1 <= ix1) addCar(sx, ry, 2, 1);
      } else if (type === 'ruins') {
        fill(5);
        const n = ri(4, 7);
        for (let k = 0; k < n; k++) {
          const horiz = R() < 0.5, len = ri(2, 4);
          let x = ri(ix0, ix1), y = ri(iy0, iy1);
          for (let i = 0; i < len; i++) { if (x <= ix1 && y <= iy1) addRubble(x, y); if (horiz) x++; else y++; }
        }
      } else {
        fill(3);
        for (let k = 0; k < 4; k++) addRubble(ri(ix0, ix1), ri(iy0, iy1));
      }
    }
    // 도로 위 폐차
    for (const s of ROADS) for (const [a, b] of bounds) {
      if (b - a < 6) continue;
      if (R() < 0.5) addCar(ri(a + 1, b - 2), s + (R() < 0.5 ? 0 : 2), 2, 1);
      if (R() < 0.5) addCar(s + (R() < 0.5 ? 0 : 2), ri(a + 1, b - 2), 1, 2);
    }
    // 외곽 펜스
    for (let i = 0; i < MW; i++) { solid[idx(i, 0)] = 5; solid[idx(i, MH - 1)] = 5; solid[idx(0, i)] = 5; solid[idx(MW - 1, i)] = 5; }
    // 가로등 (교차로 모서리)
    for (const sx of ROADS) for (const sy of ROADS) lamps.push({ x: (sx - 0.5) * TILE, y: (sy - 0.5) * TILE, f: R() * 10, broken: R() < 0.25 });
  }
  genMap(20261212);

  // ================= 정적 배경 렌더 =================
  const staticCv = document.createElement('canvas');
  staticCv.width = WW; staticCv.height = WH;
  const sctx = staticCv.getContext('2d');
  const miniCv = document.createElement('canvas');
  miniCv.width = MW; miniCv.height = MH;

  function renderStatic() {
    const R = mulberry32(777);
    const GC = ['#26321f', '#25262a', '#3b3b3a', '#433f38', '#2c2c2f', '#35312b'];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const g = ground[idx(x, y)], px = x * TILE, py = y * TILE;
      sctx.fillStyle = GC[g]; sctx.fillRect(px, py, TILE, TILE);
      // 질감
      for (let k = 0; k < 6; k++) {
        sctx.fillStyle = g === 0 ? `rgba(${R() < 0.5 ? '60,80,40' : '20,28,16'},0.5)` : `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},0.04)`;
        const s = R() * (g === 0 ? 6 : 10) + 2;
        sctx.fillRect(px + R() * TILE, py + R() * TILE, s, s);
      }
      if (g === 2) { sctx.strokeStyle = 'rgba(0,0,0,0.25)'; sctx.lineWidth = 1; sctx.strokeRect(px + 0.5, py + 0.5, TILE / 2, TILE / 2); sctx.strokeRect(px + TILE / 2 + 0.5, py + TILE / 2 + 0.5, TILE / 2, TILE / 2); }
      if (g === 3) { sctx.strokeStyle = 'rgba(0,0,0,0.2)'; sctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); }
      if (g === 1 && R() < 0.12) { // 균열
        sctx.strokeStyle = 'rgba(0,0,0,0.45)'; sctx.lineWidth = 1.5; sctx.beginPath();
        let cx = px + R() * TILE, cy = py + R() * TILE; sctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) { cx += rand(-14, 14); cy += rand(-14, 14); sctx.lineTo(cx, cy); }
        sctx.stroke();
      }
      if (g === 4 && x % 3 === 0) { sctx.fillStyle = 'rgba(230,230,210,0.25)'; sctx.fillRect(px, py + 4, 2, TILE - 8); }
    }
    // 도로 중앙선
    sctx.fillStyle = 'rgba(214,180,70,0.5)';
    for (const s of ROADS) {
      const c = (s + 1.5) * TILE;
      for (let p = 0; p < WW; p += 40) {
        const t = Math.floor(p / TILE);
        if (!isRoadLine(t) && ground[idx(t, s + 1)] === 1) sctx.fillRect(p, c - 2, 22, 4);
        if (!isRoadLine(t) && ground[idx(s + 1, t)] === 1) sctx.fillRect(c - 2, p, 4, 22);
      }
    }
    // 오래된 핏자국/얼룩
    for (let i = 0; i < 160; i++) stain(rand(0, WW), rand(0, WH), rand(10, 40), R() < 0.4 ? 'rgba(70,10,10,0.35)' : 'rgba(0,0,0,0.25)');

    // 잔해벽
    for (const r of rubbles) {
      const px = r.x * TILE, py = r.y * TILE;
      sctx.fillStyle = 'rgba(0,0,0,0.45)'; sctx.fillRect(px + 5, py + 6, TILE, TILE);
      sctx.fillStyle = '#5d5952'; sctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      sctx.fillStyle = '#77736a';
      for (let k = 0; k < 4; k++) sctx.fillRect(px + 4 + R() * 26, py + 4 + R() * 26, 8 + R() * 12, 6 + R() * 10);
      sctx.fillStyle = '#3e3a34'; sctx.fillRect(px + 2, py + TILE - 10, TILE - 4, 8);
      sctx.strokeStyle = '#2a2722'; sctx.lineWidth = 1; sctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
    // 차량
    for (const c of cars) {
      const px = c.x * TILE + 4, py = c.y * TILE + 4, w = c.w * TILE - 8, h = c.h * TILE - 8;
      sctx.fillStyle = 'rgba(0,0,0,0.5)'; sctx.fillRect(px + 6, py + 7, w, h);
      sctx.fillStyle = c.burnt ? '#2a2624' : c.c; roundRect(sctx, px, py, w, h, 10); sctx.fill();
      sctx.fillStyle = 'rgba(0,0,0,0.35)';
      if (c.w > c.h) { roundRect(sctx, px + w * 0.28, py + 5, w * 0.42, h - 10, 6); sctx.fill(); }
      else { roundRect(sctx, px + 5, py + h * 0.28, w - 10, h * 0.42, 6); sctx.fill(); }
      sctx.fillStyle = c.burnt ? 'rgba(120,60,20,0.4)' : 'rgba(150,200,230,0.25)';
      if (c.w > c.h) sctx.fillRect(px + w * 0.3, py + 8, w * 0.12, h - 16); else sctx.fillRect(px + 8, py + h * 0.3, w - 16, h * 0.12);
      for (let k = 0; k < 5; k++) { sctx.fillStyle = 'rgba(110,60,30,0.35)'; sctx.fillRect(px + R() * w, py + R() * h, 5, 4); }
    }
    // 건물
    const ROOF = [['#4a4640', '#57524a'], ['#3e4448', '#4b5257'], ['#4b3f3a', '#5a4b44'], ['#3f4639', '#4b5444'], ['#454048', '#524c57']];
    for (const b of buildings) {
      const px = b.x * TILE, py = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
      const [dark, light] = ROOF[b.hue];
      sctx.fillStyle = 'rgba(0,0,0,0.5)'; sctx.fillRect(px + 12, py + 14, w, h);
      sctx.fillStyle = '#1e1d1b'; sctx.fillRect(px, py, w, h);
      sctx.fillStyle = dark; sctx.fillRect(px + 3, py + 3, w - 6, h - 12);
      sctx.fillStyle = light; sctx.fillRect(px + 9, py + 9, w - 18, h - 24);
      sctx.fillStyle = '#2b2926'; sctx.fillRect(px + 3, py + h - 10, w - 6, 7);
      // 옥상 시설
      const n = 1 + Math.floor((b.w * b.h) / 12);
      for (let k = 0; k < n; k++) {
        const ux = px + 16 + R() * (w - 52), uy = py + 16 + R() * (h - 58);
        sctx.fillStyle = 'rgba(0,0,0,0.4)'; sctx.fillRect(ux + 4, uy + 4, 24, 18);
        sctx.fillStyle = '#6f6c66'; sctx.fillRect(ux, uy, 24, 18);
        sctx.fillStyle = '#55524d'; sctx.beginPath(); sctx.arc(ux + 12, uy + 9, 6, 0, Math.PI * 2); sctx.fill();
      }
      if (b.v < 0.5) { sctx.fillStyle = 'rgba(0,0,0,0.35)'; sctx.beginPath(); sctx.arc(px + 20 + R() * (w - 40), py + 20 + R() * (h - 50), 10 + R() * 10, 0, Math.PI * 2); sctx.fill(); }
      sctx.strokeStyle = 'rgba(0,0,0,0.5)'; sctx.lineWidth = 2; sctx.strokeRect(px + 1, py + 1, w - 2, h - 2);
    }
    // 나무
    for (const t of trees) {
      const cx = (t.x + 0.5) * TILE, cy = (t.y + 0.5) * TILE, r = 26 * t.s;
      sctx.fillStyle = 'rgba(0,0,0,0.45)'; sctx.beginPath(); sctx.arc(cx + 8, cy + 10, r, 0, Math.PI * 2); sctx.fill();
      const dead = t.h < 0.3;
      sctx.fillStyle = dead ? '#3b3226' : '#1f3319'; sctx.beginPath(); sctx.arc(cx, cy, r, 0, Math.PI * 2); sctx.fill();
      sctx.fillStyle = dead ? '#4a3f30' : '#2a4521';
      for (let k = 0; k < 5; k++) { sctx.beginPath(); sctx.arc(cx + rand(-r * 0.5, r * 0.5), cy + rand(-r * 0.5, r * 0.5), r * 0.45, 0, Math.PI * 2); sctx.fill(); }
      sctx.fillStyle = dead ? '#5a4c3a' : '#36592b'; sctx.beginPath(); sctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.35, 0, Math.PI * 2); sctx.fill();
    }
    // 펜스
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (solid[idx(x, y)] === 5) {
      const px = x * TILE, py = y * TILE;
      sctx.fillStyle = '#17181b'; sctx.fillRect(px, py, TILE, TILE);
      sctx.strokeStyle = '#5a5d60'; sctx.lineWidth = 1;
      for (let k = -TILE; k < TILE; k += 10) { sctx.beginPath(); sctx.moveTo(px + k, py); sctx.lineTo(px + k + TILE, py + TILE); sctx.moveTo(px + k + TILE, py); sctx.lineTo(px + k, py + TILE); sctx.stroke(); }
      sctx.fillStyle = '#8a3a2a'; if ((x + y) % 6 === 0) sctx.fillRect(px + 14, py + 18, 20, 12);
    }
    // 가로등
    for (const l of lamps) {
      sctx.fillStyle = 'rgba(0,0,0,0.5)'; sctx.beginPath(); sctx.arc(l.x + 4, l.y + 5, 9, 0, Math.PI * 2); sctx.fill();
      sctx.fillStyle = '#2d2f33'; sctx.beginPath(); sctx.arc(l.x, l.y, 8, 0, Math.PI * 2); sctx.fill();
      sctx.fillStyle = l.broken ? '#3a3a3a' : '#e8d9a0'; sctx.beginPath(); sctx.arc(l.x, l.y, 4, 0, Math.PI * 2); sctx.fill();
    }
    // 미니맵
    const m = miniCv.getContext('2d'), img = m.createImageData(MW, MH);
    for (let i = 0; i < MW * MH; i++) {
      const s = solid[i], g = ground[i];
      const c = s === 1 ? [120, 112, 100] : s === 2 ? [90, 70, 60] : s === 3 ? [40, 70, 35] : s === 4 ? [95, 90, 82] : s === 5 ? [20, 20, 22]
        : g === 1 ? [48, 48, 54] : g === 0 ? [30, 42, 26] : [62, 60, 56];
      img.data.set([...c, 255], i * 4);
    }
    m.putImageData(img, 0, 0);
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function stain(x, y, r, color) {
    sctx.fillStyle = color;
    for (let k = 0; k < 5; k++) { sctx.beginPath(); sctx.arc(x + rand(-r, r) * 0.6, y + rand(-r, r) * 0.6, r * rand(0.3, 0.7), 0, Math.PI * 2); sctx.fill(); }
  }
  function bloodDecal(x, y, r, color = 'rgba(95,12,12,0.55)') {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    if (cx < 0 || cy < 0 || cx >= MW || cy >= MH || solid[idx(cx, cy)]) return;
    sctx.fillStyle = color;
    sctx.beginPath(); sctx.arc(x, y, r, 0, Math.PI * 2); sctx.fill();
    for (let k = 0; k < 6; k++) { const a = rand(0, 6.28), d = rand(r, r * 2.2); sctx.beginPath(); sctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(1.5, r * 0.35), 0, Math.PI * 2); sctx.fill(); }
  }
  renderStatic();

  // ================= 정의: 무기/설치물/좀비 =================
  const WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'launcher'];
  const WEAPONS = {
    pistol:   { name: '권총',       dmg: 26,  rate: 0.24,  mag: 12, reload: 0.9, spread: 0.03, speed: 1300, pellets: 1, pierce: 0, price: 0,    ammoPrice: 0,   ammoAmt: 0,   desc: '무한 탄약' },
    smg:      { name: '기관단총',   dmg: 15,  rate: 0.072, mag: 35, reload: 1.5, spread: 0.09, speed: 1300, pellets: 1, pierce: 0, price: 600,  ammoPrice: 80,  ammoAmt: 140, desc: '빠른 연사' },
    shotgun:  { name: '산탄총',     dmg: 16,  rate: 0.7,   mag: 6,  reload: 1.8, spread: 0.22, speed: 1100, pellets: 8, pierce: 0, price: 1000, ammoPrice: 100, ammoAmt: 30,  desc: '근거리 산탄 8발' },
    rifle:    { name: '돌격소총',   dmg: 40,  rate: 0.105, mag: 30, reload: 1.7, spread: 0.035, speed: 1700, pellets: 1, pierce: 2, price: 1800, ammoPrice: 150, ammoAmt: 120, desc: '강력 · 3마리 관통' },
    launcher: { name: '유탄발사기', dmg: 170, rate: 0.8,   mag: 4,  reload: 2.2, spread: 0.02, speed: 760,  pellets: 1, pierce: 0, explode: 110, price: 3000, ammoPrice: 250, ammoAmt: 12, desc: '광역 폭발' },
  };
  const BUILD = {
    barricade: { name: '바리케이드', price: 60,   hp: 380, desc: '길을 막는 벽 · 좀비가 부숴야 통과 (단축키 F)' },
    mine:      { name: '지뢰',       price: 100,  desc: '밟으면 큰 폭발 (단축키 G)' },
    mg:        { name: '기관총 터렛', price: 500,  hp: 320, range: 340, rate: 0.13, dmg: 16, upg: [400, 800], desc: '자동 조준 연사 · E로 업그레이드' },
    cannon:    { name: '캐논 터렛',  price: 1400, hp: 460, range: 430, rate: 1.3, dmg: 120, splash: 85, upg: [900, 1800], desc: '느리지만 광역 폭발 포탄' },
  };
  const ZT = {
    walker:  { hp: 70,   speed: [50, 72],   r: 14, dmg: 10, reward: 10,  body: '#5f7a4e', shirt: ['#4a4f6a', '#6a4a3a', '#5a5a5a', '#3f5a5a'] },
    runner:  { hp: 45,   speed: [122, 148], r: 12, dmg: 8,  reward: 15,  body: '#7d8a5c', shirt: ['#7a2a2a', '#2a2a2a'] },
    spitter: { hp: 85,   speed: [58, 66],   r: 14, dmg: 12, reward: 25,  body: '#8fa23a', shirt: ['#3a4a20'] },
    brute:   { hp: 460,  speed: [42, 50],   r: 20, dmg: 28, reward: 60,  body: '#4f6440', shirt: ['#3a3026'] },
    boomer:  { hp: 100,  speed: [66, 76],   r: 17, dmg: 0,  reward: 30,  body: '#86b05a', shirt: ['#6a7a3a'] },
    boss:    { hp: 3600, speed: [56, 60],   r: 23, dmg: 42, reward: 600, body: '#3f4f33', shirt: ['#2a1a1a'] },
  };

  // ================= 난이도 =================
  // 쉬움 = 기본 밸런스. 노멀/어려움은 좀비 체력·속도·공격력·수, 성장 속도를 올리고 시작 자금·쉬는 시간을 줄임.
  const DIFFS = {
    easy:   { label: '쉬움',   color: '#7fdc6a', hp: 1,    spd: 1,    dmg: 1,    count: 1,   spawn: 1,    grow: 1,    cash: 300, brk: 15, eliteWave: 8, desc: '처음 하는 사람용 · 기본 밸런스' },
    normal: { label: '노멀',   color: '#ffd54a', hp: 1.35, spd: 1.1,  dmg: 1.35, count: 1.3, spawn: 0.8,  grow: 1.25, cash: 250, brk: 12, eliteWave: 6, desc: '좀비가 더 많고 튼튼함 · 성장도 빠름' },
    hard:   { label: '어려움', color: '#ff6a5a', hp: 1.8,  spd: 1.2,  dmg: 1.7,  count: 1.6, spawn: 0.62, grow: 1.5,  cash: 200, brk: 10, eliteWave: 4, desc: '물량·속도·공격력 대폭 증가 · 짧은 휴식' },
  };
  let diffKey = (() => { try { const k = localStorage.getItem('last-block-diff'); return DIFFS[k] ? k : 'easy'; } catch { return 'easy'; } })();
  let D = DIFFS[diffKey];

  // ================= 기록 (브라우저 localStorage) =================
  const REC_KEY = 'last-block-records', NAME_KEY = 'last-block-name';
  function loadRecords() { try { const r = JSON.parse(localStorage.getItem(REC_KEY)); return Array.isArray(r) ? r : []; } catch { return []; } }
  function saveRecord(rec) {
    const all = loadRecords(); all.push(rec);
    // 난이도별 상위 50개만 보관
    const keep = [];
    for (const k of Object.keys(DIFFS)) keep.push(...rankOf(all, k).slice(0, 50));
    try { localStorage.setItem(REC_KEY, JSON.stringify(keep)); } catch {}
  }
  function rankOf(all, k) { return all.filter((r) => r.diff === k).sort((a, b) => b.score - a.score || b.wave - a.wave || a.time - b.time); }

  // ================= 게임 상태 =================
  let state = 'title';   // title | play | over
  let paused = false, shopOpen = false;
  let player, zombies, bullets, particles, glowParts, texts, structures, mines, pickups, lights;
  let cash, kills, score, wave, phase, breakT, toSpawn, spawnT, bossQueue, elapsed, streak, streakT, shake, hurtFlash, camX, camY;
  let waveTotal = 0, placing = null, flowT = 0, msg = null, maxHpBuys = 0;

  function newGame() {
    player = { x: START.x, y: START.y, r: 14, hp: 100, maxHp: 100, speed: 215, angle: 0, weapon: 'pistol', owned: { pistol: true },
      mag: { pistol: 12 }, reserve: { pistol: Infinity }, fireT: 0, reloadT: 0, walk: 0, inv: 0 };
    zombies = []; bullets = []; particles = []; glowParts = []; texts = []; mines = []; pickups = []; lights = [];
    for (const s of structures || []) structAt[s.i] = null;
    structures = [];
    cash = D.cash; kills = 0; score = 0; wave = 0; phase = 'break'; breakT = 20; toSpawn = 0; spawnT = 0; bossQueue = 0;
    elapsed = 0; streak = 0; streakT = 0; shake = 0; hurtFlash = 0; placing = null; maxHpBuys = 0;
    camX = player.x - VW / 2; camY = player.y - VH / 2;
    msg = { text: '준비 시간! B로 상점을 열어 방어를 준비하세요', t: 5 };
    computeFlow();
  }

  // ================= 이동/충돌 =================
  function blocked(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return true;
    const i = idx(cx, cy); return solid[i] !== 0 || structAt[i] !== null;
  }
  function wallAt(x, y) {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return true;
    return solid[idx(cx, cy)] !== 0;
  }
  function collide(e) {
    const r = e.r;
    const x0 = Math.floor((e.x - r) / TILE), x1 = Math.floor((e.x + r) / TILE), y0 = Math.floor((e.y - r) / TILE), y1 = Math.floor((e.y + r) / TILE);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (!blocked(cx, cy)) continue;
      const rx = cx * TILE, ry = cy * TILE;
      const nx = clamp(e.x, rx, rx + TILE), ny = clamp(e.y, ry, ry + TILE);
      const dx = e.x - nx, dy = e.y - ny, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 0.0001) { const d = Math.sqrt(d2); e.x += (dx / d) * (r - d); e.y += (dy / d) * (r - d); }
      else { // 중심이 타일 안: 가장 가까운 면으로 밀어냄
        const l = e.x - rx, rr = rx + TILE - e.x, t = e.y - ry, b = ry + TILE - e.y, m = Math.min(l, rr, t, b);
        if (m === l) e.x = rx - r; else if (m === rr) e.x = rx + TILE + r; else if (m === t) e.y = ry - r; else e.y = ry + TILE + r;
      }
    }
  }
  function moveEnt(e, dx, dy) { e.x += dx; collide(e); e.y += dy; collide(e); }
  function los(x0, y0, x1, y1) {
    const d = dist(x0, y0, x1, y1), n = Math.ceil(d / 16);
    for (let i = 1; i < n; i++) { const t = i / n; if (wallAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; }
    return true;
  }

  // ================= 흐름장 길찾기 (플레이어 기준 다익스트라) =================
  const flow = new Float32Array(MW * MH);
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DC = [10, 10, 10, 10, 14, 14, 14, 14];
  const heapI = new Int32Array(MW * MH * 8), heapD = new Float32Array(MW * MH * 8);
  function computeFlow() {
    flow.fill(Infinity);
    const sx = clamp(Math.floor(player.x / TILE), 0, MW - 1), sy = clamp(Math.floor(player.y / TILE), 0, MH - 1);
    let n = 0;
    const push = (i, d) => { let k = n++; heapI[k] = i; heapD[k] = d; while (k > 0) { const p = (k - 1) >> 1; if (heapD[p] <= heapD[k]) break; [heapI[p], heapI[k]] = [heapI[k], heapI[p]]; [heapD[p], heapD[k]] = [heapD[k], heapD[p]]; k = p; } };
    const pop = () => { const i = heapI[0], d = heapD[0]; n--; heapI[0] = heapI[n]; heapD[0] = heapD[n]; let k = 0;
      for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < n && heapD[l] < heapD[m]) m = l; if (r < n && heapD[r] < heapD[m]) m = r; if (m === k) break; [heapI[m], heapI[k]] = [heapI[k], heapI[m]]; [heapD[m], heapD[k]] = [heapD[k], heapD[m]]; k = m; }
      return [i, d]; };
    const s = idx(sx, sy); flow[s] = 0; push(s, 0);
    while (n > 0) {
      const [i, d] = pop();
      if (d > flow[i]) continue;
      const x = i % MW, y = (i / MW) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
        const ni = idx(nx, ny);
        if (solid[ni]) continue;
        if (k >= 4 && (blocked(x + DX[k], y) || blocked(x, y + DY[k]))) continue;
        const nd = d + DC[k] + (structAt[ni] ? 90 : 0);
        if (nd < flow[ni]) { flow[ni] = nd; push(ni, nd); }
      }
    }
  }
  // 좀비가 다음에 갈 셀
  function nextCell(cx, cy) {
    let bestI = -1, bestD = flow[idx(cx, cy)];
    for (let k = 0; k < 8; k++) {
      const nx = cx + DX[k], ny = cy + DY[k];
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const ni = idx(nx, ny);
      if (k >= 4 && (blocked(cx + DX[k], cy) || blocked(cx, cy + DY[k]))) continue;
      if (flow[ni] < bestD) { bestD = flow[ni]; bestI = ni; }
    }
    return bestI;
  }

  // ================= 공간 해시 =================
  const hash = new Array(MW * MH);
  const hashUsed = [];
  function buildHash() {
    for (const i of hashUsed) hash[i].length = 0;
    hashUsed.length = 0;
    for (const z of zombies) {
      const cx = clamp(Math.floor(z.x / TILE), 0, MW - 1), cy = clamp(Math.floor(z.y / TILE), 0, MH - 1), i = idx(cx, cy);
      if (!hash[i]) hash[i] = [];
      if (hash[i].length === 0) hashUsed.push(i);
      hash[i].push(z);
    }
  }
  function forNear(x, y, fn, rad = 1) {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    for (let j = cy - rad; j <= cy + rad; j++) for (let i = cx - rad; i <= cx + rad; i++) {
      if (i < 0 || j < 0 || i >= MW || j >= MH) continue;
      const b = hash[idx(i, j)]; if (!b) continue;
      for (const z of b) if (fn(z) === true) return;
    }
  }

  // ================= 효과 =================
  function part(x, y, vx, vy, life, size, color, drag = 3, glow = false) {
    const p = { x, y, vx, vy, life, max: life, size, color, drag };
    (glow ? glowParts : particles).push(p);
  }
  function blood(x, y, n, sp = 160, color = '#7a1010') { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(20, sp); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.25, 0.6), rand(2, 4.5), color, 5); } }
  function floatText(x, y, text, color = '#fff', size = 16) { texts.push({ x, y, text, color, size, life: 1, max: 1 }); }
  function addLight(x, y, r, a, life = 0) { lights.push({ x, y, r, a, life, max: life }); }

  function explode(x, y, r, dmg, opts = {}) {
    sfx.boom();
    shake = Math.max(shake, opts.small ? 8 : 16);
    addLight(x, y, r * 3, 1, 0.35);
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), s = rand(60, 420); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.25, 0.6), rand(3, 7), i % 3 ? '#ffb347' : '#fff1b0', 4, true); }
    for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), s = rand(20, 120); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.6, 1.2), rand(8, 16), 'rgba(60,55,50,0.6)', 2); }
    bloodDecal(x, y, r * 0.35, 'rgba(15,12,10,0.55)');
    for (const z of zombies) {
      if (z.dead) continue;
      const d = dist(x, y, z.x, z.y);
      if (d < r + z.r) { const a = Math.atan2(z.y - y, z.x - x); damageZombie(z, dmg * (1 - 0.5 * Math.min(1, d / r)), Math.cos(a) * 260, Math.sin(a) * 260); }
    }
    if (opts.hurtPlayer) { const d = dist(x, y, player.x, player.y); if (d < r + player.r) hurtPlayer(opts.hurtPlayer * (1 - 0.5 * d / r)); }
    if (opts.structDmg) for (const s of structures) if (dist(x, y, s.x, s.y) < r + 20) damageStruct(s, opts.structDmg);
  }

  // ================= 전투 =================
  function damageZombie(z, dmg, kx = 0, ky = 0) {
    if (z.dead) return;
    z.hp -= dmg; z.hitT = 0.07;
    const kb = z.type === 'boss' ? 0.15 : z.type === 'brute' ? 0.35 : 1;
    z.kx += kx * kb; z.ky += ky * kb;
    if (z.hp <= 0) killZombie(z);
  }
  function killZombie(z) {
    z.dead = true; kills++;
    streak++; streakT = 2.2;
    const mult = 1 + Math.min(3, Math.floor(streak / 8) * 0.5);
    const gain = Math.round(z.reward * mult);
    cash += gain; score += gain;
    floatText(z.x, z.y - 20, '+$' + gain, mult > 1 ? '#ffd54a' : '#9fe68a', z.type === 'boss' ? 26 : 14);
    blood(z.x, z.y, z.type === 'boss' ? 40 : 14, 220);
    for (let i = 0; i < 4; i++) part(z.x, z.y, rand(-150, 150), rand(-150, 150), rand(0.4, 0.8), rand(4, 7), z.body, 5);
    bloodDecal(z.x, z.y, z.r * 0.8, z.type === 'spitter' || z.type === 'boomer' ? 'rgba(80,110,20,0.5)' : 'rgba(95,12,12,0.55)');
    sfx.hit();
    if (z.type === 'boomer') explode(z.x, z.y, 95, 90, { hurtPlayer: 38 * z.dmgMul, structDmg: 130, small: true });
    if (z.type === 'boss') { shake = 20; msg = { text: '보스 처치!', t: 2.5 }; for (let k = 0; k < 3; k++) dropPickup(z.x + rand(-30, 30), z.y + rand(-30, 30), k === 0 ? 'hp' : 'ammo'); }
    else if (Math.random() < 0.035) dropPickup(z.x, z.y, 'hp');
    else if (Math.random() < 0.05) dropPickup(z.x, z.y, 'ammo');
  }
  function dropPickup(x, y, type) { pickups.push({ x, y, type, t: 0 }); }

  function hurtPlayer(d) {
    if (state !== 'play' || d <= 0) return;
    player.hp -= d; hurtFlash = Math.min(0.6, hurtFlash + 0.25 + d / 80); shake = Math.max(shake, 6);
    blood(player.x, player.y, 6, 120); sfx.hurt();
    if (player.hp <= 0) { player.hp = 0; gameOver(); }
  }
  function damageStruct(s, d) {
    if (s.dead) return;
    s.hp -= d; s.hitT = 0.08;
    if (s.hp <= 0) {
      s.dead = true; structAt[s.i] = null;
      for (let i = 0; i < 18; i++) part(s.x, s.y, rand(-200, 200), rand(-200, 200), rand(0.4, 0.9), rand(3, 7), s.type === 'barricade' ? '#7a5a36' : '#6a6e72', 4);
      sfx.boom(); shake = Math.max(shake, 6);
      floatText(s.x, s.y - 20, BUILD[s.type].name + ' 파괴됨', '#ff7a6a', 15);
      flowDirty = true;
    }
  }
  let flowDirty = false;

  // ---------- 사격 ----------
  function weaponDef() { return WEAPONS[player.weapon]; }
  function startReload() {
    const w = weaponDef(), k = player.weapon;
    if (player.reloadT > 0 || player.mag[k] >= w.mag) return;
    if (player.reserve[k] <= 0) { sfx.empty(); return; }
    player.reloadT = w.reload; sfx.reload();
  }
  function finishReload() {
    const w = weaponDef(), k = player.weapon;
    const take = Math.min(w.mag - player.mag[k], player.reserve[k]);
    player.mag[k] += take; if (player.reserve[k] !== Infinity) player.reserve[k] -= take;
  }
  function switchWeapon(k) {
    if (!player.owned[k] || player.weapon === k) return;
    player.weapon = k; player.reloadT = 0; player.fireT = Math.max(player.fireT, 0.15);
  }
  function fire() {
    const w = weaponDef(), k = player.weapon;
    if (player.reloadT > 0 || player.fireT > 0) return;
    if (player.mag[k] <= 0) {
      if (player.reserve[k] > 0) startReload();
      else { sfx.empty(); player.fireT = 0.25; if (k !== 'pistol') { switchWeapon('pistol'); msg = { text: w.name + ' 탄약 없음 — 상점에서 구매', t: 2 }; } }
      return;
    }
    player.fireT = w.rate; player.mag[k]--;
    const a = player.angle, mx = player.x + Math.cos(a) * 26, my = player.y + Math.sin(a) * 26;
    for (let p = 0; p < w.pellets; p++) {
      const ang = a + rand(-w.spread, w.spread), sp = w.speed * rand(0.92, 1.05);
      bullets.push({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: w.dmg, life: w.explode ? 1.2 : 0.75, pierce: w.pierce, hits: [], explode: w.explode || 0, from: 'p', kind: w.explode ? 'grenade' : 'bullet' });
    }
    addLight(mx, my, 200, 0.9, 0.06);
    part(mx, my, Math.cos(a) * 60, Math.sin(a) * 60, 0.06, 10, '#fff3b0', 0, true);
    part(player.x, player.y, Math.cos(a + 1.6) * rand(80, 140), Math.sin(a + 1.6) * rand(80, 140), 0.5, 2.5, '#d9b54a', 6);
    shake = Math.max(shake, k === 'shotgun' ? 5 : k === 'launcher' ? 4 : 1.5);
    sfx[k]();
    if (player.mag[k] === 0 && player.reserve[k] > 0) startReload();
  }

  // ---------- 좀비 생성 ----------
  function waveScale() {
    const w = wave;
    const g = D.grow;
    return { hp: (1 + (w - 1) * 0.17 * g + Math.max(0, w - 10) * 0.12 * g) * D.hp, spd: Math.min(1.45, 1 + (w - 1) * 0.022 * g) * D.spd, dmg: (1 + (w - 1) * 0.06 * g) * D.dmg };
  }
  function pickType() {
    const w = wave, pool = [['walker', 10]];
    if (w >= 2) pool.push(['runner', 1 + w * 0.5]);
    if (w >= 4) pool.push(['spitter', 1 + w * 0.2]);
    if (w >= 5) pool.push(['brute', 0.5 + w * 0.16]);
    if (w >= 6) pool.push(['boomer', 1 + w * 0.2]);
    let t = pool.reduce((s, p) => s + p[1], 0), r = Math.random() * t;
    for (const [k, v] of pool) if ((r -= v) <= 0) return k;
    return 'walker';
  }
  function spawnPoint() {
    for (let tries = 0; tries < 40; tries++) {
      const cx = randi(1, MW - 2), cy = randi(1, MH - 2), i = idx(cx, cy);
      if (solid[i] || structAt[i] || flow[i] === Infinity) continue;
      const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE, d = dist(x, y, player.x, player.y);
      const onScreen = x > camX - 80 && x < camX + VW + 80 && y > camY - 80 && y < camY + VH + 80;
      if (d < 700 || d > 1700 || onScreen) continue;
      return { x, y };
    }
    return null;
  }
  function spawnZombie(type, x, y) {
    const T = ZT[type], sc = waveScale();
    const elite = type !== 'boss' && wave >= D.eliteWave && Math.random() < Math.min(0.35, 0.05 + (wave - D.eliteWave) * 0.02);
    const hp = T.hp * sc.hp * (elite ? 1.8 : 1) * (type === 'boss' ? 1 + Math.floor(wave / 5 - 1) * 0.6 : 1);
    zombies.push({
      type, x: x + rand(-10, 10), y: y + rand(-10, 10), r: T.r, hp, maxHp: hp, elite,
      speed: rand(T.speed[0], T.speed[1]) * sc.spd * (elite ? 1.15 : 1), dmg: T.dmg * sc.dmg, dmgMul: sc.dmg,
      reward: Math.round(T.reward * (elite ? 2 : 1) * (1 + wave * 0.04)), body: elite ? '#8a4a3a' : T.body, shirt: T.shirt[randi(0, T.shirt.length - 1)],
      angle: 0, t: rand(0, 10), atkT: rand(0, 0.5), hitT: 0, kx: 0, ky: 0, shootT: rand(1, 3), dead: false, stuckT: 0,
    });
  }
  function startWave() {
    wave++; phase = 'fight';
    toSpawn = waveTotal = Math.round((12 + wave * 6 + wave * wave * 0.35) * D.count);
    bossQueue = wave % 5 === 0 ? Math.floor(wave / 5) : 0;
    spawnT = 1;
    msg = { text: `WAVE ${wave}` + (bossQueue ? ' — 보스 출현!' : ''), t: 3, big: true };
    sfx.wave();
  }
  function updateWaves(dt) {
    if (phase === 'break') {
      breakT -= dt;
      if (breakT <= 0) startWave();
      return;
    }
    spawnT -= dt;
    const maxAlive = Math.min(Math.round((40 + wave * 6) * D.count), 190);
    if (spawnT <= 0 && (toSpawn > 0 || bossQueue > 0) && zombies.length < maxAlive) {
      spawnT = Math.max(0.1, (1.1 - wave * 0.05) * D.spawn) * rand(0.6, 1.3);
      const p = spawnPoint();
      if (p) {
        if (bossQueue > 0 && toSpawn < waveTotal * 0.8) { spawnZombie('boss', p.x, p.y); bossQueue--; }
        else {
          const n = Math.min(toSpawn, randi(1, 2 + Math.floor(wave / 4)));
          for (let i = 0; i < n; i++) spawnZombie(pickType(), p.x, p.y);
          toSpawn -= n;
        }
      }
    }
    if (toSpawn <= 0 && bossQueue <= 0 && zombies.length === 0) {
      phase = 'break'; breakT = D.brk;
      const bonus = 100 + wave * 30;
      cash += bonus; score += bonus;
      msg = { text: `WAVE ${wave} 클리어! 보너스 +$${bonus}`, t: 3.5, big: true };
      sfx.clear();
    }
  }

  // ---------- 좀비 AI ----------
  function updateZombie(z, dt) {
    z.t += dt; z.hitT -= dt; z.atkT -= dt;
    const dxp = player.x - z.x, dyp = player.y - z.y, dp = Math.hypot(dxp, dyp);
    let tx, ty;
    const cx = clamp(Math.floor(z.x / TILE), 0, MW - 1), cy = clamp(Math.floor(z.y / TILE), 0, MH - 1);
    let blockStruct = null;
    if (dp < TILE * 2.2) { tx = dxp; ty = dyp; }
    else {
      const ni = nextCell(cx, cy);
      if (ni < 0) { tx = dxp; ty = dyp; }
      else {
        const nx = ni % MW, ny = (ni / MW) | 0;
        tx = (nx + 0.5) * TILE - z.x; ty = (ny + 0.5) * TILE - z.y;
        if (structAt[ni]) blockStruct = structAt[ni];
      }
    }
    let mv = z.speed;
    // 스피터: 거리 유지 후 산성액 발사
    if (z.type === 'spitter' && dp < 300 && los(z.x, z.y, player.x, player.y)) {
      mv = dp < 200 ? -z.speed * 0.6 : 0; tx = dxp; ty = dyp;
      z.shootT -= dt;
      if (z.shootT <= 0) {
        z.shootT = rand(1.6, 2.4);
        const a = Math.atan2(dyp, dxp);
        bullets.push({ x: z.x, y: z.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg: z.dmg, life: 1.5, from: 'z', kind: 'acid', hits: [] });
        sfx.acid();
      }
    }
    const tl = Math.hypot(tx, ty) || 1;
    const ux = tx / tl, uy = ty / tl;
    z.angle += angDiff(z.angle, Math.atan2(ty, tx)) * Math.min(1, dt * 8);
    const ox = z.x, oy = z.y;
    // 근처 설치물에 막히면 공격
    let attackTarget = null;
    if (blockStruct && dist(z.x, z.y, blockStruct.x, blockStruct.y) < TILE * 0.5 + z.r + 10) attackTarget = blockStruct;
    if (!attackTarget) {
      for (let j = cy - 1; j <= cy + 1 && !attackTarget; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        if (i < 0 || j < 0 || i >= MW || j >= MH) continue;
        const s = structAt[idx(i, j)];
        if (s && s.type !== 'barricade' && dist(z.x, z.y, s.x, s.y) < TILE * 0.5 + z.r + 6) { attackTarget = s; break; }
      }
    }
    if (dp < z.r + player.r + 6) {
      mv = 0;
      if (z.type === 'boomer') { z.hp = 0; killZombie(z); return; }
      if (z.atkT <= 0) { z.atkT = z.type === 'boss' ? 1.1 : 0.9; hurtPlayer(z.dmg); z.lunge = 0.15; }
    } else if (attackTarget) {
      if (z.type === 'boomer') { z.hp = 0; killZombie(z); return; }
      mv *= 0.15;
      if (z.atkT <= 0) { z.atkT = 0.9; damageStruct(attackTarget, z.dmg * (z.type === 'boss' ? 3 : z.type === 'brute' ? 2 : 1)); z.lunge = 0.15; for (let i = 0; i < 3; i++) part(attackTarget.x, attackTarget.y, rand(-80, 80), rand(-80, 80), 0.3, 3, '#8a6a46', 4); }
    }
    z.lunge = Math.max(0, (z.lunge || 0) - dt);
    // 넉백 감쇠
    z.kx *= Math.pow(0.002, dt); z.ky *= Math.pow(0.002, dt);
    moveEnt(z, (ux * mv + z.kx) * dt, (uy * mv + z.ky) * dt);
    // 끼임 방지: 거의 못 움직이면 살짝 흔들기
    if (mv > 10 && Math.hypot(z.x - ox, z.y - oy) < mv * dt * 0.15) { z.stuckT += dt; if (z.stuckT > 0.6) { moveEnt(z, rand(-20, 20), rand(-20, 20)); z.stuckT = 0; } } else z.stuckT = 0;
    if (Math.random() < dt * 0.03) sfx.groan();
  }
  function separate() {
    for (const z of zombies) {
      forNear(z.x, z.y, (o) => {
        if (o === z || o.dead) return;
        const dx = o.x - z.x, dy = o.y - z.y, d2 = dx * dx + dy * dy, rr = z.r + o.r - 2;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.25, ux = dx / d, uy = dy / d;
          const wz = o.r / (z.r + o.r), wo = 1 - wz;
          z.x -= ux * push * wz * 2; z.y -= uy * push * wz * 2; o.x += ux * push * wo * 2; o.y += uy * push * wo * 2;
        }
      });
    }
    for (const z of zombies) collide(z);
  }

  // ---------- 설치물 ----------
  function canPlace(cx, cy) {
    if (cx <= 0 || cy <= 0 || cx >= MW - 1 || cy >= MH - 1) return false;
    const i = idx(cx, cy);
    if (solid[i] || structAt[i]) return false;
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    if (dist(x, y, player.x, player.y) > 280) return false;
    if (placing !== 'mine') {
      if (Math.abs(player.x - x) < TILE / 2 + player.r && Math.abs(player.y - y) < TILE / 2 + player.r) return false;
      for (const z of zombies) if (Math.abs(z.x - x) < TILE / 2 + z.r && Math.abs(z.y - y) < TILE / 2 + z.r) return false;
    } else if (mines.some((m) => m.cx === cx && m.cy === cy)) return false;
    return true;
  }
  function placeAt(cx, cy) {
    const B = BUILD[placing];
    if (cash < B.price) { sfx.nope(); msg = { text: '돈이 부족합니다', t: 1.5 }; placing = null; return; }
    if (!canPlace(cx, cy)) { sfx.nope(); return; }
    cash -= B.price;
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    if (placing === 'mine') mines.push({ x, y, cx, cy, t: 0, armed: 0.6 });
    else {
      const s = { type: placing, x, y, i: idx(cx, cy), hp: B.hp, maxHp: B.hp, lvl: 1, angle: -Math.PI / 2, fireT: 0, target: null, retarget: 0, hitT: 0, dead: false };
      structures.push(s); structAt[s.i] = s; flowDirty = true;
    }
    sfx.place();
    for (let i = 0; i < 8; i++) part(x, y, rand(-100, 100), rand(-100, 100), 0.4, 4, 'rgba(180,170,150,0.7)', 4);
    if (placing === 'mg' || placing === 'cannon') placing = null;
  }
  function turretStats(s) {
    const B = BUILD[s.type], l = s.lvl - 1;
    return { dmg: B.dmg * (1 + 0.55 * l), rate: B.rate * (1 - 0.17 * l), range: B.range + 40 * l, maxHp: B.hp * (1 + 0.45 * l) };
  }
  function updateStructures(dt) {
    for (const s of structures) {
      s.hitT -= dt;
      if (s.type === 'barricade' || s.dead) continue;
      const st = turretStats(s);
      s.fireT -= dt; s.retarget -= dt;
      if (s.retarget <= 0 || !s.target || s.target.dead) {
        s.retarget = 0.25; s.target = null; let bd = st.range;
        for (const z of zombies) {
          if (z.dead) continue;
          const d = dist(s.x, s.y, z.x, z.y);
          if (d < bd && los(s.x, s.y, z.x, z.y)) { bd = d; s.target = z; }
        }
      }
      if (s.target && !s.target.dead) {
        const z = s.target;
        if (dist(s.x, s.y, z.x, z.y) > st.range + 30) { s.target = null; continue; }
        const lead = s.type === 'cannon' ? dist(s.x, s.y, z.x, z.y) / 600 : 0;
        const want = Math.atan2(z.y - s.y, z.x - s.x);
        s.angle += angDiff(s.angle, want) * Math.min(1, dt * 12);
        if (Math.abs(angDiff(s.angle, want)) < 0.15 && s.fireT <= 0) {
          s.fireT = st.rate;
          const a = s.angle + rand(-0.04, 0.04), mx = s.x + Math.cos(a) * 26, my = s.y + Math.sin(a) * 26;
          if (s.type === 'mg') {
            bullets.push({ x: mx, y: my, vx: Math.cos(a) * 1400, vy: Math.sin(a) * 1400, dmg: st.dmg, life: 0.5, pierce: 0, hits: [], from: 't', kind: 'bullet' });
            sfx.turret();
          } else {
            const d = dist(s.x, s.y, z.x, z.y);
            bullets.push({ x: mx, y: my, vx: Math.cos(a) * 600, vy: Math.sin(a) * 600, dmg: st.dmg, life: d / 600 + 0.05, pierce: 0, hits: [], from: 't', kind: 'shell', explode: BUILD.cannon.splash });
            sfx.cannon(); shake = Math.max(shake, 2);
            void lead;
          }
          addLight(mx, my, 150, 0.7, 0.06);
          part(mx, my, Math.cos(a) * 50, Math.sin(a) * 50, 0.06, s.type === 'cannon' ? 16 : 8, '#fff3b0', 0, true);
        }
      }
    }
    if (structures.some((s) => s.dead)) structures = structures.filter((s) => !s.dead);
    // 지뢰
    for (const m of mines) {
      m.t += dt; m.armed -= dt;
      if (m.armed > 0) continue;
      let trig = false;
      forNear(m.x, m.y, (z) => { if (!z.dead && dist(z.x, z.y, m.x, m.y) < z.r + 16) { trig = true; return true; } });
      if (trig) { m.dead = true; explode(m.x, m.y, 115, 230); }
    }
    mines = mines.filter((m) => !m.dead);
  }
  function nearestStruct() {
    let bs = null, bd = 75;
    for (const s of structures) { const d = dist(s.x, s.y, player.x, player.y); if (d < bd) { bd = d; bs = s; } }
    return bs;
  }
  function interactCost(s) {
    if (!s) return null;
    if (s.type === 'barricade') return s.hp < s.maxHp ? { cost: 25, label: '수리' } : null;
    if (s.lvl < 3) return { cost: BUILD[s.type].upg[s.lvl - 1], label: `업그레이드 Lv${s.lvl}→${s.lvl + 1}` };
    return s.hp < s.maxHp ? { cost: 60, label: '수리' } : null;
  }
  function interact() {
    const s = nearestStruct(), c = interactCost(s);
    if (!c) return;
    if (cash < c.cost) { sfx.nope(); msg = { text: '돈이 부족합니다', t: 1.5 }; return; }
    cash -= c.cost;
    if (c.label === '수리') s.hp = s.maxHp;
    else { s.lvl++; const st = turretStats(s); s.maxHp = st.maxHp; s.hp = st.maxHp; floatText(s.x, s.y - 30, 'LEVEL ' + s.lvl, '#ffd54a', 18); }
    sfx.buy();
  }

  // ---------- 총알 ----------
  function updateBullets(dt) {
    for (const b of bullets) {
      b.life -= dt;
      const steps = 2;
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += (b.vx * dt) / steps; b.y += (b.vy * dt) / steps;
        if (wallAt(b.x, b.y)) {
          b.dead = true;
          if (b.explode) explode(b.x - b.vx * 0.01, b.y - b.vy * 0.01, b.explode, b.dmg);
          else if (b.kind === 'acid') blood(b.x, b.y, 5, 80, '#9fd23a');
          else for (let i = 0; i < 3; i++) part(b.x, b.y, rand(-90, 90), rand(-90, 90), 0.2, 2, '#ffd27a', 5, true);
          break;
        }
        if (b.from === 'z') {
          if (dist(b.x, b.y, player.x, player.y) < player.r + 6) { b.dead = true; hurtPlayer(b.dmg); blood(b.x, b.y, 6, 80, '#9fd23a'); break; }
          const cx = Math.floor(b.x / TILE), cy = Math.floor(b.y / TILE), st = structAt[idx(cx, cy)];
          if (st) { b.dead = true; damageStruct(st, b.dmg); blood(b.x, b.y, 6, 80, '#9fd23a'); }
          continue;
        }
        forNear(b.x, b.y, (z) => {
          if (z.dead || b.hits.includes(z)) return;
          if (dist(b.x, b.y, z.x, z.y) < z.r + 3) {
            if (b.explode) { b.dead = true; explode(b.x, b.y, b.explode, b.dmg); return true; }
            b.hits.push(z);
            const sp = Math.hypot(b.vx, b.vy);
            blood(b.x, b.y, 4, 120, z.type === 'spitter' || z.type === 'boomer' ? '#6a8a20' : '#7a1010');
            damageZombie(z, b.dmg, (b.vx / sp) * 90, (b.vy / sp) * 90);
            if (b.pierce > 0) b.pierce--; else { b.dead = true; return true; }
          }
        });
      }
      if (b.life <= 0 && !b.dead) { b.dead = true; if (b.explode) explode(b.x, b.y, b.explode, b.dmg); }
    }
    bullets = bullets.filter((b) => !b.dead);
  }

  // ================= 입력 =================
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, wx: 0, wy: 0 };
  window.addEventListener('keydown', (e) => {
    if (state !== 'play') return;
    keys[e.code] = true;
    if (e.code === 'KeyB') { toggleShop(); return; }
    if (shopOpen) { if (e.code === 'Escape') toggleShop(false); return; }
    if (e.code === 'Escape') { if (placing) placing = null; else paused = !paused; }
    if (e.code === 'KeyP') paused = !paused;
    if (paused) return;
    if (e.code.startsWith('Digit')) { const k = WEAPON_ORDER[+e.code.slice(5) - 1]; if (k) switchWeapon(k); }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyF') placing = placing === 'barricade' ? null : 'barricade';
    if (e.code === 'KeyG') placing = placing === 'mine' ? null : 'mine';
    if (e.code === 'KeyN' && phase === 'break') breakT = 0;
    if (e.code === 'KeyM') muted = !muted;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; if (state === 'play' && !shopOpen) paused = true; });
  cv.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener('mousedown', (e) => {
    audio();
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.wx = camX + mouse.x / view; mouse.wy = camY + mouse.y / view;
    if (state !== 'play' || shopOpen) return;
    if (paused) { paused = false; return; }
    if (e.button === 2) { placing = null; return; }
    if (placing) { placeAt(Math.floor(mouse.wx / TILE), Math.floor(mouse.wy / TILE)); return; }
    mouse.down = true;
    player.angle = Math.atan2(mouse.wy - player.y, mouse.wx - player.x);
    fire(); // 짧은 클릭도 바로 한 발
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => {
    if (state !== 'play' || paused) return;
    const owned = WEAPON_ORDER.filter((k) => player.owned[k]);
    const i = owned.indexOf(player.weapon);
    switchWeapon(owned[(i + (e.deltaY > 0 ? 1 : -1) + owned.length) % owned.length]);
  }, { passive: true });

  // ================= 상점 UI =================
  const $ = (id) => document.getElementById(id);
  function toggleShop(force) {
    shopOpen = force ?? !shopOpen;
    mouse.down = false;
    $('shop').classList.toggle('hidden', !shopOpen);
    if (shopOpen) { placing = null; renderShop(); }
  }
  $('shop-close').onclick = () => toggleShop(false);
  function renderShop() {
    $('shop-cash').textContent = '$ ' + fmt(cash);
    const body = $('shop-body'); body.innerHTML = '';
    const sec = (title) => { const d = document.createElement('div'); d.className = 'sec'; d.innerHTML = `<h3>${title}</h3><div class="grid"></div>`; body.appendChild(d); return d.querySelector('.grid'); };
    const item = (grid, name, price, desc, enabled, onClick, owned) => {
      const b = document.createElement('button'); b.className = 'item' + (owned ? ' owned' : '');
      b.innerHTML = `<span class="pr">${typeof price === 'number' ? '$' + fmt(price) : price}</span><div class="nm">${name}</div><div class="ds">${desc}</div>`;
      b.disabled = !enabled; b.onclick = () => { audio(); onClick(); }; grid.appendChild(b);
    };
    const g1 = sec('무기');
    WEAPON_ORDER.forEach((k, i) => {
      const w = WEAPONS[k];
      if (player.owned[k]) item(g1, `${i + 1}. ${w.name}`, '보유', `${w.desc} · 피해 ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''}`, true, () => { switchWeapon(k); toggleShop(false); }, true);
      else item(g1, `${i + 1}. ${w.name}`, w.price, `${w.desc} · 피해 ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''}`, cash >= w.price, () => {
        cash -= w.price; player.owned[k] = true; player.mag[k] = w.mag; player.reserve[k] = w.ammoAmt; switchWeapon(k); sfx.buy(); renderShop();
      });
    });
    const g2 = sec('탄약');
    WEAPON_ORDER.slice(1).forEach((k) => {
      const w = WEAPONS[k];
      if (!player.owned[k]) return;
      item(g2, w.name + ' 탄약', w.ammoPrice, `+${w.ammoAmt}발 · 현재 ${player.mag[k]} / ${player.reserve[k]}`, cash >= w.ammoPrice, () => { cash -= w.ammoPrice; player.reserve[k] += w.ammoAmt; sfx.buy(); renderShop(); });
    });
    if (!g2.children.length) g2.parentElement.querySelector('h3').textContent = '탄약 (무기를 사면 표시)';
    const g3 = sec('방어 시설 — 고른 뒤 맵을 클릭해서 설치');
    for (const k of ['barricade', 'mine', 'mg', 'cannon']) {
      const B = BUILD[k];
      item(g3, B.name, B.price, B.desc, cash >= B.price, () => { toggleShop(false); placing = k; });
    }
    const g4 = sec('생존');
    item(g4, '구급상자', 150, '체력 +50 회복', cash >= 150 && player.hp < player.maxHp, () => { cash -= 150; player.hp = Math.min(player.maxHp, player.hp + 50); sfx.buy(); renderShop(); });
    const hpPrice = 400 + maxHpBuys * 300;
    item(g4, '방탄 조끼', hpPrice, `최대 체력 +25 (현재 ${player.maxHp})`, cash >= hpPrice, () => { cash -= hpPrice; maxHpBuys++; player.maxHp += 25; player.hp += 25; sfx.buy(); renderShop(); });
  }

  // ================= 업데이트 =================
  function updatePlayer(dt) {
    let mx = 0, my = 0;
    if (keys.KeyW || keys.ArrowUp) my--; if (keys.KeyS || keys.ArrowDown) my++;
    if (keys.KeyA || keys.ArrowLeft) mx--; if (keys.KeyD || keys.ArrowRight) mx++;
    const ml = Math.hypot(mx, my);
    if (ml > 0) { mx /= ml; my /= ml; player.walk += dt * 12; }
    const pcx = Math.floor(player.x / TILE), pcy = Math.floor(player.y / TILE);
    moveEnt(player, mx * player.speed * dt, my * player.speed * dt);
    if (Math.floor(player.x / TILE) !== pcx || Math.floor(player.y / TILE) !== pcy) flowDirty = true;
    player.angle = Math.atan2(mouse.wy - player.y, mouse.wx - player.x);
    player.fireT -= dt;
    if (player.reloadT > 0) { player.reloadT -= dt; if (player.reloadT <= 0) { player.reloadT = 0; finishReload(); } }
    if (mouse.down && !placing) fire();
    // 아이템 줍기
    for (const p of pickups) {
      p.t += dt;
      if (dist(p.x, p.y, player.x, player.y) < 34) {
        p.dead = true; sfx.pickup();
        if (p.type === 'hp') { player.hp = Math.min(player.maxHp, player.hp + 30); floatText(p.x, p.y - 16, '체력 +30', '#ff7a8a'); }
        else { for (const k of WEAPON_ORDER.slice(1)) if (player.owned[k]) player.reserve[k] += WEAPONS[k].mag; floatText(p.x, p.y - 16, '탄약 보급', '#ffd54a'); }
      }
      if (p.t > 25) p.dead = true;
    }
    pickups = pickups.filter((p) => !p.dead);
  }

  function update(dt) {
    elapsed += dt;
    updatePlayer(dt);
    flowT -= dt;
    if (flowDirty && flowT <= 0) { computeFlow(); flowDirty = false; flowT = 0.15; }
    updateWaves(dt);
    buildHash();
    for (const z of zombies) if (!z.dead) updateZombie(z, dt);
    zombies = zombies.filter((z) => !z.dead);
    buildHash();
    separate();
    updateStructures(dt);
    updateBullets(dt);
    zombies = zombies.filter((z) => !z.dead);
    streakT -= dt; if (streakT <= 0) streak = 0;
  }
  function updateFx(dt) {
    for (const arr of [particles, glowParts]) for (const p of arr) { p.life -= dt; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; }
    particles = particles.filter((p) => p.life > 0); glowParts = glowParts.filter((p) => p.life > 0);
    if (particles.length > 1400) particles.splice(0, particles.length - 1400);
    for (const t of texts) { t.life -= dt; t.y -= 30 * dt; }
    texts = texts.filter((t) => t.life > 0);
    for (const l of lights) l.life -= dt;
    lights = lights.filter((l) => l.life > 0);
    shake *= Math.exp(-10 * dt);
    hurtFlash = Math.max(0, hurtFlash - dt * 0.9);
    if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
  }

  // ================= 그리기 =================
  function drawShadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 6, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }

  function drawPlayer() {
    const p = player, a = p.angle, k = p.weapon;
    drawShadow(p.x, p.y, 15);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    const bob = Math.sin(p.walk) * 2;
    // 다리
    ctx.fillStyle = '#2a2d24';
    ctx.fillRect(-6 + bob, -9, 8, 6); ctx.fillRect(-6 - bob, 3, 8, 6);
    // 배낭
    ctx.fillStyle = '#4a3a26'; roundRect(ctx, -16, -9, 9, 18, 3); ctx.fill();
    // 몸
    ctx.fillStyle = '#56603e'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
    // 총
    const len = { pistol: 16, smg: 24, shotgun: 28, rifle: 32, launcher: 30 }[k];
    const wid = { pistol: 4, smg: 5, shotgun: 6, rifle: 5, launcher: 9 }[k];
    ctx.fillStyle = '#1c1c1e'; ctx.fillRect(6, -wid / 2 + 3, len, wid);
    if (k === 'launcher') { ctx.fillStyle = '#3c4a2c'; ctx.fillRect(10, -2, len - 6, 10); }
    // 팔
    ctx.fillStyle = '#c99a7a';
    ctx.beginPath(); ctx.arc(10, 6, 3.5, 0, Math.PI * 2); ctx.arc(k === 'pistol' ? 12 : 18, 3, 3.5, 0, Math.PI * 2); ctx.fill();
    // 머리 + 모자
    ctx.fillStyle = '#c99a7a'; ctx.beginPath(); ctx.arc(1, 0, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a2a22'; ctx.beginPath(); ctx.arc(0, 0, 7.5, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
    ctx.fillRect(-1, -7.5, 4, 15); ctx.fillRect(3, -4, 6, 8);
    ctx.restore();
  }

  function drawZombie(z) {
    const big = z.type === 'boss' ? 1.55 : 1;
    const r = z.r * big;
    drawShadow(z.x, z.y, r);
    ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.angle); ctx.scale(big, big);
    const R = z.r, sw = Math.sin(z.t * 7) * 3, lunge = (z.lunge || 0) * 40;
    const white = z.hitT > 0;
    const body = white ? '#ffffff' : z.body;
    if (z.elite) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(0, 0, R + 8, 0, Math.PI * 2); ctx.fill(); }
    // 팔 (앞으로 뻗음)
    ctx.fillStyle = body;
    if (z.type !== 'spitter') {
      ctx.fillRect(R * 0.2, -R * 0.75 + sw * 0.5, R * 0.9 + lunge * 0.4, R * 0.32);
      ctx.fillRect(R * 0.2, R * 0.43 - sw * 0.5, R * 0.9 + lunge * 0.4, R * 0.32);
    }
    // 몸통/옷
    ctx.fillStyle = white ? '#ffffff' : z.shirt;
    ctx.beginPath(); ctx.ellipse(-R * 0.1, 0, R * 0.72, R * 0.95, 0, 0, Math.PI * 2); ctx.fill();
    if (z.type === 'boomer') {
      ctx.fillStyle = white ? '#fff' : '#a6c86a'; ctx.beginPath(); ctx.arc(-1, 0, R * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8e070';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.3) * R * 0.55, Math.sin(i * 1.3) * R * 0.55, R * 0.18 + Math.sin(z.t * 6 + i) * 1.2, 0, Math.PI * 2); ctx.fill(); }
    }
    if (z.type === 'brute' || z.type === 'boss') {
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(-R * 0.1, -R * 0.8, R * 0.38, 0, Math.PI * 2); ctx.arc(-R * 0.1, R * 0.8, R * 0.38, 0, Math.PI * 2); ctx.fill();
    }
    // 머리
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(R * 0.25, 0, R * 0.5, 0, Math.PI * 2); ctx.fill();
    if (z.type === 'spitter') { ctx.fillStyle = '#c8e040'; ctx.beginPath(); ctx.arc(R * 0.65, 0, R * 0.22, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = z.elite || z.type === 'boss' ? '#ff3020' : '#e0302a';
    ctx.fillRect(R * 0.45, -R * 0.25, 2.5, 2.5); ctx.fillRect(R * 0.45, R * 0.12, 2.5, 2.5);
    ctx.restore();
    if ((z.type === 'brute' || z.elite) && z.hp < z.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(z.x - 18, z.y - r - 12, 36, 4);
      ctx.fillStyle = '#e04030'; ctx.fillRect(z.x - 18, z.y - r - 12, 36 * Math.max(0, z.hp / z.maxHp), 4);
    }
  }

  function drawStruct(s) {
    const x = s.x, y = s.y, h = TILE / 2 - 2;
    if (s.type === 'barricade') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - h + 5, y - h + 6, h * 2, h * 2);
      ctx.fillStyle = s.hitT > 0 ? '#fff' : '#6f6650'; roundRect(ctx, x - h, y - h, h * 2, h * 2, 5); ctx.fill();
      ctx.fillStyle = '#857a5c';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { roundRect(ctx, x - h + 2 + j * 22 + (i % 2) * 6 - 3, y - h + 2 + i * 14, 18, 12, 4); ctx.fill(); }
      ctx.strokeStyle = '#5a3e22'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - h + 3, y - h + 3); ctx.lineTo(x + h - 3, y + h - 3); ctx.moveTo(x + h - 3, y - h + 3); ctx.lineTo(x - h + 3, y + h - 3); ctx.stroke();
      const dmg = 1 - s.hp / s.maxHp;
      if (dmg > 0.3) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, y - 14); ctx.lineTo(x + 2, y); ctx.lineTo(x - 4, y + 12); ctx.stroke(); }
      if (dmg > 0.65) { ctx.beginPath(); ctx.moveTo(x + 14, y - 10); ctx.lineTo(x + 4, y + 4); ctx.lineTo(x + 12, y + 16); ctx.stroke(); }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(x + 5, y + 6, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c2f33'; roundRect(ctx, x - 20, y - 20, 40, 40, 8); ctx.fill();
      ctx.fillStyle = '#44484e'; roundRect(ctx, x - 16, y - 16, 32, 32, 6); ctx.fill();
      ctx.fillStyle = '#8a8e94'; for (const [bx, by] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) { ctx.beginPath(); ctx.arc(x + bx, y + by, 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.save(); ctx.translate(x, y); ctx.rotate(s.angle);
      const col = s.hitT > 0 ? '#fff' : s.type === 'mg' ? '#5d6a4a' : '#5a4e3e';
      if (s.type === 'mg') {
        ctx.fillStyle = '#1a1a1c'; ctx.fillRect(4, -6, 26, 4); ctx.fillRect(4, 2, 26, 4);
        ctx.fillStyle = col; roundRect(ctx, -11, -10, 20, 20, 5); ctx.fill();
      } else {
        ctx.fillStyle = '#1a1a1c'; ctx.fillRect(4, -5, 32, 10);
        ctx.fillStyle = '#2a2a2c'; ctx.fillRect(30, -6.5, 7, 13);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffcf3a';
      for (let i = 0; i < s.lvl; i++) ctx.fillRect(-8 + i * 5, -2, 3, 4);
      ctx.restore();
    }
    if (s.hp < s.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 20, y - 30, 40, 4);
      ctx.fillStyle = s.hp / s.maxHp > 0.4 ? '#7fdc6a' : '#e0a030'; ctx.fillRect(x - 20, y - 30, 40 * (s.hp / s.maxHp), 4);
    }
  }

  function drawWorld(now) {
    const sx = shake > 0.3 ? rand(-shake, shake) : 0, sy = shake > 0.3 ? rand(-shake, shake) : 0;
    const rs = view * dpr;
    ctx.setTransform(rs, 0, 0, rs, (-camX + sx) * rs, (-camY + sy) * rs);
    ctx.imageSmoothingEnabled = true;
    // 배경
    const x0 = Math.max(0, Math.floor(camX)), y0 = Math.max(0, Math.floor(camY));
    const w = Math.min(WW - x0, Math.ceil(VW) + 2), h = Math.min(WH - y0, Math.ceil(VH) + 2);
    ctx.fillStyle = '#07080c'; ctx.fillRect(camX - 50, camY - 50, VW + 100, VH + 100);
    if (w > 0 && h > 0) ctx.drawImage(staticCv, x0, y0, w, h, x0, y0, w, h);
    const inView = (x, y, m = 60) => x > camX - m && x < camX + VW + m && y > camY - m && y < camY + VH + m;
    // 지뢰
    for (const m of mines) {
      if (!inView(m.x, m.y)) continue;
      ctx.fillStyle = '#3a3a30'; ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#55554a'; ctx.beginPath(); ctx.arc(m.x, m.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = m.armed > 0 || Math.sin(m.t * 8) > 0 ? '#ff3030' : '#601010'; ctx.beginPath(); ctx.arc(m.x, m.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // 아이템
    for (const p of pickups) {
      if (!inView(p.x, p.y) || (p.t > 20 && Math.sin(p.t * 20) > 0)) continue;
      const bob = Math.sin(p.t * 4) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(p.x - 10, p.y + 4, 22, 8);
      if (p.type === 'hp') { ctx.fillStyle = '#eee'; ctx.fillRect(p.x - 11, p.y - 11 + bob, 22, 18); ctx.fillStyle = '#d02020'; ctx.fillRect(p.x - 2.5, p.y - 8 + bob, 5, 12); ctx.fillRect(p.x - 6.5, p.y - 4.5 + bob, 13, 5); }
      else { ctx.fillStyle = '#5a6a32'; ctx.fillRect(p.x - 12, p.y - 10 + bob, 24, 16); ctx.fillStyle = '#d9b54a'; for (let i = 0; i < 4; i++) ctx.fillRect(p.x - 9 + i * 5, p.y - 7 + bob, 3, 10); }
    }
    for (const s of structures) if (s.type === 'barricade' && inView(s.x, s.y)) drawStruct(s);
    // 핏방울 등
    for (const p of particles) { if (!inView(p.x, p.y, 20)) continue; ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.5); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    for (const z of zombies) if (inView(z.x, z.y)) drawZombie(z);
    drawPlayer();
    for (const s of structures) if (s.type !== 'barricade' && inView(s.x, s.y)) drawStruct(s);
    // 총알
    for (const b of bullets) {
      if (b.kind === 'acid') { ctx.fillStyle = '#a8e040'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill(); continue; }
      if (b.kind === 'grenade' || b.kind === 'shell') { ctx.fillStyle = '#2a2a22'; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill(); part(b.x, b.y, rand(-20, 20), rand(-20, 20), 0.35, 5, 'rgba(150,150,140,0.5)', 2); continue; }
      const sp = Math.hypot(b.vx, b.vy), lx = (b.vx / sp) * 18, ly = (b.vy / sp) * 18;
      ctx.strokeStyle = b.from === 't' ? 'rgba(160,230,255,0.9)' : 'rgba(255,230,150,0.95)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(b.x - lx, b.y - ly); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // 설치 미리보기
    if (placing) {
      const cx = Math.floor(mouse.wx / TILE), cy = Math.floor(mouse.wy / TILE), ok = canPlace(cx, cy) && cash >= BUILD[placing].price;
      ctx.fillStyle = ok ? 'rgba(120,230,110,0.3)' : 'rgba(240,80,70,0.3)';
      ctx.strokeStyle = ok ? '#7fdc6a' : '#f05040'; ctx.lineWidth = 2;
      ctx.fillRect(cx * TILE, cy * TILE, TILE, TILE); ctx.strokeRect(cx * TILE + 1, cy * TILE + 1, TILE - 2, TILE - 2);
      if (placing === 'mg' || placing === 'cannon') { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc((cx + 0.5) * TILE, (cy + 0.5) * TILE, BUILD[placing].range, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(player.x, player.y, 280, 0, Math.PI * 2); ctx.stroke();
    }

    drawLighting(now, sx, sy);

    // 빛나는 효과 (조명 위)
    ctx.setTransform(rs, 0, 0, rs, (-camX + sx) * rs, (-camY + sy) * rs);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of glowParts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + p.life / p.max * 0.5), 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // 떠오르는 글자
    for (const t of texts) { ctx.globalAlpha = Math.min(1, t.life * 2); txt(t.text, t.x, t.y, t.size, t.color); }
    ctx.globalAlpha = 1;
    // E 상호작용 안내
    const ns = nearestStruct(), ic = interactCost(ns);
    if (ic) txt(`E: ${ic.label} $${ic.cost}`, ns.x, ns.y - 40, 13, cash >= ic.cost ? '#ffd54a' : '#ff8070');
  }

  function drawLighting(now, sx, sy) {
    const L = lctx, s = view / 2, W2 = lightCv.width, H2 = lightCv.height;
    const toL = (x, y) => [(x - camX + sx) * s, (y - camY + sy) * s];
    L.globalCompositeOperation = 'source-over';
    L.clearRect(0, 0, W2, H2);
    L.fillStyle = 'rgba(3,5,12,0.74)'; L.fillRect(0, 0, W2, H2);
    L.globalCompositeOperation = 'destination-out';
    const glow = (x, y, r, a) => {
      const [lx, ly] = toL(x, y), lr = r * s;
      if (lx < -lr || ly < -lr || lx > W2 + lr || ly > H2 + lr) return;
      const g = L.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.5})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      L.fillStyle = g; L.beginPath(); L.arc(lx, ly, lr, 0, Math.PI * 2); L.fill();
    };
    glow(player.x, player.y, 300, 0.9);
    // 손전등
    const [px, py] = toL(player.x, player.y), fl = 620 * s;
    const g = L.createRadialGradient(px, py, 0, px, py, fl);
    g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.7, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = g; L.beginPath(); L.moveTo(px, py); L.arc(px, py, fl, player.angle - 0.42, player.angle + 0.42); L.closePath(); L.fill();
    const t = now / 1000;
    for (const l of lamps) { if (l.broken) continue; const flick = Math.sin(t * 13 + l.f) > 0.97 ? 0.3 : 0.62; glow(l.x, l.y, 230, flick); }
    for (const st of structures) if (st.type !== 'barricade') glow(st.x, st.y, 120, 0.5);
    for (const m of mines) glow(m.x, m.y, 24, 0.4);
    for (const l of lights) glow(l.x, l.y, l.r, l.a * (l.life / l.max));
    for (const b of bullets) if (b.kind !== 'bullet') glow(b.x, b.y, 60, 0.5);
    L.globalCompositeOperation = 'source-over';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(lightCv, 0, 0, cssW, cssH);
  }

  function txt(str, x, y, size, color = '#fff', align = 'center', weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  function drawHUD(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 피격/저체력 비네트
    const low = player.hp / player.maxHp < 0.3 ? (0.25 + Math.sin(now / 200) * 0.1) : 0;
    const vig = Math.max(hurtFlash, low);
    if (vig > 0) {
      const g = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.3, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.7);
      g.addColorStop(0, 'rgba(160,0,0,0)'); g.addColorStop(1, `rgba(160,0,0,${vig})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
    }
    // 웨이브 정보
    txt(`WAVE ${wave}`, 22, 30, 28, '#e8d9a0', 'left', 900);
    txt(D.label, 22 + ctx.measureText(`WAVE ${wave}`).width + 12, 31, 14, D.color, 'left', 800);
    if (phase === 'break') txt(`다음 웨이브까지 ${Math.ceil(breakT)}초  ·  N: 바로 시작`, 22, 60, 15, '#9fe68a', 'left', 700);
    else txt(`남은 좀비 ${toSpawn + bossQueue + zombies.length}`, 22, 60, 15, '#ff9a8a', 'left', 700);
    txt(`처치 ${fmt(kills)}  ·  점수 ${fmt(score)}`, 22, 84, 13, 'rgba(255,255,255,0.6)', 'left', 600);
    // 돈 + 연속 처치
    txt('$ ' + fmt(cash), cssW / 2, 30, 28, '#7fdc6a', 'center', 900);
    if (streak >= 8) txt(`연속 처치 ${streak}  ×${(1 + Math.min(3, Math.floor(streak / 8) * 0.5)).toFixed(1)}`, cssW / 2, 60, 15, '#ffd54a');
    // 보스 체력
    const boss = zombies.find((z) => z.type === 'boss');
    if (boss) {
      const bw = Math.min(420, cssW * 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cssW / 2 - bw / 2, 82, bw, 12);
      ctx.fillStyle = '#c02a20'; ctx.fillRect(cssW / 2 - bw / 2, 82, bw * Math.max(0, boss.hp / boss.maxHp), 12);
      txt('거대 좀비', cssW / 2, 108, 13, '#ff8a7a');
    }
    // 체력바
    const wide = cssW >= 1100;
    const hbW = wide ? 260 : Math.min(260, cssW - 44), hbX = 22, hbY = wide ? cssH - 40 : cssH - 100;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, hbX - 3, hbY - 3, hbW + 6, 22, 6); ctx.fill();
    ctx.fillStyle = player.hp / player.maxHp > 0.3 ? '#c83a30' : '#ff4030'; ctx.fillRect(hbX, hbY, hbW * (player.hp / player.maxHp), 16);
    txt(`${Math.ceil(player.hp)} / ${player.maxHp}`, hbX + hbW / 2, hbY + 8, 12, '#fff');
    txt('체력', hbX, hbY - 14, 12, 'rgba(255,255,255,0.6)', 'left', 700);
    // 무기 슬롯
    const slotW = Math.min(92, (cssW - 40) / WEAPON_ORDER.length - 6), total = WEAPON_ORDER.length * (slotW + 6), sx0 = cssW / 2 - total / 2;
    WEAPON_ORDER.forEach((k, i) => {
      const x = sx0 + i * (slotW + 6), y = cssH - 62, owned = player.owned[k], cur = player.weapon === k;
      ctx.fillStyle = cur ? 'rgba(217,194,122,0.25)' : 'rgba(0,0,0,0.5)'; roundRect(ctx, x, y, slotW, 48, 8); ctx.fill();
      ctx.strokeStyle = cur ? '#d9c27a' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = cur ? 2 : 1; roundRect(ctx, x, y, slotW, 48, 8); ctx.stroke();
      ctx.globalAlpha = owned ? 1 : 0.35;
      txt(slotW < 80 ? `${i + 1}` + WEAPONS[k].name.slice(0, 3) : `${i + 1} ${WEAPONS[k].name}`, x + slotW / 2, y + 15, slotW < 80 ? 11 : 12, cur ? '#ffe9a0' : '#ddd', 'center', 700);
      if (owned) txt(k === 'pistol' ? `${player.mag[k]} / ∞` : `${player.mag[k]} / ${player.reserve[k]}`, x + slotW / 2, y + 34, 14, player.mag[k] === 0 ? '#ff7060' : '#fff');
      else txt('$' + fmt(WEAPONS[k].price), x + slotW / 2, y + 34, 12, '#9a9483', 'center', 700);
      ctx.globalAlpha = 1;
      if (cur && player.reloadT > 0) { ctx.fillStyle = '#d9c27a'; ctx.fillRect(x + 6, y + 42, (slotW - 12) * (1 - player.reloadT / WEAPONS[k].reload), 3); }
    });
    // 도움말
    if (wide) txt('B 상점 · F 바리케이드 · G 지뢰 · E 업그레이드/수리 · R 재장전', cssW - 22, cssH - 22, 12, 'rgba(255,255,255,0.5)', 'right', 600);
    if (placing) txt(`${BUILD[placing].name} 설치 중 ($${BUILD[placing].price}) — 클릭: 설치 · 우클릭/Esc: 취소`, cssW / 2, wide ? cssH - 86 : cssH - 140, wide ? 15 : 12, '#9fe68a');
    // 미니맵
    drawMinimap();
    // 메시지
    if (msg) { ctx.globalAlpha = Math.min(1, msg.t * 2); txt(msg.text, cssW / 2, cssH * 0.28, msg.big ? 38 : 20, msg.big ? '#e8d9a0' : '#fff', 'center', 900); ctx.globalAlpha = 1; }
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, cssW, cssH);
      txt('일시정지', cssW / 2, cssH / 2 - 20, 44); txt('클릭하거나 P를 누르면 계속', cssW / 2, cssH / 2 + 26, 16, '#ccc', 'center', 600);
    }
    // 조준점
    if (!placing) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
      const r = 9 + (player.reloadT > 0 ? 4 : 0);
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, r, 0, Math.PI * 2); ctx.moveTo(mouse.x - r - 5, mouse.y); ctx.lineTo(mouse.x - r + 3, mouse.y);
      ctx.moveTo(mouse.x + r - 3, mouse.y); ctx.lineTo(mouse.x + r + 5, mouse.y); ctx.moveTo(mouse.x, mouse.y - r - 5); ctx.lineTo(mouse.x, mouse.y - r + 3);
      ctx.moveTo(mouse.x, mouse.y + r - 3); ctx.lineTo(mouse.x, mouse.y + r + 5); ctx.stroke();
    }
  }

  function drawMinimap() {
    const size = Math.min(190, cssW * 0.2), x = cssW - size - 18, y = 18, s = size / WW;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.85;
    ctx.drawImage(miniCv, x, y, size, size);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + camX * s, y + camY * s, VW * s, VH * s);
    for (const st of structures) { ctx.fillStyle = st.type === 'barricade' ? '#b08a50' : '#60c0ff'; ctx.fillRect(x + st.x * s - 1.5, y + st.y * s - 1.5, 3, 3); }
    for (const z of zombies) { ctx.fillStyle = z.type === 'boss' ? '#ff00ff' : '#ff3a2a'; const r = z.type === 'boss' ? 4 : 2; ctx.fillRect(x + z.x * s - r / 2, y + z.y * s - r / 2, r, r); }
    for (const p of pickups) { ctx.fillStyle = '#ffd54a'; ctx.fillRect(x + p.x * s - 1, y + p.y * s - 1, 2, 2); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + player.x * s, y + player.y * s, 3, 0, Math.PI * 2); ctx.fill();
  }

  // ================= 화면 전환 =================
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function rankTable(k, highlightId) {
    const list = rankOf(loadRecords(), k).slice(0, 10);
    if (!list.length) return `<div class="rank-empty">아직 ${DIFFS[k].label} 기록이 없어요. 첫 기록을 남겨보세요!</div>`;
    const rows = list.map((r, i) => {
      const mm = Math.floor(r.time / 60), ss = Math.floor(r.time % 60);
      const medal = ['🥇', '🥈', '🥉'][i] || (i + 1);
      return `<tr class="${r.id === highlightId ? 'me' : ''}"><td>${medal}</td><td class="nm">${esc(r.name)}</td><td>${fmt(r.score)}</td><td>W${r.wave}</td><td>${fmt(r.kills)}</td><td>${mm}:${String(ss).padStart(2, '0')}</td><td class="dt">${esc(r.date)}</td></tr>`;
    }).join('');
    return `<table class="rank"><thead><tr><th>#</th><th>이름</th><th>점수</th><th>웨이브</th><th>처치</th><th>시간</th><th>날짜</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  let titleTab = diffKey;
  function renderTitle() {
    document.querySelectorAll('#diff-select .diff').forEach((b) => b.classList.toggle('on', b.dataset.k === diffKey));
    $('diff-desc').textContent = D.desc + ` · 시작 자금 $${D.cash}`;
    document.querySelectorAll('#title-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === titleTab));
    $('title-rank').innerHTML = rankTable(titleTab);
  }
  document.querySelectorAll('#diff-select .diff').forEach((b) => b.onclick = () => {
    diffKey = b.dataset.k; D = DIFFS[diffKey]; titleTab = diffKey;
    try { localStorage.setItem('last-block-diff', diffKey); } catch {}
    renderTitle();
  });
  document.querySelectorAll('#title-tabs button').forEach((b) => b.onclick = () => { titleTab = b.dataset.k; renderTitle(); });
  try { $('player-name').value = localStorage.getItem(NAME_KEY) || ''; } catch {}
  $('player-name').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('start-btn').click(); });
  renderTitle();
  function playerName() {
    const n = $('player-name').value.trim().slice(0, 12) || '익명 생존자';
    try { localStorage.setItem(NAME_KEY, $('player-name').value.trim().slice(0, 12)); } catch {}
    return n;
  }
  function begin() { audio(); newGame(); state = 'play'; $('title').classList.add('hidden'); $('over').classList.add('hidden'); }
  $('start-btn').onclick = begin;
  $('restart-btn').onclick = begin;
  $('menu-btn').onclick = () => { state = 'title'; newGame(); $('over').classList.add('hidden'); titleTab = diffKey; renderTitle(); $('title').classList.remove('hidden'); };
  function gameOver() {
    state = 'over'; mouse.down = false; placing = null; toggleShop(false);
    const prev = rankOf(loadRecords(), diffKey)[0];
    const d = new Date();
    const rec = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), name: playerName(), diff: diffKey, score, wave, kills, time: Math.floor(elapsed),
      date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` };
    saveRecord(rec);
    const ranked = rankOf(loadRecords(), diffKey), pos = ranked.findIndex((r) => r.id === rec.id) + 1;
    const mm = Math.floor(elapsed / 60), ss = Math.floor(elapsed % 60);
    $('over-stats').innerHTML = `<span>난이도</span><b style="color:${D.color}">${D.label}</b><span>도달 웨이브</span><b>${wave}</b><span>처치</span><b>${fmt(kills)}</b><span>점수</span><b>${fmt(score)}</b><span>생존 시간</span><b>${mm}분 ${ss}초</b><span>이번 순위</span><b>${pos ? pos + '위' : '-'} / ${ranked.length}판</b>`;
    $('over-sub').textContent = !prev || score > prev.score ? `★ ${D.label} 신기록! 하지만 도시는 아직 좀비의 것이다…` : '도시는 결국 좀비의 것이 되었다…';
    $('over-rank-title').textContent = `${D.label} 순위 TOP 10`;
    $('over-rank').innerHTML = rankTable(diffKey, rec.id);
    setTimeout(() => $('over').classList.remove('hidden'), 1200);
  }

  // ================= 메인 루프 =================
  newGame();
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    // 카메라 (조준 방향으로 살짝 앞서감)
    const leadX = (mouse.x / view + camX - player.x) * 0.18, leadY = (mouse.y / view + camY - player.y) * 0.18;
    const tx = clamp(player.x + clamp(leadX, -160, 160) - VW / 2, 0, Math.max(0, WW - VW)), ty = clamp(player.y + clamp(leadY, -120, 120) - VH / 2, 0, Math.max(0, WH - VH));
    camX += (tx - camX) * Math.min(1, dt * 8); camY += (ty - camY) * Math.min(1, dt * 8);
    mouse.wx = camX + mouse.x / view; mouse.wy = camY + mouse.y / view;
    if (state === 'play' && !paused && !shopOpen) update(dt);
    if (!paused && !shopOpen) updateFx(dt);
    if (shopOpen) $('shop-cash').textContent = '$ ' + fmt(cash);
    drawWorld(now);
    drawHUD(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 상태 확인용 (읽기 전용)
  window.__lb = { get state() { return { state, wave, phase, zombies: zombies.length, cash, hp: player.hp, structures: structures.length }; } };
})();
