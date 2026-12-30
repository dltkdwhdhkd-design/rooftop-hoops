// 옥상 농구부 — 몸 밖의 그림(배경, 관중, 골대, 소품, 아이콘, 장면, 카드). art/x에 그림이 있으면 쓰고 없으면 코드로 그린 옛 그림을 쓴다.
// 무엇이 있는지는 tools/add_art.py가 art/x/list.js에 적는다. 없는 그림은 부르지 않는다.
const XA = (() => {
  const L = window.EXTRA || {}, IM = {}, has = n => !!L[n], url = n => `art/x/${n}.webp`;
  const im = n => { if (!has(n)) return null; let q = IM[n]; if (!q) { q = IM[n] = { im: new Image() }; q.p = new Promise(r => { q.im.onload = () => { q.ok = 1; r(q.im); }; q.im.onerror = () => r(null); }); q.im.src = url(n); } return q.ok ? q.im : null; };
  const get = n => has(n) ? (im(n), IM[n].p) : Promise.resolve(null);
  const ic = (sheet, i, cls = 'xi') => i >= 0 && has(`${sheet}_${i}`) ? `<img class="${cls}" src="${url(`${sheet}_${i}`)}" alt="">` : '';
  // 배경: 새 그림은 가로 -768~768, 세로 -760~264를 차지한다. 그 바깥은 좌우를 뒤집어 잇는다
  const bgName = (k, m) => [`bg_${k}_${m}`, `bg_${k}`, k == 'roof' && 'bg_roof_sunny'].find(n => n && has(n));
  const LINE = { roof: ['#f4fffb', '#f0a24a'], sunset: ['#fff0dc', '#ff9a5c'], rainy: ['#e8f2fa', '#7f9bb4'], night: ['#cfd9ff', '#4a5cc0'], river: ['#fff7ea', '#3c7fc4'], beach: ['#fffaf0', '#f2a64a'], snow: ['#5f8fd0', '#a9c6ee'], plaza: ['#ffe9a8', '#ff6b81'], arena: ['#ffffff', '#8b46d8'] };
  function back(k, m, old) { const n = bgName(k, m); if (!n) return old; const q = document.createElement('canvas'), s = 1.2; q.width = BGW * s; q.height = BGH * s; q.top = old.top; q.getContext('2d').drawImage(old, 0, 0, q.width, q.height); get(n).then(im => { if (!im) return; const c = q.getContext('2d'); c.imageSmoothingQuality = 'high'; c.setTransform(s, 0, 0, s, -BGX * s, -BGY * s); for (const i of [-1, 1, 0]) { c.save(); c.translate(i * 1536, 0); if (i) c.scale(-1, 1); c.drawImage(im, -768.5, -760, 1537, 1024); c.restore(); } const [ln, key] = LINE[m] || LINE[k]; c.globalAlpha = .82; court(c, -90, 264, null, ln, key); q.art = k; try { const d = c.getImageData(4, 2, 1, 1).data; q.top = `rgb(${d[0]},${d[1]},${d[2]})`; } catch { } }); return q; }
  // 관중: 한 장의 위 절반은 앉아 있는 모습, 아래 절반은 환호하는 모습. 새 배경 위에만 놓는다
  const CROWD = { river: ['crowd_day', 560, -108], plaza: ['crowd_night', 560, -100], arena: ['crowd_arena', 780, -100] };
  function crowdOn(c, B, hot, t) { const q = B?.art && CROWD[B.art], a = q && im(q[0] + '_0'), b = q && im(q[0] + '_1'); if (!a || !b) return; const w = q[1], h = w * a.height / a.width, up = Math.abs(Math.sin(t * 7)) * 9 * hot, dr = (i, k) => { for (let j = -1; j < 2; j++) { c.save(); c.translate(j * w, q[2] - up + 6 * hot); if (j) c.scale(-1, 1); c.drawImage(i, -w / 2 - .5, -h, w + 1, h); c.restore(); } }; hot > .4 ? dr(b) : dr(a); }
  // 골대: 안내 그림의 부품 자리를 게임 좌표로 되돌린다 [x, y, 너비, 높이](림 가운데가 원점)
  const HOOP = { stand: [31, -121, 111, 393], rim: [-34, -12, 68, 14], net: [-34, -3, 68, 66] };
  function hoop(c, gy, front, shake = 0) { const y = gy - RIM.h, p = n => im('hoop_' + n); if (!p('stand') || !p('rim') || !p('net')) return false; const d = (n, sk = 0, st = 1) => { const b = HOOP[n]; c.save(); c.translate(RIM.x, y); if (sk) c.transform(1, 0, sk, st, 0, 0); c.drawImage(p(n), ...b); c.restore(); }; if (front) d('net', Math.sin(shake * 18) * shake * .22, 1 + shake * .16); else { d('stand'); d('rim'); } return true; }
  // 코트 소품: [이름, x, z, 높이]
  const PROP = { roof: [['rack', -455, -.42, 104], ['bench', -300, -.42, 58], ['cat', 455, -.4, 58]], beach: [['rack', -455, -.42, 104]], drill: [['rack', -170, .5, 96], ['hurdle', 60, .62, 56], ['cone', 0, 0, 0], ['tire', 70, .7, 66], ['dummy', 96, .5, 168], ['board', 110, .3, 150]] };
  const prop = (c, n, x, z, h) => { const i = im('prop_' + n); if (!i) return; const w = h * i.width / i.height; c.fillStyle = 'rgba(30,20,60,.18)'; c.beginPath(); c.ellipse(x, Y(z), w * .46, 7, 0, 0, TAU); c.fill(); c.drawImage(i, x - w / 2, Y(z) - h + 4, w, h); };
  function props(c, B, d) { if (!B?.kind || screenId == 'match') return []; const o = (PROP[B.kind] || []).filter(p => !(d === 0 && p[0] == 'rack')).map(p => ({ z: p[2], f: () => prop(c, ...p) })); if (B.kind == 'snow' && typeof R == 'object' && R?.S.scn == 'snow' && screenId == 'train') [0, 1, 2].forEach(i => { const v = R.S.fac[i], q = v > 0 && im(`ic_fac_${i + (v >= 30 ? 3 : 0)}`); if (q) o.push({ z: -.5, f: () => { const h = 104 + v * .8; c.drawImage(q, [-318, -180, 130][i] - h / 2, Y(-.5) - h + 12, h, h); } }); });
    if (d >= 0 && d < 6) { if (d == 2) for (let i = 0; i < 4; i++) o.push({ z: i % 2 ? .78 : .3, f: () => prop(c, 'cone', -190 + i * 105, i % 2 ? .78 : .3, 40) }); else { const p = PROP.drill[d]; o.push({ z: p[2], f: () => prop(c, ...p) }); } } return o; }
  // 장면 그림: 화면 전체에 깔고 그 위에 글이나 창을 띄운다
  function pic(n) { const el = document.getElementById('pic'); if (!n || !has(n)) { el.classList.remove('on'); return false; } el.style.backgroundImage = `url(${url(n)})`; el.classList.add('on'); return true; }
  const cover = (c, i, w, h) => { const s = Math.max(w / i.width, h / i.height); c.drawImage(i, (w - i.width * s) / 2, (h - i.height * s) / 2, i.width * s, i.height * s); };
  return { has, im, get, url, ic, back, crowdOn, hoop, props, pic, cover };
})();
