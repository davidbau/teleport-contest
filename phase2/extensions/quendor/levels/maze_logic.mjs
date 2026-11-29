// Pure logical topology and checkerboard matchings for the twelve-room maze.
// Coordinates remain in sliding_maze.mjs; every edge names a stable room id.

export const CORNERS = Object.freeze(['nw', 'ne', 'sw', 'se']);
export const COLUMNS = 6, ROWS = 4;

// Where a room's four teleport pads lie, and where one lands the hero, as
// offsets from the room's top left corner.
export const PAD = Object.freeze({ nw:[1,1], ne:[7,1], sw:[1,3], se:[7,3] });
export const ARRIVAL = Object.freeze({ nw:[2,1], ne:[6,1], sw:[2,3], se:[6,3] });

// A trap in the NE corner of a room should land in the SW corner of a room
// that lies up and to the right, so that the two pads are close: rooms are
// only ever diagonal neighbours, and these are the corners that face.  A corner
// that shares a side (NE with SE or NW) is next best; the same corner is worst.
export const OPPOSITE = Object.freeze({ nw:'se', ne:'sw', sw:'ne', se:'nw' });
const facing = (a, b) => (a === b ? 2 : OPPOSITE[a] === b ? 0 : 1);

// A shuffle is drawn from this many of the cheapest-hopping candidates.
export const SHUFFLE_CANDIDATES = 5;
// A hop counts as at most this many squares squared, so one far room does not decide a shuffle.
const HOP_CAP = 400;

export function rectangles() {
    return Array.from({ length:COLUMNS * ROWS }, (_, index) => ({
        x:12 + (index % COLUMNS) * 9,
        y:Math.floor(index / COLUMNS) * 5,
        width:9, height:5,
    }));
}

export function initialCells() {
    return Array.from({ length:COLUMNS * ROWS }, (_, index) => index + 1)
        .filter(cell => {
            const index = cell - 1;
            return (Math.floor(index / COLUMNS) + index % COLUMNS) % 2 === 0;
        });
}

function shuffle(api, values) {
    for (let i = values.length - 1; i > 0; i--) {
        const j = api.rn2(i + 1);
        [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
}

export function buildGraph(api) {
    const ids = shuffle(api, Array.from({ length:12 }, (_, index) => `room-${index + 1}`));
    const sizes = [3, 1, 1, 1, 1, 2, 3], layers = [], depth = {}, rooms = {};
    let cursor = 0;
    for (const [index, size] of sizes.entries()) {
        const layer = ids.slice(cursor, cursor + size); cursor += size;
        layers.push(layer);
        for (const id of layer) depth[id] = index + 1;
    }
    const free = {}, edges = {};
    for (const id of ids) {
        free[id] = shuffle(api, [...CORNERS]);
        edges[id] = {};
    }
    const take = id => free[id].pop();
    const drop = (id, corner) => free[id].splice(free[id].indexOf(corner), 1);
    // Link two rooms by the best-facing pair of corners they still have free:
    // opposite corners (a NE trap into a SW corner), else corners that share a
    // side, else the same corner; one draw among the pairs of the best kind.
    const pair = (a, b) => {
        const best = [[], [], []];
        for (const ac of free[a]) for (const bc of free[b]) best[facing(ac, bc)].push([ac, bc]);
        const choices = best.find(list => list.length);
        const [ac, bc] = choices[api.rn2(choices.length)];
        drop(a, ac); drop(b, bc);
        edges[a][ac] = { room:b, corner:bc };
        edges[b][bc] = { room:a, corner:ac };
    };
    const [a1, a2, a3] = layers[0], [b] = layers[1], [c] = layers[2],
        [d] = layers[3], [e] = layers[4], [f1, f2] = layers[5],
        [g1, g2, g3] = layers[6];
    for (const [a, z] of [
        [a1,a3], [a2,a1], [a2,a3], [a1,b], [a2,b], [a3,b], [b,c],
        [c,d], [c,d], [d,e], [d,e], [e,f1], [e,f2], [f1,g3], [f1,g2],
        [f1,g1], [f2,g2], [f2,g3], [g1,g3], [g1,g2], [g2,g3],
    ]) pair(a, z);
    // Two one-way pads point back up the chain; they land in the facing corner.
    for (const [from, to] of [[c, b], [f2, e]]) {
        const corner = take(from);
        edges[from][corner] = { room:to, corner:OPPOSITE[corner] };
    }
    const entries = [a1, a2, a3].map((id, index) => {
        const corner = take(id);
        edges[id][corner] = { lair:index + 1, arrival:'east' };
        return { room:id, corner };
    });
    const terminalCorner = take(g1);
    edges[g1][terminalCorner] = { troll:true, arrival:'west' };
    for (const id of ids) rooms[id] = { id, depth:depth[id], exits:edges[id] };
    return { entries, terminal:{ room:g1, corner:terminalCorner },
        rooms:ids.map(id => rooms[id]), trophy_depth:8 };
}

const BLACK = initialCells();
const WHITE_INDEX = Object.fromEntries(Array.from({ length:COLUMNS * ROWS },
    (_, index) => index + 1)
    .filter(cell => !BLACK.includes(cell)).map((cell, index) => [cell, index]));
const NEIGHBORS = BLACK.map(cell => {
    const index = cell - 1, row = Math.floor(index / COLUMNS), column = index % COLUMNS;
    return [[row - 1, column], [row, column - 1], [row, column + 1], [row + 1, column]]
        .filter(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLUMNS)
        .map(([r, c]) => r * COLUMNS + c + 1);
});

function completionCount(index, mask, memo) {
    if (index >= BLACK.length) return 1;
    const key = `${index}:${mask}`;
    if (memo.has(key)) return memo.get(key);
    let result = 0;
    for (const target of NEIGHBORS[index]) {
        const bit = 2 ** WHITE_INDEX[target];
        if (!(mask & bit)) result += completionCount(index + 1, mask | bit, memo);
    }
    memo.set(key, result);
    return result;
}

export function matchingAt(rank, memo = new Map()) {
    const order = Array.from({ length:COLUMNS * ROWS }, (_, index) => index + 1);
    let mask = 0;
    for (const [index, source] of BLACK.entries()) {
        let chosen;
        for (const target of NEIGHBORS[index]) {
            const bit = 2 ** WHITE_INDEX[target];
            if (mask & bit) continue;
            const count = completionCount(index + 1, mask | bit, memo);
            if (rank > count) rank -= count;
            else { chosen = target; mask |= bit; break; }
        }
        if (!chosen) throw new RangeError('invalid Quendor maze matching rank');
        [order[source - 1], order[chosen - 1]] = [chosen, source];
    }
    return order;
}

const MATCHINGS = [];
function allMatchings() {
    if (!MATCHINGS.length) {
        const memo = new Map();
        for (let rank = 1; rank <= 281; rank++) MATCHINGS.push(matchingAt(rank, memo));
    }
    return MATCHINGS;
}

// How far the stepped-on room's own teleports would hop if the rooms were
// moved by `order`: each pad to the pad it lands on, as squared distances
// (integers, so the ranking is exact), summed.  The corners that face
// each other sit about four squares apart when the two rooms are diagonal
// neighbours, which is the closest two rooms can be.
export function hopCost(maze, roomId) {
    const rooms = Object.fromEntries(maze.rooms.map(room => [room.id, room])), here = rooms[roomId],
        rects = rectangles();
    const hops = Object.entries(here.exits).filter(([, to]) => to.room);
    return order => {
        const home = rects[order[here.cell - 1] - 1];
        let total = 0;
        for (const [corner, to] of hops) {
            const there = rects[order[rooms[to.room].cell - 1] - 1];
            const dx = home.x + PAD[corner][0] - (there.x + ARRIVAL[to.corner][0]);
            const dy = home.y + PAD[corner][1] - (there.y + ARRIVAL[to.corner][1]);
            total += Math.min(dx * dx + dy * dy, HOP_CAP);
        }
        return total;
    };
}

// The next shuffle: one of the SHUFFLE_CANDIDATES matchings whose hops are
// shortest (never the one just made), drawn uniformly with one random draw.
export function chooseMatching(api, previous = null, cost = () => 0) {
    const matchings = allMatchings(), candidates = [];
    for (let index = 1; index <= 281; index++)
        if (index !== previous) candidates.push({ index, cost:cost(matchings[index - 1]) });
    candidates.sort((x, y) => x.cost - y.cost || x.index - y.index);
    const { index } = candidates[api.rn2(Math.min(SHUFFLE_CANDIDATES, candidates.length))];
    return { index, order:matchings[index - 1] };
}
