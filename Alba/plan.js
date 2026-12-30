if (typeof require !== "undefined" && typeof EX === "undefined") Object.assign(globalThis, require("./exercises.js"));
/* Motore del programma: dal profilo ai livelli, dai livelli alle sedute. Nessun accesso alla pagina. */
const FAM = { push: 'Spinta', vpush: 'Spinta verticale e dip', pull: 'Tirata', legs: 'Gambe', hinge: 'Catena posteriore', core: 'Addome dinamico', coreS: 'Addome in tenuta', cond: 'Condizionamento' };
const GOAL = { def: 'Dimagrire e definire', forza: 'Forza', massa: 'Massa muscolare', cond: 'Fiato e resistenza', gen: 'Stare bene', skill: 'Imparare una skill' };
const SKILL = { trazione: ['Prima trazione', ['scap', 'negative', 'chinup', 'pullup']], verticale: ['Verticale', ['pike', 'handstand']], lsit: ['L-sit', ['tucksit', 'lsit']], lever: ['Front lever', ['hollow', 'tucklever', 'frontlever']], muscle: ['Muscle-up', ['negative', 'pullup', 'muscleup']] };
const SCHEME = { def: [8, 13, 45], forza: [5, 8, 110], massa: [8, 13, 75], cond: [12, 18, 30], gen: [8, 12, 60], skill: [5, 9, 90] };
const ladder = f => Object.values(EX).filter(e => e.fam === f && e.d).sort((a, b) => a.d - b.d);
const usable = (p, e) => (!e.eq || (p.eq || []).includes(e.eq)) && !e.no.some(z => (p.no || []).includes(z)) && !(p.soft && (e.imp || e.d > 5)) && !(e.imp && lowImpact(p)) && !(p.soft && e.id === 'handstand');
const lowImpact = p => !!(p.soft || (p.age && p.age >= 62) || (p.w && p.hgt && p.w / (p.hgt / 100) ** 2 >= 31));

/* livelli 0-10 per famiglia; i test pesano più della percezione */
function startLevels(p) {
  const b = { 0: 1.6, 1: 2.8, 2: 5.2, 3: 7.6 }[p.lv ?? 1], st = (v, t) => { if (v == null) return null; let r = t[0][1]; for (const [k, l] of t) if (v >= k) r = l; return r; };
  const age = !p.age ? 0 : p.age >= 65 ? -1 : p.age >= 50 ? -.4 : 0, cl = v => Math.max(1, Math.min(9.5, +(v + age).toFixed(1)));
  const pu = st(p.tPush, [[0, 2], [2, 2.6], [6, 4], [16, 5.6], [26, 6.5], [40, 7.5]]), pl = st(p.tPull, [[0, 3], [1, 4.6], [3, 5.6], [6, 6.2], [12, 7.6], [20, 9]]), ck = st(p.tPlank, [[0, 1.2], [25, 2.2], [50, 3.4], [90, 5], [150, 7]]);
  return { push: cl(pu ?? b), vpush: cl((pu ?? b) - .3), pull: cl(pl ?? b), legs: cl(b), hinge: cl(b), core: cl(ck ?? b), coreS: cl(ck ?? b), cond: cl(b) };
}
const T = {
  A: ['Corpo intero A', ['legs', 'push', 'pull', 'hinge', 'core', 'coreS', 'calf']], B: ['Corpo intero B', ['pull', 'vpush', 'legs-', 'core', 'hinge', 'push-', 'coreS']], C: ['Corpo intero C', ['push', 'legs', 'pull-', 'coreS', 'vpush', 'hinge', 'core']],
  U: ['Parte alta', ['push', 'pull', 'vpush', 'pull-', 'core', 'push-', 'coreS']], L: ['Gambe e addome', ['legs', 'hinge', 'legs-', 'core', 'coreS', 'calf', 'wall']],
  P: ['Spinta', ['push', 'vpush', 'push-', 'coreS', 'vpush-', 'core']], T: ['Tirata', ['pull', 'pull-', 'core', 'grip', 'hinge', 'coreS']], K: ['Fiato', ['cond', 'legs', 'core', 'cond-', 'push', 'hinge']]
};
const SPLIT = { 1: 'A', 2: 'AB', 3: 'ABC', 4: 'ULUL', 5: 'PTLUK', 6: 'PTLPTL' };
function pick(p, lv, slot, used) {
  const lo = slot.endsWith('-'), f = slot.replace('-', ''), alias = { calf: ['calf'], wall: ['wallsit'], grip: ['deadhang'] }[f];
  let L = (alias ? alias.map(i => EX[i]) : ladder(f)).filter(e => usable(p, e) && !used.has(e.id)); if (!L.length) return null; if (alias) return L[0].id;
  if (f === 'pull' && L.some(e => e.eq) && (p.lv > 0 || lv.pull > 2)) { const q = L.filter(e => e.eq); if (q.length) L = q; }
  let i = 0; L.forEach((e, k) => { if (e.d <= lv[f] + .01) i = k; }); if (lo && i > 0) i--; return L[i].id;
}
/* prescrizione di un esercizio nella settimana w (0-3, la 4ª è di scarico) */
function dose(p, ex, w, adj) {
  const e = EX[ex], [a, b, rest] = SCHEME[p.goal] || SCHEME.gen, lvl = p.lv ?? 1; let sets = lvl === 0 ? 2 : lvl === 3 ? 4 : 3; sets += w === 2 ? 1 : w === 3 ? -1 : 0; sets = Math.max(2, sets); const j = (adj && adj[ex]) || 0;
  if (e.kind !== 'reps') { let s = (e.hold || 30) * (lvl === 0 ? .7 : lvl >= 2 ? 1.2 : 1) * (w === 3 ? .8 : 1 + w * .1) + j * 4; if (ex === 'plank' && p.tPlank) s = Math.max(s, p.tPlank * .6 + j * 4); return { ex, sets, n: Math.max(6, Math.round(s / (e.uni ? 10 : 5)) * (e.uni ? 10 : 5)) || 6, rest: Math.min(rest, 75), t: 1 }; }
  let r = (a + (b - a) * .35) * Math.max(.45, e.x); const mt = { pushup: p.tPush, pullup: p.tPull, chinup: p.tPull }[ex]; if (mt) r = Math.min(r * 1.4, Math.max(2, mt * .65));
  r = Math.round(r + (w === 3 ? -1 : w) + j); return { ex, sets, n: Math.max(ex === 'muscleup' ? 1 : 2, r) + (e.alt && Math.max(2, r) % 2 ? 1 : 0), rest };
}
const stepTime = q => { const e = EX[q.ex]; return (q.t ? q.n : q.n * e.len * (e.uni ? 2 : 1)) + 6; };
function warmup(p) { const all = ['armcircles', 'march', 'catcow', 'inchworm', 'hipopen', lowImpact(p) ? 'birddog' : 'jack'].filter(i => usable(p, EX[i]) && EX[i].kind !== 'reps'); return all.slice(0, p.min >= 40 ? 6 : p.min >= 25 ? 5 : 3); }
function cooldown(p, m) { const L = ['child', 'chestopen', 'hipflex', 'cobra', 'fold', 'quadst'].filter(i => usable(p, EX[i])); return (m === 'L' ? [...L].reverse() : L).slice(0, p.min >= 35 ? 4 : p.min >= 20 ? 3 : 2); }
function workout(st, w, d) {
  const p = st.p, k = SPLIT[p.days.length] || 'ABC', c = k[d % k.length], [name, slots] = T[c], used = new Set(), ex = [], wu = warmup(p), cd = cooldown(p, c); let budget = p.min * 60 - wu.length * 33 - cd.length * 33;
  const add = id => { if (!id || used.has(id)) return; used.add(id); const q = dose(p, id, w, st.adj); let c2 = q.sets * (stepTime(q) + q.rest * .85); if (ex.length >= 2 && c2 > budget + 60) { q.sets = 2; c2 = 2 * (stepTime(q) + q.rest * .85); if (c2 > budget + 90) return; } budget -= c2; ex.push(q); };
  if (p.goal === 'skill' && p.skill) { const L = SKILL[p.skill][1].map(i => EX[i]).filter(e => usable(p, e)), f = e => st.lv[e.fam] ?? 3; if (L.length) { let t = L[0]; for (const e of L) if (e.d <= f(e) + .6) t = e; add(t.id); } }
  /* definizione: forza con recuperi brevi e un finale di fiato, che ha il tempo riservato in anticipo */
  let last = null; if (p.goal === 'def') { add(pick(p, st.lv, 'cond', used)); last = ex.pop() || null; }
  const sl = [...slots]; if (p.goal === 'cond' && c !== 'K') sl.splice(2, 0, 'cond'); for (const s of sl) { if (budget < 60 && ex.length > 2) break; add(pick(p, st.lv, s, used)); }
  if (w !== 3) for (let r = 0; r < 3; r++) for (const q of ex) { const c1 = stepTime(q) + q.rest * .85; if (budget > c1 && q.sets < (p.soft ? 4 : 5)) { q.sets++; budget -= c1; } }
  if (last) ex.push(last);
  const min = Math.round((p.min * 60 - Math.max(0, budget)) / 60); return { w, d, c, name, ex, wu, cd, min, circuit: p.goal === 'cond' };
}
/* coda della seduta */
function queue(wo) {
  const Q = [], P = (o) => Q.push(o); wo.wu.forEach((x, i) => P({ b: 'Riscaldamento', ex: x, t: 1, n: 30, rest: 0, set: 1, of: 1, g: 'w' + i }));
  if (wo.circuit) { const R = Math.max(...wo.ex.map(e => e.sets)); for (let r = 1; r <= R; r++) wo.ex.forEach((e, i) => { if (r <= e.sets) P({ b: 'Giro ' + r + ' di ' + R, ex: e.ex, t: e.t, n: e.n, rest: i === wo.ex.length - 1 ? 75 : e.rest, set: r, of: e.sets, g: 'e' + i }); }); }
  else wo.ex.forEach((e, i) => { for (let s = 1; s <= e.sets; s++) P({ b: 'Allenamento', ex: e.ex, t: e.t, n: e.n, rest: e.rest, set: s, of: e.sets, g: 'e' + i }); });
  wo.cd.forEach((x, i) => P({ b: 'Defaticamento', ex: x, t: 1, n: 30, rest: 0, set: 1, of: 1, g: 'c' + i })); const last = Q.map(q => q.g[0]).lastIndexOf('e'); if (last >= 0) Q[last].rest = 15; return Q;
}
/* dopo la seduta: aggiorna carichi e livelli; restituisce gli sblocchi */
function adapt(st, res) { // res: {ex: {e:-1|0|1, ok:quota completata}}
  const up = []; for (const [id, r] of Object.entries(res)) {
    const e = EX[id]; if (!FAM[e.fam]) continue; let a = st.adj[id] || 0; const v = r.ok < .7 ? -1 : r.e; if (v > 0) a += 1; else if (v < 0) a -= 1; else if (r.ok >= 1) a += .34;
    const L = ladder(e.fam).filter(x => usable(st.p, x)), i = L.indexOf(e);
    if (a >= 4 && i >= 0 && i < L.length - 1 && L[i + 1].d > st.lv[e.fam]) { st.lv[e.fam] = L[i + 1].d; a = 1; up.push(L[i + 1].id); } else if (a <= -3 && i > 0) { st.lv[e.fam] = L[i - 1].d; a = 0; } st.adj[id] = +Math.max(-4, Math.min(8, a)).toFixed(2);
  } return up;
}
if (typeof module !== 'undefined') module.exports = { startLevels, workout, queue, adapt, usable };
