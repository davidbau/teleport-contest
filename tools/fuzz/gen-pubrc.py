import json, random, sys, glob, os, re
# Random play under the public sessions' own rc files (DECgraphics, explore mode, msg_window,
# disclose, pickup_types, BIND/SYMBOLS...), with the role changed at random, half the sessions
# in explore mode. Ends with the public sessions' trailer.
#   python3 tools/fuzz/gen-pubrc.py <sessions-dir> <out> N L [seed0]
src, out, N, L = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
seed0 = int(sys.argv[5]) if len(sys.argv) > 5 else 70000
rcs = []
for f in sorted(glob.glob(os.path.join(src, '*.session.json'))):
    rcs.append(json.load(open(f))['segments'][0]['nethackrc'])
roles = ['Archeologist','Barbarian','Caveman','Healer','Knight','Monk','Priest','Rogue','Ranger','Samurai','Tourist','Valkyrie','Wizard']
dates = ['20000110090000', '20000205090000', '20000601120000', '20000801190000', '20001013090000', '20260401090000', '20260414173108', '20260503024327']
moves = list('hjklyubn') * 6 + list('HJKLYUBN') + list('s.') * 3 + ['_<', '_>', '>', '<']
cmds = ['i\x1b', ',', ',\x1b', '>', '<', 'e', 'q', 'r', 'z', 'a', 't', 'f', 'w', 'W', 'T', 'P', 'R', 'Q', 'd', 'D', 'x', 'E-', 'o', 'c',
        '#pray\n', '#chat\n', '#sit\n', '#loot\n', '#force\n', '#offer\n', '#turn\n', '#enhance\n', '#dip\n', '^', ':', ';', 'C',
        '\x04', '\x14', '\\', '+', '\x18', '20s', '#terrain\n', '#overview\n', '\x10', 'F', 'Z', '#ride\n', '#quit\n', 'X']
answers = list('yn \x1b\x1b\r') + list('abcdefghijklmnopqrstuvwxyz') + list('hjkl.<>*-?$')
for i in range(N):
    rnd = random.Random(seed0 + i)
    rc = rnd.choice(rcs)
    rc = re.sub(r',?race:\w+|,?gender:\w+|,?align:\w+', '', rc)
    rc = re.sub(r'role:\w+', 'role:' + rnd.choice(roles) + ',race:random,gender:random,align:random', rc)
    rc = rc.replace('playmode:debug', 'playmode:explore' if i % 2 else 'playmode:normal')
    if i % 2 and 'playmode' not in rc:
        rc += 'OPTIONS=playmode:explore\n'
    if 'tutorial' not in rc:
        rc += 'OPTIONS=!tutorial\n'
    mv = '\x1b\x1b\x1b'
    while len(mv) < L:
        x = rnd.random()
        if x < 0.6: mv += rnd.choice(moves)
        elif x < 0.92: mv += rnd.choice(cmds) + ''.join(rnd.choice(answers) for _ in range(rnd.randint(0, 3)))
        else: mv += rnd.choice(answers)
    mv += '\x1b\x1bi\x1b+\x1b\\\x1b\x18 \x1bss:'
    d = {'version': 5, 'segments': [{'seed': seed0 + i, 'datetime': rnd.choice(dates), 'nethackrc': rc, 'moves': mv}]}
    json.dump(d, open(f'{out}/pubrc-{i:03d}.session.json', 'w'))
print(N)
