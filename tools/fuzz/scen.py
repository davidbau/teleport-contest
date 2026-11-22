"""Build wizard-mode scenario sessions step by step against the C recorder.

A Scen holds a session input. Each helper appends keys, and the ones that need to know the game
state (an item's letter, where a monster stands) record the prefix with the C recorder and read
its last screens. The recorder copy in NETHACK_INSTALL (default .cache/inst2) keeps the main
install free; never run two of these on one install at once.
"""
import json, os, re, subprocess, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
INST = os.environ.get('SCEN_INSTALL', os.path.join(ROOT, '.cache/inst2/games/lib/nethackdir'))
ANSI = re.compile(r'\x1b\[[0-9;]*[A-Za-z]|\x1b\(0|\x1b\(B')
DIRS = {(-1, 0): 'h', (1, 0): 'l', (0, -1): 'k', (0, 1): 'j', (-1, -1): 'y', (1, -1): 'u', (-1, 1): 'b', (1, 1): 'n'}


def plain(s):
    s = s if isinstance(s, str) else '\n'.join(s)
    out = []
    for line in s.split('\n'):
        # expand cursor-forward escapes so columns stay right
        line = re.sub(r'\x1b\[(\d+)C', lambda m: ' ' * int(m.group(1)), line)
        out.append(ANSI.sub('', line))
    return out


class Scen:
    def __init__(self, name, role='Valkyrie', seed=1, date='20260715120000', extra='', race='', align='', pet=False):
        self.name, self.seed, self.date = name, seed, date
        r = f'role:{role},race:{race or "random"},gender:random,align:{align or "random"}'
        self.rc = (f'OPTIONS=name:wizard,{r},playmode:debug\n'
                   'OPTIONS=!tutorial,!legacy,!splash_screen,!autopickup,suppress_alert:3.4.3\n'
                   + ('' if pet else 'OPTIONS=pettype:none\n') + extra)
        self.moves = '\x1b\x1b\x1b'
        self._steps = None

    def input(self):
        return {'version': 5, 'segments': [{'seed': self.seed, 'datetime': self.date,
                                             'nethackrc': self.rc, 'moves': self.moves}]}

    def k(self, keys):
        self.moves += keys
        self._steps = None
        return self

    def record(self, path=None):
        d = tempfile.mkdtemp(dir=os.path.join(ROOT, '.cache'), prefix='scen-')
        inp = os.path.join(d, 'in.json')
        json.dump(self.input(), open(inp, 'w'))
        outp = path or os.path.join(d, 'out.json')
        env = dict(os.environ, NETHACK_INSTALL=INST, NETHACK_BINARY=os.path.join(INST, 'nethack'))
        subprocess.run(['node', 'scripts/record-session.mjs', inp, outp], cwd=ROOT, env=env,
                       stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self._steps = json.load(open(outp))['segments'][0]['steps']
        return self._steps

    def steps(self):
        return self._steps if self._steps is not None else self.record()

    def screen(self, i=-1):
        return plain(self.steps()[i]['screen'])

    def tops(self, since=0):
        return [plain(s['screen'])[0] for s in self.steps()[since:]]

    # --- state readers ---
    def hero(self):
        c = self.steps()[-1]['cursor']   # the tty leaves the cursor on the hero
        return c[0] + 1, c[1] - 1        # screen col/row -> map x/y

    def find(self, ch):
        scr = self.screen()
        return [(x + 1, y - 1) for y, line in enumerate(scr[1:22], 1) for x, c in enumerate(line) if c == ch]

    def adjacent(self, ch):
        hx, hy = self.hero()
        for (x, y) in self.find(ch):
            d = (x - hx, y - hy)
            if d in DIRS:
                return DIRS[d]
        return None

    # --- actions ---
    def esc(self, n=2):
        return self.k('\x1b' * n)

    def wish(self, item):
        n0 = len(self.steps())
        self.k('#wizwish\n' + item + '\n').esc()
        for t in self.tops(n0):
            m = re.search(r'\b([a-zA-Z$]) - ', t)
            if m:
                return m.group(1)
        return None

    def mon(self, name, n=1):
        for _ in range(n):
            n0 = len(self.steps())
            self.k('\x07' + name + '\n')
            if any('force' in t for t in self.tops(n0)):
                self.k('y')
            self.esc()
        return self

    def wait(self, n=10):
        # 's' and '.' refuse to pass time next to a known monster; 'm' 's' always does.
        # The ESC answers wizard mode's "Die? [yn]" with n and clears --More--.
        return self.k('ms\x1b' * n)

    def intrinsic(self, name):
        # #wizintrinsic menu: search for the entry by name, then accept
        return self.k('#wizintrinsic\n:' + name + '\n\r').esc(3)

    def terrain(self, what):
        # wizard-mode wish for a dungeon feature at the hero's spot
        return self.k('#wizwish\n' + what + '\n').esc()

    def attack(self, ch, times=1):
        for _ in range(times):
            d = self.adjacent(ch)
            if not d:
                break
            self.k('F' + d).esc()
        return self

    def save_to(self, path):
        json.dump(self.input(), open(path, 'w'))
