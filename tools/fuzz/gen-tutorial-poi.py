import json, random, sys
# Tutorial walkthroughs in wizard mode: ^T to the tut-1 points of interest (spellbook, potion,
# boulders and trap door, stairs, portals, engravings) and try the matching commands there.
# The cursor is first pushed to (1,0) with H's and K's (getpos clamps to the map), so the hero's
# position before each teleport doesn't matter.
out, N, seed0 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 30000
roles = ['Archeologist','Barbarian','Caveman','Healer','Knight','Monk','Priest','Rogue','Ranger','Samurai','Tourist','Valkyrie','Wizard']
dates = ['20260715120000','20261113120000','20260101000000','20000110090000','20261106080000','20260617220000']
moves = list('hjklyubn') * 6 + list('HJKLYUBN') + list('s.') * 3
letters = list('abcdefghijklmnopqrstuvwxyz')

def tp(x, y):
    dx, dy = x + 3 - 1, y + 3          # des.map is drawn at offset (3,3); cursor starts at (1,0)
    return '\x1b\x1b\x14' + 'H' * 10 + 'K' * 3 + 'L' * (dx // 8) + 'l' * (dx % 8) + 'J' * (dy // 8) + 'j' * (dy % 8) + '.' + '\x1b\x1b'

import os
_lua = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../nethack-c/upstream/dat/tut-1.lua')).read()
MAP = _lua.split('des.map([[\n')[1].split(']]')[0].split('\n')
DIRS = {'h': (-1, 0), 'l': (1, 0), 'k': (0, -1), 'j': (0, 1), 'y': (-1, -1), 'u': (1, -1), 'b': (-1, 1), 'n': (1, 1)}

def step_onto(r, x, y):
    # ^T can't land on a trap: teleport next to it, then step in
    opts = [(k, x - dx, y - dy) for k, (dx, dy) in DIRS.items() if MAP[y - dy][x - dx] == '.']
    k, sx, sy = r.choice(opts)
    return tp(sx, sy) + k + 'y\x1b\x1b'

def rnd_letters(rnd, k):
    return ''.join(rnd.choice(letters) for _ in range(k))

POI = {
    'spell': lambda r: tp(57, 2) + ':\x1b,' + r.choice(['', 'a\r', '\r']) + '\x1b' + ''.join('r' + r.choice(letters) + '\x1b\x1b' for _ in range(4)) + '+\x1b' + 'Za.\x1b\x1b' + 'Za\x1b\x1b',
    'potion': lambda r: tp(72, 2) + ',' + '\x1b' + ''.join('q' + r.choice(letters) + '\x1b\x1b' for _ in range(3)),
    'boulders': lambda r: tp(70, 15) + r.choice(['n', 'l', 'nl', 'ln']) * r.randint(1, 3) + '\x1b',
    'trapdoor': lambda r: step_onto(r, 73, 15),
    'stairs': lambda r: tp(58, 10) + '>' + '\x1b\x1b',
    'portal': lambda r: step_onto(r, *r.choice([(4, 4), (27, 16), (19, 11), (21, 1), (27, 14), (66, 2)])),
    'engr': lambda r: tp(r.randint(2, 72), r.randint(1, 16)) + ':\x1b' + r.choice(['', 'E-' + r.choice(['n', 'y']) + 'Elbereth\n\x1b']),
    'remove': lambda r: tp(48, 16) + ':\x1b' + 'R' + r.choice(letters) + '\x1b' + 'T' + r.choice(letters) + '\x1b' + 'W' + r.choice(letters) + '\x1b',
    'door': lambda r: tp(49, 16) + 'o' + 'l' + '\x1b' + 'c' + 'l' + '\x1b' + '\x04' + 'l' + '\x1b',
    'help': lambda r: tp(64, 4) + ':\x1b' + '?\x1b' + '\x18\x1b',
    'quit': lambda r: '#quit\ny\x1b\x1b',
}

for i in range(N):
    rnd = random.Random(seed0 + i)
    role = rnd.choice(roles)
    rc = ('OPTIONS=name:wizard,role:%s,race:random,gender:random,align:random\n' % role
          + 'OPTIONS=tutorial,!legacy,!splash_screen,playmode:debug\n'
          + rnd.choice(['', 'OPTIONS=color\n', 'OPTIONS=time,showexp\n', 'OPTIONS=!autopickup\n', 'OPTIONS=color,DECgraphics\n']))
    mv = '\x1b\x1b\x1b\x14 \x1b\x1b\x1b'  # first ^T shows a Tip; dismiss it and cancel
    keys = [k for k in POI if k not in ('portal', 'trapdoor', 'stairs', 'quit')]
    for _ in range(rnd.randint(3, 7)):
        mv += POI[rnd.choice(keys)](rnd)
        mv += ''.join(rnd.choice(moves) for _ in range(rnd.randint(5, 40)))
    mv += POI[rnd.choice(['portal', 'portal', 'portal', 'trapdoor', 'stairs', 'quit'])](rnd)
    mv += ''.join(rnd.choice(moves + ['i\x1b', ':', 's', '>', '<']) for _ in range(rnd.randint(50, 300)))
    mv += '\x1bi\x1b+\x1b\\\x1b\x18 \x1bss:'
    d = {'version': 5, 'segments': [{'seed': seed0 + i, 'datetime': rnd.choice(dates), 'nethackrc': rc, 'moves': mv}]}
    json.dump(d, open(f'{out}/tpoi-{i:03d}.session.json', 'w'))
print(N)
