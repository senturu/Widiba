/* Scena 3D: figura con cinematica inversa, terrazza, mare e sole che sorge. */
const Stage = (() => {
  if (!window.THREE) return null;
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  let ren, scene, cam, fig, sky, key, rim, hemi, clock = 0, last = 0, on = true, ok = false;
  let ex = EX.wave, tm = 0, drive = null, prev = null, blend = 1, lastPose = null, yaw = 0, yawT = 0, sideFix = null;
  let reg = { x: 0, y: 0, w: 1, h: 1 }, view = { d: 5, y: 1, x: 0, ox: 0, oy: 0 }, goal = { ...view }, orbit = { az: 0, el: 4, taz: 0, tel: 4, idle: 0 }, sun = .15, sunT = .15;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const HOT = new T.Color('#ff3d1f'), WARM = new T.Color('#ff9a5c'), SKIN = new T.Color('#f3dccb'), SHORT = new T.Color('#5b1530');
  const act = {}; let female = false, look = { ...CHARS.elio }, spin = 0, tail = null; const tailD = V(0, -1, 0), tailH = V();

  /* ---------- corpo ---------- */
  const DARK = new T.Color('#1b0b12'), parts = [], mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0 });
  function paint(g, zones, base) { g.userData = { zones, base }; parts.push(g); }
  function limb(len, prof, zone, base) { // profilo lungo Y, X locale = lato dell'articolazione
    const N = 14, M = 20, pos = [], idx = [], z = [], b = [];
    const rad = v => { let i = 0; while (i < prof.length - 2 && v > prof[i + 1][0]) i++; const [a, r] = prof[i], [c, q] = prof[i + 1], u = (v - a) / (c - a), s = u * u * (3 - 2 * u); return r + (q - r) * s; };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const v = i / N, f = j / M * TAU, c = Math.cos(f), s = Math.sin(f), r = rad(v); const o = zone(v, c, s) || []; pos.push(c * r * (o[2] || 1), v * len, s * r); z.push([o[0], o[1] || 0]); b.push(base(v, c)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, c = a + M + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx); g.computeVertexNormals(); paint(g, z, b);
    const m = new T.Mesh(g, mat); m.castShadow = true; m.matrixAutoUpdate = false; return m;
  }
  function ball(r, zone, base = SKIN) { const g = new T.SphereGeometry(r, 20, 16), n = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); paint(g, Array.from({ length: n }, () => [zone, zone ? 1 : 0]), Array.from({ length: n }, () => base)); const m = new T.Mesh(g, mat); m.castShadow = true; return m; }
  const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const B = {};
  const RN = 26, RM = 32;
  const prof = () => female
    ? [[-.17, .06, .06], [-.1, .142, .098], [.04, .172, .106], [.18, .152, .097], [.38, .108, .078], [.52, .122, .086], [.7, .143, .096], [.85, .153, .088], [.95, .098, .066], [1.02, .049, .049], [1.1, .043, .045]]
    : [[-.17, .06, .06], [-.08, .125, .095], [.05, .15, .108], [.18, .145, .098], [.36, .132, .09], [.52, .146, .1], [.7, .176, .115], [.85, .186, .1], [.95, .125, .078], [1.02, .062, .06], [1.1, .054, .055]];
  let PR;
  const pr = v => { let i = 0; while (i < PR.length - 2 && v > PR[i + 1][0]) i++; const [a, w, d] = PR[i], [b, q, e] = PR[i + 1]; let u = (v - a) / (b - a); u = u * u * (3 - 2 * u); return [w + (q - w) * u, d + (e - d) * u]; };
  function buildTorso() {
    const n = (RN + 1) * (RM + 1), idx = [], z = [], b = [];
    for (let i = 0; i <= RN; i++) for (let j = 0; j <= RM; j++) {
      const v = -.17 + 1.27 * i / RN, f = j / RM * TAU, fr = Math.cos(f), sd = Math.abs(Math.sin(f)); let q = [null, 0];
      const c = [['petto', fr > 0 ? bump(v, .73, .13) * fr ** .6 : 0], ['addome', fr > 0 ? bump(v, .4, .18) * bump(sd, 0, .7) : 0], ['obliqui', bump(v, .38, .15) * bump(sd, 1, .35)], ['dorso', fr < 0 ? bump(v, .7, .2) * (-fr) ** .4 : bump(v, .62, .12) * bump(sd, 1, .2)], ['lombari', fr < 0 ? bump(v, .3, .13) * (-fr) : 0], ['glutei', fr < 0 ? bump(v, .03, .14) * (-fr) ** .5 : 0]];
      for (const k of c) if (k[1] > q[1]) q = k;
      z.push(q); b.push(v < .24 || (female && v > .55 && v < .82) ? SHORT : SKIN);
    }
    for (let i = 0; i < RN; i++) for (let j = 0; j < RM; j++) { const a = i * (RM + 1) + j, c = a + RM + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); paint(g, z, b);
    const m = new T.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false; return m;
  }
  function buildBody() {
    parts.length = 0; if (fig.userData.body) { fig.userData.body.traverse(m => m.geometry?.dispose()); fig.remove(fig.userData.body); } SKIN.set(SKINS[look.skin][1]); SHORT.set(KITS[look.kit][1]); const ACC = KITS[look.kit][2];
    const G = new T.Group(); fig.userData.body = G; fig.add(G); PR = prof(); const k = female ? .84 : 1.04, q = female ? .94 : 1.03;
    B.torso = buildTorso(); G.add(B.torso);
    for (const s of ['R', 'L']) {
      const o = B[s] = {};
      o.ua = limb(.29, [[0, .05 * k], [.3, .054 * k], [.65, .046 * k], [1, .037 * k]], (v, c) => { const w = bump(v, .45, .32) * Math.min(1, Math.abs(c) * 1.4); return [c > 0 ? 'tricipiti' : 'bicipiti', w, 1 + .1 * w]; }, () => SKIN);
      o.fa = limb(.26, [[0, .037 * k], [.25, .043 * k], [.7, .031 * k], [1, .025 * k]], v => ['avambracci', bump(v, .35, .35)], () => SKIN);
      o.th = limb(.44, [[0, female ? .086 : .08], [.25, female ? .087 : .088], [.65, .066 * q], [1, .049 * q]], (v, c) => { const w = bump(v, .5, .36) * Math.min(1, Math.abs(c) * 1.5); return [c > 0 ? 'quadricipiti' : 'femorali', w, 1 + .1 * w]; }, v => female || v < .52 ? SHORT : SKIN);
      o.sh = limb(.42, [[0, .048 * q], [.28, .055 * q], [.62, .039 * q], [1, .03 * q]], (v, c) => { const w = c < 0 ? bump(v, .3, .24) * -c : 0; return ['polpacci', w, 1 + .28 * w]; }, v => female && v < .72 ? SHORT : SKIN);
      o.de = ball(.066 * k, 'spalle'); o.el = ball(.037 * k); o.kn = ball(.05 * q, null, female ? SHORT : SKIN); o.hi = ball(female ? .092 : .084, null, SHORT); o.wr = ball(.026 * k);
      o.ha = ball(1); o.ha.matrixAutoUpdate = false;
      const F = new T.Group(), sole = new T.Mesh(new T.CapsuleGeometry(.041, .15, 6, 14), new T.MeshStandardMaterial({ color: '#fff3e6', roughness: .7 })), up = new T.Mesh(new T.SphereGeometry(1, 18, 14), new T.MeshStandardMaterial({ color: ACC, roughness: .55 }));
      sole.rotation.z = Math.PI / 2; sole.scale.set(.42, 1, 1); sole.position.set(.055, -.06, 0); up.scale.set(.112, .043, .042); up.position.set(.045, -.035, 0); const hl = new T.Mesh(new T.SphereGeometry(.043, 14, 12), up.material); hl.position.set(-.01, -.012, 0);
      F.add(sole, up, hl); F.children.forEach(m => m.castShadow = true); F.matrixAutoUpdate = false; o.ft = F;
      G.add(o.ua, o.fa, o.th, o.sh, o.de, o.el, o.kn, o.hi, o.wr, o.ha, F);
    }
    const H = B.head = new T.Group(), sk = new T.MeshStandardMaterial({ color: SKIN, roughness: .62 }), band = new T.MeshStandardMaterial({ color: ACC, roughness: .6 }), hair = new T.MeshStandardMaterial({ color: look.hc, roughness: .82 }), dark = new T.MeshStandardMaterial({ color: DARK, roughness: .3 });
    const add = (g, m, p, s) => { const q = new T.Mesh(g, m); q.position.set(...p); q.scale.set(...s); q.castShadow = true; H.add(q); return q; }, S = new T.SphereGeometry(1, 28, 22);
    add(S, sk, [0, .02, 0], [.095, .113, .083]); add(S, sk, [.022, -.045, 0], [.068, .062, .058]); add(S, sk, [.096, -.012, 0], [.017, .022, .014]); add(S, sk, [-.005, 0, .083], [.018, .027, .01]); add(S, sk, [-.005, 0, -.083], [.018, .027, .01]);
    for (const z of [1, -1]) { add(S, dark, [.0865, .017, .033 * z], [.007, .0125, .0095]); const b = add(S, hair, [.09, .04, .034 * z], [.006, .0045, .018]); b.rotation.x = .1 * z; }
    if (female) add(S, new T.MeshStandardMaterial({ color: new T.Color(SKIN).lerp(new T.Color('#b5303a'), .55), roughness: .5 }), [.0865, -.048, 0], [.006, .0055, .02]);
    const cap = (x, y, a, b, c, l = .47) => add(new T.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI * l), hair, [x, y, 0], [a, b, c]), h = look.hair; tail = null;
    if (h === 'rasati') cap(-.006, .03, .0965, .108, .0855, .45); else { cap(-.007, .035, .099, .108, .088); add(S, hair, [-.03, .02, 0], [.076, .085, .084]); }
    if (h === 'coda') { add(S, band, [-.108, .072, 0], [.02, .024, .024]); tail = new T.Group(); tail.position.set(-.118, .076, 0); [[.03, .033], [.085, .036], [.145, .031], [.2, .021], [.24, .011]].forEach(([y, w]) => { const m = new T.Mesh(S, hair); m.position.y = y; m.scale.set(w, .045, w); m.castShadow = true; tail.add(m); }); H.add(tail); }
    if (h === 'ricci') for (let i = 0; i < 46; i++) { const y = 1 - i / 46 * 1.25, a = i * 2.4, w = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * w; if (x > .35 && y < .5) continue; add(S, hair, [-.022 + x * .108, .045 + y * .112, Math.sin(a) * w * .112], [.036, .036, .036]); }
    if (h === 'mossi') for (let i = 0; i < 26; i++) { const y = 1 - i / 26 * .8, a = i * 2.4, w = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * w; add(S, hair, [-.006 + x * .088, .052 + y * .088, Math.sin(a) * w * .08], [.03, .024, .03]); }
    if (h === 'caschetto') { add(S, hair, [-.03, -.012, 0], [.084, .105, .099]); for (const z of [1, -1]) add(S, hair, [.012, -.022, .078 * z], [.05, .074, .022]); add(S, hair, [.052, .078, .012], [.05, .032, .07]); }
    if (look.beard) add(S, hair, [.012, -.062, 0], [.073, .052, .0635]);
    if (look.band) { const t = add(new T.TorusGeometry(.0895, .0135, 10, 40), band, [-.001, .052, 0], [1.03, .9, 1.1]); t.rotation.x = Math.PI / 2; }
    H.matrixAutoUpdate = false; G.add(H); tint(1);
  }
  const col = new T.Color();
  function tint(p) { for (const g of parts) { const { zones, base } = g.userData, a = g.attributes.color.array; for (let i = 0; i < zones.length; i++) { const [z, w] = zones[i], l = act[z] || 0; col.copy(base[i]); if (l && w > .05) col.lerp(l > .8 ? HOT : WARM, Math.min(1, w * 1.15) * (l > .8 ? p : .62)); a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.attributes.color.needsUpdate = true; } }

  /* ---------- pose ---------- */
  const side = z => z, UP = V(0, 1, 0);
  function frame(o) { // assi del busto
    const dir = a => V(sn(a), cs(a), 0), d = dir(o.a), c = dir(o.c ?? o.a), s = V(0, 0, 1).applyAxisAngle(d, (o.r || 0) * D), p = V(...o.p);
    const mid = p.clone().addScaledVector(d, .23), nk = mid.clone().addScaledVector(c, .27); return { d, c, s, p, mid, nk };
  }
  function resolve(o) {
    if (o.mix) return blendP(resolve(o.mix[0]), resolve(o.mix[1]), o.mix[2]);
    const F = frame(o), out = { p: F.p, a: o.a, c: o.c ?? o.a, r: o.r || 0, n: o.n || 0 };
    for (const [k, g] of [['R', 1], ['L', -1]]) {
      const q = { ...o, ...(o[k] || {}) }; if (o[k]) { if (o[k].hs) q.h = null; if (o[k].h) q.hs = null; if (o[k].fs) q.f = null; if (o[k].f) q.fs = null; }
      const w = a => V(a[0], a[1], a[2] * g), sh = F.nk.clone().addScaledVector(F.c, -.05).addScaledVector(F.s, .185 * g), hp = F.p.clone().addScaledVector(F.d, -.04).addScaledVector(F.s, .09 * g);
      const vec = a => a == null ? V() : Array.isArray(a) ? w(a).normalize() : V(cs(a), sn(a), 0);
      out[k] = { h: q.h ? w(q.h) : w(q.hs).add(sh), e: w(q.e).normalize(), f: q.f ? w(q.f) : w(q.fs).add(hp), k: w(q.k).normalize(), ft: vec(q.ft), hd: vec(q.hd) };
    }
    return out;
  }
  const L3 = (a, b, t) => a.clone().lerp(b, t);
  function blendP(A, C, t) { const o = { p: L3(A.p, C.p, t), a: mx(A.a, C.a, t), c: mx(A.c, C.c, t), r: mx(A.r, C.r, t), n: mx(A.n, C.n, t) }; for (const k of ['R', 'L']) { o[k] = {}; for (const f of ['h', 'e', 'f', 'k', 'ft', 'hd']) o[k][f] = L3(A[k][f], C[k][f], t); } return o; }
  function mirror(o) { const m = v => V(v.x, v.y, -v.z), q = { ...o, p: m(o.p), r: -o.r }; for (const [a, b] of [['R', 'L'], ['L', 'R']]) { q[a] = {}; for (const f in o[b]) q[a][f] = m(o[b][f]); } return q; }
  function poseAt(e, time, sd) { const f = phase(e, time); let o = resolve(e.pose(f.t, f.w)); const s = sd != null ? sd : e.alt ? f.i % 2 : 0; return s ? mirror(o) : o; }
  function ik(a, t, l1, l2, pole) {
    const v = t.clone().sub(a), dd = Math.max(.05, Math.min(v.length(), l1 + l2 - .002)); v.normalize(); const x = pole.clone().addScaledVector(v, -pole.dot(v)); if (x.lengthSq() < 1e-4) x.set(v.y, -v.x, .01); x.normalize();
    const c = (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), s = Math.sqrt(Math.max(0, 1 - c * c));
    return { j: a.clone().addScaledVector(v, l1 * c).addScaledVector(x, l1 * s), e: a.clone().addScaledVector(v, dd), x };
  }
  const M4 = new T.Matrix4();
  function put(m, a, b, x) { const y = b.clone().sub(a).normalize(), q = x.clone().addScaledVector(y, -x.dot(y)).normalize(), z = q.clone().cross(y); m.matrix.makeBasis(q, y, z).setPosition(a); }
  function apply(o) {
    const F = frame({ ...o, p: o.p.toArray() }), g = B.torso.geometry, P = g.attributes.position.array, bez = (t) => { const a = F.p, b = F.mid, c = F.nk; return t <= 0 ? a.clone().addScaledVector(F.d, t * .5) : t >= 1 ? c.clone().addScaledVector(F.c, (t - 1) * .5) : a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t); }; let k = 0;
    for (let i = 0; i <= RN; i++) {
      const v = -.17 + 1.27 * i / RN, c = bez(v), tn = F.d.clone().lerp(F.c, Math.min(1, Math.max(0, v))).normalize(), s = F.s.clone().addScaledVector(tn, -F.s.dot(tn)).normalize(), fr = tn.clone().cross(s), [w, d] = pr(v);
      for (let j = 0; j <= RM; j++) { const f = j / RM * TAU, a = Math.cos(f), b = Math.sin(f); let r = d * a; if (a > 0) r += bump(v, .72, .09) * (female ? .042 : .02) * a * bump(Math.abs(b), .5, .4); else r += bump(v, .02, .1) * .045 * a * bump(Math.abs(b), .5, .45); P[k++] = c.x + s.x * w * b + fr.x * r; P[k++] = c.y + s.y * w * b + fr.y * r; P[k++] = c.z + s.z * w * b + fr.z * r; }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const J = [];
    for (const [q, sg] of [['R', 1], ['L', -1]]) {
      const b = B[q], t = o[q], sh = F.nk.clone().addScaledVector(F.c, -.05).addScaledVector(F.s, (female ? .165 : .185) * sg), hp = F.p.clone().addScaledVector(F.d, -.04).addScaledVector(F.s, .09 * sg);
      const A = ik(sh, t.h, .29, .26, t.e), G = ik(hp, t.f, .44, .42, t.k);
      put(b.ua, sh, A.j, A.x); put(b.fa, A.j, A.e, A.x); put(b.th, hp, G.j, G.x); put(b.sh, G.j, G.e, G.x);
      b.de.position.copy(sh); b.el.position.copy(A.j); b.kn.position.copy(G.j); b.hi.position.copy(hp); b.wr.position.copy(A.e);
      const fd = A.e.clone().sub(A.j).normalize(), hd = t.hd.lengthSq() > .1 ? t.hd.clone().normalize() : fd, hy = fd.clone().addScaledVector(hd, -fd.dot(hd)); if (hy.lengthSq() < .01) hy.copy(F.s).addScaledVector(hd, -F.s.dot(hd)); hy.normalize(); const hz = hd.clone().cross(hy);
      b.ha.matrix.makeBasis(hd.clone().multiplyScalar(.062), hy.clone().multiplyScalar(.022), hz.multiplyScalar(.038)).setPosition(A.e.clone().addScaledVector(hd, .04));
      const x = t.ft.clone().normalize(), y = G.j.clone().sub(G.e).normalize(); y.addScaledVector(x, -y.dot(x)); if (y.lengthSq() < .01) y.set(-x.y, x.x, 0); y.normalize(); b.ft.matrix.makeBasis(x, y, x.clone().cross(y)).setPosition(G.e);
      J.push(sh, A.j, A.e.clone().addScaledVector(hd, .09), hp, G.j, G.e.clone().addScaledVector(x, .15), G.e);
    }
    const ha = o.c + o.n, hy = V(sn(ha), cs(ha), 0), hs = F.s.clone().addScaledVector(hy, -F.s.dot(hy)).normalize(), hx = hy.clone().cross(hs), hc = F.nk.clone().addScaledVector(F.c, .06).addScaledVector(hy, .105).addScaledVector(hx, .012);
    B.head.matrix.makeBasis(hx.clone().multiplyScalar(1.07), hy.clone().multiplyScalar(1.07), hs.clone().multiplyScalar(1.07)).setPosition(hc); J.push(hc.clone().addScaledVector(hy, .13)); if (tail) { const v = hc.clone().sub(tailH); tailH.copy(hc); const g = hc.y < .4 ? hy.clone() : V(0, -1, 0).addScaledVector(hx, -.5); if (v.length() < .2) g.addScaledVector(v, -14); tailD.lerp(g.normalize(), .14).normalize(); const l = V(tailD.dot(hx), tailD.dot(hy), tailD.dot(hs)); tail.quaternion.setFromUnitVectors(UP, l); } return J;
  }

  /* ---------- scena ---------- */
  const props = {};
  function buildProps() {
    const st = new T.MeshStandardMaterial({ color: '#c9b2a8', roughness: .28, metalness: .75 }), wood = new T.MeshStandardMaterial({ color: '#c96f45', roughness: .7 }), con = new T.MeshStandardMaterial({ color: '#c0705f', roughness: .95 });
    const rod = (r, l, x, y, z, ax, m = st) => { const q = new T.Mesh(new T.CylinderGeometry(r, r, l, 18), m); if (ax === 'z') q.rotation.x = Math.PI / 2; if (ax === 'x') q.rotation.z = Math.PI / 2; q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; }, box = (w, h, d, x, y, z, m) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
    const G = (n, ...a) => { const g = new T.Group(); g.add(...a); g.visible = false; props[n] = g; fig.add(g); };
    G('bar', rod(.018, 1.7, 0, BAR, 0, 'z'), rod(.04, BAR + .1, 0, BAR / 2 + .05, .85), rod(.04, BAR + .1, 0, BAR / 2 + .05, -.85));
    G('lowbar', rod(.018, 1.5, 0, .95, 0, 'z'), rod(.035, 1.02, 0, .51, .75), rod(.035, 1.02, 0, .51, -.75));
    G('pbars', ...[.27, -.27].flatMap(z => [rod(.02, 1.5, 0, 1.06, z, 'x'), rod(.028, 1.06, .62, .53, z), rod(.028, 1.06, -.62, .53, z)]));
    G('mini', ...[.23, -.23].flatMap(z => [rod(.017, .42, 0, .25, z, 'x', wood), rod(.014, .25, .15, .125, z, 'y', wood), rod(.014, .25, -.15, .125, z, 'y', wood)]));
    G('bench', box(.38, .06, 1.15, 0, .42, 0, wood), box(.3, .39, .07, 0, .195, .42, con), box(.3, .39, .07, 0, .195, -.42, con));
    G('wall', box(.12, 2.25, 1.75, .06, 1.125, 0, con));
  }
  const skyFrag = `varying vec3 vD;uniform float p,tm;uniform vec3 S;
  float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 q){return n(q)*.5+n(q*2.1)*.25+n(q*4.3)*.125+n(q*8.7)*.0625;}
  vec3 c3(vec3 a,vec3 b,vec3 c){return p<.5?mix(a,b,p*2.):mix(b,c,p*2.-1.);}
  void main(){vec3 d=normalize(vD);float az=atan(d.z,d.x),y=d.y;
   vec3 top=c3(vec3(.13,.03,.10),vec3(.43,.12,.22),vec3(.12,.46,.72)),mid=c3(vec3(.46,.09,.17),vec3(.97,.42,.27),vec3(.55,.80,.90)),hor=c3(vec3(.98,.36,.22),vec3(1.,.78,.46),vec3(1.,.95,.82));
   float sd=max(dot(d,S),0.);vec3 c;
   vec3 sk=mix(hor,mid,smoothstep(0.,.2,y));sk=mix(sk,top,smoothstep(.14,.75,y));
   float cl=smoothstep(.42,.72,fb(vec2(az*3.+tm*.006,y*26.)))*smoothstep(.02,.1,y)*smoothstep(.55,.15,y);sk=mix(sk,mix(hor,vec3(1.),p*.6),cl*.55);
   sk+=vec3(1.,.55,.25)*pow(sd,18.)*.45*(1.-p*.45)+vec3(1.,.8,.5)*pow(sd,220.)*.5;sk=mix(sk,vec3(1.,.95,.78),smoothstep(.99905,.99925,sd));
   float st=step(.9972,h(floor(vec2(az*160.,y*160.))))*smoothstep(.25,.6,y)*smoothstep(.35,0.,p);sk+=st*.7;
   c=sk;
   float ds=atan(sin(az+1.27),cos(az+1.27));float r1=(.02+.16*fb(vec2(az*4.+4.,1.)))*smoothstep(-.02,.5,ds),r2=(.01+.15*fb(vec2(az*5.+9.,7.)))*smoothstep(.12,.75,-ds);
   if(y<r1&&y>0.)c=mix(mix(top,mid,.65),hor,.38);if(y<r2&&y>0.)c=mix(top,mid,.35);
   if(y<=0.){float t=clamp(-y*3.2,0.,1.);c=mix(mix(hor,mid,.45),mix(top,vec3(.05,.22,.3),p*.6),pow(t,.55));float w=n(vec2(az*90.,1./(-y+.012)*1.2+tm*1.1));float saz=atan(S.z,S.x),da=abs(atan(sin(az-saz),cos(az-saz)));float gl=smoothstep(.07+t*.35,0.,da)*smoothstep(.4,.8,w)*smoothstep(.75,.0,t);c+=vec3(1.,.72,.42)*gl*.8;}
   gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
   #include <colorspace_fragment>
  }`;
  let dust, dustV, dustL = 0, motes;
  function init(cv) {
    try { ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(32, 1, .1, 200); fig = new T.Group(); scene.add(fig);
    sky = new T.Mesh(new T.SphereGeometry(90, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { p: { value: .2 }, tm: { value: 0 }, S: { value: V(0, .1, -1) } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyFrag })); sky.renderOrder = -1; scene.add(sky);
    hemi = new T.HemisphereLight('#ffd9c0', '#6b2030', 1.5); key = new T.DirectionalLight('#fff0e0', 2.1); key.position.set(-1.6, 5.2, 3.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.8, bottom: -2.4, near: 1, far: 12 }); rim = new T.DirectionalLight('#ff8a4a', 2.6); rim.position.set(1.2, 1.4, -4); scene.add(hemi, key, rim);
    const top = new T.Mesh(new T.CylinderGeometry(2.7, 2.7, .1, 96), new T.MeshStandardMaterial({ color: '#8e3a4a', roughness: .92 })); top.position.y = -.05; top.receiveShadow = true;
    const ring = new T.Mesh(new T.CylinderGeometry(3.05, 3.2, .5, 96), new T.MeshStandardMaterial({ color: '#4c1628', roughness: .95 })); ring.position.y = -.31; ring.receiveShadow = true; scene.add(top, ring);
    for (const r of [1.5, 2.55]) { const q = new T.Mesh(new T.RingGeometry(r, r + .022, 96), new T.MeshBasicMaterial({ color: '#ffb48c', transparent: true, opacity: .45 })); q.rotation.x = -Math.PI / 2; q.position.y = .003; scene.add(q); }
    buildProps(); buildBody();
    const N = 260, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3).fill(-50), 3)); const cc = new Float32Array(N * 3), pal = ['#ffd84a', '#ff5a36', '#fff3e6', '#ff9a5c'].map(c => new T.Color(c)); for (let i = 0; i < N; i++) pal[i % 4].toArray(cc, i * 3); g.setAttribute('color', new T.BufferAttribute(cc, 3)); dust = new T.Points(g, new T.PointsMaterial({ size: .055, vertexColors: true, transparent: true, depthWrite: false })); dust.frustumCulled = false; dustV = new Float32Array(N * 3); scene.add(dust);
    const mg = new T.BufferGeometry(), mp = new Float32Array(180); for (let i = 0; i < 60; i++) { mp[i * 3] = (Math.random() - .5) * 6; mp[i * 3 + 1] = Math.random() * 3; mp[i * 3 + 2] = (Math.random() - .5) * 5; } mg.setAttribute('position', new T.BufferAttribute(mp, 3)); motes = new T.Points(mg, new T.PointsMaterial({ color: '#ffe3b8', size: .014, transparent: true, opacity: .65, depthWrite: false })); scene.add(motes);
    ok = true; show('wave'); view = { ...goal }; yaw = yawT; addEventListener('resize', fit); requestAnimationFrame(loop); return true;
  }
  function fit() {
    if (!ok) return; const W = innerWidth, H = innerHeight; ren.setSize(W, H, false); cam.aspect = W / H;
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const c = Math.cos(yawT), s = Math.sin(yawT);
    for (const k of [0, .25, .5, .75, .999]) for (const j of apply(poseAt(ex, k * ex.len, 0))) { const x = j.x * c + j.z * s; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, j.y); y1 = Math.max(y1, j.y); }
    if (ex.set.some(q => q[0] === 'bar')) y1 = Math.max(y1, BAR + .05);
    y0 = Math.min(y0, 0); const pad = 1.16, h = Math.max(1.15, (y1 - y0) * pad), w = Math.max(.9, (x1 - x0) * pad + .1), tn = Math.tan(cam.fov / 2 * D), rh = reg.h, rw = reg.w;
    goal.d = Math.max(h / (2 * tn * rh), w / (2 * tn * cam.aspect * rw)) + .45; goal.x = (x0 + x1) / 2; goal.y = (y0 + y1) / 2 + .02; goal.ox = .5 - (reg.x + rw / 2); goal.oy = .5 - (reg.y + rh / 2);
    if (lastPose) apply(lastPose);
  }
  function show(id, o = {}) {
    const n = EX[id]; if (!ok) return; if (n !== ex || o.force) { prev = lastPose; blend = 0; } ex = n; tm = 0; drive = null; sideFix = null; yawT = (n.yaw ?? -28) * D; while (yawT - yaw > Math.PI) yawT -= TAU; while (yawT - yaw < -Math.PI) yawT += TAU;
    for (const k in act) delete act[k]; n.m.forEach(m => act[m] = 1); n.s.forEach(m => act[m] = .5);
    for (const k in props) props[k].visible = false; for (const [k, x, r] of n.set) { props[k].visible = true; props[k].position.x = x; props[k].rotation.y = (r || 0) * D; if (k === 'wall') props[k].position.z = -.5; }
    tint(1); fit();
  }
  function loop(t) {
    requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!on || document.hidden) return; clock += dt;
    if (drive) { const q = drive(); tm = q.t; sideFix = q.side; } else { tm += dt; sideFix = ex.uni ? Math.floor(tm / Math.max(ex.len * 2, 6)) % 2 : null; }
    let o = poseAt(ex, tm, sideFix); if (blend < 1 && prev) { blend = Math.min(1, blend + dt / .7); const u = blend; o = blendP(prev, o, u * u * (3 - 2 * u)); } lastPose = o; apply(o);
    if ((loop.n = (loop.n || 0) + 1) % 4 === 0 && ex.m.length) tint(.8 + .2 * Math.sin(clock * 3.2));
    const k = 1 - Math.exp(-dt * 4); yaw += (yawT - yaw) * k; if (spin > 0) spin = Math.max(0, spin - dt * (1.5 + spin * 2.6)); fig.rotation.y = yaw + spin; fig.scale.setScalar(1 - .1 * Math.min(1, spin / 3)); for (const f in view) view[f] += (goal[f] - view[f]) * k; sun += (sunT - sun) * (1 - Math.exp(-dt * .9));
    orbit.idle += dt; if (orbit.idle > 6) { orbit.taz *= 1 - dt * .8; orbit.tel += (4 - orbit.tel) * dt * .8; } orbit.az += (orbit.taz - orbit.az) * k * 2; orbit.el += (orbit.tel - orbit.el) * k * 2;
    const az = (90 + orbit.az + (still ? 0 : 3.5 * Math.sin(clock * .22))) * D, el = orbit.el * D, tx = view.x, d = view.d;
    cam.position.set(tx + d * Math.cos(az) * Math.cos(el), Math.max(.12, view.y + d * Math.sin(el)), d * Math.sin(az) * Math.cos(el)); cam.lookAt(tx, view.y, 0);
    const W = innerWidth, H = innerHeight; cam.setViewOffset(W, H, view.ox * W, view.oy * H, W, H);
    const u = sky.material.uniforms, sa = (-86 - Math.max(0, view.ox) * 48) * D, se = (.6 + sun * 9.5) * D; u.p.value = sun; u.tm.value = clock; u.S.value.set(Math.cos(sa) * Math.cos(se), Math.sin(se), Math.sin(sa) * Math.cos(se)); sky.position.copy(cam.position);
    hemi.intensity = 1.25 + sun * .9; key.intensity = 1.7 + sun * .9; rim.intensity = 3 - sun * 1.4; key.color.setRGB(1, .84 + sun * .12, .72 + sun * .22);
    if (!still) { motes.rotation.y = clock * .03; motes.position.y = .1 * Math.sin(clock * .3); }
    if (dustL > 0) { dustL -= dt; const P = dust.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { dustV[i + 1] -= 2.6 * dt; dustV[i] *= .985; dustV[i + 2] *= .985; P[i] += dustV[i] * dt; P[i + 1] += dustV[i + 1] * dt; P[i + 2] += dustV[i + 2] * dt; if (P[i + 1] < .02) { P[i + 1] = .02; dustV[i] = dustV[i + 2] = 0; } } dust.geometry.attributes.position.needsUpdate = true; dust.material.opacity = Math.min(1, dustL); } else dust.material.opacity = 0;
    ren.render(scene, cam);
  }
  return {
    init, show, get ex() { return ex; }, drive: f => { drive = f; }, sun: (p, now) => { sunT = p; if (now) sun = p; },
    region: (x, y, w, h) => { if (reg.x === x && reg.y === y && reg.w === w && reg.h === h) return; reg = { x, y, w, h }; fit(); },
    char: (o, fx) => { const n = { ...CHARS[o.ch] || CHARS.elio }; if (o.skin != null) n.skin = o.skin; if (o.kit != null) n.kit = o.kit; if (JSON.stringify(n) === JSON.stringify(look)) return; look = n; female = !!n.f; if (ok) { buildBody(); if (lastPose) apply(lastPose); if (fx && !still) { spin = TAU; Stage.burst(); } } }, active: v => { on = v; },
    turn: (dx, dy) => { orbit.taz += dx * .45; orbit.tel = Math.max(-4, Math.min(70, orbit.tel + dy * .3)); orbit.idle = 0; }, look: a => { orbit.taz = a; orbit.tel = 6; orbit.idle = -8; },
    burst: () => { if (!ok || still) return; const P = dust.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const a = Math.random() * TAU, s = .4 + Math.random() * 1.8; P[i] = 0; P[i + 1] = 1.2; P[i + 2] = 0; dustV[i] = Math.cos(a) * s; dustV[i + 1] = 1.5 + Math.random() * 3; dustV[i + 2] = Math.sin(a) * s; } dustL = 4; },
    _test: (id, k) => { show(id); blend = 1; yaw = yawT; view = { ...goal }; drive = () => ({ t: k * EX[id].len, side: 0 }); }
  };
})();
