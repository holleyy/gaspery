// @ts-nocheck
/* Nomi rig: rubber-hose posing of the logo's own control points.

   Nomi is the dog in the Gaspery logo. Nothing here is redrawn: SIL and STR
   are the logo's two paths, and each leg, the tail and the ear are bent at
   a hip and a knee by rotating the points that already exist. `pose` is
   pure (numbers in, path strings out), so the standing pose can be printed
   at build time and the same code animates it in the browser. Only `mount`
   touches the DOM. Scenes live beside this file. */
  var SIL = "M 535.5 214 C 492 263 529 335 625 317 C 696 302 733 334 790 334 C 851 334 913 310 954 260 C 933 265 923 291 900 288 Q 874 285 852 273 L 815 251 Q 808 246 817 244 C 892 231 917 211 953 230 Q 973 241 989.5 238 C 1014 230 1039 233 1052 251 C 1063 266.5 1086 266 1104 264.5 C 1119 263 1123 269.5 1119 280.5 C 1114 298 1105 317.5 1086 319.5 C 1023 323 989 296 958.5 385 C 972 397 1002 398.5 1027 399 C 1078 399 1087 432.5 1124 433 C 1147.5 433.5 1157 464.5 1126 464.5 C 1096 464.5 1085 421 1024 422 C 1002 422.5 978 429 958 422.5 C 943 418 937 411 937 392 C 937 341 907 315 864 328 C 834 337 813 348 766 342 Q 757.5 341 757.5 348 C 757.5 372 721 394.5 691 389 C 653 382 659 342 699 328.5 C 658 316 626 326 613 359 C 604.5 380 596 384 572 406.5 C 540 436 517 410 482 415 C 450 419 438 453.5 408 453.5 C 374 453.5 384 420 408.5 422.5 C 443 426 452 381.5 497 388.5 C 554 398 549 387 580.5 345 C 484.5 333 461 237 534.5 213.5 Q 536 213 535.5 214 Z M 1040 255 A 10.5 10.5 0 1 0 1040 268 C 1030 271 1029 256 1040 255 Z";
  var STR = "M 428.5 485 C 428.5 475 437.5 467.5 450 467.5 C 475 467.5 490 434 526 435.5 C 566 437 587 446 623 413.5 C 667 374 710 445 801 445 C 863 445 853 408 911 432.5 C 954 450.5 992 433.5 1022 445 C 1046 454 1061 470.5 1078 471 C 1101 471.5 1108.5 503 1078 503 C 1045 503 1044.5 462 981 462 C 952 462 924 469 892 450.5 C 878 442.5 871 443.5 855 448.5 C 794 467.5 739.5 448 704.5 429 C 649 399 652 463.5 565 458 C 508 454 506.5 459.5 475 488 C 456 505 428.5 500 428.5 485 Z";
  var N = { M: 1, L: 1, C: 3, Q: 2 };
  function parse(d) {
    var t = d.match(/[MCQLAZ]|-?\d*\.?\d+/g), i = 0, c = null, segs = [];
    while (i < t.length) {
      if (/[MCQLAZ]/.test(t[i])) { c = t[i]; i++; }
      if (c === 'Z') { segs.push({ c: 'Z', p: [] }); continue; }
      if (c === 'A') { segs.push({ c: 'A', a: t.slice(i, i + 5).join(' '), p: [[+t[i + 5], +t[i + 6]]] }); i += 7; continue; }
      var p = []; for (var k = 0; k < N[c]; k++) { p.push([+t[i], +t[i + 1]]); i += 2; }
      segs.push({ c: c, p: p });
    }
    return segs;
  }
  function flat(segs) { var o = []; segs.forEach(function (s) { s.p.forEach(function (p) { o.push(p); }); }); return o; }
  function emit(segs, pts) {
    var i = 0, out = '';
    segs.forEach(function (s) {
      out += s.c + (s.a ? ' ' + s.a : '');
      for (var k = 0; k < s.p.length; k++) { out += ' ' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1); i++; }
      out += ' ';
    });
    return out;
  }
  var silSegs = parse(SIL), strSegs = parse(STR), sil0 = flat(silSegs), str0 = flat(strSegs);
  var RAD = Math.PI / 180;
  function sm(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function rot(p, c, deg) { var a = deg * RAD, s = Math.sin(a), k = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }
  /* a limb: which points, where it hinges, where it bends a second time */
  var LIMBS = {
    front:  { src: 'sil', idx: range(38, 54), hip: [948, 403], s: [18, 85],  knee: [1040, 412], k: [70, 135] },
    hind:   { src: 'sil', idx: range(73, 89), hip: [597, 356], s: [18, 85],  knee: [505, 402],  k: [80, 150] },
    ffront: { src: 'str', idx: range(16, 29), hip: [898, 442], s: [10, 80],  knee: [985, 448],  k: [65, 130] },
    fhind:  { src: 'str', idx: range(0, 8).concat(range(38, 45)), hip: [648, 426], s: [20, 90], knee: [545, 446], k: [85, 150] },
    tail:   { src: 'sil', idx: range(91, 95).concat([0, 1, 2]), hip: [596, 334], s: [20, 150] },
    ear:    { src: 'sil', idx: range(10, 19), hip: [954, 246], s: [8, 90] }
  };
  /* Each leg is drawn as a wave. Trace its outline once, so a pose can ask for the same leg without the wave. */
  function trace(L) {
    var segs = L.src === 'sil' ? silSegs : strSegs, src = L.src === 'sil' ? sil0 : str0, tip = L.hip, far = 0, own = {};
    L.idx.forEach(function (i) { own[i] = 1; var d = dist(src[i], L.hip); if (d > far) { far = d; tip = src[i]; } });
    var ax = [(tip[0] - L.hip[0]) / far, (tip[1] - L.hip[1]) / far], nx = [-ax[1], ax[0]];
    function uv(p) { var x = p[0] - L.hip[0], y = p[1] - L.hip[1]; return [(x * ax[0] + y * ax[1]) / far, x * nx[0] + y * nx[1]]; }
    var NB = 24, SPAN = 1.2, lo = [], hi = [], k = 0, cur = null, curI = -1; L.low = [];
    segs.forEach(function (sg) {
      var mine = false, j;
      for (j = 0; j < sg.p.length; j++) if (own[k + j]) mine = true;
      if (sg.c === 'C' && mine) for (var t = 0; t <= 1.0001; t += 1 / 24) {
        var m = 1 - t, q = [0, 1].map(function (d) { return m * m * m * cur[d] + 3 * m * m * t * sg.p[0][d] + 3 * m * t * t * sg.p[1][d] + t * t * t * sg.p[2][d]; });
        var w = uv(q), bi = Math.floor(w[0] / SPAN * NB);
        if (bi >= 0 && bi < NB) { lo[bi] = lo[bi] === undefined ? w[1] : Math.min(lo[bi], w[1]); hi[bi] = hi[bi] === undefined ? w[1] : Math.max(hi[bi], w[1]); }
      }
      if (sg.c === 'C' && mine && (uv(sg.p[2])[0] > 0.55 || uv(cur)[0] > 0.55)) L.low.push([curI, k, k + 1, k + 2]);
      if (sg.p.length) { cur = sg.p[sg.p.length - 1]; curI = k + sg.p.length - 1; }
      k += sg.p.length;
    });
    var mid = [], last = 0;
    for (var i2 = 0; i2 < NB; i2++) { if (lo[i2] !== undefined) last = (lo[i2] + hi[i2]) / 2; mid.push(last); }
    for (var pass = 0; pass < 2; pass++) mid = mid.map(function (v, n) { return (mid[Math.max(0, n - 1)] + 2 * v + mid[Math.min(NB - 1, n + 1)]) / 4; });
    L.wave = function (u) {                       /* how far the leg's middle sits off its straight axis at u */
      var x = Math.max(0, Math.min(0.9, u)) / SPAN * NB - 0.5, n = Math.max(0, Math.min(NB - 2, Math.floor(x))), f = Math.max(0, Math.min(1, x - n));
      return mid[n] + (mid[n + 1] - mid[n]) * f;
    };
    L.uv = {}; L.idx.forEach(function (i) { L.uv[i] = uv(src[i])[0]; });
    L.cap = L.idx.filter(function (i) { return L.uv[i] > 0.8; });
    L.nx = nx; L.ax = ax; L.far = far;
  }
  var LEGS = ['front', 'hind', 'ffront', 'fhind'];
  LEGS.forEach(function (k) { trace(LIMBS[k]); });
  function limb(pts, L, hipDeg, kneeDeg, straight, stretch) {
    var src = L.src === 'sil' ? sil0 : str0;
    var K = L.knee ? rot(L.knee, L.hip, hipDeg * sm(L.s[0], L.s[1], dist(L.knee, L.hip))) : null;
    L.idx.forEach(function (i) {
      var p0 = src[i];
      if (straight && L.wave) {
        var u = L.uv[i], c = L.wave(u) * straight * sm(0.06, 0.3, u);
        p0 = [p0[0] - L.nx[0] * c, p0[1] - L.nx[1] * c];
      }
      if (stretch && L.ax) { var e = L.uv[i] * L.far * stretch * sm(0.1, 0.5, L.uv[i]); p0 = [p0[0] + L.ax[0] * e, p0[1] + L.ax[1] * e]; }
      var d = dist(src[i], L.hip);
      var q = rot(p0, L.hip, hipDeg * sm(L.s[0], L.s[1], d));
      if (K && kneeDeg) q = rot(q, K, kneeDeg * sm(L.k[0], L.k[1], d));
      pts[i] = q;
    });
  }
  function foot(pts, L) { var m = null; L.idx.forEach(function (i) { if (!m || pts[i][1] > m[1]) m = pts[i]; }); return m; }
  var NECK = [962, 338], HEAD = range(8, 36).concat(range(96, 100)), MOUTH = [1125.5, 316.5];
  /* P: front/hind/ffront/fhind are [hip, knee, straighten, lengthen]; tail, ear, head, pitch in degrees; y in logo units.
     P.ground plants the lowest paw of each pair on that pair's own ground line. */
  function pose(P) {
    var a = sil0.map(function (p) { return p.slice(); }), b = str0.map(function (p) { return p.slice(); }), feet = {};
    LEGS.forEach(function (k) {
      var v = P[k] || [0, 0, 0, 0], pts = LIMBS[k].src === 'sil' ? a : b;
      limb(pts, LIMBS[k], v[0], v[1], v[2] || 0, v[3] || 0); feet[k] = foot(pts, LIMBS[k]);
    });
    limb(a, LIMBS.tail, P.tail || 0, 0);
    limb(a, LIMBS.ear, P.ear || 0, 0);
    var h = P.head || 0;
    if (h) HEAD.forEach(function (i) { a[i] = rot(a[i], NECK, h * sm(15, 100, dist(sil0[i], NECK))); });
    var lows = [Math.max(feet.front[1], feet.hind[1]), Math.max(feet.ffront[1], feet.fhind[1])], y = P.y || 0;
    if (P.ground) y += Math.min(G.sil - lows[0], G.str - lows[1]) * P.ground;
    return { sil: emit(silSegs, a), str: emit(strSegs, b), y: y, pitch: P.pitch || 0, lows: lows, feet: feet, ball: h ? rot(MOUTH, NECK, h) : MOUTH, pts: [a, b] };
  }
  var REST = { front: [0, 0, 0, 0], hind: [0, 0, 0, 0], ffront: [0, 0, 0, 0], fhind: [0, 0, 0, 0], tail: 0, ear: 0, head: 0, y: 0, pitch: 0, ground: 0 };
  var FK = 4, HK = 15; /* a standing dog's wrist and hock: a little bend the gallop pose does not have */
  var MID = { front: 62, hind: -68, ffront: 66, fhind: -72 }, BEND = { front: FK, hind: HK, ffront: FK, fhind: HK };
  /* The four legs are drawn at four lengths. Find how much each must lengthen to stand on its ground line:
     the pair drawn lower on one line, the pair on the body 12 units above it, as the further side. */
  var G = { sil: 0, str: 0 }, LEN = { front: 0, hind: 0, ffront: 0, fhind: 0 };
  function standing() { var o = { tail: 4, ear: -6, head: 0, y: 0, pitch: 0, ground: 1 }; LEGS.forEach(function (k) { o[k] = [MID[k], BEND[k], 1, LEN[k]]; }); return o; }
  var TAU = Math.PI * 2;
  function fr(x) { return x - Math.floor(x); }
  function ease(t) { return t * t * (3 - 2 * t); }
  var SHARE = 0.62, REACH = 78, CLEAR = 20;   /* share of a cycle on the ground; half a step; how high a paw lifts */
  /* where a paw is, for a leg posed on its own: the middle of the paw across, the lowest the outline reaches down */
  function paw(k, hip, knee, len) {
    var L = LIMBS[k], src = L.src === 'sil' ? sil0 : str0, pts = {}, x = 0, y = -1e9;
    limb(pts, L, hip, knee, 1, len);
    L.cap.forEach(function (i) { x += pts[i][0]; });
    L.low.forEach(function (g) {
      var a = pts[g[0]] || src[g[0]], b2 = pts[g[1]] || src[g[1]], c = pts[g[2]] || src[g[2]], d = pts[g[3]] || src[g[3]];
      for (var t = 0; t <= 1.0001; t += 0.125) { var n = 1 - t, v = n * n * n * a[1] + 3 * n * n * t * b2[1] + 3 * n * t * t * c[1] + t * t * t * d[1]; if (v > y) y = v; }
    });
    return [x / L.cap.length, y];
  }
  (function () {
    var want = Math.max(paw('ffront', MID.ffront, BEND.ffront, 0)[1], paw('fhind', MID.fhind, BEND.fhind, 0)[1]);
    LEGS.forEach(function (k) {
      var y = LIMBS[k].src === 'sil' ? want - 12 : want, lo = -0.1, hi = 0.6;
      for (var n = 0; n < 24; n++) { LEN[k] = (lo + hi) / 2; if (paw(k, MID[k], BEND[k], LEN[k])[1] < y) lo = LEN[k]; else hi = LEN[k]; }
    });
  })();
  var STAND = standing(), HOME = {};
  LEGS.forEach(function (k) { HOME[k] = paw(k, MID[k], BEND[k], LEN[k]); });
  (function () { var q = pose(Object.assign(standing(), { ground: 0 })); G.sil = q.lows[0]; G.str = q.lows[1]; })();
  /* swing and lengthen one leg until its paw sits where it is asked to */
  function reach(k, tx, ty, knee, tries) {
    var h = MID[k], l = LEN[k];
    for (var n = 0; n < (tries || 6); n++) {
      var p = paw(k, h, knee, l), ex = tx - p[0], ey = ty - p[1];
      if (Math.abs(ex) + Math.abs(ey) < 0.1) break;
      var ph = paw(k, h + 1, knee, l), pl = paw(k, h, knee, l + 0.01);
      var a = ph[0] - p[0], b2 = pl[0] - p[0], c = ph[1] - p[1], d = pl[1] - p[1], det = a * d - b2 * c;
      if (Math.abs(det) < 1e-6) break;
      h += Math.max(-12, Math.min(12, (ex * d - b2 * ey) / det)); l += Math.max(-0.08, Math.min(0.08, (a * ey - c * ex) / det * 0.01));
    }
    return [h, l];
  }
  /* one leg of a walk: 62% of the cycle planted, the paw passing back under the body at one steady speed;
     the rest lifted and swinging forward */
  function step(t, k, lift, bodyY) {
    var sw, up = 0;
    t = fr(t);
    if (t < SHARE) sw = -1 + 2 * (t / SHARE);
    else { var u = (t - SHARE) / (1 - SHARE); sw = 1 - 2 * ease(u); up = Math.sin(Math.PI * u); }
    var knee = BEND[k] + lift * up, r = reach(k, HOME[k][0] - sw * REACH, HOME[k][1] - bodyY - CLEAR * up, knee);
    return [r[0], knee, 1, r[1]];
  }
  /* a smooth curve through keys [time, value], with no overshoot at a turning point */
  function herm(a, b, ma, mb, h, x) { var x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * h * ma + (3 * x2 - 2 * x3) * b + (x3 - x2) * h * mb; }
  function slope(k0, k1, k2, c) {
    var d0 = (k1.v[c] - k0.v[c]) / (k1.s - k0.s), d1 = (k2.v[c] - k1.v[c]) / (k2.s - k1.s);
    return d0 * d1 <= 0 ? 0 : (k2.v[c] - k0.v[c]) / (k2.s - k0.s);
  }
  function track(keys) {            /* keys: { s, v: [...], m: [...] }; the first and last carry their own slopes */
    keys.forEach(function (k, i) { if (!k.m) k.m = k.v.map(function (_, c) { return slope(keys[i - 1], k, keys[i + 1], c); }); });
    return function (s) {
      var i = 0; while (i < keys.length - 2 && s >= keys[i + 1].s) i++;
      var A = keys[i], B = keys[i + 1], h = B.s - A.s, x = Math.max(0, Math.min(1, (s - A.s) / h));
      return A.v.map(function (_, c) { return herm(A.v[c], B.v[c], A.m[c], B.m[c], h, x); });
    };
  }
  function cycle(pairs) {           /* the same, for one value that repeats every cycle; pairs start at time 0 */
    var n = pairs.length, keys = [];
    for (var i = -1; i <= n + 1; i++) { var p = pairs[(i + n) % n]; keys.push({ s: p[0] + Math.floor(i / n), v: [p[1]] }); }
    keys[0].m = [0]; keys[keys.length - 1].m = [0];
    var f = track(keys);
    return function (t) { return f(fr(t))[0]; };
  }
  /* The run. Each paw lands, holds its spot while the body passes over it, and pushes off: front pair, a moment
     in the air gathered up, hind pair, then the long stretch the logo is drawn in. */
  var RUN = {
    stride: 1000, share: 0.18,
    on: { ffront: 0.14, front: 0.19, hind: 0.54, fhind: 0.6 },         /* when each paw lands */
    ahead: { front: 30, ffront: 26, hind: -4, fhind: 4 },               /* where its spot sits, against where it stands */
    y: cycle([[0, 0], [0.22, 8], [0.44, -8], [0.68, 7], [0.88, 1]]),
    pitch: cycle([[0, 0], [0.22, 3.2], [0.44, 0.4], [0.68, -3.4], [0.9, -1]])
  };
  function planted(k, u) {
    var t = RUN.on[k] + u * RUN.share, y = RUN.y(t), a = -RUN.pitch(t) * RAD;
    var wx = HOME[k][0] + RUN.ahead[k] + (0.5 - u) * RUN.stride * RUN.share - 780, wy = HOME[k][1] - y - 380;
    var r = reach(k, 780 + wx * Math.cos(a) - wy * Math.sin(a), 380 + wx * Math.sin(a) + wy * Math.cos(a), BEND[k], 9);
    return [r[0], BEND[k], 1, r[1]];
  }
  var SWING = {};
  LEGS.forEach(function (k) {
    var on = RUN.on[k], off = on + RUN.share, e = 0.04, isFront = k.indexOf('front') >= 0;
    function rate(u) { var p = planted(k, u + e), q = planted(k, u - e); return p.map(function (v, c) { return c === 0 || c === 3 ? (v - q[c]) / (2 * e * RUN.share) : 0; }); }
    var A = planted(k, 1), B = planted(k, 0), rest = 1 - off, end = on + 1 - off, m = MID[k];
    var keys = [{ s: 0, v: A, m: rate(1) }];
    if (isFront) {                  /* the paw trails, folds up under the chest and is thrown forward */
      keys.push({ s: rest * 0.13, v: [A[0] - 1, 34, 1, A[3] * 0.3] });
      keys.push({ s: rest * 0.36, v: [m - 4, 42, 0.9, 0] });
      keys.push({ s: rest * 0.76, v: [m * 0.4, 20, 0.45, 0] });
      keys.push({ s: rest, v: [0, 0, 0, 0], m: [0, 0, 0, 0] });
    } else {                        /* the leg hangs back in the stretch, then tucks and reaches under the belly */
      keys.push({ s: rest, v: [0, 0, 0, 0], m: [0, 0, 0, 0] });
      keys.push({ s: rest + on * 0.42, v: [m * 0.5, 36, 0.6, 0] });
      keys.push({ s: rest + on * 0.78, v: [m * 1.08, 30, 0.9, 0] });
    }
    keys.push({ s: end, v: B, m: rate(0) });
    SWING[k] = { off: off, f: track(keys) };
  });
  function stride(t, k) {
    var on = RUN.on[k], S = SWING[k];
    if (t >= on && t <= S.off) return planted(k, (t - on) / RUN.share);
    return S.f(t < on ? t + 1 - S.off : t - S.off);
  }
  var CYCLES = {
    walk: function (t) {
      var y = 3 * Math.cos(TAU * 2 * t);          /* the body dips twice a cycle */
      return {
        hind: step(t, 'hind', -40, y), front: step(t - 0.25, 'front', 34, y),
        fhind: step(t - 0.5, 'fhind', -40, y), ffront: step(t - 0.75, 'ffront', 34, y),
        tail: 4 + 7 * Math.sin(TAU * t), ear: -6 + 3 * Math.sin(TAU * 2 * t + 1), head: 2.2 * Math.sin(TAU * 2 * t + 0.6),
        y: y, pitch: 0, ground: 0
      };
    },
    /* t = 0 is the logo's own pose, exactly: the stretch of the stride, all four paws in the air. */
    gallop: function (t) {
      t = fr(t);
      var w = 0.5 - 0.5 * Math.cos(TAU * t), o = { y: RUN.y(t), pitch: RUN.pitch(t), ground: 0 };
      LEGS.forEach(function (k) { o[k] = stride(t, k); });
      o.tail = 14 * w + 5 * Math.sin(TAU * 2 * t) * w; o.ear = 10 * Math.sin(TAU * t) * w + 4 * Math.sin(TAU * 2 * t) * w; o.head = -2.5 * Math.sin(TAU * t) * w;
      return o;
    }
  };
  function mix(A, B, k) {
    var o = {};
    Object.keys(REST).forEach(function (key) {
      var x = A[key] === undefined ? REST[key] : A[key], y = B[key] === undefined ? REST[key] : B[key];
      o[key] = Array.isArray(x) ? x.map(function (v, i) { return v + ((y[i] || 0) - v) * k; }) : x + (y - x) * k;
    });
    return o;
  }
  /* the lowest the drawn outline reaches in a pose: control points overshoot, so walk the curves */
  function bottom(P) {
    var q = pose(P), m = -1e9;
    [[silSegs, q.pts[0]], [strSegs, q.pts[1]]].forEach(function (pr) {
      var k = 0, cur = null;
      pr[0].forEach(function (sg) {
        if (sg.c === 'C') for (var t = 0; t <= 1.0001; t += 1 / 12) { var n = 1 - t, y = n * n * n * cur[1] + 3 * n * n * t * pr[1][k][1] + 3 * n * t * t * pr[1][k + 1][1] + t * t * t * pr[1][k + 2][1]; if (y > m) m = y; }
        if (sg.p.length) cur = pr[1][k + sg.p.length - 1];
        k += sg.p.length;
      });
    });
    return m + q.y;
  }
  var FLOOR = bottom(STAND);
  var STRIDE = 2 * REACH / SHARE;   /* how far Nomi travels in one walk cycle, so planted paws do not slide */
  /* Draw a pose into an inline logo. The svg needs [data-n=root], [data-n=sil], [data-n=str]; [data-n=mouth] is the ball Nomi carries. */
  function mount(svg) {
    var rootEl = svg.querySelector('[data-n=root]'), sil = svg.querySelector('[data-n=sil]'), str = svg.querySelector('[data-n=str]'), mouth = svg.querySelector('[data-n=mouth]');
    return {
      svg: svg,
      draw: function (P) {
        var q = pose(P);
        sil.setAttribute('d', q.sil); str.setAttribute('d', q.str);
        if (mouth) { mouth.setAttribute('cx', q.ball[0].toFixed(1)); mouth.setAttribute('cy', q.ball[1].toFixed(1)); }
        rootEl.setAttribute('transform', 'translate(0 ' + q.y.toFixed(2) + ') rotate(' + q.pitch.toFixed(2) + ' 780 380)');
        return q;
      }
    };
  }
export const Nomi = { pose: pose, mount: mount, mix: mix, ease: ease, REST: REST, STAND: STAND, CYCLES: CYCLES, LIMBS: LIMBS, GROUND: G, STRIDE: STRIDE, SHARE: SHARE, FLOOR: FLOOR, bottom: bottom, RUN: RUN, HOME: HOME };
