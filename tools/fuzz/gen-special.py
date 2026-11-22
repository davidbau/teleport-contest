import json, random, sys
# Random play on the special levels: wizard mode, ^V to a named level through the level list
# (^V ? Enter, then ':' searches the menu), random keys there, then maybe another level.
# Half the sessions save at the end of a segment and restore in the next.
#   python3 tools/fuzz/gen-special.py <out> N L [seed0]
out, N, L = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
seed0 = int(sys.argv[4]) if len(sys.argv) > 4 else 60000
roles = ['Archeologist','Barbarian','Caveman','Healer','Knight','Monk','Priest','Rogue','Ranger','Samurai','Tourist','Valkyrie','Wizard']
dates = ['20260715120000','20260713230000','20261113120000','20260227030000','20260101000000','20000110090000','20260802120000','20260617220000']
LEVELS = ['minetn'] * 4 + ['minend', 'oracle', 'soko1', 'soko2', 'soko3', 'soko4', 'bigrm', 'rogue', 'medusa', 'castle',
          'valley', 'juiblex', 'asmodeus', 'baalz', 'orcus', 'wizard1', 'wizard2', 'wizard3', 'fakewiz1', 'sanctum',
          'tower1', 'tower2', 'tower3', 'astral', 'water', 'fire', 'air', 'earth', '-strt', '-strt', '-loca', '-goal']
moves = list('hjklyubn') * 6 + list('HJKLYUBN') + list('s.') * 3 + ['_<', '_>', '_.', '>', '<']
cmds = ['i\x1b', ',', ',\x1b', '>', '<', 'e', 'q', 'r', 'z', 'a', 't', 'f', 'w', 'W', 'T', 'P', 'R', 'Q', 'd', 'D', 'x', 'E-', 'o', 'c',
        '#pray\n', '#chat\n', '#sit\n', '#loot\n', '#force\n', '#offer\n', '#turn\n', '#enhance\n', '#dip\n', '^', ':', ';', 'C',
        '\x04', '\x14', '\\', '+', '\x18', '20s', '#terrain\n', '#overview\n', '\x10', 'F', 'Z', '#monster\n', '#ride\n', '#untrap\n']
wiz = ['\x06', '\x07jackal\n', '\x07random\n', '\x07\n', '#wizwish\nwand of digging\n', '#wizwish\nring of conflict\n',
       '#wizwish\nwand of create monster\n', '#wizwish\nwand of fire\n', '#wizwish\npick-axe\n', '#wizwish\nscroll of earth\n',
       '#wizwish\nbugle\n', '#wizwish\nmagic whistle\n', '#wizwish\nwand of sleep\n', '\x05', '\x09']
answers = list('yn \x1b\x1b\r') + list('abcdefghijklmnopqrstuvwxyz') + list('hjkl.<>*-?$')


def play(rnd, n):
    mv = ''
    while len(mv) < n:
        x = rnd.random()
        if x < 0.55: mv += rnd.choice(moves)
        elif x < 0.85: mv += rnd.choice(cmds) + ''.join(rnd.choice(answers) for _ in range(rnd.randint(0, 3)))
        elif x < 0.92: mv += rnd.choice(wiz) + '\x1b'
        else: mv += rnd.choice(answers)
    return mv


def hop(name):
    return '\x1b\x1b\x16?\n:' + name + '\n\r\x1b\x1b'


for i in range(N):
    rnd = random.Random(seed0 + i)
    role = rnd.choice(roles)
    rc = ('OPTIONS=name:wizard,role:%s,race:random,gender:random,align:random\n' % role
          + 'OPTIONS=!tutorial,!legacy,!splash_screen,playmode:debug\n'
          + rnd.choice(['', 'OPTIONS=color,DECgraphics\n', 'OPTIONS=time,showexp\n', 'OPTIONS=!autopickup\n', 'OPTIONS=hilite_pet,lit_corridor\n']))
    saverest = i % 2 == 1
    nseg = 2 if saverest else 1
    date = rnd.choice(dates)
    segs = []
    for k in range(nseg):
        mv = '\x1b\x1b\x1b'
        if k == 0:
            mv += '#levelchange\n%d\n\x1b\x1b' % rnd.randint(3, 30)
        for _ in range(rnd.randint(1, 3)):
            mv += hop(rnd.choice(LEVELS)) + play(rnd, L // 3)
        mv += '\x1b\x1b\x1bi\x1b\x18 \x1b' + ('\x1b\x1bSy' if k < nseg - 1 else 'ss:')
        segs.append({'seed': seed0 + 37 * i + k, 'datetime': date, 'nethackrc': rc, 'moves': mv})
    json.dump({'version': 5, 'segments': segs}, open(f'{out}/spec-{i:03d}.session.json', 'w'))
print(N)
