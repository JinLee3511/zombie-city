// LAST BLOCK — 만화 장면. LBStory.play(끝났을 때 부를 함수)
// 그림체: 대충 그린 듯한 얇은 선, 칙칙한 단색, 실눈과 주름, 말풍선 없는 굵은 글자 (병맛 웹툰 느낌)
// 1000×600 크기의 만화 페이지를 칸 단위로 움직이며 보여 준다. 클릭/스페이스: 다음, Esc: 건너뛰기
window.LBStory = (() => {
  'use strict';
  const W = 1000, H = 600, FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  let c = null;

  // ---------- 기본 그리기 ----------
  const fill = (color, fn) => { c.fillStyle = color; c.beginPath(); fn(); c.fill(); };
  const ink = (w, fn, color = '#14110f') => { c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); fn(); c.stroke(); };
  const both = (color, w, fn) => { fill(color, fn); ink(w, fn); };
  const poly = (pts) => () => { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  const grad = (y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  function skyline(base, color, seed, hMax, lit) {
    for (let i = 0, x = -20; x < W + 20; i++) {
      const w = 40 + hash(seed + i) * 60, h = 60 + hash(seed + i * 3) * hMax;
      fill(color, () => { c.moveTo(x, base); c.lineTo(x, base - h); if (hash(i * 7 + seed) > 0.55) { c.lineTo(x + w * 0.4, base - h); c.lineTo(x + w * 0.5, base - h + 22); c.lineTo(x + w * 0.75, base - h + 8); } c.lineTo(x + w, base - h); c.lineTo(x + w, base); });
      if (lit) for (let k = 0; k < 4; k++) if (hash(i * 13 + k) > 0.72) { c.fillStyle = lit; c.fillRect(x + 8 + (k % 2) * 16, base - h + 34 + k * 16, 7, 9); }
      x += w + 3;
    }
  }

  // ---------- 인물 (왼쪽을 비스듬히 보는 얼굴, 가슴 위) ----------
  const LINE = '#2b2724';
  const CAST = {
    me:       { coat: '#7d8468', trim: '#666c54', hair: '#4a403a', skin: '#d2bd9c', shade: '#bda585' },
    sniper:   { coat: '#66745f', trim: '#525f4c', hair: '#2c2c2a', skin: '#d6c6ae', shade: '#bdab90' },
    medic:    { coat: '#e4e3dc', trim: '#cccbc2', hair: '#75685a', skin: '#dcc9ad', shade: '#c7b294' },
    mechanic: { coat: '#b98a5c', trim: '#98704a', hair: '#7a4a36', skin: '#f0d8be', shade: '#e0c0a2' },
    looter:   { coat: '#85768f', trim: '#6c5f76', hair: '#453f48', skin: '#b8946c', shade: '#a08058' },
  };
  function bust(who, x, y, s, mood = 'calm', t = 0) {
    const P = CAST[who], woman = who === 'mechanic', lean = who === 'sniper', wide = who === 'looter', twitch = Math.sin(t * 21 + x) > 0.94 ? 1 : 0;
    const pen = (w, fn, col = LINE) => ink(w, fn, col), shape = (col, fn, w = 2.2) => { fill(col, fn); pen(w, fn); };
    const curve = (w, a, b, d, col) => pen(w, () => { c.moveTo(...a); c.quadraticCurveTo(...b, ...d); }, col);
    c.save(); c.translate(x, y + Math.sin(t * 1.4 + x) * 1.2); c.scale(s, s);
    if (who === 'looter') shape('#8a755a', () => c.ellipse(26, 84, 92, 68, 0.1, 0, TAU));
    if (who === 'sniper') shape('#5c5f5c', poly([[70, 140], [96, -24], [102, -23], [79, 141]]));
    if (woman) shape(P.hair, () => { c.moveTo(40, -24); c.bezierCurveTo(104, -26, 98, 46, 80, 112); c.quadraticCurveTo(66, 92, 60, 100); c.bezierCurveTo(66, 50, 54, 20, 40, 10); c.closePath(); }); // 하나로 묶은 머리
    if (who === 'medic') shape(P.hair, () => { c.moveTo(-20, -66); c.bezierCurveTo(48, -84, 66, -30, 58, 54); c.quadraticCurveTo(40, 64, 22, 52); c.lineTo(10, -40); c.closePath(); });
    // 몸: 힘 빠진 어깨
    shape(P.coat, () => { c.moveTo(-84, 152); c.quadraticCurveTo(-80, 84, -20, 66); c.lineTo(34, 60); c.quadraticCurveTo(92, 80, 98, 152); c.closePath(); });
    shape(P.skin, poly([[-14, 36], [-17, 72], [6, 90], [36, 64], [34, 22]]));
    if (!woman) curve(1.6, [-4, 54], [0, 66], [-3, 78], P.shade); if (!woman) curve(1.6, [22, 48], [16, 66], [8, 80], P.shade);
    curve(2, [-20, 68], [-6, 98], [6, 92]); curve(2, [6, 92], [32, 84], [38, 62]);
    curve(1.5, [-58, 104], [-50, 124], [-54, 148]); curve(1.5, [66, 98], [62, 122], [70, 148]);
    if (who === 'medic') { fill('#a8524a', () => { c.rect(48, 100, 8, 26); c.rect(39, 109, 26, 8); }); pen(3, () => { c.moveTo(-18, 72); c.quadraticCurveTo(-34, 116, -14, 130); }, '#6e7478'); shape('#a5abad', () => c.arc(-13, 133, 6, 0, TAU), 1.6); }
    if (woman) for (const q of [-44, 50]) shape(P.trim, poly([[q, 72], [q + 13, 70], [q + 15, 152], [q + 1, 152]]), 1.8);
    if (who === 'looter') for (const q of [-46, 48]) shape('#6b563e', poly([[q, 74], [q + 10, 70], [q + 14, 152], [q + 2, 152]]), 1.8);
    if (who === 'me') for (const q of [-58, 42]) shape(P.trim, () => c.rect(q, 112, 32, 26), 1.8);

    // 얼굴 윤곽: 서아는 갸름하고, 하루는 길고 각지고, 민재는 넓적하다
    const face = () => {
      c.moveTo(-36, -52);
      if (woman) { c.quadraticCurveTo(-41, -34, -39, -16); c.quadraticCurveTo(-41, 6, -35, 20); c.quadraticCurveTo(-28, 38, -17, 45); c.quadraticCurveTo(-9, 48, 0, 42); c.quadraticCurveTo(26, 28, 39, 4); }
      else if (lean) { c.lineTo(-37, -20); c.lineTo(-43, -2); c.lineTo(-38, 22); c.lineTo(-30, 54); c.lineTo(-10, 64); c.lineTo(10, 52); c.lineTo(36, 24); c.lineTo(41, 4); }
      else if (wide) { c.quadraticCurveTo(-44, -34, -44, -18); c.bezierCurveTo(-62, -4, -64, 34, -44, 50); c.bezierCurveTo(-24, 68, 18, 66, 36, 50); c.bezierCurveTo(54, 34, 50, 16, 43, 6); }
      else { c.quadraticCurveTo(-42, -36, -40, -20); c.quadraticCurveTo(-49, -6, -44, 10); c.quadraticCurveTo(-46, 32, -35, 50); c.quadraticCurveTo(-18, 63, 4, 54); c.quadraticCurveTo(32, 42, 41, 10); }
      c.bezierCurveTo(58, -32, 40, -74, 2, -74); c.quadraticCurveTo(-26, -74, -36, -52);
    };
    shape(P.skin, face, 2.4);
    fill(P.shade, () => { c.moveTo(41, 8); c.quadraticCurveTo(30, 34, woman ? 4 : 6, woman ? 40 : 50); c.quadraticCurveTo(24, 26, woman ? 31 : 26, 4); c.closePath(); });
    shape(P.skin, () => { c.moveTo(36, -10); c.bezierCurveTo(50, -24, 60, -4, 46, 12); c.quadraticCurveTo(40, 18, 36, 8); }, 2); curve(1.4, [42, -8], [50, -8], [43, 5]);

    if (woman) { // 서아: 큰 눈, 긴 속눈썹, 작은 코와 입
      const wow = mood === 'shock', glad = mood === 'smile', blink = (t * 0.7 + x) % 3.2 < 0.1;
      fill('rgba(226,128,112,0.32)', () => { c.ellipse(-29, 15, 8, 4.5, -0.1, 0, TAU); c.moveTo(22, 14); c.ellipse(13, 14, 9, 4.8, 0.1, 0, TAU); });
      for (const [ex, w] of [[-26, 8.5], [5, 11.5]]) {
        const ey = -5, h = wow ? 12 : 10;
        if (blink) curve(2.8, [ex - w, ey + 2], [ex, ey + 8], [ex + w, ey + 1]);
        else {
          const eye = () => { c.moveTo(ex - w, ey + 2); c.quadraticCurveTo(ex - 1, ey - h * 1.25, ex + w, ey - 1); c.quadraticCurveTo(ex + 1, ey + h * (glad ? 0.75 : 1.1), ex - w, ey + 2); };
          fill('#fffdf8', eye); c.save(); c.beginPath(); eye(); c.clip();
          fill('#7b4f33', () => c.ellipse(ex - 1.5, ey, w * 0.56, wow ? 6 : 7.6, 0, 0, TAU)); fill('#2a1a14', () => c.ellipse(ex - 1.5, ey, w * 0.3, wow ? 3.2 : 4.4, 0, 0, TAU)); fill('#fff', () => { c.arc(ex - 3.6, ey - 3.2, 2.2, 0, TAU); c.moveTo(ex + 2.6, ey + 3); c.arc(ex + 1.4, ey + 3, 1.2, 0, TAU); });
          c.restore();
          curve(3.2, [ex - w - 0.5, ey + 2], [ex - 1, ey - h * 1.3], [ex + w + 1, ey - 1.5]); curve(1.2, [ex - w + 1, ey - 7], [ex, ey - h * 1.5 - 2], [ex + w, ey - 8], '#8a6450');
        }
        pen(2, () => { c.moveTo(ex + w, ey - 1); c.lineTo(ex + w + 5.5, ey - 5.5); c.moveTo(ex + w - 3, ey - 5); c.lineTo(ex + w + 1.5, ey - 10); });
        curve(2.4, [ex - w, ey - 18 - (wow ? 5 : 0)], [ex, ey - 24 - (wow ? 6 : 0)], [ex + w + 1, ey - 18 - (wow ? 5 : 0)], P.hair);
      }
      curve(1.7, [-18, 9], [-23, 14], [-17, 16], '#8a6450');
      if (wow) { fill('#8d3f3a', () => c.ellipse(-13, 29, 5, 6.5, 0, 0, TAU)); pen(1.8, () => c.ellipse(-13, 29, 5, 6.5, 0, 0, TAU), '#a8534b'); }
      else if (glad) { shape('#fffaf2', () => { c.moveTo(-24, 24); c.quadraticCurveTo(-12, 28, 1, 22); c.quadraticCurveTo(-5, 37, -13, 36); c.quadraticCurveTo(-21, 35, -24, 24); }, 1.8); curve(2.6, [-19, 35.5], [-12, 39], [-5, 34.5], '#c8665c'); curve(1.2, [2, 20], [4, 22], [3, 25], '#8a6450'); }
      else { curve(2.4, [-20, 28], [-12, 31], [-5, 27], '#b85c52'); curve(1.6, [-16, 32], [-12, 34], [-8, 32], '#c8776b'); }
    } else {
    // 눈: 졸린 실눈, 눈 밑 주름
    const smirk = mood === 'smirk', happy = mood === 'smile', shock = mood === 'shock';
    for (const [ex, w, near] of [[-30, 8, 0], [2, 13, 1]]) {
      const ey = -9;
      if (shock) { shape('#f3efe4', () => c.ellipse(ex, ey, w, 8.5, 0, 0, TAU), 1.8); fill(LINE, () => c.arc(ex - 2, ey, 2, 0, TAU)); }
      else {
        const open = happy ? 0 : smirk ? 3 : 4;
        if (open) { fill('#eee8da', () => { c.moveTo(ex - w, ey); c.quadraticCurveTo(ex, ey - 2, ex + w, ey); c.quadraticCurveTo(ex, ey + open * 2, ex - w, ey); }); fill(LINE, () => c.ellipse(ex - 3, ey + 1, 2.6, open * 0.6, 0, 0, TAU)); }
        curve(2.6, [ex - w, ey + 1], [ex, ey - (happy ? 7 : 2)], [ex + w + 2, ey + (happy ? 3 : -1)]);
        curve(1.3, [ex - w + 1, ey + 4], [ex, ey + 9], [ex + w, ey + 3]);
      }
      curve(1.3, [ex - w + 2, ey + 11], [ex + 1, ey + 16], [ex + w - 1, ey + 9], P.shade);
      if (woman) { pen(1.8, () => { c.moveTo(ex + w, ey - 1); c.lineTo(ex + w + 6, ey - 6); c.moveTo(ex + w - 4, ey - 3); c.lineTo(ex + w, ey - 9); }); }
      const up = smirk && near ? -9 : shock ? -8 : mood === 'firm' ? 4 : 0; // 썩소는 한쪽 눈썹만 올라간다
      curve(woman ? 2.2 : 3.4, [ex - w, ey - 12 + up + (mood === 'sad' ? -4 : 2)], [ex, ey - 18 + up], [ex + w + 2, ey - 12 + up + (mood === 'sad' ? 4 : 0)], P.hair);
    }
    // 이마와 볼 주름
    if (!woman) { curve(1.3, [-26, -42], [-8, -47], [14, -42], P.shade); curve(1.3, [-22, -36], [-8, -40], [8, -36], P.shade); }
    if (mood !== 'smile') pen(1.3, () => { c.moveTo(-17, -20); c.lineTo(-15, -13); });
    // 코: 옆으로 뭉툭하다
    curve(2, [-17, -10], [-24, 4], [-33, 12]); curve(2.2, [-33, 12], [-35, 20], [-25, 19]); curve(2, [-25, 19], [-16, 22], [-13, 14]); fill(LINE, () => c.ellipse(-24, 18.5, 3, 1.5, 0, 0, TAU));
    curve(1.7, [-11, 14], [-1, 22], [woman ? -2 : 1, 34]); // 팔자 주름
    // 입
    if (smirk) { // 한쪽 입꼬리만 올라가 이가 보인다
      const lift = twitch * 1.5, m = () => { c.moveTo(-35, 37); c.quadraticCurveTo(-18, 35, 5, 21 - lift); c.quadraticCurveTo(6, 34, -8, 40); c.quadraticCurveTo(-20, 42, -35, 37); };
      shape('#f4efdf', m, 2.2); pen(1.1, () => { for (let i = 0; i < 5; i++) { c.moveTo(-18 + i * 5, 35.5 - i * 2.6); c.lineTo(-17 + i * 5, 40 - i * 1.4); } });
      curve(1.8, [6, 14], [14, 22], [8, 34]); curve(1.5, [12, 10], [22, 22], [14, 38]); curve(1.4, [-30, 46], [-20, 49], [-10, 46]);
    } else if (happy) {
      shape('#f4efdf', () => { c.moveTo(-34, 29); c.quadraticCurveTo(-16, 34, 0, 26); c.quadraticCurveTo(-4, 42, -19, 42); c.quadraticCurveTo(-31, 41, -34, 29); }, 2);
      pen(1, () => { c.moveTo(-32, 35); c.quadraticCurveTo(-16, 39, -3, 33); for (let i = 0; i < 5; i++) { c.moveTo(-28 + i * 5.5, 31); c.lineTo(-27 + i * 5.5, 40); } });
    } else if (shock) { shape('#5f4640', () => c.ellipse(-20, 37, 8, 9, 0, 0, TAU), 2); fill('#f4efdf', () => c.rect(-25, 29, 10, 4)); }
    else { curve(2.4, [-33, mood === 'sad' ? 36 : 33], [-18, mood === 'sad' ? 29 : 36], [-2, mood === 'sad' ? 37 : 32]); curve(1.4, [-26, 41], [-18, 44], [-10, 41], P.shade); }
    if (woman) curve(3, [-29, 38], [-19, 43], [-9, 37], '#a8695c');
    if (who === 'me') for (let i = 0; i < 13; i++) fill('rgba(60,50,44,0.5)', () => c.arc(-30 + hash(i + 3) * 44, 44 + hash(i + 8) * 8, 0.9, 0, TAU)); // 안 깎은 수염

    if (lean) { // 하루: 위장 칠, 매서운 눈썹, 이쑤시개
      for (const [x0, y0, x1, y1, col] of [[-41, 4, -28, 8, '#56624a'], [-40, 11, -29, 15, '#3f4639'], [6, 8, 27, 3, '#56624a'], [8, 15, 28, 10, '#3f4639']]) pen(4.5, () => { c.moveTo(x0, y0); c.lineTo(x1, y1); }, col);
      pen(4.2, () => { c.moveTo(-40, -23); c.lineTo(-23, -17); c.moveTo(-9, -17); c.lineTo(18, -26); }, P.hair);
      if (mood !== 'shock') { pen(2.6, () => { c.moveTo(-20, 36); c.lineTo(-47, 43); }, '#c9a66a'); pen(0.9, () => { c.moveTo(-20, 37.5); c.lineTo(-47, 44.5); }); }
    }
    if (wide) { // 민재: 콧수염과 염소수염, 금니, 귀걸이, 주먹코
      shape('#b08658', () => { c.moveTo(-19, 2); c.bezierCurveTo(-46, 2, -48, 24, -28, 24); c.bezierCurveTo(-14, 26, -8, 18, -14, 8); c.quadraticCurveTo(-16, 4, -19, 2); }, 2); fill(LINE, () => { c.ellipse(-32, 20, 2.6, 1.5, 0, 0, TAU); c.moveTo(-17, 20); c.ellipse(-20, 20, 2.6, 1.5, 0, 0, TAU); });
      shape(P.hair, () => { c.moveTo(-26, 25); c.bezierCurveTo(-36, 24, -44, 30, -54, 24); c.bezierCurveTo(-50, 38, -34, 36, -26, 30); c.bezierCurveTo(-14, 38, 8, 38, 16, 20); c.bezierCurveTo(4, 28, -14, 22, -26, 25); }, 1.6);
      shape(P.hair, () => { c.moveTo(-31, 48); c.quadraticCurveTo(-18, 44, -6, 48); c.quadraticCurveTo(-10, 72, -20, 78); c.quadraticCurveTo(-30, 68, -31, 48); }, 1.6);
      if (mood === 'smirk' || mood === 'smile') fill('#e0b84a', () => c.rect(-15, 35, 5.5, 5.5));
      pen(5.5, () => { c.moveTo(-42, -24); c.quadraticCurveTo(-30, -31, -18, -24); c.quadraticCurveTo(0, -33, 19, -23); }, P.hair);
      pen(2.6, () => c.arc(47, 20, 6, 0, TAU), '#d8b04a');
    }
    if (who === 'medic') { // AI 안경: 렌즈에 글자가 흐른다
      fill('rgba(90,190,200,0.32)', () => { c.arc(-31, -7, 11, 0, TAU); c.moveTo(19, -7); c.ellipse(2, -7, 17, 12, 0, 0, TAU); });
      for (let i = 0; i < 3; i++) pen(1.3, () => { const q = (t * 9 + i * 5) % 14; c.moveTo(-9, -15 + q); c.lineTo(-9 + 6 + hash(i + Math.floor(t * 2)) * 14, -15 + q); }, 'rgba(30,110,120,0.75)');
      if (Math.sin(t * 5) > -0.3) fill('#38c8d8', () => c.arc(22, -11, 2.4, 0, TAU));
    }
    }

    // 머리와 모자
    if (who === 'me') {
      shape(P.hair, poly([[30, -42], [47, -38], [44, -10], [36, -14], [34, -26]]), 1.8);
      shape('#95584d', () => { c.moveTo(-42, -42); c.bezierCurveTo(-40, -92, 46, -98, 52, -36); c.quadraticCurveTo(4, -56, -42, -42); }); shape('#814a41', () => { c.moveTo(-36, -44); c.quadraticCurveTo(-62, -46, -80, -33); c.quadraticCurveTo(-52, -28, -18, -48); c.closePath(); });
      curve(1.3, [4, -88], [12, -70], [8, -50], '#6d3d35'); pen(1.8, () => { c.moveTo(16, 4); c.lineTo(27, 13); c.moveTo(19, 12); c.lineTo(25, 4); }, '#8d5a4a');
    } else if (who === 'sniper') {
      shape(P.hair, poly([[-40, 8], [-42, -56], [-6, -76], [36, -62], [44, -8], [33, -38], [26, -20], [14, -42], [0, -26], [-8, -44], [-20, -20], [-28, -36], [-35, -4]]), 1.8);
      c.beginPath(); c.moveTo(-46, 66); c.bezierCurveTo(-52, 40, -44, 36, -38, 52); c.quadraticCurveTo(10, 78, 40, 24); c.bezierCurveTo(60, -30, 40, -70, -2, -72); c.quadraticCurveTo(-30, -70, -40, -44); c.bezierCurveTo(-44, -92, 10, -104, 44, -80); c.bezierCurveTo(84, -50, 76, 40, 60, 80); c.quadraticCurveTo(0, 108, -46, 66); c.fillStyle = P.coat; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.2; c.stroke(); curve(1.4, [60, -30], [70, 10], [56, 56], P.trim);
    } else if (who === 'medic') {
      shape(P.hair, () => { c.moveTo(-40, -22); c.bezierCurveTo(-50, -84, 34, -98, 52, -44); c.quadraticCurveTo(56, -10, 46, 10); c.bezierCurveTo(40, -30, 24, -48, -6, -54); c.quadraticCurveTo(-28, -50, -40, -22); }); curve(1.3, [-10, -74], [18, -78], [38, -50], '#5c5146');
      pen(1.9, () => { c.ellipse(-31, -7, 11, 11, 0, 0, TAU); c.moveTo(19, -7); c.ellipse(2, -7, 17, 12, 0, 0, TAU); c.moveTo(19, -9); c.lineTo(42, -12); }, '#4b4a48');
    } else if (woman) {
      shape(P.hair, () => { c.moveTo(-40, -44); c.quadraticCurveTo(-49, -10, -42, 30); c.quadraticCurveTo(-36, 4, -37, -16); c.quadraticCurveTo(-26, -26, -10, -44); c.closePath(); }, 1.8); shape(P.hair, () => { c.moveTo(-14, -45); c.quadraticCurveTo(4, -28, 24, -26); c.quadraticCurveTo(24, -38, 16, -46); c.closePath(); }, 1.6); shape(P.hair, () => { c.moveTo(18, -44); c.quadraticCurveTo(32, -18, 31, 16); c.quadraticCurveTo(40, 0, 46, -34); c.closePath(); }, 1.8);
      shape('#d3b45c', () => { c.moveTo(-44, -42); c.bezierCurveTo(-42, -100, 48, -104, 54, -38); c.closePath(); }); shape('#b99a48', () => { c.moveTo(-58, -37); c.quadraticCurveTo(0, -56, 60, -35); c.lineTo(58, -27); c.quadraticCurveTo(0, -46, -56, -29); c.closePath(); }); curve(1.5, [-4, -88], [4, -68], [2, -50], '#98803c');
    } else {
      shape(P.hair, poly([[34, -46], [48, -36], [46, 0], [38, -12], [34, -24]]), 1.8);
      shape('#8a749b', () => { c.moveTo(-42, -38); c.bezierCurveTo(-46, -88, 42, -98, 51, -34); c.quadraticCurveTo(6, -54, -42, -38); }); shape('#8a749b', poly([[48, -42], [80, -52], [72, -36], [84, -20], [50, -32]]), 1.8);
      for (const [i, j] of [[-20, -60], [4, -72], [28, -60]]) fill('#b9a9c5', () => c.arc(i, j, 3.5, 0, TAU));
    }
    c.restore();
  }
  function walker(who, x, y, s, t) { // 멀리서 걷는 뒷모습
    const P = CAST[who], k = Math.sin(t * 5 + x) * 9;
    c.save(); c.translate(x, y - Math.abs(Math.cos(t * 5 + x)) * 3 * s); c.scale(s, s);
    ink(13, () => { c.moveTo(-7, -44); c.lineTo(-8 + k, 0); c.moveTo(7, -44); c.lineTo(8 - k, 0); }, '#17130f');
    both(P.coat, 3, () => { c.moveTo(-20, -42); c.lineTo(-18, -92); c.quadraticCurveTo(0, -104, 18, -92); c.lineTo(20, -42); c.closePath(); });
    if (who === 'looter') both('#5a4128', 3, () => c.ellipse(0, -72, 23, 26, 0, 0, TAU)); if (who === 'me') both('#4a3a26', 3, () => c.rect(-12, -90, 24, 34));
    if (who === 'mechanic') both('#6b4536', 2, () => c.ellipse(4, -92, 6, 20, -0.12, 0, TAU)); // 묶은 머리
    if (who === 'sniper') ink(5, () => { c.moveTo(-18, -44); c.lineTo(22, -124); });
    if (who === 'medic') fill('#d23a34', () => { c.rect(-4, -88, 8, 24); c.rect(-12, -80, 24, 8); });
    both({ me: '#95584d', sniper: '#66745f', medic: '#75685a', mechanic: '#d3b45c', looter: '#8a749b' }[who], 3, () => c.arc(0, -114, 15, 0, TAU));
    c.restore();
  }
  function zombie(x, y, s, lean, t) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(lean);
    ink(13, () => { c.moveTo(-8, -44); c.lineTo(-14, 0); c.moveTo(8, -44); c.lineTo(12, 0); }, '#141812');
    both('#3c4a35', 3, () => { c.moveTo(-20, -42); c.lineTo(-18, -94); c.lineTo(18, -94); c.lineTo(20, -42); c.closePath(); });
    ink(9, () => { c.moveTo(-14, -84); c.lineTo(-44, -70 + Math.sin(t * 3 + x) * 5); c.moveTo(14, -84); c.lineTo(-30, -92 + Math.sin(t * 3 + x + 1) * 5); }, '#5f7a4e');
    both('#6f8a5c', 3, () => c.arc(-4, -110, 16, 0, TAU)); fill('#ff3a2a', () => { c.arc(-11, -112, 2.8, 0, TAU); c.arc(0, -112, 2.8, 0, TAU); });
    c.restore();
  }

  // ---------- 페이지 ----------
  // panel: { p: 네 꼭짓점, at: 나오는 시각, from: 들어오는 방향, draw(t) }
  // talk: { x, y, text, at, tail: [x, y] } / note: 해설 상자 / big: 큰 글자
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const portrait = (who, p, cx, cy, bg, mood, at, from) => ({ p, at, from, draw: (t) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); bust(who, cx, cy, 1.45, mood, t); } });
  const pages = (N) => [
    { panels: [
      { p: [[20, 20], [980, 20], [980, 330], [20, 372]], at: 0, from: [0, -80], draw: (t) => {
        c.fillStyle = grad(0, 360, '#6f7078', '#b8a594'); c.fillRect(0, 0, W, 400);
        fill('#e3d3a4', () => c.arc(720, 330 - Math.min(40, t * 14), 62, 0, TAU)); skyline(350, '#7c7874', 3, 150); skyline(380, '#57534f', 21, 100, '#d8c48a');
        for (let i = 0; i < 7; i++) { const q = (t * 12 + i * 160) % 1150 - 60; fill('rgba(20,16,28,0.35)', () => c.ellipse(q, 60 + i * 24, 70, 9, 0, 0, TAU)); } } },
      { p: [[20, 390], [560, 366], [520, 580], [20, 580]], at: 1.1, from: [-120, 0], draw: (t) => {
        c.fillStyle = '#d9d5cb'; c.fillRect(0, 0, W, H);
        [[130, 0], [260, 0.5], [400, 1]].forEach(([x, d]) => zombie(x, 560, 1.05, -ease((t - 0.6 - d * 0.5) * 1.3) * 1.45, t)); } },
      { p: [[578, 366], [980, 348], [980, 580], [538, 580]], at: 2, from: [120, 0], draw: (t) => { c.fillStyle = '#efeee9'; c.fillRect(0, 0, W, H); bust('me', 850, 478, 1.2, 'smirk', t); } },
    ], notes: [{ x: 44, y: 44, text: '열다섯 번째 밤이 끝났다.', at: 0.5 }], talks: [{ x: 662, y: 462, text: '쌉싸라다스…\n살았다..', at: 2.6, size: 32 }] },

    { panels: [
      portrait('sniper', [[20, 20], [505, 20], [470, 295], [20, 295]], 130, 180, '#e6e8e1', 'firm', 0, [-100, -40]),
      portrait('medic', [[523, 20], [980, 20], [980, 295], [488, 295]], 860, 180, '#efeee9', 'smile', 2.4, [100, -40]),
      portrait('mechanic', [[20, 313], [468, 313], [505, 580], [20, 580]], 130, 470, '#f0ebe0', 'smile', 5.7, [-100, 40]),
      portrait('looter', [[486, 313], [980, 313], [980, 580], [523, 580]], 860, 470, '#e9e6ec', 'smirk', 8.1, [100, 40]),
    ], talks: [
      { x: 382, y: 158, text: '내 예비군 실력은\n녹슬지 않았구만..', at: 0.5, size: 25 }, { x: 640, y: 158, text: '전 AI 안경으로\n의사가 되었습니다..\n앞으로도 AI 로 치료\n열심히 하겠읍니다..', at: 2.9, size: 23 },
      { x: 354, y: 430, text: '야가다 20년 경력이\n여기에 쓰일줄은\n몰랐습니다.', at: 6.2, size: 25 }, { x: 640, y: 446, text: '서반장님 실력이\n아주 좋읍니다..', at: 8.6, size: 25 } ],
      notes: [{ x: 36, y: 34, text: `저격수 ${N.sniper}`, at: 0.3 }, { x: 858, y: 34, text: `의사 ${N.medic}`, at: 2.7 }, { x: 36, y: 544, text: `정비공 ${N.mechanic}`, at: 6 }, { x: 842, y: 544, text: `약탈꾼 ${N.looter}`, at: 8.4 }] },

    { panels: [{ p: rect(20, 20, 960, 560), at: 0, from: [0, 60], draw: (t) => {
      c.fillStyle = grad(0, 560, '#77757a', '#a8988a'); c.fillRect(0, 0, W, H); skyline(420, '#6b6764', 11, 170); skyline(470, '#565250', 37, 80);
      const f = 1 + Math.sin(t * 9) * 0.05, g = c.createRadialGradient(500, 520, 20, 500, 520, 430 * f); g.addColorStop(0, 'rgba(240,205,140,0.6)'); g.addColorStop(1, 'rgba(230,190,130,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      [['mechanic', 130, 420, 'smile'], ['sniper', 310, 395, 'calm'], ['medic', 690, 395, 'smile'], ['looter', 870, 420, 'smile'], ['me', 500, 385, 'smile']].forEach(([w, x, y, m], i) => bust(w, x, y + (1 - ease((t - 0.2 - i * 0.2) * 2)) * 300, 1.2, m, t));
      for (let i = 0; i < 5; i++) { const k = Math.sin(t * 8 + i * 1.7) * 7; fill(['#c98a5a', '#d9b070', '#b9744c', '#e2cc94', '#c99660'][i], () => { c.moveTo(452 + i * 20, 585); c.quadraticCurveTo(446 + i * 20 + k, 545, 466 + i * 20 + k, 512 - hash(i) * 26); c.quadraticCurveTo(484 + i * 20, 548, 478 + i * 20, 585); }); }
      for (let i = 0; i < 16; i++) { const q = (t * 0.35 + hash(i)) % 1; c.fillStyle = `rgba(255,190,90,${1 - q})`; c.fillRect(440 + hash(i + 5) * 120 + Math.sin(t * 2 + i) * 14, 540 - q * 330, 3, 3); } } }],
      talks: [{ x: 500, y: 92, text: '드디어 다 모였구나...\n좀벤져스..!', at: 1.7, size: 30 }] },

    { panels: [
      { p: [[20, 20], [980, 20], [980, 318], [20, 278]], at: 0, from: [0, -60], draw: (t) => {
        c.fillStyle = '#efeee9'; c.fillRect(0, 0, W, H);
        both('#a39a86', 5, () => c.roundRect(350, 100, 300, 150, 14)); ink(6, () => { c.moveTo(610, 100); c.lineTo(690, 30); }); both('#1d1c18', 4, () => c.arc(430, 175, 46, 0, TAU)); for (let i = 0; i < 4; i++) ink(3, () => c.arc(430, 175, 9 + i * 10, 0, TAU), '#6b675a');
        both('#c3cdbd', 4, () => c.rect(505, 128, 120, 34)); ink(2.5, () => { for (let i = 0; i <= 24; i++) { const y = 145 + Math.sin(i * 1.3 + t * 12) * 11 * Math.sin(t * 2 + i * 0.4); i ? c.lineTo(508 + i * 4.8, y) : c.moveTo(508, y); } }, '#14483a'); both('#c8452f', 3, () => c.arc(535, 210, 14, 0, TAU)); both('#d9c27a', 3, () => c.arc(590, 210, 14, 0, TAU));
        for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1; ink(4, () => c.arc(690, 30, 20 + q * 120, 0, TAU), `rgba(90,90,86,${(1 - q) * 0.6})`); } } },
      { p: [[20, 298], [980, 338], [980, 580], [20, 580]], at: 2.6, from: [0, 80], draw: (t) => { c.fillStyle = '#eceae3'; c.fillRect(0, 0, W, H); [['looter', 130], ['mechanic', 315], ['me', 500], ['medic', 685], ['sniper', 870]].forEach(([w, x]) => bust(w, x, 490, 1, 'shock', t)); } },
    ], talks: [{ x: 200, y: 112, text: '치직… 듣는 사람이…\n있다면…', at: 0.7 }, { x: 832, y: 170, text: '백신은 있다...', at: 1.8 }, { x: 500, y: 372, text: '백신?!', at: 3.1, size: 32 }] },

    { panels: [{ p: rect(20, 20, 960, 560), at: 0, from: [0, 40], draw: (t) => {
      c.fillStyle = grad(0, 430, '#d8ccb2', '#eee8d8'); c.fillRect(0, 0, W, H); fill('#faf6ea', () => c.arc(500, 400, 78, 0, TAU)); skyline(430, '#a3978a', 5, 130); skyline(445, '#847a70', 17, 60);
      fill('#8d857b', poly([[0, 430], [W, 430], [W, H], [0, H]])); fill('#a39a8e', poly([[470, 430], [530, 430], [900, H], [100, H]])); for (let i = 0; i < 5; i++) { const q = ((i / 5 + t * 0.09) % 1) ** 2, y = 432 + q * 160; fill('#e4dcc4', poly([[500 - 2 - q * 8, y], [500 + 2 + q * 8, y], [500 + 3 + q * 10, y + 4 + q * 22], [500 - 3 - q * 10, y + 4 + q * 22]])); }
      [['looter', 300], ['mechanic', 400], ['me', 500], ['medic', 600], ['sniper', 700]].forEach(([w, x], i) => walker(w, x, 560 - Math.abs(i - 2) * 8, 1.05, t)); } }],
      notes: [{ x: 44, y: 44, text: '어딘가에 있을 백신을 찾아, 도시에서 도시로.', at: 0.6 }],
      big: [{ x: 500, y: 156, text: '프롤로그 끝', size: 60, at: 1.6 }, { x: 500, y: 214, text: '체크포인트가 저장됐어요. 다음부터는 여기서 이어서 시작해요.', size: 22, at: 2.3 }, { x: 500, y: 250, text: '다음 이야기는 아직 개발 중이에요. 지금은 무한 모드로 이어집니다.', size: 22, at: 2.8 }] },
  ];

  // ---------- 말풍선과 글자 ----------
  function text(str, x, y, size, color, align = 'center', outline = null) {
    c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
    if (outline) { c.strokeStyle = outline; c.lineWidth = size / 5; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = color; c.fillText(str, x, y);
  }
  function talk(b, t) { // 말풍선 없이 굵은 글자를 툭 놓는다
    if (t < b.at) return;
    const size = b.size || 27, lines = b.text.split('\n'), shown = Math.floor((t - b.at) * 16); let n = 0;
    c.font = `900 ${size}px ${FONT}`; const w = Math.max(...lines.map((l) => c.measureText(l).width));
    lines.forEach((l, i) => { text(l.slice(0, Math.max(0, shown - n)), b.x - w / 2, b.y + (i - (lines.length - 1) / 2) * size * 1.25, size, '#141211', 'left', '#fbfaf6'); n += l.length; });
  }
  function note(b, t) {
    const k = ease((t - b.at) * 3); if (k <= 0) return;
    c.save(); c.globalAlpha = k; c.font = `800 19px ${FONT}`; const w = c.measureText(b.text).width + 26; c.fillStyle = '#14110f'; c.fillRect(b.x - 3, b.y - 3, w + 6, 38); c.fillStyle = '#fbfaf6'; c.fillRect(b.x, b.y, w, 32); text(b.text, b.x + 13, b.y + 17, 19, '#1a1512', 'left'); c.restore();
  }
  const pageLen = (p) => Math.max(...p.panels.map((q) => q.at + 0.5), ...(p.talks || []).map((q) => q.at + 0.4 + q.text.length / 16), ...(p.notes || []).map((q) => q.at + 0.4), ...(p.big || []).map((q) => q.at + 0.6));
  function drawPage(p, t, real) {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, W, H);
    for (const q of p.panels) {
      const k = ease((t - q.at) * 2.6); if (k <= 0) continue;
      c.save(); c.globalAlpha = Math.min(1, k * 1.5); c.translate((q.from[0] || 0) * (1 - k), (q.from[1] || 0) * (1 - k));
      c.save(); c.beginPath(); poly(q.p)(); c.clip(); q.draw(Math.max(0, real - q.at)); c.restore(); ink(3, poly(q.p)); c.restore();
    }
    for (const b of p.notes || []) note(b, t);
    for (const b of p.talks || []) talk(b, t);
    for (const b of p.big || []) { const k = ease((t - b.at) * 2.5); if (k > 0) { c.save(); c.globalAlpha = k; c.translate(b.x, b.y); c.scale(1.25 - 0.25 * k, 1.25 - 0.25 * k); text(b.text, 0, 0, b.size, '#141211', 'center', '#fbfaf6'); c.restore(); } }
  }

  // ---------- 재생 ----------
  let open = false;
  function play(names, done, onPage = () => {}) {
    if (open) return; open = true;
    const list = pages(names), box = document.createElement('div'), cv = document.createElement('canvas'), bar = document.createElement('div'), skip = document.createElement('button');
    box.id = 'story'; box.style.cssText = 'position:fixed;inset:0;z-index:30;background:#0b0a0c;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;cursor:pointer;opacity:0';
    bar.style.cssText = 'display:flex;gap:18px;align-items:center;color:#b8b2a2;font-size:14px'; skip.textContent = '건너뛰기 (Esc)';
    skip.style.cssText = 'background:none;border:1px solid #4a4c52;color:#cfc9b8;border-radius:8px;padding:6px 14px;font:inherit;cursor:pointer';
    const hint = document.createElement('span'); bar.append(hint, skip); box.append(cv, bar); document.body.appendChild(box);
    c = cv.getContext('2d');
    // 게임 화면이 스르륵 어두워지고(FADE 앞쪽), 이어서 만화가 떠오른다(뒤쪽)
    const FADE = 2400, born = performance.now();
    cv.style.opacity = bar.style.opacity = 0;
    const ease = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
    let i = 0, t0 = born + FADE * 0.05, real0 = t0, raf = 0, shown = false;
    const size = () => { const k = Math.min((innerWidth - 24) / W, (innerHeight - 76) / H), d = Math.min(devicePixelRatio || 1, 2); cv.width = W * k * d; cv.height = H * k * d; cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; c.setTransform(k * d, 0, 0, k * d, 0, 0); };
    const end = () => { cancelAnimationFrame(raf); removeEventListener('keydown', key, true); removeEventListener('resize', size); box.remove(); open = false; done(); };
    const next = () => {
      const now = performance.now(), len = pageLen(list[i]);
      if (now - born < FADE) return; // 싸우던 손의 클릭으로 첫 쪽이 넘어가지 않게
      if ((now - t0) / 1000 < len) { t0 = now - len * 1000; return; } // 아직 나오는 중이면 한 번에 다 보여 준다
      if (++i >= list.length) { end(); return; }
      t0 = real0 = now; onPage(i);
    };
    const key = (e) => { e.stopPropagation(); e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape') end(); else if (['Space', 'Enter', 'ArrowRight'].includes(e.code)) next(); };
    addEventListener('keydown', key, true); addEventListener('resize', size); box.onclick = next; skip.onclick = (e) => { e.stopPropagation(); end(); };
    size(); onPage(0);
    const frame = (now) => {
      if (!shown) { const q = (now - born) / FADE; box.style.opacity = ease(q / 0.65); cv.style.opacity = bar.style.opacity = ease((q - 0.25) / 0.75); shown = q >= 1; }
      hint.textContent = `클릭 또는 Space: 다음  (${i + 1} / ${list.length})`; drawPage(list[i], Math.max(0, (now - t0) / 1000), Math.max(0, (now - real0) / 1000)); raf = requestAnimationFrame(frame); };
    raf = requestAnimationFrame(frame);
  }
  return { play, get open() { return open; } };
})();
