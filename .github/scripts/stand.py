import os, re, datetime, zoneinfo
s = open('index.html', encoding='utf-8').read()
t = datetime.datetime.fromtimestamp(int(os.environ['T']), zoneinfo.ZoneInfo('Europe/Berlin'))
jetzt = t.strftime('%d.%m.%Y, %H:%M Uhr')
s = re.sub(r'(Zentrale-Stand:<br><b>)[^<]*(</b>)', r'\g<1>' + jetzt + r'\2', s, count=1)
D = re.compile(r'\((\d\d)\.(\d\d)\.(20\d\d),? (\d{1,2})[:.](\d\d) Uhr\)')
def neuester(abschnitt):
    best = None
    for m in D.finditer(re.sub(r'<[^>]+>', '', abschnitt)):
        k = (m.group(3), m.group(2), m.group(1), m.group(4).zfill(2), m.group(5))
        if best is None or k > best: best = k
    return best and f'{best[2]}.{best[1]}.{best[0]}, {best[3]}:{best[4]} Uhr'
for mid in ('wf', 'mx'):
    a = s.find(f'<main id="{mid}"'); b = s.find('</main>', a)
    if a < 0: continue
    sec = s[a:b]; st = neuester(sec)
    if not st: continue
    sec2 = re.sub(r'Stand: \d\d\.\d\d\.20\d\d, \d{1,2}:\d\d Uhr', 'Stand: ' + st, sec, count=1)
    s = s[:a] + sec2 + s[b:]
open('index.html', 'w', encoding='utf-8').write(s)
print('Zentrale-Stand', jetzt)
