// 시즌 훈련 계산. 달력 36칸을 하루씩 넘기며 선수 한 명을 키워 등록한다.
const ri = n => rnd() * n | 0, any = a => a[ri(a.length)], mix = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = ri(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FACES = [['웃음', .2, 'happy'], ['의욕', .15, 'focus'], ['평온', .1, 'smile'], ['졸림', .06, 'tired']];
const treeSum = (c, k) => TREE.slice(0, c.tree || 0).reduce((s, n) => s + (n[2][k] || 0), 0);
const traitV = (id, c) => { const t = CAST[id].trait, v = t[1] * (1 + (c.star || 0) * .2 + treeSum(c, 'trait')); return v >= 1 ? Math.round(v) : v; };
const traitText = (id, c = {}) => { const t = CAST[id].trait, v = traitV(id, c); return t[2].replace('{}', t[3] == '%' ? Math.round(v * 100) + '%' : v); };
const eqV = (id, star = 0) => { const v = Object.values(EQUIP[id].fx)[0] * (1 + star * .35); return v >= 1 ? Math.round(v) : v; };
const eqText = (id, star) => EQUIP[id].d.replace('{}', EQUIP[id].pct ? Math.round(eqV(id, star) * 100) + '%' : eqV(id, star));
function startStat(G, id) { const h = CAST[id], c = G.chars[id] || { lv: 1 }, b = { R: 70, SR: 84, SSR: 100, LR: 116 }[h.rar]; return [0, 1, 2, 3, 4, 5].map(i => Math.round(b * (h.rec.includes(i) ? 1.3 : 1) * (.7 + POSW[h.pos][i] * .3) + c.lv * 1.5 + (c.star || 0) * 12 + treeSum(c, 'base'))); }
const ratingOf = (st, nSk = 0) => Math.round(st.reduce((a, b) => a + b, 0) * 1.3 + Math.max(...st) * .6 + nSk * 170);
const DUR = { t: '훈련', w: '주말', m: '시합', c: '합숙', e: '특별한 날', f: '결승' };

class Run {
  constructor(G, o, sys) { // o: {main,pos,sups[4],eq:[{id,star,rent}],notes:[],scn,diff}
    this.G = G; this.sys = sys || (() => true); if (o.S) { this.S = o.S; return; }
    const B = k => G.boost?.[k] || 0, st = startStat(G, o.main).map(v => v + B('stat') * 12), eq = this.sys('equip') ? o.eq || [] : [];
    const S = this.S = { ...o, eq, day: 0, st, enMax: 100 + B('en') * 4, en: 0, coin: 60 + B('coin') * 25, tl: [1, 1, 1, 1, 1, 1], tp: [0, 0, 0, 0, 0, 0], skills: [], prof: {}, mg: 0, ban: [], wage: 0, effAll: 0, eff: null, cut: null, crit: 0, mst: Object.fromEntries(o.sups.map(s => [s, 0])), fit: 0, temp: -30, fac: [0, 0, 0], wins: 0, same: 0, cnt: {}, log: [], shopN: 0, over: '' };
    mix([0, 1, 2, 3, 4, 5]).slice(0, B('tl')).forEach(i => S.tl[i]++);
    if (this.sys('album')) ALBUM.forEach((a, i) => { if (G.album?.[i]?.every(n => n > 0)) for (const k in a[2]) S.st[k] += a[2][k]; });
    for (const e of eq) { const q = EQUIP[e.id]; if (q.fx.start) S.st[q.st] += eqV(e.id, e.star); if (q.fx.enMax) S.enMax += eqV(e.id, e.star); }
    for (const n of (this.sys('note') ? o.notes || [] : [])) { n.st.forEach((v, i) => S.st[i] += v); if (n.pos == o.pos) S.fit++; if (n.sk && !S.skills.includes(n.sk)) S.skills.push(n.sk); }
    S.en = S.enMax; this.begin();
  }
  get type() { return CAL[this.S.day]; } get week() { return Math.min(4, this.S.day / 7 | 0); } get isSat() { return this.type == 'w' && CAL[this.S.day + 1] == 'w'; }
  tr(k) { let v = 0; for (const s of this.S.sups) if (CAST[s].trait[0] == k) { const x = traitV(s, this.G.chars[s] || {}); v = ['again', 'itemUp'].includes(k) ? Math.max(v, x) : v + x; } return v; } // 같은 이름 재능 중 두 개는 겹치지 않는다
  ef(k) { let v = 0; for (const e of this.S.eq) if (EQUIP[e.id].fx[k]) v += eqV(e.id, e.star); return v; }
  begin() { // 하루 시작: 누가 어디에 있는지 정한다
    const S = this.S, t = this.type; S.where = {}; S.eqAt = {}; S.mgr = -1; S.again = 0; S.did = 0;
    for (const s of S.sups) S.where[s] = rnd() < .1 ? -1 : rnd() < .38 ? any(CAST[s].rec) : ri(6);
    for (const e of S.eq) S.eqAt[e.id] = rnd() < .62 ? (rnd() < .5 ? EQUIP[e.id].st : ri(6)) : -1; S.critAt = Object.fromEntries(S.eq.map(e => [e.id, rnd() < EQUIP[e.id].crit + (e.star || 0) * .03]));
    if (this.sys('manager') && S.diff > 0 && rnd() < .32 + (this.G.boost?.mgr || 0) * .05 + this.ef('mgr')) { const w = S.eq.find(e => EQUIP[e.id].fx.mgr); S.mgr = ri(6); if (w && rnd() < .5) S.eqAt[w.id] = S.mgr; }
    S.wx = any(['sunny', 'sunny', 'windy', 'rainy', 'sunset']); if (S.scn == 'snow') S.wx = 'snow'; if (t == 'c' && this.sys('camp')) S.wx = 'camp';
    if (S.day % 7 == 0 || S.day == 3 || !S.shop) this.stock(); if (S.day % 7 == 4) S.caps = null; if (S.day % 7 >= 4 && !S.caps) this.capsules(); if (t == 'w') { S.caps && S.day % 7 == 6 && this.capsules(); this.arcade(); }
    if (this.isSat) { const n = S.wage + this.tr('allow'); if (n) this.coin(n); S.paid = n; } else S.paid = 0;
    if (S.fac[1]) S.en = Math.min(S.enMax, S.en + Math.floor(S.fac[1] / 10) * 2); if (S.fac[2]) S.coin += Math.floor(S.fac[2] / 10) * 5;
    S.arrange = null;
  }
  coin(n) { const S = this.S; if (n > 0) n = Math.round(n * (1 + this.ef('coin') + this.tr('rich'))); S.coin = Math.max(0, S.coin + n); return n; }
  add(i, n) { const S = this.S, was = S.st[i]; if (n > 0 && was >= 1200) n *= .5; S.st[i] = Math.max(1, Math.min(2000, Math.round(was + n))); return S.st[i] - was; }
  get rec() { return CAST[this.S.main].rec; }
  canTrain() { return ['t', 'c'].includes(this.type) || (this.isSat && this.tr('sat') > 0); }
  plan(i) {
    const S = this.S, ch = CAST[S.main], c = this.G.chars[S.main] || {}, who = S.sups.filter(s => S.where[s] == i), eqs = S.eq.filter(e => S.eqAt[e.id] == i), mgr = S.mgr == i, camp = this.type == 'c' && this.sys('camp'), sat = this.type == 'w'; let k = GAIN.train, cost = COST[i];
    k *= 1 + who.length * .1 + (who.length ? this.tr('crowd') * who.length : 0); k *= 1 + S.effAll + (S.eff ? S.eff[0] : 0) + this.ef('eff'); if (camp) k *= 1.55 + (this.G.boost?.camp || 0) * .08; if (sat) { k *= 1 + this.tr('sat'); cost *= .4; }
    k *= 1 + treeSum(c, 'grow') + (c.lv || 1) * .003; if (S.fac[0]) k *= 1 + Math.floor(S.fac[0] / 10) * .05; if (mgr) k *= 1.25;
    if (this.sys('weather')) { if (S.wx == 'windy' && i == 0) k *= 1.4; if (S.wx == 'rainy' && (i == 4 || i == 5)) k *= 1.3; if (S.wx == 'sunset') k *= 1.15; }
    cost = Math.round(cost * (1 - this.tr('cost')) * (S.cut ? 1 - S.cut[0] : 1)); const g = [0, 0, 0, 0, 0, 0], lv = 15 + S.tl[i] * 4.5 + this.week * 2;
    g[i] = lv * k * (ch.rec.includes(i) ? 1.2 : 1); g[SUB[i]] += lv * .48 * k * (ch.rec.includes(SUB[i]) ? 1.2 : 1); for (const e of eqs) g[EQUIP[e.id].st] += (EQUIP[e.id].add + (e.star || 0) * 3) * (S.critAt[e.id] || S.crit ? 2.2 : 1) * (1 + this.week * .15);
    if (S.ban.includes(i)) g[i] = 0; if (S.ban.includes(SUB[i])) g[SUB[i]] = 0; return { g: g.map(Math.round), cost, who, eqs, mgr, risk: S.en >= cost + 25 ? 0 : cl(Math.round((cost + 25 - S.en) * 2.1 * (1 - this.ef('fail'))), 0, 95) };
  }
  train(i) {
    const S = this.S, P = this.plan(i), out = { i, P, faces: [], got: [0, 0, 0, 0, 0, 0], notes: [] }; if (rnd() * 100 < P.risk) { S.en = Math.max(0, S.en - 10); this.add(i, -8); out.fail = true; this.tick(); S.did = 1; return out; }
    let bonus = 0; if (this.sys('face') && P.who.length) { const base = this.tr('faceBase'), same = rnd() < .1 + this.tr('same') + this.ef('same'), f0 = ri(4); out.faces = [S.main, ...P.who].map(id => [id, same ? f0 : ri(4)]); out.same = out.faces.every(f => f[1] == out.faces[0][1]); bonus = out.faces.reduce((s, f) => s + FACES[f[1]][1] + base, 0); if (out.same) { bonus = bonus * 1.6 + this.tr('sameMul'); S.same++; } } out.bonus = bonus;
    P.g.forEach((n, k) => { if (n) out.got[k] = this.add(k, n * (1 + bonus)); }); S.en = Math.max(0, S.en - P.cost); S.cnt[i] = (S.cnt[i] || 0) + 1; S.tp[i]++; if (S.tp[i] >= 3 && S.tl[i] < 6) { S.tp[i] = 0; S.tl[i]++; out.notes.push(`${STAT[i]} 훈련 레벨이 ${S.tl[i]}이 됐다`); }
    if (P.eqs.length) S.crit = Math.max(0, S.crit - 1); for (const e of P.eqs) { const q = EQUIP[e.id], was = S.prof[e.id] || 0; S.prof[e.id] = Math.min(100, was + 24 + (S.critAt[e.id] ? 12 : 0)); if (was < 100 && S.prof[e.id] >= 100) { if (!S.skills.includes(q.sk)) { S.skills.push(q.sk); out.notes.push(`${q.name} 숙련! 기술 '${SKILL[q.sk][0]}'을 익혔다`); } this.add(q.st, 30); } }
    P.who.forEach(s => S.mst[s] += 14); if (P.mgr) { S.mg += 34; if (rnd() < .5) { const n = this.coin(25); out.notes.push(`매니저가 용돈 ${n}을 챙겨 줬다`); } if (S.mg >= 100) { S.mg = 0; const n = any(this.rec); this.add(n, 70); this.coin(60); if (rnd() < .6) S.fit++; out.notes.push(`매니저 신뢰 가득! ${STAT[n]} +70, 용돈 +60, 포지션 적합이 올랐다`); } }
    if (S.scn == 'snow') { const f = i / 2 | 0, n = 3 + P.who.length * 2; S.fac[f] = Math.min(60, S.fac[f] + n); S.temp = Math.min(12, S.temp + n * .55); out.notes.push(`${FAC[f]} +${n}`); }
    S.did = 1; this.tick(); if (this.sys('event') && rnd() < .3 + this.ef('ev')) out.event = any(EVENTS.filter(e => !S.seen?.includes(e[0])) .length ? EVENTS.filter(e => !S.seen?.includes(e[0])) : EVENTS); if (out.event) (S.seen ||= []).push(out.event[0]); return out;
  }
  tick() { const S = this.S; for (const k of ['eff', 'cut']) if (S[k] && --S[k][1] <= 0) S[k] = null; }
  rest() { const S = this.S, n = 38 + ri(18) + this.ef('rest'); S.en = Math.min(S.enMax, S.en + n); S.did = 1; this.tick(); return n; }
  boat() { const S = this.S, n = 30 + ri(16); S.en = Math.min(S.enMax, S.en + n); const ex = rnd() < .5 ? { all: 6 + this.week * 2 } : rnd() < .5 ? { main: 26 } : { en: 15 }; S.did = 1; return { n, ex, txt: this.apply(ex) }; }
  jobCost() { return 25; }
  job() { const S = this.S; if (S.en < 25) return 0; S.en -= 25; S.did = 1; return this.coin(Math.round((70 + this.week * 12 + ri(20)) * (1 + this.tr('job')))); }
  q(b = 0) { const r = rnd() + b; return r > .93 ? 2 : r > .62 ? 1 : 0; }
  stock() { const S = this.S, up = this.tr('itemUp'), b = (this.G.boost?.shopq || 0) * .06; S.shop = mix(SHOP).slice(0, 4 + (this.G.boost?.shop || 0)).map(x => { let q = Math.max(x[1], this.q(b)); if (up && rnd() < up) q = Math.min(2, q + 1); const m = [1, 1.9, 3][q], f = JSON.parse(JSON.stringify(x[3])), sc = v => Math.round(v * m); if (f.st) for (const k in f.st) f.st[k] = sc(f.st[k]); for (const k of ['en', 'all', 'mates']) if (f[k]) f[k] = sc(f[k] * (k == 'en' ? .75 : 1)); if (f.tl) f.tl = q + 1; if (f.eff) f.eff[1] += q * 2; if (f.cut) f.cut[1] += q * 2; if (f.crit) f.crit += q * 2; if (f.coin) f.coin = sc(f.coin); return { n: x[0], q, c: Math.round(x[2] * [1, 1.7, 2.5][q]), fx: f }; }); S.refresh = 20; }
  buy(i) { const S = this.S, it = S.shop[i]; if (!it || it.sold || S.coin < it.c) return null; S.coin -= it.c; it.sold = 1; S.shopN++; let t = this.apply(it.fx, 1); const b = this.tr('buyStat'); if (b) t += ' · ' + this.apply({ rnd: b }); return t; }
  capsules() { const S = this.S; S.caps = mix(CAPS.filter(c => !(c[4]?.ban && S.ban.includes(this.rec[c[4].ban == 'main' ? 0 : 1])))).slice(0, 3 + (this.G.boost?.cap || 0)).map(x => ({ n: x[0], q: x[1], c: x[2], fx: x[3], bad: x[4] })); }
  capPrice(c) { return Math.round(c.c * (1 - this.tr('capCost')) * (this.S.again == 1 ? 1 - this.tr('again') : 1)); }
  buyCap(i) { const S = this.S, x = S.caps[i], p = this.capPrice(x); if (x.sold || S.coin < p || (S.did && S.again != 1)) return null; S.coin -= p; x.sold = 1; const f = JSON.parse(JSON.stringify(x.fx)), r = 1 + this.tr('rich'); for (const k of ['main', 'sub', 'rnd', 'all']) if (f[k]) f[k] = Math.round(f[k] * r); let t = this.apply(f); if (x.bad) { if (rnd() < this.tr('clean')) t += ' · 나쁜 효과가 지워졌다'; else t += ' · ' + this.apply(x.bad); } if (!S.did) { S.did = 1; S.again = this.tr('again') ? 1 : 2; } else S.again = 2; return t; }
  arcade() { const S = this.S, lk = this.tr('miniLuck'); S.arc = [0, 1].map(() => { const r = rnd() + lk, q = r > 1.05 ? 3 : r > .72 ? 2 : r > .38 ? 1 : 0; return { q, s: rnd() < .55 ? any(this.rec) : ri(6) }; }); }
  arcCost(a) { return Math.round(ARC[a.q][2] * (1 - this.tr('miniCost'))); }
  playArc(a, pts) { const S = this.S; S.did = 1; return this.add(a.s, pts * ARC[a.q][3] * GAIN.arcade * (1 + this.tr('mini')) * (1 + this.week * .12)); }
  apply(f, book) { // fx를 실제로 적용하고 무엇이 바뀌었는지 글로 돌려준다
    const S = this.S, o = [], [m, s] = this.rec, st = (i, n) => { if (book && S.st[i] >= 1200 && n > 0) n *= .5; const g = this.add(i, n); o.push(`${STAT[i]} ${g < 0 ? '' : '+'}${g}`); };
    if (f.main) st(m, f.main); if (f.sub) st(s, f.sub); if (f.st) for (const k in f.st) st(+k, f.st[k]); if (f.rnd) st(ri(6), f.rnd); if (f.all) { for (let i = 0; i < 6; i++) this.add(i, f.all); o.push(`모든 능력 +${f.all}`); }
    if (f.enMax) { S.enMax += f.enMax; o.push(`정력 한도 +${f.enMax}`); } if (f.en) { S.en = cl(S.en + f.en, 0, S.enMax); o.push(`정력 ${f.en > 0 ? '+' : ''}${f.en}`); } if (f.coin) o.push(`용돈 ${f.coin > 0 ? '+' : ''}${this.coin(f.coin)}`);
    if (f.lotto) { const w = any([0, 0, 0, 20, 40, 60, 150]); o.push(w ? `복권 당첨! 용돈 +${this.coin(w)}` : '복권은 꽝이었다'); } if (f.box) o.push(`상자에서 용돈 +${this.coin(30 + ri(110))}`);
    if (f.tl) { for (let k = 0; k < f.tl; k++) { const i = k ? any([0, 1, 2, 3, 4, 5]) : S.tl[m] < 6 ? m : ri(6); if (S.tl[i] < 6) { S.tl[i]++; o.push(`${STAT[i]} 훈련 레벨 ${S.tl[i]}`); } } } if (f.eff) { S.eff = [...f.eff]; o.push(`훈련 효과 +${Math.round(f.eff[0] * 100)}% (${f.eff[1]}번)`); } if (f.cut) { S.cut = [...f.cut]; o.push(`정력 소모 -${Math.round(f.cut[0] * 100)}% (${f.cut[1]}번)`); }
    if (f.crit) { S.crit += f.crit; o.push(`장비 치명타 ${f.crit}번`); } if (f.mates) { S.sups.forEach(x => S.mst[x] += f.mates); o.push(`보조 선수 모두 +${f.mates}`); } if (f.effAll) { S.effAll += f.effAll; o.push(`훈련 효과가 계속 +${Math.round(f.effAll * 100)}%`); } if (f.wage) { S.wage += f.wage; o.push(`토요일마다 용돈 +${f.wage}`); }
    if (f.ban) { const i = f.ban == 'main' ? m : s; if (!S.ban.includes(i)) S.ban.push(i); o.push(`앞으로 훈련으로는 ${STAT[i]}이 오르지 않는다`); } if (f.skill) { const k = any(Object.keys(SKILL).filter(k => !S.skills.includes(k))); if (k) { S.skills.push(k); o.push(`기술 '${SKILL[k][0]}' 습득`); } } if (f.note) { S.fit++; o.push('포지션 적합이 올랐다'); } return o.join(', ');
  }
  opp() { const S = this.S, n = [...CAL.slice(0, S.day)].filter(x => x == 'm').length, o = SCN[S.scn].opp[Math.min(3, n)]; return { name: o[0], venue: o[1], lv: Math.round(o[2] * DIFF[S.diff][1]), n }; }
  team() { const S = this.S, ch = CAST[S.main], order = POS.filter(p => p != S.pos), G = this.G, sup = [...S.sups].sort((a, b) => POS.indexOf(CAST[a].pos) - POS.indexOf(CAST[b].pos)), left = [...order], ps = {}; ps[S.pos] = { id: S.main, name: ch.name, pos: S.pos, sty: ch.sty, fn: ch.fn, st: [...S.st], skills: S.skills, ult: ch.ult, main: 1 }; const put = (s, p) => { left.splice(left.indexOf(p), 1); ps[p] = { id: s, name: CAST[s].name, pos: p, sty: CAST[s].sty, fn: CAST[s].fn, st: startStat(G, s).map(v => v + S.mst[s] + S.day * 6), skills: [], ult: CAST[s].ult }; }; for (const s of [...sup]) if (left.includes(CAST[s].pos)) { put(s, CAST[s].pos); sup.splice(sup.indexOf(s), 1); } for (const s of sup) put(s, left[0]); return { name: '달마루고', ps: POS.map(p => ps[p]), tac: { focus: POS.indexOf(S.pos), off: 'even', def: 'man' } }; }
  won() { const S = this.S, k = 1 + this.ef('win'), n = Math.round((22 + this.opp().n * 14) * k); S.wins++; for (let i = 0; i < 6; i++) this.add(i, n); const m = this.add(this.rec[0], n * 1.5); const c = this.coin(60 + this.opp().n * 20); return `모든 능력 +${n}, ${STAT[this.rec[0]]} +${m} 더, 용돈 +${c}`; }
  skillPick() { return mix(Object.keys(SKILL).filter(k => !this.S.skills.includes(k))).slice(0, 3); }
  storm() { const S = this.S; if (S.scn != 'snow' || S.day % 7 != 6) return null; const goal = STORM[this.week], ok = S.temp >= goal; const txt = ok ? this.apply({ all: 14 + this.week * 5, coin: 40 }) : this.apply({ en: -35, all: -4 }); return { ok, goal, txt }; }
  next() { const S = this.S; S.day++; if (S.day >= CAL.length) { S.over = 'win'; return false; } this.begin(); return true; }
  card() { const S = this.S, f = S.fit + (CAST[S.main].pos == S.pos ? 1 : 0), tier = cl(f, 0, 3); return { uid: Date.now().toString(36) + ri(999), id: S.main, pos: S.pos, st: [...S.st], sk: [...S.skills], tier, r: ratingOf(S.st, S.skills.length), ok: S.over == 'win', scn: S.scn, diff: S.diff }; }
}
function makeNote(card) { const i = card.st.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]), q = card.r > 10500 ? 3 : card.r > 8500 ? 2 : card.r > 6000 ? 1 : 0, st = [0, 0, 0, 0, 0, 0]; const v = Math.round(card.r / 260 * (.8 + rnd() * .4)); st[i[0][1]] += v; st[i[1][1]] += Math.round(v * .6); if (q > 1) st[i[2][1]] += Math.round(v * .4); return { uid: Date.now().toString(36) + ri(999), q, st, pos: rnd() < .55 + q * .12 ? card.pos : null, sk: rnd() < .25 + q * .15 && card.sk.length ? any(card.sk) : null, from: card.id }; }
