// 경기 계산. 화면과 무관하게 돌아가며, 화면은 결과만 받아 그린다.
const CARDS = ['pow', 'tec', 'spd'], BEATS = { pow: 'tec', tec: 'spd', spd: 'pow' }; // 힘 > 기술 > 속도 > 힘
const weakTo = c => CARDS.find(k => BEATS[k] == c);
const rnd = Math.random, cl = (v, a, b) => Math.max(a, Math.min(b, v)), wpick = w => { let s = w.reduce((a, b) => a + b, 0) * rnd(); for (let i = 0; i < w.length; i++) if ((s -= w[i]) <= 0) return i; return w.length - 1; };
const POSW = { PG: [1, .75, 1.25, 1, .95, 1.2], SG: [1.3, .85, 1.1, 1, .9, 1], SF: [1.1, 1.05, 1.1, 1, 1, .9], PF: [.85, 1.25, .8, 1.05, 1.15, .9], C: [.7, 1.35, .7, 1.1, 1.2, .9] };
const cardStat = (p, c) => c == 'pow' ? (p.pos == 'PF' || p.pos == 'C' ? p.st[1] : p.st[1] * .7 + p.st[2] * .3) : c == 'tec' ? p.st[0] : p.st[2] * .7 + p.st[1] * .3;
const defStat = (p, c) => p.st[4] * .7 + (c == 'pow' ? p.st[1] : c == 'tec' ? p.st[0] : p.st[2]) * .3; // 수비는 수비 70% + 해당 능력 30%
const actName = (p, c, three) => c == 'pow' ? (p.pos == 'PF' || p.pos == 'C' ? '골밑 덩크' : '몸싸움 레이업') : c == 'tec' ? (three ? '3점슛' : '중거리슛') : '돌파';
const DEFN = { pow: '블록', tec: '밀착 수비', spd: '가로채기' };
function skillSum(p, key, card) { let v = 0; for (const k of p.skills || []) { const f = (SKILL[k] || [])[2]; if (!f || f[key] == null) continue; const x = f[key]; v += typeof x == 'object' ? (x[card] || 0) : x; } return v; }
function bonds(ps) { // 같은 유형 3명 10%, 5명 25%. 만능 1명 5%, 2명 15%, 5명 20%
  const n = {}; ps.forEach(p => n[p.sty] = (n[p.sty] || 0) + 1); const list = [], all = n.all || 0; let team = all >= 5 ? .2 : all >= 2 ? .15 : all ? .05 : 0; if (team) list.push([`만능 ${all}명`, `모든 능력 +${team * 100 | 0}%`]);
  const card = { pow: 0, tec: 0, spd: 0 }; let iq = 0; for (const k of ['pow', 'tec', 'spd', 'iq']) { const m = n[k] || 0; if (m >= 3) { const v = m >= 5 ? .25 : .1; if (k == 'iq') { iq = v; list.push([`두뇌 ${m}명`, `간파 +${v * 100 | 0}%, 기력 +${v * 100 | 0}%`]); } else { card[k] = v; list.push([`${STY[k][0]} ${m}명`, `${STY[k][0]} 카드 +${v * 100 | 0}%`]); } } } return { team, card, iq, list };
}
function genTeam(school, lv, o = {}) { // 컴퓨터 팀
  const styles = o.sty ? [o.sty] : null; return { name: school, kit: o.kit, tac: { focus: rnd() * 5 | 0, off: 'even', def: 'man' }, ps: POS.map((pos, i) => { const j = .92 + rnd() * .16, st = POSW[pos].map(w => Math.round(lv * w * j * (.93 + rnd() * .14))), id = o.ids?.[i]; return { id: id || null, look: o.look ? o.look(i, pos) : null, name: id ? CAST[id].name : (o.names ? o.names[i] : pos), pos, sty: id ? CAST[id].sty : styles ? styles[0] : ['pow', 'tec', 'spd', 'iq', 'all'][rnd() * 5 | 0], st, skills: Object.keys(SKILL).sort(() => rnd() - .5).slice(0, o.sk || 0), ult: id ? CAST[id].ult : null, ultUp: 0 }; }) };
}
class Match {
  constructor(A, B, o = {}) {
    this.T = [A, B]; this.o = { half: 240, ...o }; this.sys = o.sys || (() => true); this.score = [0, 0]; this.half = 1; this.t = this.o.half; this.off = 0; this.first = 0; this.cur = null; this.buff = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]; this.log = []; this.nd = 0;
    this.bond = [A, B].map(t => this.sys('bond') ? bonds(t.ps) : { team: 0, card: { pow: 0, tec: 0, spd: 0 }, iq: 0, list: [] });
    [A, B].forEach((t, k) => t.ps.forEach((p, i) => { p.en = 20 + rnd() * 20; p.hp = 100; p.pts = 0; p.rb = 0; p.stl = 0; p.t = k; p.i = i; }));
  }
  S(p) { const b = this.buff[p.t], m = (1 + this.bond[p.t].team) * (this.sys('stamina') && p.hp <= 0 ? .6 : 1) * (p.tier || 1); return { ...p, st: p.st.map((v, i) => v * (1 + b[i]) * m) }; }
  late() { return this.half >= 2 && this.t <= 60; }
  next() {
    if (this.t <= 0) { if (this.half == 1) { this.half = 2; this.t = this.o.half; this.off = 1; this.cur = null; this.T.forEach(t => t.ps.forEach(p => p.hp = Math.min(100, p.hp + 30))); return { type: 'half' }; } if (this.score[0] == this.score[1] && this.half < 5) { this.half++; this.t = 60; this.cur = null; return { type: 'over' }; } return { type: 'end' }; }
    const A = this.T[this.off], B = this.T[1 - this.off], fresh = !this.cur;
    if (fresh) { const w = A.ps.map((p, i) => { const s = this.S(p), best = Math.max(...CARDS.map(c => cardStat(s, c))); return (best / 100) ** 2.2 * (A.tac?.focus === i ? 2.6 : 1) * (p.fn == '득점' ? 1.25 : 1); }); this.cur = { h: wpick(w), passes: 0, feed: 0 }; }
    const a = A.ps[this.cur.h], d = B.ps[this.cur.h], sa = this.S(a), sd = this.S(d); this.cur.three = ['PG', 'SG', 'SF'].includes(a.pos) && rnd() < (a.pos == 'SG' ? .7 : .5);
    const ins = (x, y) => this.sys('insight') && rnd() < cl(.16 + (x.st[5] - y.st[5]) / Math.max(400, x.st[5] + y.st[5]) * .9 + skillSum(x, 'ins') + (x.ins || 0) + this.bond[x.t].iq, .04, .7);
    const ai = (p, s, isOff, seen) => { if (seen) return seen; const tac = this.T[p.t].tac || {}, w = CARDS.map(c => ((isOff ? cardStat(s, c) : defStat(s, c)) / 100) ** 2 * (isOff && tac.off == c ? 1.9 : 1) + .2); return CARDS[wpick(w)]; };
    const c = this.cur; c.aSee = ins(sa, sd); c.dSee = ins(sd, sa); // 먼저 양쪽이 낼 카드를 정하고, 간파한 쪽만 맞춰 바꾼다
    c.aCard = ai(a, sa, 1); c.dCard = ai(d, sd, 0); if (c.dSee && !c.aSee) c.dCard = weakTo(c.aCard); else if (c.aSee && !c.dSee) c.aCard = weakTo(c.dCard);
    c.ult = this.sys('ult') && a.en >= 100 && a.ult ? 1 : 0; c.dult = this.sys('ult') && d.en >= 100 && d.ult ? 1 : 0; this.nd++;
    const mine = this.off == 0; return { type: 'duel', off: this.off, a, d, fresh, three: c.three, see: mine ? c.aSee : c.dSee, foe: mine ? c.dCard : c.aCard, ult: mine ? c.ult : c.dult, late: this.late(), canPass: mine && c.passes < 1 };
  }
  // 성공 확률: 화면의 예상치와 실제 판정이 같은 식을 쓴다
  prob(a, d, ac, dc, u, du) {
    const sa = this.S(a), sd = this.S(d), three = ac == 'tec' && this.cur.three && !(u && a.ult[1] != 'tec'), r = this.o.rule || {}; let A = cardStat(sa, ac), D = defStat(sd, dc) * (this.T[d.t].tac?.def == 'press' ? 1.04 : 1);
    if (u) A = Object.entries(a.ult[2]).reduce((s, [i, w]) => s + sa.st[i] * w, 0) * 1.05;
    let p = (three ? .37 : ac == 'pow' ? .53 : .51) + (A - D) / (A + D + 60) * 1.15 + (this.cur.feed || 0); const ctr = BEATS[ac] == dc ? 1 : BEATS[dc] == ac ? -1 : 0;
    p += ctr * .17 + this.bond[a.t].card[ac] * .5 - this.bond[d.t].card[dc] * .4 + skillSum(a, 'a', ac) - skillSum(d, 'd', dc) + (three ? skillSum(a, 'three') : 0) + (u ? .16 + (a.ultUp || 0) + skillSum(a, 'ultp') : 0) - (du ? .22 : 0);
    if (this.late()) p += skillSum(a, 'late') - skillSum(d, 'late'); if (this.half == 1 && this.t > this.o.half - 120) p += skillSum(a, 'early'); if (this.score[a.t] < this.score[d.t]) p += skillSum(a, 'behind');
    if (a.t == 0) { if (r.card == ac) p += r.v; if (r.three && three) p += r.three; } return { p: cl(p, .05, .95), ctr, three };
  }
  resolve(ch) { // ch: {card, ult} 또는 {pass:번호} 또는 null(자동)
    const c = this.cur, A = this.T[this.off], B = this.T[1 - this.off], a = A.ps[c.h], d = B.ps[c.h], mine = this.off == 0, r = this.o.rule || {}; let u = c.ult, du = c.dult && rnd() < .6;
    if (ch?.pass != null) { const q = A.ps[ch.pass], ok = rnd() < cl(.9 + (this.S(a).st[2] - this.S(d).st[2]) / 2500, .72, .98); this.t -= 5; a.en = Math.min(100, a.en + 6); if (ok) { c.h = ch.pass; c.passes++; c.feed = .06 + skillSum(a, 'feed'); return { kind: 'pass', ok, a, to: q, off: this.off }; } d.stl++; d.en = Math.min(100, d.en + 14); this.swap(); return { kind: 'pass', ok, a, to: q, d, off: 1 - (1 - this.off) }; }
    if (ch) { if (mine) { c.aCard = ch.card; u = ch.ult ? 1 : 0; } else { c.dCard = ch.card; du = ch.ult ? 1 : 0; } }
    if (u) c.aCard = a.ult[1]; const { p, ctr, three } = this.prob(a, d, c.aCard, c.dCard, u, du), ok = rnd() < p, pts = three ? 3 : 2;
    const eg = (x, n) => { x.en = Math.min(100, x.en + n * (1 + skillSum(x, 'en') + (x.enUp || 0) + this.bond[x.t].iq) * (x.t == 0 && r.en ? r.en : 1)); }, tire = (x, n) => { x.hp = Math.max(0, x.hp - n * (1 - skillSum(x, 'sta')) * (r.sta || 1)); };
    if (u) a.en = 0; else eg(a, 14 + (ok ? 8 : 0) + (ctr > 0 ? 10 : 0)); if (du) d.en = 0; else eg(d, 12 + (ok ? 0 : 10) + (ctr < 0 ? 10 : 0));
    tire(a, 15 + (ctr < 0 ? 9 : 0)); tire(d, 13 + (ctr > 0 ? 9 : 0)); this.T.forEach(t => t.ps.forEach(x => { if (x != a && x != d) x.hp = Math.min(100, x.hp + 2.2 + x.st[3] / 170); }));
    const ev = { kind: 'shot', off: this.off, a, d, aCard: c.aCard, dCard: c.dCard, p, ctr, three, ok, pts: ok ? pts : 0, ult: u, dult: du, act: u ? a.ult[0] : actName(a, c.aCard, three), feed: c.passes }; this.t -= 14 + rnd() * 9;
    if (ok) { this.score[this.off] += pts; a.pts += pts; if (u) this.fx(a, a.ult[3]); this.swap(); }
    else if (ctr < 0 || rnd() < .22) { ev.stop = c.dCard; d.stl++; this.swap(); }
    else { const pw = (T, k) => T.ps.reduce((s, x) => s + this.S(x).st[1] * (x.pos == 'C' ? 1.4 : x.pos == 'PF' ? 1.2 : .6) * (1 + skillSum(x, 'reb')), 0) * k, o1 = pw(A, .42), d1 = pw(B, 1), of = rnd() < o1 / (o1 + d1), T = of ? A : B, q = T.ps[wpick(T.ps.map(x => x.st[1] * (x.pos == 'C' ? 3 : x.pos == 'PF' ? 2.3 : .8)))]; q.rb++; eg(q, 8); ev.reb = q; ev.oreb = of; if (of) { c.h = q.i; c.passes = 0; c.feed = 0; } else this.swap(); }
    ev.score = [...this.score]; ev.t = this.t; ev.half = this.half; return ev;
  }
  fx(a, f) { const T = this.T[a.t], O = this.T[1 - a.t]; if (f.buff) this.buff[a.t][f.buff[0]] = Math.min(.3, this.buff[a.t][f.buff[0]] + f.buff[1]); if (f.foe) this.buff[1 - a.t][f.foe[0]] = Math.max(-.3, this.buff[1 - a.t][f.foe[0]] - f.foe[1]); if (f.heal) a.hp = Math.min(100, a.hp + f.heal); if (f.heal2) T.ps.forEach(p => p.hp = Math.min(100, p.hp + f.heal2)); if (f.en) a.en = f.en; if (f.team) T.ps.forEach(p => p != a && (p.en = Math.min(100, p.en + f.team))); if (f.foeEn) O.ps[a.i].en = Math.max(0, O.ps[a.i].en - f.foeEn); }
  swap() { this.off = 1 - this.off; this.cur = null; }
  auto() { for (let n = 0; n < 400; n++) { const e = this.next(); if (e.type == 'end') break; if (e.type == 'duel') this.resolve(null); } return this.score; }
}
