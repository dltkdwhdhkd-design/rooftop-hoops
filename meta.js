// 저장, 보상, 모집, 성장, 도전 모드 규칙
const KEY = 'rooftop-hoops-2'; let G = null;
const on = k => (G.sys[k] ?? SYSTEMS[k]?.[2]) && true;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, weekNo = () => Math.floor((Date.now() / 864e5 + 3) / 7);
function fresh() { const g = { v: 2, gold: 6000, gem: 9000, tk: 40, etk: 20, pk: 10, tape: 40, badge: 4, candy: 8, bp: 0, ref: 6, beat: null, pack: 2, pick: 0, focus: 120, ft: Date.now(), chars: {}, eq: { bar: 0, tape: 0, mat: 0, mill: 0, badge: 0 }, cards: [], notes: [], team: {}, bench: [], tac: { focus: 1, off: 'even', def: 'man' }, boost: {}, diffOk: 0, stage: 0, nb: 0, pity: { std: 0, up: 0, eq: 0, equp: 0, leg: 0 }, fail50: 0, wish: 'chaea', pulls: 0, album: ALBUM.map(() => [0, 0, 0, 0]), club: { gym: 1, tea: 0, dance: 0, sky: 0 }, clubT: Date.now(), un: { exp: 0 }, ar: { rank: 1000 }, sty: {}, leg: {}, ms: {}, cnt: {}, day: {}, done: {}, seen: [], aff: {}, talked: [], skin: 0, skins: [0], sys: {}, run: null, last: null, set: { spd: 1, auto: false, mute: false } }; START.forEach(k => g.chars[k] = { lv: 1, star: 0, tree: 0 }); return g; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { } };
function load() { let g; try { g = JSON.parse(localStorage.getItem(KEY)); } catch { } G = fresh(); if (g?.v == 2) Object.assign(G, g); scoutMigrate(); mute = !!G.set.mute; Object.assign(HOME, SKINS[G.skin][1]); newDay(); }
function newDay() { if (G.day.d != today()) G.day = { d: today(), cnt: {}, done: {}, rent: 6, don: 3, ar: 5, leg: 3, auto: 5, sp: 6, runs: 0 }; const w = weekNo(); if (G.leg.w != w) G.leg = { w, best: 0, got: 0 }; if (G.ms.w != w) G.ms = { w, r: 0, out: 0, rule: w % RULES.length }; if (G.un.w != w) { G.un.w = w; G.un.war = 0; G.un.wt = 3; G.un.got = 0; } }
const cnt = (k, n = 1) => { if (!n) return; G.cnt[k] = (G.cnt[k] || 0) + n; G.day.cnt[k] = (G.day.cnt[k] || 0) + n; };
const RN = { gold: '골드', gem: '하늘조각', tk: '모집권', etk: '장비권', pk: '픽업권', tape: '경기 영상', badge: '돌파 배지', candy: '재능 사탕', bp: '강화 점수', pack: '카드팩', ref: '추천서', pick: 'SSR 선택권' };
const give = r => { for (const k in r) G[k] = (G[k] || 0) + Math.round(r[k]); return rtext(r); }, rtext = r => Object.entries(r).map(([k, v]) => `${RN[k]} ${Math.round(v).toLocaleString()}`).join(' · ');
const pay = r => { for (const k in r) if ((G[k] || 0) < r[k]) return false; for (const k in r) G[k] -= r[k]; return true; };
const FMAX = 120, focusNow = () => { const n = Math.floor((Date.now() - G.ft) / 18e4); if (n > 0) { if (G.focus < FMAX) G.focus = Math.min(FMAX, G.focus + n); G.ft += n * 18e4; } return G.focus; };

// ── 부원 성장
const lvCost = lv => lv % 10 == 0 ? { tape: 2 + (lv / 6 | 0), gold: 120 + lv * 30, badge: Math.ceil(lv / 20) } : { tape: 1 + (lv / 9 | 0), gold: 60 + lv * 18 };
const treeCost = n => ({ candy: 2 + n * 2, gold: 400 + n * 500 });
function gotChar(id) { const h = CAST[id], x = G.chars[id]; if (!x) { G.chars[id] = { lv: 1, star: 0, tree: 0 }; return '새 부원'; } if (x.star < 5) { x.star++; return `별 ${x.star}개`; } G.candy += { R: 1, SR: 3 }[h.rar] || 12; return '재능 사탕으로 바뀜'; }
function gotEq(id) { if (G.eq[id] == null) { G.eq[id] = 0; return '새 장비'; } if (G.eq[id] < 3) { G.eq[id]++; return `별 ${G.eq[id]}개`; } G.gold += 1500; return '골드로 바뀜'; }
const ofR = (r, o = CAST) => Object.keys(o).filter(k => o[k].rar == r && !o[k].sc);
const upChar = () => { const l = ofR('SSR'); return l[weekNo() % l.length]; }, upEq = () => { const l = ofR('SSR', EQUIP); return l[weekNo() * 3 % l.length]; };
const POOLS = { // 뽑는 값, 몇 번 안에 확정인지
  nb: { name: '신입 모집', d: '서른 번 한정. 마지막에 SSR 부원 한 명을 직접 고른다.', cost: 'tk', max: 30 }, std: { name: '상시 모집', d: '60번 안에 SSR 부원이 반드시 나온다.', cost: 'tk', pity: 60 }, up: { name: '픽업 모집', d: '60번 안에 SSR 확정. 절반은 이번 주 부원이고, 한 번 빗나가면 다음은 확정이다.', cost: 'pk', pity: 60 },
  eq: { name: '장비 뽑기', d: '50번 안에 SSR 장비가 반드시 나온다.', cost: 'etk', pity: 50, eq: 1 }, equp: { name: '장비 픽업', d: '50번 안에 SSR 확정. 이번 주 장비가 절반 확률로 나온다.', cost: 'etk', pity: 50, eq: 1 }, leg: { name: '별마루 모집', d: '전설 부원만 나오는 모집. 다른 모집을 150번 하면 열린다. 50번 안에 확정이고, 빗나가면 다음은 고른 부원이 나온다.', cost: null, gem: 500, pity: 50, need: 150 },
};
const GEM1 = 180;
function pullCost(p, n) { const P = POOLS[p]; if (!P.cost) return { gem: P.gem * n }; const t = Math.min(G[P.cost], n), r = {}; if (t) r[P.cost] = t; if (n - t) r.gem = (n - t) * GEM1; return r; }
function pullOne(p) {
  const P = POOLS[p], r = rnd(); G.pulls += p == 'leg' ? 0 : 1; cnt('pull'); const mat = () => { const st = on('scout') && rnd() < .35 ? openR() : []; if (st.length) return ch(any(st), 0); const m = any([{ tape: 3 }, { candy: 1 }, { gold: 900 }, { tape: 4 }]); if (on('club')) for (const k in m) if (k != 'gold') m[k] += G.club.sky > 0 ? 1 : 0; give(m); return { t: rtext(m), q: 0 }; };
  const ch = (id, q) => ({ id, q, t: gotChar(id) }), eq = (id, q) => ({ eq: id, q, t: gotEq(id) });
  if (p == 'nb') { G.nb++; return r < .02 ? ch(any(ofR('SSR')), 2) : r < .22 ? ch(any(ofR('SR')), 1) : mat(); }
  const n = ++G.pity[p], top = r < (p == 'leg' ? .02 : .025) || n >= P.pity; if (!top) { if (P.eq) return r < .28 ? eq(any(ofR('SR', EQUIP)), 1) : mat(); if (p == 'leg') return r < .3 ? ch(any(ofR('SSR').slice(0, 9)), 2) : mat(); return r < .2 ? ch(any(ofR('SR')), 1) : mat(); }
  G.pity[p] = 0; if (p == 'std') return ch(any(ofR('SSR')), 2); if (p == 'eq') return eq(any(ofR('SSR', EQUIP)), 2);
  if (p == 'leg') { const w = G.fail50 || rnd() < .5 ? G.wish : any(ofR('LR').filter(k => k != G.wish)); G.fail50 = w != G.wish ? 1 : 0; return ch(w, 3); }
  const f = 'f_' + p, hit = G[f] || rnd() < .5; G[f] = hit ? 0 : 1; if (p == 'up') return ch(hit ? upChar() : any(ofR('SSR').filter(k => k != upChar())), 2); return eq(hit ? upEq() : any(ofR('SSR', EQUIP).filter(k => k != upEq())), 2);
}

// ── 팀
const cardOf = uid => G.cards.find(x => x.uid == uid);
function cardPlayer(x, main) { const h = CAST[x.id], ch = G.chars[x.id] || {}; return { id: x.id, name: h.name, pos: x.pos, sty: h.sty, fn: h.fn, st: x.st, skills: x.sk, ult: h.ult, ultUp: treeSum(ch, 'ult'), ins: treeSum(ch, 'ins'), enUp: (ch.star || 0) * .08 + treeSum(ch, 'en'), tier: TIER[x.tier][2], main }; }
function myTeam() { // 빈 자리는 연습생(등록 전 부원)으로 채운다
  const used = new Set(POS.map(p => cardOf(G.team[p])?.id).filter(Boolean)), ps = POS.map((p, i) => { const x = cardOf(G.team[p]); if (x) return cardPlayer(x); const id = Object.keys(G.chars).filter(k => !used.has(k)).sort((a, b) => (CAST[b].pos == p) - (CAST[a].pos == p) || G.chars[b].lv - G.chars[a].lv)[0]; used.add(id); const h = CAST[id]; return { id, name: h.name, pos: p, sty: h.sty, fn: h.fn, st: startStat(G, id), skills: [], ult: h.ult, rookie: 1 }; });
  return { name: '달마루고', ps, tac: on('board') ? G.tac : { focus: 1, off: 'even', def: 'man' } };
}
const myBench = () => { const u = new Set(myTeam().ps.map(p => p.id)); return (G.bench || []).map(cardOf).filter(x => x && !u.has(x.id)).map(x => cardPlayer(x)); };
const teamAvg = t => Math.round(t.ps.reduce((s, p) => s + p.st.reduce((a, b) => a + b, 0) / 6 * (p.tier || 1), 0) / 5);
const teamRate = () => Math.round(POS.reduce((s, p) => { const x = cardOf(G.team[p]); return s + (x ? x.r * TIER[x.tier][2] : 0); }, 0) / 5);
function bestTeam() { G.team = {}; const used = new Set(); const all = [...G.cards].sort((a, b) => b.r * TIER[b.tier][2] - a.r * TIER[a.tier][2]); for (const x of all) if (!G.team[x.pos] && !used.has(x.id)) { G.team[x.pos] = x.uid; used.add(x.id); } G.bench = all.filter(x => !used.has(x.id)).filter((x, i, a) => a.findIndex(y => y.id == x.id) == i).slice(0, 2).map(x => x.uid); const t = myTeam().ps; G.tac.focus = t.indexOf([...t].sort((a, b) => Math.max(...CARDS.map(c => cardStat(b, c))) * (b.tier || 1) - Math.max(...CARDS.map(c => cardStat(a, c))) * (a.tier || 1))[0]); }

// ── 동아리·연합·앨범
const clubRate = () => 220 * G.club.gym + 160 * G.club.tea, clubGold = () => Math.floor(Math.min(12, (Date.now() - G.clubT) / 36e5) * clubRate()), clubCost = k => ({ gold: Math.round(1800 * (G.club[k] + 1) ** 1.5) }), winMul = () => 1 + (on('club') ? G.club.dance * .03 : 0) + (on('union') ? unionLv() * .01 : 0);
const unionLv = () => Math.min(20, Math.floor(Math.sqrt((G.un.exp || 0) / 20)));
function openPack() { G.pack--; return [0, 1, 2].map(() => { const s = ri(6), k = ri(4), isNew = !G.album[s][k]; G.album[s][k]++; if (!isNew) G.gold += 200; return { s, k, isNew }; }); }
// ── 자동 훈련: 데려간 보조 선수의 유파에 맞춰 끝까지 진행한다
function autoRun(o) {
  const R = new Run(G, o, on), S = R.S, m = {}; o.sups.forEach(s => m[CAST[s].sch] = (m[CAST[s].sch] || 0) + 1); const sch = Object.keys(m).sort((a, b) => m[b] - m[a])[0]; autoFinish(R, sch); return R; }
function autoFinish(R, sch) { const S = R.S; if (!sch) { const m = {}; S.sups.forEach(s => m[CAST[s].sch] = (m[CAST[s].sch] || 0) + 1); sch = Object.keys(m).sort((a, b) => m[b] - m[a])[0]; }
  while (1) { const ty = R.type; if (!S.did) { if (on('shop')) S.shop.forEach((it, i) => { const keep = sch == 'shop' ? 0 : sch == 'cap' ? 200 : 90; if (!it.sold && S.coin - it.c >= (it.c ? keep : 0) && (it.fx.st || it.fx.all || it.fx.tl || it.fx.eff || !it.c)) R.buy(i); });
      if (['t', 'c'].includes(ty) || (ty == 'w' && sch == 'train' && R.canTrain())) { const ps = [0, 1, 2, 3, 4, 5].map(i => R.plan(i)), v = p => p.g.reduce((a, b) => a + b) * (1 + p.who.length * .12) * (1 - p.risk / 60) + (p.mgr ? 15 : 0), b = ps.map((p, i) => [v(p), i]).sort((a, b) => b[0] - a[0])[0][1]; if (ps[b].risk > 22 && ty != 'w') R.rest(); else { const q = R.train(b); if (q.same) cnt('same'); if (q.event) { const [, , f, pr, , f2] = q.event[2][0]; R.apply(pr != null && rnd() > pr ? f2 : f); } } }
      else if (ty == 'w') { const lim = sch == 'cap' ? 0 : 2, cs = () => on('capsule') ? S.caps.map((x, i) => [x.q, i, R.capPrice(x), x.sold]).filter(x => !x[3] && x[2] <= S.coin && x[0] >= lim).sort((a, b) => b[0] - a[0])[0] : null; let x = sch != 'mini' && cs(); if (x) { R.buyCap(x[1]); if (S.again == 1 && (x = cs())) R.buyCap(x[1]); } else { const a = [...S.arc].sort((a, b) => b.q - a.q)[0]; if (on('arcade') && (sch == 'mini' || S.day > 30) && R.arcCost(a) <= S.coin) { S.coin -= R.arcCost(a); R.playArc(a, [8, 7, 6, 5][a.q]); } else if (S.en >= 45 || (sch != 'train' && S.en >= 25)) R.job(); else R.boat(); } }
      else if (ty == 'e') R.apply({ main: 45 }); else { const q = R.opp(), M = new Match(R.team(), foeTeam(q.name, q.lv, { sk: S.diff + 1 }), { sys: on }), s = M.auto(); if (s[0] <= s[1]) { S.over = 'lose'; return; } beatSchool(q.name); R.won(); if (ty != 'f') { const k = R.skillPick()[0]; if (k) S.skills.push(k); } } }
    R.storm(); if (!R.next()) return; } }
function finishRun(R) { // 등록과 보상
  const S = R.S, x = R.card(), win = S.over == 'win', m = DIFF[S.diff][2]; G.cards.push(x); G.run = null; cnt('run'); if (x.r >= 10500) cnt('rankS'); if (win && S.diff == 2) cnt('master'); const lim = G.day.runs++ < 6 ? 1 : .3, r = { bp: (x.r / 400 + S.wins * 4) * m * lim, gold: (600 + S.wins * 400) * m * lim, gem: win ? 60 * m * lim : 0, tape: 3 * lim + S.wins }; if (win) G.diffOk = Math.max(G.diffOk, S.diff + 1); if (!r.gem) delete r.gem; for (const k in r) r[k] = Math.max(1, Math.round(r[k])); give(r); [S.main, ...S.sups].forEach((s, i) => G.aff[s] = Math.min(100, (G.aff[s] || 0) + (i ? 6 : 15))); if (Object.keys(G.team).length < 5 && !G.team[x.pos] && !POS.some(p => cardOf(G.team[p])?.id == x.id)) G.team[x.pos] = x.uid; save(); return { x, r, lim }; }
