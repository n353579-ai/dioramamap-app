# 깃허브 이슈(청주 소식 쓰기)로 올린 글을 웹 글·일정 자료(events.json)·사이트맵으로 만든다.
#   python -I build.py issues.json <사이트 폴더> [report.json]
# 늘 처음부터 다시 만든다: 이슈를 고치면 글이 바뀌고, 이슈를 닫으면 글과 지도 깃발이 내려간다.
import sys, json, re, os, glob, shutil, datetime as D
from html import escape as E
SITE = 'https://n353579-ai.github.io/dioramamap-app/'
src, root = sys.argv[1], sys.argv[2]
today = (D.datetime.now(D.timezone.utc) + D.timedelta(hours=9)).date()
here = os.path.dirname(os.path.abspath(__file__))
places = json.load(open(os.path.join(here, 'places.json'), encoding='utf-8'))
key = lambda s: re.sub(r'[\s·()\-]', '', s).lower()

raw = json.load(open(src, encoding='utf-8'))
issues = [i for p in raw for i in (p if isinstance(p, list) else [p])]
F = {'종류': 'kind', '시작 날짜': 's', '끝 날짜': 'e', '장소': 'place', '좌표 (위도, 경도)': 'coord', '내용': 'body', '출처 주소': 'src'}

def fields(md):
    out, cur = {}, None
    for ln in (md or '').replace('\r', '').split('\n'):
        m = re.match(r'^###\s+(.+?)\s*$', ln)
        if m and m[1] in F and F[m[1]] not in out: cur = F[m[1]]; out[cur] = []; continue
        if cur: out[cur].append(ln)
    out = {k: '\n'.join(v).strip() for k, v in out.items()}
    return {k: ('' if v == '_No response_' else v) for k, v in out.items()}

def date(s):
    m = re.fullmatch(r'\s*(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})[.일]?\s*', s)
    if not m: raise ValueError(s)
    return D.date(*map(int, m.groups()))

def where(f):
    for t in (f.get('coord', ''), f.get('place', '')):
        m = re.search(r'(3[3-8]\.\d{3,})\s*,\s*(12[4-9]\.\d{3,}|13[01]\.\d{3,})', t)
        if m: return float(m[1]), float(m[2]), '적어 주신 좌표'
    k = key(f.get('place', ''))
    if len(k) >= 2:
        for c in (k, re.sub(r'^(충북|충청북도)?청주시?', '', k), '청주' + k):
            q = places.get(c)
            if q: return q[0], q[1], '장소 이름'
    return None

def md(s):   # 문단, 목록, 주소 링크만
    out = []
    for para in re.split(r'\n\s*\n', s.strip()):
        ls = [l.rstrip() for l in para.split('\n') if l.strip()]
        link = lambda t: re.sub(r'(https?://[^\s<>"\']+)', r'<a href="\1" rel="nofollow noopener" target="_blank">\1</a>', E(t, quote=False))
        if ls and all(re.match(r'^\s*[-*]\s+', l) for l in ls): out.append('<ul>' + ''.join('<li>' + link(re.sub(r'^\s*[-*]\s+', '', l)) + '</li>' for l in ls) + '</ul>')
        elif ls: out.append('<p>' + '<br>'.join(link(re.sub(r'^#+\s*', '', l)) for l in ls) + '</p>')
    return '\n'.join(out)

def when(s, e):
    t = f'{s.month}월 {s.day}일'
    if e != s: t += f'~{e.day}일' if (e.year, e.month) == (s.year, s.month) else f'~{e.month}월 {e.day}일'
    return t

def page(path, title, desc, body, ld=None, depth=1):
    up = '../' * depth
    h = f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><meta name="description" content="{E(desc)}">
<link rel="canonical" href="{SITE}{path}"><link rel="icon" href="{up}icons/icon-192.png"><link rel="stylesheet" href="{up}guide/page.css">
<meta property="og:type" content="article"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:image" content="{SITE}icons/icon-512.png"><meta property="og:url" content="{SITE}{path}">
''' + (('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n') if ld else '') + f'''</head><body><header><a class="logo" href="{up}index.html">디오라마 맵</a><nav><a href="{up}guide/index.html">소개</a><a href="{up}news/index.html">청주 소식</a></nav></header>
<main>
{body}
</main><footer>디오라마 맵 · 문의 gmuamake@gmail.com · <a href="{up}privacy.html">개인정보처리방침</a></footer><script src="{up}appbar.js"></script><script src="{up}ga.js"></script></body></html>
'''
    p = os.path.join(root, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8', newline='\n').write(h)

posts, report = [], {}
for i in issues:
    if 'pull_request' in i: continue
    n, t, f, bad = i['number'], i['title'].strip(), fields(i['body']), []
    if not t: bad.append('제목이 없습니다.')
    if not f.get('body'): bad.append('"내용" 칸이 비어 있습니다.')
    shop = f.get('kind', '').startswith('가게 소식')
    if not (shop and not f.get('src')) and not re.match(r'^https?://\S+$', f.get('src', '')): bad.append('"출처 주소"가 http 로 시작하는 주소가 아닙니다. 날짜와 장소를 확인한 공식 페이지 주소가 있어야 싣습니다.')
    s = e = None
    if f.get('s'):
        try: s = date(f['s']); e = date(f['e']) if f.get('e') else s
        except ValueError: bad.append('날짜를 못 읽었습니다. 2027-04-03 처럼 적어 주세요.')
        else:
            if e < s: bad.append('끝 날짜가 시작 날짜보다 빠릅니다.')
            elif (e - s).days > 200: bad.append('기간이 200일을 넘습니다. 날짜를 확인해 주세요.')
    if bad: report[n] = '아직 안 실렸습니다. 아래를 고쳐 저장하면 다시 확인합니다.\n\n' + '\n'.join('- ' + b for b in bad); continue
    w = where(f) if s else None
    p = dict(n=n, t=t, kind=f.get('kind') or '알림', s=s, e=e, place=f.get('place', ''), w=w, body=f['body'], src=f.get('src', ''), at=i['created_at'][:10], up=i['updated_at'][:10])
    posts.append(p)
    m = f'실렸습니다. 1~3분 뒤 보입니다: {SITE}news/{n}.html\n\n'
    if not s: m += '날짜가 없는 글이라 지도에는 깃발이 안 섭니다.'
    elif e < today: m += '이미 지난 날짜라 지도에는 깃발이 안 섭니다. 날짜가 맞는지 확인해 주세요.'
    elif not w: m += '**자리를 못 찾아 지도에는 아직 안 뜹니다.** "좌표" 칸에 `36.6422, 127.4697` 처럼 위도, 경도를 적고 저장해 주세요.'
    else:
        x, z = (w[1] - 127.489) / 0.0000112, (36.6356 - w[0]) / 0.000009
        m += f'지도 깃발: {when(s, e)} · {t} ({w[2]} {w[0]:.5f}, {w[1]:.5f}). ' + ('시작 45일 전부터 끝나는 날까지 섭니다.' if -7000 <= x <= 5000 and -7000 <= z <= 5000 else '**이 자리는 지금 만들어 둔 청주 지도 밖이라 목록에만 나옵니다.** 좌표가 맞는지 확인해 주세요.')
    report[n] = m

shutil.rmtree(os.path.join(root, 'news'), ignore_errors=True)
for p in posts:
    d = f'{p["s"].year}년 {when(p["s"], p["e"])}' if p['s'] else ''
    rows = ''.join(f'<tr><th>{a}</th><td>{b}</td></tr>' for a, b in (('날짜', d), ('장소', E(p['place']))) if b)
    past = p['e'] and p['e'] < today
    mapq = ''
    if p['w']: mapq = f'<p><a class="btn" href="../index.html?x={round((p["w"][1]-127.489)/0.0000112)}&amp;z={round((36.6356-p["w"][0])/0.000009)}">이 자리를 3D 지도로 보기</a></p>'
    ld = None
    if p['s']:
        ld = {'@context': 'https://schema.org', '@type': 'Event', 'name': p['t'], 'startDate': str(p['s']), 'endDate': str(p['e']), 'description': p['body'][:300], 'location': {'@type': 'Place', 'name': p['place'] or '청주', 'address': '충청북도 청주시'}}
    page(f'news/{p["n"]}.html', f'{p["t"]}{" (" + d + ")" if d else ""} - 청주 소식', (f'{d} {p["place"]}. ' if d else '') + re.sub(r'\s+', ' ', p['body'])[:110],
         f'<p class="k">{E(p["kind"])}{" · 지난 행사" if past else ""}</p><h1>{E(p["t"])}</h1>' + (f'<table>{rows}</table>' if rows else '') + md(p['body']) + mapq +
         '<p class="src">' + (f'출처: <a href="{E(p["src"])}" rel="nofollow noopener{" sponsored" if "광고" in p["kind"] else ""}" target="_blank">{E(p["src"])}</a>' if p['src'] else '가게에서 알려 온 내용입니다.') + f'<br>올린 날 {p["at"]}. 내용은 바뀔 수 있으니 가시기 전에 확인하세요.' + ('<br>광고비를 받고 실은 글입니다.' if '광고' in p['kind'] else '') + '</p>', ld)
card = lambda p: f'<li><a href="{p["n"]}.html"><b>{E(p["t"])}</b><span>{"광고 · " if "광고" in p["kind"] else ""}{(str(p["s"].year) + "년 " + when(p["s"], p["e"])) if p["s"] else p["at"]}{" · " + E(p["place"]) if p["place"] else ""}</span></a></li>'
soon = sorted((p for p in posts if p['s'] and p['e'] >= today), key=lambda p: p['s'])
rest = sorted((p for p in posts if not p['s']), key=lambda p: -p['n']); past = sorted((p for p in posts if p['s'] and p['e'] < today), key=lambda p: p['e'], reverse=True)
sec = lambda h, l: f'<h2>{h}</h2><ul class="cards">' + ''.join(map(card, l)) + '</ul>' if l else ''
page('news/index.html', '청주 소식 - 축제·행사·장날 일정', '청주에서 열리는 축제, 공연, 전시, 장날 일정. 3D 지도에서 열리는 자리를 바로 볼 수 있습니다.',
     '<h1>청주 소식</h1><p>청주에서 열리는 축제와 행사입니다. 날짜가 가까워지면 <a href="../index.html">3D 지도</a>의 그 자리에 깃발이 섭니다.</p>' + (sec('다가오는 일정', soon) or '<h2>다가오는 일정</h2><p>아직 올라온 일정이 없습니다.</p>') + sec('가게 소식과 알림', rest) + sec('지난 행사', past[:60]))

ev = [dict(n=p['n'], k=p['kind'], t=p['t'], s=str(p['s']), e=str(p['e']), d=when(p['s'], p['e']), p=p['place'], lat=p['w'][0] if p['w'] else None, lon=p['w'][1] if p['w'] else None, b=p['body'][:400], u=f'{SITE}news/{p["n"]}.html') for p in soon]
json.dump({'events': ev}, open(os.path.join(root, 'events.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
urls = [('', None)] + [('guide/' + os.path.basename(g), None) for g in sorted(glob.glob(os.path.join(root, 'guide', '*.html')))] + [('news/index.html', None)] + [(f'news/{p["n"]}.html', p['up']) for p in posts]
open(os.path.join(root, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{u}</loc>' + (f'<lastmod>{m}</lastmod>' if m else '') + '</url>\n' for u, m in urls) + '</urlset>\n')
if len(sys.argv) > 3: json.dump(report, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False)
sys.stdout.buffer.write(f'글 {len(posts)}개, 다가오는 일정 {len(ev)}개, 못 실은 글 {len(report) - len(posts)}개\n'.encode())
