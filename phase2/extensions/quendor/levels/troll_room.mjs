// Level 4's Troll Room.
// The maze's terminal exit leads west into this small dark
// room, where a rock troll with a bloody axe stands on the stair up to
// Level 5's trap door, blocking it.  A return pad leads back into the
// maze, so retreat always works.
//
// This module only stamps the room onto the Level 4 board; the maze builder
// that owns the rest of the level calls stampTrollRoom and resolves the
// return pad's logical destination (the terminal maze room) with its own
// room-ID portals.
//
// In the room's south-west corner, two squares from the stair, a coal chute
// drops to the quarry on Level 2, landing in the far north-east corner above
// the boulder crossing: a quick, one-way way out of the house and the maze, as
// Zork's coal-mine slide drops back to the White House cellar.  The sliding
// maze's step hook (sliding_maze.mjs) sends the hero down it.
import { host } from './host.mjs';

// The room's rows, x = 1..9, y = 7..13, as drawn in the specification.
export const TROLL_ROOM_ROWS = [
    '+-------+',
    '|.......|',
    '|.......|',
    '|.T...^.|',
    '|.......|',
    '|.......|',
    '+-------+',
];

export const TROLL_ROOM = {
    // Walls, with no door: the maze's terminal exit is the only way in.
    bounds: { x1: 1, y1: 7, x2: 9, y2: 13 },
    interior: { x1: 2, y1: 8, x2: 8, y2: 12 },
    lit: false,
    upStair: [3, 10],
    // The hero arrives beside the return pad, never on it.
    arrival: [6, 10],
    // A teleport pad to the logical terminal maze room; the maze resolves it.
    returnPad: { x: 7, y: 10, to: 'terminal' },
    // A visible hole; the landing is a Level 2 (quarry) square.
    chute: { x: 2, y: 12, landing: [59, 3], description: 'a sooty coal chute',
        message: 'You slide down a long sooty coal chute!' },
    troll: { id: 'rock troll', x: 3, y: 10, weapon: 'axe' },
    // Zork's troll room, spoken when the hero first enters.
    arrivalText: 'A nasty-looking troll, brandishing a bloody axe, blocks all passages out of '
        + 'the room.',
    trollDescription: 'a rock troll brandishing a bloody axe',
};

export async function stampTrollRoom(api) {
    const h = host(api), r = TROLL_ROOM;
    for (const [dy, row] of TROLL_ROOM_ROWS.entries()) {
        for (const [dx, ch] of [...row].entries()) {
            const x = r.bounds.x1 + dx, y = r.bounds.y1 + dy;
            await h.terrain(x, y, '+-'.includes(ch) ? '-' : ch === '|' ? '|' : '.');
        }
    }
    await h.lit(r.interior.x1, r.interior.y1, r.interior.x2, r.interior.y2, r.lit);
    await h.stair('up', ...r.upStair);
    await h.describe(r.returnPad.x, r.returnPad.y, 'a teleportation pad',
        { glyph: 'S_teleportation_trap', color: 'magenta' });
    await h.describe(r.chute.x, r.chute.y, r.chute.description, { glyph: 'S_hole', color: 'brown' });
    await h.monster({ id: r.troll.id, asleep: false, peaceful: false,
        inventory: async () => h.carry({ id: r.troll.weapon, buc: 'uncursed' }) },
            r.troll.x, r.troll.y);
}
