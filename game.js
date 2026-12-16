// LAST BLOCK — 탑다운 좀비 시티 생존
// 큰 도시 맵, 무한 웨이브(점점 어려워짐), 무기/터렛/바리케이드/지뢰 구매.
(() => {
  'use strict';

  // ================= 기본 설정 =================
  const MAP = window.LBMap;
  const { TILE, MW, MH, WW, WH } = MAP;
  const cv = document.getElementById('game');
  let ctx = cv.getContext('2d'); // 도감 그림을 그릴 때 잠깐 바꿔 쓴다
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
    sniper: () => canPlay('sniper', 60) && (noise(0.2, 0.28, 1500), tone(420, 60, 0.16, 'square', 0.07)),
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
    scream: () => canPlay('scream', 400) && (tone(1500, 700, 0.6, 'sawtooth', 0.04), tone(1130, 600, 0.6, 'sawtooth', 0.04)),
    acid: () => canPlay('acid', 120) && tone(300, 900, 0.12, 'sine', 0.06),
    hit: () => canPlay('hit', 35) && noise(0.04, 0.08, 900),
  };

  // ================= 맵 (map.js) =================
  const { solid, lamps, START } = MAP;
  const structAt = new Array(MW * MH).fill(null);
  const idx = (x, y) => y * MW + x;
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const bloodDecal = (x, y, r, color = 'rgba(95,12,12,0.55)') => MAP.decal(x, y, r, color);

  // ================= 정의: 무기/설치물/좀비 =================
  const WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'launcher'];
  const WEAPONS = {
    pistol:   { name: '권총',       dmg: 26,  rate: 0.24,  mag: 100, reload: 0.9, spread: 0.03, speed: 1300, pellets: 1, pierce: 0, price: 0,    ammoPrice: 0,   ammoAmt: 0,   desc: '무한 탄약' },
    smg:      { name: '기관단총',   dmg: 15,  rate: 0.072, mag: 100, reload: 1.5, spread: 0.09, speed: 1300, pellets: 1, pierce: 0, price: 600,  ammoPrice: 80,  ammoAmt: 900, desc: '빠른 연사' },
    shotgun:  { name: '산탄총',     dmg: 16,  rate: 0.7,   mag: 20,  reload: 1.8, spread: 0.22, speed: 1100, pellets: 8, pierce: 0, price: 1000, ammoPrice: 100, ammoAmt: 180,  desc: '근거리 산탄 8발' },
    rifle:    { name: '돌격소총',   dmg: 40,  rate: 0.105, mag: 100, reload: 1.7, spread: 0.035, speed: 1700, pellets: 1, pierce: 2, price: 1800, ammoPrice: 150, ammoAmt: 900, desc: '강력 · 3마리 관통' },
    launcher: { name: '유탄발사기', dmg: 170, rate: 0.8,   mag: 8,  reload: 2.2, spread: 0.02, speed: 760,  pellets: 1, pierce: 0, explode: 110, price: 3000, ammoPrice: 250, ammoAmt: 20, desc: '광역 폭발' },
    sniper:   { name: '저격총',     dmg: 210, rate: 0.55,  mag: 12,  reload: 1.5, spread: 0.004, speed: 1900, pellets: 1, pierce: 2, price: 0, ammoPrice: 120, ammoAmt: 120, desc: '저격수 전용' }, // 플레이어는 못 산다
  };
  const BUILD = {
    barricade: { name: '바리케이드', price: 60,   hp: 380, upg: 50, desc: '길을 막는 벽 · 마우스로 가리키고 E로 무한 업그레이드 (단축키 F)' },
    mine:      { name: '지뢰',       price: 100,  desc: '밟으면 큰 폭발 (단축키 G)' },
    mg:        { name: '기관총 터렛', price: 500,  hp: 450, range: 340, rate: 0.13, dmg: 16, upg: 400, desc: '자동 조준 연사 · E로 무한 업그레이드, T 수리, X 철거' },
    cannon:    { name: '캐논 터렛',  price: 1400, hp: 630, range: 430, rate: 1.3, dmg: 120, splash: 85, upg: 900, desc: '느리지만 광역 폭발 포탄' },
  };
  const ZT = {
    walker:  { hp: 70,   speed: [50, 72],   r: 14, dmg: 10, reward: 10,  body: '#5f7a4e', shirt: ['#4a4f6a', '#6a4a3a', '#5a5a5a', '#3f5a5a'] },
    runner:  { hp: 45,   speed: [122, 148], r: 12, dmg: 8,  reward: 15,  body: '#7d8a5c', shirt: ['#7a2a2a', '#2a2a2a'] },
    spitter: { hp: 85,   speed: [58, 66],   r: 14, dmg: 12, reward: 25,  body: '#8fa23a', shirt: ['#3a4a20'] },
    brute:   { hp: 460,  speed: [42, 50],   r: 20, dmg: 28, reward: 60,  body: '#4f6440', shirt: ['#3a3026'] },
    boomer:  { hp: 100,  speed: [66, 76],   r: 17, dmg: 0,  reward: 30,  body: '#86b05a', shirt: ['#6a7a3a'] },
    crawler: { hp: 32,   speed: [88, 108],  r: 10, dmg: 6,  reward: 8,   body: '#6f7a52', shirt: ['#4a3a30', '#3a3f4a'] },
    armored: { hp: 170,  speed: [46, 56],   r: 15, dmg: 14, reward: 35,  body: '#5a7050', shirt: ['#23282f'] },
    charger: { hp: 210,  speed: [54, 62],   r: 18, dmg: 22, reward: 45,  body: '#8a5a44', shirt: ['#4a2420'] },
    screamer:{ hp: 95,   speed: [62, 72],   r: 13, dmg: 6,  reward: 35,  body: '#b9bfae', shirt: ['#4a3a5a'] },
    splitter:{ hp: 150,  speed: [52, 60],   r: 17, dmg: 12, reward: 30,  body: '#8f6a7a', shirt: ['#5a3a48'] },
    healer:  { hp: 130,  speed: [54, 62],   r: 14, dmg: 6,  reward: 40,  body: '#6fa08a', shirt: ['#d5d8d0'] },
    wrecker: { hp: 260,  speed: [46, 54],   r: 18, dmg: 20, reward: 50,  body: '#7a7468', shirt: ['#3a3f46'] },
    boss:    { hp: 3600, speed: [56, 60],   r: 23, dmg: 42, reward: 600, body: '#3f4f33', shirt: ['#2a1a1a'] },
    // 16웨이브부터
    shielder:{ hp: 190,  speed: [48, 56],   r: 16, dmg: 14, reward: 45,  body: '#5f6f5a', shirt: ['#2b3a4c'] },
    leaper:  { hp: 110,  speed: [84, 98],   r: 13, dmg: 16, reward: 40,  body: '#7c8f4a', shirt: ['#4f2f1c'] },
    gasser:  { hp: 140,  speed: [56, 64],   r: 16, dmg: 10, reward: 40,  body: '#7a6f9a', shirt: ['#3f2f5a'] },
    commander:{ hp: 320, speed: [52, 58],   r: 17, dmg: 16, reward: 90,  body: '#8a7a4a', shirt: ['#6a1f1f'] },
    mutator: { hp: 200,  speed: [54, 60],   r: 15, dmg: 10, reward: 80,  body: '#a06ab0', shirt: ['#2a1f3a'] },
    tyrant:  { hp: 5200, speed: [60, 64],   r: 24, dmg: 46, reward: 1500, body: '#5a2f2f', shirt: ['#1a1214'] },
  };

  // 웨이브마다 처음 나오는 좀비 소개
  const DEBUT = {
    2: ['러너 — 빠르게 달려듦', '크롤러 — 떼로 기어옴'], 4: ['스피터 — 산성액을 뱉음', '방탄 좀비 — 총알 피해 절반, 폭발에 약함'],
    5: ['브루트 — 아주 튼튼함', '돌진 좀비 — 멈칫한 뒤 돌진'], 6: ['부머 — 다가와 자폭', '스크리머 — 비명으로 주변 좀비 가속'],
    7: ['분열 좀비 — 죽으면 크롤러 3마리', '파괴자 — 멀리서 돌을 던져 터렛을 부숨'], 8: ['치유 좀비 — 주변 좀비를 회복시킴'],
    16: ['방패 좀비 — 앞에서 쏜 총알을 막음', '도약 좀비 — 벽을 뛰어넘어 덮침'], 17: ['독가스 좀비 — 죽은 자리에 독이 남음'],
    18: ['지휘관 — 주변 좀비의 공격력과 방어력을 올림'], 19: ['변이술사 — 좀비를 강화 좀비로 바꿈'], 20: ['폭군 — 땅을 내리쳐 주변을 한꺼번에 공격'],
  };

  const isBoss = (z) => z.type === 'boss' || z.type === 'tyrant';
  // 1~15웨이브는 프롤로그. 그 뒤는 수를 줄이는 대신 좀비 하나하나가 세지고, 웨이브마다 주제가 있다
  const STORY_WAVE = 15;
  const THEMES = [
    { name: '방패 행렬', add: { shielder: 9, healer: 2 } },
    { name: '도약 습격', add: { leaper: 10, runner: 4 } },
    { name: '독안개', add: { gasser: 10, boomer: 3 } },
    { name: '지휘관의 부대', add: { commander: 3, armored: 6, shielder: 4 } },
    { name: '변이 실험', add: { mutator: 4, splitter: 5, brute: 4 } },
  ];
  const themeOf = (w) => (w > STORY_WAVE ? THEMES[(w - STORY_WAVE - 1) % THEMES.length] : null);

  // ================= 도감 =================
  const ZINFO = {
    walker: ['일반 좀비', '느리지만 숫자가 많아요.', '뭉치면 산탄총이나 지뢰로 한꺼번에 처리하세요.'],
    runner: ['러너', '아주 빠르게 달려들어요.', '멀리 있을 때 연사로 먼저 잡으세요.'],
    crawler: ['크롤러', '작고 빠르게, 떼로 기어와요.', '체력이 낮아서 기관단총이면 충분해요.'],
    spitter: ['스피터', '거리를 두고 산성액을 뱉어요.', '벽이나 건물 뒤로 피하고 먼저 노리세요.'],
    armored: ['방탄 좀비', '총알 피해를 절반만 받아요.', '지뢰, 유탄, 캐논 같은 폭발에 약해요.'],
    brute: ['브루트', '아주 튼튼하고 설치물을 잘 부숴요.', '거리를 벌리며 화력을 모으세요.'],
    charger: ['돌진 좀비', '잠깐 멈칫한 뒤 직선으로 돌진해요.', '붉어지면 옆으로 피하세요.'],
    boomer: ['부머', '가까이 오면 터져서 사람과 설치물을 다치게 해요.', '멀리서 터뜨리면 주변 좀비도 같이 죽어요.'],
    screamer: ['스크리머', '비명을 질러 주변 좀비를 빠르게 해요.', '무리보다 먼저 잡으세요.'],
    splitter: ['분열 좀비', '죽으면 크롤러 3마리로 나뉘어요.', '붙기 전에 멀리서 잡으세요.'],
    wrecker: ['파괴자', '사람보다 터렛을 먼저 노리고, 기관총 터렛보다 먼 거리에서 돌을 던져요.', '터렛만 믿지 말고 직접 나가서 잡으세요. 저격수가 있으면 찾아가서 잡아 줘요.'],
    healer: ['치유 좀비', '주변 좀비의 체력을 회복시켜요.', '이 좀비부터 잡아야 나머지가 죽어요.'],
    shielder: ['방패 좀비', '앞에서 날아온 총알을 거의 다 막아요.', '옆이나 뒤에서 쏘세요. 폭발과 저격총은 막지 못해요.'],
    leaper: ['도약 좀비', '몸을 웅크렸다가 바리케이드를 뛰어넘어 덮쳐요.', '떨어질 자리가 붉게 보여요. 구르기로 피하세요.'],
    gasser: ['독가스 좀비', '죽으면 그 자리에 독가스가 6초 동안 남아요.', '가까이에서 잡지 말고, 남은 가스는 돌아가세요.'],
    commander: ['지휘관', '가까운 좀비가 피해를 35% 덜 받고 30% 더 세게 때려요.', '금색 고리 한가운데에 있어요. 가장 먼저 잡으세요.'],
    mutator: ['변이술사', '5초마다 옆에 있는 좀비 하나를 강화 좀비로 바꿔요.', '오래 두면 무리 전체가 강해져요. 숨어 있을 때 먼저 잡으세요.'],
    tyrant: ['폭군', '20웨이브부터 5웨이브마다 나와요. 땅을 내리쳐 주변 사람과 설치물을 한꺼번에 때리고, 체력이 절반이 되면 빨라져요.', '붉은 원이 보이면 바로 밖으로 나가세요.'],
    boss: ['거대 좀비', '15웨이브까지 5웨이브마다 나와요. 체력과 공격력이 아주 높아요.', '저격수의 표식이 붙었을 때 집중 사격하세요.'],
  };
  const CODEX_KEY = 'last-block-codex';
  let codexSeen = (() => { try { const v = JSON.parse(localStorage.getItem(CODEX_KEY)); return new Set(Array.isArray(v) ? v.filter((k) => ZINFO[k] || /^job:(medic|mechanic|sniper|looter)$/.test(k)) : []); } catch { return new Set(); } })();
  let codexNew = null, codexOpen = false, codexTab = 'ally';
  function meet(type, name = ZINFO[type] && ZINFO[type][0]) { // 처음 만난 좀비나 처음 구한 직업(job:…)을 도감에 추가
    if (codexSeen.has(type)) return;
    codexSeen.add(type);
    codexNew = { names: [...(codexNew ? codexNew.names : []), name].slice(-3), t: 5 };
    try { localStorage.setItem(CODEX_KEY, JSON.stringify([...codexSeen])); } catch {}
  }

  // ================= 난이도 (하나로 통합, 예전 '어려움'보다 아주 조금 낮음) =================
  // hp/spd/dmg/count: 좀비 배율, spawn: 등장 간격 배율, grow: 웨이브당 성장 배율, brk: 쉬는 시간(초)
  const D = { hp: 1.7, spd: 1.2, dmg: 1.6, count: 1.5, spawn: 0.65, grow: 1.5, cash: 250, brk: 60, eliteWave: 4 };
  // 완화: 좀비 체력·공격력이 1웨이브 65%에서 6웨이브 90%까지 오르고, 14웨이브까지 90%, 15웨이브부터 100%. 좀비 수는 그대로
  const EASE = { from: 0.65, mid: 0.9, midWave: 6, fullWave: 15 };
  const ease = (w) => (w >= EASE.fullWave ? 1 : Math.min(EASE.mid, EASE.from + (EASE.mid - EASE.from) * (w - 1) / (EASE.midWave - 1)));

  // ================= 기록 (브라우저 localStorage) =================
  const REC_KEY = 'last-block-records', NAME_KEY = 'last-block-name';
  function loadRecords() { try { const r = JSON.parse(localStorage.getItem(REC_KEY)); return Array.isArray(r) ? r : []; } catch { return []; } }
  const TOP = 10; // 상위 10개만 저장하고 나머지는 지운다
  function storeTop(all) { const top = ranking(all).slice(0, TOP); try { localStorage.setItem(REC_KEY, JSON.stringify(top)); } catch {} return top; }
  function saveRecord(rec) { // 이번 순위를 돌려준다. 10위 밖이면 0
    return storeTop([...loadRecords(), rec]).findIndex((r) => r.id === rec.id) + 1;
  }
  const MODE = 'hard'; // 예전 어려움 기록과 같은 순위표를 이어서 쓴다
  function ranking(all) { return all.filter((r) => r.diff === MODE).sort((a, b) => b.score - a.score || b.wave - a.wave || a.time - b.time); }
  // 예전 버전이 남긴 데이터 정리: 10위 밖 기록, 쉬움·노멀 기록, 난이도 설정
  if (loadRecords().length) storeTop(loadRecords());
  try { localStorage.removeItem('last-block-diff'); } catch {}

  // ================= 게임 상태 =================
  let state = 'title';   // title | play | over
  let paused = false, shopOpen = false;
  let player, zombies, bullets, particles, glowParts, texts, structures, mines, pickups, lights;
  let cash, kills, score, wave, phase, breakT, toSpawn, spawnT, bossQueue, elapsed, streak, streakT, shakeT, shakeAmp, blastCd, hurtFlash, camX, camY;
  let pools = [], rings = [], births = [], shopNote = '';
  let allies = [], survivors = [], hasKit = false, kitWave = 2, allyNo = 0, radio = null, supplyT = 0;
  let waveTotal = 0, placing = null, flowT = 0, msg = null, maxHpBuys = 0;

  // 탐험: 가 본 곳만 미니맵에 보인다
  const FOG_R = 11, fogCv = document.createElement('canvas'), fogCtx = fogCv.getContext('2d');
  fogCv.width = MW; fogCv.height = MH;
  const explored = new Uint8Array(MW * MH);
  let exploredN = 0;
  const isExplored = (x, y) => explored[idx(clamp(Math.floor(x / TILE), 0, MW - 1), clamp(Math.floor(y / TILE), 0, MH - 1))] === 1;
  function reveal(x, y, r = FOG_R) {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    for (let j = Math.max(0, cy - r); j <= Math.min(MH - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(MW - 1, cx + r); i++) {
      const c = idx(i, j);
      if (!explored[c] && (i - cx) ** 2 + (j - cy) ** 2 <= r * r) { explored[c] = 1; exploredN++; fogCtx.clearRect(i, j, 1, 1); }
    }
  }
  function resetFog() { explored.fill(0); exploredN = 0; fogCtx.fillStyle = '#3a3d42'; fogCtx.fillRect(0, 0, MW, MH); }

  function newGame() {
    player = { x: START.x, y: START.y, r: 14, hp: 100, maxHp: 100, speed: 215, angle: 0, weapon: 'pistol', owned: { pistol: true },
      mag: { pistol: WEAPONS.pistol.mag }, reserve: { pistol: Infinity }, fireT: 0, reloadT: 0, walk: 0, inv: 0, lvl: 1, xp: 0, rollT: 0, rollCd: 0, rollX: 0, rollY: 0 };
    zombies = []; bullets = []; particles = []; glowParts = []; texts = []; mines = []; pickups = []; lights = [];
    for (const s of structures || []) structAt[s.i] = null;
    structures = []; pools = []; rings = []; births = []; shopNote = '';
    allies = []; survivors = []; hasKit = false; kitWave = randi(2, 3); allyNo = 0; radio = null; supplyT = 0; razing = null; waveDirs = [];
    MAP.clearDecals();
    cash = D.cash; kills = 0; score = 0; wave = 0; phase = 'break'; breakT = D.brk; toSpawn = 0; spawnT = 0; bossQueue = 0;
    elapsed = 0; streak = 0; streakT = 0; shakeT = 0; shakeAmp = 0; blastCd = 0; hurtFlash = 0; placing = null; maxHpBuys = 0;
    camX = player.x - VW / 2; camY = player.y - VH / 2;
    msg = { text: '준비 시간! B로 상점을 열어 방어를 준비하세요', t: 5 };
    resetFog(); reveal(player.x, player.y);
    computeFlow();
  }

  // ================= 이동/충돌 =================
  function blocked(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return true;
    const i = idx(cx, cy); return solid[i] !== 0 || structAt[i] !== null;
  }
  function wallAt(x, y) { // 총알·시야를 막는 것
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return true;
    return MAP.stopsBullets(solid[idx(cx, cy)]);
  }
  function walkClear(x0, y0, x1, y1) { // 걸어서 곧장 갈 수 있는지 (물·울타리 포함)
    const n = Math.ceil(dist(x0, y0, x1, y1) / 12);
    for (let i = 1; i < n; i++) { const t = i / n; if (solid[idx(Math.floor((x0 + (x1 - x0) * t) / TILE), Math.floor((y0 + (y1 - y0) * t) / TILE))]) return false; }
    return true;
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

  // ================= 흐름장 길찾기 (다익스트라) =================
  // flow: 좀비용 (플레이어와 동료 중 가까운 쪽으로), followFlow: 동료용 (플레이어에게로, 설치물은 못 지나감)
  const flow = new Float32Array(MW * MH), followFlow = new Float32Array(MW * MH);
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DC = [10, 10, 10, 10, 14, 14, 14, 14];
  // 표적마다 따로 가진 길: 좀비는 자기가 고른 사람의 길을 따라간다. 한 번에 하나씩만 다시 계산한다
  function updateChase() {
    let pick = null, age = 0;
    for (const h of [player, ...allies]) {
      if (h.down) continue;
      const c = idx(clamp(Math.floor(h.x / TILE), 0, MW - 1), clamp(Math.floor(h.y / TILE), 0, MH - 1));
      if (h.chase && h.chaseC === c && h.chaseN === flowN) continue;
      const v = h.chase ? elapsed - h.chaseT + 0.01 : Infinity;
      if (v > age) { age = v; pick = h; pick.nextC = c; }
    }
    if (!pick) return;
    pick.chase = pick.chase || new Float32Array(MW * MH);
    fillFlow(pick.chase, [pick], false); pick.chaseC = pick.nextC; pick.chaseN = flowN; pick.chaseT = elapsed;
  }
  // 누구를 쫓을지: 길이 가까운 사람. 이미 둘러싸여 자리가 없거나, 막혀서 못 때렸던 사람은 뒤로 미룬다.
  // 모두 막혔으면 미루는 정도가 같아져서 가장 가까운 사람에게 그대로 돌진한다
  const CROWD = { slots: 8, range: 110, over: 14, stuck: 260 };
  const canChase = (h) => h === player || (!h.down && !(h.stealth > 0));
  function chooseTarget(z) {
    const c = idx(clamp(Math.floor(z.x / TILE), 0, MW - 1), clamp(Math.floor(z.y / TILE), 0, MH - 1));
    let best = player, bv = Infinity;
    for (const h of [player, ...allies]) {
      if (!canChase(h)) continue;
      const d = dist(z.x, z.y, h.x, h.y); let v = h.chase && h.chase[c] < Infinity ? h.chase[c] : d / TILE * 10 + 400;
      if (h.job === 'looter' && d > 70) v += LOOTER.aggro;
      if (d > z.r + h.r + 20) v += Math.max(0, (h.crowd || 0) - CROWD.slots) * CROWD.over; // 이미 붙어 있는 좀비는 그대로 때린다
      if (z.avoid && z.avoid.get(h) > elapsed) v += CROWD.stuck;
      if (z.tgt === h) v -= 25; // 표적을 자꾸 바꾸지 않게
      if (v < bv) { bv = v; best = h; }
    }
    return best;
  }
  function countCrowd() { for (const h of [player, ...allies]) { let n = 0; if (!h.down) forNear(h.x, h.y, (z) => { if (!z.dead && z.tgt === h && dist(z.x, z.y, h.x, h.y) < CROWD.range) n++; }, 3); h.crowd = n; } }
  const heapI = new Int32Array(MW * MH * 8), heapD = new Float32Array(MW * MH * 8);
  function computeFlow() {
    const up = allies.filter((a) => !a.down);
    fillFlow(flow, [player, ...up.filter((a) => !(a.stealth > 0))], false, (g) => (g.job === 'looter' ? LOOTER.aggro : 0)); // 은신한 동료는 쫓지 않고, 약탈꾼은 나중에 쫓는다
    if (up.length) fillFlow(followFlow, [player], true);
  }
  function fillFlow(flow, goals, avoidStructs, cost) {
    flow.fill(Infinity);
    let n = 0;
    const push = (i, d) => { let k = n++; heapI[k] = i; heapD[k] = d; while (k > 0) { const p = (k - 1) >> 1; if (heapD[p] <= heapD[k]) break; [heapI[p], heapI[k]] = [heapI[k], heapI[p]]; [heapD[p], heapD[k]] = [heapD[k], heapD[p]]; k = p; } };
    const pop = () => { const i = heapI[0], d = heapD[0]; n--; heapI[0] = heapI[n]; heapD[0] = heapD[n]; let k = 0;
      for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < n && heapD[l] < heapD[m]) m = l; if (r < n && heapD[r] < heapD[m]) m = r; if (m === k) break; [heapI[m], heapI[k]] = [heapI[k], heapI[m]]; [heapD[m], heapD[k]] = [heapD[k], heapD[m]]; k = m; }
      return [i, d]; };
    for (const g of goals) { const s = idx(clamp(Math.floor(g.x / TILE), 0, MW - 1), clamp(Math.floor(g.y / TILE), 0, MH - 1)); const c0 = cost ? cost(g) : 0; if (c0 < flow[s]) { flow[s] = c0; push(s, c0); } }
    while (n > 0) {
      const [i, d] = pop();
      if (d > flow[i]) continue;
      const x = i % MW, y = (i / MW) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
        const ni = idx(nx, ny);
        if (solid[ni] || (avoidStructs && structAt[ni])) continue;
        if (k >= 4 && (blocked(x + DX[k], y) || blocked(x, y + DY[k]))) continue;
        const nd = d + DC[k] + (structAt[ni] ? 90 : 0);
        if (nd < flow[ni]) { flow[ni] = nd; push(ni, nd); }
      }
    }
  }
  // 흐름장을 따라 다음에 갈 셀
  function nextCell(cx, cy, flow) {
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

  // 화면 흔들림: 항상 하나만 처리한다. 더 약한 흔들림은 무시하고,
  // 큰 흔들림(폭발류)은 0.6초에 한 번만 받아서 폭탄이 여러 개 터져도 겹치지 않는다.
  const SHAKE_DUR = 0.22;
  function addShake(amp, x = player.x, y = player.y) {
    amp *= clamp(1.15 - dist(x, y, player.x, player.y) / 1000, 0, 1);
    if (amp < 0.2 || (shakeT > 0 && amp <= shakeAmp)) return;
    if (amp >= 1.8) { if (blastCd > 0) return; blastCd = 0.6; }
    shakeAmp = amp; shakeT = SHAKE_DUR;
  }
  function explode(x, y, r, dmg, opts = {}) {
    sfx.boom();
    addShake(opts.small ? 2 : 3, x, y);
    addLight(x, y, r * 3, 1, 0.35);
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), s = rand(60, 420); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.25, 0.6), rand(3, 7), i % 3 ? '#ffb347' : '#fff1b0', 4, true); }
    for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), s = rand(20, 120); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.6, 1.2), rand(8, 16), 'rgba(60,55,50,0.6)', 2); }
    bloodDecal(x, y, r * 0.35, 'rgba(15,12,10,0.55)');
    for (const z of zombies) {
      if (z.dead) continue;
      const d = dist(x, y, z.x, z.y);
      if (d < r + z.r) { const a = Math.atan2(z.y - y, z.x - x); damageZombie(z, dmg * (1 - 0.5 * Math.min(1, d / r)), Math.cos(a) * 260, Math.sin(a) * 260, opts.owner); }
    }
    if (opts.hurtPlayer) for (const t of humans()) { const d = dist(x, y, t.x, t.y); if (d < r + t.r) hurtHuman(t, opts.hurtPlayer * (1 - 0.5 * d / r)); }
    if (opts.structDmg) for (const s of structures) if (dist(x, y, s.x, s.y) < r + 20) damageStruct(s, opts.structDmg);
  }

  // ================= 전투 =================
  function damageZombie(z, dmg, kx = 0, ky = 0, owner = null) {
    if (z.dead) return;
    if (z.markT > 0) dmg *= MARK_BONUS;
    if (z.guardT > 0) dmg *= 0.65; // 지휘관 곁
    z.hp -= dmg; z.hitT = 0.07;
    const kb = isBoss(z) ? 0.15 : z.type === 'brute' ? 0.35 : 1;
    z.kx += kx * kb; z.ky += ky * kb;
    if (z.hp <= 0) killZombie(z, owner);
  }
  const hitDmg = (z) => z.dmg * (z.guardT > 0 ? 1.3 : 1);
  // owner: 잡은 동료. 동료가 잡으면 돈은 동료 지갑으로 가고 내 연속 처치에는 안 들어간다
  function killZombie(z, owner = null) {
    z.dead = true; kills++;
    const byTurret = turretHit && !owner; // 연속 처치 보너스는 사람이 잡을 때만. 터렛이 잡으면 기본 돈만 들어온다
    if (!owner && !byTurret) { streak++; streakT = 2.2; }
    const mult = owner || byTurret ? 1 : 1 + Math.min(3, Math.floor(streak / 8) * 0.5);
    const gain = Math.round(z.reward * mult);
    if (owner) { owner.cash += gain; owner.kills++; gainXp(owner, Math.max(1, ZT[z.type].reward / 15)); } else if (byTurret && towerOf) towerOf.cash += gain; else { cash += gain; if (gunHit) gainPlayerXp(Math.max(1, ZT[z.type].reward / 15)); }
    score += gain;
    floatText(z.x, z.y - 20, '+$' + gain, owner ? '#8fd0ff' : mult > 1 ? '#ffd54a' : '#9fe68a', isBoss(z) ? 26 : 14);
    blood(z.x, z.y, isBoss(z) ? 40 : 14, 220);
    for (let i = 0; i < 4; i++) part(z.x, z.y, rand(-150, 150), rand(-150, 150), rand(0.4, 0.8), rand(4, 7), z.body, 5);
    bloodDecal(z.x, z.y, z.r * 0.8, z.type === 'spitter' || z.type === 'boomer' ? 'rgba(80,110,20,0.5)' : 'rgba(95,12,12,0.55)');
    sfx.hit();
    if (z.type === 'splitter') for (let k = 0; k < 3; k++) births.push({ x: z.x, y: z.y });
    if (z.type === 'boomer') explode(z.x, z.y, 95, 90, { hurtPlayer: 38 * z.dmgMul, structDmg: 130, small: true, owner });
    if (z.type === 'gasser') pools.push({ x: z.x, y: z.y, r: 75, t: 6, dmg: z.dmg * 0.8 });
    if (isBoss(z)) { addShake(3.5, z.x, z.y); msg = { text: '보스 처치!', t: 2.5 }; for (let k = 0; k < 3; k++) dropPickup(z.x + rand(-30, 30), z.y + rand(-30, 30), k === 0 ? 'hp' : 'ammo'); }
    else if (Math.random() < 0.035) dropPickup(z.x, z.y, 'hp');
    else if (Math.random() < 0.05) dropPickup(z.x, z.y, 'ammo');
  }
  // keep: 시간이 지나도 사라지지 않음
  function dropPickup(x, y, type, extra) { pickups.push({ x, y, type, t: 0, ...extra }); }

  function hurtPlayer(d) {
    if (state !== 'play' || d <= 0 || player.inv > 0) return;
    player.inv = HIT_GUARD;
    player.hp -= d; hurtFlash = Math.min(0.6, hurtFlash + 0.25 + d / 80); addShake(1.5);
    blood(player.x, player.y, 6, 120); sfx.hurt();
    if (player.hp <= 0) { player.hp = 0; gameOver(); }
  }
  const humans = () => [player, ...allies.filter((a) => !a.down)];
  function hurtHuman(t, d) { if (t === player) hurtPlayer(d); else hurtAlly(t, d); }
  function damageStruct(s, d) {
    if (s.dead) return;
    s.hp -= d; s.hitT = 0.08;
    if (s.hp <= 0) {
      s.dead = true; structAt[s.i] = null;
      for (let i = 0; i < 18; i++) part(s.x, s.y, rand(-200, 200), rand(-200, 200), rand(0.4, 0.9), rand(3, 7), s.type === 'barricade' ? '#7a5a36' : '#6a6e72', 4);
      sfx.boom(); addShake(1.5, s.x, s.y);
      floatText(s.x, s.y - 20, BUILD[s.type].name + ' 파괴됨', '#ff7a6a', 15);
      flowDirty = true; flowN++;
    }
  }
  let flowDirty = false, flowN = 0; // flowN: 설치물이 바뀔 때마다 증가

  // ---------- 플레이어: 구르기와 레벨 ----------
  // 무적은 구르기 앞부분 0.22초뿐이고 다시 쓰려면 1.8초 걸린다. 누르고 있어도 이어지지 않는다
  const HIT_GUARD = 0.5, ROLL = { time: 0.34, inv: 0.22, speed: 560, cd: 1.8 };
  function roll() {
    if (player.rollCd > 0) return;
    let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (!x && !y) { x = Math.cos(player.angle); y = Math.sin(player.angle); }
    const l = Math.hypot(x, y); player.rollX = x / l; player.rollY = y / l;
    player.rollT = ROLL.time; player.rollCd = ROLL.cd; player.inv = Math.max(player.inv, ROLL.inv);
    noise(0.12, 0.12, 700);
    for (let i = 0; i < 8; i++) part(player.x, player.y, rand(-70, 70), rand(-70, 70), 0.35, 4, 'rgba(180,170,150,0.6)', 4);
  }
  const playerXp = (l) => 20 * l;
  const playerDmg = () => 1 + 0.05 * (player.lvl - 1);
  let towerOf = null; // 지금 쏜 터렛을 세운 정비공
  let turretHit = false; // 지금 처리 중인 피해가 터렛이 쏜 것인지
  let gunHit = false; // 지금 처리 중인 피해가 플레이어가 직접 쏜 것인지 (터렛 처치는 경험치가 없다)
  function gainPlayerXp(n) {
    player.xp += n; let up = 0;
    while (player.xp >= playerXp(player.lvl)) { player.xp -= playerXp(player.lvl); player.lvl++; up++; }
    if (!up) return;
    player.maxHp += 8 * up; player.hp += 8 * up;
    floatText(player.x, player.y - 34, `Lv${player.lvl}! 체력 +${8 * up} · 공격력 +${5 * up}%`, '#ffd54a', 16);
    rings.push({ x: player.x, y: player.y, r: 60, color: '255,213,74', life: 0.6, max: 0.6 }); sfx.pickup();
  }

  // ---------- 사격 ----------
  // 가진 총 전부에 최대치의 share만큼 채운다 (탄약 상자 10%, 보급 상자 100%). 예비 탄약을 더 사 뒀으면 그대로 둔다
  const AMMO_GUNS = [...WEAPON_ORDER.slice(1), 'sniper'], ITEM_SHARE = 0.1, KIT_SHARE = 0.3; // 주운 탄약·구급상자 / 상점 구급상자와 보급 상자의 체력
  function addAmmo(e, share) {
    for (const k of AMMO_GUNS) if (e.owned[k]) { const w = WEAPONS[k]; e.reserve[k] = Math.max(e.reserve[k], Math.min(w.ammoAmt, e.reserve[k] + Math.round((w.mag + w.ammoAmt) * share))); }
  }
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
    shoot(player, null);
    addShake(k === 'shotgun' ? 1.2 : k === 'launcher' ? 1 : 0.4);
    sfx[k]();
    if (player.mag[k] === 0 && player.reserve[k] > 0) startReload();
  }
  // 플레이어와 동료가 같이 쓰는 발사
  function shoot(e, owner) {
    const k = e.weapon, w = WEAPONS[k];
    const sn = k === 'sniper';
    e.fireT = w.rate; e.mag[k]--;
    const spread = w.spread;
    const a = e.angle, mx = e.x + Math.cos(a) * 26, my = e.y + Math.sin(a) * 26;
    for (let p = 0; p < w.pellets; p++) {
      const ang = a + rand(-spread, spread), sp = w.speed * rand(0.92, 1.05);
      bullets.push({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: w.dmg * (sn ? gunMul(owner) : 1) * (owner && owner.ambush ? AMBUSH : 1) * (owner && owner.job === 'looter' ? LOOTER.dmg : 1) * (owner ? lvlDmg(owner) : playerDmg()), life: w.explode ? 1.2 : 0.75, pierce: w.pierce, hits: [], explode: w.explode || 0, from: 'p', owner, only: sn && owner.target && owner.target.type === 'wrecker' ? owner.target : null, kind: w.explode ? 'grenade' : 'bullet' });
    }
    addLight(mx, my, 200, 0.9, 0.06);
    part(mx, my, Math.cos(a) * 60, Math.sin(a) * 60, 0.06, 10, '#fff3b0', 0, true);
    part(e.x, e.y, Math.cos(a + 1.6) * rand(80, 140), Math.sin(a + 1.6) * rand(80, 140), 0.5, 2.5, '#d9b54a', 6);
  }

  // ---------- 좀비 생성 ----------
  const LATE = { hp: 1.45, base: 110, per: 5, alive: 70, aliveMax: 110 }; // 16웨이브부터: 수는 줄고 체력은 는다
  const waveCount = (w) => (w > STORY_WAVE ? LATE.base + (w - STORY_WAVE) * LATE.per : Math.round((12 + w * 6 + w * w * 0.35) * D.count));
  function waveScale() {
    const w = wave;
    const g = D.grow, e = ease(w);
    const late = w > STORY_WAVE ? LATE.hp : 1;
    return { hp: late * (1 + (w - 1) * 0.17 * g + Math.max(0, w - 10) * 0.12 * g) * D.hp * e, spd: Math.min(1.45, 1 + (w - 1) * 0.022 * g) * D.spd, dmg: (1 + (w - 1) * 0.06 * g) * D.dmg * e };
  }
  function pickType() {
    const w = wave, pool = [['walker', 10]];
    if (w >= 2) pool.push(['runner', 1 + w * 0.5]);
    if (w >= 4) pool.push(['spitter', 1 + w * 0.2]);
    if (w >= 5) pool.push(['brute', 0.5 + w * 0.16]);
    if (w >= 6) pool.push(['boomer', 1 + w * 0.2]);
    if (w >= 2) pool.push(['crawler', 1.5 + w * 0.25]);
    if (w >= 4) pool.push(['armored', 0.6 + w * 0.16]);
    if (w >= 5) pool.push(['charger', 0.5 + w * 0.13]);
    if (w >= 6) pool.push(['screamer', 0.8]);
    if (w >= 7) pool.push(['splitter', 0.6 + w * 0.12]);
    if (w >= 8) pool.push(['healer', 0.8]);
    if (w >= 7) pool.push(['wrecker', 0.5 + w * 0.06]);
    const th = themeOf(w);
    if (th) {
      for (const p of pool) if (p[0] === 'walker' || p[0] === 'crawler' || p[0] === 'runner') p[1] *= 0.4; // 흔한 좀비는 줄인다
      pool.push(['shielder', 2], ['leaper', 2]);
      if (w >= 17) pool.push(['gasser', 1.5]); if (w >= 18) pool.push(['commander', 0.7]); if (w >= 19) pool.push(['mutator', 0.7]);
      for (const k in th.add) pool.push([k, th.add[k]]);
    }
    let t = pool.reduce((s, p) => s + p[1], 0), r = Math.random() * t;
    for (const [k, v] of pool) if ((r -= v) <= 0) return k;
    return 'walker';
  }
  // 웨이브마다 좀비가 오는 방향을 정해 알려 주고, 그 웨이브의 좀비는 모두 그쪽에서만 나타난다 (10웨이브부터 두 방향)
  let waveDirs = [], noSpot = 0; // waveDirs: DIRS의 번호
  const openCell = (cx, cy) => cx > 0 && cy > 0 && cx < MW - 1 && cy < MH - 1 && !solid[idx(cx, cy)] && !structAt[idx(cx, cy)] && flow[idx(cx, cy)] !== Infinity;
  const onScreen = (x, y) => x > camX - 80 && x < camX + VW + 80 && y > camY - 80 && y < camY + VH + 80;
  // 이 칸에서 걸어오면 화면에 정말 그 방향에서 들어오는지: 길을 따라가 내 근처에 닿는 쪽을 본다
  const toPlayer = new Float32Array(MW * MH); let toPlayerT = -1; // 나에게 오는 길만 따로. 동료가 멀리 나가 있을 때 쓴다
  function playerField() {
    if (!allies.some((a) => !a.down && dist(a.x, a.y, player.x, player.y) > 400)) return flow;
    if (toPlayerT < 0 || Math.abs(elapsed - toPlayerT) > 0.5) { fillFlow(toPlayer, [player], false); toPlayerT = elapsed; }
    return toPlayer;
  }
  function entersFrom(cx, cy, ang, tol) {
    const field = playerField();
    for (let n = 0; n < 160; n++) {
      const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
      if (dist(x, y, player.x, player.y) < 520) return Math.abs(angDiff(ang, Math.atan2(y - player.y, x - player.x))) < tol;
      const ni = nextCell(cx, cy, field);
      if (ni < 0) return false;
      cx = ni % MW; cy = (ni / MW) | 0;
    }
    return false;
  }
  function spotIn(dir, tries, tol) { // 지금 내 위치에서 그 방향, 화면 밖
    const ang = dir * Math.PI / 4;
    for (let i = 0; i < tries; i++) {
      const a = ang + rand(-0.36, 0.36), q = rand(950, 1700), cx = Math.floor((player.x + Math.cos(a) * q) / TILE), cy = Math.floor((player.y + Math.sin(a) * q) / TILE), x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
      if (openCell(cx, cy) && !onScreen(x, y) && entersFrom(cx, cy, ang, tol)) return { x, y };
    }
    return null;
  }
  const dirNames = () => waveDirs.map((d) => DIRS[d]).join(', ');
  function pickDirs() {
    const all = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => [Math.random(), d]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    waveDirs = []; noSpot = 0;
    for (const tol of [0.8, 1.6]) for (const d of all) if (waveDirs.length < (wave >= 10 ? 2 : 1) && !waveDirs.includes(d) && spotIn(d, 40, tol)) waveDirs.push(d);
  }
  function spawnPoint() {
    const d = waveDirs[randi(0, waveDirs.length - 1)], p = d === undefined ? null : spotIn(d, 30, 0.8) || spotIn(d, 30, 1.6);
    if (p) { noSpot = 0; return p; }
    if (++noSpot >= 8) { // 맵 끝으로 가서 그 방향에 자리가 없을 때만 방향을 바꾸고, 바뀐 것을 알려 준다
      pickDirs();
      if (waveDirs.length) radio = { text: `좀비가 오는 방향이 바뀌었어요: ${dirNames()}`, t: 5 };
    }
    return null;
  }
  function spawnZombie(type, x, y) {
    const T = ZT[type], sc = waveScale();
    meet(type);
    const elite = type !== 'boss' && type !== 'tyrant' && wave >= D.eliteWave && Math.random() < Math.min(0.35, 0.05 + (wave - D.eliteWave) * 0.02);
    const hp = T.hp * sc.hp * (elite ? 1.8 : 1) * (type === 'boss' ? 1 + Math.floor(wave / 5 - 1) * 0.6 : type === 'tyrant' ? 1 + Math.max(0, wave - 20) * 0.1 : 1);
    zombies.push({
      type, x: x + rand(-10, 10), y: y + rand(-10, 10), r: T.r, hp, maxHp: hp, elite,
      speed: rand(T.speed[0], T.speed[1]) * sc.spd * (elite ? 1.15 : 1), dmg: T.dmg * sc.dmg, dmgMul: sc.dmg,
      reward: Math.round(T.reward * (elite ? 2 : 1) * (1 + wave * 0.04)), body: elite ? '#8a4a3a' : T.body, shirt: T.shirt[randi(0, T.shirt.length - 1)],
      angle: 0, t: rand(0, 10), atkT: rand(0, 0.5), hitT: 0, kx: 0, ky: 0, shootT: rand(1, 3), skillT: rand(1, 3), windT: 0, dashT: 0, buffT: 0, dead: false, stuckT: 0,
    });
  }
  const SKIP_LEFT = 10; // 남은 좀비가 이만큼 이하면 N으로 다음 웨이브를 바로 시작할 수 있다
  const leftCount = () => toSpawn + bossQueue + zombies.length;
  const canSkip = () => phase === 'fight' && leftCount() <= SKIP_LEFT && wave !== STORY_WAVE; // 15웨이브는 끝까지 치러야 이야기가 나온다
  function waveBonus() { const bonus = 100 + wave * 30; cash += bonus; score += bonus; for (const a of standing()) a.cash += bonus; return bonus; } // 동료도 각자 같은 보너스를 받는다
  function nextWave() { // N
    if (phase === 'break') { breakT = 0; return; }
    if (!canSkip()) return;
    const bonus = waveBonus(); // 남은 좀비는 그대로 두고 시작한다. 클리어 보너스는 똑같이 준다
    floatText(player.x, player.y - 34, `보너스 +$${bonus}`, '#9fe68a', 16);
    startWave();
  }
  function startWave() {
    wave++; phase = 'fight';
    // 일찍 시작했으면 아직 안 나온 좀비도 이어진다
    toSpawn = waveTotal = waveCount(wave) + toSpawn;
    bossQueue += wave % 5 !== 0 ? 0 : wave > STORY_WAVE ? 1 + Math.floor((wave - 20) / 10) : Math.floor(wave / 5);
    const th = themeOf(wave);
    spawnT = 1;
    msg = { text: `WAVE ${wave}` + (th ? ` · ${th.name}` : '') + (bossQueue ? ' — 보스 출현!' : ''), t: DEBUT[wave] ? 5 : 3, big: true, sub: DEBUT[wave] };
    sfx.wave();
    if (flowDirty) { computeFlow(); flowDirty = false; }
    pickDirs();
    waveEvents();
  }
  function updateWaves(dt) {
    if (phase === 'break') {
      breakT -= dt;
      if (breakT <= 0) startWave();
      return;
    }
    spawnT -= dt;
    const maxAlive = wave > STORY_WAVE ? Math.min(LATE.aliveMax, LATE.alive + (wave - STORY_WAVE) * 3) : Math.min(Math.round((40 + wave * 6) * D.count), 190);
    if (spawnT <= 0 && (toSpawn > 0 || bossQueue > 0) && zombies.length < maxAlive) {
      spawnT = Math.max(0.1, (1.1 - wave * 0.05) * D.spawn) * rand(0.6, 1.3);
      const p = spawnPoint();
      if (p) {
        if (bossQueue > 0 && toSpawn < waveTotal * 0.8) { spawnZombie(wave > STORY_WAVE ? 'tyrant' : 'boss', p.x, p.y); bossQueue--; }
        else {
          const n = Math.min(toSpawn, randi(1, 2 + Math.floor(wave / 4)));
          for (let i = 0; i < n; i++) spawnZombie(pickType(), p.x, p.y);
          toSpawn -= n;
        }
      } else spawnT = 0.2;
    }
    if (toSpawn <= 0 && bossQueue <= 0 && zombies.length === 0) {
      phase = 'break'; breakT = D.brk;
      const bonus = waveBonus();
      msg = { text: `WAVE ${wave} 클리어! 보너스 +$${bonus}`, t: 3.5, big: true };
      sfx.clear();
      if (wave === STORY_WAVE) startStory();
    }
  }

  // ---------- 좀비 AI ----------
  function freeZombie(z, cx, cy) {
    for (let q = 1; q <= 5; q++) for (let j = cy - q; j <= cy + q; j++) for (let i = cx - q; i <= cx + q; i++) {
      if (Math.max(Math.abs(i - cx), Math.abs(j - cy)) === q && openCell(i, j)) { z.x = (i + 0.5) * TILE; z.y = (j + 0.5) * TILE; return; }
    }
  }
  // 도약 좀비: 웅크렸다가(windT) 사람이 있던 자리로 뛰어오른다. 나는 동안은 바리케이드에 안 막힌다
  function leapStep(z, dt) {
    if (z.type !== 'leaper') return false;
    if (z.leapT > 0) {
      z.leapT -= dt; const k = clamp(1 - z.leapT / 0.5, 0, 1);
      z.x = z.lx0 + (z.lx1 - z.lx0) * k; z.y = z.ly0 + (z.ly1 - z.ly0) * k;
      if (z.leapT <= 0) { rings.push({ x: z.x, y: z.y, r: 55, color: '255,90,60', life: 0.35, max: 0.35 }); for (const h of humans()) if (dist(h.x, h.y, z.x, z.y) < 48 + h.r) hurtHuman(h, hitDmg(z)); collide(z); }
      return true;
    }
    if (z.windT > 0) {
      z.windT -= dt; z.skillT -= dt; z.angle = Math.atan2(z.ly1 - z.y, z.lx1 - z.x);
      if (z.windT <= 0) { z.leapT = 0.5; z.lx0 = z.x; z.ly0 = z.y; }
      return true;
    }
    return false;
  }
  function updatePools(dt) { // 독가스
    for (const q of pools) { q.t -= dt; for (const h of humans()) if (dist(h.x, h.y, q.x, q.y) < q.r) hurtHuman(h, q.dmg * 0.6); }
    pools = pools.filter((q) => q.t > 0);
  }
  const SLAM_R = 190;
  function updateZombie(z, dt) {
    z.t += dt; z.hitT -= dt; z.atkT -= dt; if (z.markT > 0) z.markT -= dt;
    if (z.guardT > 0) z.guardT -= dt;
    if (leapStep(z, dt)) return;
    z.pickT = (z.pickT || 0) - dt;
    if (z.pickT <= 0 || !z.tgt || !canChase(z.tgt)) { z.pickT = rand(0.4, 0.6); z.tgt = chooseTarget(z); }
    const tgt = z.tgt, road = tgt.chase || flow;
    const dxp = tgt.x - z.x, dyp = tgt.y - z.y, dp = Math.hypot(dxp, dyp);
    let tx, ty;
    const cx = clamp(Math.floor(z.x / TILE), 0, MW - 1), cy = clamp(Math.floor(z.y / TILE), 0, MH - 1);
    let blockStruct = null;
    if (dp < TILE * 2.2 && walkClear(z.x, z.y, tgt.x, tgt.y)) { tx = dxp; ty = dyp; }
    else {
      const ni = nextCell(cx, cy, road);
      if (ni < 0) { tx = dxp; ty = dyp; }
      else {
        const nx = ni % MW, ny = (ni / MW) | 0;
        tx = (nx + 0.5) * TILE - z.x; ty = (ny + 0.5) * TILE - z.y;
        if (structAt[ni]) blockStruct = structAt[ni];
      }
    }
    // 길이 없는 틈에 끼면 바로 옆의 열린 칸으로 빼낸다 (웨이브가 안 끝나는 것 방지)
    if (flow[idx(cx, cy)] === Infinity) {
      z.lostT = (z.lostT || 0) + dt;
      if (z.lostT > 3) { z.lostT = 0; freeZombie(z, cx, cy); }
    } else z.lostT = 0;
    z.buffT -= dt; z.skillT -= dt;
    let mv = z.speed * (z.buffT > 0 ? 1.5 : 1) * (dp > 950 ? 1.8 : 1); // 화면 밖 멀리서는 걸음을 재촉해 따라온다 (순간이동 없음)
    if (z.type === 'screamer' && z.skillT <= 0 && dp < 520) { // 비명: 주변 좀비 가속
      z.skillT = 7; rings.push({ x: z.x, y: z.y, r: 260, color: '255,120,90', life: 0.6, max: 0.6 }); sfx.scream();
      for (const o of zombies) if (o !== z && !o.dead && dist(o.x, o.y, z.x, z.y) < 260) o.buffT = 4;
    }
    if (z.type === 'healer' && z.skillT <= 0) { // 주변 좀비 회복
      z.skillT = 1.5; let healed = false;
      for (const o of zombies) if (o !== z && !o.dead && o.hp < o.maxHp && dist(o.x, o.y, z.x, z.y) < 170) { o.hp = Math.min(o.maxHp, o.hp + (isBoss(o) ? 0.01 : 0.12) * o.maxHp); healed = true; }
      if (healed) rings.push({ x: z.x, y: z.y, r: 170, color: '110,240,160', life: 0.5, max: 0.5 });
    }
    if (z.type === 'leaper' && z.skillT <= 0 && dp > 110 && dp < 340 && walkClear(z.x, z.y, tgt.x, tgt.y)) { z.skillT = rand(4, 5.5); z.windT = 0.6; z.lx1 = tgt.x; z.ly1 = tgt.y; }
    if (z.type === 'commander' && z.skillT <= 0) { // 지휘: 주변 좀비의 공격력과 방어력
      z.skillT = 0.5; for (const o of zombies) if (o !== z && !o.dead && o.type !== 'commander' && dist(o.x, o.y, z.x, z.y) < 210) o.guardT = 0.8;
    }
    if (z.type === 'mutator' && z.skillT <= 0) { // 변이: 가장 튼튼한 보통 좀비를 강화
      z.skillT = 5; let o = null;
      for (const q of zombies) if (q !== z && !q.dead && !q.elite && !isBoss(q) && q.type !== 'mutator' && dist(q.x, q.y, z.x, z.y) < 230 && (!o || q.maxHp > o.maxHp)) o = q;
      if (o) { o.elite = true; o.hp *= 1.8; o.maxHp *= 1.8; o.dmg *= 1.25; o.speed *= 1.1; o.reward = Math.round(o.reward * 1.6); o.body = '#9a4ab0'; rings.push({ x: o.x, y: o.y, r: 70, color: '200,110,255', life: 0.6, max: 0.6 }); floatText(o.x, o.y - 26, '변이!', '#d58aff', 14); }
    }
    if (z.type === 'tyrant') { // 내리치기: 붉은 원을 보여 준 뒤 주변을 한꺼번에
      if (!z.rage && z.hp < z.maxHp * 0.5) { z.rage = true; z.speed *= 1.3; floatText(z.x, z.y - 60, '분노', '#ff5a40', 22); sfx.scream(); }
      if (z.windT > 0) {
        z.windT -= dt; mv = 0;
        if (z.windT <= 0) { for (const h of humans()) if (dist(h.x, h.y, z.x, z.y) < SLAM_R + h.r) hurtHuman(h, z.dmg * 1.3); for (const t of structures) if (dist(t.x, t.y, z.x, z.y) < SLAM_R) damageStruct(t, z.dmg * 2.5); rings.push({ x: z.x, y: z.y, r: SLAM_R, color: '255,120,60', life: 0.5, max: 0.5 }); sfx.boom(); addShake(3, z.x, z.y); }
      } else if (z.skillT <= 0 && dp < 170) { z.skillT = z.rage ? 4 : 6; z.windT = 1; }
    }
    if (z.type === 'charger') { // 멈칫 → 직선 돌진
      if (z.dashT > 0) { z.dashT -= dt; tx = Math.cos(z.dashA); ty = Math.sin(z.dashA); mv = 440; blockStruct = null; }
      else if (z.windT > 0) { z.windT -= dt; mv = 0; tx = Math.cos(z.dashA); ty = Math.sin(z.dashA); if (z.windT <= 0) z.dashT = 0.75; }
      else if (z.skillT <= 0 && dp > 90 && dp < 380 && walkClear(z.x, z.y, tgt.x, tgt.y)) { z.skillT = 4.5; z.windT = 0.6; z.dashA = Math.atan2(dyp, dxp); }
    }
    // 파괴자: 터렛이 보이면 사거리 밖에서 멈춰 돌을 던진다
    if (z.type === 'wrecker') {
      if (z.aim && z.aim.dead) z.aim = null;
      if (z.skillT <= 0) { z.skillT = 0.5; z.aim = null; let bd = 480; for (const s of structures) { if (s.dead || s.type === 'barricade') continue; const d = dist(z.x, z.y, s.x, s.y); if (d < bd && los(z.x, z.y, s.x, s.y)) { bd = d; z.aim = s; } } }
      if (z.aim && dp > 90) {
        mv = 0; blockStruct = null; tx = z.aim.x - z.x; ty = z.aim.y - z.y; z.shootT -= dt;
        if (z.shootT <= 0) {
          z.shootT = rand(2.4, 3); z.lunge = 0.15;
          const a = Math.atan2(ty, tx);
          bullets.push({ x: z.x, y: z.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, dmg: z.dmg * 0.7, sdmg: z.dmg * 1.5, life: 1.7, from: 'z', kind: 'rock', hits: [] });
        }
      }
    }
    // 스피터: 거리 유지 후 산성액 발사
    if (z.type === 'spitter' && dp < 300 && los(z.x, z.y, tgt.x, tgt.y)) {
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
    if (dp < z.r + tgt.r + 6) {
      mv = 0;
      if (z.type === 'boomer') { z.hp = 0; killZombie(z); return; }
      if (z.atkT <= 0) { z.atkT = isBoss(z) ? 1.1 : 0.9; hurtHuman(tgt, hitDmg(z)); z.lunge = 0.15; }
    } else if (attackTarget) {
      if (z.type === 'boomer') { z.hp = 0; killZombie(z); return; }
      mv *= 0.15;
      if (z.atkT <= 0) { z.atkT = 0.9; damageStruct(attackTarget, hitDmg(z) * (isBoss(z) ? 3 : z.type === 'brute' ? 2 : 1)); z.lunge = 0.15; for (let i = 0; i < 3; i++) part(attackTarget.x, attackTarget.y, rand(-80, 80), rand(-80, 80), 0.3, 3, '#8a6a46', 4); }
    }
    z.lunge = Math.max(0, (z.lunge || 0) - dt);
    // 넉백 감쇠
    z.kx *= Math.pow(0.002, dt); z.ky *= Math.pow(0.002, dt);
    moveEnt(z, (ux * mv + z.kx) * dt, (uy * mv + z.ky) * dt);
    // 사람을 못 때린 채 좀비나 설치물에 막혀 있으면, 그 사람은 잠시 미루고 다른 사람을 찾는다
    if (dp < z.r + tgt.r + 12 || z.windT > 0 || ((z.type === 'spitter' || z.type === 'wrecker') && mv <= 0)) z.jamT = 0;
    else {
      const moved = Math.hypot(z.x - ox, z.y - oy) > z.speed * dt * 0.4;
      z.jamT = Math.max(0, (z.jamT || 0) + (!moved && dp < 700 ? dt : -dt * 2));
      if (z.jamT > 1.3) { z.jamT = 0; z.pickT = 0; (z.avoid = z.avoid || new Map()).set(tgt, elapsed + 6); }
    }
    // 끼임 방지: 거의 못 움직이면 살짝 흔들기
    if (mv > 10 && Math.hypot(z.x - ox, z.y - oy) < mv * dt * 0.15) { z.stuckT += dt; if (z.stuckT > 0.6) { moveEnt(z, rand(-20, 20), rand(-20, 20)); z.stuckT = 0; } } else z.stuckT = 0;
    if (Math.random() < dt * 0.03) sfx.groan();
  }
  function separate() {
    for (const z of zombies) {
      forNear(z.x, z.y, (o) => {
        if (o === z || o.dead || z.leapT > 0 || o.leapT > 0) return;
        const dx = o.x - z.x, dy = o.y - z.y, d2 = dx * dx + dy * dy, rr = z.r + o.r - 2;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.25, ux = dx / d, uy = dy / d;
          const wz = o.r / (z.r + o.r), wo = 1 - wz;
          z.x -= ux * push * wz * 2; z.y -= uy * push * wz * 2; o.x += ux * push * wo * 2; o.y += uy * push * wo * 2;
        }
      });
    }
    for (const z of zombies) if (!(z.leapT > 0)) collide(z);
  }

  // ---------- 설치물 ----------
  const isTurret = (k) => k === 'mg' || k === 'cannon';
  function nextToTurret(cx, cy) { // 대각선까지 8칸
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { const s = i >= 0 && j >= 0 && i < MW && j < MH && structAt[idx(i, j)]; if (s && isTurret(s.type)) return true; }
    return false;
  }
  function canPlace(cx, cy) {
    if (cx <= 0 || cy <= 0 || cx >= MW - 1 || cy >= MH - 1) return false;
    const i = idx(cx, cy);
    if (solid[i] || structAt[i]) return false;
    if (isTurret(placing) && nextToTurret(cx, cy)) return false; // 터렛끼리는 한 칸 이상 띄워야 한다
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    if (dist(x, y, player.x, player.y) > 280) return false;
    if (placing !== 'mine') {
      if (Math.abs(player.x - x) < TILE / 2 + player.r && Math.abs(player.y - y) < TILE / 2 + player.r) return false;
      for (const z of [...zombies, ...allies, ...survivors]) if (Math.abs(z.x - x) < TILE / 2 + z.r && Math.abs(z.y - y) < TILE / 2 + z.r) return false;
    } else if (mines.some((m) => m.cx === cx && m.cy === cy)) return false;
    return true;
  }
  // 터렛은 지금 서 있는 '같은 종류'의 수만큼 5%씩 비싸진다 (부서지면 다시 내려간다)
  const typeCount = (k) => structures.filter((s) => !s.dead && s.type === k).length;
  const buildPrice = (k) => (isTurret(k) ? Math.round(BUILD[k].price * Math.pow(1.05, typeCount(k))) : BUILD[k].price);
  const upgPrice = (s) => BUILD[s.type].upg * s.lvl; // 레벨 제한은 없고 갈수록 비싸진다
  function levelUp(s) { s.lvl++; s.maxHp = s.hp = turretStats(s).maxHp; }
  function addStruct(type, cx, cy, owner = null, lvl = 1) { // owner: 세운 정비공. 그 터렛이 잡은 돈은 정비공이 받는다
    const s = { type, x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE, i: idx(cx, cy), hp: 1, maxHp: 1, lvl, owner, angle: -Math.PI / 2, fireT: 0, target: null, retarget: 0, hitT: 0, dead: false };
    s.hp = s.maxHp = turretStats(s).maxHp;
    structures.push(s); structAt[s.i] = s; flowDirty = true; flowN++;
    for (let i = 0; i < 8; i++) part(s.x, s.y, rand(-100, 100), rand(-100, 100), 0.4, 4, 'rgba(180,170,150,0.7)', 4);
    return s;
  }
  function placeAt(cx, cy) {
    const price = buildPrice(placing);
    if (cash < price) { sfx.nope(); msg = { text: '돈이 부족합니다', t: 1.5 }; placing = null; return; }
    if (!canPlace(cx, cy)) { if (isTurret(placing) && nextToTurret(cx, cy)) msg = { text: '터렛끼리는 한 칸 이상 띄워야 해요', t: 2 }; sfx.nope(); return; }
    cash -= price;
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    if (placing === 'mine') mines.push({ x, y, cx, cy, t: 0, armed: 0.6 });
    else addStruct(placing, cx, cy);
    sfx.place();
    if (placing === 'mg' || placing === 'cannon') placing = null;
  }
  function turretStats(s) {
    const B = BUILD[s.type], l = s.lvl - 1;
    if (s.type === 'barricade') return { maxHp: Math.round(B.hp * (1 + 0.8 * l)) };
    return { dmg: B.dmg * (1 + 0.55 * l), rate: B.rate / (1 + 0.2 * Math.min(l, 6)), range: B.range + 40 * Math.min(l, 4), maxHp: Math.round(B.hp * (1 + 0.7 * l)) };
  }
  function updateStructures(dt) {
    for (const s of structures) {
      s.hitT -= dt;
      if (s.type === 'barricade' || s.dead) continue;
      const st = turretStats(s);
      s.busy = (s.busy || 0) * Math.exp(-dt / 60);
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
          s.fireT = st.rate; s.busy = (s.busy || 0) + st.rate; // 최근에 쏜 시간
          const a = s.angle + rand(-0.04, 0.04), mx = s.x + Math.cos(a) * 26, my = s.y + Math.sin(a) * 26;
          if (s.type === 'mg') {
            bullets.push({ x: mx, y: my, vx: Math.cos(a) * 1400, vy: Math.sin(a) * 1400, dmg: st.dmg, life: 0.5, pierce: 0, hits: [], from: 't', tower: s, kind: 'bullet' });
            sfx.turret();
          } else {
            const d = dist(s.x, s.y, z.x, z.y);
            bullets.push({ x: mx, y: my, vx: Math.cos(a) * 600, vy: Math.sin(a) * 600, dmg: st.dmg, life: d / 600 + 0.05, pierce: 0, hits: [], from: 't', tower: s, kind: 'shell', explode: BUILD.cannon.splash });
            sfx.cannon();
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
  // 손이 닿는 설치물 고르기. 터렛은 바리케이드 한 겹 너머까지 닿는다.
  // 마우스로 가리킨 것이 먼저이고, 아니면 그 일이 필요한 것 중 터렛 → 바리케이드, 가까운 순서
  const REACH = 75, TURRET_REACH = 115;
  function pickStruct(ok, nearest = false) {
    let best = null, bv = Infinity;
    for (const s of structures) {
      const d = dist(s.x, s.y, player.x, player.y), wall = s.type === 'barricade';
      if (s.dead || d > (wall ? REACH : TURRET_REACH) || !ok(s)) continue;
      const hover = Math.abs(mouse.wx - s.x) < TILE / 2 && Math.abs(mouse.wy - s.y) < TILE / 2;
      const v = hover ? -1 : d + (wall && !nearest ? 1000 : 0);
      if (v < bv) { bv = v; best = s; }
    }
    return best;
  }
  const upgradeTarget = () => pickStruct((s) => !!upgradeInfo(s)), repairTarget = () => pickStruct((s) => !!repairInfo(s)), razeTarget = () => pickStruct(() => true, true);
  const upgradeInfo = (s) => (s ? { cost: upgPrice(s), label: `업그레이드 Lv${s.lvl}→${s.lvl + 1}` } : null);
  const repairInfo = (s) => (s && s.hp < s.maxHp ? { cost: s.type === 'barricade' ? 25 : REPAIR_COST, label: '수리' } : null);
  function pay(cost) { if (cash >= cost) { cash -= cost; return true; } sfx.nope(); msg = { text: '돈이 부족합니다', t: 1.5 }; return false; }
  function repair() { // T: 수리만
    const s = repairTarget(), c = repairInfo(s);
    if (!c || !pay(c.cost)) return;
    s.hp = s.maxHp; floatText(s.x, s.y - 30, '수리 완료', '#9fe68a', 15); sfx.buy();
  }
  // X 두 번: 철거. 들인 돈(업그레이드 포함)의 절반을 남은 체력만큼 돌려받는다
  const refund = (s) => Math.floor((BUILD[s.type].price + BUILD[s.type].upg * s.lvl * (s.lvl - 1) / 2) * 0.5 * Math.max(0, s.hp / s.maxHp));
  let razing = null; // { s, t } 한 번 누른 설치물
  function demolish() {
    const s = razing && !razing.s.dead && razing.t > elapsed && dist(razing.s.x, razing.s.y, player.x, player.y) < TURRET_REACH ? razing.s : null;
    if (!s) { const n = razeTarget(); razing = n ? { s: n, t: elapsed + 2.5 } : null; return; }
    const back = refund(s); razing = null; cash += back;
    s.dead = true; structAt[s.i] = null; structures = structures.filter((o) => o !== s); flowDirty = true; flowN++;
    for (let i = 0; i < 12; i++) part(s.x, s.y, rand(-140, 140), rand(-140, 140), 0.5, 4, '#8a8578', 4);
    floatText(s.x, s.y - 20, `철거 +$${fmt(back)}`, '#ffd54a', 15); sfx.place();
  }
  function interact() {
    const body = nearestBody();
    if (body) { if (hasKit) reviveAlly(body); else { sfx.nope(); msg = { text: '동료 부활 키트가 필요해요 — 도시에서 찾을 수 있어요', t: 2 }; } return; }
    const s = upgradeTarget(), c = upgradeInfo(s);
    if (!c) { repair(); return; } // 더 올릴 게 없으면 E로도 수리
    if (!pay(c.cost)) return;
    levelUp(s); floatText(s.x, s.y - 30, 'LEVEL ' + s.lvl, '#ffd54a', 18);
    sfx.buy();
  }

  // 랜덤 정비: 지금 가진 돈으로 가능한 터렛 업그레이드/수리 중 하나를 무작위로 실행
  const REPAIR_COST = 60, CLEAN_COST = 100;
  function randomService() {
    const jobs = [];
    for (const s of structures) {
      if (s.dead || s.type === 'barricade') continue;
      if (cash >= upgPrice(s)) jobs.push({ s, up: true, cost: upgPrice(s) });
      if (s.hp < s.maxHp * 0.95 && cash >= REPAIR_COST) jobs.push({ s, up: false, cost: REPAIR_COST });
    }
    if (!jobs.length) return null;
    const j = jobs[randi(0, jobs.length - 1)], s = j.s;
    cash -= j.cost;
    if (j.up) levelUp(s);
    s.hp = s.maxHp;
    const text = j.up ? `Lv${s.lvl} 업그레이드` : '수리 완료';
    floatText(s.x, s.y - 30, text, '#ffd54a', 16); sfx.buy();
    return `${BUILD[s.type].name} ${text} (-$${fmt(j.cost)})`;
  }

  // ================= 동료 =================
  // 동료는 네 명. 나오는 순서와 웨이브가 정해져 있고, 이야기가 시작되는 15웨이브 전에 모두 나온다
  const CREW = [{ job: 'sniper', name: '하루', wave: 3 }, { job: 'medic', name: '도윤', wave: 6 }, { job: 'mechanic', name: '서아', wave: 9 }, { job: 'looter', name: '민재', wave: 12 }];
  const MEDKIT = 150, REVIVE_RANGE = 60;
  // 직업: 위험하거나 맞는 중이면 자기부터 지키고, 안전하면 맡은 일을 먼저 한다
  const JOBS = {
    medic:    { name: '의사',   color: '#d8dcd6', range: 520, info: '다친 사람을 찾아가 치료해요' },
    mechanic: { name: '정비공', color: '#c9772e', range: 520, info: '자기 돈으로 터렛과 바리케이드를 세우고, 고치고, 업그레이드해요' },
    sniper:   { name: '저격수', color: '#3f5f3a', range: 800, info: '우리 중 가장 강해요. 위험한 적에 표식을 남기고, 위급한 사람을 지키고, 파괴자를 찾아가 잡아요' },
    looter:   { name: '약탈꾼', color: '#7d5a94', range: 480, info: '보급, 부활 키트, 떨어진 아이템을 주워 오고 생존자를 찾아와요' },
  };
  const THREAT = { boss: 900, tyrant: 950, commander: 700, mutator: 620, leaper: 340, gasser: 260, shielder: 280, wrecker: 550, healer: 500, screamer: 480, spitter: 420, charger: 380, brute: 320, boomer: 300, armored: 220, splitter: 200 };
  const HEAL_RANGE = 120, HEAL = 6, WORK_RANGE = 80, REPAIR_RATE = 30, JOB_LEASH = 900;
  // 레벨: 처치와 직업 일로 경험치를 얻는다. 상한은 없고, 쓰러져도 유지된다.
  // 수치는 좀비 성장에 맞춰 정했다 (레벨당 증가율)
  const GROW = { xp: 15, hp: 0.3, dmg: 0.2, guard: 0.8, join: 1.2 }; // guard: 맞은 뒤 무적(초), join: 시작 레벨이 그때 좀비 공격력을 따라가는 정도
  const VEST_HP = 25;
  const xpNeed = (l) => GROW.xp * l;
  const lvlHp = (a) => Math.round((100 + VEST_HP * a.vest) * (1 + GROW.hp * (a.lvl - 1)));
  const lvlDmg = (a) => 1 + GROW.dmg * (a.lvl - 1);
  const healAmt = (a) => HEAL + 2.5 * (a.lvl - 1);
  const gunMul = (a) => 1 + 0.2 * (a ? a.gun : 0); // 저격총 강화
  const repairRate = (a) => REPAIR_RATE * (1 + 0.2 * (a.lvl - 1));
  const upgCost = (a, t) => Math.round(upgPrice(t) * (1 - Math.min(0.5, 0.04 * (a.lvl - 1)))); // 할인은 최대 50%
  const sight = (a) => JOBS[a.job].range + (a.job === 'sniper' ? Math.min(220, 15 * (a.lvl - 1)) : 0); // 총알이 닿는 거리까지만
  const JOB_GROWTH = { medic: '치료량', mechanic: '수리 속도', sniper: '저격 피해·사거리', looter: '이동 속도' };
  function gainXp(a, n) {
    a.xp += n;
    let up = false;
    while (a.xp >= xpNeed(a.lvl)) { a.xp -= xpNeed(a.lvl); a.lvl++; up = true; }
    if (!up) return;
    fitHp(a);
    floatText(a.x, a.y - 44, `Lv${a.lvl}! 체력·공격력·${JOB_GROWTH[a.job]} 증가`, '#ffd54a', 15);
    rings.push({ x: a.x, y: a.y, r: 60, color: '255,213,74', life: 0.6, max: 0.6 }); sfx.pickup();
  }
  // ---------- 저격수: 표식 · 경계 사격 · 파괴자 사냥 ----------
  const MARK_BONUS = 1.3, MARK_TIME = 6, MARK_MIN = 300, GUARD_RANGE = 120;
  const worthMark = (z) => (THREAT[z.type] || 0) >= MARK_MIN || z.elite;
  // 동료가 하는 말. 같은 종류의 말은 잠시 쉬었다가 한다
  function say(a, kind, text, gap) {
    a.said = a.said || {};
    if (a.said[kind] > elapsed) return false;
    a.said[kind] = elapsed + gap; radio = { text: `${JOBS[a.job].name} ${a.name}: ${text}`, t: 5 };
    return true;
  }
  function markZombie(a, z) { // 표식이 붙은 좀비는 누구에게 맞아도 피해가 30% 늘어난다
    if (!worthMark(z)) return;
    if (!(z.markT > 0)) { gainXp(a, 1); floatText(z.x, z.y - z.r - 14, '표식!', '#ff6a5a', 14); }
    z.markT = MARK_TIME;
    if (isBoss(z)) say(a, 'boss', '보스에 표식을 남겼어요. 집중 사격!', 20);
  }
  // 이 좀비를 쏠 가치: 사람에게 붙었으면 그 사람이 위급할수록, 위험한 종류면 표식이 없을수록 높다
  function sniperValue(a, z) {
    let guard = 0, who = null;
    for (const t of humans()) {
      if (t === a || dist(t.x, t.y, z.x, z.y) > GUARD_RANGE + z.r) continue;
      const v = 250 + 900 * (1 - t.hp / t.maxHp); if (v > guard) { guard = v; who = t; }
    }
    const threat = (THREAT[z.type] || 0) + (z.type === 'wrecker' && z.aim ? 600 : 0) + (worthMark(z) && !(z.markT > 0) ? 150 : 0);
    return { v: Math.max(guard, threat), who: guard > threat ? who : null };
  }
  const DIRS = ['동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽', '북쪽', '북동쪽'];
  // 은신: 좀비가 못 보고 지나칠 수 있다. 은신 중 첫 발은 기습으로 크게 들어가고 은신이 풀린다
  const AMBUSH = 4, STEALTH_CD = 15;
  const stealthTime = (a) => (a.job === 'looter' ? LOOTER.stealth : Math.min(8, 5 + 0.1 * (a.lvl - 1)));
  function hide(a) {
    a.stealth = stealthTime(a); a.stealthCd = (a.job === 'looter' ? LOOTER.stealthCd : STEALTH_CD) + a.stealth; a.selfT = 0; flowDirty = true;
    rings.push({ x: a.x, y: a.y, r: 45, color: '150,200,255', life: 0.5, max: 0.5 }); floatText(a.x, a.y - 44, '은신', '#a8d0ff', 14);
  }
  function unhide(a) { a.stealth = 0; flowDirty = true; }
  // 파괴자 사냥: 건물에 가려 안 보여도, 돌을 던지고 있거나 가까이 온 파괴자를 찾아가서 쏜다
  function findHunt(a) {
    let best = null, bd = Infinity;
    for (const z of zombies) {
      if (z.dead || z.type !== 'wrecker' || skipped(a, z)) continue;
      const d = dist(z.x, z.y, player.x, player.y); if (d > (z.aim ? 1500 : 900)) continue;
      const v = dist(z.x, z.y, a.x, a.y) - (z.aim ? 500 : 0) - (a.hunt === z ? 150 : 0);
      if (v < bd) { bd = v; best = z; }
    }
    return best;
  }
  function updateHunt(a, dt) {
    a.huntT = (a.huntT || 0) - dt;
    if (a.huntT > 0 && !(a.hunt && a.hunt.dead)) return;
    a.huntT = 0.4; a.hunt = a.hp > a.maxHp * 0.35 ? findHunt(a) : null;
    if (a.hunt) say(a, 'hunt', '파괴자 발견, 제가 잡을게요!', 20);
  }
  // ---------- 약탈꾼: 아이템 줍기 · 생존자 찾기 ----------
  // dmg: 공격력 배율, aggro: 좀비가 이만큼(길찾기 거리, 10이 한 칸) 더 멀리 있는 것으로 여긴다
  const LOOTER = { dmg: 0.6, aggro: 45, stealth: 5, stealthCd: 15 };
  const standing = () => allies.filter((a) => !a.down);
  function lootValue(a, t) { // 지금 우리에게 얼마나 필요한가. 0이면 안 간다
    if (t.name) return 1500; // 생존자
    const left = (t.exp || (t.keep ? Infinity : 25)) - t.t, far = dist(t.x, t.y, player.x, player.y);
    if (left < dist(a.x, a.y, t.x, t.y) * 1.3 / a.speed) return 0; // 가는 동안 사라진다
    if (t.type === 'supply') return 1900;
    if (t.type === 'kit') return hasKit ? 0 : allies.some((o) => o.down) ? 2200 : 1300;
    if (t.type === 'cash') return 900;
    if (far > 1300) return 0; // 흔한 아이템은 가까운 것만
    const team = [player, ...standing()];
    if (t.type === 'hp') { const hurt = Math.max(...team.map((e) => 1 - e.hp / e.maxHp)); return hurt > 0.02 ? 300 + hurt * 900 : 0; }
    const dry = Math.max(...team.map((e) => Math.max(0, ...AMMO_GUNS.filter((k) => e.owned[k]).map((k) => 1 - (e.mag[k] + e.reserve[k]) / (WEAPONS[k].mag + WEAPONS[k].ammoAmt)))));
    return dry > 0.03 ? 200 + dry * 900 : 0;
  }
  const LOOT_SAY = { supply: '보급 상자 주워 올게요!', kit: '동료 부활 키트 찾으러 갈게요!', cash: '떨어진 돈 주워 올게요!', name: '생존자 찾으러 갈게요!' };
  function updateLoot(a, dt) {
    a.lootT -= dt;
    if (a.trip && (a.trip.dead || a.trip.joined)) { a.trip = null; a.lootT = 0; }
    if (a.lootT > 0) return;
    a.lootT = 0.4;
    let best = null, bv = 0;
    if (a.hp > a.maxHp * (a.trip ? 0.3 : 0.5)) for (const t of [...survivors, ...pickups]) {
      if (t.dead || t.joined || skipped(a, t) || allies.some((o) => o !== a && o.trip === t)) continue;
      const base = lootValue(a, t); if (base <= 0) continue;
      const v = base + 2500 - dist(a.x, a.y, t.x, t.y) * 0.5 + (a.trip === t ? 300 : 0);
      if (v > bv) { bv = v; best = t; }
    }
    if (best !== a.trip) {
      a.trip = best; a.fieldKey = ''; a.follow = true;
      const k = best && (best.name ? 'name' : best.type);
      if (LOOT_SAY[k] && dist(best.x, best.y, a.x, a.y) > 300) say(a, 'loot' + k, LOOT_SAY[k], 20);
    }
    if (a.trip && (a.fieldKey !== 'loot' || a.fieldN !== flowN)) { a.field = a.field || new Float32Array(MW * MH); fillFlow(a.field, [a.trip], true); a.fieldKey = 'loot'; a.fieldN = flowN; }
  }
  function tripDir(a) {
    const t = a.trip, d = dist(a.x, a.y, t.x, t.y);
    if (d < TILE * 1.5 && walkClear(a.x, a.y, t.x, t.y)) return [(t.x - a.x) / (d || 1), (t.y - a.y) / (d || 1)];
    const dir = stepDir(a, a.field);
    if (!dir) { skipIt(a, t, 6); a.trip = null; } // 갈 수 없으면 잠시 제외
    return dir;
  }
  function randomSpot(minD, ok) { // 걸어서 갈 수 있는 무작위 위치
    for (let i = 0; i < 3000; i++) {
      const cx = randi(2, MW - 3), cy = randi(2, MH - 3), c = idx(cx, cy), x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
      if (solid[c] || structAt[c] || flow[c] === Infinity || dist(x, y, player.x, player.y) < minD || (ok && !ok(x, y))) continue;
      return { x, y };
    }
    return null;
  }
  const isCity = (x, y) => ['신도시', '구시가지'].includes(MAP.regionName(x, y));
  const newSurvivor = (c, p) => ({ ...p, r: 14, angle: rand(0, 6.28), t: 0, walk: 0, weapon: c.job === 'sniper' ? 'sniper' : 'pistol', job: c.job, color: JOBS[c.job].color, name: c.name });
  function waveEvents() {
    const sub = waveDirs.length ? [`${dirNames()}에서 좀비가 몰려와요`] : [];
    if (wave >= 2 && wave % 2 === 0) supplyT = 12; // 짝수 웨이브마다 시작 12초 뒤 보급 투하
    while (allyNo < CREW.length && CREW[allyNo].wave <= wave) {
      const c = CREW[allyNo++], p = randomSpot(1200, (x, y) => dist(x, y, player.x, player.y) < 2600) || randomSpot(600);
      if (!p) { allyNo--; break; }
      survivors.push(newSurvivor(c, p));
      sub.push(`${JOBS[c.job].name} ${c.name}의 구조 신호! ${dirFrom(p.x, p.y)} ${MAP.regionName(p.x, p.y)} — 미니맵에 표시했어요`);
    }
    if (allies.length && wave >= kitWave) { // 동료가 있을 때만(쓰러진 동료 포함), 2~3웨이브마다. 이미 맵에 있거나 들고 있으면 안 나온다
      kitWave = wave + randi(2, 3);
      if (!hasKit && !pickups.some((p) => p.type === 'kit')) {
        const p = randomSpot(500, isCity);
        if (p) { dropPickup(p.x, p.y, 'kit', { keep: true }); sub.push(`${MAP.regionName(p.x, p.y)}에 동료 부활 키트가 나타났어요`); }
      }
    }
    if (sub.length) { msg.info = sub; msg.t = 6; }
  }
  const SUPPLY_TIME = 40;
  const dirFrom = (x, y) => DIRS[(Math.round(Math.atan2(y - player.y, x - player.x) / (Math.PI / 4)) + 8) % 8];
  function dropSupply() {
    const p = randomSpot(700, (x, y) => dist(x, y, player.x, player.y) < 1700);
    if (!p) return;
    dropPickup(p.x, p.y, 'supply', { keep: true, exp: SUPPLY_TIME });
    radio = { text: `보급 상자 투하! ${dirFrom(p.x, p.y)} ${MAP.regionName(p.x, p.y)} · ${SUPPLY_TIME}초 안에 가져가세요`, t: 6 }; sfx.wave();
  }
  function recruit(v) {
    const a = { ...v, lvl: 1 + Math.max(0, Math.floor((waveScale().dmg - 1) / GROW.hp * GROW.join)), xp: 0, hp: 100, maxHp: 100, vest: 0, pain: 0, speed: 228, gun: 0, owned: { pistol: true, sniper: v.job === 'sniper' }, mag: { pistol: WEAPONS.pistol.mag, sniper: WEAPONS.sniper.mag }, reserve: { pistol: Infinity, sniper: WEAPONS.sniper.ammoAmt }, fireT: 0, reloadT: 0,
      cash: 600 + Math.max(0, wave - CREW[0].wave) * 150, // 혼자 버티며 모은 돈. 늦게 만날수록 많다
      kills: 0,
      down: false, inv: 1.5, target: null, thinkT: 0, shopT: 1, follow: true, hitT: 0, selfT: 0, stealth: 0, stealthCd: 0, trip: null, lootT: 0, workT: 0, jobT: 0, goal: null, plan: null, field: null, fieldKey: '', fleeA: 0, fleeT: 0 };
    if (!allies.length) kitWave = wave + randi(2, 3); // 첫 동료가 생긴 때부터 센다
    fitHp(a); a.hp = a.maxHp; allies.push(a); meet('job:' + a.job, JOBS[a.job].name); flowDirty = true;
    msg = { text: `${JOBS[a.job].name} ${a.name} 합류!`, t: 4, info: [JOBS[a.job].info] }; sfx.clear();
  }
  // 레벨과 방탄복에 맞춰 최대 체력을 다시 계산한다. 방탄복은 동료마다 따로 산다
  function fitHp(a) {
    const mh = lvlHp(a);
    if (a.maxHp !== mh) { if (!a.down) a.hp += mh - a.maxHp; a.maxHp = mh; }
  }
  function hurtAlly(a, d) {
    if (a.down || a.inv > 0 || d <= 0) return;
    a.hp -= d; a.hitT = 0.1; a.selfT = 2.5; a.pain += d / a.maxHp; a.inv = GROW.guard; blood(a.x, a.y, 6, 120);
    if (a.hp > 0) return;
    a.hp = 0; a.down = true; a.target = null; a.goal = null; a.trip = null; a.stealth = 0; a.reloadT = 0; flowDirty = true;
    if (a.cash > 0) { dropPickup(a.x + 22, a.y + 14, 'cash', { amt: a.cash, keep: true }); a.cash = 0; }
    bloodDecal(a.x, a.y, 16); sfx.hurt();
    msg = { text: `${a.name} 쓰러짐! ` + (hasKit ? '다가가서 E로 부활시키세요' : '동료 부활 키트를 찾아야 해요'), t: 3.5 };
  }
  function nearestBody() {
    let best = null, bd = REVIVE_RANGE;
    for (const a of allies) if (a.down) { const d = dist(a.x, a.y, player.x, player.y); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  function reviveAlly(a) {
    hasKit = false; a.down = false; a.hp = a.maxHp; a.inv = 2; a.follow = true; flowDirty = true;
    rings.push({ x: a.x, y: a.y, r: 90, color: '120,255,190', life: 0.7, max: 0.7 });
    msg = { text: `${a.name} 부활!`, t: 2.5 }; sfx.clear();
  }
  const hasAmmo = (a, k) => a.owned[k] && a.mag[k] + a.reserve[k] > 0;
  const allyWeapon = (a) => (hasAmmo(a, 'sniper') ? 'sniper' : 'pistol'); // 저격수만 저격총, 나머지는 권총 고정
  // ---------- 동료의 돈 쓰기: 필요한 것마다 점수를 매겨 가장 급한 것을 산다 (무작위 없음) ----------
  function ammoNeed(a, k) { // 0: 충분, 1: 바닥. 쉬는 시간에는 넉넉히 채워 둔다
    const want = WEAPONS[k].ammoAmt * (phase === 'break' ? 1 : 0.5);
    return clamp(1 - (a.mag[k] + a.reserve[k]) / want, 0, 1);
  }
  const medkitHeal = (a) => Math.max(50, Math.round(a.maxHp * 0.4));
  function healNeed(a, self) {
    let v = 1 - a.hp / a.maxHp;
    if (self) return v * 1.5; // 위험할 때는 일찍 쓴다
    if (a.job === 'medic') return 0; // 안전하면 의사는 직접 치료하면 된다
    if (allies.some((m) => m !== a && m.job === 'medic' && !m.down && m.selfT <= 0 && dist(m.x, m.y, a.x, a.y) < 500)) v *= 0.4; // 의사가 가까우면 기다린다
    return v;
  }
  // 장비 투자: 방탄복, 저격수는 저격총 강화까지. '좋아지는 정도 ÷ 가격'으로 비교하고, 훨씬 좋은 게 있으면 돈을 모은다
  const vestPrice = (a) => Math.round(400 * Math.pow(1.5, a.vest) / 10) * 10, gunPrice = (a) => Math.round(350 * Math.pow(1.22, a.gun) / 10) * 10;
  function invest(a) {
    if (a.job === 'mechanic' && (a.vest >= 1 + wave / 8 || typeCount('mg') + typeCount('cannon') < 2 || a.cash < vestPrice(a) + 800)) return; // 정비공의 돈은 건설이 먼저
    const list = [{ cost: vestPrice(a), v: (VEST_HP / (100 + VEST_HP * a.vest)) * (1 + Math.min(1.5, a.pain)) / vestPrice(a) }]; // 많이 맞을수록 방탄복이 급하다
    if (a.job === 'sniper') list.push({ gun: true, cost: gunPrice(a), v: 2 * 0.2 / gunMul(a) / gunPrice(a) });
    const top = Math.max(...list.map((o) => o.v));
    const buy = list.filter((o) => o.v >= top * 0.6 && a.cash >= o.cost + MEDKIT).sort((p, q) => q.v - p.v)[0];
    if (!buy) return;
    a.cash -= buy.cost; sfx.buy();
    if (buy.gun) { a.gun++; floatText(a.x, a.y - 40, `${a.name}: 저격총 +${a.gun}`, '#ffd54a', 15); }
    else { a.vest++; fitHp(a); floatText(a.x, a.y - 40, `${a.name}: 방탄복 +${a.vest}`, '#8fd0ff', 15); }
  }
  function allyShopping(a, self) {
    const opts = [{ v: healNeed(a, self), min: 0.45, cost: MEDKIT, kit: true }];
    if (a.job === 'sniper') opts.push({ v: ammoNeed(a, 'sniper'), min: 0.35, cost: WEAPONS.sniper.ammoPrice, k: 'sniper' });
    const buy = opts.filter((o) => o.v >= o.min && a.cash >= o.cost).sort((p, q) => q.v - p.v)[0];
    if (!buy) { if (!opts.some((o) => o.v >= o.min)) invest(a); return; } // 급한 게 없을 때만 장비에 투자
    a.cash -= buy.cost;
    if (buy.kit) { const n = Math.min(a.maxHp - a.hp, medkitHeal(a)); a.hp += n; floatText(a.x, a.y - 30, `구급상자 +${Math.round(n)}`, '#ff9aa8', 13); }
    else { a.reserve[buy.k] += WEAPONS[buy.k].ammoAmt; floatText(a.x, a.y - 30, WEAPONS[buy.k].name + ' 탄약 구매', '#8fd0ff', 13); }
  }
  // ---------- 정비공의 건설: 첫 터렛 → Lv2 → 앞쪽 벽 4칸 → Lv3 → 벽 한 바퀴 → 업그레이드 → 다음 터렛 (자기 돈으로) ----------
  // 잠시 제외할 대상들. 하나만 기억하면 갈 수 없는 두 곳을 번갈아 고르느라 다른 일을 못 한다
  function skipIt(a, t, sec) { a.skips = (a.skips || []).filter((q) => q.until > elapsed && q.t !== t); a.skips.push({ t, x: t.x, y: t.y, until: elapsed + sec }); }
  const skipped = (a, t) => !!a.skips && a.skips.some((q) => q.until > elapsed && (q.t === t || (q.x === t.x && q.y === t.y)));
  const buildMoney = (a) => a.cash - (a.hp < a.maxHp * 0.8 ? MEDKIT : 0);
  const nearBase = (t) => !t.dead && dist(t.x, t.y, player.x, player.y) < JOB_LEASH;
  const turretGoal = () => Math.min(6, 2 + Math.floor(wave / 5)); // 정비공이 채우려는 터렛 수 (내가 세운 것 포함)
  // 이 칸을 막아도 주변 길이 끊기지 않는지: 둘레 8칸의 빈 칸이 한 덩어리로 이어져 있어야 한다
  const RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  function keepsPath(cx, cy) {
    const open = RING.map(([i, j]) => !blocked(cx + i, cy + j));
    if (open.every((o) => o)) return true;
    let groups = 0;
    for (let k = 0; k < 8; k++) if (open[k] && !open[(k + 7) % 8]) { // 덩어리의 시작. 모서리 칸 하나뿐이면 어차피 지나갈 수 없다
      let n = k, side = false; while (open[n % 8] && n < k + 8) { if (n % 2 === 0) side = true; n++; }
      if (side) groups++;
    }
    return groups <= 1;
  }
  function canBuild(type, cx, cy, me) {
    if (cx <= 1 || cy <= 1 || cx >= MW - 2 || cy >= MH - 2 || blocked(cx, cy) || mines.some((m) => m.cx === cx && m.cy === cy)) return false;
    if (isTurret(type) && nextToTurret(cx, cy)) return false;
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    for (const e of [player, ...zombies, ...allies, ...survivors]) if (e !== me && Math.abs(e.x - x) < TILE / 2 + e.r && Math.abs(e.y - y) < TILE / 2 + e.r) return false;
    return keepsPath(cx, cy);
  }
  function turretSite(a, type) { // 내 주변에서 트이고, 좀비가 오는 쪽이고, 다른 터렛과 떨어진 칸
    const near = structures.filter((t) => nearBase(t) && isTurret(t.type)), bx = near.length ? near.reduce((n, t) => n + t.x, 0) / near.length : player.x, by = near.length ? near.reduce((n, t) => n + t.y, 0) / near.length : player.y;
    const ox = Math.floor(bx / TILE), oy = Math.floor(by / TILE); let best = null, bs = -Infinity;
    for (let cy = oy - 7; cy <= oy + 7; cy++) for (let cx = ox - 7; cx <= ox + 7; cx++) {
      const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE, d = dist(x, y, bx, by), pd = dist(x, y, player.x, player.y);
      if (pd < 90 || pd > JOB_LEASH - 100 || d > 7.5 * TILE || cx < 0 || cy < 0 || cx >= MW || cy >= MH || followFlow[idx(cx, cy)] === Infinity) continue;
      if (near.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < TILE * 3.5) || !canBuild(type, cx, cy, a)) continue;
      let room = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!blocked(cx + i, cy + j)) room++;
      let v = room * 0.3 - Math.abs(d - 4 * TILE) / TILE - dist(x, y, a.x, a.y) / 600;
      for (const w of waveDirs) v += ((x - bx) * Math.cos(w * Math.PI / 4) + (y - by) * Math.sin(w * Math.PI / 4)) / TILE * 0.4;
      if (v > bs) { bs = v; best = { cx, cy }; }
    }
    return best;
  }
  // 다음에 할 건설 일 하나. { build, cx, cy } 또는 업그레이드할 설치물
  function buildPlan(a) {
    const money = buildMoney(a), near = structures.filter(nearBase), tur = near.filter((t) => isTurret(t.type));
    const job = (type, c) => ({ build: type, cx: c.cx, cy: c.cy, x: (c.cx + 0.5) * TILE, y: (c.cy + 0.5) * TILE, hp: 1, maxHp: 1 });
    const skip = (g) => skipped(a, g);
    const low = Math.min(...tur.map((t) => t.lvl)), type = tur.filter((t) => t.type === 'cannon').length * 2 + 2 <= tur.filter((t) => t.type === 'mg').length ? 'cannon' : 'mg';
    const ring = (early) => { // Lv2가 된 터렛부터, 많이 싸우는 순서로 둘레를 감싼다. early면 Lv2는 좀비가 오는 쪽 4칸까지만
      if (money < BUILD.barricade.price) return null;
      for (const t of tur.filter((u) => u.lvl >= 2).sort((p, q) => (q.busy || 0) - (p.busy || 0))) {
        const cx = Math.floor(t.x / TILE), cy = Math.floor(t.y / TILE); let best = null, bd = Infinity;
        if (early && t.lvl < 3 && near.filter((b) => b.type === 'barricade' && Math.abs(b.x - t.x) < TILE * 1.5 && Math.abs(b.y - t.y) < TILE * 1.5).length >= 4) continue;
        for (const [i, j] of RING) { const g = job('barricade', { cx: cx + i, cy: cy + j }), d = dist(g.x, g.y, a.x, a.y) - Math.max(0, ...waveDirs.map((w) => i * Math.cos(w * Math.PI / 4) + j * Math.sin(w * Math.PI / 4))) * TILE * 2; if (d < bd && !skip(g) && canBuild('barricade', g.cx, g.cy, a)) { bd = d; best = g; } }
        if (best) return best;
      }
      return null;
    };
    const more = () => { if (money < buildPrice(type)) return null; const c = turretSite(a, type); return c && !skip(job(type, c)) ? job(type, c) : null; };
    if (!tur.length) return more();
    if (low >= tur.length + 2 && tur.length < turretGoal()) return ring() || more(); // 있는 터렛이 충분히 크면 다음 터렛. 모자라면 돈을 모은다
    const front = ring(true); if (front) return front; // 벽은 싸니까 Lv2부터 바로 세운다
    // 그다음 업그레이드: 많이 싸우고 레벨이 낮은 터렛부터
    let pick = null, pv = -1;
    for (const t of tur) { const v = (1 + Math.min(2, (t.busy || 0) / 15)) / t.lvl / t.lvl; if (!skip(t) && v > pv) { pv = v; pick = t; } }
    if (pick && upgCost(a, pick) <= money) return pick;
    if (phase === 'break' || !pick || pick.lvl >= 3) { const g = ring(); if (g) return g; } // 터렛을 못 올리는 동안 벽을 채운다
    const wall = near.filter((t) => t.type === 'barricade' && t.lvl < low - 1 && !skip(t)).sort((p, q) => p.lvl - q.lvl)[0]; // 벽은 터렛보다 앞서 올리지 않는다
    return wall && upgCost(a, wall) <= money * 0.3 ? wall : null;
  }
  // 흐름장을 따라 한 걸음 갈 방향. 갈 수 없으면 null
  function stepDir(a, field) {
    const ni = nextCell(Math.floor(a.x / TILE), Math.floor(a.y / TILE), field);
    if (ni < 0) return null;
    const tx = (ni % MW + 0.5) * TILE - a.x, ty = (((ni / MW) | 0) + 0.5) * TILE - a.y, l = Math.hypot(tx, ty) || 1;
    return [tx / l, ty / l];
  }
  // 직업이 찾아갈 대상 (의사: 가장 많이 다친 사람, 정비공: 고치거나 업그레이드할 설치물)
  function findGoal(a) {
    let best = null, bs = 0;
    const rate = (t, v) => { if (v <= 0 || dist(t.x, t.y, player.x, player.y) > JOB_LEASH || skipped(a, t)) return; v -= dist(a.x, a.y, t.x, t.y) / 4000; if (v > bs) { bs = v; best = t; } };
    if (a.job === 'medic') for (const t of humans()) { if (t !== a && t.hp < t.maxHp * 0.95) rate(t, 1.3 - t.hp / t.maxHp); }
    if (a.job === 'mechanic') {
      for (const t of structures) { const hurt = 1 - t.hp / t.maxHp; if (!t.dead && hurt > 0.02) rate(t, hurt + (t.type === 'barricade' ? 0.55 : 0.6 + Math.min(0.3, (t.busy || 0) / 50))); }
      if (bs < 0.75) { a.plan = buildPlan(a); if (a.plan) best = a.plan; } // 터렛 15%, 벽 20%보다 더 부서졌으면 고치기가 먼저. 아니면 짓거나 올리고, 할 게 없으면 작은 흠집도 고친다
    }
    return best;
  }
  function heal(a, t) {
    const n = Math.min(t.maxHp - t.hp, healAmt(a)); t.hp += n; a.workT = 1; gainXp(a, n / HEAL);
    floatText(t.x, t.y - 24, '+' + Math.ceil(n), '#7fffa8', 13); rings.push({ x: t.x, y: t.y, r: 30, color: '120,255,170', life: 0.4, max: 0.4 });
  }
  // 정비공이 일할 수 있는 자리: 바로 옆이거나, 바리케이드 한 겹 너머의 빈 칸
  const jobKey = (g) => Math.floor(g.x / TILE) + ',' + Math.floor(g.y / TILE);
  function workSpots(g) {
    const cx = Math.floor(g.x / TILE), cy = Math.floor(g.y / TILE), out = [];
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      const px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
      if (dist(px, py, g.x, g.y) < TURRET_REACH && !blocked(x, y)) out.push({ x: px, y: py });
    }
    return out;
  }
  const canWork = (a, g) => dist(a.x, a.y, g.x, g.y) <= WORK_RANGE || (a.field && a.fieldKey === jobKey(g) && a.field[idx(Math.floor(a.x / TILE), Math.floor(a.y / TILE))] === 0);
  function doJob(a, dt) { // 대상 옆에서 일하기
    const g = a.goal;
    if (a.job === 'medic') { if (a.workT <= 0 && dist(a.x, a.y, g.x, g.y) < HEAL_RANGE) heal(a, g); return; }
    if (!canWork(a, g)) return;
    if (g.build) {
      const cost = buildPrice(g.build);
      a.goal = null; a.jobT = 0.35;
      if (a.cash < cost || !canBuild(g.build, g.cx, g.cy, a)) { skipIt(a, g, 3); return; }
      a.cash -= cost; addStruct(g.build, g.cx, g.cy, a); gainXp(a, g.build === 'barricade' ? 2 : 12); sfx.place();
      if (g.build !== 'barricade') say(a, 'build', `${BUILD[g.build].name}을 세웠어요!`, 15);
      return;
    }
    if (g.hp < g.maxHp) {
      const n = Math.min(g.maxHp - g.hp, repairRate(a) * dt); g.hp += n; gainXp(a, n / REPAIR_RATE);
      if (a.workT <= 0) { a.workT = 0.3; for (let i = 0; i < 3; i++) part(g.x + rand(-14, 14), g.y + rand(-14, 14), rand(-70, 70), rand(-70, 70), 0.25, 2.5, '#ffd27a', 4, true); }
    } else if (g === a.plan && a.cash >= upgCost(a, g)) {
      a.cash -= upgCost(a, g); gainXp(a, 10); levelUp(g);
      floatText(g.x, g.y - 30, `${a.name}: Lv${g.lvl} 업그레이드`, '#ffd54a', 15); sfx.buy(); a.jobT = 0;
    } else a.jobT = 0;
  }
  // 빠져나갈 방향: 16방향 중 좀비가 적고 막히지 않은 쪽
  function escapeDir(a, dp) {
    const near = []; forNear(a.x, a.y, (z) => { if (!z.dead) near.push(z); }, 7);
    let best = null, bs = Infinity;
    for (let i = 0; i < 16; i++) {
      const t = i * Math.PI / 8, ux = Math.cos(t), uy = Math.sin(t);
      let v = 0;
      for (const q of [45, 100, 170]) {
        const x = a.x + ux * q, y = a.y + uy * q;
        if (blocked(Math.floor(x / TILE), Math.floor(y / TILE))) { v += 900 / q; break; }
        for (const z of near) { const d = Math.max(8, dist(x, y, z.x, z.y) - z.r - a.r); if (d < 130) v += (130 - d) / d * (z.dmg > 30 ? 1.5 : 1); }
      }
      if (dp > 450) v += (1 - (ux * (player.x - a.x) + uy * (player.y - a.y)) / dp) * 3; // 너무 멀리는 안 가게
      v -= (ux * Math.cos(a.fleeA) + uy * Math.sin(a.fleeA)) * 1.2; // 방향을 자주 바꾸지 않게
      if (v < bs) { bs = v; best = t; }
    }
    return best;
  }
  // 나와 좀비 사이에 설치물이 있으면 당장 손이 닿지 않는다
  function fenced(a, z) {
    const n = Math.ceil(dist(a.x, a.y, z.x, z.y) / 14);
    for (let i = 1; i < n; i++) { const t = i / n; if (structAt[idx(Math.floor((a.x + (z.x - a.x) * t) / TILE), Math.floor((a.y + (z.y - a.y) * t) / TILE))]) return true; }
    return false;
  }
  function updateAlly(a, dt) {
    fitHp(a);
    a.hitT -= dt; a.inv -= dt; a.pain *= Math.exp(-dt / 40); // pain: 최근에 얼마나 맞았는지
    if (a.down) return;
    a.fireT -= dt; a.thinkT -= dt; a.shopT -= dt; a.selfT -= dt; a.workT -= dt; a.jobT -= dt;
    if (a.reloadT > 0) {
      a.reloadT -= dt;
      if (a.reloadT <= 0) { const k = a.weapon, n = Math.min(WEAPONS[k].mag - a.mag[k], a.reserve[k]); a.reloadT = 0; a.mag[k] += n; a.reserve[k] -= n; }
    }
    // 위험 판단: 맞았거나, 좀비가 붙었거나, 체력이 낮은데 적이 보이면 자기 보호
    const sniper = a.job === 'sniper', looter = a.job === 'looter', keep = sniper ? 230 : 170, dp = dist(a.x, a.y, player.x, player.y);
    let ax = 0, ay = 0, grabbed = false; // grabbed: 바로 옆까지 붙은 좀비가 있다
    forNear(a.x, a.y, (z) => { if (sniper && (z.dead || fenced(a, z))) return; const dx = a.x - z.x, dy = a.y - z.y, d = Math.hypot(dx, dy) || 1, f = 1 - (d - z.r) / keep; if (!z.dead && f > 0) { ax += (dx / d) * f * 1.5; ay += (dy / d) * f * 1.5; if (d < z.r + a.r + 22) grabbed = true; } }, 5);
    for (const q of pools) { const d = dist(a.x, a.y, q.x, q.y) || 1; if (d < q.r + 45) { ax += (a.x - q.x) / d * 1.2; ay += (a.y - q.y) / d * 1.2; } }
    const danger = Math.hypot(ax, ay) > 0.5, hurtLow = a.hp < a.maxHp * 0.35,
      // 저격수는 싸움이 본업이라 조금만 위험해도 물러난다. 나머지는 바로 옆까지 붙었거나 많이 다쳤을 때만 일을 멈춘다
      risky = sniper ? danger || a.selfT > 0 || (hurtLow && !!a.target) : (grabbed && a.hp < a.maxHp * 0.7) || (hurtLow && (danger || a.selfT > 0));
    if (looter) a.speed = Math.min(300, 245 + 3 * (a.lvl - 1));
    if (sniper || looter) {
      a.stealthCd -= dt;
      if (a.stealth > 0) { a.stealth -= dt; if (a.stealth <= 0) unhide(a); }
      // 은신 판단: 포위되거나 위험하면 빠져나가려고, 안전하면 보스·브루트를 기습하려고 쓴다
      else if (a.stealthCd <= 0 && (risky || (sniper && a.target && !a.target.dead && ['boss', 'tyrant', 'commander', 'mutator', 'brute', 'wrecker'].includes(a.target.type) && a.hp > a.maxHp * 0.6))) hide(a);
    }
    const hidden = a.stealth > 0, self = risky && !hidden;
    if (a.shopT <= 0) { a.shopT = 1; allyShopping(a, self); }
    // 목표와 무기 고르기
    if (a.thinkT <= 0 || !a.target || a.target.dead) {
      a.thinkT = 0.25; a.target = null; let bs = Infinity, saved = null;
      for (const z of zombies) {
        if (z.dead) continue;
        const d = dist(a.x, a.y, z.x, z.y); if (d > sight(a)) continue;
        const rock = z.type === 'wrecker' && !grabbed, w = sniper && (!self || rock) ? sniperValue(a, z) : null, v = d - (w ? w.v : 0); // 좀비가 몰려와도 바로 옆만 아니면 파괴자부터
        if (v < bs && los(a.x, a.y, z.x, z.y)) { bs = v; a.target = z; saved = w && w.who; }
      }
      if (saved && saved.hp < saved.maxHp * 0.5) say(a, 'guard', saved === player ? '붙은 좀비는 제가 맡을게요!' : `${saved.name}, 제가 엄호할게요!`, 15);
      if (a.target && a.reloadT <= 0) { const k = allyWeapon(a); if (k !== a.weapon) { a.weapon = k; a.fireT = Math.max(a.fireT, 0.15); } }
    }
    // 직업 일: 안전할 때만. 의사는 위험하면 자기부터 치료
    if (a.job === 'medic' && a.workT <= 0 && a.hp < a.maxHp && (self || a.hp < a.maxHp * 0.5)) heal(a, a);
    if (sniper) updateHunt(a, dt);
    if (looter) updateLoot(a, dt);
    if (self) a.goal = null;
    else if (a.jobT <= 0) { a.jobT = 0.4; a.goal = findGoal(a); }
    if (a.goal && a.goal.dead) a.goal = null;
    // 이동
    // 개인 플레이: 싸울 상대가 있고 건강하면 더 멀리까지 혼자 싸우고, 아니면 가까이 모인다
    const brave = !!a.target && a.hp > a.maxHp * 0.6;
    if (dp > (brave ? 480 : 260)) a.follow = true; else if (dp < (brave ? 340 : 130)) a.follow = false;
    const ghost = hidden && a.trip; // 은신한 채 주우러 갈 때는 좀비 사이를 그대로 지나간다
    // 멀리 떨어졌으면 좀비에게 밀려 남지 않게, 피하는 힘을 줄이고 따라오는 것을 먼저 한다
    const al = Math.hypot(ax, ay), keepUp = !a.trip && dp > 650 && al > 0.7 ? 0.7 / al : 1;
    let mx = ghost ? 0 : ax * keepUp, my = ghost ? 0 : ay * keepUp, dir = null;
    const g = a.goal, busy = !sniper && !self && (a.trip || g);
    if (busy && al > 0.45) { mx *= 0.45 / al; my *= 0.45 / al; } // 일하러 가는 중에는 좀비를 피하되, 일이 먼저다
    if (a.trip) dir = tripDir(a);
    else if (g) {
      if (a.job === 'medic' ? dist(a.x, a.y, g.x, g.y) > 90 : !canWork(a, g)) {
        const key = jobKey(g);
        if (g !== player && (a.fieldKey !== key || a.fieldN !== flowN) && (a.fieldKey !== key || !(a.fieldT > elapsed))) { a.field = a.field || new Float32Array(MW * MH); fillFlow(a.field, a.job === 'medic' ? [g] : workSpots(g), true); a.fieldKey = key; a.fieldN = flowN; a.fieldT = elapsed + 0.5; }
        dir = stepDir(a, g === player ? followFlow : a.field);
        if (!dir && (g === player || a.fieldN === flowN) && !(a.job === 'mechanic' && canWork(a, g))) { skipIt(a, g, 5); a.goal = null; } // 갈 수 없는 대상은 잠시 제외
      }
    } else if (a.hunt) { // 쏠 수 있는 자리까지 다가가서 멈춘다
      const h = a.hunt;
      if (dist(a.x, a.y, h.x, h.y) > sight(a) * 0.85 || !los(a.x, a.y, h.x, h.y)) {
        const key = 'h' + Math.floor(h.x / TILE) + ',' + Math.floor(h.y / TILE);
        if ((a.fieldKey !== key || a.fieldN !== flowN) && !(a.fieldT > elapsed)) { a.field = a.field || new Float32Array(MW * MH); fillFlow(a.field, [h], true); a.fieldKey = key; a.fieldN = flowN; a.fieldT = elapsed + 0.5; }
        if (a.fieldKey[0] === 'h') { dir = stepDir(a, a.field); if (!dir) { skipIt(a, h, 4); a.hunt = null; } }
      }
    } else if (a.follow && (!danger || dp > 650)) dir = stepDir(a, followFlow);
    if (danger && !dir && !busy) {
      a.fleeT -= dt; if (a.fleeT <= 0) { a.fleeT = 0.12; a.fleeA = escapeDir(a, dp); }
      mx = Math.cos(a.fleeA); my = Math.sin(a.fleeA);
    } else if (dir) { mx += dir[0]; my += dir[1]; }
    if (a.goal) doJob(a, dt);
    for (const o of [player, ...allies]) { if (o === a || o.down) continue; const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < 46) { mx += (dx / d) * 0.6; my += (dy / d) * 0.6; } }
    const ml = Math.hypot(mx, my);
    if (ml > 0.15) {
      const sp = a.speed * Math.min(1, ml) / ml, pc = idx(Math.floor(a.x / TILE), Math.floor(a.y / TILE));
      moveEnt(a, mx * sp * dt, my * sp * dt); a.walk += dt * 12;
      if (idx(Math.floor(a.x / TILE), Math.floor(a.y / TILE)) !== pc) { flowDirty = true; if (looter) reveal(a.x, a.y); }
    }
    // 조준과 사격
    const want = a.target ? Math.atan2(a.target.y - a.y, a.target.x - a.x) : ml > 0.15 ? Math.atan2(my, mx) : a.angle;
    a.angle += angDiff(a.angle, want) * Math.min(1, dt * 14);
    const k = a.weapon, w = WEAPONS[k];
    if (a.mag[k] <= 0 || (!a.target && a.mag[k] < w.mag)) { if (a.reloadT <= 0 && a.reserve[k] > 0) a.reloadT = w.reload; }
    if (a.target && a.reloadT <= 0 && a.fireT <= 0 && a.mag[k] > 0 && Math.abs(angDiff(a.angle, want)) < (sniper ? 0.05 : 0.12) && (!hidden || (sniper && !danger && a.stealth < stealthTime(a) - 0.5))) {
      if (hidden) { a.ambush = true; floatText(a.x, a.y - 44, '기습!', '#ffd54a', 16); }
      shoot(a, a);
      if (hidden) { a.ambush = false; unhide(a); }
      if (canPlay('ally', 90)) sfx[k]();
    }
  }
  function updateAllies(dt) {
    for (const v of survivors) { v.t += dt; const by = allies.find((a) => !a.down && a.job === 'looter' && dist(v.x, v.y, a.x, a.y) < 55); if (by || dist(v.x, v.y, player.x, player.y) < 55) { v.joined = true; recruit(v); if (by) { gainXp(by, 15); say(by, 'found', `${v.name}, 같이 가요!`, 3); } } }
    survivors = survivors.filter((v) => !v.joined);
    for (const a of allies) updateAlly(a, dt);
  }

  // ---------- 총알 ----------
  function updateBullets(dt) {
    for (const b of bullets) {
      gunHit = b.from === 'p' && !b.owner; turretHit = b.from === 't'; towerOf = b.tower ? b.tower.owner : null;
      b.life -= dt;
      const steps = Math.max(2, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 16)); // 빠른 총알이 좀비를 건너뛰지 않게
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += (b.vx * dt) / steps; b.y += (b.vy * dt) / steps;
        if (wallAt(b.x, b.y)) {
          b.dead = true;
          if (b.explode) explode(b.x - b.vx * 0.01, b.y - b.vy * 0.01, b.explode, b.dmg, { owner: b.owner });
          else if (b.kind === 'acid') blood(b.x, b.y, 5, 80, '#9fd23a');
          else for (let i = 0; i < 3; i++) part(b.x, b.y, rand(-90, 90), rand(-90, 90), 0.2, 2, '#ffd27a', 5, true);
          break;
        }
        if (b.from === 'z') {
          const hit = humans().find((t) => !(t.stealth > 0) && dist(b.x, b.y, t.x, t.y) < t.r + 6);
          if (hit) { b.dead = true; hurtHuman(hit, b.dmg); blood(b.x, b.y, 6, 80, b.kind === 'rock' ? '#8a8578' : '#9fd23a'); break; }
          const cx = Math.floor(b.x / TILE), cy = Math.floor(b.y / TILE), st = structAt[idx(cx, cy)];
          if (st) { b.dead = true; damageStruct(st, b.sdmg || b.dmg); blood(b.x, b.y, 6, 80, b.kind === 'rock' ? '#8a8578' : '#9fd23a'); }
          continue;
        }
        forNear(b.x, b.y, (z) => {
          if (z.dead || b.hits.includes(z) || (b.only && b.only !== z && !b.only.dead)) return; // only: 저격수가 파괴자를 노린 총알은 앞의 좀비에 막히지 않는다
          if (dist(b.x, b.y, z.x, z.y) < z.r + 3) {
            if (b.explode) { b.dead = true; explode(b.x, b.y, b.explode, b.dmg, { owner: b.owner }); return true; }
            b.hits.push(z);
            const sp = Math.hypot(b.vx, b.vy);
            blood(b.x, b.y, 4, 120, z.type === 'spitter' || z.type === 'boomer' ? '#6a8a20' : '#7a1010');
            const armored = z.type === 'armored';
            if (armored) for (let i = 0; i < 3; i++) part(b.x, b.y, rand(-120, 120), rand(-120, 120), 0.18, 2, '#dfe8ff', 4, true);
            const shield = z.type === 'shielder' && b.kind === 'bullet' && !(b.owner && b.owner.job === 'sniper') && Math.abs(angDiff(z.angle, Math.atan2(-b.vy, -b.vx))) < 1.05;
            if (shield) { for (let i = 0; i < 3; i++) part(b.x, b.y, rand(-120, 120), rand(-120, 120), 0.18, 2, '#9fd0ff', 4, true); b.pierce = 0; }
            damageZombie(z, b.dmg * (armored ? 0.5 : shield ? 0.12 : 1), (b.vx / sp) * 90, (b.vy / sp) * 90, b.owner);
            if (b.owner && b.owner.job === 'sniper' && !z.dead) markZombie(b.owner, z);
            if (b.pierce > 0) b.pierce--; else { b.dead = true; return true; }
          }
        });
      }
      if (b.life <= 0 && !b.dead) { b.dead = true; if (b.explode) explode(b.x, b.y, b.explode, b.dmg, { owner: b.owner }); }
    }
    gunHit = turretHit = false; towerOf = null;
    bullets = bullets.filter((b) => !b.dead);
  }

  // ================= 입력 =================
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, wx: 0, wy: 0 };
  window.addEventListener('keydown', (e) => {
    if (codexOpen) { if (e.code === 'Escape' || e.code === 'KeyH') toggleCodex(false); return; }
    if (state !== 'play') return;
    keys[e.code] = true;
    if (e.code === 'KeyH' && !shopOpen) { for (const k in keys) keys[k] = false; toggleCodex(true); return; }
    if (e.code === 'KeyB') { toggleShop(); return; }
    if (shopOpen) { if (e.code === 'Escape') toggleShop(false); return; }
    if (e.code === 'Escape') { if (placing) placing = null; else paused = !paused; }
    if (e.code === 'KeyP') paused = !paused;
    if (paused) return;
    if (e.code.startsWith('Digit')) { const k = WEAPON_ORDER[+e.code.slice(5) - 1]; if (k) switchWeapon(k); }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyT') repair();
    if (e.code === 'KeyX' && !e.repeat) demolish();
    if (e.code === 'Space' && !e.repeat) roll();
    if (e.code === 'KeyF') placing = placing === 'barricade' ? null : 'barricade';
    if (e.code === 'KeyG') placing = placing === 'mine' ? null : 'mine';
    if (e.code === 'KeyN' && !e.repeat) nextWave();
    if (e.code === 'KeyM') muted = !muted;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; if (state === 'play' && !shopOpen && !codexOpen && !storyOn) paused = true; });
  cv.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener('mousedown', (e) => {
    audio();
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.wx = camX + mouse.x / view; mouse.wy = camY + mouse.y / view;
    if (state !== 'play' || shopOpen || codexOpen) return;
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
    if (shopOpen) { placing = null; shopNote = ''; renderShop(); }
  }
  $('shop-close').onclick = () => toggleShop(false);
  function renderShop() {
    $('shop-cash').textContent = '$ ' + fmt(cash);
    $('shop-note').textContent = shopNote;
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
      item(g3, B.name, buildPrice(k), B.desc + (k === 'mg' || k === 'cannon' ? ` · 터렛끼리 한 칸 띄우기 · 같은 종류마다 5% 비싸짐 (현재 ${typeCount(k)}기)` : ''), cash >= buildPrice(k), () => { toggleShop(false); placing = k; });
    }
    const turrets = structures.filter((t) => t.type !== 'barricade');
    const g5 = sec('터렛 정비');
    const costs = turrets.flatMap((t) => [upgPrice(t), ...(t.hp < t.maxHp * 0.95 ? [REPAIR_COST] : [])]);
    const low = costs.length ? Math.min(...costs) : 0;
    const why = !turrets.length ? '설치한 터렛이 없어요' : !costs.length ? '모든 터렛이 최고 상태예요' : cash < low ? `돈이 부족해요 (최소 $${low})` : '가진 돈으로 가능한 업그레이드·수리 중 하나를 무작위로 실행';
    item(g5, '랜덤 정비 1회', low ? `$${fmt(low)}~` : '-', why, costs.length > 0 && cash >= low, () => { shopNote = randomService() || ''; renderShop(); });
    const g4 = sec('생존');
    const dirty = MAP.decalCount() > 0;
    item(g4, '길 청소', CLEAN_COST, dirty ? '맵 전체의 피와 그을음을 모두 지움' : '지금은 길이 깨끗해요', dirty && cash >= CLEAN_COST, () => { cash -= CLEAN_COST; MAP.clearDecals(); particles = []; shopNote = '길을 깨끗이 청소했어요'; sfx.buy(); renderShop(); });
    item(g4, '구급상자', 150, `체력 +${Math.round(Math.max(50, player.maxHp * KIT_SHARE))} 회복 (최대 체력의 30%)`, cash >= 150 && player.hp < player.maxHp, () => { cash -= 150; player.hp = Math.min(player.maxHp, player.hp + Math.max(50, player.maxHp * KIT_SHARE)); sfx.buy(); renderShop(); });
    const hpPrice = 400 + maxHpBuys * 300;
    item(g4, '방탄 조끼', hpPrice, `최대 체력 +25 (현재 ${player.maxHp})`, cash >= hpPrice, () => { cash -= hpPrice; maxHpBuys++; player.maxHp += 25; player.hp += 25; sfx.buy(); renderShop(); });
  }

  // ================= 도감 UI =================
  const JOB_INFO = {
    sniper: ['우리 중 가장 강해요. 저격총은 좀비 3마리를 뚫고, 방패도 뚫어요.', '표식: 위험한 좀비가 6초 동안 모두에게 피해를 30% 더 받아요.', '위급한 사람에게 붙은 좀비부터 쏘고, 파괴자는 찾아가서 잡아요.', '은신: 5초 동안 좀비가 못 보고, 첫 발은 4배 피해로 기습해요.', '돈: 저격총 강화(끝없이) · 방탄복 · 구급상자 · 탄약', '레벨업: 피해, 사거리, 은신 시간'],
    medic: ['싸움보다 치료가 먼저예요. 다친 사람을 찾아가 1초마다 치료해요.', '많이 다쳤을 때만 자기부터 치료하며 피해요.', '무기: 권총 · 돈: 방탄복, 구급상자', '레벨업: 치료량이 크게 늘어요'],
    mechanic: ['자기 돈으로 터렛을 세우고 업그레이드해요.', 'Lv2부터 둘레를 바리케이드로 감싸고, 부서진 것은 무료로 고쳐요.', '자기가 세운 터렛이 번 돈은 다음 건설에 써요.', '무기: 권총 · 돈: 건설과 업그레이드, 방탄복, 구급상자', '레벨업: 수리 속도, 업그레이드 할인'],
    looter: ['보급 상자, 동료 부활 키트, 떨어진 아이템을 주워 와요.', '민재가 주운 탄약·구급상자는 모두가 10%씩 받아요. 다른 사람이 주우면 그 사람만 받아요.', '아직 못 만난 생존자가 있으면 찾아가 데려와요.', '좀비가 다른 사람을 먼저 쫓고, 위험하면 5초 동안 은신해요.', '무기: 권총(공격력 60%) · 돈: 방탄복, 구급상자', '레벨업: 이동 속도'],
  };
  function portrait(draw, scale) {
    const c = document.createElement('canvas'), keep = ctx; c.width = c.height = 112;
    ctx = c.getContext('2d'); ctx.translate(56, 56); ctx.scale(scale, scale);
    try { draw(); } finally { ctx = keep; }
    return c;
  }
  function renderCodex() {
    document.querySelectorAll('#codex-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === codexTab));
    const body = $('codex-body'); body.innerHTML = '';
    const card = (pic, title, lines, locked) => {
      const d = document.createElement('div'); d.className = 'entry' + (locked ? ' locked' : '');
      if (pic) d.appendChild(pic); else { const q = document.createElement('div'); q.className = 'unknown'; q.textContent = '?'; d.appendChild(q); }
      const t = document.createElement('div'); t.innerHTML = `<h4>${title}</h4>` + lines.map((l) => `<p>${l}</p>`).join('');
      d.appendChild(t); body.appendChild(d);
    };
    if (codexTab === 'ally') {
      $('codex-note').textContent = '동료는 저격수(3웨이브), 의사(6), 정비공(9), 약탈꾼(12) 순서로 나타나고, 미니맵과 파란 화살표로 위치를 알려 줘요. 다가가면 합류하고, 쓰러지면 동료 부활 키트로 살릴 수 있어요.';
      for (const k of CREW.map((m) => m.job)) if (!codexSeen.has('job:' + k)) card(null, '???', ['아직 구하지 못한 동료예요'], true); else card(portrait(() => drawHuman({ x: 0, y: 0, angle: -0.5, walk: 0, weapon: k === 'sniper' ? 'sniper' : 'pistol', job: k, color: JOBS[k].color }), 2.1), JOBS[k].name, JOB_INFO[k]);
    } else {
      const all = Object.keys(ZINFO);
      $('codex-note').textContent = `처음 만난 좀비가 하나씩 추가돼요. (${all.filter((k) => codexSeen.has(k)).length} / ${all.length})`;
      for (const k of all) {
        if (!codexSeen.has(k)) { card(null, '???', ['아직 만나지 못했어요'], true); continue; }
        const T = ZT[k], I = ZINFO[k];
        const z = { type: k, x: 0, y: 0, r: T.r, angle: 0.5, t: 0.4, hitT: 0, buffT: 0, windT: 0, dashT: 0, skillT: 0, body: T.body, shirt: T.shirt[0], hp: 1, maxHp: 1 };
        card(portrait(() => drawZombie(z), Math.min(2.4, 34 / T.r / (k === 'boss' || k === 'tyrant' ? 1.3 : 1))), I[0], [I[1], `<b>공략</b> ${I[2]}`, `<small>기본 체력 ${T.hp} · 속도 ${T.speed[1]} · 공격력 ${T.dmg || '폭발'}</small>`]);
      }
    }
  }
  function toggleCodex(force) {
    codexOpen = force ?? !codexOpen; mouse.down = false;
    $('codex').classList.toggle('hidden', !codexOpen);
    if (codexOpen) { placing = null; renderCodex(); }
  }
  $('codex-close').onclick = () => toggleCodex(false);
  $('codex-btn').onclick = () => toggleCodex(true);
  document.querySelectorAll('#codex-tabs button').forEach((b) => b.onclick = () => { codexTab = b.dataset.k; renderCodex(); });

  // ================= 업데이트 =================
  // 탄약·구급상자: 약탈꾼이 주우면 서 있는 모두, 다른 사람이 주우면 그 사람만. 보급 상자와 떨어진 돈은 누가 줍든 모두
  function collect(p, who) {
    p.dead = true; if (who === player || canPlay('loot', 200)) sfx.pickup();
    const team = [player, ...standing()], share = who.job === 'looter', eat = share ? team : [who], gold = (e, n) => { if (e === player) cash += n; else e.cash += n; };
    const mend = (e, q) => { const n = Math.min(e.maxHp - e.hp, e.maxHp * q); e.hp += n; return n; }, pct = Math.round(ITEM_SHARE * 100);
    let text = '', color = '#ffd54a';
    if (p.type === 'hp') { for (const e of eat) { const n = mend(e, ITEM_SHARE); if (n >= 1) floatText(e.x, e.y - 30, '+' + Math.ceil(n), '#ff7a8a', 13); } text = `${share ? '모두 ' : ''}체력 +${pct}%`; color = '#ff7a8a'; }
    else if (p.type === 'cash') { const n = Math.floor(p.amt / team.length); for (const e of team) gold(e, n); text = team.length > 1 ? `모두 +$${fmt(n)}` : `+$${fmt(n)}`; color = '#9fe68a'; }
    else if (p.type === 'supply') { const m = 200 + wave * 40; for (const e of team) { gold(e, m); mend(e, KIT_SHARE); addAmmo(e, 1); } text = `보급! 모두 +$${fmt(m)} · 탄약 · 체력`; sfx.buy(); }
    else if (p.type === 'kit') { hasKit = true; text = '동료 부활 키트'; msg = { text: '동료 부활 키트 획득! 쓰러진 동료 옆에서 E', t: 3 }; }
    else { for (const e of eat) addAmmo(e, ITEM_SHARE); text = `${share ? '모두 ' : ''}탄약 +${pct}%`; }
    floatText(p.x, p.y - 18, text, color, 16);
    if (who === player) return;
    gainXp(who, p.type === 'supply' || p.type === 'kit' ? 10 : 3);
    if (p.type === 'supply' || p.type === 'kit') say(who, 'got' + p.type, p.type === 'kit' ? '부활 키트를 구했어요!' : `보급을 챙겼어요! 모두 +$${fmt(200 + wave * 40)}, 탄약, 체력`, 3);
    else if (dist(who.x, who.y, player.x, player.y) > 400) floatText(player.x, player.y - 46, `${who.name}: ${text}`, color, 13);
  }
  function updatePlayer(dt) {
    let mx = 0, my = 0;
    if (keys.KeyW || keys.ArrowUp) my--; if (keys.KeyS || keys.ArrowDown) my++;
    if (keys.KeyA || keys.ArrowLeft) mx--; if (keys.KeyD || keys.ArrowRight) mx++;
    const ml = Math.hypot(mx, my);
    if (ml > 0) { mx /= ml; my /= ml; player.walk += dt * 12; }
    const pcx = Math.floor(player.x / TILE), pcy = Math.floor(player.y / TILE);
    player.inv -= dt; player.rollCd -= dt;
    if (player.rollT > 0) { player.rollT -= dt; moveEnt(player, player.rollX * ROLL.speed * dt, player.rollY * ROLL.speed * dt); player.walk += dt * 30; }
    else moveEnt(player, mx * player.speed * dt, my * player.speed * dt);
    if (Math.floor(player.x / TILE) !== pcx || Math.floor(player.y / TILE) !== pcy) { flowDirty = true; reveal(player.x, player.y); }
    player.angle = Math.atan2(mouse.wy - player.y, mouse.wx - player.x);
    player.fireT -= dt;
    if (player.reloadT > 0) { player.reloadT -= dt; if (player.reloadT <= 0) { player.reloadT = 0; finishReload(); } }
    if (mouse.down && !placing && player.rollT <= 0) fire();
    // 아이템 줍기
    for (const p of pickups) {
      p.t += dt;
      const who = dist(p.x, p.y, player.x, player.y) < 34 ? player : allies.find((a) => !a.down && a.job === 'looter' && dist(p.x, p.y, a.x, a.y) < 34);
      if (who) collect(p, who);
      if ((!p.keep && p.t > 25) || (p.exp && p.t > p.exp)) p.dead = true;
    }
    pickups = pickups.filter((p) => !p.dead);
  }

  function update(dt) {
    elapsed += dt;
    updatePlayer(dt);
    flowT -= dt;
    if (flowDirty && flowT <= 0) { computeFlow(); flowDirty = false; flowT = 0.15; }
    else updateChase();
    updateWaves(dt);
    if (supplyT > 0 && (supplyT -= dt) <= 0) dropSupply();
    buildHash();
    updateAllies(dt);
    countCrowd();
    for (const z of zombies) if (!z.dead) updateZombie(z, dt);
    updatePools(dt);
    zombies = zombies.filter((z) => !z.dead);
    buildHash();
    separate();
    updateStructures(dt);
    updateBullets(dt);
    zombies = zombies.filter((z) => !z.dead);
    for (const b of births) spawnZombie('crawler', b.x, b.y);
    births.length = 0;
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
    shakeT = Math.max(0, shakeT - dt); blastCd = Math.max(0, blastCd - dt);
    for (const r of rings) r.life -= dt;
    rings = rings.filter((r) => r.life > 0);
    hurtFlash = Math.max(0, hurtFlash - dt * 0.9);
    if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
    if (codexNew) { codexNew.t -= dt; if (codexNew.t <= 0) codexNew = null; }
    if (radio) { radio.t -= dt; if (radio.t <= 0) radio = null; }
  }

  // ================= 그리기 =================
  function drawShadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 6, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }

  function drawHuman(p) {
    const a = p.angle, k = p.weapon;
    drawShadow(p.x, p.y, 15);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    const bob = Math.sin(p.walk) * 2;
    // 다리
    ctx.fillStyle = '#2a2d24';
    ctx.fillRect(-6 + bob, -9, 8, 6); ctx.fillRect(-6 - bob, 3, 8, 6);
    // 배낭
    ctx.fillStyle = '#4a3a26'; roundRect(ctx, -16, -9, 9, 18, 3); ctx.fill();
    // 몸
    ctx.fillStyle = p.hitT > 0 ? '#fff' : p.color || '#56603e'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
    // 총
    const len = { pistol: 16, smg: 24, shotgun: 28, rifle: 32, launcher: 30, sniper: 38 }[k];
    const wid = { pistol: 4, smg: 5, shotgun: 6, rifle: 5, launcher: 9, sniper: 4 }[k];
    ctx.fillStyle = '#1c1c1e'; ctx.fillRect(6, -wid / 2 + 3, len, wid);
    if (k === 'launcher') { ctx.fillStyle = '#3c4a2c'; ctx.fillRect(10, -2, len - 6, 10); }
    // 팔
    ctx.fillStyle = '#c99a7a';
    ctx.beginPath(); ctx.arc(10, 6, 3.5, 0, Math.PI * 2); ctx.arc(k === 'pistol' ? 12 : 18, 3, 3.5, 0, Math.PI * 2); ctx.fill();
    // 머리 + 모자
    ctx.fillStyle = '#c99a7a'; ctx.beginPath(); ctx.arc(1, 0, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color ? '#2b2522' : '#7a2a22'; ctx.beginPath(); ctx.arc(0, 0, 7.5, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
    if (!p.color) { ctx.fillRect(-1, -7.5, 4, 15); ctx.fillRect(3, -4, 6, 8); }
    if (p.job === 'medic') { ctx.fillStyle = '#eee'; ctx.fillRect(-17, -7, 9, 14); ctx.fillStyle = '#d02020'; ctx.fillRect(-14, -5, 3, 10); ctx.fillRect(-16.5, -1.5, 8, 3); }
    if (p.job === 'mechanic') { ctx.fillStyle = '#7a3420'; ctx.beginPath(); ctx.ellipse(-13, Math.sin(p.walk) * 1.5, 9, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffc93a'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#d99a20'; ctx.fillRect(-7, -1.2, 14, 2.4); }
    if (p.job === 'looter') { ctx.fillStyle = '#4a3320'; ctx.fillRect(-21, -10, 12, 20); ctx.fillStyle = '#b98a4a'; ctx.fillRect(-21, -2, 12, 4); ctx.fillStyle = '#5b3a70'; ctx.beginPath(); ctx.arc(-1, 0, 8, Math.PI * 0.45, Math.PI * 1.55); ctx.fill(); }
    if (p.job === 'sniper') { ctx.fillStyle = '#2f4a2b'; ctx.beginPath(); ctx.arc(-1, 0, 8.5, Math.PI * 0.4, Math.PI * 1.6); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(14, 1.5, 24, 3); ctx.fillRect(16, -1.5, 9, 3); }
    ctx.restore();
  }
  function drawBody(a) { // 쓰러진 동료
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.angle);
    ctx.fillStyle = 'rgba(95,12,12,0.6)'; ctx.beginPath(); ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2d24'; ctx.fillRect(-25, -8, 16, 6); ctx.fillRect(-25, 3, 16, 6);
    ctx.fillStyle = a.color; ctx.beginPath(); ctx.ellipse(-3, 0, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c99a7a'; ctx.fillRect(-2, -18, 5, 10); ctx.fillRect(-2, 8, 5, 10); ctx.beginPath(); ctx.arc(14, 0, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2522'; ctx.beginPath(); ctx.arc(15, 0, 7.5, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.restore();
  }

  function drawZombie(z) {
    const big = isBoss(z) ? 1.55 : 1;
    const r = z.r * big;
    drawShadow(z.x, z.y, r);
    ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.angle); ctx.scale(big, big);
    if (z.leapT > 0) { const k = 1 + Math.sin(Math.PI * (1 - z.leapT / 0.5)) * 0.5; ctx.scale(k, k); } else if (z.type === 'leaper' && z.windT > 0) ctx.scale(0.8, 1.1);
    const R = z.r, sw = Math.sin(z.t * 7) * 3, lunge = (z.lunge || 0) * 40;
    const white = z.hitT > 0;
    const body = white ? '#ffffff' : z.body;
    if (z.buffT > 0) { ctx.strokeStyle = 'rgba(255,150,60,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R + 5, 0, Math.PI * 2); ctx.stroke(); }
    if (z.guardT > 0) { ctx.strokeStyle = 'rgba(255,205,80,0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R + 4, 0, Math.PI * 2); ctx.stroke(); }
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
    if (z.type === 'brute' || isBoss(z)) {
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(-R * 0.1, -R * 0.8, R * 0.38, 0, Math.PI * 2); ctx.arc(-R * 0.1, R * 0.8, R * 0.38, 0, Math.PI * 2); ctx.fill();
    }
    // 머리
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(R * 0.25, 0, R * 0.5, 0, Math.PI * 2); ctx.fill();
    if (z.type === 'spitter') { ctx.fillStyle = '#c8e040'; ctx.beginPath(); ctx.arc(R * 0.65, 0, R * 0.22, 0, Math.PI * 2); ctx.fill(); }
    if (z.type === 'crawler') { ctx.fillStyle = white ? '#fff' : z.shirt; ctx.fillRect(-R * 2.1, -R * 0.55 + sw * 0.3, R * 1.5, R * 0.4); ctx.fillRect(-R * 2.1, R * 0.15 - sw * 0.3, R * 1.5, R * 0.4); }
    if (z.type === 'armored' && !white) {
      ctx.fillStyle = '#2c333c'; ctx.beginPath(); ctx.arc(R * 0.2, 0, R * 0.6, Math.PI * 0.35, Math.PI * 1.65); ctx.fill();
      ctx.fillStyle = 'rgba(150,190,220,0.55)'; ctx.fillRect(R * 0.5, -R * 0.42, R * 0.22, R * 0.84);
      ctx.fillStyle = '#39434f'; ctx.fillRect(-R * 0.75, -R * 1.02, R * 0.7, R * 0.4); ctx.fillRect(-R * 0.75, R * 0.62, R * 0.7, R * 0.4);
    }
    if (z.type === 'charger') {
      ctx.fillStyle = z.windT > 0 || z.dashT > 0 ? '#ff5a30' : body; ctx.beginPath(); ctx.arc(0, -R * 0.75, R * 0.45, 0, Math.PI * 2); ctx.arc(0, R * 0.75, R * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e6dcc0'; for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(R * 0.4, m * R * 0.45); ctx.lineTo(R * 1.15, m * R * 0.5); ctx.lineTo(R * 0.55, m * R * 0.15); ctx.fill(); }
    }
    if (z.type === 'wrecker') { ctx.fillStyle = white ? '#fff' : '#d9a520'; ctx.beginPath(); ctx.arc(R * 0.15, 0, R * 0.55, Math.PI * 0.4, Math.PI * 1.6); ctx.fill(); ctx.fillStyle = white ? '#fff' : '#8f897a'; ctx.beginPath(); ctx.arc(R * 1.05, R * 0.6, R * 0.42, 0, Math.PI * 2); ctx.fill(); }
    if (z.type === 'screamer') { ctx.fillStyle = '#2a0a0e'; ctx.beginPath(); ctx.ellipse(R * 0.6, 0, R * 0.16, R * (z.skillT > 6.2 ? 0.4 : 0.22), 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3a3038'; ctx.fillRect(-R * 0.6, -R * 0.45, R * 0.7, R * 0.9); }
    if (z.type === 'splitter') { ctx.fillStyle = white ? '#fff' : '#b78a9a'; for (const [a, b] of [[-0.45, -0.5], [-0.5, 0.45], [0.1, 0.62]]) { ctx.beginPath(); ctx.arc(R * a, R * b, R * 0.34 + Math.sin(z.t * 5 + a * 9), 0, Math.PI * 2); ctx.fill(); } }
    if (z.type === 'healer') { ctx.fillStyle = '#3fd07a'; ctx.fillRect(-R * 0.62, -R * 0.14, R * 0.56, R * 0.28); ctx.fillRect(-R * 0.48, -R * 0.28, R * 0.28, R * 0.56); }
    if (z.type === 'shielder') { ctx.fillStyle = white ? '#fff' : '#3d5670'; roundRect(ctx, R * 0.95, -R * 1.15, R * 0.38, R * 2.3, 3); ctx.fill(); ctx.fillStyle = '#a8c8e0'; ctx.fillRect(R * 1.05, -R * 0.5, R * 0.16, R); }
    if (z.type === 'leaper') { ctx.strokeStyle = white ? '#fff' : body; ctx.lineWidth = 4; for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-R * 0.3, m * R * 0.6); ctx.lineTo(-R * 1.1, m * R * 1.25); ctx.lineTo(-R * 1.5, m * R * 0.6); ctx.stroke(); } }
    if (z.type === 'gasser') { ctx.fillStyle = white ? '#fff' : '#b69ae8'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-R * 0.55 + (i % 2) * R * 0.5, (i < 2 ? -1 : 1) * R * 0.5, R * 0.26 + Math.sin(z.t * 4 + i) * 1.2, 0, Math.PI * 2); ctx.fill(); } }
    if (z.type === 'commander') { ctx.fillStyle = white ? '#fff' : '#ffcd50'; ctx.fillRect(-R * 0.05, -R * 0.62, R * 0.3, R * 1.24); ctx.fillRect(-R * 0.7, -R * 1.05, R * 0.55, R * 0.25); ctx.fillRect(-R * 0.7, R * 0.8, R * 0.55, R * 0.25); ctx.fillStyle = '#8a1f1f'; ctx.fillRect(-R * 1.35, -R * 0.6, R * 0.6, R * 1.2); }
    if (z.type === 'mutator') { ctx.fillStyle = white ? '#fff' : '#d58aff'; for (let i = 0; i < 3; i++) { const t = z.t * 2 + i * 2.1; ctx.beginPath(); ctx.arc(Math.cos(t) * R * 1.35, Math.sin(t) * R * 1.35, R * 0.2, 0, Math.PI * 2); ctx.fill(); } }
    if (z.type === 'tyrant') { ctx.fillStyle = white ? '#fff' : '#d8c8a8'; for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-R * 0.6 + i * R * 0.3, m * R * 0.85); ctx.lineTo(-R * 0.45 + i * R * 0.3, m * R * 1.35); ctx.lineTo(-R * 0.3 + i * R * 0.3, m * R * 0.85); ctx.fill(); } }
    ctx.fillStyle = z.elite || isBoss(z) ? '#ff3020' : '#e0302a';
    ctx.fillRect(R * 0.45, -R * 0.25, 2.5, 2.5); ctx.fillRect(R * 0.45, R * 0.12, 2.5, 2.5);
    ctx.restore();
    if ((['brute', 'armored', 'charger', 'wrecker', 'shielder', 'commander', 'mutator'].includes(z.type) || z.elite) && z.hp < z.maxHp) {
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
      if (s.lvl > 1) { ctx.strokeStyle = s.lvl > 4 ? '#c9a24a' : '#8f979e'; ctx.lineWidth = 4; ctx.strokeRect(x - h + 2, y - h + 2, h * 2 - 4, h * 2 - 4); txt(s.lvl, x, y, 13, '#ffe9a0'); }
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
      if (s.lvl <= 3) for (let i = 0; i < s.lvl; i++) ctx.fillRect(-8 + i * 5, -2, 3, 4);
      ctx.restore();
      if (s.lvl > 3) txt(s.lvl, x, y, 13, '#ffcf3a');
    }
    if (s.hp < s.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 20, y - 30, 40, 4);
      ctx.fillStyle = s.hp / s.maxHp > 0.4 ? '#7fdc6a' : '#e0a030'; ctx.fillRect(x - 20, y - 30, 40 * (s.hp / s.maxHp), 4);
    }
  }

  function drawWorld(now) {
    const q = shakeAmp * (shakeT / SHAKE_DUR), sx = Math.sin(now * 0.06) * q, sy = Math.cos(now * 0.047) * q;
    const rs = view * dpr;
    ctx.setTransform(rs, 0, 0, rs, (-camX + sx) * rs, (-camY + sy) * rs);
    ctx.imageSmoothingEnabled = true;
    // 배경
    const x0 = Math.max(0, Math.floor(camX)), y0 = Math.max(0, Math.floor(camY));
    const w = Math.min(WW - x0, Math.ceil(VW) + 2), h = Math.min(WH - y0, Math.ceil(VH) + 2);
    ctx.fillStyle = '#07080c'; ctx.fillRect(camX - 50, camY - 50, VW + 100, VH + 100);
    if (w > 0 && h > 0) MAP.draw(ctx, x0, y0, w, h);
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
      if (!inView(p.x, p.y) || (!p.keep && p.t > 20 && Math.sin(p.t * 20) > 0)) continue;
      const bob = Math.sin(p.t * 4) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(p.x - 10, p.y + 4, 22, 8);
      if (p.type === 'hp') { ctx.fillStyle = '#eee'; ctx.fillRect(p.x - 11, p.y - 11 + bob, 22, 18); ctx.fillStyle = '#d02020'; ctx.fillRect(p.x - 2.5, p.y - 8 + bob, 5, 12); ctx.fillRect(p.x - 6.5, p.y - 4.5 + bob, 13, 5); }
      else if (p.type === 'cash') { ctx.fillStyle = '#3f7a45'; ctx.fillRect(p.x - 12, p.y - 7 + bob, 24, 13); ctx.fillStyle = '#a8e0a0'; ctx.fillRect(p.x - 10, p.y - 5 + bob, 20, 9); ctx.fillStyle = '#3f7a45'; ctx.beginPath(); ctx.arc(p.x, p.y - 0.5 + bob, 3.5, 0, Math.PI * 2); ctx.fill(); }
      else if (p.type === 'supply') { ctx.fillStyle = '#b5652a'; ctx.fillRect(p.x - 17, p.y - 15 + bob, 34, 27); ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = 3; ctx.strokeRect(p.x - 17, p.y - 15 + bob, 34, 27); ctx.beginPath(); ctx.moveTo(p.x, p.y - 15 + bob); ctx.lineTo(p.x, p.y + 12 + bob); ctx.stroke(); if (Math.random() < 0.3) part(p.x, p.y - 18, rand(-12, 12), rand(-70, -40), 1, 9, 'rgba(230,120,60,0.45)', 1); }
      else if (p.type === 'kit') { ctx.fillStyle = '#1f8a68'; roundRect(ctx, p.x - 14, p.y - 12 + bob, 28, 20, 4); ctx.fill(); ctx.strokeStyle = '#eafff6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 2 + bob); ctx.lineTo(p.x - 4, p.y - 2 + bob); ctx.lineTo(p.x - 1, p.y - 8 + bob); ctx.lineTo(p.x + 3, p.y + 4 + bob); ctx.lineTo(p.x + 5, p.y - 2 + bob); ctx.lineTo(p.x + 10, p.y - 2 + bob); ctx.stroke(); }
      else { ctx.fillStyle = '#5a6a32'; ctx.fillRect(p.x - 12, p.y - 10 + bob, 24, 16); ctx.fillStyle = '#d9b54a'; for (let i = 0; i < 4; i++) ctx.fillRect(p.x - 9 + i * 5, p.y - 7 + bob, 3, 10); }
    }
    for (const q of pools) { if (!inView(q.x, q.y, 100)) continue; const k = Math.min(1, q.t); for (let i = 0; i < 6; i++) { const t = now / 900 + i * 1.05; ctx.fillStyle = `rgba(150,110,220,${0.16 * k})`; ctx.beginPath(); ctx.arc(q.x + Math.cos(t) * q.r * 0.4, q.y + Math.sin(t * 1.2) * q.r * 0.4, q.r * 0.6, 0, Math.PI * 2); ctx.fill(); } }
    for (const z of zombies) {
      if (z.type === 'tyrant' && z.windT > 0) { ctx.fillStyle = `rgba(255,50,30,${0.12 + 0.2 * (1 - z.windT)})`; ctx.strokeStyle = '#ff5a40'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(z.x, z.y, SLAM_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (z.type === 'leaper' && (z.windT > 0 || z.leapT > 0)) { ctx.fillStyle = 'rgba(255,60,40,0.22)'; ctx.strokeStyle = '#ff5a40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(z.lx1, z.ly1, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (z.type === 'commander') { ctx.strokeStyle = 'rgba(255,205,80,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(z.x, z.y, 210, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    }
    for (const s of structures) if (s.type === 'barricade' && inView(s.x, s.y)) drawStruct(s);
    // 핏방울 등
    for (const p of particles) { if (!inView(p.x, p.y, 20)) continue; ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.5); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    for (const a of allies) if (a.down && inView(a.x, a.y)) drawBody(a);
    for (const z of zombies) if (inView(z.x, z.y)) drawZombie(z);
    for (const v of survivors) if (inView(v.x, v.y)) drawHuman(v);
    for (const a of allies) if (!a.down && inView(a.x, a.y)) { if (a.stealth > 0) ctx.globalAlpha = 0.35; drawHuman(a); ctx.globalAlpha = 1; }
    ctx.save();
    if (player.rollT > 0) { const k = 1 - player.rollT / ROLL.time; ctx.translate(player.x, player.y); ctx.rotate(k * Math.PI * 2); ctx.scale(0.85, 0.85); ctx.translate(-player.x, -player.y); }
    else if (player.inv > 0 && Math.sin(now / 25) > 0) ctx.globalAlpha = 0.45;
    drawHuman(player); ctx.restore();
    if (player.rollCd > 0) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(player.x - 16, player.y + 22, 32, 4); ctx.fillStyle = '#8fd0ff'; ctx.fillRect(player.x - 16, player.y + 22, 32 * (1 - player.rollCd / ROLL.cd), 4); }
    for (const s of structures) if (s.type !== 'barricade' && inView(s.x, s.y)) drawStruct(s);
    // 총알
    for (const b of bullets) {
      if (b.kind === 'rock') { ctx.fillStyle = '#6a665c'; ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#a09a8c'; ctx.beginPath(); ctx.arc(b.x - 2, b.y - 2, 4, 0, Math.PI * 2); ctx.fill(); continue; }
      if (b.kind === 'acid') { ctx.fillStyle = '#a8e040'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill(); continue; }
      if (b.kind === 'grenade' || b.kind === 'shell') { ctx.fillStyle = '#2a2a22'; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill(); part(b.x, b.y, rand(-20, 20), rand(-20, 20), 0.35, 5, 'rgba(150,150,140,0.5)', 2); continue; }
      const sp = Math.hypot(b.vx, b.vy), lx = (b.vx / sp) * 18, ly = (b.vy / sp) * 18;
      ctx.strokeStyle = b.from === 't' ? 'rgba(160,230,255,0.9)' : 'rgba(255,230,150,0.95)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(b.x - lx, b.y - ly); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // 설치 미리보기
    if (placing) {
      const cx = Math.floor(mouse.wx / TILE), cy = Math.floor(mouse.wy / TILE), ok = canPlace(cx, cy) && cash >= buildPrice(placing);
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
    for (const r of rings) { const k = 1 - r.life / r.max; ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.7})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (0.2 + k * 0.8), 0, Math.PI * 2); ctx.stroke(); }
    // 저격수 표식
    for (const z of zombies) {
      if (!(z.markT > 0) || !inView(z.x, z.y)) continue;
      const q = z.r * (isBoss(z) ? 1.55 : 1) + 9 + Math.sin(now / 120) * 2;
      ctx.globalAlpha = Math.min(1, z.markT); ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(z.x + i * q, z.y + j * q * 0.45); ctx.lineTo(z.x + i * q, z.y + j * q); ctx.lineTo(z.x + i * q * 0.45, z.y + j * q); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // 떠오르는 글자
    for (const t of texts) { ctx.globalAlpha = Math.min(1, t.life * 2); txt(t.text, t.x, t.y, t.size, t.color); }
    ctx.globalAlpha = 1;
    // 동료 이름표
    for (const v of survivors) if (inView(v.x, v.y)) txt(`${JOBS[v.job].name}${v.job === 'mechanic' || v.job === 'looter' ? '이에요' : '예요'}! 도와주세요!`, v.x, v.y - 34 + Math.sin(v.t * 5) * 3, 14, '#8fd0ff');
    for (const a of allies) {
      if (!inView(a.x, a.y)) continue;
      if (a.down) { txt(`${a.name} 쓰러짐`, a.x, a.y - 30, 12, '#ff9a8a'); continue; }
      txt(`Lv${a.lvl} ${JOBS[a.job].name} ${a.name}`, a.x, a.y - 34, 11, '#8fd0ff');
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(a.x - 18, a.y - 26, 36, 4);
      ctx.fillStyle = a.hp / a.maxHp > 0.35 ? '#7fdc6a' : '#ff5a40'; ctx.fillRect(a.x - 18, a.y - 26, 36 * (a.hp / a.maxHp), 4);
    }
    // E 상호작용 안내
    const body = nearestBody();
    if (body) txt(hasKit ? 'E: 부활' : '동료 부활 키트 필요', body.x, body.y - 48, 14, hasKit ? '#7fffc0' : '#ff8070');
    const us = body ? null : upgradeTarget(), fixS = body ? null : repairTarget(), ns = body ? null : razeTarget(), iu = upgradeInfo(us), ir = repairInfo(fixS);
    if (iu) txt(`E: ${iu.label} $${iu.cost}`, us.x, us.y - (fixS === us ? 58 : 40), 13, cash >= iu.cost ? '#ffd54a' : '#ff8070');
    if (ir) txt(`T: ${ir.label} $${ir.cost}`, fixS.x, fixS.y - 40, 13, cash >= ir.cost ? '#9fe68a' : '#ff8070');
    const rz = razing && !razing.s.dead && razing.t > elapsed ? razing.s : null;
    if (rz || ns) { const q = rz || ns; txt(rz ? `X 한 번 더: 철거 (+$${fmt(refund(q))})` : `X: 철거 +$${fmt(refund(q))}`, q.x, q.y + 42, rz ? 14 : 12, rz ? '#ff8070' : 'rgba(255,255,255,0.65)'); }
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
    for (const a of allies) glow(a.x, a.y, a.down ? 70 : 170, a.down ? 0.4 : 0.7);
    for (const v of survivors) glow(v.x, v.y, 110, 0.6);
    for (const p of pickups) if (p.keep) glow(p.x, p.y, 70, 0.6);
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
    const tag = wave < STORY_WAVE || (wave === STORY_WAVE && phase === 'fight') ? `프롤로그 ${wave}/${STORY_WAVE}` : `무한 모드${themeOf(wave) && phase === 'fight' ? ' · ' + themeOf(wave).name : ''}`;
    ctx.font = `900 28px ${FONT}`; txt(tag, 22 + ctx.measureText(`WAVE ${wave}`).width + 14, 32, 13, '#c9b98a', 'left', 700);
    if (phase === 'break') txt(`다음 웨이브까지 ${Math.ceil(breakT)}초  ·  N: 바로 시작`, 22, 60, 15, '#9fe68a', 'left', 700);
    else txt(`남은 좀비 ${leftCount()}` + (canSkip() ? '  ·  N: 다음 웨이브 시작' : ''), 22, 60, 15, '#ff9a8a', 'left', 700);
    txt(`처치 ${fmt(kills)}  ·  점수 ${fmt(score)}`, 22, 84, 13, 'rgba(255,255,255,0.6)', 'left', 600);
    // 동료 부활 키트와 동료 상태
    let ly = 108;
    if (hasKit) { txt('동료 부활 키트 보유', 22, ly, 13, '#7fffc0', 'left', 700); ly += 22; }
    allies.slice(0, 6).forEach((a) => {
      txt(`${JOBS[a.job].name} ${a.name}`, 22, ly, 13, a.down ? '#ff9a8a' : '#8fd0ff', 'left', 700);
      if (a.down) txt(`Lv${a.lvl} · 쓰러짐`, 112, ly, 12, '#ff9a8a', 'left', 600);
      else {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(112, ly - 4, 64, 8);
        ctx.fillStyle = a.hp / a.maxHp > 0.35 ? '#7fdc6a' : '#ff5a40'; ctx.fillRect(112, ly - 4, 64 * (a.hp / a.maxHp), 8);
        ctx.fillStyle = '#ffd54a'; ctx.fillRect(112, ly + 5, 64 * (a.xp / xpNeed(a.lvl)), 2);
        txt(`Lv${a.lvl} · $${fmt(a.cash)} · ${a.stealth > 0 ? '은신' : a.trip ? '줍는 중' : a.job === 'mechanic' && a.goal ? (a.goal.build ? '건설 중' : a.goal.hp < a.goal.maxHp ? '수리 중' : '강화 중') : a.job === 'medic' && a.goal ? '치료 중' : WEAPONS[a.weapon].name + (a.gun ? ' +' + a.gun : '')}`, 184, ly, 12, 'rgba(255,255,255,0.75)', 'left', 600);
      }
      ly += 20;
    });
    if (allies.length > 6) txt(`외 ${allies.length - 6}명`, 22, ly, 12, 'rgba(255,255,255,0.6)', 'left', 600);
    // 돈 + 연속 처치
    txt('$ ' + fmt(cash), cssW / 2, 30, 28, '#7fdc6a', 'center', 900);
    if (streak >= 8) txt(`연속 처치 ${streak}  ×${(1 + Math.min(3, Math.floor(streak / 8) * 0.5)).toFixed(1)}`, cssW / 2, 60, 15, '#ffd54a');
    // 보스 체력
    const boss = zombies.find(isBoss);
    if (boss) {
      const bw = Math.min(420, cssW * 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cssW / 2 - bw / 2, 82, bw, 12);
      ctx.fillStyle = '#c02a20'; ctx.fillRect(cssW / 2 - bw / 2, 82, bw * Math.max(0, boss.hp / boss.maxHp), 12);
      txt(ZINFO[boss.type][0], cssW / 2, 108, 13, '#ff8a7a');
    }
    // 체력바
    const wide = cssW >= 1100;
    const hbW = wide ? 260 : Math.min(260, cssW - 44), hbX = 22, hbY = wide ? cssH - 40 : cssH - 100;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, hbX - 3, hbY - 3, hbW + 6, 22, 6); ctx.fill();
    ctx.fillStyle = player.hp / player.maxHp > 0.3 ? '#c83a30' : '#ff4030'; ctx.fillRect(hbX, hbY, hbW * (player.hp / player.maxHp), 16);
    txt(`${Math.ceil(player.hp)} / ${player.maxHp}`, hbX + hbW / 2, hbY + 8, 12, '#fff');
    txt(`Lv${player.lvl} · 체력`, hbX, hbY - 14, 12, 'rgba(255,255,255,0.75)', 'left', 700);
    ctx.fillStyle = '#ffd54a'; ctx.fillRect(hbX, hbY + 17, hbW * (player.xp / playerXp(player.lvl)), 2);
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
    if (wide) txt('B 상점 · H 도감 · F 바리케이드 · G 지뢰 · E 업그레이드 · T 수리 · X 철거 · Space 구르기 · R 재장전', cssW - 22, cssH - 22, 12, 'rgba(255,255,255,0.5)', 'right', 600);
    if (placing) txt(`${BUILD[placing].name} 설치 중 ($${fmt(buildPrice(placing))}) — 클릭: 설치 · 우클릭/Esc: 취소`, cssW / 2, wide ? cssH - 86 : cssH - 140, wide ? 15 : 12, '#9fe68a');
    // 생존자가 있는 쪽을 내 둘레의 화살표로
    for (const v of survivors) {
      const sx = (v.x - camX) * view, sy = (v.y - camY) * view;
      if (sx > 0 && sy > 0 && sx < cssW && sy < cssH) continue;
      const t = Math.atan2(v.y - player.y, v.x - player.x), q = Math.min(cssW, cssH) * 0.3, ax = cssW / 2 + Math.cos(t) * q, ay = cssH / 2 + Math.sin(t) * q;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(t); ctx.fillStyle = '#4ab8ff'; ctx.strokeStyle = '#04121c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-9, -11); ctx.lineTo(-4, 0); ctx.lineTo(-9, 11); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
      txt(`${JOBS[v.job].name} ${Math.round(dist(v.x, v.y, player.x, player.y) / TILE)}칸`, ax, ay + 24, 13, '#8fd0ff');
    }
    // 미니맵
    drawMinimap();
    // 동료 무전
    if (radio) { ctx.globalAlpha = Math.min(1, radio.t * 2); txt(radio.text, cssW / 2, cssH - 178, wide ? 18 : 15, '#8fe0ff'); ctx.globalAlpha = 1; }
    // 메시지
    if (msg) { ctx.globalAlpha = Math.min(1, msg.t * 2); txt(msg.text, cssW / 2, cssH * 0.28, msg.big ? 38 : 20, msg.big ? '#e8d9a0' : '#fff', 'center', 900); [...(msg.info || []).map((l) => [l, '#8fd0ff']), ...(msg.sub || []).map((l) => ['새로운 적: ' + l, '#ff9a8a'])].forEach(([l, c], i) => txt(l, cssW / 2, cssH * 0.28 + 38 + i * 24, 15, c)); ctx.globalAlpha = 1; }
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
    ctx.drawImage(MAP.mini, x, y, size, size);
    ctx.globalAlpha = 1; ctx.drawImage(fogCv, x, y, size, size);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + camX * s, y + camY * s, VW * s, VH * s);
    for (const st of structures) { ctx.fillStyle = st.type === 'barricade' ? '#b08a50' : '#60c0ff'; ctx.fillRect(x + st.x * s - 1.5, y + st.y * s - 1.5, 3, 3); }
    for (const z of zombies) { if (!isExplored(z.x, z.y)) continue; ctx.fillStyle = isBoss(z) ? '#ff00ff' : '#ff3a2a'; const r = isBoss(z) ? 4 : 2; ctx.fillRect(x + z.x * s - r / 2, y + z.y * s - r / 2, r, r); }
    for (const a of allies) if (!a.down) { ctx.fillStyle = '#7fdc6a'; ctx.fillRect(x + a.x * s - 2, y + a.y * s - 2, 4, 4); }
    for (const v of survivors) { const px = x + v.x * s, py = y + v.y * s; ctx.fillStyle = '#4ab8ff'; ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 5 + (v.t * 6) % 7, 0, Math.PI * 2); ctx.stroke(); }
    // 동료가 떨군 돈은 표시하지 않는다. 쓰러진 동료는 아래에서 X로 표시한다
    for (const p of pickups) { if (p.type === 'supply') { const q = 3 + Math.sin(p.t * 6); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x + p.x * s - q, y + p.y * s - q, q * 2, q * 2); continue; } if (p.type === 'cash' || !isExplored(p.x, p.y)) continue; if (p.type === 'kit') { ctx.fillStyle = '#3fffb0'; ctx.fillRect(x + p.x * s - 2.5, y + p.y * s - 2.5, 5, 5); continue; } ctx.fillStyle = '#ffd54a'; ctx.fillRect(x + p.x * s - 1, y + p.y * s - 1, 2, 2); }
    for (const a of allies) if (a.down) { // 안 가 본 곳이어도 부활시킬 때까지 남는다
      const px = x + a.x * s, py = y + a.y * s;
      for (const [c, w] of [['#000', 4.5], ['#ff5a4a', 2.2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(px - 4, py - 4); ctx.lineTo(px + 4, py + 4); ctx.moveTo(px + 4, py - 4); ctx.lineTo(px - 4, py + 4); ctx.stroke(); }
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + player.x * s, y + player.y * s, 3, 0, Math.PI * 2); ctx.fill();
    txt(MAP.regionName(player.x, player.y), x + size / 2, y + size + 18, 14, '#e8d9a0');
    txt(`탐험 ${Math.floor(exploredN / (MW * MH) * 100)}%`, x + size / 2, y + size + 36, 11, 'rgba(255,255,255,0.6)', 'center', 600);
    let ny = y + size + 58;
    const line = (t, c) => { txt(t, cssW - 18, ny, 12, c, 'right'); ny += 19; };
    if (phase === 'fight' && waveDirs.length && (toSpawn > 0 || bossQueue > 0)) line(`좀비가 오는 방향: ${dirNames()}`, '#ff9a8a');
    for (const a of allies) if (a.down) line(`✕ ${a.name} 쓰러진 곳: ${dirFrom(a.x, a.y)} ${MAP.regionName(a.x, a.y)}`, '#ff8a7a');
    for (const v of survivors) line(`구조 신호 — ${JOBS[v.job].name} ${v.name}: ${dirFrom(v.x, v.y)} ${MAP.regionName(v.x, v.y)} ${Math.round(dist(v.x, v.y, player.x, player.y) / TILE)}칸`, '#8fd0ff');
    for (const p of pickups) if (p.type === 'supply') line(`보급 상자: ${dirFrom(p.x, p.y)} ${Math.ceil(p.exp - p.t)}초`, '#ffb060');
    if (codexNew) { ctx.globalAlpha = Math.min(1, codexNew.t * 2); txt('도감 추가: ' + codexNew.names.join(', '), cssW - 18, ny, 12, '#ffd54a', 'right'); ctx.globalAlpha = 1; }
  }

  // ================= 이야기와 체크포인트 =================
  const CP_KEY = 'last-block-checkpoint';
  let storyOn = false;
  function startStory() { // 15웨이브를 넘기면 모두 모이고, 만화 장면 뒤에 체크포인트가 저장된다
    for (const k in keys) keys[k] = false; mouse.down = false; placing = null; toggleShop(false);
    gatherAll(); supplyT = 0; bullets = []; pools = []; saveCheckpoint();
    storyOn = true;
    const chord = [[262, 330], [330, 392], [349, 440], [220, 208], [392, 523]];
    LBStory.play(Object.fromEntries(CREW.map((m) => [m.job, m.name])), () => {
      storyOn = false; last = performance.now(); breakT = D.brk; msg = { text: '체크포인트 저장됨', t: 6, big: true, info: ['다음 이야기는 아직 개발 중이에요. 지금부터는 무한 모드입니다', '좀비 수는 줄지만 훨씬 강해지고, 새로운 종류가 나와요'] };
    }, (i) => chord[i].forEach((f, k) => tone(f, f, 1.6, 'triangle', 0.07, k * 0.12)));
  }
  function openSpots() { // 내 주변의 빈 칸, 가까운 순서
    const cx = Math.floor(player.x / TILE), cy = Math.floor(player.y / TILE), out = [];
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if ((i || j) && walkable(cx + i, cy + j)) out.push({ x: (cx + i + 0.5) * TILE, y: (cy + j + 0.5) * TILE, d: Math.hypot(i, j) });
    return out.sort((a, b) => a.d - b.d);
  }
  const walkable = (cx, cy) => !blocked(cx, cy) && followReach[idx(cx, cy)] < Infinity;
  const followReach = new Float32Array(MW * MH);
  function gatherAll() { // 못 만난 동료는 찾아오고, 쓰러진 동료는 일어난다
    fillFlow(followReach, [player], true);
    const spots = openSpots(); let n = 0; const spot = () => spots[Math.min(n++, spots.length - 1)] || player;
    for (const m of CREW) if (!allies.some((a) => a.job === m.job)) { const q = spot(); recruit(newSurvivor(m, { x: q.x, y: q.y })); }
    survivors = []; allyNo = CREW.length; hasKit = hasKit || allies.some((a) => a.down) ? hasKit : false;
    for (const a of allies) { if (a.down) { const q = spot(); a.down = false; a.x = q.x; a.y = q.y; a.follow = true; } a.hp = a.maxHp; a.stealth = 0; a.goal = a.plan = a.trip = a.target = null; }
    player.hp = player.maxHp; flowDirty = true;
  }
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
  function saveCheckpoint() {
    const gear = (e) => ({ lvl: e.lvl, xp: e.xp, owned: { ...e.owned }, mag: { ...e.mag }, reserve: { ...e.reserve } }); // 무한 탄약은 저장하면 null이 되고, 읽을 때 되돌린다
    const cp = { v: 1, wave, cash, kills, score, elapsed, maxHpBuys, hasKit, x: player.x, y: player.y,
      player: { ...gear(player), maxHp: player.maxHp, weapon: player.weapon },
      allies: allies.map((a) => ({ ...gear(a), job: a.job, name: a.name, vest: a.vest, gun: a.gun, cash: a.cash, kills: a.kills })),
      structures: structures.filter((t) => !t.dead).map((t) => ({ type: t.type, i: t.i, lvl: t.lvl, own: !!t.owner })) };
    try { localStorage.setItem(CP_KEY, JSON.stringify(cp)); return true; } catch { return false; }
  }
  function loadCheckpoint() {
    try {
      const cp = JSON.parse(localStorage.getItem(CP_KEY));
      return cp && cp.v === 1 && cp.wave === STORY_WAVE && cp.player && Array.isArray(cp.allies) && Array.isArray(cp.structures) ? cp : null;
    } catch { return null; }
  }
  function dress(e, g) { // 저장된 레벨·무기·탄약을 입힌다
    e.lvl = Math.max(1, num(g.lvl, 1)); e.xp = num(g.xp);
    for (const k of Object.keys(WEAPONS)) if (g.owned && g.owned[k]) { e.owned[k] = true; e.mag[k] = num(g.mag && g.mag[k], WEAPONS[k].mag); e.reserve[k] = k === 'pistol' ? Infinity : num(g.reserve && g.reserve[k], WEAPONS[k].ammoAmt); }
  }
  function applyCheckpoint(cp) {
    wave = cp.wave; cash = num(cp.cash); kills = num(cp.kills); score = num(cp.score); elapsed = num(cp.elapsed); maxHpBuys = num(cp.maxHpBuys); hasKit = !!cp.hasKit; allyNo = CREW.length;
    const cx = Math.floor(num(cp.x, START.x) / TILE), cy = Math.floor(num(cp.y, START.y) / TILE);
    if (!blocked(cx, cy)) { player.x = (cx + 0.5) * TILE; player.y = (cy + 0.5) * TILE; }
    dress(player, cp.player); player.maxHp = player.hp = Math.max(100, num(cp.player.maxHp, 100)); if (player.owned[cp.player.weapon]) player.weapon = cp.player.weapon;
    fillFlow(followReach, [player], true);
    const spots = openSpots();
    CREW.forEach((m, n) => {
      const g = cp.allies.find((a) => a && a.job === m.job) || {}, q = spots[Math.min(n, spots.length - 1)] || player;
      recruit(newSurvivor(m, { x: q.x, y: q.y })); const a = allies[allies.length - 1];
      if (g.job) { dress(a, g); a.vest = num(g.vest); a.gun = num(g.gun); a.cash = num(g.cash); a.kills = num(g.kills); }
      fitHp(a); a.hp = a.maxHp;
    });
    const smith = allies.find((a) => a.job === 'mechanic'), here = idx(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
    for (const t of cp.structures) if (t && BUILD[t.type] && t.type !== 'mine' && Number.isInteger(t.i) && t.i >= 0 && t.i < MW * MH && t.i !== here && !solid[t.i] && !structAt[t.i]) addStruct(t.type, t.i % MW, Math.floor(t.i / MW), t.own ? smith : null, Math.max(1, num(t.lvl, 1)));
    for (const a of allies) collide(a);
    kitWave = wave + randi(1, 2); camX = player.x - VW / 2; camY = player.y - VH / 2; particles = []; texts = []; rings = [];
    resetFog(); reveal(player.x, player.y); computeFlow(); codexNew = null;
    msg = { text: '체크포인트에서 시작', t: 5, big: true, info: ['무한 모드 · 16웨이브부터'] };
  }

  // ================= 화면 전환 =================
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function rankTable(highlightId) {
    const list = ranking(loadRecords()).slice(0, TOP);
    if (!list.length) return `<div class="rank-empty">아직 기록이 없어요. 첫 기록을 남겨보세요!</div>`;
    const rows = list.map((r, i) => {
      const mm = Math.floor(r.time / 60), ss = Math.floor(r.time % 60);
      const medal = ['🥇', '🥈', '🥉'][i] || (i + 1);
      return `<tr class="${r.id === highlightId ? 'me' : ''}"><td>${medal}</td><td class="nm">${esc(r.name)}</td><td>${fmt(r.score)}</td><td>W${r.wave}</td><td>${fmt(r.kills)}</td><td>${mm}:${String(ss).padStart(2, '0')}</td><td class="dt">${esc(r.date)}</td></tr>`;
    }).join('');
    return `<table class="rank"><thead><tr><th>#</th><th>이름</th><th>점수</th><th>웨이브</th><th>처치</th><th>시간</th><th>날짜</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  function renderTitle() {
    $('title-rank').innerHTML = rankTable();
    const cp = !!loadCheckpoint(); $('start-btn').textContent = cp ? '체크포인트에서 시작' : '생존 시작'; $('fresh-btn').classList.toggle('hidden', !cp);
  }
  try { $('player-name').value = localStorage.getItem(NAME_KEY) || ''; } catch {}
  $('player-name').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('start-btn').click(); });
  renderTitle();
  // 기록 초기화: 실수로 지우지 않게 4초 안에 한 번 더 눌러야 한다
  let resetTimer = 0;
  function disarmReset() { clearTimeout(resetTimer); resetTimer = 0; $('reset-btn').textContent = '기록 초기화'; $('reset-btn').classList.remove('armed'); }
  $('reset-btn').onclick = () => {
    if (!resetTimer) {
      $('reset-btn').textContent = '순위·도감·이름·체크포인트를 모두 지워요. 한 번 더 누르면 삭제'; $('reset-btn').classList.add('armed');
      resetTimer = setTimeout(disarmReset, 4000);
      return;
    }
    disarmReset();
    try { for (const k of [REC_KEY, NAME_KEY, CODEX_KEY, CP_KEY]) localStorage.removeItem(k); } catch {}
    codexSeen.clear(); codexNew = null; $('player-name').value = ''; renderTitle();
  };
  function playerName() {
    const n = $('player-name').value.trim().slice(0, 12) || '익명 생존자';
    try { localStorage.setItem(NAME_KEY, $('player-name').value.trim().slice(0, 12)); } catch {}
    return n;
  }
  function begin(fresh) { audio(); newGame(); const cp = fresh === true ? null : loadCheckpoint(); if (cp) applyCheckpoint(cp); state = 'play'; $('title').classList.add('hidden'); $('over').classList.add('hidden'); }
  for (const id of ['start-btn', 'restart-btn']) $(id).onclick = () => begin(false); // 체크포인트가 있으면 거기서
  for (const id of ['fresh-btn', 'restart-fresh-btn']) $(id).onclick = () => begin(true); // 처음부터. 체크포인트는 남는다
  $('menu-btn').onclick = () => { state = 'title'; newGame(); $('over').classList.add('hidden'); renderTitle(); $('title').classList.remove('hidden'); };
  function gameOver() {
    state = 'over'; mouse.down = false; placing = null; toggleShop(false);
    const prev = ranking(loadRecords())[0];
    const d = new Date();
    const rec = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), name: playerName(), diff: MODE, score, wave, kills, time: Math.floor(elapsed),
      date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` };
    const pos = saveRecord(rec);
    const mm = Math.floor(elapsed / 60), ss = Math.floor(elapsed % 60);
    $('over-stats').innerHTML = `<span>도달 웨이브</span><b>${wave}</b><span>처치</span><b>${fmt(kills)}</b><span>점수</span><b>${fmt(score)}</b><span>생존 시간</span><b>${mm}분 ${ss}초</b><span>이번 순위</span><b>${pos ? pos + '위' : 'TOP 10 밖'}</b>`;
    $('over-sub').textContent = !prev || score > prev.score ? `★ 신기록! 하지만 도시는 아직 좀비의 것이다…` : '도시는 결국 좀비의 것이 되었다…';
    const cp = !!loadCheckpoint(); $('restart-btn').textContent = cp ? '체크포인트에서 다시' : '다시 하기'; $('restart-fresh-btn').classList.toggle('hidden', !cp);
    $('over-rank-title').textContent = '순위 TOP 10';
    $('over-rank').innerHTML = rankTable(rec.id);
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
    if (storyOn) { requestAnimationFrame(loop); return; }
    if (state === 'play' && !paused && !shopOpen && !codexOpen) update(dt);
    if (!paused && !shopOpen && !codexOpen) updateFx(dt);
    if (storyOn) { requestAnimationFrame(loop); return; } // 방금 이야기가 시작됐으면 마지막 전투 화면을 남겨 두고 만화가 그 위로 스며든다
    if (shopOpen) $('shop-cash').textContent = '$ ' + fmt(cash);
    drawWorld(now);
    drawHUD(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 상태 확인용 (읽기 전용)
  window.__lb = { get state() { return { state, wave, phase, zombies: zombies.length, cash, hp: player.hp, structures: structures.length }; } };
})();
