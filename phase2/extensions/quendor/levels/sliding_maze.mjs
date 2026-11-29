import { packedEggOid } from './egg_identity.mjs';
// Level 4's fixed physical geometry.  Logical portal wiring and simultaneous
// room shuffles are separate turn mechanics; this builder establishes the
// twelve movable room units, thief's lair, closets and Troll Room exactly once.
import { host } from './host.mjs';
import { stampTrollRoom, TROLL_ROOM } from './troll_room.mjs';
import { ARRIVAL, buildGraph, chooseMatching, hopCost, initialCells, PAD,
    rectangles } from './maze_logic.mjs';
import { ownMonsterAt } from './map_read.mjs';
import { LEVEL_2 } from './boards_1_3.mjs';

export const ROOM_ROWS = Object.freeze([
    '+-------+',
    '|^...|.^|',
    '|..|^|..|',
    '|^.|...^|',
    '+-------+',
]);

// Ordinary floor excluding the four portal landing squares, in row order.
const MONSTER_SPOTS = [[3,1], [4,1], [1,2], [2,2], [6,2], [7,2], [4,3], [5,3]];

export const MAZE_ROOMS = Object.freeze(Array.from({ length:4 }, (_, row) =>
    Array.from({ length:6 }, (_, column) => ({ row, column }))
        .filter(({ row:r, column:c }) => (r + c) % 2 === 0)
        .map(({ row:r, column:c }) => Object.freeze({
            id:`room-${r * 3 + Math.floor(c / 2) + 1}`,
            x:12 + 9 * c, y:5 * r,
        }))).flat());

// One hallmark line per room, announced when that room's center is entered
// and before the rooms begin to move.  A hero who teleports into a room is
// told they materialize in a maze of twisty little passages, all alike.
export const SHUFFLE_MESSAGES = Object.freeze([
    "The rooms all move around a little differently.",
    "The rooms all around move a little differently.",
    "All a little differently, the rooms move around.",
    "All around, the rooms move a little differently.",
    "The rooms all differ a little, moving around.",
    "The little rooms all move around differently.",
    "All the different little rooms move around.",
    "All around, the little rooms move differently.",
    "Differently, the rooms all move around a little.",
    "All the rooms move around differently, a little.",
    "The little rooms all around move differently.",
    "Moving around, all the little rooms differ.",
]);
// The rooms' slide when they shuffle: five frames, easing in and out, each
// frame's share of the way (permuteRectangles animationWeights).  A room
// moving a cell east or west (9 columns) advances 1, 2, 3, 2 and 1 columns;
// one moving north or south (5 rows), a row a frame.
export const SHUFFLE_FRAMES = Object.freeze([1, 2, 3, 2, 1]);
export const ARRIVAL_MESSAGE = "You materialize in a maze of twisty little passages, all alike.";

// What the masked stranger comes with, wherever he is made (the lair's builder and thief.mjs
// summonThief): a stiletto, his bag of holding and his mask (a blindfold) are his own gear; the
// rest is his haul, which goes into the bag with whatever he takes (stowLoot): the lock pick that
// opened the egg, forty-five gold and three gems (the canary eats a coin or a gem), a Rogue's
// potion of sickness, an apple (a Rogue has no food, and he is lean and hungry) and a scroll of
// gold detection (a thief finds loot; a nymph's potion of object detection is hers).
export const THIEF_GEAR = Object.freeze([
    Object.freeze({ id:'stiletto', spe:2, buc:'uncursed' }),
    Object.freeze({ id:'bag of holding', buc:'uncursed' }),
    Object.freeze({ id:'blindfold', buc:'uncursed' }),
    Object.freeze({ id:'lock pick', buc:'uncursed' }),
    Object.freeze({ id:'gold piece', quantity:45 }),
    Object.freeze({ id:'jade', buc:'uncursed' }),
    Object.freeze({ id:'amber', buc:'uncursed' }),
    Object.freeze({ id:'citrine', buc:'uncursed' }),
    Object.freeze({ id:'potion of sickness', buc:'uncursed' }),
    Object.freeze({ id:'apple', buc:'uncursed' }),
    Object.freeze({ id:'scroll of gold detection', buc:'uncursed' }),
]);

export const THIEF_LAIR = Object.freeze({
    bounds:{ x1:72, y1:7, x2:79, y2:13 },
    interior:{ x1:73, y1:8, x2:78, y2:12 },
    downStair:[78, 10], arrival:[77, 10], workbench:[75, 12],
    closets:Object.freeze([8, 10, 12].map(y => Object.freeze({ trap:[70, y], corridor:[71, y],
        door:[72, y] }))),
});


function point(room, corner, offsets) {
    const [dx, dy] = offsets[corner];
    return [room.x + dx, room.y + dy];
}

function destination(edge, byId) {
    if (edge.troll) return [...TROLL_ROOM.arrival];
    if (edge.lair) return [...THIEF_LAIR.closets[edge.lair - 1].corridor];
    return point(byId[edge.room], edge.corner, ARRIVAL);
}

async function stampRoom(h, room, supply) {
    for (const [dy, row] of ROOM_ROWS.entries()) for (const [dx, ch] of [...row].entries()) {
        const x = room.x + dx, y = room.y + dy;
        await h.terrain(x, y, '+-'.includes(ch) ? '-' : ch === '|' ? '|' : '.');
        if (ch === '^') {
            if (dx === 4 && dy === 2) {
                await h.describe(x, y, 'a center control', { glyph: '^' });
                await h.object(supply, x, y);
            } else {
                await h.describe(x, y, 'a teleportation pad',
                    { glyph: 'S_teleportation_trap', color: 'magenta' });
            }
        }
    }
    await h.lit(room.x + 1, room.y + 1, room.x + 7, room.y + 3, true);
}

export async function buildSlidingMaze(api) {
    const h = host(api), lair = THIEF_LAIR;
    const graph = buildGraph(api), cells = initialCells(), rects = rectangles();
    graph.rooms.forEach((room, index) => { room.cell = cells[index]; });
    const byId = Object.fromEntries(graph.rooms.map(room => [room.id, rects[room.cell - 1]]));
    await api.des.level_init({ style:'solidfill', fg:' ' });
    // No digging down out of the maze to the dam below.
    await h.flags('mazelevel', 'noflip', 'hardfloor');
    await h.map(Array.from({ length:21 }, () => ' '.repeat(79)));
    // Every room starts with one supply on its center control: a random food
    // item, or now and then a fruit juice.
    for (const logical of graph.rooms) {
        const supply = api.rn2(10) === 0 ? { id:'fruit juice' } : { class:'%' };
        const room = byId[logical.id];
        await stampRoom(h, room, supply);
        if (api.rn2(3) === 0) {
            const [dx, dy] = MONSTER_SPOTS[api.rn2(MONSTER_SPOTS.length)];
            await h.monster({ group:false }, room.x + dx, room.y + dy);
        }
    }
    for (let y = lair.bounds.y1; y <= lair.bounds.y2; y++)
        for (let x = lair.bounds.x1; x <= lair.bounds.x2; x++) {
            const edge = y === lair.bounds.y1 || y === lair.bounds.y2
                || x === lair.bounds.x1 || x === lair.bounds.x2;
            await h.terrain(x, y, edge ? (x === lair.bounds.x1
                || x === lair.bounds.x2 ? '|' : '-') : '.');
        }
    await h.lit(lair.interior.x1, lair.interior.y1, lair.interior.x2, lair.interior.y2, true);
    for (const closet of lair.closets) {
        await h.terrain(...closet.corridor, '#');
        await h.terrain(...closet.trap, '.');
        await h.door('secret', ...closet.door);
        await h.describe(...closet.trap, 'a teleportation pad',
            { glyph: 'S_teleportation_trap', color: 'magenta' });
        await h.lit(...closet.trap, ...closet.corridor, false);
    }
    await h.stair('down', ...lair.downStair);
    await h.arrivalRegion(...lair.arrival);
    const terminal = graph.terminal;
    await stampTrollRoom(api);
    await h.nonDiggable();
    // No matching yet: last_matching is absent until the first shuffle.
    api.state.set('maze', { ...graph, shuffles:0 });
    api.state.set('maze_pending_shuffle', null);
    api.state.set('maze_revealed', false);
    api.state.set('troll_room_seen', false);
    api.state.set('maze_room_positions', Object.fromEntries(graph.rooms.map(room =>
        [room.id, { x:byId[room.id].x, y:byId[room.id].y }])));
    api.state.set('maze_terminal_room', terminal.room);
    api.state.set('troll_room_arrival', [...TROLL_ROOM.arrival]);
    api.state.set('thief_closet', api.rn2(THIEF_LAIR.closets.length) + 1);
    // A pirate already on another level or in transit owns this encounter.
    // A defeated pirate leaves an empty lair.
    const stage = api.state.get('thief_stage');
    if (api.state.get('thief_mid') || stage === 'defeated') return;
    // An egg abandoned elsewhere has been sent to his lair (thief.mjs claimDroppedEgg): it arrives
    // with the hero, and he is made at his bench to take it (deliverSentEgg).  No pirate is absent,
    // and none courts.
    if (api.state.get('egg_home') === 'sent') return;
    if (packedEggOid(api) !== null) {
        // The hero comes to his lair with the egg before he has come for it: he is there,
        // peaceful, and courts her as he does anywhere (levels/thief.mjs courtStep).
        await h.monster({ id:'quendor:dread_pirate', peaceful:true,
            asleep:false, inventory:async () => {
                for (const item of THIEF_GEAR) await h.carry({ ...item });
            } }, ...THIEF_LAIR.workbench);
        api.state.set('thief_mid', ownMonsterAt(api, ...THIEF_LAIR.workbench)?.mid ?? null);
        api.state.set('thief_stage', 'watching');
        api.state.set('thief_watch_turns', 0);
        api.state.set('thief_gone_turns', 0);
        api.state.set('thief_pack_noticed', false);
        api.state.set('thief_comments', 0);
        api.state.set('thief_steal_at', api.moves() + 10 + api.rn2(16));
    } else if (stage !== 'armed') {
        // An egg left armed on another level still has him coming for it,
        // and a thief already after a dropped egg goes on looking for it.
        api.state.set('thief_mid', null);
        api.state.set('thief_stage', 'absent');
    }
}

function roomAt(maze, x, y) {
    const rects = rectangles();
    return maze.rooms.find(room => {
        const rect = rects[room.cell - 1];
        return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
    });
}

function padTarget(maze, x, y) {
    const rects = rectangles();
    const byId = Object.fromEntries(maze.rooms.map(room => [room.id, rects[room.cell - 1]]));
    const room = roomAt(maze, x, y);
    if (room) {
        const rect = rects[room.cell - 1];
        for (const [corner, offset] of Object.entries(PAD)) {
            if (x === rect.x + offset[0] && y === rect.y + offset[1])
                return destination(room.exits[corner], byId);
        }
    }
    for (const [index, closet] of THIEF_LAIR.closets.entries()) {
        if (x === closet.trap[0] && y === closet.trap[1]) {
            const entry = maze.entries[index];
            return point(byId[entry.room], entry.corner, ARRIVAL);
        }
    }
    if (x === TROLL_ROOM.returnPad.x && y === TROLL_ROOM.returnPad.y) {
        const terminal = maze.terminal;
        return point(byId[terminal.room], terminal.corner, ARRIVAL);
    }
    return null;
}

async function teleportNear(api, x, y) {
    for (let r = 0; r < 80; r++)
        for (let ty = y - r; ty <= y + r; ty++)
            for (let tx = x - r; tx <= x + r; tx++)
                if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) === r && tx >= 1 && tx < 80
                    && ty >= 0 && ty < 21
                    && await api.teleport(tx, ty)) return true;
    return false;
}

async function onStep(api, move) {
    if (move.level !== 'twisty-maze') return true;
    const chute = TROLL_ROOM.chute;
    if (move.to.x === chute.x && move.to.y === chute.y) {
        await api.transfer(LEVEL_2.id, chute.message, [...chute.landing]);
        return true;
    }
    const maze = api.state.get('maze');
    const target = padTarget(maze, move.to.x, move.to.y);
    if (target) {
        if (!await teleportNear(api, target[0], target[1])) return false;
        const hero = api.hero(), landed = roomAt(maze, hero.x, hero.y);
        api.state.set('maze_hero_room', landed?.id ?? null);
        if (landed) await api.pline(ARRIVAL_MESSAGE);
        return true;
    }
    const room = roomAt(maze, move.to.x, move.to.y);
    if (!room) return true;
    const rect = rectangles()[room.cell - 1];
    if (move.to.x === rect.x + 4 && move.to.y === rect.y + 2)
        api.state.set('maze_pending_shuffle', room.id);
    return true;
}

async function revealMaze(api, maze) {
    if (api.state.get('maze_revealed')) return;
    const hero = api.hero();
    if (hero.blind) return;     // a blind hero maps nothing; the maze waits for sight
    if (!roomAt(maze, hero.x, hero.y)) return;
    const rects = rectangles();
    for (const room of maze.rooms) {
        const rect = rects[room.cell - 1];
        await api.map.reveal(rect.x, rect.y, rect.x + rect.width - 1, rect.y + rect.height - 1);
    }
    api.state.set('maze_revealed', true);
}

async function onTurn(api) {
    if (api.hero().level !== 'twisty-maze') return;
    const hero = api.hero(), troll = TROLL_ROOM.bounds;
    const inRoom = roomAt(api.state.get('maze'), hero.x, hero.y)?.id ?? null;
    if (inRoom !== (api.state.get('maze_hero_room') ?? null)) {
        api.state.set('maze_hero_room', inRoom);
        if (inRoom) await api.pline(ARRIVAL_MESSAGE);
    }
    if (hero.x >= troll.x1 && hero.x <= troll.x2 && hero.y >= troll.y1 && hero.y <= troll.y2
        && !api.state.get('troll_room_seen')) {
        api.state.set('troll_room_seen', true);
        api.state.set('maze_complete', true);
        await api.pline(TROLL_ROOM.arrivalText);
    }
    const maze = api.state.get('maze');
    await revealMaze(api, maze);
    const pending = api.state.get('maze_pending_shuffle');
    if (!pending) return;
    api.state.set('maze_pending_shuffle', null);
    const chosen = chooseMatching(api, maze.last_matching, hopCost(maze, pending));
    // The room's own line comes first, then the five eased frames shift the
    // rooms across their shuffle permutation.
    await api.pline(SHUFFLE_MESSAGES[Number(pending.slice('room-'.length)) - 1]);
    const moved = await api.map.permuteRectangles(rectangles(), chosen.order,
        { animationWeights:SHUFFLE_FRAMES });
    if (!moved.ok) {
        await api.pline('The maze groans, but the rooms do not move.');
        return;
    }
    for (const room of maze.rooms) room.cell = chosen.order[room.cell - 1];
    maze.last_matching = chosen.index;
    maze.shuffles++;
    api.state.set('maze', maze);
    const rects = rectangles();
    api.state.set('maze_room_positions', Object.fromEntries(maze.rooms.map(room => {
        const rect = rects[room.cell - 1];
        return [room.id, { x:rect.x, y:rect.y }];
    })));
}

export function installSlidingMaze(api) {
    api.on('hero_step', move => onStep(api, move));
    api.on('end_turn', () => onTurn(api));
}

export const internals = Object.freeze({ stampRoom, point, destination, roomAt, padTarget,
    revealMaze, onStep, onTurn });
