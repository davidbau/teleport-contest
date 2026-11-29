// Flood Control Dam #3: control console, barred vista and gradual sloped shore.

import { LEVEL_2, LEVEL_3 } from './boards_1_3.mjs';
import { terrainSymbol } from './map_read.mjs';
import { deflateRaft, driftRaft, getRaft, inflateRaft, isAboardAfloat, isPool, restoreUnderRaft,
    setRaft } from './raft.mjs';

const board = LEVEL_3.board;
const COLORS = Object.freeze(['yellow', 'blue', 'brown', 'green', 'purple', 'red']);
const DOWNSTREAM_EXITS = Object.freeze([
    [1, 16], [1, 17], [1, 18], [1, 19], [1, 20], [2, 20], [3, 20],
]);
const isDownstreamExit = (x, y) => DOWNSTREAM_EXITS.some(([ex, ey]) => ex === x && ey === y);

const same = (a, b) => a[0] === b[0] && a[1] === b[1];

async function onObjectUsed(api, item) {
    if (item.how !== 'apply' && item.how !== 'dip') return false;
    const isHose = item.type === 'rubber hose';
    const isPlastic = item.type === 'quendor:folded_raft';
    if (!isHose && !isPlastic) return false;
    const hero = api.hero();
    const plastic = hero.inventory.find(object => object.type === 'quendor:folded_raft');
    const hose = hero.inventory.find(object => object.type === 'rubber hose');
    const onReservoir = api.hero().level === LEVEL_3.id;
    const authoredFixture = onReservoir
        ? board.fixtures.findIndex(pos => same(pos, [hero.x, hero.y])) + 1 : 0;
    const fixture = authoredFixture || api.map.getmap(hero.x, hero.y).typ_name === 'fountain'
        ? authoredFixture || -1 : 0;
    if (!fixture) {
        if (!onReservoir) return false;
        await api.pline('There is no plumbing here to connect to the raft.');
        return true;
    }
    if (!plastic) {
        if (!onReservoir) return false;
        await api.pline('There is no folded raft here to connect to the hose.');
        return true;
    }
    if (!hose) {
        await api.pline('There is no way to attach the valve to the fountain.');
        return true;
    }
    if (await api.yn('Use the rubber hose to attach the valve to the fountain?') !== 'y')
        return true;
    if (fixture < 0 || fixture !== api.state.get('dam_air_fixture')) {
        await api.pline("The hose doesn't fit.");
        return true;
    }
    const targetX = hero.x < 11 ? hero.x + 1 : hero.x - 1;
    if (!await inflateRaft(api, LEVEL_3.id, targetX, hero.y)) {
        await api.pline('There is no room here to inflate the folded plastic.');
        return true;
    }
    if (!await api.consume(plastic.oid)) {
        await deflateRaft(api, LEVEL_3.id, targetX, hero.y);
        return true;
    }
    api.state.set('raft_packed', false);
    await api.pline('FFFFT! The boat inflates.');
    return true;
}

async function setLights(api, on) {
    const raft = getRaft(api, LEVEL_3.id);
    for (const [index, [x, y]] of board.buttons.entries()) {
        if (raft && raft[0] === x && raft[1] === y) continue;
        await api.map.setDescription(x, y, 'a button',
            on ? api.state.get(`dam_button_${index + 1}`) : null, '^');
    }
}

// Whether the hero sees any water now.
async function seesWater(api) {
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++)
        if (terrainSymbol(api, x, y) === '}' && await api.map.canSee(x, y)) return true;
    return false;
}

// Sets each gate's squares to what its state and the water level make them.
// A gate cannot rise through anything in its channel (the hero, a monster,
// the raft or an object: api.map.setStructure refuses), so a square it
// cannot wall stays water until the channel clears; while any does, the
// gates are set again each turn (onTurn).  Which gates stand as they should.
async function showGates(api) {
    const upper = api.state.get('dam_upper_gate') ?? 'closed';
    const lower = api.state.get('dam_lower_gate') ?? 'closed';
    const shoreline = api.state.get('dam_shoreline') ?? board.initial_shoreline;
    const high = shoreline * 5 >= board.shoreline_batches.length * 4;
    const falls = upper === 'open' && !high;
    const settled = { upper: true, lower: true };
    // Walled now, or a wall already (setStructure refuses a square that
    // already is one).
    const wall = async ([x, y], which) => {
        if (!await api.map.setStructure(x, y, 'vertical wall')
            && api.map.getmap(x, y).typ_name !== 'vertical wall') settled[which] = false;
    };
    const water = ([x, y]) => api.map.setTerrain(x, y, 'moat');
    for (const pos of board.upper_gate)
        await (upper === 'open' && high ? water(pos) : wall(pos, 'upper'));
    const raft = getRaft(api, LEVEL_3.id);
    for (const [x, y] of board.waterfall) {
        const hasRaft = raft && raft[0] === x && raft[1] === y;
        if (upper === 'closed') {
            await wall([x, y], 'upper');
            if (!hasRaft) await api.map.setDescription(x, y, null);
        } else {
            await water([x, y]);
            if (!hasRaft) {
                await api.map.setDescription(x, y, ...(falls
                    ? ['a roaring waterfall', 'cyan'] : [null]));
            }
        }
    }
    for (const pos of board.lower_gate)
        await (lower === 'open' ? water(pos) : wall(pos, 'lower'));
    api.state.set('dam_gates_blocked', !settled.upper || !settled.lower);
    // A blind hero hears the falls start; a sighted one is told only while
    // water is in view, as for the water level and the current.
    if (falls && !api.state.get('dam_waterfall')) {
        if (api.hero().blind) await api.pline('The sounds of a waterfall echo across the gorge.');
        else if (await seesWater(api))
            await api.pline('A roaring waterfall crests the upper gate.');
    }
    api.state.set('dam_waterfall', falls);
    return settled;
}

// Gates just set to close that could not rise (showGates) go back down,
// each told grinding against what is in its channel.  Whether any did.
async function stuckGates(api, closing) {
    const settled = await showGates(api);
    const stuck = closing.filter(which => !settled[which]);
    if (!stuck.length) return false;
    for (const which of stuck) api.state.set(`dam_${which}_gate`, 'open');
    await showGates(api);
    for (const which of stuck)
        await api.pline(api.hero().blind ? 'You hear the grinding of machinery.'
            : `The ${which} gate grinds against something in the channel.`);
    return true;
}

async function gate(api, which, state) {
    const key = `dam_${which}_gate`;
    if (api.state.get(key) === state) {
        await api.pline('Click.');
        return;
    }
    api.state.set(key, state);
    // A gate rises only across a clear channel: with anything in it (the
    // hero, a monster, the raft or an object) it grinds against it and stays
    // down.
    if (state === 'closed' && await stuckGates(api, [which])) return;
    // A blind hero hears the gate work but sees neither gate nor channel.
    await api.pline(api.hero().blind
        ? 'You hear the sound of water splashing against machinery.'
        : state === 'open'
            ? `The ${which} gate lowers out of the channel.`
            : `The ${which} gate rises across the channel.`);
    if (state === 'open') await showGates(api);
}

async function press(api, color) {
    const powered = api.state.get('dam_powered') === true;
    if (!powered && color !== 'yellow')
        await api.pline('Click. Nothing happens. The console mechanism appears completely '
            + 'unpowered.');
    else if (color === 'yellow') {
        if (powered) await api.pline('Click.');
        else {
            api.state.set('dam_powered', true);
            await api.pline('Click! A deep hum shudders through the rock as the turbines spin up.');
            // A blind hero cannot see the lights; they come on when sight returns (onTurn).
            if (!api.hero().blind) {
                await setLights(api, true);
                await api.pline('The six buttons light up!');
            }
        }
    } else if (color === 'blue') await gate(api, 'upper', 'open');
    else if (color === 'brown') await gate(api, 'upper', 'closed');
    else if (color === 'green') await gate(api, 'lower', 'open');
    else if (color === 'purple') await gate(api, 'lower', 'closed');
    else if (color === 'red') {
        api.state.set('dam_upper_gate', 'closed');
        api.state.set('dam_lower_gate', 'closed');
        api.state.set('dam_powered', false);
        await setLights(api, false);
        await api.pline('CLANG! Both emergency gate brakes engage.');
        await stuckGates(api, ['upper', 'lower']);
    }
}

async function onStep(api, move) {
    if (move.level !== LEVEL_3.id) return true;
    // Only a paddle up from the lock below onto the running falls is refused.
    if (api.state.get('dam_waterfall') === true
        && board.waterfall.some(([wx, wy]) => wx === move.to.x && wy === move.to.y)
        && move.from.x < 50) {
        await api.pline('Your raft nearly sinks under the waterfall!');
        return false;
    }
    const paddled = await paddleInCurrent(api, move);
    if (paddled !== null) return paddled;
    // Stepping from outside into the dark corridor that leads to the grue chamber.
    const into = `${move.to.x},${move.to.y}`;
    if (GRUE_HALLWAY.has(into) && !GRUE_HALLWAY.has(`${move.from.x},${move.from.y}`)
        && !inGrueRoom(move.from) && !(move.from.x === board.grue_doorway[0]
        && move.from.y === board.grue_doorway[1])
        && !api.hero().blind && !await api.map.isLit(move.to.x, move.to.y)) {
        await api.pline('It is now pitch black.');
        api.state.set('grue_said', true);
    }
    // Before the closed door, and then in the doorway once it is open.
    const [doorX, doorY] = board.grue_doorway;
    const doorFlags = api.map.getmap(doorX, doorY).flags;
    const beforeDoor = move.to.x === doorX + 1 && move.to.y === doorY
        && Boolean(doorFlags.closed || doorFlags.locked);
    const inDoorway = move.to.x === doorX && move.to.y === doorY;
    if ((beforeDoor || inDoorway) && !await api.map.isLit(move.to.x, move.to.y)) {
        await warnGrue(api, api.hero().blind);
        api.state.set('grue_said', true);
    }
    const air = board.fixtures[(api.state.get('dam_air_fixture') ?? 1) - 1];
    if (move.to.x === air[0] && move.to.y === air[1]
        && (move.from.x !== air[0] || move.from.y !== air[1]))
        await api.pline('There is a dry fountain here.');
    for (const [index, [x, y]] of board.buttons.entries()) {
        if (move.to.x !== x || move.to.y !== y) continue;
        const color = api.state.get(`dam_button_${index + 1}`);
        // The colors are known only while the buttons are lit and the hero can see them.
        const question = api.state.get('dam_powered') && !api.hero().blind
            ? `Do you want to press the ${color} button?`
            : 'Do you want to press the button?';
        if (await api.yn(question) !== 'y') return false;
        await press(api, color);
        return true;
    }
    return true;
}

// The one warning Zork gives of the grue, said after every move in the dark.
const GRUE_WARNING = 'It is pitch black. You are likely to be eaten by a grue.';
const GRUE_WARNING_BLIND = 'The darkness feels deeper. You are likely to be eaten by a grue.';

// Before the grue has struck, a move in the dark corridor or the dark chamber draws this warning
// one time in this many.
const GRUE_WARNING_ODDS = 6;

// The same warning as two messages, where the way to the chamber narrows:
// before its door, in the doorway, and on stepping into the room.
async function warnGrue(api, blind) {
    await api.pline(blind ? 'The darkness feels deeper.' : 'It is pitch black.');
    await api.pline('You are likely to be eaten by a grue.');
}

// The dark corridor outside the grue chamber's doorway.
const GRUE_HALLWAY = (() => {
    const rows = board.map.split('\n'), hall = new Set(), [dx, dy] = board.grue_doorway;
    const queue = [[dx + 1, dy]];
    for (const [x, y] of queue) {
        if (hall.has(`${x},${y}`) || rows[y]?.[x - 1] !== '#') continue;
        hall.add(`${x},${y}`);
        for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) queue.push([x + sx, y + sy]);
    }
    return hall;
})();

function inGrueRoom({ x, y }) {
    const dark = board.grue_dark_region;
    return x >= dark.x1 && x <= dark.x2 && y >= dark.y1 && y <= dark.y2;
}

function grueDoorway() {
    return board.grue_doorway;
}

// The grue fears light: standing in it, the grue runs from the hero and does
// not attack, and neither does it attack a hero who stands in light.
async function lightResponse(api, grue) {
    if (!await api.map.isLit(grue.x, grue.y)) return false;
    await api.monster.flee(grue.mid, 2);
    return true;
}

async function onMonsterAttack(api, attack) {
    if (attack.type !== 'quendor:grue') return true;
    if (await lightResponse(api, attack)) return false;
    const hero = api.hero();
    if (await api.map.isLit(hero.x, hero.y)) return false;
    const doorway = grueDoorway();
    if (Math.max(Math.abs(hero.x - doorway[0]), Math.abs(hero.y - doorway[1])) <= 1) return false;
    api.state.set('grue_attacked', true);   // the warnings stop once it has struck
    return true;
}

// The grue never leaves its chamber, never stands in the doorway or beside it,
// so it can never block the way in or out, and keeps within
// board.grue_leash king moves of the chamber's up stair.  A
// native move that ends elsewhere is taken back to the square the grue started
// its turn on (grue_from, kept in the state: the turn's two halves are two
// hook calls).

function grueMayStand(x, y, stair) {
    const dark = board.grue_dark_region, [dx, dy] = grueDoorway();
    return x >= dark.x1 && x <= dark.x2 && y >= dark.y1 && y <= dark.y2
        && Math.max(Math.abs(x - dx), Math.abs(y - dy)) > 1
        && Math.max(Math.abs(x - stair[0]), Math.abs(y - stair[1])) <= board.grue_leash;
}

async function onMonsterAction(api, monster) {
    if (monster.type !== 'quendor:grue') return true;
    await lightResponse(api, monster);
    if (monster.phase === 'before') {
        api.state.set('grue_from', [monster.x, monster.y]);
        return true;
    }
    const stair = api.state.get('grue_stair');
    if (grueMayStand(monster.x, monster.y, stair)) return true;
    const grueFrom = api.state.get('grue_from');
    const back = grueFrom && grueMayStand(...grueFrom, stair)
        ? grueFrom : api.state.get('grue_home');
    await api.shove(monster.mid, ...back);
    return true;
}

// The control room is the floor reachable from its buttons.  From inside it
// both gates and the waterfall between them stay in view whatever the sight
// lines.
const CONTROL_ROOM = (() => {
    const rows = board.map.split('\n'), room = new Set(),
        queue = board.buttons.map(pos => [...pos]);
    for (const [x, y] of queue) room.add(`${x},${y}`);
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const [x, y] = queue[cursor];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (rows[ny]?.[nx - 1] === '.' && !room.has(`${nx},${ny}`)) {
                room.add(`${nx},${ny}`); queue.push([nx, ny]);
            }
        }
    }
    return room;
})();

async function watchGates(api, hero) {
    if (!CONTROL_ROOM.has(`${hero.x},${hero.y}`)) return;
    for (const [x, y] of [...board.upper_gate, ...board.waterfall, ...board.lower_gate])
        await api.map.reveal(x, y, x, y);
}

function nearBar(x, y) {
    return board.bars.some(([bx, by]) => Math.abs(x - bx) <= 1 && Math.abs(y - by) <= 1);
}

async function revealWater(api) {
    const rows = board.map.split('\n');
    for (let y = 0; y < rows.length; y++) for (let x = 1; x <= 79; x++)
        if (rows[y]?.[x - 1] === '}') await api.map.reveal(x, y, x, y);
    const shoreline = api.state.get('dam_shoreline') ?? board.initial_shoreline;
    for (let index = 0; index < shoreline; index++)
        for (const [x, y] of board.shoreline_batches[index]) await api.map.reveal(x, y, x, y);
    // The docks along the water show from the vista too.
    for (const [x, y] of board.docks) await api.map.reveal(x, y, x, y);
    // So do the dam's walls that rise and fall (both gates and the waterfall between them), whole,
    // whatever the line of sight.
    for (const [x, y] of [...board.upper_gate, ...board.waterfall,
        ...board.lower_gate]) await api.map.reveal(x, y, x, y);
}

function flow(api) {
    const upper = api.state.get('dam_upper_gate') ?? 'closed';
    const lower = api.state.get('dam_lower_gate') ?? 'closed';
    if (upper === 'open' && lower === 'closed') return 'filling';
    if (lower === 'open') return 'draining';
    return 'held';
}

// With both gates open the river runs west, and southwest once it is past the
// barred vista room toward the exits in the map's southwest corner.
const VISTA_X = Math.min(...board.bars.map(([x]) => x));
const COMPASS = Object.freeze([[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1]]);
const compassIndex = (dx, dy) => COMPASS.findIndex(([cx, cy]) => cx === dx && cy === dy);
const currentAt = x => x < VISTA_X ? [-1, 1] : [-1, 0];

function flushing(api) {
    return api.state.get('dam_upper_gate') === 'open' && api.state.get('dam_lower_gate') === 'open';
}

// A paddle stroke is turned 45 degrees toward the current; one straight
// against it is refused (null).
function steer(dx, dy, current) {
    const move = compassIndex(dx, dy), toward = compassIndex(...current);
    const turn = (move - toward + 12) % 8 - 4;
    if (turn === -4) return null;
    return COMPASS[(move - Math.sign(turn) + 8) % 8];
}

// The authored water at a shoreline level: river, flooded shore and gates.
function authoredWater(shoreline) {
    const water = new Set(), key = (x, y) => `${x},${y}`;
    for (const [y, row] of board.map.split('\n').entries())
        for (const [index, ch] of [...row].entries()) if (ch === '}') water.add(key(index + 1, y));
    for (let index = 0; index < shoreline; index++)
        for (const [x, y] of board.shoreline_batches[index]) water.add(key(x, y));
    for (const [x, y] of [...board.upper_gate, ...board.waterfall,
        ...board.lower_gate]) water.add(key(x, y));
    return (x, y) => water.has(key(x, y));
}

// The water on the level now: a closed gate or a dry headgate is no channel.
const liveWater = api => (x, y) => x >= 1 && x <= 79 && y >= 0 && y <= 20
    && terrainSymbol(api, x, y) === '}';

// The craft's steps, orthogonal or diagonal, that bring it strictly nearer the
// river's mouth, nearest first: a current always makes progress and never
// turns back, so it cannot stall between two squares.  Squares near a bank
// cost more, so the descent follows the river's center line.
function downstreamSteps(craft, liveWater) {
    const key = (x, y) => `${x},${y}`;
    const exits = new Set(DOWNSTREAM_EXITS.map(exit => key(...exit)));
    const isWater = (x, y) => liveWater(x, y) || exits.has(key(x, y))
        || (x === craft.x && y === craft.y);
    const onMap = (x, y) => x >= 1 && x <= 79 && y >= 0 && y <= 20;
    // Distance from the banks; the river runs on past the map edge, so the
    // edge is not a bank.
    const fromBank = new Map(), queue = [];
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++)
        if (!isWater(x, y)) { fromBank.set(key(x, y), 0); queue.push([x, y]); }
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const [x, y] = queue[cursor];
        for (const [dx, dy] of COMPASS) {
            const nx = x + dx, ny = y + dy;
            if (onMap(nx, ny) && !fromBank.has(key(nx, ny))) {
                fromBank.set(key(nx, ny), fromBank.get(key(x, y)) + 1); queue.push([nx, ny]);
            }
        }
    }
    // Cost to the exits, where a square near a bank costs more: descending it
    // follows the river's center line (Dijkstra over the small water grid).
    // The river leaves through the map's southwest corner.
    const mouth = [1, 20];
    const cost = new Map([[key(...mouth), 0]]);
    const open = [[0, ...mouth]];
    while (open.length) {
        open.sort((p, q) => q[0] - p[0]);
        const [c, x, y] = open.pop();
        if (c > cost.get(key(x, y))) continue;
        for (const [dx, dy] of COMPASS) {
            const nx = x + dx, ny = y + dy;
            if (!onMap(nx, ny) || !isWater(nx, ny)) continue;
            const step = (dx && dy ? Math.SQRT2 : 1) * (1 + 4 / fromBank.get(key(nx, ny)));
            const next = c + step;
            if (next < (cost.get(key(nx, ny)) ?? Infinity)) {
                cost.set(key(nx, ny), next); open.push([next, nx, ny]);
            }
        }
    }
    const here = cost.get(key(craft.x, craft.y)) ?? Infinity;
    return COMPASS.map(([dx, dy]) => [craft.x + dx, craft.y + dy])
        .filter(([x, y]) => cost.get(key(x, y)) < here)
        .sort((a, b) => cost.get(key(...a)) - cost.get(key(...b)));
}

// Paddling while the strong current runs: the stroke is turned toward the
// current and the raft is hard to steer; straight against it is refused.
async function paddleInCurrent(api, move) {
    if (!flushing(api) || terrainSymbol(api, move.to.x, move.to.y) !== '}') return null;
    if (!isAboardAfloat(api)) return null;
    const [rx, ry] = getRaft(api, LEVEL_3.id);
    if (rx !== move.from.x || ry !== move.from.y) return null;
    const dir = steer(move.to.x - move.from.x, move.to.y - move.from.y, currentAt(move.from.x));
    if (!dir) {
        await api.pline('You cannot go upstream due to the strong currents.');
        return false;
    }
    if (!await driftRaft(api, LEVEL_3.id, move.from.x, move.from.y, move.from.x + dir[0],
        move.from.y + dir[1])) {
        await api.pline('The current will not let you steer that way.');
        return false;
    }
    await api.pline('The raft is hard to steer.');
    return true;
}

// While either gate is up, an unattended raft that the rising water has
// lifted clear of the land drifts aimlessly, mostly west, keeping off squares
// beside flat land, until it fetches up against a canyon wall or a closed
// gate.  One square a turn.
async function wanderLooseRaft(api) {
    const raft = getRaft(api, LEVEL_3.id), hero = api.hero();
    if (!raft || (hero.x === raft[0] && hero.y === raft[1])
        || !isPool(api, raft[0], raft[1])) return;
    const craft = { x: raft[0], y: raft[1] };
    const rows = board.map.split('\n');
    const authored = (x, y) => rows[y]?.[x - 1] ?? ' ';
    const water = liveWater(api);
    const gates = [...board.upper_gate, ...board.waterfall, ...board.lower_gate];
    // Walls, bars, trees and liquid are not flat land, nor are squares
    // authored as rock or wall.
    const land = (x, y) => x >= 1 && x <= 79 && y >= 0 && y <= 20
        && ['.', '#', '+'].includes(terrainSymbol(api, x, y))
        && ![' ', '-', '|'].includes(authored(x, y));
    // A closed gate, or the canyon's rock, walls or bars.
    const halt = (x, y) => {
        if (x < 1 || x > 79 || y < 0 || y > 20) return true;
        if (gates.some(([gx, gy]) => gx === x && gy === y)) return !water(x, y);
        return authored(x, y) === ' ' || ['|', '-', 'F'].includes(terrainSymbol(api, x, y));
    };
    const around = (x, y, test) => [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]
        .some(([dx, dy]) => test(x + dx, y + dy));
    if (around(craft.x, craft.y, land)) { api.state.set('raft_adrift', false); return; }
    if (around(craft.x, craft.y, halt)) return;
    if (!api.state.get('raft_adrift')) {
        api.state.set('raft_adrift', true);
        if (await api.map.canSee(craft.x, craft.y))
            await api.pline('The rising water lifts the unattended raft from its mooring.');
    }
    const ways = [[-1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [craft.x + dx, craft.y + dy])
        .filter(([x, y]) => water(x, y) && !around(x, y, land));
    if (!ways.length) return;
    const [x, y] = ways[api.rn2(ways.length)];
    await driftRaft(api, LEVEL_3.id, craft.x, craft.y, x, y);
}

// Left behind while the current swept it downstream, the raft is carried on
// out of the dam and turns up at the quarry's recovery mooring.  On arrival
// elsewhere it is gone from the dam at once (there is only one raft); where
// it was is remembered (raft_swept_away), for its picture there is cleared
// when the hero next comes to the dam (clearSweptRaft).
async function onTravel(api) {
    if (api.hero().level === LEVEL_3.id) {
        await clearSweptRaft(api);
        return;
    }
    if (!api.state.get('raft_sweeping')) return;
    api.state.set('raft_sweeping', false);
    api.state.set('raft_swept_away', getRaft(api, LEVEL_3.id));
    await setRaft(api, LEVEL_3.id, null);
    api.state.set('raft_recovery', true);
    api.state.set('raft_recovery_pending', true);
    api.state.set('recovery_beached', false);
}

async function clearSweptRaft(api) {
    const gone = api.state.get('raft_swept_away');
    if (!gone) return;
    api.state.set('raft_swept_away', null);
    await restoreUnderRaft(api, LEVEL_3.id, gone[0], gone[1]);
}

async function sweepUnattendedRaft(api) {
    if (!flushing(api)) {
        api.state.set('raft_sweeping', false);
        await wanderLooseRaft(api);
        return;
    }
    const raft = getRaft(api, LEVEL_3.id), hero = api.hero();
    if (!raft || !isPool(api, raft[0], raft[1])) return;
    // Aboard, the hero rides it (driftOccupiedRaft): it is no longer swept.
    if (hero.x === raft[0] && hero.y === raft[1]) {
        api.state.set('raft_sweeping', false);
        return;
    }
    const craft = { x: raft[0], y: raft[1] };
    if (!api.state.get('raft_sweeping')) {
        api.state.set('raft_sweeping', true);
        if (await api.map.canSee(craft.x, craft.y))
            await api.pline('A strong current tears the unattended raft from its mooring.');
    }
    if (isDownstreamExit(craft.x, craft.y)) {
        const seen = await api.map.canSee(craft.x, craft.y);
        if (!await deflateRaft(api, LEVEL_3.id, craft.x, craft.y)) return;
        api.state.set('raft_sweeping', false);
        api.state.set('raft_recovery', true);
        api.state.set('raft_recovery_pending', true);
        api.state.set('recovery_beached', false);
        if (seen) await api.pline('The unattended raft floats out of sight downriver.');
        return;
    }
    for (const [x,y] of downstreamSteps(craft,liveWater(api)))
        if (await driftRaft(api, LEVEL_3.id, craft.x, craft.y, x, y)) return;
}

async function driftOccupiedRaft(api) {
    if (!flushing(api) || !isAboardAfloat(api)) return;
    const [rx, ry] = getRaft(api, LEVEL_3.id);
    if (isDownstreamExit(rx, ry)) return;
    for (const [x, y] of downstreamSteps({ x: rx, y: ry }, liveWater(api))) {
        if (await driftRaft(api, LEVEL_3.id, rx, ry, x, y)) {
            if (await seesWater(api))
                await api.pline('A strong current pulls your raft downstream.');
            if (isDownstreamExit(x, y)) {
                if (await api.transfer(LEVEL_2.id,
                    'The river gathers speed and sweeps you downstream!',
                    LEVEL_2.board.recovery_landing)) {
                    await setRaft(api, LEVEL_3.id, null);
                    api.state.set('quarry_raft', [...LEVEL_2.board.recovery_landing]);
                    api.state.set('raft_recovery', true);
                    api.state.set('raft_recovery_pending', false);
                }
            }
            return;
        }
    }
}

async function onBump(api, move) {
    if (move.level !== LEVEL_3.id) return;
    if (!isAboardAfloat(api)) return;
    // A closed gate is massive; iron bars and built walls offer no mooring;
    // bare rock is the canyon wall.
    const among = list => list.some(([x, y]) => x === move.to.x && y === move.to.y);
    if (among(board.upper_gate) || among(board.waterfall) || among(board.lower_gate)) {
        await api.pline('Your raft bumps into the massive gate.');
        return;
    }
    if (among(board.bars) || ['|', '-'].includes(terrainSymbol(api, move.to.x, move.to.y))) {
        await api.pline('There is no mooring here in the steep gorge.');
        return;
    }
    await api.pline('Your raft bumps into the canyon wall.');
}

// Over one continuous rise or fall of the water, the hero is told once: three
// turns after the water began to change, or at its last step if that comes
// sooner.  A run is the steps in one direction without the
// flow being held between.
const FLOW_NOTICE_TURNS = 3;

async function noticeFlow(api, direction, final = false) {
    if (api.state.get('dam_flow_dir') !== direction || api.state.get('dam_flow_told')) return;
    if (!final) {
        const shoreline = api.state.get('dam_shoreline') ?? board.initial_shoreline;
        if (direction === 'filling'
            ? shoreline >= board.shoreline_batches.length : shoreline <= 0) return;
        if (api.moves() - api.state.get('dam_flow_move') < FLOW_NOTICE_TURNS) return;
    }
    // The water level is told to a hero who sees water: not blind, nor in the
    // Frobozz office, the grue chamber or the halls to them.
    // Until then it is owed.
    if (!await seesWater(api)) return;
    api.state.set('dam_flow_told', true);
    await api.pline(direction === 'filling' ? 'The water rises.' : 'The water level drops.');
}

async function shorelineStep(api, direction) {
    const shoreline = api.state.get('dam_shoreline') ?? board.initial_shoreline;
    const next = direction === 'filling' ? shoreline + 1 : shoreline - 1;
    if (next < 0 || next > board.shoreline_batches.length) return;
    if (api.state.get('dam_flow_dir') !== direction) {
        api.state.set('dam_flow_dir', direction);
        api.state.set('dam_flow_move', api.moves());
        api.state.set('dam_flow_told', false);
    }
    const batch = direction === 'filling'
        ? board.shoreline_batches[next - 1] : board.shoreline_batches[shoreline - 1];
    for (const [x, y] of batch) {
        await api.map.setTerrain(x, y, direction === 'filling' ? 'moat' : 'floor');
        if (direction === 'filling' && api.state.get('dam_vista_seen') && !api.hero().blind)
            await api.map.reveal(x, y, x, y);
    }
    api.state.set('dam_shoreline', next);
    await showGates(api);
    if (next === (direction === 'filling' ? board.shoreline_batches.length : 0))
        await noticeFlow(api, direction, true);
}

// A raft paddled onto the running waterfall from the reservoir above goes
// over its edge into the water below: straight west, or
// along the falls to a row with water below.
async function fallOverWaterfall(api) {
    if (api.state.get('dam_waterfall') !== true) return;
    const { x, y } = api.hero();
    const falls = (fx, fy) => board.waterfall.some(([wx, wy]) => wx === fx && wy === fy);
    if (!falls(x, y) || !isAboardAfloat(api)) return;
    await api.pline('You fall over the edge of the waterfall!');
    const water = (wx, wy) => terrainSymbol(api, wx, wy) === '}';
    if (water(x - 1, y) && await driftRaft(api, LEVEL_3.id, x, y, x - 1, y)) return;
    for (const dy of [-1, 1])
        if (falls(x, y + dy) && water(x - 1, y + dy)
            && await driftRaft(api, LEVEL_3.id, x, y, x, y + dy)) {
            await driftRaft(api, LEVEL_3.id, x, y + dy, x - 1, y + dy);
            return;
        }
}

async function onTurn(api, event = {}) {
    if (api.hero().level !== LEVEL_3.id) return;
    await clearSweptRaft(api);
    if (api.state.get('dam_gates_blocked')) await showGates(api);
    const hero = api.hero();
    // A blind hero sees nothing through the bars; the vista waits for sight.
    if (!api.state.get('dam_vista_seen') && !hero.blind && nearBar(hero.x, hero.y)) {
        api.state.set('dam_vista_seen', true);
        await revealWater(api);
        await api.pline('Through the bars you see Flood Control Dam #3 spread out below you.');
    }
    // Every move in the unlit chamber, the grue's warning (Zork's one line).
    // The first move into the room is the two-message warning.  In the dark
    // corridor that leads to it, a move draws the one line too, unless this
    // move has already said a warning there (stepping into the corridor, or
    // before the door or into the doorway: grue_said, set by onStep).
    const said = api.state.get('grue_said');
    if (said) api.state.set('grue_said', false);
    if (GRUE_HALLWAY.has(`${hero.x},${hero.y}`)) {
        if (event.timeSpent && !said && !api.state.get('grue_attacked')
            && !await api.map.isLit(hero.x, hero.y) && api.rn2(GRUE_WARNING_ODDS) === 0)
            await api.pline(hero.blind ? GRUE_WARNING_BLIND : GRUE_WARNING);
    }
    if (!inGrueRoom(hero)) {
        if (api.state.get('grue_inside')) api.state.set('grue_inside', false);
    } else if (event.timeSpent && !await api.map.isLit(hero.x, hero.y)) {
        if (!api.state.get('grue_inside')) await warnGrue(api, hero.blind);
        else if (!api.state.get('grue_attacked') && api.rn2(GRUE_WARNING_ODDS) === 0)
            await api.pline(hero.blind ? GRUE_WARNING_BLIND : GRUE_WARNING);
        api.state.set('grue_inside', true);
    }
    if (api.state.get('dam_powered') === true && !hero.blind) await setLights(api, true);
    if (event.timeSpent) await fallOverWaterfall(api);
    if (event.timeSpent) {
        const direction = flow(api);
        if (direction !== 'held') {
            const half = 1 - (api.state.get('dam_half_tick') ?? 0);
            api.state.set('dam_half_tick', half);
            if (half === 0) await shorelineStep(api, direction);
            await noticeFlow(api, direction);
        } else api.state.set('dam_flow_dir', '');
    }
    if (isDownstreamExit(hero.x, hero.y) && isAboardAfloat(api)) {
        if (await api.transfer(LEVEL_2.id, 'The river gathers speed and sweeps you downstream!',
            LEVEL_2.board.recovery_landing)) {
            await setRaft(api, LEVEL_3.id, null);
            api.state.set('quarry_raft', [...LEVEL_2.board.recovery_landing]);
            api.state.set('raft_recovery', true);
            api.state.set('raft_recovery_pending', false);
        }
    }
    if (event.timeSpent) {
        await sweepUnattendedRaft(api);
        await driftOccupiedRaft(api);
    }
    await watchGates(api, api.hero());
    const stair = api.state.get('grue_stair');
    if (board.docks.some(([x, y]) => hero.x === x && hero.y === y)
        || (stair && hero.x === stair[0] && hero.y === stair[1]))
        api.state.set('reservoir_complete', true);
}

// The commands that step east.  At the map's east edge the native move is
// refused before any step or bump hook, so the edge is told here.
const EASTWARD = new Set(['east', 'northeast', 'southeast']
    .flatMap(dir => ['move', 'rush', 'run'].map(kind => kind + dir)));

// Aboard at the east edge, the river runs on upstream past the map.
async function onCommand(api, name) {
    if (!EASTWARD.has(name) || api.hero().level !== LEVEL_3.id) return true;
    const hero = api.hero();
    if (hero.x !== 79 || !isAboardAfloat(api)) return true;
    await api.pline('You cannot go further upstream from here.');
    return false;
}

export function installReservoir(api) {
    api.on('hero_step', move => onStep(api, move));
    api.on('monster_attack_hero', attack => onMonsterAttack(api, attack));
    api.on('monster_action', monster => onMonsterAction(api, monster));
    api.on('hero_bump', move => onBump(api, move));
    api.on('end_turn', event => onTurn(api, event));
    api.on('object_used', item => onObjectUsed(api, item));
    api.on('level_travel', () => onTravel(api));
    api.on('cmd_before', name => onCommand(api, name));
}

export const internals = Object.freeze({
    COLORS, DOWNSTREAM_EXITS, isDownstreamExit,
    setLights, showGates, gate, press, onStep, onBump, nearBar, revealWater, flow,
        fallOverWaterfall,
    downstreamSteps, authoredWater, wanderLooseRaft, onTravel, clearSweptRaft, sweepUnattendedRaft,
    driftOccupiedRaft, shorelineStep, noticeFlow, seesWater, onTurn, onObjectUsed, grueDoorway,
        onMonsterAttack, onMonsterAction,
    steer, paddleInCurrent, CONTROL_ROOM, watchGates, onCommand,
});
