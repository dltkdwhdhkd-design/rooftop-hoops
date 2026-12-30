"""옥상 농구부 3D 몸 만들기 (Blender 파이썬: pip install bpy scikit-image scipy)
  python3 tools/build_body.py art/body.bin
좌표: x 왼쪽(보는 사람의 오른쪽), y 위, z 앞. 1 = 게임의 50픽셀. 팔은 42도 벌린 자세로 만든다."""
import sys, json, math, struct, time
import numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes
T0 = time.time(); say = lambda *a: print('%5.1f' % (time.time() - T0), *a, flush=True)
A = np.array
# ── 뼈대
HIP, KNEE, ANK, SHO = A([.2, 1.72, 0]), A([.215, .98, .015]), A([.215, .27, -.02]), A([.35, 2.735, -.012])
AD = A([math.sin(math.radians(42)), -math.cos(math.radians(42)), 0]); L1, L2 = .5, .47; ELB = SHO + AD * L1; WRI = ELB + AD * L2
BONES = ['hip', 'chest', 'neck', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR']
B = {n: i for i, n in enumerate(BONES)}
PART = dict(skin=0, jersey=1, shorts=2, tee=3, sock=4, shoe=5, sole=6, lace=7, band=8, pad=9, sleeve=10, cuff=11)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
def crv(K, t):  # 매끈한 곡선: K는 [위치, 값...] 목록
    K = A(K, float); from scipy.interpolate import PchipInterpolator; return PchipInterpolator(K[:, 0], K[:, 1:])(t)
OUT = []  # (이름, V, F, UVW, 뼈, 무게, 조각)
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return norm(N)
def smoothA(a, F, it=3):
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); 
    for _ in range(it): s = np.bincount(E[:, 0], a[E[:, 1]], len(a)) + np.bincount(E[:, 1], a[E[:, 0]], len(a)); n = np.bincount(E[:, 0], minlength=len(a)) + np.bincount(E[:, 1], minlength=len(a)); a = .4 * a + .6 * s / np.maximum(n, 1)
    return a
def relax(V, V0, F, it): D = V - V0; return V0 + np.stack([smoothA(D[:, c], F, it) for c in range(3)], -1)
def grid(P, close=True):  # P[줄, 칸, 3] → 삼각형
    r, c = P.shape[:2]; F = []; m = c if close else c - 1
    i, j = np.meshgrid(np.arange(r - 1), np.arange(m), indexing='ij'); a = i * c + j; b = i * c + (j + 1) % c; d = a + c; e = b + c
    return P.reshape(-1, 3), np.concatenate([np.stack([a, d, b], -1).reshape(-1, 3), np.stack([b, d, e], -1).reshape(-1, 3)])
def tube(o, ax, side, fwd, K, n, m, sup=2.0):  # 축을 따라 [거리, 반지름x, 반지름z, 치우침x, 치우침z]
    s = np.linspace(K[0][0], K[-1][0], n); c = crv(K, s); th = np.arange(m) / m * 2 * np.pi; P = np.zeros((n, m, 3)); ct, st = np.cos(th), np.sin(th); f = (np.abs(ct) ** sup + np.abs(st) ** sup) ** (-1 / sup)
    for i in range(n): P[i] = o + ax * s[i] + side * ((c[i, 0] * ct * f + c[i, 2])[:, None]) + fwd * ((c[i, 1] * st * f + c[i, 3])[:, None])
    return P
def orient(V, F, out):  # 겉면이 바깥을 보게
    N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); d = (N * (V[F].mean(1) - out(V[F].mean(1)))).sum(-1).sum(); return F if d > 0 else F[:, ::-1]
def clip(V, F, f, X=None):  # f>0인 쪽만 남기고 경계선을 따라 반듯하게 자른다
    X = V if X is None else X; keep = f > 0; nV, nX = [*V], [*X]; E = {}; R = []
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: t = f[k[0]] / (f[k[0]] - f[k[1]]); t = min(.98, max(.02, t)); E[k] = len(nV); nV.append(V[k[0]] * (1 - t) + V[k[1]] * t); nX.append(X[k[0]] * (1 - t) + X[k[1]] * t)
        return E[k]
    for a, b, c in F:
        k = int(keep[a]) + int(keep[b]) + int(keep[c])
        if k == 3: R.append((a, b, c))
        elif k:
            while not (keep[a] and not keep[c] if k == 2 else keep[a] and not keep[b] and not keep[c]) or (k == 2 and not keep[b]): a, b, c = b, c, a
            if k == 1: R.append((a, cut(a, b), cut(a, c)))
            else: p, q = cut(b, c), cut(a, c); R += [(a, b, p), (a, p, q)]
    V2, X2, F2 = A(nV), A(nX), A(R); u, inv = np.unique(F2, return_inverse=True); return V2[u], inv.reshape(-1, 3), X2[u]
def mc(fn, lo, hi, h):
    lo, hi = A(lo, float), A(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1); d = fn(g); V, F, _, _ = marching_cubes(d, 0, spacing=(h,) * 3); V = V + lo; return V, F[:, ::-1]
# ── 거리 함수
sm = lambda a, b, k: (lambda h: b * (1 - h) + a * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1))
smx = lambda a, b, k: -sm(-a, -b, k)
def ell(p, c, r, R=None):
    q = p - A(c); q = q @ R if R is not None else q; r = A(r, float); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(p, a, b, ra, rb):
    a, b = A(a, float), A(b, float); t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)
def rot(ax, a): ax = norm(A(ax, float)); K = A([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
# ── 블렌더 도우미 (블렌더는 z가 위)
toB = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], -1); frB = lambda V: np.stack([V[:, 0], V[:, 2], -V[:, 1]], -1)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def obj(V, F, n='o'):
    me = bpy.data.meshes.new(n); me.from_pydata(toB(V).tolist(), [], F.tolist()); me.update(); o = bpy.data.objects.new(n, me); SC.collection.objects.link(o); return o
def back(o, ev=True):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()) if ev else o; me = e.to_mesh(); me.calc_loop_triangles(); V = A([v.co[:] for v in me.vertices]); F = A([t.vertices[:] for t in me.loop_triangles]); return frB(V), F
def simplify(V, F, ratio, smooth=0):
    o = obj(V, F); 
    if smooth: m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; r = back(o); bpy.data.objects.remove(o); return r
def add(name, part, V, F, W, X=None, mirror=True):  # W: {뼈: 무게 배열}
    X = V if X is None else X; ks = list(W); M = np.stack([np.broadcast_to(W[k], len(V)) for k in ks], -1).astype(float); o = np.argsort(-M, -1)[:, :4]; w = np.take_along_axis(M, o, -1); w /= w.sum(-1, keepdims=True); bi = A([B[k] for k in ks])[o]
    if w.shape[1] < 4: z = 4 - w.shape[1]; w = np.pad(w, ((0, 0), (0, z))); bi = np.pad(bi, ((0, 0), (0, z)))
    OUT.append([name, V, F, X, bi, w, PART[part]])
    if mirror:
        fl = A([-1, 1, 1]); nm = {i: (B[n[:-1] + 'R'] if n.endswith('L') else i) for i, n in enumerate(BONES)}; OUT.append([name + '_R', V * fl, F[:, ::-1], X * fl, np.vectorize(nm.get)(bi), w, PART[part]])
ident = lambda: (A([1., 0, 0]), A([0, 1., 0]), A([0, 0, 1.]))
ex, ey, ez = ident(); AS = norm(np.cross(AD, ez)); AS = AS if AS[0] > 0 else -AS  # 팔의 바깥쪽
# ════ 다리: 허벅지는 굵고 앞이 볼록, 무릎은 살짝 들어가고, 종아리는 뒤가 볼록, 발목은 가늘다
LEG = [[.20, .098, .104, 0, -.01], [.30, .1, .106, 0, -.012], [.42, .118, .126, .003, -.022], [.56, .144, .154, .006, -.034], [.70, .153, .166, .007, -.036], [.82, .149, .158, .005, -.02], [.90, .149, .154, .002, -.004], [.98, .156, .162, 0, .008], [1.06, .164, .17, 0, .008], [1.2, .204, .208, .003, .01], [1.38, .238, .242, .004, .01], [1.56, .254, .26, .002, 0], [1.74, .25, .258, 0, -.01]]
def legC(y): return mix(ANK[0], KNEE[0], np.clip((y - .27) / .71, 0, 1)) + (HIP[0] - KNEE[0]) * np.clip((y - .98) / .74, 0, 1)
P = tube(A([0, 0, 0]), ey, ex, ez, LEG, 38, 24); P[..., 0] += legC(P[..., 1])
kn = np.exp(-((P[..., 1] - .985) / .07) ** 2) * np.exp(-((P[..., 0] - .215) / .085) ** 2) * (P[..., 2] > 0); P[..., 2] += kn * .014  # 무릎뼈
V, F = grid(P); F = orient(V, F, lambda c: np.stack([legC(c[:, 1]), c[:, 1], c[:, 2] * 0], -1)); w = sst(.98 - .15, .98 + .15, V[:, 1]); add('leg', 'skin', V, F, {'thL': w, 'shL': 1 - w})
# 양말: 종아리 가운데까지 오는 골지 양말. 위 밴드가 도톰하다
off = .013; K = [[y, *(crv(LEG, [y])[0] + [off, off, 0, 0])] for y in (.2, .26, .34, .42, .5, .57)]; K += [[.60, *(crv(LEG, [.60])[0] + [off + .012, off + .012, 0, 0])], [.665, *(crv(LEG, [.665])[0] + [off + .014, off + .014, 0, 0])], [.685, *(crv(LEG, [.685])[0] + [.004, .004, 0, 0])]]
P = tube(A([0, 0, 0]), ey, ex, ez, K, 16, 32); P[..., 0] += legC(P[..., 1]); V, F = grid(P); F = orient(V, F, lambda c: np.stack([legC(c[:, 1]), c[:, 1], c[:, 2] * 0], -1)); w = sst(.2, .33, V[:, 1]); add('sock', 'sock', V, F, {'shL': w, 'ftL': 1 - w}, np.stack([np.arctan2(V[:, 2], V[:, 0] - legC(V[:, 1])), V[:, 1], V[:, 2]], -1))
# 무릎 보호대(왼쪽 한 짝만, 골라 신긴다)
K = [[y, *(crv(LEG, [y])[0] + [o, o, 0, 0])] for y, o in ((.80, .004), (.812, .02), (.86, .022), (.98, .026), (1.1, .022), (1.148, .02), (1.16, .004))]; P = tube(A([0, 0, 0]), ey, ex, ez, K, 20, 34); P[..., 0] += legC(P[..., 1]); V, F = grid(P); F = orient(V, F, lambda c: np.stack([legC(c[:, 1]), c[:, 1], c[:, 2] * 0], -1)); w = sst(.83, 1.13, V[:, 1]); add('pad', 'pad', V, F, {'thL': w, 'shL': 1 - w}, mirror=False)
# ════ 팔
ARM = [[-.02, .112, .115, 0, 0], [.12, .121, .124, 0, 0], [.3, .115, .118, 0, .002], [.44, .1, .104, 0, 0], [.52, .1, .102, 0, -.002], [.62, .108, .11, .002, 0], [.74, .1, .1, .002, 0], [.86, .08, .078, 0, 0], [.95, .069, .064, 0, 0], [.985, .068, .062, 0, 0]]
P = tube(SHO, AD, AS, ez, ARM, 30, 22); V, F = grid(P); F = orient(V, F, lambda c: SHO + ((c - SHO) @ AD)[:, None] * AD); d = (V - SHO) @ AD; w1 = sst(L1 - .12, L1 + .12, d); w2 = sst(L1 + L2 - .07, L1 + L2 + .03, d); add('arm', 'skin', V, F, {'uaL': 1 - w1, 'faL': w1 * (1 - w2), 'haL': w1 * w2})
K = [[s, *(crv(ARM, [s])[0] + [o, o, 0, 0])] for s, o in ((.845, .002), (.852, .02), (.875, .027), (.92, .027), (.943, .02), (.95, .002))]; V, F = grid(tube(SHO, AD, AS, ez, K, 14, 26)); F = orient(V, F, lambda c: SHO + ((c - SHO) @ AD)[:, None] * AD); add('band', 'band', V, F, {'faL': 1.}, np.stack([(V - SHO) @ AD, V[:, 1], V[:, 2]], -1))
K = [[s, *(crv(ARM, [s])[0] + [o, o, 0, 0])] for s, o in ((.2, .012), (.36, .012), (.38, .02), (.41, .02), (.43, .012), (.52, .012), (.7, .012), (.86, .012), (.9, .018), (.93, .018), (.94, .002))]; V, F = grid(tube(SHO, AD, AS, ez, K, 30, 24)); F = orient(V, F, lambda c: SHO + ((c - SHO) @ AD)[:, None] * AD); d = (V - SHO) @ AD; w1 = sst(L1 - .12, L1 + .12, d); add('sleeve', 'sleeve', V, F, {'uaL': 1 - w1, 'faL': w1}, np.stack([d, V[:, 1], V[:, 2]], -1), mirror=False)
# ════ 손 세 가지. 손목이 원점, 손가락은 -y, 손등은 +x, 엄지는 +z
def hand(kind):
    bend = {'relax': (.35, .55, .4), 'open': (.02, .1, .08), 'fist': (1.35, 1.5, .9)}[kind]; spread = {'relax': .05, 'open': .2, 'fist': .0}[kind]
    fs = []
    for i, (z, l) in enumerate([(.062, .92), (.021, 1.0), (-.02, .94), (-.058, .78)]):
        o = A([.004, -.135 - .012 * (1 - abs(i - 1.2) * .6), z]); a = (1.5 - i) * spread; q = o; seg = [.062 * l, .046 * l, .036 * l]; r = [.0245, .0225, .0205, .0175]; b = 0; pts = [o]
        for k in range(3): b += bend[k] + (i * .06 if kind == 'relax' else 0); q = q + seg[k] * A([-math.sin(b) * math.cos(a), -math.cos(b) * math.cos(a), math.sin(a)]); pts.append(q)
        fs.append((pts, r))
    th = {'relax': [(-.012, -.045, .05), (-.028, -.092, .098), (-.036, -.142, .11), (-.04, -.178, .108)], 'open': [(-.005, -.04, .05), (-.012, -.075, .108), (-.016, -.112, .152), (-.018, -.142, .18)], 'fist': [(-.012, -.05, .05), (-.045, -.1, .082), (-.082, -.135, .062), (-.095, -.145, .024)]}[kind]
    def fn(p):
        d = ell(p, (-.002, -.082, .004), (.043, .088, .083)); d = sm(d, cap(p, (0, .02, 0), (0, -.05, 0), .06, .056), .05)
        d = sm(d, ell(p, (-.018, -.055, .045), (.034, .05, .034)), .03)
        for pts, r in fs:
            f = np.minimum(np.minimum(cap(p, pts[0], pts[1], r[0], r[1]), cap(p, pts[1], pts[2], r[1], r[2])), cap(p, pts[2], pts[3], r[2], r[3])); d = sm(d, f, .014)
        f = sm(sm(cap(p, th[0], th[1], .034, .027), cap(p, th[1], th[2], .027, .0245), .01), cap(p, th[2], th[3], .0245, .019), .01); return sm(d, f, .02)
    V, F = mc(fn, (-.24, -.36, -.16), (.1, .05, .24), .0075); V, F = simplify(V, F, 1500 / len(F), 3); f = -.012 - V[:, 1] + .018; V, F, _ = clip(V, F, f); return V, F
HR = np.stack([AS, -AD, ez], 0)  # 손 좌표 → 몸 좌표
for k in ('relax', 'open', 'fist'):
    V, F = hand(k); F = orient(V, F, lambda c: c * 0 + A([0, -.09, 0])); W = V * 1.14 @ HR + WRI; add('hand_' + k, 'skin', W, F, {'haL': 1.}, W)
say('살')
# ════ 신발: 발목이 높은 농구화
def shoe():
    zc = lambda z: crv([[-.16, .0], [.1, .0], [.4, .012]], np.clip(z, -.16, .4))[..., 0]
    def outline(z, k=0): return crv([[-.2, .02], [-.185, .07], [-.14, .115], [-.05, .122], [.06, .124], [.18, .142], [.28, .143], [.36, .118], [.41, .07], [.43, .02]], np.clip(z, -.2, .43))[..., 0] + k
    def toe(z): return .045 * sst(.2, .45, z) + .012 * sst(-.1, -.2, z)
    def upper(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; d = ell(p, (.004, .1, .25), (.128, .125, .185)); d = sm(d, ell(p, (.002, .14, .1), (.118, .15, .2)), .07); d = sm(d, ell(p, (0, .12, -.07), (.112, .14, .125)), .06)
        a = cap(p, (0, .16, -.045), (0, .36, -.03), .118, .128); d = sm(d, a, .06); d = smx(d, y - (.335 + .035 * np.cos((z + .03) / .13 * 1.4) * -1 + .03), .012)  # 발목 깃: 앞뒤가 높고 옆이 낮다
        d = smx(d, -(y - .055 - toe(z)), .01); ns = np.exp(-((z - .205) / .035) ** 2) * sst(.1, .2, y) * .006; return d + ns
    def sole(p, y0, y1, k):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; w = outline(z, k); d2 = np.abs(x - zc(z)) - w; e = np.maximum(z - .425 - k * .9, -z - .195 - k * .9); d2 = smx(d2 * .85, e, .03); b = toe(z); return smx(d2, np.maximum(y - y1 - b, y0 + b * .9 - y), .022)
    parts = []
    g = lambda fn, n, part, h=.0125, s=2: (lambda VF: parts.append((part, *simplify(*VF, min(1, n / len(VF[1])), s))))(mc(fn, (-.2, -.03, -.26), (.2, .46, .5), h))
    g(upper, 1500, 'shoe'); g(lambda p: sole(p, .032, .088, .012), 700, 'sole'); g(lambda p: sole(p, .0, .036, .004), 420, 'sole')
    ton = lambda p: smx(ell(p, (0, .335, .085), (.07, .1, .03), rot((1, 0, 0), -.38)), -(p[..., 1] - .2), .01); g(ton, 260, 'lace', .01)
    def laces(p):
        d = 9 * np.ones(p.shape[:-1])
        for i in range(4): t = i / 3; y, z = mix(.30, .19, t), mix(.105, .225, t); w = mix(.058, .068, t); d = np.minimum(d, sm(cap(p, (-w, y - .018, z - .012), (0, y + .006, z + .016), .0125, .0135), cap(p, (0, y + .006, z + .016), (w, y - .018, z - .012), .0135, .0125), .01))
        return d
    g(laces, 700, 'lace', .0075, 1); g(lambda p: ell(p, (0, .24, -.165), (.05, .085, .02), rot((1, 0, 0), .06)), 160, 'lace', .01); return parts
for i, (pt, V, F) in enumerate(shoe()): F = orient(V, F, lambda c: c * 0 + V.mean(0)); add(f'shoe{i}', pt, V + A([ANK[0], 0, ANK[2] + .0]), F, {'ftL': 1.}, V + A([0, 0, .0 if pt != 'sole' else 0]))
say('신발')
# ════ 몸통(옷 안): 목, 어깨, 받쳐 입은 티
TOR = [[1.42, .2, .17, 0, -.01], [1.55, .345, .265, 0, -.02], [1.72, .365, .275, 0, -.022], [1.88, .325, .238, 0, -.005], [2.05, .287, .206, 0, .006], [2.2, .282, .204, 0, .006], [2.4, .308, .226, 0, .012], [2.55, .332, .235, 0, .012], [2.68, .35, .222, 0, 0], [2.78, .335, .195, 0, -.012], [2.86, .27, .165, 0, -.02], [2.92, .19, .14, 0, -.02], [2.97, .135, .125, 0, -.015]]
P = tube(A([0, 0, 0]), ey, ex, ez, TOR, 44, 40, 2.25); V, F = grid(P); TV, TF = V, orient(V, F, lambda c: c * A([0, 1, 0])); w = sst(1.78, 2.2, TV[:, 1]); tee_ok = 2.905 - .05 * sst(0, .2, TV[:, 2]) - TV[:, 1]; v, f, x = clip(TV + normals(TV, TF) * .008, TF, np.minimum(tee_ok, TV[:, 1] - 1.9)); w = sst(1.78, 2.2, v[:, 1]); add('teebody', 'tee', v, f, {'chest': w, 'hip': 1 - w}, mirror=False)
NK = [[2.72, .2, .16, 0, -.02], [2.84, .172, .145, 0, -.02], [2.92, .137, .127, 0, -.012], [3.0, .122, .12, 0, 0], [3.1, .12, .12, 0, .012], [3.34, .122, .125, 0, .03]]; V, F = grid(tube(A([0, 0, 0]), ey, ex, ez, NK, 20, 26)); F = orient(V, F, lambda c: c * A([0, 1, 0])); w = sst(2.92, 3.18, V[:, 1]); add('neck', 'skin', V, F, {'neck': w, 'chest': 1 - w}, mirror=False)
def folds(V, F, L, frm=None):  # L: [x0, y0, x1, y1, 폭, 높이, 앞(1)뒤(-1)]
    N = normals(V, F); q = V if frm is None else frm; o = np.zeros(len(V))
    for x0, y0, x1, y1, w, h, sd in L:
        a, b = A([x0, y0]), A([x1, y1]); ab = b - a; l = np.hypot(*ab); r = q[:, :2] - a; t = (r @ ab) / l ** 2; c = np.sin(np.clip(t, 0, 1) * np.pi) * .035; d = (r[:, 0] * ab[1] - r[:, 1] * ab[0]) / l + c; k = np.where(d > 0, w * .45, w * 1.25); o += h * np.exp(-(d / k) ** 2) * sst(-.12, .22, t) * sst(1.12, .8, t) * (sst(-.02, .05, q[:, 2] * sd) if sd else 1)
    return V + N * o[:, None]
# ════ 옷: 넉넉하게 재단한 뒤 천 시뮬레이션으로 늘어뜨린다
def cloth(V, F, pin, cols, frames=70, **kw):
    for V2, F2 in cols: o = obj(V2, F2, 'col'); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .012; o.collision.cloth_friction = 8
    o = obj(V, F, 'cl'); g = o.vertex_groups.new(name='pin'); [g.add([i], float(pin[i]), 'REPLACE') for i in range(len(V)) if pin[i] > .001]; m = o.modifiers.new('cl', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = kw.get('mass', .25); s.tension_stiffness = s.compression_stiffness = kw.get('st', 12); s.shear_stiffness = kw.get('sh', 4); s.bending_stiffness = kw.get('bend', .35); s.tension_damping = s.compression_damping = 8; s.bending_damping = .6; s.air_damping = 2; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; m.collision_settings.distance_min = .012; m.collision_settings.use_self_collision = False; m.collision_settings.collision_quality = 4; s.effector_weights.gravity = kw.get('g', .35); m.point_cache.frame_end = frames
    if kw.get('shrink'): s.shrink_min = kw['shrink']
    for f in range(1, frames + 1): SC.frame_set(f)
    m2 = o.modifiers.new('s', 'SMOOTH'); m2.factor = .5; m2.iterations = kw.get('sm', 2) + 3; r = back(o)[0]
    for q in list(bpy.data.objects): bpy.data.objects.remove(q)
    SC.frame_set(1); return r
# 반바지: 통이 넓고 밑단으로 갈수록 벌어진다
def pants(p):
    q = p.copy(); q[..., 0] = np.abs(q[..., 0]); y = q[..., 1]; r = crv([[1.0, .29, .325], [1.12, .286, .322], [1.3, .278, .31], [1.5, .268, .3], [1.7, .25, .28], [1.9, .23, .25]], np.clip(y, 1.0, 1.9)); cx = crv([[1.0, .335], [1.12, .325], [1.4, .29], [1.55, .25], [1.7, .2], [1.9, .15]], np.clip(y, 1.0, 1.9))[..., 0]
    a = np.arctan2(q[..., 2], q[..., 0] - cx); fl = sst(1.75, 1.1, y); wv = 1 + fl * (.03 * np.cos(a * 7 + .9) + .02 * np.cos(a * 11)); l = (np.hypot((q[..., 0] - cx) / r[..., 0], q[..., 2] / r[..., 1]) - wv) * r[..., 0]
    R = crv([[1.5, .38, .29], [1.7, .4, .305], [1.86, .37, .275], [2.02, .325, .235]], np.clip(y, 1.5, 2.02)); b = (np.hypot(q[..., 0] / R[..., 0], (q[..., 2] + .008) / R[..., 1]) - 1) * R[..., 1]; b = smx(b, 1.43 + .35 * np.abs(q[..., 0]) - y, .05); return sm(l, b, .05)
V, F = mc(pants, (-.72, .96, -.45), (.72, 2.06, .45), .03); V, F = simplify(V, F, .999, 2); V, F, _ = clip(V, F, np.minimum(V[:, 1] - 1.13, 2.0 - V[:, 1])); F = orient(V, F, lambda c: np.stack([np.sign(c[:, 0]) * .25, c[:, 1], c[:, 2] * 0], -1)); X = V.copy()
LV, LF = [], []
for s_ in (1, -1): P = tube(A([0, 0, 0]), ey, ex, ez, [[a, b + .01, c + .01, d, e] for a, b, c, d, e in LEG], 30, 26); P[..., 0] = (P[..., 0] + legC(P[..., 1])) * s_; v, f = grid(P); LV.append((v, orient(v, f, lambda c: np.stack([s_ * legC(c[:, 1]), c[:, 1], c[:, 2] * 0], -1))))
pin = sst(1.55, 1.8, V[:, 1]); BV = cloth(V, F, pin, [(TV, TF), *LV], 60, bend=.3, st=10, g=.35, sm=2); BV = relax(BV, V, F, 12); BV = folds(BV, F, [[.06, 1.54, .3, 1.4, .085, 0.030, 1], [-.06, 1.54, -.32, 1.42, .085, 0.030, 1], [.16, 1.45, .24, 1.16, .085, 0.034, 1], [-.16, 1.44, -.24, 1.16, .085, 0.034, 1], [.42, 1.6, .4, 1.16, .085, 0.034, 1], [-.42, 1.6, -.42, 1.16, .085, 0.034, 1], [.05, 1.5, .34, 1.4, .085, 0.030, -1], [-.05, 1.5, -.34, 1.4, .085, 0.030, -1], [.12, 1.42, .2, 1.14, .085, 0.034, -1], [-.12, 1.42, -.2, 1.14, .085, 0.034, -1]], X); SHV, SHF = BV.copy(), F.copy(); say('반바지', len(BV))
y = BV[:, 1]; t = sst(1.9, 1.5, y); lx = sst(-.045, .045, BV[:, 0]); add('shorts', 'shorts', BV, F, {'hip': 1 - t, 'thL': t * lx, 'thR': t * (1 - lx)}, X, mirror=False)
# 상의: 밑단에서 목까지 이어진 자루 모양. 어깨는 몸에 맞고 아래로 갈수록 넓다
JER = [[0, 1.575, .535, .425, -.005], [.18, 1.78, .512, .402, 0], [.36, 2.0, .478, .362, .006], [.52, 2.2, .45, .325, .012], [.66, 2.4, .43, .3, .014], [.76, 2.56, .415, .285, .01], [.84, 2.69, .395, .262, 0], [.905, 2.79, .345, .225, -.012], [.955, 2.865, .262, .186, -.02], [1, 2.915, .165, .15, -.02]]
n, m = 60, 96; s = np.linspace(0, 1, n); c = crv(JER, s); th = np.arange(m) / m * 2 * np.pi; P = np.zeros((n, m, 3)); q = (np.abs(np.cos(th)) ** 2.3 + np.abs(np.sin(th)) ** 2.3) ** (-1 / 2.3)
for i in range(n):
    fl = (1 - s[i]) ** 1.5; r = 1 + fl * (.05 * np.cos(th * 7 + .7) + .035 * np.cos(th * 11 + 2.1)); P[i] = np.stack([c[i, 1] * np.cos(th) * q * r, c[i, 0] + 0 * th, c[i, 2] * np.sin(th) * q * r + c[i, 3]], -1)
V, F = grid(P); F = orient(V, F, lambda c: c * A([0, 1, 0])); X = V.copy()
ang = np.arctan2(V[:, 2], V[:, 0]); front = V[:, 2] > 0; neck = np.where(front, ((V[:, 0] / .185) ** 2 + ((V[:, 1] - 2.93) / .2) ** 2) ** .5 - 1, ((V[:, 0] / .185) ** 2 + ((V[:, 1] - 2.93) / .1) ** 2) ** .5 - 1) * .15
arm = np.where(np.abs(V[:, 0]) > .2, (np.sqrt(((V[:, 1] - 2.7) / .235) ** 2 + ((V[:, 2] + .005) / .19) ** 2) - 1) * .19 + np.clip(.33 - np.abs(V[:, 0]), 0, 1) * 3, 1)
hem = V[:, 1] - 1.6 - .075 * np.clip(np.abs(V[:, 0]) / .5, 0, 1.1) ** 3 + .02 * (V[:, 2] < 0)  # 옆이 살짝 올라간 둥근 밑단
V, F, X = clip(V, F, np.minimum(np.minimum(neck, arm), hem)); keepX = X
hips = tube(A([0, 0, 0]), ey, ex, ez, [[1.1, .43, .3, 0, 0], [1.4, .46, .33, 0, -.005], [1.6, .425, .325, 0, -.015], [1.8, .37, .28, 0, -.012], [2.0, .3, .22, 0, 0]], 14, 40, 2.2); HV, HF = grid(hips); HF = orient(HV, HF, lambda c: c * A([0, 1, 0]))
pin = sst(2.45, 2.72, V[:, 1]); JV = cloth(V, F, pin, [(TV, TF), (HV, HF), (SHV + normals(SHV, SHF) * .012, SHF)], 80, bend=.12, st=8, g=.5, sm=1)
JV = relax(JV, V, F, 7); JV = folds(JV, F, [[.34, 2.42, .1, 2.02, .085, 0.034, 1], [-.35, 2.4, -.14, 2.06, .085, 0.034, 1], [.42, 2.1, .16, 1.86, .085, 0.030, 1], [-.43, 2.14, -.2, 1.84, .085, 0.032, 1], [.3, 1.95, .24, 1.6, .085, 0.034, 1], [-.27, 1.92, -.3, 1.6, .085, 0.037, 1], [.03, 1.9, .07, 1.6, .085, 0.025, 1], [.36, 2.4, .12, 2.1, .085, 0.034, -1], [-.36, 2.42, -.1, 2.0, .085, 0.034, -1], [.4, 2.05, .22, 1.72, .085, 0.034, -1], [-.38, 2.0, -.24, 1.66, .085, 0.034, -1], [.02, 1.98, -.04, 1.62, .085, 0.030, -1]], X); say('상의', len(JV))
w = sst(1.72, 2.22, JV[:, 1]); up = sst(2.45, 2.85, JV[:, 1]) * sst(.3, .42, np.abs(JV[:, 0])) * .3; leg = sst(1.85, 1.5, JV[:, 1]) * .28; lx = sst(-.12, .12, JV[:, 0]); add('jersey', 'jersey', JV, F, {'chest': w * (1 - up), 'hip': (1 - w) * (1 - leg), 'uaL': up * (JV[:, 0] > 0), 'uaR': up * (JV[:, 0] < 0), 'thL': (1 - w) * leg * lx, 'thR': (1 - w) * leg * (1 - lx)}, X, mirror=False)
# 티 소매: 넓은 반소매. 겨드랑이 쪽이 살짝 짧다
K = [[-.13, .07, .1, -.045, 0], [-.09, .112, .138, -.032, 0], [-.03, .14, .16, -.016, 0], [.05, .153, .17, -.004, 0], [.16, .168, .18, .003, 0], [.27, .186, .194, .006, 0], [.36, .2, .206, .007, 0]]; n, m = 26, 44; P = tube(SHO, AD, AS, ez, K, n, m); d = (P - SHO) @ AD; r = P - (SHO + d[..., None] * AD); a = np.arctan2(r @ ez, r @ AS); P = SHO + d[..., None] * AD + r * (1 + sst(.05, .34, d) * (.045 * np.cos(a * 5 + .5) + .02 * np.cos(a * 8)))[..., None]; V, F = grid(P); F = orient(V, F, lambda c: SHO + ((c - SHO) @ AD)[:, None] * AD); X = np.stack([((V - SHO) @ AD), np.arctan2((V - SHO) @ ez, (V - SHO) @ AS), V[:, 2]], -1)
AV, AF = grid(tube(SHO, AD, AS, ez, [[a, b + .004, c + .004, d, e] for a, b, c, d, e in ARM], 24, 24)); AF = orient(AV, AF, lambda c: SHO + ((c - SHO) @ AD)[:, None] * AD); pin = 1 - sst(.06, .2, (V - SHO) @ AD); SV = cloth(V, F, pin, [(AV, AF)], 50, bend=.5, st=12, g=.2, sm=1); SV = relax(SV, V, F, 6); d = (SV - SHO) @ AD; w = sst(-.12, .1, d) * .92; add('teesleeve', 'cuff', SV, F, {'uaL': w, 'chest': 1 - w}, X); say('소매')
# ════ 가려진 곳의 그늘(AO): 자세를 바꿔도 어색하지 않은 곳만 세게 쓴다
allV, allF, k = [], [], 0; vis = [q for q in OUT if not q[0].startswith(('hand_open', 'hand_fist', 'sleeve', 'pad', 'band'))]
for q in vis: allV.append(q[1]); allF.append(q[2] + k); k += len(q[1])
hd = [[2.96 + 1.62 * i / 12, .95 * math.sin(math.pi * max(.04, min(.96, i / 12))) ** .7, .85 * math.sin(math.pi * max(.04, min(.96, i / 12))) ** .7, 0, .03] for i in range(13)]; hv, hf = grid(tube(A([0, 0, 0]), ey, ex, ez, [[a + .2, b, c, d, e] for a, b, c, d, e in hd], 20, 24)); allV.append(hv); allF.append(hf + k)
T = BVHTree.FromPolygons([Vector(v) for v in np.concatenate(allV)], np.concatenate(allF).tolist()); rng = np.random.default_rng(3); D = norm(rng.normal(size=(72, 3)))
def aoOf(V, N):
    r = np.zeros(len(V))
    for i in range(len(V)):
        d = D * np.sign(D @ N[i])[:, None]; o = V[i] + N[i] * .012; h = 0; s = 0
        for q in d: c = q @ N[i]; s += c; hit = T.ray_cast(Vector(o), Vector(q), .55); h += c * (1 if hit[0] is None else min(1, hit[3] / .55) ** .7)
        r[i] = h / s
    return r
# ════ 내보내기
META = dict(bones=BONES, rest=dict(hip=[0, 1.72, 0], chest=[0, 1.98, 0], neck=[0, 2.95, 0], hipJ=HIP.tolist(), knee=KNEE.tolist(), ank=ANK.tolist(), sho=SHO.tolist(), elb=ELB.tolist(), wri=WRI.tolist(), ad=AD.tolist(), l=[L1, L2]), parts=[]); VB, IB = [], []; nv = ni = 0; OPT = ('hand_', 'sleeve', 'pad', 'band'); OUT.sort(key=lambda q: q[0].startswith(OPT)); NA = {}
from scipy.spatial import cKDTree
LO = []  # 멀리서 볼 때 쓰는 가벼운 몸
for name, V, F, X, bi, w, part in OUT:
    N = normals(V, F)
    if name[:6] in ('jersey', 'shorts', 'teesle'): N = norm(np.stack([smoothA(N[:, c], F, 5) for c in range(3)], -1))
    NA[name] = (N, smoothA(aoOf(V, N), F))
    v, f = simplify(V, F, max(.12, min(1, {'jersey': .3, 'shorts': .28}.get(name, .4)))); d, i = cKDTree(V).query(v, 4); k = 1 / np.maximum(d, 1e-5) ** 2; k /= k.sum(1, keepdims=True); XX = X[i]; j = i[:, 0]
    if name.startswith('sock'): x = X[j]
    else: x = (XX * k[..., None]).sum(1)
    NA['~' + name] = (norm((N[i] * k[..., None]).sum(1)), (NA[name][1][i] * k).sum(1)); LO.append(['~' + name, v, f, x, bi[j], w[j], part])
OUT += LO; say('그늘')
for name, V, F, X, bi, w, part in OUT:
    N, a = NA[name]; W = np.round(w * 255).astype(int); W[:, 0] += 255 - W.sum(1)
    q = np.zeros(len(V), dtype=[('p', '<i2', 3), ('ao', 'u1'), ('part', 'u1'), ('x', '<i2', 3), ('pad', '<i2'), ('n', 'i1', 4), ('b', 'u1', 4), ('w', 'u1', 4)]); q['p'] = np.round(V * 8000); q['x'] = np.round(X * 8000); q['ao'] = np.clip(a * 255, 0, 255); q['part'] = part; q['n'][:, :3] = np.round(N * 127); q['b'] = bi; q['w'] = W
    VB.append(q.tobytes()); IB.append((F + nv).astype('<u2').tobytes()); META['parts'].append([name, ni, F.size, part]); nv += len(V); ni += F.size
assert nv < 65536; js = json.dumps(META, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(sys.argv[1], 'wb').write(struct.pack('<III', len(js), nv, ni) + js + b''.join(VB) + b''.join(IB)); say('점', nv, '삼각형', ni // 3, [(p[0], p[2] // 3) for p in META['parts']])
