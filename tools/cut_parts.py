"""그림 부품 시트를 잘라 게임에 넣는 도구.
  python3 tools/cut_parts.py all 폴더
  python3 tools/cut_parts.py body 시트.png
  python3 tools/cut_parts.py head 아이디 시트.png [--gray]
결과: art/parts/*.webp 와 art/parts/meta.js (자리표). 자리표의 a, chin, face는 손으로 고쳐도 되고, 다시 자르면 덮어쓴다."""
import sys, json, os, re
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); ROOT = os.environ.get('HOOPS_ROOT', ROOT); OUT = os.path.join(ROOT, 'art/parts'); MF = os.path.join(OUT, 'meta.js')
BODY = [['torso', 'pelvis', 'shoe'], ['arm', 'leg', 'short'], ['hand_relax', 'hand_open', 'hand_grip']]
HEAD = [['base', 'happy', 'effort'], ['sad', 'closed', 'back']]
TURN = [['q', 'side', 'bq'], ['q_effort', 'side_effort', 'up']]
HANDS = [['ball_under', 'ball_top', 'vee'], ['point', 'thumb', 'push'], ['fist', 'flick', 'rim']]
def meta(): return json.loads(re.search(r'window\.PARTS = (\{.*\});', open(MF, encoding='utf8').read(), re.S)[1])
def write(m): open(MF, 'w', encoding='utf8').write('// tools/cut_parts.py가 쓰는 파일. 부품 그림의 자리표\nwindow.PARTS = ' + json.dumps(m, ensure_ascii=False, separators=(',', ':')) + ';\n')
def hsv(a): return np.asarray(Image.fromarray(a[..., :3]).convert('HSV')).astype(float) * [360 / 255, 1 / 255, 1]
def clean(im):
    a = np.array(im.convert('RGBA'))
    if a[..., 3].min() > 200:  # 배경이 투명하지 않으면 가장자리와 이어진 배경색을 지운다
        bg = np.median(np.concatenate([a[:6].reshape(-1, 4), a[-6:].reshape(-1, 4)]), 0)[:3]; near = np.abs(a[..., :3].astype(int) - bg).max(-1) < 26; lab, n = nd.label(near); e = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1]); e.discard(0); m = np.isin(lab, list(e)); a[..., 3] = np.where(m, 0, 255); a[..., 3] = nd.gaussian_filter(a[..., 3].astype(float), .8)
    a[a[..., 3] < 10] = 0; return a
def split(a, grid):
    """칸 경계를 조금 넘은 그림도 살리도록, 이어진 덩어리를 중심이 있는 칸에 넣는다"""
    R, C = len(grid), len(grid[0]); h, w = a.shape[:2]; lab, n = nd.label(a[..., 3] > 24, np.ones((3, 3))); out = {}
    for i, (cy, cx) in enumerate(nd.center_of_mass(lab > 0, lab, range(1, n + 1)), 1):
        out.setdefault(grid[min(R - 1, int(cy / h * R))][min(C - 1, int(cx / w * C))], []).append(i)
    res = {}
    for k, ids in out.items():
        size = nd.sum(lab > 0, lab, ids); ids = [i for i, s in zip(ids, np.atleast_1d(size)) if s > max(60, max(np.atleast_1d(size)) * .002)]; m = nd.binary_dilation(np.isin(lab, ids), iterations=2); ys, xs = np.where(m & (a[..., 3] > 8)); b = [xs.min(), ys.min(), xs.max() + 1, ys.max() + 1]; q = a[b[1]:b[3], b[0]:b[2]].copy(); q[~m[b[1]:b[3], b[0]:b[2]]] = 0; res[k] = (q, b)
    miss = [k for r in grid for k in r if k not in res]
    if miss: print('빠진 부품:', miss)
    return res
def pack(parts, name, limit):
    """부품을 한 장에 모아 저장하고 자리(box)를 돌려준다"""
    x = y = rowh = 0; W = limit; pos = {}
    for k, (q, _) in sorted(parts.items(), key=lambda t: -t[1][0].shape[0]):
        h, w = q.shape[:2]
        if x + w + 4 > W: x = 0; y += rowh + 4; rowh = 0
        pos[k] = [x + 2, y + 2, w, h]; x += w + 4; rowh = max(rowh, h)
    S = np.zeros((y + rowh + 4, W, 4), np.uint8)
    for k, (bx, by, w, h) in pos.items(): S[by:by + h, bx:bx + w] = parts[k][0]
    Image.fromarray(S).save(os.path.join(OUT, name + '.webp'), quality=90, alpha_quality=92, method=6, exact=True); return pos
def body(src, name='body', grid=BODY):
    P = split(clean(Image.open(src)), grid); P = {k: (cv(q, 1024 / Image.open(src).size[0]), b) for k, (q, b) in P.items()}; pos = pack(P, name, 1024); al = np.concatenate([q[q[..., 3] > 200] for q, _ in P.values()])[None]; H = hsv(al)[0]; h, s, v = H.T; ref = lambda m: int(np.percentile(v[m], 70)) if m.sum() > 20 else 230
    m = meta(); m[name] = {'parts': {k: {'box': b} for k, b in pos.items()}, 'ref': {'main': ref((s > .3) & (h > 185) & (h < 268)), 'trim': ref((s > .3) & (h > 78) & (h <= 185)), 'tee': ref((s > .2) & (h >= 268) & (h < 346)), 'skin': ref((s > .06) & (s < .5) & (h < 48) & (v > 150))}}; write(m); print(name, list(m[name]['parts']))
def cv(q, s):
    import cv2
    return q if s > .98 else cv2.resize(q, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
def turn(key, src):
    """도는 머리 여섯 조각. 정수리에서 턱까지의 높이를 기본 머리와 맞추고, 목이 붙을 자리는 머리통 가운데로 잡는다"""
    m = meta(); h = m['heads'][key]; bb, bc = h['parts']['base']['box'], h['parts']['base']['chin']; H0 = bc[1] - bb[1]; off = (bc[0] - bb[0] - bb[2] / 2) / H0; P = split(clean(Image.open(src)), TURN); sk = np.array([int(h['skin'][i:i + 2], 16) for i in (1, 3, 5)]) if not h.get('gray') else np.array([255, 227, 210])
    def chin(q):  # 가장 큰 살빛 덩어리의 맨 아래
        d = (np.abs(q[..., :3].astype(int) - sk).max(-1) < 34) & (q[..., 3] > 200); d[:int(q.shape[0] * .35)] = 0; lab, n = nd.label(nd.binary_opening(d, iterations=2)); 
        if not n: return None
        i = 1 + int(np.argmax(nd.sum(d, lab, range(1, n + 1)))); return int(np.where(lab == i)[0].max()) + 4
    C = {k: chin(P[k][0]) for k in ('q', 'q_effort', 'side', 'side_effort', 'up') if k in P}; Hs = [C[k] for k in ('q', 'q_effort', 'side', 'side_effort') if C.get(k)]; Hq = float(np.median(Hs)) if Hs else P['q'][0].shape[0]; R, W = Image.open(src).size[1] / 2, Image.open(src).size[0] / 3; out = {}
    for k, (q, b) in P.items():
        y = C.get(k); y = Hq if y is None or abs(y / Hq - 1) > .16 else y  # 턱을 못 찾으면 같은 시트의 높이를 쓴다
        top = q[:int(Hq * .55), :, 3] > 60; xs = np.where(top.sum(0) > Hq * .12)[0]; cx = (xs.min() + xs.max()) / 2; f = {'q': .05, 'up': .02, 'side': -.02, 'bq': -.04}[k.split('_')[0]]; out[k] = [q, cx + (off * .5 + f) * Hq, y]
    s = H0 / Hq; P2 = {k: (cv(q, s), 0) for k, (q, _, _) in out.items()}; s = {k: P2[k][0].shape[0] / out[k][0].shape[0] for k in out}; pos = pack(P2, key + '_t', max(1024, max(q.shape[1] for q, _ in P2.values()) + 8)); u = Hq * s['q'] if 'q' in s else H0
    m.setdefault('turn', {})[key] = {'face': round(h['face'] * u / H0), 'parts': {k: {'box': b, 'chin': [round(b[0] + out[k][1] * s[k]), round(b[1] + out[k][2] * s[k])]} for k, b in pos.items()}}; write(m); print(key, '도는 머리', '배율 %.2f' % (H0 / Hq), {k: v for k, v in C.items()})
SHEETS = {'body': ('body', BODY), 'body_side': ('body_side', BODY), 'body_back': ('body_back', BODY), 'hands': ('hands', HANDS), 'winter': ('bodyw', BODY), 'winter_side': ('bodyw_side', BODY), 'winter_back': ('bodyw_back', BODY)}
def sheet(n, src):
    """sd_ 뒤의 이름을 보고 알맞게 자른다"""
    if n in SHEETS: body(src, *SHEETS[n])
    elif n.endswith('_turn'): turn(n[:-5], src)
    else: head(n, src, n.startswith('g_'))
def eyes(P, chin):
    """눈 뜬 그림과 감은 그림의 차이로 두 눈의 자리를 찾는다. 살색은 머리색과 헷갈려도 눈은 틀리지 않는다"""
    a, b = P['base'][0].astype(int), P['closed'][0].astype(int); ox, oy = round(chin['base'][0] - chin['closed'][0]), round(chin['base'][1] - chin['closed'][1]); h, w = a.shape[:2]; c = np.zeros_like(a); y0, x0 = max(0, oy), max(0, ox); q = b[max(0, -oy):, max(0, -ox):][:h - y0, :w - x0]; c[y0:y0 + q.shape[0], x0:x0 + q.shape[1]] = q
    d = (np.abs(a[..., :3] - c[..., :3]).max(-1) > 70) & (a[..., 3] > 200) & (c[..., 3] > 200); d[:int(h * .42)] = 0; d = nd.binary_closing(nd.binary_opening(d, iterations=2), iterations=6); lab, n = nd.label(d); s = nd.sum(d, lab, range(1, n + 1)); two = np.argsort(s)[-2:] + 1; m = np.isin(lab, two); ys, xs = np.where(m); L = sorted((np.where(lab == i)[1].mean(), np.where(lab == i)[1].min(), np.where(lab == i)[1].max(), np.where(lab == i)[0].max()) for i in two); return L, xs.min(), xs.max(), ys.max()
def head(key, src, gray):
    import cv2
    P = split(clean(Image.open(src)), HEAD); q0 = P['base'][0]; cx, cy, fw = q0.shape[1] / 2, 0., 1.; chin = {'base': (cx, cy)}
    ref = cv2.cvtColor(q0, cv2.COLOR_RGBA2GRAY); H0, W0 = ref.shape; t = ref[:int(H0 * .45), int(W0 * .15):int(W0 * .85)]  # 윗머리 모양으로 표정끼리 자리를 맞춘다
    for k, (q, _) in P.items():
        if k in ('base', 'back'): continue
        pad = 60; g = cv2.copyMakeBorder(cv2.cvtColor(q, cv2.COLOR_RGBA2GRAY), pad, pad, pad, pad, cv2.BORDER_CONSTANT); best = max(((lambda r: (r[1], sc, r[3]))(cv2.minMaxLoc(cv2.matchTemplate(g, cv2.resize(t, None, fx=sc, fy=sc), cv2.TM_CCOEFF_NORMED))) for sc in np.arange(.9, 1.101, .02)), key=lambda r: r[0]); _, sc, (x, y) = best
        if abs(sc - 1) > .01: P[k] = (cv2.resize(q, None, fx=1 / sc, fy=1 / sc, interpolation=cv2.INTER_AREA), P[k][1])
        chin[k] = ((x - pad) / sc - W0 * .15 + cx, (y - pad) / sc + cy); print(k, '맞춤 %.2f 크기 %.2f' % best[:2])
    L, e0, e1, ey = eyes(P, chin); dx = (e0 + e1) / 2 + (e1 - e0) * .05 - cx; col = q0[:, int(cx + dx - 14):int(cx + dx + 14), 3] > 200; dy = float(np.median([np.where(c)[0].max() for c in col.T])); fw = (L[1][0] - L[0][0]) * 2.05  # 두 눈 사이 거리로 얼굴 크기를 잰다
    cx += dx; cy += dy; chin = {k: (x + dx, y + dy) for k, (x, y) in chin.items()}; print('눈 사이', round(L[1][0] - L[0][0]), '눈-턱', round(cy - ey))
    if 'back' in P:  # 뒷머리는 안내 그림과 같은 칸 자리에 그렸으므로 칸 안의 턱 자리를 그대로 쓴다
        W, H = Image.open(src).size; b0, b1 = P['base'][1], P['back'][1]; chin['back'] = (b0[0] + cx + W * 2 / 3 - b1[0], b0[1] + cy + H / 2 - b1[1])
    x0, y0 = int(cx), int(cy - fw * .13); sq = q0[max(0, y0 - 8):y0 + 8, [*range(int(x0 - fw * .24), int(x0 - fw * .14)), *range(int(x0 + fw * .14), int(x0 + fw * .24))], :3].reshape(-1, 3); skin = '#%02x%02x%02x' % tuple(int(v) for v in np.median(sq, 0)); print('피부', skin)  # 턱 옆의 피부색: 몸을 얼굴과 같은 색으로 칠한다
    sc = min(1, 210 / fw)
    if sc < 1: P = {k: (cv2.resize(q, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA), b) for k, (q, b) in P.items()}
    pos = pack(P, key, max(1024, max(q.shape[1] for q, _ in P.values()) + 8)); m = meta(); m.setdefault('heads', {})[key] = {'face': round(fw * sc), 'skin': skin, 'parts': {k: {'box': b, 'chin': [round(b[0] + chin[k][0] * sc), round(b[1] + chin[k][1] * sc)]} for k, b in pos.items()}, **({'gray': 1} if gray else {})}; write(m); print(m['heads'][key])
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'all':  # 폴더 안의 sd_body.png, sd_g_*.png(공용), sd_아이디.png를 한꺼번에
        for f in sorted(os.listdir(a[1])):
            r = re.match(r'sd_(.+)\.(png|webp)$', f)
            if r: print('==', f); sheet(r[1], os.path.join(a[1], f))
        sys.exit()
    body(a[1]) if a[0] == 'body' else head(a[1], a[2], '--gray' in a)
