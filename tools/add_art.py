"""ChatGPT가 만든 그림 폴더를 통째로 게임에 넣는 도구.
  python3 tools/add_art.py 폴더 [폴더...]
파일 이름만 보고 알아서 나눈다. sd_*: SD 부품(cut_parts.py), *_bust*: 상반신, 나머지: art/x (배경, 관중, 골대, 소품, 아이콘, 장면, 카드).
다시 돌리면 같은 이름만 덮어쓴다."""
import sys, os, re, json
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cut_parts as C
X = os.path.join(C.ROOT, 'art/x'); LF = os.path.join(X, 'list.js')
def listing(): return json.loads(re.search(r'window\.EXTRA = (\{.*?\});', open(LF, encoding='utf8').read(), re.S)[1])
def note(n):
    d = listing(); d[n] = 1; open(LF, 'w', encoding='utf8').write('// tools/add_art.py가 쓰는 파일. 들어 있는 그림의 목록\nwindow.EXTRA = ' + json.dumps(dict(sorted(d.items())), ensure_ascii=False, separators=(',', ':')) + ';\n')
def put(im, n, side, q=86):
    if max(im.size) > side: im = im.resize([max(1, round(v * side / max(im.size))) for v in im.size], Image.LANCZOS)
    im.save(os.path.join(X, n + '.webp'), quality=q, method=6); note(n)
def cells(src, R, K): return C.split(C.clean(Image.open(src)), [[r * K + c for c in range(K)] for r in range(R)])
PROPS = ['ball', 'rack', 'bench', 'cat', 'cone', 'hurdle', 'tire', 'dummy', 'board']
ICON = {'ic_eq': (4, 4), 'ic_shop': (4, 4), 'ic_cap': (4, 4), 'ic_coin': (4, 4), 'ic_stat': (4, 4), 'ic_menu': (4, 4), 'ic_arc': (2, 2), 'ic_club': (2, 2), 'ic_fac': (2, 3), 'ic_sch1': (4, 4), 'ic_sch2': (4, 4), 'ic_sch3': (3, 3)}
def one(path):
    n = os.path.splitext(os.path.basename(path))[0]
    if n.startswith('sd_'): return C.sheet(n[3:], path)
    if '_bust' in n:
        im = Image.fromarray(C.clean(Image.open(path))); im.save(os.path.join(C.ROOT, 'art', n + '.webp'), quality=88, method=6); return
    if n in ICON:
        base, add = ('ic_sch', (int(n[-1]) - 1) * 16) if n.startswith('ic_sch') else (n, 0); side = 256 if n in ('ic_arc', 'ic_club', 'ic_fac') else 128
        if n in ('ic_club', 'ic_fac'): side = 420
        for i, (q, _) in cells(path, *ICON[n]).items():
            im = Image.fromarray(q); s = max(im.size); b = Image.new('RGBA', (s, s)); b.paste(im, ((s - im.size[0]) // 2, s - im.size[1] if n in ('ic_club', 'ic_fac') else (s - im.size[1]) // 2)); put(b, f'{base}_{i + add}', side)
        return
    if n == 'props': return [put(Image.fromarray(q), 'prop_' + PROPS[i], 420, 90) for i, (q, _) in cells(path, 3, 3).items()]
    if n == 'hoop':
        a = C.clean(Image.open(path)); h, w = a.shape[:2]; P = {}
        for k, (y0, y1, x0, x1) in {'stand': (0, h, 0, w // 2), 'rim': (0, h // 2, w // 2, w), 'net': (h // 2, h, w // 2, w)}.items():
            q = a[y0:y1, x0:x1]; ys, xs = (q[..., 3] > 40).nonzero(); put(Image.fromarray(q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]), 'hoop_' + k, 900, 90)
        return
    if n.startswith('crowd_'):  # 위는 앉은 모습, 아래는 환호하는 모습. 두 그림의 아랫선을 맞춘다
        a = C.clean(Image.open(path)); h = a.shape[0] // 2; tp = []
        for i in (0, 1): q = a[h * i:h * (i + 1)]; ys = (q[..., 3] > 60).any(1).nonzero()[0]; tp.append((q, ys.min(), ys.max() + 1))
        H = max(b - t for _, t, b in tp)
        for i, (q, t, b) in enumerate(tp): im = Image.new('RGBA', (q.shape[1], H)); im.paste(Image.fromarray(q[t:b]), (0, H - (b - t))); put(im, f'{n}_{i}', 1536)
        return
    im = Image.open(path); im = Image.fromarray(C.clean(im)) if n in ('logo', 'logo_mark') else im.convert('RGB')
    if n == 'logo': im = im.crop(im.getbbox())
    put(im, n, 760 if n.startswith('al_') else 1536)
if __name__ == '__main__':
    ok = bad = 0
    for d in sys.argv[1:]:
        for r, _, fs in os.walk(d):
            for f in sorted(fs, key=lambda f: (f.endswith('_turn.png'), f)):  # 도는 머리는 기본 머리 다음에
                if not re.search(r'\.(png|webp|jpe?g)$', f, re.I) or f.startswith('guide'): continue
                try: one(os.path.join(r, f)); ok += 1
                except Exception as e: bad += 1; print('!! 실패', f, type(e).__name__, e)
    print(f'넣은 그림 {ok}장, 실패 {bad}장')
