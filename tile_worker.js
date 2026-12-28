/* 옆 동네 조각 층의 일꾼 (map.html 의 EDGE 가 부른다): 칸 하나의 건물을 화면 뒤에서 세워 500m 조각으로 넘겨준다.
   화면 쪽은 완성된 숫자 묶음만 받아 한 장에 한 조각씩 붙이므로, 세우는 동안 화면이 멈추지 않는다.
   벽(창 무늬)·1층 가게 띠·지붕만 세운다. 옥상 물건·난간·베란다·간판·랜드마크 모양은 없다 (본체가 그 동네를 정식으로 올리면 생긴다).
   색·높이·바닥 높이를 정하는 식은 map.html 의 building() 과 같게 맞췄다 (같은 건물이면 같은 색이 나오게 건물 좌표로 색을 고른다). */
import { ShapeUtils, Vector2, Color } from './three.module.min.js';
import { WALLS_OLD, WALLS_NEW, APTW_OLD, WALLS, ROOFS, ROOFS_BIG, TILES, APTW } from './palette.js';
self.window = self;
const U = 0.1, EXAG = 1.3, CELL = 500, NCELL = 4, DEF_H = 4;
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const C = hex => new Color(hex);
const SHOPUSE = /근린생활|판매|업무|숙박|위락|문화|의료/;
class Bk {
  constructor(uv) { this.nt = 0; this.cap = 512; this.p = new Float32Array(this.cap * 9); this.n = new Float32Array(this.cap * 9); this.c = new Float32Array(this.cap * 9); this.uv = uv ? new Float32Array(this.cap * 6) : null; this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  grow() { this.cap *= 2; for (const k of ['p', 'n', 'c']) { const a = new Float32Array(this.cap * 9); a.set(this[k]); this[k] = a; } if (this.uv) { const a = new Float32Array(this.cap * 6); a.set(this.uv); this.uv = a; } }
  tri(a, b, c, col, ua, ub, uc) { if (this.nt === this.cap) this.grow();
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.nt * 9, j = this.nt * 6, p = this.p, n = this.n, cl = this.c; this.nt++;
    p[i] = a[0]; p[i + 1] = a[1]; p[i + 2] = a[2]; p[i + 3] = b[0]; p[i + 4] = b[1]; p[i + 5] = b[2]; p[i + 6] = c[0]; p[i + 7] = c[1]; p[i + 8] = c[2];
    for (let k = 0; k < 9; k += 3) { n[i + k] = nx; n[i + k + 1] = ny; n[i + k + 2] = nz; cl[i + k] = col.r; cl[i + k + 1] = col.g; cl[i + k + 2] = col.b; }
    if (this.uv && ua) { const uv = this.uv; uv[j] = ua[0]; uv[j + 1] = ua[1]; uv[j + 2] = ub[0]; uv[j + 3] = ub[1]; uv[j + 4] = uc[0]; uv[j + 5] = uc[1]; }
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) { if (q[k] < this.lo[k]) this.lo[k] = q[k]; if (q[k] > this.hi[k]) this.hi[k] = q[k]; } }
  up(a, b, c, col) { if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) { const t = b; b = c; c = t; } this.tri(a, b, c, col); const n = this.n, i = (this.nt - 1) * 9; for (let k = 0; k < 9; k += 3) { n[i + k] = 0; n[i + k + 1] = 1; n[i + k + 2] = 0; } }   // 바닥에 누운 면: 법선은 위로
  quad(a, b, c, d, col, uv) { if (uv) { this.tri(a, b, c, col, [uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]]); this.tri(a, c, d, col, [uv[0], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]); } else { this.tri(a, b, c, col); this.tri(a, c, d, col); } }
  out(tr) { if (!this.nt) return null; const o = { p: this.p.slice(0, this.nt * 9), n: this.n.slice(0, this.nt * 9), c: this.c.slice(0, this.nt * 9), uv: this.uv ? this.uv.slice(0, this.nt * 6) : null, nt: this.nt,
      ctr: [(this.lo[0] + this.hi[0]) / 2, (this.lo[1] + this.hi[1]) / 2, (this.lo[2] + this.hi[2]) / 2], rad: Math.hypot(this.hi[0] - this.lo[0], this.hi[1] - this.lo[1], this.hi[2] - this.lo[2]) / 2 };
    tr.push(o.p.buffer, o.n.buffer, o.c.buffer); if (o.uv) tr.push(o.uv.buffer); return o; }
}
async function loadJs(url) { const t = await (await fetch(url)).text(); (0, eval)(t); }
const P2 = f => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); return p; };
const boxed = pts => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; pts.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); return { a, b, c, d, pts }; };
function inPoly(px, pz, pts) { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1]; if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / (zj - zi) + xi)) inside = !inside; } return inside; }
const inAny = (x, z, L) => L.some(P => x >= P.a && x <= P.b && z >= P.c && z <= P.d && inPoly(x, z, P.pts));
/* 한 번에 한 칸씩 차례로 세운다 (자료 파일이 같은 이름의 전역 변수를 쓰므로 겹치면 안 된다) */
let chain = Promise.resolve();
self.onmessage = e => { chain = chain.then(() => job(e.data)); };
async function job(d) {
  const { id, gen, col, row, urls, keepgone } = d, GT = d.gates || [], t0 = performance.now(), LMK = (d.lmk || []).map(l => ({ re: new RegExp(l.s), minH: l.minH || 0, wall: l.wall, roof: l.roof }));   // 이름으로 찾는 랜드마크 색 (map.html 의 LMK 와 같은 것. 좌표로 찾는 것은 합친 좌표 차이 때문에 안 넘긴다)
  try {
    self.CJ_TILES = self.CJ_BUILDINGS = self.CJ_EXTRA = undefined;
    await (d.texts ? Promise.resolve([d.texts.t, d.texts.b, d.texts.e]) : Promise.all([fetch(urls.t).then(r => r.text()), fetch(urls.b).then(r => r.text()), fetch(urls.e).then(r => r.text())])).then(L => L.forEach(t => (0, eval)(t)));
    const T = self.CJ_TILES.tiles[0], B = self.CJ_BUILDINGS, E = self.CJ_EXTRA.elev, tFetch = performance.now();
    if (!B) { self.postMessage({ type: 'done', id, gen, nb: 0, fetchMs: Math.round(tFetch - t0), buildMs: 0 }); return; }
    const HMr = (x, z) => { const c = clamp((x + 1000) / 100, 0, 20), r = clamp((z + 1000) / 100, 0, 20), c0 = Math.min(19, Math.floor(c)), r0 = Math.min(19, Math.floor(r)), fc = c - c0, fr = r - r0;
      return (E[r0][c0] * (1 - fc) + E[r0][c0 + 1] * fc) * (1 - fr) + (E[r0 + 1][c0] * (1 - fc) + E[r0 + 1][c0 + 1] * fc) * fr; }, H = (x, z) => HMr(x, z) * EXAG * U;
    const PK = (T.parks || []).map(P2).map(boxed), LOT = (T.parkings || []).map(P2).map(boxed), ox = col * 2000, oz = row * 2000;
    const cells = []; for (let i = 0; i < NCELL * NCELL; i++) cells.push({ w: new Bk(true), s: new Bk(true), r: new Bk(false), k: new Bk(false), d: new Bk(false), nb: 0 });
    let nb = 0; const bl = [];
    for (const b of B.buildings) {
      const p = b.p.slice(); if (B.q === 2) { for (let k = 2; k < p.length; k++) p[k] += p[k - 2]; for (let k = 0; k < p.length; k++) p[k] /= 2; }
      const pm = P2(p).reverse(), n = pm.length; if (n < 3) continue;
      const hM = (b.h > 0 && !(b.f > 0 && b.h > b.f * 8 + 8)) ? b.h : b.f > 0 ? b.f * 3.2 + 0.6 : DEF_H, use = B.uses[b.u] || '', known = b.f > 0 || b.h > 0;
      let cx = 0, cz = 0, ar = 0, xa = 1e9, xb = -1e9, za = 1e9, zb = -1e9; pm.forEach((q, j) => { const r = pm[(j + 1) % n]; cx += q[0]; cz += q[1]; ar += q[0] * r[1] - r[0] * q[1]; xa = Math.min(xa, q[0]); xb = Math.max(xb, q[0]); za = Math.min(za, q[1]); zb = Math.max(zb, q[1]); }); cx /= n; cz /= n; const area = Math.abs(ar) / 2; bl.push({ pts: pm, a: xa, b: xb, c: za, d: zb });
      if (GT.length && GT.some(g => Math.hypot(cx + ox - g[0], cz + oz - g[1]) < 14)) continue;   // 상당산성 성문 자리의 건물은 성문 모형이 대신한다
      if (b.g && !keepgone) { if (!known && !use) continue; if (area < 400 && hM <= 10 && use !== '공동주택') continue; }
      if (hM <= 6 && area >= 2500 && PK.length) { let inB = 0, inP = 0; for (let u = 0.1; u < 1; u += 0.2) for (let v = 0.1; v < 1; v += 0.2) { const x = xa + (xb - xa) * u, z = za + (zb - za) * v; if (!inPoly(x, z, pm)) continue; inB++; if (inAny(x, z, PK)) inP++; } if (inB && inP / inB > 0.4) continue; }
      if (hM <= 10 && area <= 700 && LOT.length && inAny(cx, cz, LOT)) continue;
      /* 색을 고르는 값: 건물 첫 점의 좌표(성안길 기준)로 만든다. map.html 과 같은 식 */
      const sid = ((Math.round((pm[0][0] + ox) * 2) * 7919 + Math.round((pm[0][1] + oz) * 2) * 104729) % 99991 + 99991) % 99991;
      const house = (use === '단독주택' || !known) && hM <= 8, apt = use === '공동주택' && hM >= 14; let ak = 0;
      if (apt) { const nm = b.n || ('j' + Math.round((cx + ox) / 150) + ',' + Math.round((cz + oz) / 150)); for (let k = 0; k < nm.length; k++) ak = (ak * 31 + nm.charCodeAt(k)) >>> 0; }
      const age = b.y ? clamp(2026 - b.y, 0, 60) : -1, old = age < 0 ? 0 : clamp((age - 14) / 34, 0, 1), fresh = age >= 0 && age < 9 ? 1 - age / 9 : 0;
      const wpal = b.y && b.y < 1990 ? WALLS_OLD : b.y && b.y >= 2010 ? WALLS_NEW : WALLS, apal = b.y && b.y < 1990 ? APTW_OLD : APTW; const wc = C(apt || (use === '공동주택' && hM >= 9) ? apal[(apt ? ak >>> 3 : sid >>> 3) % apal.length] : pick(wpal, hash(sid * 1.7))); if (old) wc.lerp(C(0x8d8370), old * 0.3); if (fresh) wc.lerp(C(0xffffff), fresh * 0.14);
      const rc = C(apt ? 0xb4b5b0 : house ? pick(TILES, hash(sid * 2.3)) : pick((area >= 600 || hM >= 15) ? ROOFS_BIG : ROOFS, hash(sid * 2.3))); if (old) rc.lerp(C(0x8f8d84), old * 0.34); if (b.rc && !apt) rc.set(b.rc);
      const LM = b.n ? LMK.find(l => l.re.test(b.n) && (!l.minH || hM >= l.minH)) : null; if (LM) { if (LM.wall != null) wc.set(LM.wall); if (LM.roof != null) rc.set(LM.roof); }
      let g0 = 1e9, g1 = -1e9, gs = 0; pm.forEach(q => { const v = H(q[0], q[1]); g0 = Math.min(g0, v); g1 = Math.max(g1, v); gs += v; });
      const s = sid + 1, shop = SHOPUSE.test(use) && hM > 6.5, base = Math.max(gs / n, g1 - 0.3 * hM * U), h = base + hM * U, gh = base + (shop ? 0.36 : 0), foot = g0 - 0.03;
      const ci = clamp(Math.floor((pm[0][1] + 1000) / CELL), 0, NCELL - 1) * NCELL + clamp(Math.floor((pm[0][0] + 1000) / CELL), 0, NCELL - 1), K = cells[ci];
      const uo = Math.floor(hash(s * 3.3) * 4) / 4, vo = Math.floor(hash(s * 5.9) * 4) / 4, floors = Math.max(1, Math.round((hM - (shop ? 3.6 : 0)) / 3.2));
      for (let i = 0; i < n; i++) { const a = pm[i], q = pm[(i + 1) % n], len = Math.hypot(q[0] - a[0], q[1] - a[1]); if (len < 0.3) continue;
        const ax = a[0] * U, az = a[1] * U, bx = q[0] * U, bz = q[1] * U, wins = Math.max(1, Math.round(len / 3.4));
        if (shop) K.s.quad([ax, foot, az], [bx, foot, bz], [bx, gh, bz], [ax, gh, az], wc, [0, 0, Math.max(1, Math.round(len / 4.5)) / 4, 1]);
        K.w.quad([ax, shop ? gh : foot, az], [bx, shop ? gh : foot, bz], [bx, h, bz], [ax, h, az], wc, [uo, vo, uo + wins / 4, vo + floors / 4]);
        { const Cc = K.w.c, e = K.w.nt * 9; for (const o of [18, 15, 9]) for (let k = 0; k < 3; k++) Cc[e - o + k] *= 0.76; } }   // 벽 아래쪽을 살짝 어둡게
      if (house && n === 4) {
        const Q = pm.map(q => [q[0] * U, h, q[1] * U]), wM = Math.hypot(pm[1][0] - pm[0][0], pm[1][1] - pm[0][1]), dM = Math.hypot(pm[2][0] - pm[1][0], pm[2][1] - pm[1][1]);
        const rh = h + Math.min(wM, dM) * U * 0.32, mid = (i, j) => [(Q[i][0] + Q[j][0]) / 2, rh, (Q[i][2] + Q[j][2]) / 2], f = wM >= dM ? [0, 1, 2, 3] : [1, 2, 3, 0], rA = mid(f[3], f[0]), rB = mid(f[1], f[2]);
        K.r.quad(Q[f[0]], Q[f[1]], rB, rA, rc); K.r.quad(Q[f[2]], Q[f[3]], rA, rB, rc); K.r.tri(Q[f[3]], Q[f[0]], rA, wc); K.r.tri(Q[f[1]], Q[f[2]], rB, wc);
      } else {
        const sp = pm.map(q => new Vector2(q[0] * U, -q[1] * U)), ph = h + 0.05, dark = rc.clone().multiplyScalar(0.8); let tris; try { tris = ShapeUtils.triangulateShape(sp, []); } catch (err) { tris = []; }
        for (const t of tris) { const a = sp[t[0]], q = sp[t[1]], c = sp[t[2]]; if (!a || !q || !c) continue; K.r.tri([a.x, h, -a.y], [c.x, h, -c.y], [q.x, h, -q.y], rc); }
        for (let i = 0; i < n; i++) { const a = pm[i], q = pm[(i + 1) % n]; K.r.quad([a[0] * U, h, a[1] * U], [q[0] * U, h, q[1] * U], [q[0] * U, ph, q[1] * U], [a[0] * U, ph, a[1] * U], dark); }
      }
      K.nb++; nb++;
    }
    /* 길: 찻길과 인도를 띠 모형으로 (map.html 의 ribbon 과 같은 폭·색·높이). 차선·횡단보도·경계석·다리 기둥과 난간은 없다 */
    { const RW = [24, 14, 6, 9, 3.6, 2.2], RC = [0x4a5056, 0x545a60, 0x6c7278, 0xe6d2a9, 0x80868b, 0xcfc8b3], BR_H = 0.65; let LIFT = null;
      const liftOf = pts => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const len = cum[cum.length - 1], ramp = Math.max(8, Math.min(35, len * 0.35)), at = s => { const t = clamp(Math.min(s, len - s) / ramp, 0, 1); return BR_H * t * t * (3 - 2 * t); };
        return (x, z) => { let bd = 1e9, bs = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), dd = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (dd < bd) { bd = dd; bs = cum[i - 1] + Math.sqrt(l2) * t; } } return at(bs); }; };
      const ribbon = (key, pts, width, y0, color, joints) => { const B = cells[clamp(Math.floor((pts[0][1] + 1000) / CELL), 0, NCELL - 1) * NCELL + clamp(Math.floor((pts[0][0] + 1000) / CELL), 0, NCELL - 1)][key];
        const hw = width / 2, col = C(color), y = y0 + 0.012, q = (x, z) => [x * U, H(x, z) + y + (LIFT ? LIFT(x, z) : 0), z * U];
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[i + 1];
          if (joints && width > 3) for (let k = 0; k < 8; k++) { const t1 = k / 8 * 6.2832, t2 = (k + 1) / 8 * 6.2832; B.up(q(a[0], a[1]), q(a[0] + Math.cos(t1) * hw, a[1] + Math.sin(t1) * hw), q(a[0] + Math.cos(t2) * hw, a[1] + Math.sin(t2) * hw), col); }
          if (!b) break; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.01) continue; const nx = -dz / l, nz = dx / l, n = Math.max(1, Math.ceil(l / 12));
          for (let k = 0; k < n; k++) { const x0 = a[0] + dx * k / n, z0 = a[1] + dz * k / n, x1 = a[0] + dx * (k + 1) / n, z1 = a[1] + dz * (k + 1) / n, A = q(x0 + nx * hw, z0 + nz * hw), Bq = q(x0 - nx * hw, z0 - nz * hw), Cq = q(x1 - nx * hw, z1 - nz * hw), D = q(x1 + nx * hw, z1 + nz * hw); B.up(A, Bq, Cq, col); B.up(A, Cq, D, col); } } };
      for (const r of (T.roads || [])) { const cls = r[0], pts = P2(r[1]); if (pts.length < 2) continue; const w = r[3] != null ? r[3] : RW[cls], sd = r[4] != null ? r[4] : cls === 0 ? 4 : 2.75; LIFT = r[2] ? liftOf(pts) : null;
        if (cls <= 1) { if (sd > 0.1) ribbon('k', pts, w + 2 * sd, 0.02, 0xc4c0b6, true); } else if (cls === 2) ribbon('k', pts, w + 2.2, 0.02, 0xb6b2a8, true); else if (cls === 3) ribbon('k', pts, w + 1.6, 0.02, 0x9c8f78, true);
        ribbon('d', pts, w, cls === 5 ? 0.03 : cls >= 3 ? 0.04 : 0.05, RC[cls], true); } LIFT = null; }
    /* 나무: 칸 밖에서도 가로수·공원·산자락 숲을 얹는다 (건물·길을 다 세운 뒤 마지막에, 본체의 나무 규칙을 단순하게 줄인 것. 실제 나무 자리가 아니다) */
    try {
      const RW = [24, 14, 6, 9, 3.6, 2.2];
      const gk = (x, z) => Math.floor(x / 30) + ',' + Math.floor(z / 30), bG = new Map();
      bl.forEach(o => { for (let gx = Math.floor(o.a / 30); gx <= Math.floor(o.b / 30); gx++) for (let gz = Math.floor(o.c / 30); gz <= Math.floor(o.d / 30); gz++) { const k = gx + ',' + gz; (bG.get(k) || bG.set(k, []).get(k)).push(o); } });
      const inB = (x, z) => { const l = bG.get(gk(x, z)); if (!l) return false; for (const o of l) if (x >= o.a && x <= o.b && z >= o.c && z <= o.d && inPoly(x, z, o.pts)) return true; return false; };
      const RN = 250, rr = new Uint8Array(RN * RN), mk = (x, z, rad) => { const r = Math.ceil(rad / 8), cx = Math.floor((x + 1000) / 8), cz = Math.floor((z + 1000) / 8); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const a = cx + i, c = cz + j; if (a >= 0 && a < RN && c >= 0 && c < RN) rr[c * RN + a] = 1; } };
      const onRoad = (x, z) => { const a = Math.floor((x + 1000) / 8), c = Math.floor((z + 1000) / 8); return a < 0 || a >= RN || c < 0 || c >= RN || rr[c * RN + a] === 1; };
      for (const r of (T.roads || [])) { const cls = r[0], pts = P2(r[1]), w = r[3] != null ? r[3] : RW[cls]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= l; d += 4) mk(a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, w / 2 + (cls <= 1 ? 3 : 1)); } }
      const out = [], seed = (col * 31 + row * 17) * 1.37; let sn = 0; const rn = () => hash(seed + (sn++) * 0.7131);
      const ok = (x, z) => Math.abs(x) < 990 && Math.abs(z) < 990 && !inB(x, z);
      /* 가로수 (큰길·중간 길, 다리 위는 뺀다) */
      let ns = 0; for (const r of (T.roads || [])) { if (r[0] > 1 || r[2]) continue; const pts = P2(r[1]), sd = r[4] != null ? r[4] : r[0] ? 2.75 : 4, off = (r[3] != null ? r[3] : RW[r[0]]) / 2 + Math.min(r[0] ? 1.6 : 2.4, Math.max(0.6, sd * 0.6)); let k = 0;
        for (let i = 0; i < pts.length - 1 && ns < 900; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let d = 0; d < l && ns < 900; d += 16, k++) { const side = k % 2 ? 1 : -1, x = a[0] + (b[0] - a[0]) * d / l - Math.sin(ang) * off * side, z = a[1] + (b[1] - a[1]) * d / l + Math.cos(ang) * off * side; if (ok(x, z)) { out.push([x, z, 0.75, 2]); ns++; } } } }
      /* 공원 (풀밭·잔디·운동 터는 뺀다) */
      const PKK = T.parkKinds || []; let np = 0; PK.forEach((bb, pi) => { if (PKK[pi] === 2 || np > 900) return; const tries = Math.min(160, Math.floor((bb.b - bb.a) * (bb.d - bb.c) / (PKK[pi] === 1 ? 90 : 170))); for (let i = 0; i < tries; i++) { const x = bb.a + rn() * (bb.b - bb.a), z = bb.c + rn() * (bb.d - bb.c); if (!inPoly(x, z, bb.pts) || inB(x, z)) continue; const k = rn(); out.push([x, z, k < 0.3 ? 0.32 + rn() * 0.18 : k < 0.6 ? 0.7 + rn() * 0.3 : 1.0 + rn() * 0.7, 0]); np++; } });
      /* 산자락 숲: 땅 종류 격자(lu)가 있으면 임야만, 없으면 높은 곳 */
      const LU = typeof T.lu === 'string' ? T.lu : null; let nf = 0;
      for (let ix = -990; ix <= 990 && nf < 1800; ix += 13) for (let iz = -990; iz <= 990 && nf < 1800; iz += 13) { const x = ix + (rn() - 0.5) * 10, z = iz + (rn() - 0.5) * 10, e = HMr(x, z), gx = Math.floor((x + 1000) / 20), gz = Math.floor((z + 1000) / 20), lu = LU && gx >= 0 && gx < 100 && gz >= 0 && gz < 100 ? LU.charCodeAt(gz * 100 + gx) - 48 : -1; if (lu >= 0 ? lu !== 1 : e < 14) continue;
        if (rn() > clamp((e - 10) / 30, lu >= 0 ? 0.4 : 0.15, 0.95)) continue; if (!ok(x, z) || onRoad(x, z)) continue; out.push([x, z, 1.1 + rn() * 0.9, 3]); nf++; }
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(hash(seed + i * 12.7) * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }   // 섞어 두면 멀리서 앞에서부터 일부만 그려도 고르게 솎아진다
      const F = new Float32Array(out.length * 4); out.forEach((o, i) => { F[i * 4] = o[0]; F[i * 4 + 1] = o[1]; F[i * 4 + 2] = o[2]; F[i * 4 + 3] = o[3]; }); self.postMessage({ type: 'trees', id, gen, n: out.length, f: F }, [F.buffer]);
    } catch (te) { self.postMessage({ type: 'treeerr', id, gen, msg: '나무: ' + te }); }
    const tBuild = performance.now();
    cells.forEach((K, i) => { if (!K.nb && !K.d.nt && !K.k.nt) return; const tr = [], m = { type: 'cell', id, gen, cell: i, nb: K.nb, cx: ((i % NCELL) + 0.5) * CELL - 1000, cz: (Math.floor(i / NCELL) + 0.5) * CELL - 1000 };
      m.k = K.k.out(tr); m.d = K.d.out(tr); m.w = K.w.out(tr); m.s = K.s.out(tr); m.r = K.r.out(tr); self.postMessage(m, tr); });
    self.postMessage({ type: 'done', id, gen, nb, fetchMs: Math.round(tFetch - t0), buildMs: Math.round(tBuild - tFetch) });
  } catch (err) { self.postMessage({ type: 'error', id, gen, msg: String(err && err.stack || err) }); }
}
