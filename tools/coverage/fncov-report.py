import json, sys, glob, collections, re
# Merge fncov.mjs outputs and list functions of js/generated/ that no session ran.
#   python3 tools/coverage/fncov-report.py <out-dir> <part.json>...
out, parts = sys.argv[1], sys.argv[2:]
acc = collections.defaultdict(lambda: collections.Counter())
for p in parts:
    for f, fns in json.load(open(p)).items():
        for k, c in fns.items():
            acc[f][k] += c
LUA = set('lapi lauxlib lbaselib lcode lcorolib lctype ldblib ldebug ldo ldump lfunc lgc linit liolib llex lmathlib lmem loadlib lobject lopcodes loslib lparser lstate lstring lstrlib ltable ltablib ltm lundump lutf8lib lvm lzio'.split())
rows, tot, hit = [], 0, 0
for f, fns in sorted(acc.items()):
    if not f.startswith('/js/generated/'):
        continue
    base = f.split('/')[-1][:-3]
    for k, c in fns.items():
        off, name = k.split(' ', 1)
        if name in ('(anon)', '') or name.startswith('__'):
            continue
        tot += 1
        if c:
            hit += 1
        else:
            rows.append((base, name, int(off)))
json.dump({'total': tot, 'hit': hit, 'unhit': rows}, open(out + '/unhit.json', 'w'))
by = collections.defaultdict(list)
for b, n, o in rows:
    by[b].append(n)
with open(out + '/unhit.txt', 'w') as w:
    w.write(f'{hit}/{tot} named functions in js/generated ran; {len(rows)} never ran\n')
    for b in sorted(by, key=lambda b: (b in LUA, -len(by[b]))):
        w.write(f'\n== {b} ({len(by[b])}){"  [lua]" if b in LUA else ""}\n' + ' '.join(sorted(by[b])) + '\n')
print(open(out + '/unhit.txt').read()[:200])
