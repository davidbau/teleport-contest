// Shared construction for the three lower Quendor levels.  Geometry comes
// only from boards.mjs, generated from the authoritative specification.  This
// file owns declarative level construction; turn mechanics live in separate
// event units and never mutate these source records.
import { BOARDS } from './boards.mjs';
import { FRAME, HALLS } from './halls.mjs';
import { host } from './host.mjs';

const BOARD = Object.freeze(Object.fromEntries(BOARDS.map(board => [board.number, board])));

export const LEVEL_1 = Object.freeze({ id:'colossal-cave', board:BOARD[1] });
export const LEVEL_2 = Object.freeze({ id:'quarry', board:BOARD[2] });
export const LEVEL_3 = Object.freeze({ id:'flood-dam-3', board:BOARD[3] });

async function common(api, board, upStairs = board.up_stairs) {
    const h = host(api);
    await api.des.level_init({ style:'solidfill', fg:' ' });
    // Only the quarry, with its boulder hall and holes, follows Sokoban's boulder rules.
    const flags = board.number === 2
        ? ['mazelevel', 'noflip', 'noteleport', 'sokoban']
        : ['mazelevel', 'noflip', 'hardfloor', 'noteleport'];
    await h.flags(...flags);
    // The Mirror Box's groove is floor drawn as a track ('#'), not corridor:
    // NetHack shows a wall only from a side that is not rock or corridor
    // (display.c set_wall/check_pos), so a corridor groove hid the box's
    // secret door from the hall.
    const groove = [];
    const rows = board.map.split('\n').map((row, y) => board.number !== 1 ? row
        : [...row].map((ch, index) => { if (ch !== '#') return ch; groove.push([index + 1,
            y]); return '.'; }).join(''));
    await h.map(rows);
    for (const [x, y] of groove) await h.describe(x, y, 'a worn groove in the floor',
        { glyph:'S_corr' });
    await h.litArea(1, 0, 79, 20);
    if (board.number === 3) {
        const d = board.grue_dark_region;
        // The grue chamber is an ordinary unlit room: pitch black but for
        // the squares beside the hero and any light brought in.
        await h.lit(d.x1, d.y1, d.x2, d.y2, false);
    }
    if (board.number === 2 || board.number === 3) {
        const corridors = [];
        for (const [y, row] of board.map.split('\n').entries())
            for (const [index, ch] of [...row].entries())
                if (ch === '#') corridors.push([index + 1, y]);
        // The grue room's door is as dark as the room and the corridor it joins.
        if (board.number === 3) corridors.push([...board.grue_doorway]);
        await h.litSquares(corridors, false);
    }
    await h.nonDiggable();
    if (board.number === 1) await h.branch(...board.down);
    else {
        for (const pos of board.down_stairs) await h.stair('down', ...pos);
        for (const pos of board.down_ladders) await h.ladder('down', ...pos);
    }
    for (const pos of upStairs) await h.stair('up', ...pos);
    for (const pos of board.up_ladders) await h.ladder('up', ...pos);
    if (board.number === 1) {
        await h.arrivalRegion(board.down[0] + 1, board.down[1], 'up');
        await h.arrivalRegion(board.up[0] - 1, board.up[1], 'down');
    } else await h.arrivalRegion(board.down[0] + 1, board.down[1]);
    for (const pos of board.doors) await h.door('closed', ...pos);
    for (const pos of board.secret_doors) await h.door('secret', ...pos);
    for (const pos of board.boulders) await h.object({ id:'boulder' }, ...pos);
    for (const pos of board.holes) await h.trap('hole', ...pos);
    return h;
}

export async function buildMirrorBox(api) {
    const board = BOARD[1], h = await common(api, board);
    await h.noSpawn(board.groove.x, board.groove.y,
        board.groove.x + board.groove.width * board.groove.slots - 1,
        board.groove.y + board.groove.height - 1);
    await h.noSpawn(board.guard_bay.x, board.guard_bay.y,
        board.guard_bay.x + board.guard_bay.width - 1,
            board.guard_bay.y + board.guard_bay.height - 1);
    const center = board.groove.y + Math.floor(board.groove.height / 2);
    await h.door('secret', board.groove.x, center);
    await h.door('secret', board.groove.x + board.groove.width - 1, center);
    for (const pos of [board.west_panel, board.east_panel, ...board.mirror_controls]) {
        await h.describe(...pos, 'a long lever', { glyph: '^' });
    }
    await h.object({ id:'quendor:visitor_guide', buc:'uncursed' }, board.down[0],
        board.down[1] - 1);
    api.state.set('mirror_a', 4);
    api.state.set('mirror_b', api.rn2(4) + 1);
    // The four corner levers' roles are shuffled per game, so only
    // experiment shows which lever does what.
    const roles = ['back', 'forward', 'clockwise', 'counterclockwise'];
    for (let i = roles.length - 1; i > 0; i--) {
        const j = api.rn2(i + 1);
        [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    api.state.set('lever_roles', roles);
    api.state.set('box_slot', 1);
    api.state.set('box_passed', false);
    api.state.set('box_last', null);
    api.state.set('mirror_targets', []);
    for (const pos of board.giants)
        await h.monster({ id:'quendor:stone_guardian', peaceful:false, asleep:false }, ...pos);
    await h.monster({ id:'cave spider', asleep:false }, 18, 9);
    await h.monster({ id:'cave spider', asleep:false }, 35, 17);
    await h.monster({ id:'giant bat', asleep:false }, 72, 4);
    await h.monster({ group:false }, 47, 5);
}

export async function buildQuarry(api) {
    const board = BOARD[2], h = await common(api, board);
    await h.noSpawn(board.holes[0][0], board.holes[0][1],
        board.holes.at(-1)[0], board.holes.at(-1)[1]);
    await h.describe(...board.golden_tree, 'a tree with low branches and golden foliage',
        { glyph:'S_tree', color:'yellow' });
    for (const pos of board.food_spots) await h.object({ class:'%' }, ...pos);
    await h.object({ id:'tin', montype:'spinach', buc:'uncursed' }, 4, 2);
    // Two or three of the quarry's boulders hide a random food or magic item.
    // An object placed on a boulder's square goes under the boulder
    // (place_object), so the boulder stays on top of the pile.
    const caches = 2 + api.rn2(2);
    const cacheOrder = board.boulders.map((_, index) => index);
    for (let i = cacheOrder.length - 1; i > 0; i--) {
        const j = api.rn2(i + 1);
        [cacheOrder[i], cacheOrder[j]] = [cacheOrder[j], cacheOrder[i]];
    }
    for (let i = 0; i < caches; i++) {
        const roll = api.rn2(8);
        await h.object({ class: roll < 4 ? '%' : '!?=/'[roll - 4] },
            ...board.boulders[cacheOrder[i]]);
    }
    const boulderWildlife = ['cave spider', 'rothe', api.rn2(2) ? 'brown mold' : 'shrieker'];
    const clearingWildlife = [api.rn2(2) ? 'fox' : 'jackal', api.rn2(2) ? 'gecko' : 'newt',
        'giant ant'];
    for (const [spots, species, asleep] of [
        [board.quarry_monsters_north, boulderWildlife, false],
        [board.quarry_monsters_south, clearingWildlife, true],
    ]) {
        const order = spots.map((_, index) => index);
        for (let i = order.length - 1; i > 0; i--) {
            const j = api.rn2(i + 1);
            [order[i], order[j]] = [order[j], order[i]];
        }
        for (let i = 0; i < Math.min(3, order.length); i++) {
            await h.monster({
                id: species[i], group:false, asleep, waiting:asleep,
            }, ...spots[order[i]]);
        }
    }
    const pick = api.rn2(HALLS.length), hall = HALLS[pick];
    let roomRow = 0;
    const rows = FRAME.map(row => {
        if (!row.includes('r')) return row;
        let column = 0;
        const fill = hall.rows[roomRow++];
        return [...row].map(ch => ch === 'r' ? fill[column++] : ch).join('');
    });
    const [ox, oy] = board.puzzle_origin;
    await h.noSpawn(ox + 2, oy + 1, ox + 18, oy + 1);
    const at = (x, y) => rows[y]?.[x] ?? '#';
    for (const [dy, row] of rows.entries()) for (const [dx, ch] of [...row].entries()) {
        const x = ox + dx, y = oy + dy;
        if (ch === '#') {
            let open = false;
            for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++)
                if (at(dx + xx, dy + yy) !== '#') open = true;
            await h.terrain(x, y, open ? '-' : ' ');
        } else if (ch === 'Y') await h.terrain(x, y, 'T');
        else if (ch !== '<') await h.terrain(x, y, '.');
    }
    const starts = [], ids = [], holes = [];
    for (const [dy, row] of rows.entries()) for (const [dx, ch] of [...row].entries()) {
        const x = ox + dx, y = oy + dy;
        if (ch === '0') {
            const block = await h.object({ id:'boulder' }, x, y);
            starts.push({ x, y }); ids.push(block.oid);
        } else if (ch === '^') {
            holes.push({ x, y }); await h.trap('hole', x, y);
        } else if (ch === '@') await h.door('closed', x, y);
        else if (ch === 'T') await h.trap('rolling boulder', x, y, { seen:false });
        // The door at the east end of the hole lane, into the room with the up stairs, starts
        // closed.
        else if (ch === '+') await h.door('closed', x, y);
    }
    await h.nonDiggable();
    api.state.set('imperial_puzzle_variant', pick + 1);
    api.state.set('hall_starts', starts);
    api.state.set('hall_boulders', ids);
    api.state.set('hall_holes', holes);
    api.state.set('puzzle_hall_mapped', false);
    api.state.set('hall_door_closed', true);
    api.state.set('quarry_tree_noticed', false);
    api.state.set('quarry_tree_armed', false);
    api.state.set('quarry_tree_hint', 0);
    api.state.set('quarry_egg_dropped', false);
}

export async function buildReservoir(api) {
    const board = BOARD[3];
    const stair = board.grue_stair_candidates[api.rn2(board.grue_stair_candidates.length)];
    api.state.set('grue_stair', stair);
    // The grue starts, and stays, within board.grue_leash king moves of the
    // up stair, and never in or beside the doorway.
    const [doorX, doorY] = board.grue_doorway, near = [], dark = board.grue_dark_region;
    for (let y = dark.y1; y <= dark.y2; y++)
        for (let x = dark.x1; x <= dark.x2; x++)
            if (Math.max(Math.abs(x - stair[0]), Math.abs(y - stair[1])) <= board.grue_leash
                && (x !== stair[0] || y !== stair[1])
                && Math.max(Math.abs(x - doorX), Math.abs(y - doorY)) > 1)
                near.push([x, y]);
    const home = near[api.rn2(near.length)];
    api.state.set('grue_home', home);
    const h = await common(api, board, [stair]);
    const colors = ['yellow', 'blue', 'brown', 'green', 'purple', 'red'];
    for (let i = colors.length - 1; i > 0; i--) {
        const j = api.rn2(i + 1);
        [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    for (const [i, pos] of board.buttons.entries()) {
        api.state.set(`dam_button_${i + 1}`, colors[i]);
        await h.describe(...pos, 'a button', { glyph: '^' });
    }
    const airFixture = api.rn2(board.fixtures.length) + 1;
    api.state.set('dam_air_fixture', airFixture);
    for (const [index, pos] of board.fixtures.entries()) {
        if (index + 1 === airFixture) {
            // The glyph and farlook description come from the semantic overlay;
            // keep ordinary fountain terrain from announcing water underneath it.
            await h.terrain(...pos, '.');
            await h.describe(...pos, 'a dry fountain hissing with compressed air',
                { glyph:'S_fountain', color:'gray' });
        } else {
            await h.feature('fountain', ...pos);
        }
    }
    api.state.set('dam_powered', false);
    api.state.set('dam_upper_gate', 'closed');
    api.state.set('dam_lower_gate', 'closed');
    api.state.set('dam_waterfall', false);
    api.state.set('dam_shoreline', board.initial_shoreline);
    api.state.set('dam_half_tick', 0);
    api.state.set('dam_flow_dir', '');
    api.state.set('dam_flow_move', 0);
    api.state.set('dam_flow_told', false);
    api.state.set('dam_vista_seen', false);
    for (const pos of [...board.upper_gate, ...board.waterfall, ...board.lower_gate])
        await h.terrain(...pos, '|');
    for (const [index, batch] of board.shoreline_batches.entries())
        for (const pos of batch) await h.terrain(...pos,
            index < board.initial_shoreline ? '}' : '.');
    await h.object({ id:'quendor:folded_raft', buc:'uncursed' }, ...board.raft_cache);
    for (const pos of board.kelp_beds) await h.object({ id:'kelp frond' }, ...pos);
    // Unlocked and untrapped: forcing it open would break the oil.
    await h.object({ id:'large box', locked:false, trapped:false, contents:async () => {
        await h.carry({ id:'rubber hose', buc:'uncursed' });
        await h.carry({ id:'oil', buc:'uncursed' });
        await h.carry({ id:'towel', buc:'uncursed' });
    } }, ...board.hose_box);
    await h.engraving(...board.office_sign, 'FROBOZZ MAGIC CAVE COMPANY', 'burn');
    await h.monster({ id:'quendor:grue', asleep:false, peaceful:false, invisible:true }, ...home);
    await h.monster({ id:'baby crocodile', asleep:false }, 45, 15);
    await h.monster({ id:'garter snake', asleep:false }, 42, 10);
    await h.monster({ id:'garter snake', asleep:false }, 32, 7);
    await h.monster({ group:false }, 37, 10);
    await h.monster({ group:false }, 40, 19);
}

export const internals = Object.freeze({ BOARD, common });
