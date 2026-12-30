// 옥상 농구부 — 그림: 캐릭터(머리·몸·동작), 공, 골대, 배경. 전부 캔버스 경로로 그린다.
const TAU = Math.PI * 2, OUT = '#3d2549';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);

// ── 일러스트: art 폴더에 '{아이디}_bust.png'를 넣으면 코드 그림 대신 그 그림이 나온다. 코드는 고칠 필요가 없다.
// 더 넣을 수 있는 것: {아이디}_bust_{표정}.png(표정별), {아이디}_face.png(얼굴 아이콘), {아이디}_cut.png(필살기 컷인). 없으면 상반신 그림에서 잘라 쓴다.
const ART_IMG = {}, ART_ASK = {};
function artLoad(k) { if (ART_ASK[k]) return ART_ASK[k]; return ART_ASK[k] = new Promise(r => { const im = new Image(); im.onload = () => { ART_IMG[k] = im; if (typeof artReady == 'function') artReady(k); r(true); }; im.onerror = () => { if (im.src.endsWith('.png')) return r(false); im.src = `art/${k}.png`; }; im.src = `art/${k}.webp`; }); } // 용량을 줄인 webp를 먼저 찾고 없으면 png
const FACE_BOX = [.2, .01, .6, .6]; // 정사각 상반신 그림에서 얼굴이 있는 자리 [왼쪽, 위, 너비, 높이] 비율
function artOf(ch, kind, ex) { // {im, 자를 자리} 또는 없음
  if (!ch.id || (ch.rival && !ch.sc)) return null; if (ch.sc && ch.hand) artLoad(ch.id + '_bust'); const base = ART_IMG[ch.id + '_bust']; if (base && kind == 'bust' && ex && ex != 'smile') artLoad(`${ch.id}_bust_${ex}`);
  const im = ART_IMG[`${ch.id}_${kind}_${ex}`] || ART_IMG[`${ch.id}_${kind}`]; if (im) return { im, x: 0, y: 0, w: im.width, h: im.height }; if (!base || kind == 'bust') return null;
  const b = ART_IMG[`${ch.id}_bust_${kind == 'cut' ? 'shout' : ex}`] || base, [x, y, w, h] = FACE_BOX, q = Math.min(b.width, b.height); return { im: b, x: (b.width - q) / 2 + x * q, y: y * q, w: w * q, h: h * q };
}
const HOME = { main: '#2f49d1', trim: '#ffe14d', num: '#fff', shorts: '#2f49d1' };

// ───────── 머리 ─────────
const crown = (c, L, R, top = -72) => { c.moveTo(L[0], L[1]); c.bezierCurveTo(-68, -36, -42, top, 0, top); c.bezierCurveTo(42, top, 68, -36, R[0], R[1]); };
function zig(c, from, pts) { let p = from; for (const q of pts) { const down = q[1] > p[1]; c.quadraticCurveTo(down ? lerp(p[0], q[0], .15) : lerp(p[0], q[0], .8), lerp(p[1], q[1], down ? .6 : .45), q[0], q[1]); p = q; } }
function lock(c, x, y, cx, cy, tx, ty, w) { // 뿌리에서 끝으로 가늘어지는 머리 가닥
  const a = Math.atan2(cy - y, cx - x) + Math.PI / 2, dx = Math.cos(a) * w / 2, dy = Math.sin(a) * w / 2, b = Math.atan2(ty - y, tx - x) + Math.PI / 2, ex = Math.cos(b) * w * .62, ey = Math.sin(b) * w * .62;
  c.moveTo(x + dx, y + dy); c.quadraticCurveTo(cx + ex, cy + ey, tx, ty); c.quadraticCurveTo(cx - ex, cy - ey, x - dx, y - dy); c.closePath();
}
const FRONT = { // 앞머리 모양: 오른쪽 끝에서 왼쪽 끝으로 가며 골과 끝을 번갈아 지정
  bob: { L: [-57, 26], R: [57, 24], z: [[48, 34], [46, 2], [38, 14], [28, -12], [17, 10], [4, -16], [-10, 12], [-20, -10], [-33, 14], [-44, 0], [-50, 36]] },
  long: { L: [-56, 30], R: [56, 30], z: [[48, 62], [44, 6], [40, -2], [30, 1], [20, -3], [10, 1], [0, -3], [-10, 1], [-20, -3], [-30, 1], [-40, -2], [-44, 6], [-48, 64]] },
  pony: { L: [-55, 8], R: [56, 10], z: [[52, 40], [44, -8], [34, 2], [14, -26], [-6, -4], [-14, -20], [-30, 6], [-42, -6], [-50, 34]] },
  buns: { L: [-56, 20], R: [56, 20], z: [[54, 44], [44, 8], [42, -4], [28, 6], [22, -12], [6, 5], [0, -14], [-14, 5], [-24, -10], [-36, 6], [-44, 4], [-54, 44]] },
  twin: { L: [-56, 14], R: [56, 14], z: [[52, 46], [45, 4], [34, 10], [22, -8], [10, 8], [0, -22], [-10, 8], [-22, -8], [-34, 10], [-45, 4], [-52, 46]] },
  braid: { L: [-55, 10], R: [55, 10], z: [[50, 30], [44, -6], [30, 4], [2, -34], [-26, 6], [-42, -4], [-50, 32]] },
  short: { L: [-56, 6], R: [57, 4], z: [[52, 20], [46, -10], [36, 8], [20, -14], [8, 6], [-4, -18], [-22, 2], [-34, -12], [-46, 10], [-52, 22]] },
  wave: { L: [-57, 24], R: [57, 24], z: [[54, 58], [46, 10], [38, 0], [6, -30], [-4, -16], [-24, 8], [-40, 2], [-46, 12], [-55, 60]] },
  halfup: { L: [-56, 22], R: [56, 22], z: [[52, 56], [45, 2], [36, 8], [26, -8], [12, 4], [-8, -24], [-30, 8], [-42, 0], [-52, 54]] },
  wolf: { L: [-60, 20], R: [60, 16], z: [[58, 40], [46, 4], [42, 18], [26, -14], [20, 12], [6, -18], [-2, 16], [-16, -14], [-28, 18], [-40, -2], [-46, 26], [-52, 12], [-60, 44]] },
};
function frontPath(c, st) { const f = FRONT[st]; crown(c, f.L, f.R, st == 'wolf' ? -76 : -72); zig(c, f.R, f.z); c.closePath(); }
const hairGrad = (c, h, y0, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, h[0]); g.addColorStop(.55, h[0]); g.addColorStop(1, h[1]); return g; };
function inkFill(c, fill, w = 3) { c.fillStyle = fill; c.fill(); c.strokeStyle = OUT; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }

function headBack(c, ch, t = 0, sway = 0) {
  const h = ch.hair, s = Math.sin(t * 2.1) * 3 - sway * 16, g = hairGrad(c, h, -40, 90), P = f => { c.beginPath(); f(); inkFill(c, g); };
  if (ch.style == 'bob') {
    P(() => { c.moveTo(-58, -8); c.bezierCurveTo(-66, 30, -64 + s * .4, 48, -70 + s, 58); c.quadraticCurveTo(-50, 62, -36, 56); c.lineTo(36, 56); c.quadraticCurveTo(52, 62, 70 + s, 56); c.bezierCurveTo(64, 46, 66, 30, 58, -8); c.closePath(); });
    P(() => { lock(c, -46, -44, -92 + s, -58, -96 + s * 2, -8, 30); lock(c, -46, -40, -82 + s, -34, -78 + s * 2, 10, 22); });
    c.beginPath(); c.ellipse(-52, -44, 8, 11, -.6, 0, TAU); inkFill(c, ch.acc);
  } else if (ch.style == 'long') {
    P(() => { c.moveTo(-58, -14); c.bezierCurveTo(-72, 40, -62 + s * .5, 100, -60 + s * 1.4, 142); c.lineTo(-44 + s * 1.4, 132); c.lineTo(-30 + s * 1.5, 148); c.lineTo(-12 + s * 1.5, 136); c.lineTo(8 + s * 1.5, 149); c.lineTo(26 + s * 1.4, 135); c.lineTo(44 + s * 1.4, 146); c.lineTo(60 + s * 1.3, 132); c.bezierCurveTo(64, 90, 72, 40, 58, -14); c.closePath(); });
    c.strokeStyle = h[1]; c.lineWidth = 2; for (const x of [-38, -14, 14, 38]) { c.beginPath(); c.moveTo(x, 50); c.quadraticCurveTo(x * 1.06, 95, x + s * 1.4, 130); c.stroke(); }
  } else if (ch.style == 'pony') {
    P(() => { c.moveTo(-22, -62); c.bezierCurveTo(-58, -112, -122 + s, -88, -112 + s * 1.5, -26); c.bezierCurveTo(-108 + s * 2, 6, -134 + s * 2, 24, -110 + s * 2.6, 62); c.bezierCurveTo(-94 + s * 2.4, 44, -78 + s * 2, 34, -78 + s * 1.6, 2); c.bezierCurveTo(-74 + s, -30, -62, -34, -34, -44); c.closePath(); });
    c.strokeStyle = h[1]; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-44, -66); c.bezierCurveTo(-96 + s, -72, -92 + s * 1.5, -20, -102 + s * 2, 24); c.stroke();
    P(() => { c.moveTo(-54, -20); c.quadraticCurveTo(-62, 22, -44, 42); c.lineTo(44, 42); c.quadraticCurveTo(62, 22, 54, -20); c.closePath(); });
    c.beginPath(); c.ellipse(-31, -62, 10, 14, -.8, 0, TAU); inkFill(c, ch.acc);
  } else if (ch.style == 'buns') {
    for (const k of [-1, 1]) { c.beginPath(); c.arc(k * 46, -58, 25, 0, TAU); inkFill(c, g); c.strokeStyle = h[1]; c.lineWidth = 2.4; c.beginPath(); c.arc(k * 46, -58, 15, .4, 4.4); c.stroke(); c.beginPath(); c.arc(k * 46, -58, 7, 2.4, 6); c.stroke(); }
    P(() => { c.moveTo(-57, -10); c.bezierCurveTo(-68, 34, -64, 50, -52 + s * .5, 60); c.quadraticCurveTo(0, 46, 52 + s * .5, 60); c.bezierCurveTo(64, 50, 68, 34, 57, -10); c.closePath(); });
  } else if (ch.style == 'twin') {
    for (const k of [-1, 1]) { P(() => { c.moveTo(k * 44, -52); c.bezierCurveTo(k * 96 + s, -62, k * 112 + s * 1.5, -4, k * 92 + s * 2.2, 60); c.lineTo(k * 80 + s * 2.2, 44); c.lineTo(k * 68 + s * 2, 66); c.bezierCurveTo(k * 66 + s, 20, k * 60, -10, k * 40, -26); c.closePath(); }); c.beginPath(); c.ellipse(k * 47, -42, 9, 12, k * .6, 0, TAU); inkFill(c, ch.acc); }
    P(() => { c.moveTo(-55, -14); c.quadraticCurveTo(-60, 26, -42, 44); c.lineTo(42, 44); c.quadraticCurveTo(60, 26, 55, -14); c.closePath(); });
  } else if (ch.style == 'braid') {
    P(() => { c.moveTo(-56, -14); c.quadraticCurveTo(-64, 28, -46, 48); c.lineTo(46, 48); c.quadraticCurveTo(64, 28, 56, -14); c.closePath(); });
    for (const k of [-1, 1]) { for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(k * (54 + i * 2) + s * i * .3, 38 + i * 17, 12 - i, 12, k * (i % 2 ? .5 : -.5), 0, TAU); inkFill(c, i % 2 ? h[1] : h[0], 2.6); } c.beginPath(); c.ellipse(k * 63 + s * 1.5, 122, 8, 6, 0, 0, TAU); inkFill(c, ch.acc, 2.4); P(() => lock(c, k * 63 + s * 1.5, 124, k * 66 + s * 1.7, 136, k * 60 + s * 2, 150, 13)); }
  } else if (ch.style == 'short') {
    P(() => { c.moveTo(-57, -14); c.bezierCurveTo(-66, 14, -62, 34, -50, 46); c.lineTo(-38, 38); c.lineTo(-28, 50); c.lineTo(28, 50); c.lineTo(38, 38); c.lineTo(50, 46); c.bezierCurveTo(62, 34, 66, 14, 57, -14); c.closePath(); });
  } else if (ch.style == 'wave') {
    P(() => { c.moveTo(-58, -14); c.bezierCurveTo(-82, 16, -54, 40, -76 + s, 64); c.bezierCurveTo(-92 + s, 84, -60 + s * 1.2, 96, -74 + s * 1.6, 124); c.quadraticCurveTo(-40 + s, 116, -30 + s, 100); c.lineTo(30 + s, 100); c.quadraticCurveTo(40 + s, 116, 74 + s * 1.6, 124); c.bezierCurveTo(60 + s * 1.2, 96, 92 + s, 84, 76 + s, 64); c.bezierCurveTo(54, 40, 82, 16, 58, -14); c.closePath(); });
  } else if (ch.style == 'halfup') {
    P(() => { c.moveTo(-57, -14); c.bezierCurveTo(-68, 40, -60 + s * .5, 80, -58 + s, 104); c.lineTo(-36 + s, 94); c.lineTo(-14 + s, 108); c.lineTo(12 + s, 96); c.lineTo(36 + s, 108); c.lineTo(58 + s, 98); c.bezierCurveTo(62, 80, 68, 40, 57, -14); c.closePath(); });
    for (const k of [-1, 1]) { c.beginPath(); c.ellipse(-4 + k * 21, -80, 20, 12, k * .35, 0, TAU); inkFill(c, ch.acc); } c.beginPath(); c.ellipse(-4, -78, 7, 9, 0, 0, TAU); inkFill(c, ch.acc);
  } else {
    P(() => { c.moveTo(-60, -10); c.quadraticCurveTo(-70, 26, -78 + s, 44); c.lineTo(-58, 42); c.quadraticCurveTo(-56, 62, -66 + s * 1.3, 80); c.lineTo(-38, 64); c.lineTo(-24 + s, 84); c.lineTo(0, 62); c.lineTo(26 + s, 84); c.lineTo(38, 62); c.lineTo(64 + s, 76); c.quadraticCurveTo(56, 58, 58, 42); c.lineTo(78 + s, 40); c.quadraticCurveTo(68, 22, 60, -10); c.closePath(); });
  }
}

function eye(c, x, y, k, ch, ex, t) { // k: 바깥쪽 방향
  c.save(); c.translate(x, y); c.scale(k, 1); if (ch.et && ch.et != 'n') c.rotate(ch.et == 'u' ? -.15 : .14);
  const lash = '#2f1a35', dark = ch.eye[0], lit = ch.eye[1];
  const blink = ex.eye == 'open' && (t % 3.7) < .12;
  if (ex.eye == 'happy' || blink || (ex.eye == 'wink' && k > 0)) {
    c.strokeStyle = lash; c.lineCap = 'round'; c.lineWidth = 4.6; c.beginPath();
    blink ? (c.moveTo(-11, 4), c.quadraticCurveTo(0, 10, 12, 3)) : (c.moveTo(-12, 5), c.quadraticCurveTo(0, -11, 13, 5)); c.stroke();
    if (!blink) { c.lineWidth = 2.6; c.beginPath(); c.moveTo(12, 3); c.lineTo(17, 1); c.stroke(); } c.restore(); return;
  }
  const lid = ex.eye == 'sharp' ? 6 : ex.eye == 'tired' ? 9 : 0, W = 13.5, top = -15 + lid * .8;
  const shape = () => { c.beginPath(); c.moveTo(-W + 1, -1 + lid * .3); c.bezierCurveTo(-W + 2, top - 2, W - 5, top - 4 + (ex.eye == 'sharp' ? -2 : 0), W, -3); c.bezierCurveTo(W + 1, 9, W - 6, 16, 1, 16); c.bezierCurveTo(-8, 16, -W, 9, -W + 1, -1 + lid * .3); c.closePath(); };
  shape(); c.fillStyle = '#fff'; c.fill(); c.save(); shape(); c.clip();
  const small = ex.eye == 'shock' ? .62 : 1, ix = ex.look || 0;
  const g = c.createLinearGradient(0, -14, 0, 17); g.addColorStop(0, dark); g.addColorStop(.42, dark); g.addColorStop(.62, lit); g.addColorStop(1, lit);
  c.fillStyle = g; c.beginPath(); c.ellipse(ix * k, 1, 10.6 * small, 15 * small, 0, 0, TAU); c.fill();
  c.fillStyle = '#241030'; c.globalAlpha = .85; c.beginPath(); c.ellipse(ix * k, 0, 4.6 * small, 7.4 * small, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
  c.fillStyle = '#ffffff70'; c.beginPath(); c.ellipse(ix * k, 11 * small, 7 * small, 3.6 * small, 0, 0, TAU); c.fill();
  c.fillStyle = '#5b3a6a55'; c.beginPath(); c.ellipse(0, top - 3, 17, 7, 0, 0, TAU); c.fill();
  c.scale(k, 1); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-4 + ix, -5 + lid * .5, 4.2, 5.2, .2, 0, TAU); c.fill(); c.beginPath(); c.arc(4.6 + ix, 7, 2.1, 0, TAU); c.fill();
  c.restore();
  c.fillStyle = lash; c.beginPath(); c.moveTo(-W - 1, lid * .35 + 1); c.bezierCurveTo(-W + 1, top - 5, W - 5, top - 8, W + 2, -5); c.lineTo(W + 7, -9); c.quadraticCurveTo(W + 6, 0, W, 4); c.bezierCurveTo(W - 5, top + 2, -W + 5, top + 1, -W - 1, lid * .35 + 1); c.closePath(); c.fill();
  c.strokeStyle = lash; c.lineCap = 'round'; c.lineWidth = 2; c.beginPath(); c.moveTo(W - 1, 10); c.quadraticCurveTo(W - 5, 16, 2, 17); c.stroke();
  c.strokeStyle = ch.skin[1]; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-9, top - 9); c.quadraticCurveTo(3, top - 14, W, -13 + lid * .3); c.stroke();
  c.restore();
}
const EX = {
  smile: { eye: 'open', brow: 0, mouth: 'smile' }, happy: { eye: 'happy', brow: -3, mouth: 'open', blush: 1 }, focus: { eye: 'sharp', brow: 5, mouth: 'flat' }, shout: { eye: 'sharp', brow: 6, mouth: 'shout' },
  shock: { eye: 'shock', brow: -6, mouth: 'o' }, tired: { eye: 'tired', brow: -4, mouth: 'wavy', sweat: 1 }, wink: { eye: 'wink', brow: -2, mouth: 'open', blush: 1 }, sad: { eye: 'tired', brow: -7, mouth: 'frown' }, calm: { eye: 'open', brow: 1, mouth: 'flat' }, shy: { eye: 'open', brow: -4, mouth: 'wavy', blush: 2, look: 3 },
};
function acsDraw(c, ch, f) { // 명단 선수의 소품
  const a = ch.acs, k1 = ch.acc, at = (x, y, r, fn) => { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); fn(); c.restore(); }, star = (n, R, r) => { for (let i = 0; i < n * 2; i++) { const q = i / n * Math.PI - 1.57, d = i % 2 ? r : R; c.lineTo(Math.cos(q) * d, Math.sin(q) * d); } c.closePath(); };
  if (a == '안경' || a == '보안경') { c.strokeStyle = a == '안경' ? '#3d3350' : k1; c.lineWidth = a == '안경' ? 2.8 : 4; for (const k of [-1, 1]) { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); a == '안경' && hash(ch.id) % 2 ? c.roundRect(k * 23 + f - 17, -1, 34, 28, 7) : c.ellipse(k * 23 + f, 14, 17.5, 16, 0, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(-5.5 + f, 12); c.lineTo(5.5 + f, 12); c.stroke(); }
  else if (a == '고글') { c.beginPath(); c.roundRect(-34, -50, 68, 22, 10); inkFill(c, k1, 2.6); c.beginPath(); c.roundRect(-28, -46, 56, 13, 6); c.fillStyle = '#bfeaf6'; c.fill(); }
  else if (['헤드밴드', '수건', '머리띠'].includes(a)) { const y = a == '머리띠' ? -14 : 0, w = a == '머리띠' ? 7 : 12; c.beginPath(); c.moveTo(-57, -24 + y); c.bezierCurveTo(-30, -45 + y, 30, -45 + y, 57, -24 + y); c.lineTo(56, -24 + y + w); c.bezierCurveTo(30, -45 + y + w, -30, -45 + y + w, -56, -24 + y + w); c.closePath(); inkFill(c, a == '수건' ? '#fff' : k1, 2.4); }
  else if (a == '선원모자') { c.beginPath(); c.moveTo(-34, -58); c.quadraticCurveTo(0, -112, 34, -58); c.closePath(); inkFill(c, '#fff', 2.6); c.beginPath(); c.ellipse(0, -58, 40, 9, 0, 0, TAU); inkFill(c, k1, 2.6); }
  else if (['리본', '방울끈'].includes(a)) { for (const k of [-1, 1]) at(36 + k * 11, -52, k * .4, () => { c.ellipse(0, 0, 12, 7.5, 0, 0, TAU); inkFill(c, k1, 2.2); }); at(36, -52, 0, () => { c.arc(0, 0, a == '리본' ? 4.5 : 8, 0, TAU); inkFill(c, a == '리본' ? k1 : '#ffd23f', 2); }); }
  else if (a == '막대핀') for (const d of [0, 9]) at(-40, -20 + d, -.45, () => { c.roundRect(-11, -3, 22, 6, 3); inkFill(c, k1, 1.8); });
  else if (['별핀', '티아라핀', '나침반'].includes(a)) at(-37, -34, .2, () => { star(a == '나침반' ? 4 : 5, 12, 5); inkFill(c, a == '별핀' ? '#ffd23f' : k1, 2); });
  else if (['꽃핀', '해핀', '바람개비핀'].includes(a)) { const n = a == '꽃핀' ? 5 : a == '해핀' ? 8 : 4; for (let i = 0; i < n; i++) at(-37, -34, i / n * TAU, () => { c.ellipse(0, -7.5, 4.6, 6, a == '바람개비핀' ? .6 : 0, 0, TAU); inkFill(c, a == '해핀' ? '#ffb020' : a == '꽃핀' ? '#fff' : k1, 1.5); }); at(-37, -34, 0, () => { c.arc(0, 0, 4.5, 0, TAU); inkFill(c, a == '해핀' ? '#ff7b2e' : '#ffd23f', 1.4); }); }
  else if (['조개핀', '귤핀', '나뭇잎핀', '곰핀', '우산핀'].includes(a)) at(-37, -33, -.3, () => { const q = { 조개핀: '#ffd6e0', 귤핀: '#ff9a2e', 나뭇잎핀: '#6cb85a', 곰핀: '#9a6a44', 우산핀: k1 }[a]; if (a == '곰핀') { c.arc(-7, -7, 4, 0, TAU); c.arc(7, -7, 4, 0, TAU); inkFill(c, q, 1.8); c.beginPath(); c.arc(0, 0, 9.5, 0, TAU); } else if (a == '나뭇잎핀') { c.moveTo(-12, 4); c.quadraticCurveTo(-2, -14, 13, -5); c.quadraticCurveTo(4, 10, -12, 4); } else if (a == '귤핀') c.arc(0, 0, 9, 0, TAU); else { c.arc(0, 5, 12, Math.PI, TAU); c.closePath(); } inkFill(c, q, 2); });
  else if (a == '연필') at(50, -4, -.5, () => { c.roundRect(-16, -2.6, 32, 5.2, 2); inkFill(c, '#ffd23f', 1.8); });
  else if (a == '반창고') at(34 + f * .4, 32, -.35, () => { c.roundRect(-9, -4, 18, 8, 3.5); inkFill(c, '#ffd9a0', 1.4); });
  else if (a == '볼무늬') { c.strokeStyle = '#e8453c'; c.lineWidth = 2.6; for (const k of [-1, 1]) for (const d of [0, 5]) { c.beginPath(); c.moveTo(k * 40 + f, 24 + d); c.lineTo(k * 30 + f, 26 + d); c.stroke(); } }
  else if (a == '주근깨') { c.fillStyle = ch.skin[1]; for (const k of [-1, 1]) for (const [x, y] of [[-5, 0], [0, 3], [5, 0]]) { c.beginPath(); c.arc(k * 27 + x + f, 29 + y, 1.7, 0, TAU); c.fill(); } }
  else if (a == '눈물점') { c.fillStyle = '#4a2f3c'; c.beginPath(); c.arc(31 + f, 29, 2, 0, TAU); c.fill(); }
  else if (a == '귀걸이') for (const k of [-1, 1]) { c.beginPath(); c.arc(k * 50, 29, 4, 0, TAU); inkFill(c, k1, 1.6); }
  else if (a == '귀마개') for (const k of [-1, 1]) { c.beginPath(); c.arc(k * 55, 10, 13, 0, TAU); inkFill(c, '#fff', 2.6); }
  else if (a == '뻗친머리') { c.beginPath(); lock(c, 2, -68, -2, -96, 22, -98, 9); inkFill(c, ch.hair[0], 2.6); }
  else if (['목도리', '담요', '목걸이끈', '등산끈', '이름표'].includes(a)) { const big = a == '목도리' || a == '담요'; c.beginPath(); c.roundRect(-26, 57, 54, big ? 17 : 7, 8); inkFill(c, k1, 2.6); if (a == '목도리') { c.beginPath(); c.roundRect(10, 68, 14, 30, 5); inkFill(c, k1, 2.6); } }
}
function headFront(c, ch, { ex = 'smile', turn = .5, t = 0 } = {}) {
  const e = EX[ex] || EX.smile, h = ch.hair, f = turn * 9;
  // 귀
  c.beginPath(); c.ellipse(-49 + f * .5, 14, 8, 11, -.2, 0, TAU); inkFill(c, ch.skin[0], 2.6);
  const face = () => { c.beginPath(); c.moveTo(-50, -20); c.bezierCurveTo(-52, 14, -47, 30, -31 + f * .4, 43); c.bezierCurveTo(-18 + f * .5, 53, -8 + f, 57, 2 + f, 57); c.bezierCurveTo(14 + f, 56, 30 + f * .4, 46, 40, 36); c.bezierCurveTo(50, 24, 53, 8, 51, -20); c.bezierCurveTo(40, -66, -40, -66, -50, -20); c.closePath(); };
  face(); inkFill(c, ch.skin[0]);
  c.save(); face(); c.clip();
  c.save(); c.translate(3, 9); c.beginPath(); frontPath(c, ch.front || ch.style); c.fillStyle = ch.skin[1]; c.globalAlpha = .75; c.fill(); c.restore();
  const bl = e.blush || .55; for (const k of [-1, 1]) { const g = c.createRadialGradient(k * 31 + f, 27, 1, k * 31 + f, 27, 13); g.addColorStop(0, `rgba(255,95,95,${.42 * bl})`); g.addColorStop(1, 'rgba(255,95,95,0)'); c.fillStyle = g; c.fillRect(k * 31 + f - 14, 13, 28, 28); }
  if (bl > .9) { c.strokeStyle = 'rgba(230,70,80,.55)'; c.lineWidth = 1.8; for (const k of [-1, 1]) for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(k * 31 + f + d + 1.5, 24); c.lineTo(k * 31 + f + d - 1.5, 30); c.stroke(); } }
  c.restore();
  const sq = 1 - turn * .1;
  eye(c, -23 + f, 11, -1, ch, e, t); c.save(); c.translate(23 + f, 11); c.scale(sq, 1); eye(c, 0, 0, 1, ch, e, t); c.restore();
  // 코와 입
  c.fillStyle = ch.skin[1]; c.beginPath(); c.ellipse(1 + f * 1.45, 28, 2.2, 1.5, .4, 0, TAU); c.fill();
  c.save(); c.translate(f * 1.25, 40); c.strokeStyle = '#7a2f3c'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath();
  const m = e.mouth;
  if (m == 'smile') { c.moveTo(-7, -1); c.quadraticCurveTo(0, 5, 7, -1); c.stroke(); }
  else if (m == 'flat') { c.moveTo(-5, 1); c.quadraticCurveTo(0, -.5, 5, 1); c.stroke(); }
  else if (m == 'wavy') { c.moveTo(-7, 1); c.quadraticCurveTo(-3.5, -3, 0, 1); c.quadraticCurveTo(3.5, 4, 7, 0); c.stroke(); }
  else if (m == 'frown') { c.moveTo(-6, 3); c.quadraticCurveTo(0, -3, 6, 3); c.stroke(); }
  else { const w = m == 'o' ? 5 : m == 'shout' ? 11 : 10, d = m == 'o' ? 9 : m == 'shout' ? 13 : 11; if (m == 'o') c.ellipse(0, 3, w, d * .7, 0, 0, TAU); else { c.moveTo(-w, -3); c.quadraticCurveTo(0, -1, w, -3); c.bezierCurveTo(w, d * .8, -w, d * .8, -w, -3); } c.closePath(); c.fillStyle = '#8f2c3f'; c.fill(); c.save(); c.clip(); c.fillStyle = '#ff8b8b'; c.beginPath(); c.ellipse(0, d * .72, w * .8, 4.5, 0, 0, TAU); c.fill(); if (m != 'o') { c.fillStyle = '#fff'; c.fillRect(-w, -5, w * 2, 4.4); } c.restore(); c.stroke(); }
  c.restore();
  if (ch.id == 'naru') { c.save(); c.translate(34 + f * .4, 32); c.rotate(-.35); c.beginPath(); c.roundRect(-9, -4, 18, 8, 3.5); c.fillStyle = '#ffd9a0'; c.fill(); c.strokeStyle = '#d99b5a'; c.lineWidth = 1.4; c.stroke(); c.strokeRect(-3, -4, 6, 8); c.restore(); }
  // 앞머리
  c.beginPath(); frontPath(c, ch.front || ch.style); c.fillStyle = hairGrad(c, h, -40, 58); c.fill();
  c.save(); c.clip();
  c.globalAlpha = .5; c.fillStyle = h[1]; c.beginPath(); c.moveTo(-70, -80); c.bezierCurveTo(-50, -40, -52, 0, -60, 60); c.lineTo(-90, 60); c.lineTo(-90, -80); c.closePath(); c.fill();
  c.globalAlpha = .8; c.fillStyle = h[2]; c.beginPath(); c.moveTo(-42, -34); for (let i = 0; i <= 8; i++) { const a = -42 + i * 11; c.lineTo(a, -47 - Math.sin(i / 8 * Math.PI) * 9 + (i % 2 ? 4 : 0)); } for (let i = 8; i >= 0; i--) { const a = -42 + i * 11; c.lineTo(a, -36 - Math.sin(i / 8 * Math.PI) * 9 + (i % 2 ? 8 : -2)); } c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = h[1]; c.lineWidth = 2; c.lineCap = 'round'; const z = FRONT[ch.front || ch.style].z; for (let i = 1; i < z.length - 1; i++) if (z[i][1] < z[i - 1][1]) { c.beginPath(); c.moveTo(z[i][0], z[i][1]); c.quadraticCurveTo(z[i][0] * .9, z[i][1] - 10, z[i][0] * .72, z[i][1] - 22); c.stroke(); }
  c.beginPath(); frontPath(c, ch.front || ch.style); c.strokeStyle = OUT; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  // 눈썹은 머리 위로 비치게
  c.strokeStyle = h[1]; c.globalAlpha = .9; c.lineWidth = 3.4; const b = e.brow; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 13 + f, -15 + b * .8); c.quadraticCurveTo(k * 23 + f, -21 - b * .2, k * 33 + f, -16 - b * .7); c.stroke(); } c.globalAlpha = 1;
  // 소품
  if (ch.style == 'bob' && !ch.acs) { c.beginPath(); lock(c, 4, -68, 2 + Math.sin(t * 3) * 3, -98, 24 + Math.sin(t * 3) * 4, -96, 9); inkFill(c, h[0], 2.6); c.save(); c.translate(38, -18); c.rotate(.5); for (const d of [0, 8]) { c.beginPath(); c.roundRect(-10, d - 3, 20, 5, 2.5); inkFill(c, ch.rival ? '#fff' : '#ffe14d', 1.8); } c.restore(); }
  if (ch.style == 'long' && !ch.acs) { c.save(); c.translate(-40, -14); c.rotate(-.5); c.beginPath(); c.roundRect(-11, -4, 22, 8, 4); inkFill(c, ch.acc, 2); c.restore(); }
  if (ch.style == 'pony') { c.beginPath(); lock(c, 48, -20, 62, 14, 54, 58, 13); inkFill(c, hairGrad(c, h, -20, 58), 2.6); }
  if (ch.id == 'byeol' || ch.id == 'mirae') { c.strokeStyle = ch.id == 'mirae' ? '#2b2f55' : '#d9483f'; c.lineWidth = 3; for (const k of [-1, 1]) { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(k * 23 + f, 14, 17.5, 16.5, 0, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(-5.5 + f, 12); c.quadraticCurveTo(f, 9, 5.5 + f, 12); c.stroke(); }
  if (ch.style == 'wolf' && !ch.acs) { c.strokeStyle = ch.rival ? h[1] : '#5a8cf5'; c.lineWidth = 5; for (const [x, y] of [[-58, 38], [57, 34]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x * .95, y - 13); c.stroke(); } }
  if (ch.style == 'braid' && ch.id != 'garam' && !ch.acs) { c.save(); c.translate(36, -34); for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, -7, 5, 6.5, 0, 0, TAU); inkFill(c, '#fff', 1.6); } c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fillStyle = '#ffd23f'; c.fill(); c.restore(); }
  if (ch.id == 'noa') { c.beginPath(); c.arc(-50, 26, 4, 0, TAU); inkFill(c, '#79d3e8', 1.6); }
  if (ch.id == 'haram') { c.beginPath(); c.moveTo(-57, -22); c.bezierCurveTo(-54, -84, 54, -84, 57, -22); c.bezierCurveTo(34, -50, -34, -50, -57, -22); c.closePath(); inkFill(c, '#fff4d8', 2.6); c.save(); c.clip(); c.fillStyle = '#e8645a'; for (const [x, y] of [[-40, -48], [-20, -58], [2, -62], [24, -57], [43, -46], [-30, -68], [12, -74], [34, -68]]) { c.beginPath(); c.arc(x, y, 3.6, 0, TAU); c.fill(); } c.restore(); }
  if (ch.id == 'garam') { c.beginPath(); c.moveTo(-56, -26); c.bezierCurveTo(-30, -46, 30, -46, 56, -26); c.lineTo(55, -14); c.bezierCurveTo(30, -33, -30, -33, -55, -14); c.closePath(); inkFill(c, '#ff9a4a', 2.4); }
  if (ch.id == 'haesol') { c.save(); c.translate(-38, -36); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - 1.57, q = i % 2 ? 5 : 12; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); inkFill(c, '#ff6f9a', 2); c.restore(); }
  if (ch.acs) acsDraw(c, ch, f);
  if (e.sweat) { c.beginPath(); c.moveTo(48, -20); c.quadraticCurveTo(58, -4, 48, -2); c.quadraticCurveTo(39, -4, 48, -20); c.fillStyle = '#9fe0ff'; c.fill(); c.strokeStyle = '#3f8fc0'; c.lineWidth = 1.8; c.stroke(); }
}

// ───────── 몸과 동작 (발밑이 원점, 오른쪽을 본다) ─────────
function ik(ax, ay, bx, by, l1, l2, dir) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01; const m = l1 + l2 - .5; if (d > m) { bx = ax + dx / d * m; by = ay + dy / d * m; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(by - ay, bx - ax) + a * dir; return [ax + Math.cos(b) * l1, ay + Math.sin(b) * l1, bx, by]; }
// 반환: hip, chest, head 회전, 손 [먼, 가까운], 발 [먼, 가까운], y 도약, ball(손에 든 공 위치)
function pose(a, t, o = {}) {
  const s = Math.sin, br = s(t * 3) * 1.5, P = { hip: [0, -76], chest: [0, -126 + br], tilt: 0, hand: [[27, -72 + br], [-27, -72 + br]], foot: [[10, 0], [-10, 0]], y: 0, sway: 0 };
  if (a == 'run' || a == 'dribble') { const f = t * 11, k = 26; P.hip = [2, -74 + Math.abs(s(f)) * -5]; P.chest = [12, -122 + Math.abs(s(f)) * -5]; P.tilt = .07; P.sway = 1; P.foot = [[s(f) * k, Math.min(0, -Math.cos(f) * 17)], [s(f + Math.PI) * k, Math.min(0, -Math.cos(f + Math.PI) * 17)]]; P.hand = [[14 - s(f) * 26, -96 - s(f) * 8], [14 + s(f) * 26, -96 + s(f) * 8]];
    if (a == 'dribble') { const b = Math.abs(Math.cos(t * 7)); P.hand[1] = [40, -84 - b * 8]; P.ball = [44, -18 - b * 54]; } }
  else if (a == 'hold') { const b = Math.abs(Math.cos(t * 6)); P.hip = [-2, -66]; P.chest = [8, -114 + br]; P.foot = [[22, 0], [-20, 0]]; P.hand = [[34, -110], [36, -78 - b * 8]]; P.ball = [40, -18 - b * 48]; }
  else if (a == 'guard') { const f = s(t * 8) * 3; P.hip = [-4, -62]; P.chest = [6, -110 + f]; P.foot = [[26, 0], [-24, 0]]; P.hand = [[44, -128 + f * 2], [-14, -82 - f * 2]]; P.tilt = .05; }
  else if (a == 'shoot') { const k = clamp(t); const d = k < .35 ? ease(k / .35) : 1 - ease(clamp((k - .35) / .2)); P.hip = [0, -76 + d * 18]; P.chest = [0, -126 + d * 20]; const u = ease(clamp((k - .3) / .3)); P.hand = [[lerp(26, 62, u), lerp(-104, -166, u)], [lerp(30, k > .6 ? 66 : 54, u), lerp(-100, -174, u)]]; P.y = k > .4 ? s(clamp((k - .4) / .6) * Math.PI) * 46 : 0; if (P.y > 4) P.foot = [[8, 6], [-14, 10 - P.y * .16]]; if (k < .62) P.ball = [lerp(34, 64, u), lerp(-104, -196, u)]; }
  else if (a == 'layup' || a == 'dunk') { const k = clamp(t), H = a == 'dunk' ? 120 : 82; P.y = s(clamp(k * 1.05) * Math.PI) * H; P.hip = [0, -78]; P.chest = [10, -126]; P.foot = [[22, -26], [-26, 4]]; const u = ease(clamp(k / .4)); P.hand = [[lerp(20, 44, u), lerp(-100, -130, u)], [lerp(30, 68, u), lerp(-100, -170, u)]]; P.tilt = -.1; if (k < .5) P.ball = [lerp(38, 76, u), lerp(-104, -192, u)]; }
  else if (a == 'block') { const k = clamp(t); P.y = s(k * Math.PI) * 74; P.chest = [4, -128]; P.hand = [[72, -160], [58, -176]]; P.foot = [[14, -8], [-16, 2]]; P.tilt = -.12; }
  else if (a == 'pass') { const u = s(clamp(t) * Math.PI); P.chest = [6 + u * 6, -124]; P.hip = [2, -72]; P.hand = [[18 + u * 34, -112], [16 + u * 36, -108]]; P.foot = [[20, 0], [-16, 0]]; }
  else if (a == 'cheer') { const j = Math.abs(s(t * 7)); P.y = j * 20; P.hand = [[72, -160 + j * 8], [-72, -160 + j * 8]]; P.tilt = s(t * 7) * .05; P.foot = [[13, j * 4], [-13, j * 4]]; }
  else if (a == 'peace') { P.hand = [[28, -84], [-70, -152 + br]]; P.tilt = -.06; }
  else if (a == 'hips') { P.hand = [[24, -80], [-24, -80]]; }
  else if (a == 'down') { P.hip = [-8, -30]; P.chest = [2, -78 + br]; P.foot = [[34, 0], [16, 0]]; P.hand = [[30, -30], [-22, -6]]; P.tilt = .16; }
  else if (a == 'bend') { P.hip = [-8, -70]; P.chest = [12, -106 + br * 2]; P.hand = [[20, -46], [4, -46]]; P.tilt = .14; }
  else if (a == 'jump') { const k = (t * 1.5) % 1, d = k < .25 ? s(k / .25 * Math.PI) : 0; P.hip = [0, -76 + d * 20]; P.chest = [0, -126 + d * 24]; P.y = k > .2 ? s((k - .2) / .8 * Math.PI) * 78 : 0; P.hand = [[P.y > 8 ? 70 : 26, P.y > 8 ? -170 : -80], [P.y > 8 ? -60 : -24, P.y > 8 ? -120 : -76]]; }
  else if (a == 'slide') { const f = t * 8; P.hip = [0, -60]; P.chest = [4, -108]; const w = 22 + s(f) * 9; P.foot = [[w, Math.min(0, s(f) * 6)], [-w, Math.min(0, -s(f) * 6)]]; P.hand = [[46, -122], [-44, -118]]; }
  else if (a == 'spin') { P.hand = [[24, -84], [34, -150]]; P.ball = [36, -174]; }
  else if (a == 'sit') { P.hip = [0, -24]; P.chest = [-2, -74 + br]; P.foot = [[42, 0], [34, -2]]; P.hand = [[-22, -8], [30, -52]]; P.sit = 1; }
  return P;
}
const bar = (c, pts, w, col) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
function chibi(c, ch, anim, t, { ex = 'smile', turn = .6, clock = t, line = OUT, ball = false, spin = 0, flip = 1, who = null, yaw = null, key = null } = {}) {
  if (BD.draw(c, ch, anim, t, { ex, turn, clock, ball, spin, flip, who, yaw, key })) return; // 3D 몸(body3d.js)
  if (typeof PT == 'object' && (PT.late(c, ch, () => chibi(c, ch, anim, t, { ex, turn, clock, ball, spin, flip, yaw })) || PT.draw(c, ch, anim, t, { ex, turn, clock, ball, spin, flip, who, yaw }))) return; // 그림 부품이 있으면 그것으로(parts.js)
  if (typeof SD == 'object' && SD.draw(c, ch, anim, t, { ex, turn, clock, ball, spin, flip, who })) return; // 입체 캐릭터(sd.js)가 되면 여기서 끝난다
  const P = pose(anim, t), kit = ch.kit || HOME, S = ch.size;
  c.save(); c.scale(S, S); c.translate(0, -P.y);
  const [hx, hy] = P.hip, [cx, cy] = P.chest, H = [cx + 3, cy - 62], LE = 36, AR = P.hand[1][1] < cy - 20 || P.hand[0][1] < cy - 20 ? 33 : 27;
  c.save(); c.translate(...H); c.rotate(P.tilt); headBack(c, ch, clock, P.sway); c.restore();
  const arm = i => { const sh = [cx + (i ? -15 : 15), cy + 9], [jx, jy, x, y] = ik(sh[0], sh[1], P.hand[i][0], P.hand[i][1], AR, AR, P.hand[i][1] < cy ? (i ? 1 : -1) : (i ? 1 : 1)); bar(c, [...sh, jx, jy, x, y], 16, line); c.beginPath(); c.arc(x, y, 9.5, 0, TAU); c.fillStyle = line; c.fill(); bar(c, [...sh, jx, jy, x, y], 10.5, ch.skin[0]); c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fillStyle = ch.skin[0]; c.fill();
    const mx = lerp(sh[0], jx, .62), my = lerp(sh[1], jy, .62); c.lineCap = 'butt'; bar(c, [...sh, mx, my], 21, line); bar(c, [...sh, mx, my], 15.5, ch.tee); if (i) { const wx = lerp(x, jx, .28), wy = lerp(y, jy, .28); bar(c, [wx, wy, lerp(x, jx, .42), lerp(y, jy, .42)], 13, kit.trim); } };
  const legs = [0, 1].map(i => { const h = [hx + (i ? -8 : 8), hy + 2]; return [...h, ...ik(h[0], h[1], P.foot[i][0], P.foot[i][1] - 7, LE, LE, P.sit ? -1 : -1)]; });
  const leg = i => { const [x0, y0, kx, ky, x, y] = legs[i]; bar(c, [x0, y0, kx, ky, x, y], 20, line); bar(c, [x0, y0, kx, ky, x, y], 14.5, i ? ch.skin[0] : ch.skin[1]); const sx = lerp(kx, x, .35), sy = lerp(ky, y, .35); bar(c, [sx, sy, x, y], 15, '#fff'); bar(c, [sx, sy, lerp(kx, x, .45), lerp(ky, y, .45)], 15, kit.trim);
    c.save(); c.translate(x, y + 7); const up = P.foot[i][1] < -4 ? .35 : 0; c.rotate(up); c.beginPath(); c.moveTo(-11, -12); c.quadraticCurveTo(2, -16, 7, -11); c.quadraticCurveTo(21, -9, 21, 0); c.lineTo(-12, 0); c.closePath(); inkFill(c, ch.rival ? kit.trim : ch.acc == '#ffffff' ? '#bfeef0' : ch.acc, 2.8); c.fillStyle = '#fff'; c.fillRect(-11, -3.5, 31, 3.5); c.restore(); };
  arm(0); leg(0);
  const pants = (i, w, col) => { const [x0, y0, kx, ky] = legs[i]; bar(c, [x0, y0, lerp(x0, kx, .62), lerp(y0, ky, .62)], w, col); };
  pants(0, 30, line); pants(0, 24.5, kit.shorts); leg(1); pants(1, 30, line); pants(1, 24.5, kit.shorts); { const [x0, y0, kx, ky] = legs[1]; bar(c, [x0 - 7, y0, lerp(x0, kx, .66) - 7, lerp(y0, ky, .66)], 4.5, kit.trim); }
  // 상의
  c.beginPath(); c.moveTo(cx - 15, cy - 3); c.quadraticCurveTo(cx - 20, cy + 14, hx - 19, hy + 5); c.quadraticCurveTo(hx, hy + 11, hx + 19, hy + 5); c.quadraticCurveTo(cx + 20, cy + 14, cx + 15, cy - 3); c.closePath(); inkFill(c, kit.main);
  c.beginPath(); c.moveTo(cx - 9, cy - 4); c.quadraticCurveTo(cx + 1, cy + 10, cx + 11, cy - 4); c.strokeStyle = kit.trim; c.lineWidth = 4; c.fillStyle = ch.tee; c.fill(); c.stroke();
  c.save(); c.translate((cx + hx) / 2 + 2, (cy + hy) / 2 + 5); c.rotate(Math.atan2(cx - hx, hy - cy)); c.font = '900 22px "Gothic A1",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = kit.num; c.scale(flip, 1); c.fillText(ch.no, 0, 3); c.restore();
  if (ball && P.ball && P.ball[1] > -100) drawBall(c, P.ball[0], P.ball[1], 17, spin);
  const up = P.hand[1][1] < cy - 20; if (!up) arm(1);
  c.save(); c.translate(...H); c.rotate(P.tilt); headFront(c, ch, { ex, turn, t: clock }); c.restore();
  if (ball && P.ball && P.ball[1] <= -100) drawBall(c, P.ball[0], P.ball[1], 17, spin);
  if (up) arm(1);
  c.restore();
}
function bust(c, ch, ex, t) { // 가슴 위 초상: 머리 중심이 원점
  const A = artOf(ch, 'bust', ex); if (A) { const k = Math.min(284 / A.h, 284 / A.w), w = A.w * k, h = A.h * k, y = Math.sin(t * 1.8) * 1.2; return c.drawImage(A.im, -w / 2, 176 - h + y, w, h); }
  if (typeof PT == 'object' && PT.late(c, ch, () => bust(c, ch, ex, t))) return;
  if (typeof SD == 'object') { c.save(); c.beginPath(); c.rect(-300, -300, 600, 476); c.clip(); const ok = BD.head(c, ch, { ex, t, px: 80, dy: 10, top: 106 }) || PT.head(c, ch, { ex, t, px: 80, dy: 10, top: 106 }) || SD.head(c, ch, { ex, turn: .35, t, px: 88, dy: -2 }); c.restore(); if (ok) return; }
  const kit = ch.kit || HOME, b = Math.sin(t * 1.8) * 1.6; c.save(); c.translate(0, b); headBack(c, ch, t, 0); c.restore();
  c.save(); c.translate(1, 0); c.scale(.86, 1); c.translate(-1, 0);
  c.beginPath(); c.moveTo(-13, 40); c.lineTo(-13, 70); c.lineTo(15, 70); c.lineTo(15, 40); c.closePath(); inkFill(c, ch.skin[1]);
  c.beginPath(); c.moveTo(-15, 62); c.bezierCurveTo(-40, 68, -62, 74, -68, 108); c.lineTo(-74, 190); c.lineTo(76, 190); c.lineTo(70, 108); c.bezierCurveTo(64, 74, 42, 68, 17, 62); c.quadraticCurveTo(1, 84, -15, 62); c.closePath(); inkFill(c, ch.tee == '#ffffff' ? '#f1f5fb' : ch.tee);
  c.beginPath(); c.moveTo(-28, 67); c.quadraticCurveTo(-46, 100, -52, 190); c.lineTo(54, 190); c.quadraticCurveTo(48, 100, 30, 67); c.lineTo(22, 65); c.quadraticCurveTo(1, 104, -20, 65); c.closePath(); inkFill(c, kit.main);
  c.beginPath(); c.moveTo(-22, 67); c.quadraticCurveTo(1, 106, 24, 67); c.strokeStyle = kit.trim; c.lineWidth = 6; c.stroke();
  c.font = '900 46px "Gothic A1",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = kit.num; c.fillText(ch.no, 1, 138);
  c.beginPath(); c.moveTo(-60, 78); c.bezierCurveTo(-30, 62, 34, 62, 64, 80); c.bezierCurveTo(40, 92, -30, 96, -60, 78); c.fillStyle = 'rgba(50,20,70,.2)'; c.fill(); c.restore();
  c.save(); c.translate(0, b); headFront(c, ch, { ex, turn: .35, t }); c.restore();
}

// ───────── 공·골대 ─────────
function drawBall(c, x, y, r, a = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#ff7b2e'; c.fill(); c.save(); c.clip(); c.fillStyle = '#ffad5c'; c.beginPath(); c.arc(-r * .3, -r * .35, r * .7, 0, TAU); c.fill();
  c.strokeStyle = '#5a2320'; c.lineWidth = r * .13; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.moveTo(-r * .72, -r); c.quadraticCurveTo(-r * .1, 0, -r * .72, r); c.moveTo(r * .72, -r); c.quadraticCurveTo(r * .1, 0, r * .72, r); c.stroke(); c.restore();
  c.strokeStyle = OUT; c.lineWidth = r * .16; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.restore();
}
const RIM = { x: 318, h: 262, z: .42 };
function hoopBack(c, gy, col = '#ff5a4f') {
  if (typeof XA == 'object' && XA.hoop(c, gy, 0)) return;
  const y = gy - RIM.h; c.save(); c.lineJoin = 'round';
  bar(c, [452, gy + 8, 452, y - 20, 392, y - 46], 20, OUT); bar(c, [452, gy + 8, 452, y - 20, 392, y - 46], 14, '#5667c4');
  c.beginPath(); c.moveTo(352, y - 118); c.lineTo(394, y - 104); c.lineTo(394, y + 16); c.lineTo(352, y + 26); c.closePath(); inkFill(c, '#f7fbff', 4); c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(360, y - 48); c.lineTo(384, y - 44); c.lineTo(384, y - 2); c.lineTo(360, y + 3); c.closePath(); c.stroke();
  bar(c, [352, y + 2, RIM.x + 26, y + 2], 7, OUT);
  c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.ellipse(RIM.x, y, 30, 8, 0, Math.PI, TAU); c.stroke(); c.strokeStyle = col; c.lineWidth = 4.5; c.beginPath(); c.ellipse(RIM.x, y, 30, 8, 0, Math.PI, TAU); c.stroke(); c.restore();
}
function hoopFront(c, gy, shake = 0, col = '#ff5a4f') {
  if (typeof XA == 'object' && XA.hoop(c, gy, 1, shake)) return;
  const y = gy - RIM.h, X = RIM.x, w = Math.sin(shake * 18) * shake * 9; c.save(); c.strokeStyle = '#ffffffee'; c.lineWidth = 2.6;
  for (let i = 0; i <= 5; i++) { const a = X - 29 + i * 11.6, b = X - 17 + i * 6.8 + w; c.beginPath(); c.moveTo(a, y + 5); c.quadraticCurveTo(lerp(a, b, .4), y + 24, b, y + 48 + shake * 10); c.stroke(); }
  for (const k of [.35, .68, 1]) { c.beginPath(); c.ellipse(X + w * k, y + 5 + 42 * k, 29 - 12 * k, 5, 0, 0, Math.PI); c.stroke(); }
  c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.ellipse(X, y, 30, 8, 0, 0, Math.PI); c.stroke(); c.strokeStyle = col; c.lineWidth = 4.5; c.stroke(); c.restore();
}

// ───────── 배경 (월드 좌표 -1200..1200 × -760..240) ─────────
const BGW = 2400, BGH = 1000, BGX = -1200, BGY = -760;
function rng(s) { return () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296); }
function cloud(c, x, y, s, col, sh) { for (const [q, d] of [[sh, 7], [col, 0]]) { c.fillStyle = q; c.beginPath(); for (const [a, b, r] of [[-70, 0, 34], [-30, -22, 46], [24, -30, 54], [72, -4, 38], [110, 6, 24], [-104, 8, 20]]) { c.moveTo(x + a * s + r * s, y + (b + d) * s); c.arc(x + a * s, y + (b + d) * s, r * s, 0, TAU); } c.rect(x - 110 * s, y + d * s, 224 * s, 28 * s); c.fill(); } }
function skyline(c, base, seed, col, win, hMin, hMax, wMin = 60) { const r = rng(seed); let x = BGX; while (x < 1200) { const w = wMin + r() * 90, h = hMin + r() * (hMax - hMin); c.fillStyle = col; c.fillRect(x, base - h, w + 1, h); if (r() < .3) c.fillRect(x + w * .4, base - h - 26, 5, 26); if (r() < .25) c.fillRect(x + w * .2, base - h - 14, w * .5, 14); c.fillStyle = win; for (let yy = base - h + 12; yy < base - 10; yy += 20) for (let xx = x + 9; xx < x + w - 12; xx += 17) if (r() < .5) c.fillRect(xx, yy, 8, 10); x += w + (r() < .25 ? 14 : 0); } }
const SKY = { sunny: ['#37a7e8', '#8fd9f2', '#e9f8f2'], windy: ['#4bb6d8', '#a5e2e2', '#f3f6dc'], rainy: ['#66779f', '#93a4c0', '#c5ccd8'], sunset: ['#5a62c9', '#ff8f7a', '#ffd98a'] };
function court(c, y0, y1, col, line, key) { // 옆에서 본 반코트
  if (col) { c.fillStyle = col; c.fillRect(BGX, y0, BGW, y1 - y0); }
  c.save(); c.beginPath(); c.rect(BGX, y0, BGW, y1 - y0); c.clip(); const Y = z => -34 + z * 116; c.lineWidth = 6; c.strokeStyle = line;
  c.fillStyle = key; c.beginPath(); c.moveTo(150, Y(.16)); c.lineTo(400, Y(.16)); c.lineTo(430, Y(.78)); c.lineTo(140, Y(.78)); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(146, Y(.47), 62, 37, 0, 0, TAU); c.stroke();
  c.beginPath(); c.moveTo(395, Y(-.12)); c.lineTo(250, Y(-.12)); c.bezierCurveTo(-60, Y(-.1), -60, Y(1.12), 250, Y(1.14)); c.lineTo(446, Y(1.14)); c.stroke();
  c.beginPath(); c.moveTo(388, Y(-.26)); c.lineTo(456, Y(1.4)); c.moveTo(-560, Y(-.26)); c.lineTo(392, Y(-.26)); c.stroke(); c.restore();
}
function crowd(c, y, rows, seed, cols, dim) { const r = rng(seed); for (let j = 0; j < rows; j++) { const yy = y + j * 44; for (let x = BGX + (j % 2) * 22; x < 1200; x += 44) { if (r() < .12) continue; const k = cols[r() * cols.length | 0], hh = ['#3a2a3c', '#6b4632', '#8a7fa8', '#c98d55', '#2c3b55', '#d57f8f'][r() * 6 | 0], up = r() < .3; c.fillStyle = k; c.beginPath(); c.roundRect(x - 15, yy + 12, 30, 40, 9); c.fill(); if (up) { c.strokeStyle = '#f6cdb4'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 13, yy + 18); c.lineTo(x - 20, yy - 14); c.moveTo(x + 13, yy + 18); c.lineTo(x + 20, yy - 14); c.stroke(); } c.fillStyle = '#f6cdb4'; c.beginPath(); c.arc(x, yy, 14, 0, TAU); c.fill(); c.fillStyle = hh; c.beginPath(); c.arc(x, yy - 3, 15.5, Math.PI * .95, TAU * 1.02); c.fill(); if (r() < .4) { c.beginPath(); c.arc(x - 14, yy + 3, 7, 0, TAU); c.fill(); } } if (dim) { c.fillStyle = dim; c.fillRect(BGX, yy - 24, BGW, 80); } } }
function paintBG(kind, mode) {
  const cv = document.createElement('canvas'), q = 1.2; cv.width = BGW * q; cv.height = BGH * q; const c = cv.getContext('2d'); c.scale(q, q); c.translate(-BGX, -BGY); const grad = (a, y0, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); a.forEach((k, i) => g.addColorStop(i / (a.length - 1), k)); return g; };
  if (kind == 'roof') {
    const S = SKY[mode], rain = mode == 'rainy', dusk = mode == 'sunset'; c.fillStyle = grad(S, BGY, -190); c.fillRect(BGX, BGY, BGW, 700);
    if (!rain) { c.fillStyle = dusk ? '#fff0b5' : '#fffbe0'; c.beginPath(); c.arc(dusk ? 250 : -420, dusk ? -330 : -560, dusk ? 74 : 46, 0, TAU); c.fill(); c.globalAlpha = .25; c.beginPath(); c.arc(dusk ? 250 : -420, dusk ? -330 : -560, dusk ? 116 : 78, 0, TAU); c.fill(); c.globalAlpha = 1; }
    const cc = rain ? ['#aeb9cc', '#8797b2'] : dusk ? ['#ffd3bd', '#e98a94'] : ['#ffffff', '#c5e6f2']; cloud(c, -560, -470, 1.15, ...cc); cloud(c, 60, -560, .9, ...cc); cloud(c, 640, -450, 1.3, ...cc); cloud(c, -120, -400, .6, ...cc); cloud(c, 980, -600, .8, ...cc); cloud(c, -1000, -560, 1, ...cc);
    skyline(c, -120, 5, rain ? '#7f8dab' : dusk ? '#c0688e' : '#86c5dc', '#ffffff22', 60, 210); skyline(c, -110, 23, rain ? '#62708f' : dusk ? '#7c4a8c' : '#4f9cc0', dusk ? '#ffe39a' : '#ffffff40', 30, 140, 80);
    // 난간과 철망
    c.strokeStyle = rain ? '#8fa0b8' : dusk ? '#ffd9c2' : '#e6f6fa'; c.lineWidth = 2; c.globalAlpha = .6; for (let x = BGX; x < 1300; x += 22) { c.beginPath(); c.moveTo(x, -300); c.lineTo(x + 170, -120); c.moveTo(x + 170, -300); c.lineTo(x, -120); c.stroke(); } c.globalAlpha = 1;
    for (let x = BGX + 40; x < 1200; x += 210) { c.fillStyle = '#4a63b8'; c.fillRect(x, -312, 9, 200); } c.fillStyle = '#4a63b8'; c.fillRect(BGX, -312, BGW, 10);
    c.fillStyle = dusk ? '#e8a48e' : rain ? '#97a0b0' : '#f1e3cf'; c.fillRect(BGX, -128, BGW, 40); c.fillStyle = dusk ? '#ffd0b0' : rain ? '#b3bbc8' : '#fff6e6'; c.fillRect(BGX, -134, BGW, 11);
    court(c, -90, 240, dusk ? '#c96a63' : rain ? '#4f6f86' : '#2fa39a', dusk ? '#fff0dc' : '#f4fffb', dusk ? '#e98a5c' : rain ? '#6b87a0' : '#f0a24a');
    // 계단실
    c.fillStyle = dusk ? '#f3c0a0' : rain ? '#a6aebb' : '#fff3df'; c.fillRect(-900, -390, 300, 306); c.fillStyle = dusk ? '#cf8a86' : rain ? '#828da0' : '#e3cdb0'; c.fillRect(-620, -390, 40, 306); c.fillStyle = '#ff6f61'; c.fillRect(-920, -404, 356, 22); c.fillStyle = '#2f5a78'; c.fillRect(-790, -250, 96, 166); c.fillStyle = '#8fd0dd'; c.fillRect(-774, -232, 64, 52); c.fillStyle = '#ffe14d'; c.beginPath(); c.arc(-706, -164, 6, 0, TAU); c.fill();
    c.font = '900 27px "Gothic A1",sans-serif'; c.fillStyle = '#2f49d1'; c.textAlign = 'center'; c.fillText('달마루고 농구부', -748, -300); c.font = '600 17px "Gothic A1",sans-serif'; c.fillStyle = '#5a5470'; c.fillText('뛰어다녀도 됨 (감독 허락함)', -748, -272);
    // 물탱크
    for (const x of [560, 700]) { c.fillStyle = '#6a7391'; c.fillRect(x, -150, 12, 70); } c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(536, -330, 200, 186, 22); c.fill(); c.fillStyle = '#f0b52c'; c.beginPath(); c.roundRect(676, -330, 60, 186, 22); c.fill(); c.fillStyle = '#ffe88c'; c.fillRect(552, -286, 168, 8); c.fillRect(552, -206, 168, 8); c.beginPath(); c.roundRect(596, -352, 80, 24, 8); c.fillStyle = '#e8a920'; c.fill();
    // 화분, 고양이
    for (const [x, k] of [[-520, '#3b9c57'], [-468, '#57b56a']]) { c.fillStyle = k; for (const a of [-.7, -.25, .25, .7]) { c.beginPath(); c.ellipse(x + a * 24, -112, 8, 24, a, 0, TAU); c.fill(); } c.fillStyle = '#d9694c'; c.fillRect(x - 17, -98, 34, 24); }
    c.fillStyle = '#3a3142'; c.beginPath(); c.ellipse(840, -148, 24, 17, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(818, -164, 13, 0, TAU); c.fill(); c.beginPath(); c.moveTo(807, -170); c.lineTo(808, -186); c.lineTo(818, -176); c.lineTo(828, -186); c.lineTo(830, -170); c.fill(); c.strokeStyle = '#3a3142'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(862, -146); c.quadraticCurveTo(888, -148, 884, -122); c.stroke(); c.fillStyle = '#ffe14d'; c.fillRect(811, -167, 4, 5); c.fillRect(820, -167, 4, 5);
    if (rain) { c.fillStyle = '#a9c4d855'; for (const [x, y, w] of [[-300, 40, 110], [180, 90, 150], [-700, 80, 120], [620, 30, 100]]) { c.beginPath(); c.ellipse(x, y, w, 15, 0, 0, TAU); c.fill(); } }
  } else if (kind == 'river') {
    c.fillStyle = grad(['#2f9fe0', '#90dcf2', '#f2fbe8'], BGY, -260); c.fillRect(BGX, BGY, BGW, 600); cloud(c, -500, -520, 1.3, '#fff', '#c5e6f2'); cloud(c, 420, -580, 1, '#fff', '#c5e6f2'); skyline(c, -300, 9, '#7cc0d6', '#ffffff33', 40, 170);
    c.fillStyle = '#3aa7d6'; c.fillRect(BGX, -302, BGW, 60); c.fillStyle = '#8fdcf0'; for (let i = 0; i < 60; i++) c.fillRect(BGX + i * 41, -292 + (i * 37 % 44), 24, 3); c.strokeStyle = '#ff7a59'; c.lineWidth = 9; c.beginPath(); for (let x = -1200; x < 1200; x += 300) { c.moveTo(x, -330); c.quadraticCurveTo(x + 150, -430, x + 300, -330); } c.stroke(); c.fillStyle = '#e8603f'; c.fillRect(BGX, -336, BGW, 12); for (let x = -1200; x < 1200; x += 300) c.fillRect(x - 8, -340, 16, 60);
    c.fillStyle = '#58b368'; c.fillRect(BGX, -244, BGW, 160); crowd(c, -206, 2, 3, ['#ff8f6b', '#5aa0e6', '#ffd45c', '#ffffff', '#9f7fe0']); c.fillStyle = '#fff'; c.fillRect(BGX, -118, BGW, 34); c.font = '900 24px "Gothic A1",sans-serif'; c.fillStyle = '#1f9d74'; for (let x = -1080; x < 1200; x += 420) c.fillText('달려라 달마루 · 강변 구장', x, -93); court(c, -84, 240, '#e2784f', '#fff7ea', '#3c7fc4');
  } else if (kind == 'beach') {
    c.fillStyle = grad(['#1f9bea', '#7fd6f5', '#eafcf4'], BGY, -260); c.fillRect(BGX, BGY, BGW, 600); cloud(c, -620, -480, 1.4, '#fff', '#c5e6f2'); cloud(c, 260, -560, 1.1, '#fff', '#c5e6f2'); cloud(c, 900, -440, .9, '#fff', '#c5e6f2');
    c.fillStyle = '#4bb39a'; c.beginPath(); c.moveTo(-1200, -290); c.quadraticCurveTo(-950, -420, -640, -290); c.fill(); c.fillStyle = grad(['#1787cf', '#45c8dc'], -296, -120); c.fillRect(BGX, -296, BGW, 190); c.fillStyle = '#c9f5f5'; for (let i = 0; i < 90; i++) c.fillRect(BGX + (i * 317) % 2400, -286 + (i * 53) % 150, 30 + i % 4 * 12, 3);
    c.fillStyle = '#ffe7ae'; c.fillRect(BGX, -118, BGW, 380); c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.moveTo(BGX, -118); for (let x = BGX; x < 1200; x += 120) c.quadraticCurveTo(x + 60, -134, x + 120, -118); c.stroke();
    for (const [x, k] of [[-640, '#ff5a4f'], [660, '#2f49d1']]) { bar(c, [x, -60, x + 14, -260], 9, '#fff'); c.fillStyle = k; c.beginPath(); c.moveTo(x - 120, -240); c.quadraticCurveTo(x + 14, -372, x + 148, -240); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 40, -240); c.quadraticCurveTo(x + 14, -372, x + 60, -240); c.closePath(); c.fill(); } c.save(); c.globalAlpha = .9; court(c, -70, 240, '#f7cf86', '#ffffff', '#f2b765'); c.restore();
  } else if (kind == 'snow') {
    c.fillStyle = grad(['#5b7fc7', '#a9c6ea', '#fbe4e6'], BGY, -260); c.fillRect(BGX, BGY, BGW, 600); for (const [q, y0, a] of [['#8fa9d6', -250, 330], ['#b9cbe8', -220, 230]]) { c.fillStyle = q; c.beginPath(); c.moveTo(BGX, y0); for (let i = 0; i <= 12; i++) c.lineTo(BGX + i * 200, y0 - (i % 2 ? a : a * .35) * (.7 + (i * 37 % 10) / 22)); c.lineTo(1200, y0); c.fill(); c.fillStyle = '#ffffffcc'; for (let i = 1; i <= 12; i += 2) { const x = BGX + i * 200, y = y0 - a * (.7 + (i * 37 % 10) / 22); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 52, y + 62); c.lineTo(x - 16, y + 46); c.lineTo(x + 10, y + 70); c.lineTo(x + 54, y + 60); c.fill(); } }
    c.fillStyle = '#eaf2fb'; c.fillRect(BGX, -232, BGW, 160); for (let i = 0; i < 26; i++) { const x = BGX + i * 97 + (i * 53 % 40), h = 90 + i * 31 % 70; for (const k of [0, 1, 2]) { c.fillStyle = k ? '#3f7d78' : '#356a6b'; c.beginPath(); c.moveTo(x, -190 - h + k * h * .28); c.lineTo(x + 36 + k * 9, -150 - h * .45 + k * h * .28); c.lineTo(x - 36 - k * 9, -150 - h * .45 + k * h * .28); c.fill(); } c.fillStyle = '#ffffffd0'; c.beginPath(); c.moveTo(x, -190 - h); c.lineTo(x + 18, -170 - h * .7); c.lineTo(x - 18, -170 - h * .7); c.fill(); }
    c.fillStyle = '#8a5a3c'; c.fillRect(-860, -290, 250, 170); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-900, -286); c.lineTo(-735, -390); c.lineTo(-570, -286); c.fill(); c.fillStyle = '#ffd77a'; c.fillRect(-820, -240, 56, 50); c.fillRect(-700, -240, 56, 50); court(c, -96, 240, '#dfeaf7', '#5f8fd0', '#c4d9f2');
  } else if (kind == 'plaza') {
    c.fillStyle = grad(['#171a4a', '#3d2f86', '#b0559c'], BGY, -200); c.fillRect(BGX, BGY, BGW, 700); const r = rng(4); c.fillStyle = '#fff'; for (let i = 0; i < 120; i++) c.fillRect(BGX + r() * BGW, BGY + r() * 330, 3, 3); skyline(c, -180, 31, '#2c2566', '#ffd77a', 160, 420, 90); skyline(c, -170, 12, '#1d1a4d', '#7fe0ff', 80, 250, 100);
    for (const y of [-470, -400]) { c.strokeStyle = '#0f1238'; c.lineWidth = 3; for (let x = -1200; x < 1200; x += 240) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 120, y + 60, x + 240, y); c.stroke(); for (let k = .1; k < 1; k += .2) { const px = x + 240 * k, py = y + 60 * 2 * k * (1 - k) * 1; c.fillStyle = ['#ffd45c', '#ff7f9f', '#7fe0ff'][Math.round(k * 5) % 3]; c.beginPath(); c.arc(px, py + 8, 7, 0, TAU); c.fill(); } } }
    c.fillStyle = '#241f58'; c.fillRect(BGX, -230, BGW, 150); crowd(c, -214, 3, 8, ['#ff5a6e', '#4d5ee0', '#ffd45c', '#e9e6ff', '#3fc7b0'], '#1a184533'); c.fillStyle = '#ff5a6e'; c.fillRect(BGX, -112, BGW, 32); c.font = '900 24px "Gothic A1",sans-serif'; c.fillStyle = '#fff'; for (let x = -1080; x < 1200; x += 420) c.fillText('시청 광장 특설 코트', x, -88); court(c, -80, 240, '#3a3f9c', '#ffe9a8', '#ff6b81');
  } else {
    c.fillStyle = grad(['#1b1030', '#3a1f5c', '#5b2f7a'], BGY, -100); c.fillRect(BGX, BGY, BGW, 700); c.strokeStyle = '#7a4fa8'; c.lineWidth = 8; for (let x = -1300; x < 1300; x += 170) { c.beginPath(); c.moveTo(x, -760); c.lineTo(x + 85, -660); c.lineTo(x + 170, -760); c.stroke(); } c.fillStyle = '#7a4fa8'; c.fillRect(BGX, -664, BGW, 9);
    for (const x of [-700, -230, 240, 710]) { const g = c.createLinearGradient(0, -650, 0, -90); g.addColorStop(0, 'rgba(255,240,190,.55)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 22, -650); c.lineTo(x + 22, -650); c.lineTo(x + 210, -80); c.lineTo(x - 210, -80); c.fill(); c.fillStyle = '#fff6cf'; c.fillRect(x - 28, -656, 56, 14); }
    for (const [x, k, s] of [[-900, '#2f49d1', '달마루'], [-480, '#8b46d8', '세련여고'], [420, '#8b46d8', '우승은 우리 것'], [860, '#2f49d1', '옥상에서 왔다']]) { c.fillStyle = k; c.fillRect(x - 130, -560, 260, 74); c.fillStyle = '#fff'; c.font = '900 38px "Gothic A1",sans-serif'; c.textAlign = 'center'; c.fillText(s, x, -510); }
    c.textAlign = 'start'; crowd(c, -420, 7, 77, ['#8b46d8', '#e9e0ff', '#2f49d1', '#ffd45c', '#ff7f9f'], '#24123f2e'); c.fillStyle = '#ffd23f'; c.fillRect(BGX, -112, BGW, 32); c.font = '900 24px "Gothic A1",sans-serif'; c.fillStyle = '#3a1f5c'; for (let x = -1080; x < 1200; x += 420) c.fillText('전국 고교 농구대회', x, -88); court(c, -80, 240, '#e3a868', '#fff', '#8b46d8');
  }
  cv.top = kind == 'roof' ? SKY[mode][0] : { beach: '#1f9bea', snow: '#5b7fc7', river: '#2f9fe0', plaza: '#171a4a', arena: '#1b1030' }[kind];
  return cv;
}
