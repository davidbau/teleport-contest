// The new White House stands in a clearing at the edge of the surveyed forest.
// Its ordinary front door faces the mailbox. A mason repairs damaged walls,
// doors and windows. The fireplace mirror recognizes the repaired egg.
import { isArtifactEgg } from './egg_identity.mjs';
import { host } from './host.mjs';
import { LEVEL_1 } from './boards_1_3.mjs';
import { terrainSymbol } from './map_read.mjs';

// The specification's map, x = 1..79 for y = 0..20, in its own symbols:
// t tree, . floor, : path, - | walls, + kitchen door, L front door,
// b barred window, w the kitchen's east window (a closed door that looks
// barred), } fireplace lava, > trap door (the stair
// down), ( trophy case or mailbox, % the kitchen's sack of food.
export const WHITE_HOUSE_ROWS = [
    'ttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt',
    'tttttttttttttttttttttttttttt ttttttt tttt tttttttt tttttttttttttttttttttttttttt',
    'tttttttttttttttttttt.ttt.t....ttt..ttt.ttt ttt ttttt....ttttt.tttttt.tttttttttt',
    'tttttttttttttt.t.t...t.t.t....t.tt......ttt...ttt.t.t.ttt..t...tt.t..tttttttttt',
    'ttttttttt.tt.t...............................................t.....t...tttttttt',
    'tttttt.t..t.......................---..........................t....t..tt ttttt',
    'tttt.t...t..t..............----b---}---b-------b----............... ...t tttttt',
    'tttt.t.....................|...............|.......|....................ttt.ttt',
    'ttt...t....................b...............|...%...|.....................t..ttt',
    'ttt.t....t.....(...........|...............|.......|........................ttt',
    'tttt.t.......::::::::::::::L.......>.......+.......w....................ttt.ttt',
    'tttt...t...................|...............|.......|...................t....ttt',
    'ttt..t.....................b...............|.......|...................tt.t.ttt',
    'ttt..t..ttt................|.......(.......|.......|............t..ttt......ttt',
    'tttttttttt t...t...........----b-------b-------b----............t...ttt.ttttttt',
    'ttttttttt tt.............................................t...t....t.tt tttttttt',
    'tttttttttttttt..tt.......................................tt...ttt..tttttttttttt',
    'tttttttttttttttt...t..t.................tt.......t.tt.t.tttt.t....ttttttttttttt',
    'tttttttttttttttttt..tt...tt...t........t....t.tt.t......tttt..t.t.ttttttttttttt',
    'ttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt',
    'ttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt',
];

// The specification's symbols as level-map symbols.
const MAP_SYMBOL = { t: 'T', '.': '.', ':': '.', '-': '-', '|': '|', '+': '+', L: '+',
    b: 'F', w: '+',
    '}': 'L', '>': '.', '(': '.', '%': '.', ' ': ' ' };
export const mapRows = () =>
    WHITE_HOUSE_ROWS.map((row) => [...row].map((ch) => MAP_SYMBOL[ch]).join(''));

export const WHITE_HOUSE = {
    // No `noteleport`: teleporting within the level may land a hero outside.
    flags: ['mazelevel', 'noflip', 'hardfloor'],
    livingRoom: { x1: 28, y1: 6, x2: 44, y2: 14 },
    livingInterior: { x1: 29, y1: 7, x2: 43, y2: 13 },
    // The strip along the trophy case, 11 wide and 2 deep along the south
    // wall, where a sleeping zoo once lay: arrivals and the unfolding canary
    // still keep clear of it and of the squares beside it.
    zoo: { x1: 31, y1: 12, x2: 41, y2: 13 },
    // The whole crowd is hostile. Two awake species
    // that have hands, and so open the closed front door, stand in plain view
    // of the trap door's arrival square, each just outside a window: the ogre
    // two squares outside the west window beside the front door, a hill giant
    // at the south window to the left of the trophy case.  `count` random monsters stand
    // on squares of the floor among the trees at the forest's edge with
    // x <= maxX, the first `awake` of them picked awake and the rest asleep
    // until something wakes them: ten awake in all.
    crowd: { openers: [{ id: 'ogre', x: 26, y: 8 }, { id: 'hill giant', x: 31, y: 15 }], count: 20,
        awake: 8, maxX: 12 },
    // Told once, the first time the hero comes up the stair from the Troll
    // Room onto the trap door: not on a teleport, the
    // canary's flight home or a fall, which are not climbs.
    arrivalMessage: 'You push up through a trap door into a living room.',
    kitchen: { x1: 44, y1: 6, x2: 52, y2: 14 },
    kitchenInterior: { x1: 45, y1: 7, x2: 51, y2: 13 },
    // The stair down to the Troll Room, dressed as a trap door.
    trapDoor: { x: 36, y: 10, description: 'a trap door, half hidden under an old oriental rug' },
    // A hero arriving other than by the trap door (the egg's homing flight)
    // lands anywhere on the living room's free floor clear of the zoo and its adjacent squares.
    arrival: { x1: 29, y1: 7, x2: 43, y2: 13 },
    arrivalExclude: { x1: 30, y1: 11, x2: 42, y2: 13 },
    kitchenDoor: { x: 44, y: 10, state: 'closed' },
    // The Magic Mirror hangs over the fireplace: a hero
    // standing before the fire sees his reflection in it, in the chimney
    // bump-out behind the fire, and stepping into the fire asks to look
    // closer instead.
    returnMirror: { fire:[36, 6], approach:[36, 7], image:[36, 5] },
    // Average Charisma gets no adjective. NetHack's own mirror says
    // handsome or beautiful above 14, and its shopkeepers charge 50% more
    // at 7 or less. Show the reflection before asking to look closer:
    // the two together are wider than the top line, which would cut off a
    // single prompt's "[yn] (n)".
    mirrorLooks: ['You see your ugly reflection in the mirror over the fireplace.',
        'You see your reflection in the mirror over the fireplace.',
        'You see your charming reflection in the mirror over the fireplace.'],
    mirrorQuestion: 'Look closer?',
    mirrorCanary: ['You see a lean and hungry gentleman with his clockwork canary.',
        'You see a lean and hungry lady with her clockwork canary.'],
    mirrorReflect: 'You realize who the thief is now.',
    mirrorHeir: ['You raise the egg. A lean and hungry gentleman raises his.',
        'You raise the egg. A lean and hungry lady raises hers.'],
    mirrorWords: 'As you gaze into the mirror you find yourself in another room.',
    beaconWords: 'You materialize in an old location!',
    // Said at the end of a turn that set a new beacon, once the hero has
    // gone through the fireplace mirror at least once.
    beaconStep: 'Stepping into the mirror, you reflect on where you have been.',
    beaconHint: 'Your reflection lingers in the glass a moment too long.',
    mirrorRefusal: 'The mirror over the fireplace does not give way.',
    // A blind hero, or one stepping at the fire from beside it, is kept out.
    fireHeat: 'You feel the heat of the fire.',
    frontDoor: { x: 28, y: 10 },
    // Barred windows on every side, impassable but see-through, so the hero
    // sees the field and forest outside.
    // The living room is a classic center-hall Colonial room: the fireplace
    // centered between two windows on the north wall, the trophy case facing
    // it between two on the south, the front door between two on the west.
    windows: [[28, 8], [28, 12], [32, 6], [40, 6], [32, 14], [40, 14], [48, 6], [48, 14]],
    windowDescription: 'a window, freshly barred',
    // The kitchen's east window is Zork's, slightly ajar: an ordinary closed,
    // unlocked door, drawn and described as the barred windows are (iron
    // bars' symbol and color) while it is closed.  Every command treats it
    // as the door it is; opening it says Zork's line, and open it looks and
    // reads as an open window.  The hero opening it from outside (east of it)
    // gets Zork's line, from inside the kitchen its `egress` twin.  Every
    // other door line NetHack prints about it (door_message) says "window"
    // for "door" ("You hear a window open.", "As you kick the window, it
    // crashes open!"), with the hero's own failed tries in words of their
    // own.  Opening and closing it is no breach; the mason mends it,
    // broken, as the closed door it was built as.
    ajarWindow: { x: 52, y: 10, glyph: 'S_bars', color: 'cyan', openText: 'an open window',
        opens: 'With great effort, you open the window far enough to allow entry.',
        opensFromInside: 'With great effort, you open the window far enough to allow egress.',
        closes: 'You close the window.',
        hardToOpen: 'The window is hard to open!', hardToClose: 'The window is hard to close!',
        // Whole words, in order: the doorway first.
        words: [['doorway', 'window frame'], ['door', 'window']] },
    // The lava is set into the north wall, closed outside by a chimney
    // bump-out three squares wide.
    // Centered on the north wall, facing the trap door and the case.
    fireplace: { x: 36, y: 6, description: 'a fire burning in the fireplace' },
    // The fireplace's stone, which cannot be dug: its chimney, the lava and
    // the wall squares beside it.
    fireplaceStone: [[35, 5], [36, 5], [37, 5], [35, 6], [36, 6], [37, 6]],
    // Orcrist is named only if no Orcrist exists yet; naming an elven
    // broadsword on a level follows the base game's artifact-naming rule.
    // Centered on the south wall, facing the fireplace, amid the zoo.  It
    // is the egg's home: the canary perches on top of it when it can.
    trophyCase: { id: 'quendor:trophy_case', x: 36, y: 13,
        contents: [{ id: 'elven broadsword', name: 'Orcrist' }] },
    // Zork's kitchen table: a sack (Zork's brown sack) holding a clove of
    // garlic and a food ration, with a potion of water (Zork's glass bottle)
    // beside it.
    sack: { id: 'sack', x: 48, y: 8, contents: [{ id: 'clove of garlic' }, { id: 'food ration' }] },
    water: { id: 'water', buc: 'uncursed', x: 49, y: 8 },
    // Ordinary lit floor, drawn as a corridor (`#`) and called a path, as
    // the Mirror Box's groove is.
    path: { x1: 14, x2: 27, y: 10, description: 'a freshly cut path', glyph: 'S_corr' },
    // Beside the path near its west end, not on it.
    mailbox: { id: 'quendor:mailbox', x: 16, y: 9,
        contents: [{ id: 'quendor:leaflet', buc: 'uncursed' }] },
    // The thief arrives here from Level 4 (the root's level transfer); no
    // monster is generated on it, so the exact landing is normally clear.
    thiefLanding: [48, 10],
    mason: {
        // VAULT_GUARD_TIME: the vault guard's delay.
        delay: 30,
        arrives: 'A gnome in the livery of the Frobozz Magic Cave Company arrives, '
            + 'tutting at the damage.',
        repairs: 'The gnome mason repairs the house.',
        departs: 'The gnome mason inspects his work and trudges back into the forest.',
    },
};

// Squares that cannot be dug or phased through: every tree, the
// fireplace's stone.  The house's other walls can
// be dug.
export function protectedSquares() {
    const { fireplaceStone } = WHITE_HOUSE;
    const stone = new Set(fireplaceStone.map(String)), squares = [];
    WHITE_HOUSE_ROWS.forEach((row, y) => [...row].forEach((ch, i) => {
        if (ch === 't' || stone.has(`${i + 1},${y}`)) squares.push([i + 1, y]);
    }));
    return squares;
}

// The same squares as rectangles, one per run of a row: [x1, y1, x2, y2].
export function protectedAreas() {
    const areas = [];
    for (const [x, y] of protectedSquares()) {
        const last = areas.at(-1);
        if (last && last[1] === y && last[2] === x - 1) last[2] = x;
        else areas.push([x, y, x, y]);
    }
    return areas;
}

// The house's shell: its walls, kitchen door and windows, each with the
// level-map symbol it was built with.  The fireplace lava is not part of it.
export function houseShell() {
    const shell = [], map = mapRows(), { livingRoom: t, kitchen: k, fireplace: f } = WHITE_HOUSE;
    for (let y = t.y1; y <= k.y2; y++) for (let x = t.x1; x <= k.x2; x++) {
        const edge = y === t.y1 || y === t.y2 || x === t.x1 || x === t.x2 || x === k.x2;
        if (edge && !(x === f.x && y === f.y)) shell.push({ x, y, symbol: map[y][x - 1] });
    }
    return shell;
}

// The breached shell squares, in board order.  `terrainAt(x, y)` gives the
// current square as a level-map symbol, with a door present as '+' and a
// broken or missing door as '.'.
export function breaches(terrainAt) {
    return houseShell().filter(({ x, y, symbol }) => terrainAt(x, y) !== symbol);
}

// The mason, a pure state machine called once a turn.  `view` has the turn,
// the current breaches, whether the mason is on the level, and occupied(x, y)
// for a breach square with a monster or the hero on it.  It returns the next
// state and the one action to take: none, summon beside a breach, repair a
// breach, wait, or depart.
export function nextMason(state, { turn, breaches: open, masonPresent, occupied }) {
    const delay = WHITE_HOUSE.mason.delay;
    if (state.stage === 'quiet')
        return open.length ? { state: { stage: 'waiting', due: turn + delay },
            action: { kind: 'none' } }
            : { state, action: { kind: 'none' } };
    if (state.stage === 'waiting') {
        if (!open.length) return { state: { stage: 'quiet' }, action: { kind: 'none' } };
        if (turn < state.due) return { state, action: { kind: 'none' } };
        return { state: { stage: 'repairing' }, action: { kind: 'summon', x: open[0].x,
            y: open[0].y } };
    }
    // repairing
    if (!masonPresent)
        return open.length ? { state: { stage: 'waiting', due: turn + delay },
            action: { kind: 'none' } }
            : { state: { stage: 'quiet' }, action: { kind: 'none' } };
    if (!open.length) return { state: { stage: 'quiet' }, action: { kind: 'depart' } };
    const next = open.find(({ x, y }) => !occupied(x, y));
    return next ? { state, action: { kind: 'repair', x: next.x, y: next.y, symbol: next.symbol } }
        : { state, action: { kind: 'wait' } };
}

// The opening-day circular in the mailbox.
export const LEAFLET = `WELCOME TO NETHACK!

The Frobozz Magic Cave Company invites all Quendorian citizens to
visit the newly built entrance to the Dungeons of Doom, an underground
realm of adventure, danger, and low cunning. No computer should be
without one!

Please use the front door.`;

// Where the unfolding canary perches when the trophy case itself is taken
// (by a zoo monster, as a rule): the living room squares neither in the zoo
// nor beside it (a pet beside a sleeping monster may go for it, and
// mhitm.c mattackm wakes a helpless defender), nearest `from` (the hero;
// by default the square before the case), nearest first, then by row, then
// by column, never the trap door.
export function eggLandings(from = [WHITE_HOUSE.trophyCase.x, WHITE_HOUSE.trophyCase.y - 1]) {
    const { livingInterior: r, trapDoor: t, zoo: z } = WHITE_HOUSE;
    const [hx, hy] = from, squares = [];
    const byZoo = (x, y) => x >= z.x1 - 1 && x <= z.x2 + 1 && y >= z.y1 - 1 && y <= z.y2 + 1;
    for (let y = r.y1; y <= r.y2; y++) for (let x = r.x1; x <= r.x2; x++)
        if (!byZoo(x, y) && !(x === t.x && y === t.y)) squares.push([x, y]);
    const d = ([x, y]) => (x - hx) ** 2 + (y - hy) ** 2;
    return squares.sort((a, b) => d(a) - d(b) || a[1] - b[1] || a[0] - b[0]);
}

// The thief's stages (section 3.3): he strikes in the lair and escapes, the
// closet's trap carries him to the kitchen here, and he is defeated there.
// If the hero leaves Level 4 before he has fled, he is back in the lair.
export const THIEF_STAGES = ['lair', 'escaping', 'house', 'defeated'];
export function nextThiefStage(stage, event) {
    if (stage === 'defeated') return stage;
    if (event === 'killed') return 'defeated';
    if (event === 'strikes' && stage === 'lair') return 'escaping';
    if (event === 'reaches_closet' && stage === 'escaping') return 'house';
    if (event === 'hero_leaves_level_4' && stage === 'escaping') return 'lair';
    return stage;
}

function mirrorBoxLanding(api) {
    const board = LEVEL_1.board;
    const slot = api.state.get('box_slot') ?? 1;
    const x = slot === board.groove.slots + 1
        ? board.guard_bay.x : board.groove.x + board.groove.width * (slot - 1);
    return [x + Math.floor(board.groove.width / 2),
        board.groove.y + Math.floor(board.groove.height / 2)];
}

async function updateReturnMirror(api) {
    const old = api.state.get('trophy_mirror_image');
    if (old?.length) await api.map.unreflect(old[0][2], old[0][3]);
    api.state.set('trophy_mirror_image', []);
    if (api.hero().level !== 'white-house') return;
    const hero = api.hero(), mirror = WHITE_HOUSE.returnMirror;
    if (hero.blind) return;     // a blind hero sees no reflection
    if (hero.x !== mirror.approach[0] || hero.y !== mirror.approach[1]) return;
    await api.map.reflect(hero.x, hero.y, ...mirror.image);
    api.state.set('trophy_mirror_image', [[hero.x, hero.y, ...mirror.image]]);
}

// The Magic Mirror leads back to the bookmark (beacon): the spot where the hero
// last applied a mirror outside excluded zones, or else the Mirror Box.
function trackBeacon(api, item) {
    if (item.how === 'apply' && item.id === 'mirror') {
        const hero = api.hero();
        if (!hero.zone) {
            const prior = api.state.get('beacon') ?? null;
            api.state.set('beacon', { place: hero.place, x: hero.x, y: hero.y });
            api.state.set('beacon_hint',
                { prior, hint: Boolean(api.state.get('mirror_traveled')) });
        }
    }
    if (item.how === 'loot' && item.type === WHITE_HOUSE.trophyCase.id
        && api.hero().level === 'white-house')
        api.state.set('trophy_case', item.oid);
    return false;
}

// The hint for a beacon set this turn.  If `#apply` was canceled at its
// direction prompt (`timeSpent === false`), restore the previous bookmark.
async function tellBeaconHint(api, event = {}) {
    const pending = api.state.get('beacon_hint');
    if (!pending) return;
    api.state.set('beacon_hint', null);
    if (event.timeSpent === false) {
        api.state.set('beacon', pending === true ? null : pending.prior);
        return;
    }
    if (pending === true || pending.hint) await api.pline(WHITE_HOUSE.beaconHint);
}

// On the current level the hero lands on (x, y) or the nearest square he
// can be teleported to (ACCESSIBLE and monster-free): the squares at
// distance 1, then 2, and so on (Chebyshev), each ring in row order.  Draws
// no RNG.  False when there is none.
async function landNear(x, y, place, radius = 79) {
    for (let r = 0; r <= radius; r++)
        for (let ty = y - r; ty <= y + r; ty++)
            for (let tx = x - r; tx <= x + r; tx++)
                if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) === r && tx >= 1 && tx < 80
                    && ty >= 0 && ty < 21
                    && await place(tx, ty)) return true;
    return false;
}

// A step into the fire never enters the lava (the hero_step hooks run
// before NetHack's paranoid_confirm:swim).  Straight in from before it, a
// sighted hero is asked to look closer into the mirror over it; blind, or
// from beside it, the fire keeps him out.  Declining costs nothing.
async function onFireplaceStep(api, move) {
    const mirror = WHITE_HOUSE.returnMirror;
    if (move.level !== 'white-house' || move.to.x !== mirror.fire[0]
        || move.to.y !== mirror.fire[1]) return true;
    const hero = api.hero();
    if (hero.blind || move.from.x !== mirror.approach[0] || move.from.y !== mirror.approach[1]) {
        await api.pline(WHITE_HOUSE.fireHeat);
        return false;
    }
    const egg = hero.inventory.find(isArtifactEgg);
    const mid = api.state.get('clockwork_mid');
    const bird = mid == null ? null : api.monster.current(mid);
    const beside = bird && Math.max(Math.abs(bird.x - hero.x), Math.abs(bird.y - hero.y)) === 1;
    if (!beside && (!egg || egg.locked || egg.broken || !api.state.get('egg_fixed'))) {
        await api.pline(WHITE_HOUSE.mirrorLooks[hero.cha > 14 ? 2 : hero.cha > 7 ? 1 : 0]);
        return false;
    }
    await api.pline(
        (beside ? WHITE_HOUSE.mirrorCanary : WHITE_HOUSE.mirrorHeir)[hero.female ? 1 : 0]);
    if (!beside) await api.pline(WHITE_HOUSE.mirrorReflect);
    // Holding the Amulet of Yendor, the mirror does not work: it says so
    // before asking anything.
    if (hero.amulet) {
        await api.pline(WHITE_HOUSE.mirrorRefusal);
        return false;
    }
    if (await api.yn(WHITE_HOUSE.mirrorQuestion) !== 'y') return false;
    const old = api.state.get('trophy_mirror_image');
    if (old?.length) await api.map.unreflect(old[0][2], old[0][3]);
    api.state.set('trophy_mirror_image', []);
    if (await enterReturnMirror(api, beside ? bird : null)) {
        api.state.set('mirror_traveled', true);
        api.state.set('xyzzy_used', true);
    }
    return false;
}

async function enterReturnMirror(api, bird) {
    const beacon = api.state.get('beacon');
    // The way back to a bookmark is hinted as the hero steps in.
    if (beacon) await api.pline(WHITE_HOUSE.beaconStep);
    if (beacon && beacon.place === api.hero().place) {
        const origin = api.hero();
        if (await landNear(beacon.x, beacon.y, api.teleport)) {
            if (bird) {
                const { x, y } = api.hero();
                const together = await landNear(x, y, (tx, ty) => (tx === bird.x && ty === bird.y)
                    || ((tx !== x || ty !== y) && api.shove(bird.mid, tx, ty)), 1);
                if (!together) {
                    await api.teleport(origin.x, origin.y);
                    await api.pline(WHITE_HOUSE.mirrorRefusal);
                    return false;
                }
            }
            await api.pline(WHITE_HOUSE.beaconWords);
            return true;
        }
    }
    const remote = beacon && beacon.place !== api.hero().place;
    const place = remote ? beacon.place : 'colossal-cave';
    const at = remote ? [beacon.x, beacon.y] : mirrorBoxLanding(api);
    if (!await api.transfer(place, remote ? WHITE_HOUSE.beaconWords : WHITE_HOUSE.mirrorWords,
        at)) return false;
    if (bird) await api.monster.transfer(bird.mid, place, at[0] === 1 ? 2 : at[0] - 1, at[1]);
    return true;
}

// NetHack's door lines about the east window (door_message): the hero's
// opening and closing in Zork's words, her failed tries in their own, and
// every other line with "window" for "door".
async function onDoorMessage(api, event) {
    const a = WHITE_HOUSE.ajarWindow;
    if (event.level !== 'white-house' || event.x !== a.x || event.y !== a.y) return null;
    if (event.action === 'opened' && event.command === 'open') {
        api.state.set('window_hero_opened', true);
        await api.map.setDescription(a.x, a.y, a.openText);
        return api.hero().x < a.x ? a.opensFromInside : a.opens;
    }
    if (event.action === 'closed' && event.command === 'close') {
        api.state.set('window_hero_opened', false);
        await api.map.setDescription(a.x, a.y, WHITE_HOUSE.windowDescription, a.color, a.glyph);
        return a.closes;
    }
    if (event.action === 'resisted' && event.command === 'open') return a.hardToOpen;
    if (event.action === 'resisted' && event.command === 'close') return a.hardToClose;
    let text = event.message;
    for (const [door, window] of a.words)
        text = text.replace(new RegExp(`\\b${door}\\b`, 'g'), window);
    return text;
}

// The east window at the end of each turn: open, it reads as an open window,
// unless a monster opened it (the hero's opening is recorded by onDoorMessage):
// then it is shut again, silently and barred to the look, as soon as nothing
// stands in it (setStructure refuses an occupied doorway).  Seen closed, it
// forgets who opened it, so one a monster closes and reopens is a monster's.
async function syncAjarWindow(api) {
    if (api.hero().level !== 'white-house') return;
    const a = WHITE_HOUSE.ajarWindow, cell = api.map.getmap(a.x, a.y);
    if (cell.typ_name !== 'door') {
        await api.map.setDescription(a.x, a.y, null);
        return;
    }
    if (cell.flags.isopen && !api.state.get('window_hero_opened')
        && await api.map.setStructure(a.x, a.y, 'closed door')) {
        await api.map.setDescription(a.x, a.y, WHITE_HOUSE.windowDescription, a.color, a.glyph);
    } else if (cell.flags.isopen) {
        await api.map.setDescription(a.x, a.y, a.openText);
    } else if (cell.flags.closed || cell.flags.locked) {
        api.state.set('window_hero_opened', false);
        await api.map.setDescription(a.x, a.y, WHITE_HOUSE.windowDescription, a.color, a.glyph);
    } else {
        await api.map.setDescription(a.x, a.y, null);
    }
}

// Whether the breach was mended: nothing mends over an object, a monster
// or the hero.
async function applyRepair(api, x, y, symbol) {
    if (symbol === '|') return await api.map.setStructure(x, y, 'vertical wall');
    if (symbol === '-') return await api.map.setStructure(x, y, 'horizontal wall');
    if (symbol === 'F') {
        if (!await api.map.setStructure(x, y, 'iron bars')) return false;
        await api.map.setDescription(x, y, WHITE_HOUSE.windowDescription);
        return true;
    }
    if (!await api.map.setStructure(x, y, 'closed door')) return false;
    const a = WHITE_HOUSE.ajarWindow;
    if (x === a.x && y === a.y)
        await api.map.setDescription(a.x, a.y, WHITE_HOUSE.windowDescription, a.color, a.glyph);
    return true;
}

// Objects on a square about to be mended move to the nearest open floor
// square inside the house: nearest first, then by row, then by column.
async function clearSquare(api, x, y) {
    const items = api.objects_at(x, y);
    if (!items.length) return;
    const { livingInterior: t, kitchenInterior: k } = WHITE_HOUSE, squares = [];
    for (const r of [t,
        k]) for (let sy = r.y1; sy <= r.y2; sy++) for (let sx = r.x1; sx <= r.x2; sx++)
        if (terrainSymbol(api, sx, sy) === '.') squares.push([sx, sy]);
    const d = ([sx, sy]) => (sx - x) ** 2 + (sy - y) ** 2;
    squares.sort((a, b) => d(a) - d(b) || a[1] - b[1] || a[0] - b[0]);
    for (const item of items) {
        for (const [sx, sy] of squares) if (await api.moveObject(item.oid, sx, sy)) break;
    }
}

const BESIDE = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

// The mason walks to a breach and mends it only once it stands beside it.
// A mason who cannot step closer goes around to the first free square
// beside it.
async function reachBreach(api, mason, x, y) {
    const beside = m => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1;
    if (beside(mason)) return true;
    if (!await api.step(mason.mid, x, y)) {
        for (const [dx, dy] of BESIDE) if (await api.shove(mason.mid, x + dx, y + dy)) break;
    }
    const now = api.monster.current(mason.mid);
    return Boolean(now) && beside(now);
}

async function masonTurn(api, event = {}) {
    if (!event.timeSpent || api.hero().level !== 'white-house') return;
    const hero = api.hero();
    const open = breaches((x, y) => terrainSymbol(api, x, y));
    let mid = api.state.get('mason_mid');
    let mason = mid ? api.monster.current(mid) : null;
    if (!mason) { mid = null; api.state.set('mason_mid', null); }
    const state = api.state.get('mason_state') ?? { stage: 'quiet' };
    const next = nextMason(state, {
        turn: api.moves(),
        breaches: open,
        masonPresent: Boolean(mason),
        occupied: (x, y) => (hero.x === x && hero.y === y) || Boolean(api.monsterAt(x, y))
            || (api.objects_at?.(x, y) ?? []).some(item => item.id === 'boulder'),
    });
    api.state.set('mason_state', next.state);
    const action = next.action;
    if (action.kind === 'summon') {
        const candidates = [[action.x - 1, action.y], [action.x + 1, action.y],
            [action.x, action.y - 1], [action.x, action.y + 1],
            [20, 15], [21, 15], [22, 15], [23, 15], [24, 15]];
        for (const [cx, cy] of candidates) {
            if (cx === hero.x && cy === hero.y) continue;
            mason = await api.monster.create({ id: 'quendor:company_mason', peaceful: true },
                cx, cy);
            if (mason) {
                api.state.set('mason_mid', mason.mid);
                await api.pline(WHITE_HOUSE.mason.arrives);
                break;
            }
        }
    } else if (action.kind === 'repair' && mason) {
        if (await reachBreach(api, mason, action.x, action.y)) {
            await clearSquare(api, action.x, action.y);
            if (await applyRepair(api, action.x, action.y, action.symbol))
                await api.pline(WHITE_HOUSE.mason.repairs);
        }
    } else if (action.kind === 'depart' && mason) {
        await api.pline(WHITE_HOUSE.mason.departs);
        await api.monster.remove(mason.mid);
        api.state.set('mason_mid', null);
    }
}

// The arrival line (level_travel): up from the level below, onto the trap
// door, the first time only.
async function tellArrival(api, event) {
    const t = WHITE_HOUSE.trapDoor;
    if (api.hero().level !== 'white-house' || api.state.get('house_arrival_told')) return;
    if (event.from.dnum !== event.to.dnum || event.from.dlevel !== event.to.dlevel + 1
        || event.to.x !== t.x || event.to.y !== t.y) return;
    api.state.set('house_arrival_told', true);
    await api.pline(WHITE_HOUSE.arrivalMessage);
}

export function installWhiteHouse(api) {
    api.on('object_used', item => trackBeacon(api, item));
    api.on('level_leave', () => {
        if (api.hero().level === 'white-house') api.state.set('trophy_mirror_image', []);
    });
    api.on('level_travel', event => tellArrival(api, event));
    api.on('hero_step', move => onFireplaceStep(api, move));
    api.on('door_message', event => onDoorMessage(api, event));
    api.on('end_turn', event => tellBeaconHint(api, event));
    api.on('end_turn', () => updateReturnMirror(api));
    api.on('end_turn', () => syncAjarWindow(api));
    api.on('end_turn', event => masonTurn(api, event));
}

export const whiteHouseInternals = Object.freeze({
    mirrorBoxLanding, updateReturnMirror, onFireplaceStep, trackBeacon, tellBeaconHint,
        onDoorMessage, syncAjarWindow, tellArrival,
    applyRepair, clearSquare, reachBreach, masonTurn, buildCrowd,
});

export async function buildWhiteHouse(api) {
    const h = host(api), w = WHITE_HOUSE;
    await h.flags(...w.flags);
    await h.map(mapRows());
    await h.litArea(1, 0, 79, 20);
    const k = w.kitchenInterior;
    await h.lit(k.x1, k.y1, k.x2, k.y2, true);
    await h.nonDiggableAreas(protectedAreas());
    await h.stair('down', w.trapDoor.x, w.trapDoor.y);
    await h.describe(w.trapDoor.x, w.trapDoor.y, w.trapDoor.description);
    const e = w.arrivalExclude;
    await h.arrivalArea(w.arrival.x1, w.arrival.y1, w.arrival.x2, w.arrival.y2,
        [e.x1, e.y1, e.x2, e.y2]);
    await h.door(w.kitchenDoor.state, w.kitchenDoor.x, w.kitchenDoor.y);
    const a = w.ajarWindow;
    await h.door('closed', a.x, a.y);
    await h.describe(a.x, a.y, w.windowDescription, { glyph: a.glyph, color: a.color });
    const f = w.frontDoor;
    await h.door('closed', f.x, f.y);
    for (const [x, y] of w.windows) await h.describe(x, y, w.windowDescription);
    for (let x = w.path.x1; x <= w.path.x2; x++) await h.describe(x, w.path.y, w.path.description,
        { glyph: w.path.glyph });
    await h.describe(w.path.x1, w.path.y - 1, 'the survey line at the edge of the uncut forest');
    await h.describe(w.fireplace.x, w.fireplace.y, w.fireplace.description);
    for (const box of [w.trophyCase, w.mailbox])
        await h.object({ id: box.id, locked: false, trapped: false, contents: async () => {
            for (const item of box.contents) await h.carry(item);
        } }, box.x, box.y);
    await h.object({ id: w.sack.id, contents: async () => {
        for (const item of w.sack.contents) await h.carry(item);
    } }, w.sack.x, w.sack.y);
    await h.object({ id: w.water.id, buc: w.water.buc }, w.water.x, w.water.y);
    await h.noSpawn(...w.thiefLanding, ...w.thiefLanding);
    await buildCrowd(api, h);
    await h.object({ id: 'brass lantern', buc: 'uncursed' }, 37, 13);
}

// The crowd outside, made last, all hostile: the two door-openers, awake, each
// outside a window; then `count` squares of the forest's edge, each picked by rn2 of
// the squares still listed (column by column, then row), and one random
// monster on each, in the order picked: the first `awake` picks awake, the
// rest asleep.  Awake hostiles
// come for the hero as soon as she arrives (the level is not made or run
// before); the sleepers wake as NetHack wakes any sleeper.
async function buildCrowd(api, h) {
    const { openers, count, awake, maxX } = WHITE_HOUSE.crowd, rows = mapRows(),
        m = WHITE_HOUSE.mailbox;
    for (const opener of openers)
        await h.monster({ id: opener.id, asleep: false, peaceful: false, group: false },
            opener.x, opener.y);
    const squares = [], picks = [];
    for (let x = 1; x <= maxX; x++)
        for (let y = 0; y < rows.length; y++)
            if ('.:'.includes(rows[y][x - 1]) && !(x === m.x && y === m.y)) squares.push([x, y]);
    for (let n = 0; n < count
        && squares.length; n++) picks.push(squares.splice(api.rn2(squares.length), 1)[0]);
    for (let i = 0; i < picks.length; i++)
        await h.monster({ asleep: i >= awake, peaceful: false, group: false }, ...picks[i]);

    // Sleepers in the north, south and east woods occupy floor beside a tree.
    for (const [x1, x2, y1, y2, sleepers] of [[20, 51, 1, 4, 3], [20, 51, 16, 18, 3], [58, 73, 5, 15, 4]]) {
        const spots = [];
        for (let x = x1; x <= x2; x++)
            for (let y = y1; y <= y2; y++)
                if (rows[y][x - 1] === '.' &&
                    [rows[y][x - 2], rows[y][x], rows[y - 1][x - 1], rows[y + 1][x - 1]].includes('T'))
                    spots.push([x, y]);
        for (let i = 0; i < sleepers; i++)
            await h.monster({ asleep:true, peaceful:false, group:false }, ...spots.splice(api.rn2(spots.length), 1)[0]);
    }
}
