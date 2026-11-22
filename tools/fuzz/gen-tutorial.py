import json, random, sys
# Tutorial sessions: enter the tutorial (rc option, or the start-up menu when the option is
# absent), play at random inside it, leave it (#quit -> y, wizard ^V, or not at all), then keep
# playing in the main dungeon. The other generators all set !tutorial.
out, N, L = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
roles = ['Archeologist','Barbarian','Caveman','Healer','Knight','Monk','Priest','Rogue','Ranger','Samurai','Tourist','Valkyrie','Wizard']
dates = ['20260715120000','20260713230000','20261113120000','20260227030000','20260101000000','20000110090000','20260802120000','20261106080000']
moves = list('hjklyubn') * 6 + list('HJKLYUBN') * 2 + list('s.') * 3 + ['_<', '_>', '_.', '>', '<', '_^.', '_^^.', '_^^^.', '_>.']
cmds = ['i\x1b', ',', ',\x1b', 'e', 'q', 'r', 'z', 'a', 't', 'f', 'w', 'W', 'T', 'P', 'R', 'Q', 'd', 'D', 'x', 'E-', 'o', 'c', '#pray\n', '#chat\n', '#sit\n', '#loot\n', '#force\n', '#offer\n', '#turn\n', '#enhance\n', '^', ':', ';', 'C', '\x04', '\x14', '\\', '+', '\x18', '20s', '#terrain\n', '#overview\n', '\x10', '#ride\n', 'Z', 'F', 'p', 'm', 'M']
answers = list('yn \x1b\x1b\r') + list('abcdefghijklmnopqrstuvwxyz') + list('hjkl.<>*-?$')

def play(rnd, n, w):
    mv = ''
    while len(mv) < n:
        x = rnd.random()
        if x < 0.6: mv += rnd.choice(moves)
        elif x < 0.9: mv += rnd.choice(cmds) + ''.join(rnd.choice(answers) for _ in range(rnd.randint(0, 3)))
        elif x < 0.94 and w: mv += rnd.choice(['\x06', '\x07jackal\n', '#wizwish\nwand of digging\n', '#wizwish\nsaddle\n', '\x05']) + '\x1b'
        else: mv += rnd.choice(answers)
    return mv

for i in range(N):
    rnd = random.Random(int(sys.argv[4]) + i if len(sys.argv) > 4 else 9100 + i)
    w = i % 2 == 0
    role = rnd.choice(roles)
    menu = i % 4 in (1, 2)        # no tutorial option: answer the start-up menu instead
    opt = '' if menu else 'tutorial,'
    rc = ('OPTIONS=name:%s,role:%s,race:random,gender:random,align:random\n' % ('wizard' if w else 'tut', role)
          + 'OPTIONS=%s!legacy,!splash_screen\n' % opt + ('OPTIONS=playmode:debug\n' if w else '')
          + rnd.choice(['', 'OPTIONS=color,DECgraphics\n', 'OPTIONS=time,showexp\n', 'OPTIONS=!autopickup\n', 'OPTIONS=number_pad:1\n']))
    mv = ('\x1by\x1b\x1b' if menu else '\x1b\x1b\x1b') + '\x1b\x1b'
    mv += play(rnd, rnd.randint(L // 4, L // 2), w)
    ex = rnd.random()
    if ex < 0.45: mv += '\x1b\x1b#quit\ny\x1b\x1b'
    elif ex < 0.7 and w: mv += '\x1b\x1b\x16%d\n\x1b\x1b' % rnd.randint(1, 6)
    mv += play(rnd, L - len(mv), w)
    mv += '\x1bi\x1b+\x1b\\\x1b\x18 \x1bss:'
    d = {'version': 5, 'segments': [{'seed': 9100 + i, 'datetime': rnd.choice(dates), 'nethackrc': rc, 'moves': mv}]}
    json.dump(d, open(f'{out}/tut-{i:03d}.session.json', 'w'))
print(N)
