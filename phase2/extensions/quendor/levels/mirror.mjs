// Mirror Box controls and the ordinary six-slot groove.  The final Guardian
// crossing is deliberately a separate transition: this unit makes every
// lever and every approach to the gate playable without weakening that gate.

import { SHUFFLE_FRAMES } from './sliding_maze.mjs';
import { LEVEL_1 } from './boards_1_3.mjs';
import { ownMonsterAt, terrainSymbol } from './map_read.mjs';

const WALLS = Object.freeze(['north', 'east', 'south', 'west']);
const board = LEVEL_1.board;

function rotate(position, amount) {
    return 1 + ((position - 1 + amount + WALLS.length) % WALLS.length);
}

function hasMirror(state, wall) {
    const wanted = WALLS.indexOf(wall) + 1;
    return (state.get('mirror_a') ?? 4) === wanted || (state.get('mirror_b') ?? 4) === wanted;
}

function mirrorCount(state, wall) {
    const wanted = WALLS.indexOf(wall) + 1;
    return Number((state.get('mirror_a') ?? 4) === wanted)
        + Number((state.get('mirror_b') ?? 4) === wanted);
}

function correct(state) {
    const a = state.get('mirror_a') ?? 4, b = state.get('mirror_b') ?? 4;
    return (a === 1 && b === 3) || (a === 3 && b === 1);
}

function boxX(state) {
    const slot = state.get('box_slot') ?? 1;
    return slot === board.groove.slots + 1
        ? board.guard_bay.x
        : board.groove.x + board.groove.width * (slot - 1);
}

function atMovingControl(state, position, x, y) {
    return y === position[1] && x === boxX(state) + position[0] - board.groove.x;
}

// The four corner levers, in the order of the saved shuffled roles.
const LEVERS = Object.freeze([board.west_panel, board.east_panel, ...board.mirror_controls]);
const HALLUCINATION_ASIDES = Object.freeze([
    ' The walls applaud politely.',
    ' A tiny orchestra supplies accompaniment.',
    ' Everything is plaid for a moment.',
    ' A voice insists that this is perfectly normal.',
]);

// Hallucination decorates every Mirror Box narration without concealing the
// mechanical fact the player needs. The display RNG makes the variation
// deterministic without allowing cosmetic hallucinations to perturb gameplay.
async function mirrorPline(api, message, decorate = true) {
    if (decorate && api.hero().hallucinating)
        message += HALLUCINATION_ASIDES[api.displayRn2(HALLUCINATION_ASIDES.length)];
    await api.pline(message);
}

function panelRole(state, x, y) {
    const index = LEVERS.findIndex(position => atMovingControl(state, position, x, y));
    return index < 0 ? null : state.get('lever_roles')[index];
}

async function slide(api, slot, target) {
    await pushAhead(api, slotX(target), slotX(target) + board.groove.width - 1,
        target > slot ? 1 : -1);
    const order = Array.from({ length:board.groove.slots }, (_, index) => index + 1);
    [order[slot - 1], order[target - 1]] = [order[target - 1], order[slot - 1]];
    const slots = order.map((_, index) => ({ x:slotX(index + 1), y:board.groove.y,
        width:board.groove.width, height:board.groove.height }));
    return await api.map.permuteRectangles(slots, order, { animationWeights:SHUFFLE_FRAMES });
}

async function swapRectangles(api, first, second, options) {
    return await api.map.permuteRectangles([first, second], [2, 1], options);
}

async function crossGuardBay(api, forward) {
    if (forward) await pushAhead(api, board.guard_bay.x,
        board.guard_bay.x + board.guard_bay.width - 1, 1);
    else await pushAhead(api, slotX(board.groove.slots),
        slotX(board.groove.slots) + board.groove.width - 1, -1);
    return await swapRectangles(api, {
        x:board.groove.x + board.groove.width * (board.groove.slots - 1),
        y:board.groove.y, width:board.groove.width, height:board.groove.height,
    }, board.guard_bay, { animationWeights:SHUFFLE_FRAMES });
}

async function flingToStart(api) {
    if (boxX(api.state) > board.groove.x) await pushAhead(api, board.groove.x,
        boxX(api.state) - 1, -1);
    const source = {
        x:boxX(api.state), y:board.groove.y,
        width:board.groove.width, height:board.groove.height,
    };
    const start = {
        x:board.groove.x, y:board.groove.y,
        width:board.groove.width, height:board.groove.height,
    };
    return await swapRectangles(api, source, start, { animationStep:3 });
}

const slotX = slot => board.groove.x + board.groove.width * (slot - 1);

// Whatever lies in the box's path, columns from..to, is pushed ahead of it
// (dir 1 east, -1 west) and piles up just in front:
// every object onto the square ahead in its row, each monster onto the
// nearest free square ahead along its row, the nearest first.  The Guardians
// are the box's own fixtures and are never pushed.
async function pushAhead(api, from, to, dir) {
    const front = dir > 0 ? to + 1 : from - 1;
    let pushed = false;
    for (let y = board.groove.y; y < board.groove.y + board.groove.height; y++) {
        const columns = Array.from({ length:to - from + 1 }, (_, index) => from + index);
        if (dir > 0) columns.reverse();
        let next = front;
        for (const x of columns) {
            for (const item of api.objects_at(x, y))
                if (await api.moveObject(item.oid, front, y)) pushed = true;
            const monster = api.monsterAt(x, y);
            if (!monster || monster.type === GUARDIAN) continue;
            for (let tries = 0; tries < board.groove.width; tries++, next += dir)
                if (open(api, next, y) && await api.shove(monster.mid, next, y)) {
                    pushed = true;
                    break;
                }
            next += dir;
        }
    }
    if (pushed) await mirrorPline(api, 'The box shoves everything in its path ahead of it.');
}

const BAND_WEST = 62, BAND_EAST = 68, NOTICE_X = 54, THROW_RANGE = 20;
const axis = board.groove.y + Math.floor(board.groove.height / 2);
// The great hall's floor; beyond it are its walls.
const HALL = Object.freeze({ x1:3, x2:76, y1:2, y2:18 });
// A throw goes straight back (west) or diagonally back, whichever is clearest.
const BACK = Object.freeze([[-1, 0], [-1, -1], [-1, 1]]);
const COMPASS = Object.freeze([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1],
    [0, 1], [1, 1]]);

// Open floor a thrown body can cross: inside the hall, outside the box.
function open(api, x, y) {
    if (x < HALL.x1 || x > HALL.x2 || y < HALL.y1 || y > HALL.y2) return false;
    const x0 = boxX(api.state);
    if (x >= x0 && x < x0 + board.groove.width
        && y >= board.groove.y && y < board.groove.y + board.groove.height) return false;
    return ['.', '#'].includes(terrainSymbol(api, x, y));
}

// How far a body thrown from (x, y) along (dx, dy) flies before a wall, a
// boulder, a creature or the hero stops it.  `mover` is the thrown monster's
// mid, or 'hero', or null for an object; `taken` lists squares the
// Guardians step onto as they throw (their lunge), which stop it too.
function flight(api, x, y, dx, dy, mover, taken = []) {
    const hero = api.hero();
    let length = 0;
    for (; length < THROW_RANGE; length++) {
        const nx = x + dx * (length + 1), ny = y + dy * (length + 1);
        const there = open(api, nx, ny) ? api.monsterAt(nx, ny) : null;
        if (!open(api, nx, ny) || (there && there.mid !== mover)
            || taken.some(([tx, ty]) => tx === nx && ty === ny)
            || (mover !== 'hero' && hero.x === nx && hero.y === ny)
            || api.objects_at(nx, ny).some(item => item.id === 'boulder')) break;
    }
    return length;
}

// The clearest throw back from (x, y): the longest flight, straight first on
// a tie.  Where it lands and how far that is.
function clearestThrow(api, x, y, mover, taken = []) {
    let best = null;
    for (const [dx, dy] of BACK) {
        const length = flight(api, x, y, dx, dy, mover, taken);
        if (!best || length > best.length) best = { dx, dy, length, x:x + dx * length,
            y:y + dy * length };
    }
    return best;
}

// A throw is clear when it lands out of every Guardian's reach.
const clearThrow = shot => shot.x <= BAND_WEST - 2;
const sign = value => value > 0 ? 1 : value < 0 ? -1 : 0;
const adjacent = (monster, hero) => Math.abs(monster.x - hero.x) <= 1
    && Math.abs(monster.y - hero.y) <= 1;
const blocksThrow = (monster, hero) => hero.y === monster.y && hero.x === monster.x + 1;

function guardians(api) {
    let mids = api.state.get('guardian_mids');
    if (!mids) {
        const found = board.giants.map(([x, y]) => ownMonsterAt(api, x, y));
        if (found.some(monster => !monster)) return null;
        mids = found.map(monster => monster.mid);
        api.state.set('guardian_mids', mids);
    }
    const found = mids.map(mid => api.monster.current(mid));
    return found.some(monster => !monster) ? null : found;
}

async function moveExact(api, monster, x, y) {
    if (monster.x === x && monster.y === y) return false;
    if (!await api.step(monster.mid, x, y)) return false;
    const moved = api.monster.current(monster.mid);
    if (!moved || moved.x !== x || moved.y !== y) return false;
    Object.assign(monster, moved);
    return true;
}

async function stepPair(api, pair, x, y, lunge = false) {
    const [north, south] = pair;
    if ((!lunge && (x < BAND_WEST || x > BAND_EAST)) || y < 2 || y >= axis
        || (x === north.x && y === north.y)) return false;
    const old = pair.map(monster => ({ x:monster.x, y:monster.y }));
    if (!await moveExact(api, north, x, y)) return false;
    if (!await moveExact(api, south, x, 2 * axis - y)) {
        await moveExact(api, north, old[0].x, old[0].y);
        return false;
    }
    return true;
}

async function moveOneToward(api, monster, tx, ty, ymin, ymax) {
    const x = monster.x + sign(tx - monster.x), y = monster.y + sign(ty - monster.y);
    if (x < BAND_WEST || x > BAND_EAST || y < ymin || y > ymax) return false;
    return await moveExact(api, monster, x, y)
        || (x !== monster.x && await moveExact(api, monster, x, monster.y))
        || (y !== monster.y && await moveExact(api, monster, monster.x, y));
}

async function placeGuardiansOutside(api) {
    const pair = guardians(api);
    if (!pair) return false;
    const top = board.guard_bay.y, bottom = top + board.guard_bay.height - 1;
    for (const [index, monster] of pair.entries()) {
        const dy = index ? 1 : -1;
        while (monster.y >= top && monster.y <= bottom)
            if (!await moveExact(api, monster, monster.x, monster.y + dy)) return false;
    }
    return true;
}

async function onStep(api, move) {
    if (move.level !== LEVEL_1.id) return true;
    const role = panelRole(api.state, move.to.x, move.to.y);
    if (!role) return true;
    const hero = api.hero();
    const prompt = hero.blind ? 'You feel a long lever here. Pull it?'
        : hero.hallucinating
            ? ['There is a long lever here. It is wearing a small hat. Pull it?',
                'A long lever is pretending not to be here. Pull it?'][api.displayRn2(2)]
            : 'There is a long lever here. Pull it?';
    if (await api.yn(prompt) !== 'y') return false;
    const before = Object.fromEntries(['west', 'east'].map(wall => [wall,
        mirrorCount(api.state, wall)]));
    if (role === 'clockwise') {
        api.state.set('mirror_a', rotate(api.state.get('mirror_a') ?? 4, 1));
        await mirrorPline(api, 'Hidden gears clatter within the walls.');
    } else if (role === 'counterclockwise') {
        api.state.set('mirror_b', rotate(api.state.get('mirror_b') ?? 4, -1));
        await mirrorPline(api, 'Hidden gears clatter within the walls.');
    }
    if (role === 'clockwise' || role === 'counterclockwise') {
        const x0 = boxX(api.state), center = board.groove.y + Math.floor(board.groove.height / 2);
        for (const [wall, x] of [['west', x0], ['east', x0 + board.groove.width - 1]]) {
            // An open door in a wall that turns to mirror swings shut, unless
            // something stands in the doorway.
            if (mirrorCount(api.state, wall) > before[wall]
                && api.map.getmap(x, center).flags.isopen
                && await api.map.setStructure(x, center, 'closed door'))
                await mirrorPline(api, 'The door swings shut with a sharp click.');
        }
    }
    return true;
}

// A spoiled box that comes within reach of the Guardians: they rush down the
// hall to its east corners (a square at a time, all within this turn), then
// roar, seize it and fling it back to the start of its groove.
async function seizeSpoiledBox(api) {
    const pair = guardians(api);
    if (pair) {
        const [north] = pair;
        const tx = boxX(api.state) + board.groove.width, ty = board.groove.y - 1;
        for (let n = 0; n < 2 * THROW_RANGE; n++) {
            const dx = sign(tx - north.x), dy = sign(ty - north.y);
            if (!dx && !dy) break;
            if (!await stepPair(api, pair, north.x + dx, north.y + dy, true)
                && !(dx && dy && await stepPair(api, pair, north.x + dx, north.y, true))
                && !(dx && dy && await stepPair(api, pair, north.x, north.y + dy, true))) break;
        }
    }
    await say(api, 'The Guardians roar, seize the box, and fling it back along its groove!',
        'You hear the Guardians roar and the box grinding back along its groove!');
    const moved = await flingToStart(api);
    if (!moved.ok) {
        await mirrorPline(api, 'The box will not budge.');
        return;
    }
    api.state.set('box_slot', 1);
    api.state.set('box_passed', false);
    api.state.set('guardians_home', true);
    const movedHero = api.hero();
    api.state.set('box_last', `${movedHero.x},${movedHero.y}`);
}

// The Guardians reach a spoiled box at the last notch of its groove.
const REACH_SLOT = board.groove.slots;

async function onTurn(api) {
    if (api.hero().level !== LEVEL_1.id) return;
    const hero = api.hero();
    const here = `${hero.x},${hero.y}`;
    const last = api.state.get('box_last');
    api.state.set('box_last', here);
    if (here === last) return;
    const initialSlot = api.state.get('box_slot') ?? 1;
    if (initialSlot === board.groove.slots + 1 && !correct(api.state)) {
        await say(api, 'The Guardians roar, seize the box, and fling it back along its groove!',
            'You hear the Guardians roar and the box grinding back along its groove!');
        const moved = await flingToStart(api);
        if (!moved.ok) {
            await mirrorPline(api, 'The box shudders under a tremendous blow.');
            return;
        }
        api.state.set('box_slot', 1);
        api.state.set('box_passed', false);
        api.state.set('guardians_home', true);
        const movedHero = api.hero();
        api.state.set('box_last', `${movedHero.x},${movedHero.y}`);
        return;
    }
    const role = panelRole(api.state, hero.x, hero.y);
    const direction = role === 'back' ? -1 : role === 'forward' ? 1 : 0;
    if (!direction) return;
    const slot = api.state.get('box_slot') ?? 1;
    if (slot === board.groove.slots && direction === 1) {
        if (!correct(api.state)) {
            await seizeSpoiledBox(api);
            return;
        }
        if (!await placeGuardiansOutside(api)) {
            await mirrorPline(api, 'The box will not budge.');
            return;
        }
        const moved = await crossGuardBay(api, true);
        if (!moved.ok) {
            await mirrorPline(api, 'The box will not budge.');
            return;
        }
        api.state.set('box_slot', board.groove.slots + 1);
        api.state.set('box_passed', true);
        api.state.set('mirror_complete', true);
        const movedHero = api.hero();
        api.state.set('box_last', `${movedHero.x},${movedHero.y}`);
        await say(api, 'Click! With a grinding of stone, the box glides between the Guardians.',
            'Click! You hear a grinding of stone.');
        return;
    }
    if (slot === board.groove.slots + 1 && direction === -1) {
        const moved = await crossGuardBay(api, false);
        if (!moved.ok) {
            await mirrorPline(api, 'The box will not budge.');
            return;
        }
        api.state.set('box_slot', board.groove.slots);
        api.state.set('box_passed', false);
        api.state.set('guardians_home', true);
        const movedHero = api.hero();
        api.state.set('box_last', `${movedHero.x},${movedHero.y}`);
        await say(api, 'With a grinding of stone, the box slides back between the Guardians.',
            'You hear a grinding of stone.');
        return;
    }
    const target = slot + direction;
    if (target < 1 || target > board.groove.slots) {
        await mirrorPline(api, 'Click! The box shudders against the end of the groove.');
        return;
    }
    const moved = await slide(api, slot, target);
    if (!moved.ok) {
        await mirrorPline(api, 'The box will not budge.');
        return;
    }
    api.state.set('box_slot', target);
    const movedHero = api.hero();
    api.state.set('box_last', `${movedHero.x},${movedHero.y}`);
    await say(api, direction > 0
        ? 'Click! With a grinding of stone, the box slides toward the Guardians.'
        : 'Click! With a grinding of stone, the box slides toward the entrance.',
    'Click! You hear a grinding of stone.');
    if (direction > 0 && target >= REACH_SLOT && !correct(api.state)) await seizeSpoiledBox(api);
}

function heroInBox(api, hero) {
    const x0 = boxX(api.state), y0 = board.groove.y;
    return hero.x >= x0 && hero.x < x0 + board.groove.width
        && hero.y >= y0 && hero.y < y0 + board.groove.height;
}

// A missile that struck a Guardian bounced off (onAttack) and lies at its
// feet: it lands back outside the band, where it came from.
async function landBouncedMissiles(api, pair) {
    for (const guardian of pair)
        for (const [dx, dy] of [[0, 0], ...COMPASS]) {
            const x = guardian.x + dx, y = guardian.y + dy;
            if (x < BAND_WEST - 1 || x > BAND_EAST + 1 || !open(api, x, y)) continue;
            for (const item of api.objects_at(x, y)) {
                if (item.id === 'boulder') continue;
                const shot = clearestThrow(api, x, y, null);
                if (shot.length) await api.moveObject(item.oid, shot.x, shot.y);
            }
        }
}

// A Guardian that comes across a creature or a floor object in its zone, on
// or beside it, picks it up and hurls it back.  One throw
// a turn; whether there was one.
async function clearZone(api, pair) {
    for (const guardian of pair)
        for (const [dx, dy] of [[0, 0], ...COMPASS]) {
            const x = guardian.x + dx, y = guardian.y + dy;
            if (x < BAND_WEST || x > BAND_EAST || !open(api, x, y)) continue;
            const monster = api.monsterAt(x, y);
            if (monster && monster.type !== GUARDIAN) {
                const shot = clearestThrow(api, x, y, monster.mid);
                if (shot.length && await api.shove(monster.mid, shot.x, shot.y)) {
                    await say(api,
                        'A stone Guardian plucks up an intruder and flings it out of the gallery!',
                        'You hear an intruder being plucked up and flung away!');
                    return true;
                }
            }
            for (const item of api.objects_at(x, y)) {
                if (item.id === 'boulder') continue;
                const shot = clearestThrow(api, x, y, null);
                if (shot.length && await api.moveObject(item.oid, shot.x, shot.y)) {
                    await say(api,
                        'A stone Guardian tidies up, flinging a stray object back toward the '
                            + 'entrance.',
                        'You hear something heavy clatter across the floor.');
                    return true;
                }
            }
        }
    return false;
}

// The Guardians act only when time passes: a free command (looking at the
// inventory, redrawing, `#undo`) gives them no move.
async function guardiansTurn(api, event = {}) {
    if (!event.timeSpent || api.hero().level !== LEVEL_1.id) return;
    const bounced = api.state.get('guardian_bounce');
    if (api.state.get('guardian_flight') && !bounced) return;
    const pair = guardians(api);
    if (!pair) return;
    if (bounced) {
        api.state.set('guardian_bounce', false);
        await landBouncedMissiles(api, pair);
        if (api.state.get('guardian_flight')) return;
    }
    const [north, south] = pair;
    const hero = api.hero();
    // A throw can carry the active Guardian one square outside its patrol
    // band, and a rush to a spoiled box several.  Walk back a square a turn
    // before considering another chase.
    if (north.x < BAND_WEST || south.x < BAND_WEST) {
        if (north.x === south.x && north.y + south.y === 2 * axis)
            await stepPair(api, pair, north.x + 1, north.y, true);
        else for (const monster of pair)
            if (monster.x < BAND_WEST) await moveExact(api, monster, monster.x + 1, monster.y);
        return;
    }
    const passed = api.state.get('box_passed') === true;
    if (passed && !heroInBox(api, hero) && hero.x >= BAND_WEST && hero.x <= BAND_EAST) {
        const guardian = hero.y < board.groove.y ? north
            : hero.y >= board.groove.y + board.groove.height ? south : null;
        if (guardian) {
            const ymin = guardian === north ? 2 : board.groove.y + board.groove.height;
            const ymax = guardian === north ? board.groove.y - 1 : 18;
            if (!adjacent(guardian, hero)) await moveOneToward(api, guardian, hero.x, hero.y,
                ymin, ymax);
            if (blocksThrow(guardian, hero)) {
                const ty = guardian.y + (guardian === north ? -1 : 1);
                await moveOneToward(api, guardian, hero.x, ty, ymin, ymax);
                return;
            }
            if (adjacent(guardian, hero)) await hurl(api, guardian, pair, false);
            return;
        }
    }
    // A hero who slips past the band is still within reach one square
    // beyond it.
    const chasing = !passed && !heroInBox(api, hero)
        && hero.x >= NOTICE_X && hero.x <= BAND_EAST + 1;
    if (chasing) {
        const distance = monster => Math.max(Math.abs(monster.x - hero.x),
            Math.abs(monster.y - hero.y));
        const southChases = distance(south) < distance(north);
        const chaser = southChases ? south : north;
        if (!adjacent(chaser, hero)) {
            const nx = chaser.x + sign(hero.x - chaser.x);
            let ny = chaser.y + sign(hero.y - chaser.y);
            if (southChases) ny = 2 * axis - ny;
            if (!await stepPair(api, pair, nx, ny)
                && !await stepPair(api, pair, nx, north.y)) await stepPair(api, pair, north.x, ny);
        }
        if (adjacent(chaser, hero)) await hurl(api, chaser, pair, true);
        return;
    }
    if (await clearZone(api, pair)) return;
    if (passed) {
        // Once the box separates them, the fixtures cease their uncanny
        // synchronization.  A failed random step simply leaves one watching.
        for (const [index, monster] of pair.entries()) {
            const [dx, dy] = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]][api.rn2(8)];
            const ymin = index ? board.groove.y + board.groove.height : 2;
            const ymax = index ? 18 : board.groove.y - 1;
            const x = monster.x + dx, y = monster.y + dy;
            if (x >= BAND_WEST && x <= BAND_EAST && y >= ymin && y <= ymax)
                await moveExact(api, monster, x, y);
        }
        return;
    }
    const atStation = (monster, index) => monster.x === board.giants[index][0]
        && monster.y === board.giants[index][1];
    if (api.state.get('guardians_home') && atStation(north, 0) && atStation(south, 1))
        api.state.set('guardians_home', false);
    if (api.state.get('guardians_home') || north.x !== south.x || north.y + south.y !== 2 * axis) {
        await moveOneToward(api, north, ...board.giants[0], 2, board.groove.y - 1);
        await moveOneToward(api, south, ...board.giants[1],
            board.groove.y + board.groove.height, 18);
        return;
    }
    if (north.y >= board.groove.y) {
        await stepPair(api, pair, north.x, north.y - 1);
        return;
    }
    await stepPair(api, pair, north.x + api.rn2(3) - 1, north.y + api.rn2(3) - 1);
}

// The Guardian throws the hero back, straight or diagonally, whichever way
// flies farthest; a pet standing behind the hero no longer stops it.
// When no such throw clears the band, it first moves the hero
// to the square beside the hero or beside itself with the clearest throw.
// Before the box passes, even a hero directly east of it is thrown.  The
// squares the Guardians lunge onto as they throw count as taken, so a hero
// between the pair is never thrown diagonally into the other Guardian.
async function hurl(api, guardian, pair, synchronized) {
    const hero = api.hero();
    if (!synchronized && blocksThrow(guardian, hero)) return;
    const taken = (synchronized ? pair : [guardian]).map(g => [g.x - 1, g.y]);
    let shot = clearestThrow(api, hero.x, hero.y, 'hero', taken), from = null;
    if (!clearThrow(shot))
        for (const center of [hero, guardian])
            for (const [dx, dy] of COMPASS) {
                const x = center.x + dx, y = center.y + dy;
                if ((x === hero.x && y === hero.y) || !open(api, x, y) || api.monsterAt(x, y)
                    || taken.some(([tx, ty]) => tx === x && ty === y)
                    || api.objects_at(x, y).some(item => item.id === 'boulder')) continue;
                const candidate = clearestThrow(api, x, y, 'hero', taken);
                if (candidate.x < shot.x) { shot = candidate; from = [x, y]; }
            }
    // Never begin a helpless zero-displacement hurl.
    if (!shot.length) return;
    const lines = [
        'A stone Guardian seizes you and hurls you back!',
        'A stone Guardian snatches you up and sends you flying!',
        'A stone Guardian tosses you aside like a doll!',
        'A stone Guardian plucks you up like a doll and sends you sailing back!',
    ];
    const felt = [
        'You feel your body seized and hurled back!',
        'You feel yourself snatched up and sent flying!',
        'You feel yourself tossed aside like a doll!',
        'You feel yourself plucked up like a doll and sent sailing back!',
    ];
    const hurlLine = api.rn2(8);
    // Set down first on a better square: one line says both, and the
    // player sees where the throw starts.
    if (from) {
        await say(api, 'A stone Guardian lifts you clear and throws you!',
            'You feel yourself lifted clear and thrown!');
        await api.teleport(...from);
    } else {
        const which = hurlLine < 4 ? 0 : hurlLine < 6 ? 1 : hurlLine === 6 ? 2 : 3;
        await say(api, lines[which], felt[which]);
    }
    const north = pair[0];
    const lunged = synchronized
        ? await stepPair(api, pair, north.x - 1, north.y, true)
        : await moveExact(api, guardian, guardian.x - 1, guardian.y);
    api.state.set('guardian_flight', true);
    await api.hurtle(shot.dx, shot.dy, THROW_RANGE);
    // If the hero occupied the lunge square, native movement correctly
    // refused it.  The hurtle has now vacated that square; finish the visible
    // throwing pose before control returns, then step back on the next turn.
    if (!lunged) {
        if (synchronized) await stepPair(api, pair, north.x - 1, north.y, true);
        else await moveExact(api, guardian, guardian.x - 1, guardian.y);
    }
}

const GUARDIAN = 'quendor:stone_guardian';

async function onAttack(api, attack) {
    if (attack.type !== GUARDIAN) return true;
    if (attack.kind === 'projectile') {
        // The missile bounces off; at the end of the turn it lands back
        // outside the band (landBouncedMissiles).
        const lines = [
            'Your missile bounces off the stone Guardian with a hollow clonk.',
            "Plink! Your missile ricochets off the stone Guardian's granite hide.",
            'The stone Guardian swats your missile aside like a bothersome gnat.',
            'Your missile caroms off the stone Guardian, which appears not to have noticed.',
        ];
        await mirrorPline(api, lines[api.rn2(lines.length)]);
        api.state.set('guardian_bounce', true);
        return false;
    }
    // Wands, spells and rays work on a Guardian as on any monster: its
    // magic resistance, resistances, the level's noteleport and its life
    // saving answer them.
    if (attack.kind !== 'melee') return true;
    const lines = [
        'The stone Guardian regards your attack as a minor breach of etiquette.',
        'The stone Guardian appears to mistake your assault for a handshake.',
        'The stone Guardian waits patiently for you to finish.',
        'The stone Guardian seems more offended by your technique than your weapon.',
        'The stone Guardian gives you a brief lesson in relative mass.',
        'The stone Guardian declines your invitation to single combat.',
    ];
    await mirrorPline(api, lines[api.rn2(lines.length)]);
    const hero = api.hero();
    let dx = sign(hero.x - attack.x), dy = sign(hero.y - attack.y);
    if (!dx && !dy) dx = -1;
    // The Guardians hold still while the hero is in flight.
    api.state.set('guardian_flight', true);
    await api.hurtle(dx, dy, THROW_RANGE);
    return false;
}

// A kick at a Guardian is refused like any other melee attempt.
async function onKick(api, attempt) {
    const monster = api.monsterAt(attempt.to.x, attempt.to.y);
    if (!monster || monster.type !== GUARDIAN) return true;
    return await onAttack(api, { ...monster, kind:'melee' });
}

// With no hand-mirror bookmark, the fireplace returns to the box at its
// current position, even if the hero later drives it along the groove.
function observeOwnReflection(api) {
    if (api.state.get('beacon') != null) api.state.set('beacon', null);
    if (api.state.get('beacon_hint') != null) api.state.set('beacon_hint', null);
}

async function onBump(api, move) {
    if (move.level !== LEVEL_1.id) return;
    const x0 = boxX(api.state), y0 = board.groove.y;
    const x1 = x0 + board.groove.width - 1, y1 = y0 + board.groove.height - 1;
    let wall = null;
    if (move.to.x === x0 && move.to.y > y0 && move.to.y < y1 && move.from.x < x0) wall = 'west';
    else if (move.to.x === x1 && move.to.y > y0 && move.to.y < y1
        && move.from.x > x1) wall = 'east';
    else if (move.to.y === y0 && move.to.x > x0 && move.to.x < x1
        && move.from.y < y0) wall = 'north';
    else if (move.to.y === y1 && move.to.x > x0 && move.to.x < x1
        && move.from.y > y1) wall = 'south';
    // The vertical walls' midpoints are doors: secret or closed, they are
    // still mirror glass; an open door or empty doorway is not.
    const doorway = (wall === 'west' || wall === 'east') && move.to.y === axis
        && openDoorway(api, move.to.x, move.to.y);
    const hero = api.hero();
    if (wall && !doorway && hasMirror(api.state, wall) && !hero.blind) {
        observeOwnReflection(api);
        await mirrorPline(api, reflectionMessage(api, hero), false);
    }
}

function reflectionMessage(api, hero) {
    if (hero.hallucinating) {
        const ordinary = [
            'Your reflection waves. You did not.',
            'Your reflection is wearing a lampshade.',
            'The mirror insists that you are a newt.',
            'Your reflection steps aside to let another reflection pass.',
        ];
        const low = 'Your reflection recoils, then offers you a paper bag.';
        const high = 'Your reflection bows deeply and asks for your autograph.';
        if (hero.cha <= 5 && api.displayRn2(2) === 0) return low;
        if (hero.cha >= 18 && api.displayRn2(2) === 0) return high;
        return ordinary[api.displayRn2(ordinary.length)];
    }
    if (hero.cha <= 5) return 'You see your reflection in the mirror. It recoils.';
    if (hero.cha >= 18)
        return 'You see your reflection in the mirror. It seems unable to look away.';
    return 'You see your reflection in the mirror.';
}

// What a hero hears or feels, in place of what a sighted hero sees.
async function say(api, seen, felt) {
    await mirrorPline(api, api.hero().blind ? felt : seen);
}

// An open door, a broken one or an empty doorway: not mirror glass.
function openDoorway(api, x, y) {
    const square = api.map.getmap(x, y);
    return square.typ_name === 'door' && (square.flags.isopen || square.flags.broken
        || square.flags.nodoor);
}

async function updateReflections(api) {
    for (const [, , x, y] of api.state.get('mirror_targets') ?? []) await api.map.unreflect(x, y);
    api.state.set('mirror_targets', []);
    // A blind hero sees no reflections.
    if (api.hero().level !== LEVEL_1.id || api.hero().blind) return;
    const hero = api.hero();
    const x0 = boxX(api.state), y0 = board.groove.y;
    const x1 = x0 + board.groove.width - 1, y1 = y0 + board.groove.height - 1;
    const doorReflects = (x, y) => !openDoorway(api, x, y);
    const targets = [], taken = new Set();
    const walls = [
        { name:'west', active:hero.x < x0,
            source:(x, y) => [2 * x0 - x, y],
            glass:(x, y) => {
                const cy = Math.round(hero.y + (y - hero.y) * (x0 - hero.x) / (x - hero.x));
                return cy > y0 && cy < y1 && (cy !== axis || doorReflects(x0, axis));
            } },
        { name:'east', active:hero.x > x1,
            source:(x, y) => [2 * x1 - x, y],
            glass:(x, y) => {
                const cy = Math.round(hero.y + (y - hero.y) * (x1 - hero.x) / (x - hero.x));
                return cy > y0 && cy < y1 && (cy !== axis || doorReflects(x1, axis));
            } },
        { name:'north', active:hero.y < y0,
            source:(x, y) => [x, 2 * y0 - y],
            glass:(x, y) => Math.round(hero.x + (x - hero.x) * (y0 - hero.y) / (y - hero.y)) > x0
                && Math.round(hero.x + (x - hero.x) * (y0 - hero.y) / (y - hero.y)) < x1 },
        { name:'south', active:hero.y > y1,
            source:(x, y) => [x, 2 * y1 - y],
            glass:(x, y) => Math.round(hero.x + (x - hero.x) * (y1 - hero.y) / (y - hero.y)) > x0
                && Math.round(hero.x + (x - hero.x) * (y1 - hero.y) / (y - hero.y)) < x1 },
    ];
    for (const wall of walls) {
        if (!wall.active || !hasMirror(api.state, wall.name)) continue;
        for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) {
            const key = `${x},${y}`;
            const [sx, sy] = wall.source(x, y);
            if (taken.has(key) || sx < 1 || sx > 79 || sy < 0 || sy > 20
                || !wall.glass(x, y)) continue;
            await api.map.reflect(sx, sy, x, y);
            if (sx === hero.x && sy === hero.y) observeOwnReflection(api);
            taken.add(key);
            targets.push([sx, sy, x, y]);
        }
    }
    api.state.set('mirror_targets', targets);
}

// The Guardians cannot be destroyed: each has life saving of its own, as
// though it wore an amulet that never crumbles.  Without both, the box could
// never pass.
async function onGuardianLifesave(api, monster) {
    if (monster.type !== 'quendor:stone_guardian') return false;
    if (await api.map.canSee(monster.x, monster.y)) {
        await mirrorPline(api, 'But wait...');
        await mirrorPline(api, 'The stone Guardian\'s shattered pieces grind back together!');
    }
    return true;
}

export function installMirror(api) {
    api.on('cmd_before', () => {
        api.state.set('guardian_flight', false);
        return true;
    });
    api.on('hero_step', move => onStep(api, move));
    api.on('hero_bump', move => onBump(api, move));
    api.on('end_turn', () => onTurn(api));
    api.on('end_turn', event => guardiansTurn(api, event));
    api.on('end_turn', () => updateReflections(api));
    api.on('level_leave', () => {
        if (api.hero().level === LEVEL_1.id) api.state.set('mirror_targets', []);
    });
    api.on('hero_attack_monster', attack => onAttack(api, attack));
    api.on('hero_kick', attempt => onKick(api, attempt));
    api.on('monster_lifesave', monster => onGuardianLifesave(api, monster));
}

export const internals = Object.freeze({
    WALLS, rotate, hasMirror, mirrorCount, correct, boxX, panelRole, onStep, onTurn, onBump,
    guardiansTurn, updateReflections, onGuardianLifesave,
    onAttack, onKick,
});
