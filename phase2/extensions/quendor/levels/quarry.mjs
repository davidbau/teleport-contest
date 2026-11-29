// Imperial Quarry discovery and completion policy.  Native Sokoban owns
// boulder movement and hole filling; this unit owns what the player learns
// and the semantic chapter result.

import { LEVEL_2 } from './boards_1_3.mjs';
import { FRAME } from './halls.mjs';
import { terrainSymbol } from './map_read.mjs';
import { driftRaft, getRaft, inflateRaft, isAboardAfloat } from './raft.mjs';

const board = LEVEL_2.board;
const TREE_SEEN = 'Here stands a tall tree with low branches and golden foliage.';
const TREE_FELT = 'You feel here a tree with low branches.';
const HINTS = Object.freeze([
    'Something glitters among the golden leaves.',
    'A jeweled glint catches your eye high in the branches.',
    'For a moment, something in the tree flashes like a gemstone.',
    'The golden leaves conceal something even more lustrous.',
    'A bright spark peeks through the autumn foliage.',
    'Something jeweled gleams between two branches.',
    'A flash of color dances high among the leaves.',
    'The golden canopy hides a small, brilliant treasure.',
]);
function withinHall(x, y) {
    return x >= board.puzzle_origin[0] && x < board.puzzle_origin[0] + FRAME[0].length
        && y >= board.puzzle_origin[1] && y < board.puzzle_origin[1] + FRAME.length;
}

async function onStep(api, move) {
    if (move.level !== LEVEL_2.id) return true;
    // Afloat in the recovery channel, the current holds the raft against the
    // shore: a paddle that would not bring it nearer the beach is refused
    //.
    const [beachX, beachY] = board.recovery_beach;
    const fromBeach = ({ x, y }) => Math.max(Math.abs(x - beachX), Math.abs(y - beachY));
    if (isAboardAfloat(api)
        && terrainSymbol(api, move.to.x, move.to.y) === '}'
        && fromBeach(move.to) >= fromBeach(move.from)) {
        await api.pline('The current pushes your raft to the shore.');
        return false;
    }
    // A blind hero finds the golden tree only by standing on it: the tree is
    // neither seen from afar nor mapped until then.
    const [treeX, treeY] = board.golden_tree;
    if (move.to.x === treeX && move.to.y === treeY) {
        if (api.hero().blind) {
            await api.map.reveal(treeX, treeY, treeX, treeY);
            await api.pline(TREE_FELT);
        } else await api.pline(TREE_SEEN);
    }
    // A sighted hero beside the tree catches glints of the jewel above it:
    // at once the first time, then now and then after stepping away.  A blind
    // hero sees nothing of it.
    if (!api.hero().blind) {
        const nearTree = Math.abs(move.to.x - treeX) <= 1 && Math.abs(move.to.y - treeY) <= 1;
        const eggDropped = api.state.get('quarry_egg_dropped') === true;
        if (!nearTree) {
            if (api.state.get('quarry_tree_noticed')) api.state.set('quarry_tree_armed', true);
        } else if (eggDropped) {
            // Once the tree has given up its egg it has nothing further to hint.
        } else if (!api.state.get('quarry_tree_noticed')) {
            api.state.set('quarry_tree_noticed', true);
            api.state.set('quarry_tree_armed', false);
            await api.pline('You notice a glint of color in the golden branches above.');
        } else if (api.state.get('quarry_tree_armed') && api.rn2(20) === 0) {
            const index = api.state.get('quarry_tree_hint') ?? 0;
            api.state.set('quarry_tree_hint', (index + 1) % HINTS.length);
            api.state.set('quarry_tree_armed', false);
            await api.pline(HINTS[index]);
        }
    }
    return true;
}

async function recoverRaft(api, event) {
    if (api.hero().level !== LEVEL_2.id) return;
    if (!api.state.get('raft_recovery') || api.state.get('raft_packed')) return;
    if (api.state.get('raft_recovery_pending')) {
        const [landingX, landingY] = board.recovery_landing;
        const [beachX, beachY] = board.recovery_beach;
        const x = beachX - Math.sign(beachX - landingX);
        const y = beachY - Math.sign(beachY - landingY);
        if (await inflateRaft(api, LEVEL_2.id, x, y)) {
            api.state.set('raft_recovery_pending', false);
            // Arriving by the hole, the hero cannot see the raft: no message.
            api.state.set('recovery_beached', true);
        }
        return;
    }
    const [landingX, landingY] = board.recovery_landing;
    const [beachX, beachY] = board.recovery_beach;
    const stepX = Math.sign(beachX - landingX), stepY = Math.sign(beachY - landingY);
    const mooringX = beachX - stepX, mooringY = beachY - stepY;
    const raft = getRaft(api, LEVEL_2.id);
    if (event.timeSpent && raft && (raft[0] !== mooringX || raft[1] !== mooringY))
        await driftRaft(api, LEVEL_2.id, raft[0], raft[1], raft[0] + stepX, raft[1] + stepY);
    const arrived = api.hero();
    if (arrived.x === mooringX && arrived.y === mooringY && !api.state.get('recovery_beached')) {
        api.state.set('recovery_beached', true);
        await api.pline('The current eases beside a quiet sandstone beach.');
    }
}

// The secret passage out of the quarry shows itself to a hero who stands
// beside it.
async function noticeSeam(api) {
    const door = board.secret_doors[0], hero = api.hero();
    if (!door || api.state.get('quarry_passage_found')
        || Math.abs(hero.x - door[0]) > 1 || Math.abs(hero.y - door[1]) > 1
        || api.map.getmap(...door).typ_name !== 'secret door') return;
    await api.map.setStructure(...door, 'closed door');
    api.state.set('quarry_passage_found', true);
    await api.pline(hero.blind
        ? 'You feel a narrow seam.' : 'You notice a narrow seam in the quarry wall.');
}

// The boulder hall is mapped at the end of any turn a seeing hero is inside
// it, however the hero came there: walking, falling, teleporting, or
// regaining sight inside.
async function mapHall(api) {
    const hero = api.hero();
    if (api.state.get('puzzle_hall_mapped') || hero.blind || !withinHall(hero.x, hero.y)) return;
    const [x, y] = board.puzzle_origin;
    await api.map.reveal(x, y, x + FRAME[0].length - 1, y + FRAME.length - 1);
    api.state.set('puzzle_hall_mapped', true);
}

// Is hall block `oid` on the floor at (x, y)?
function blockAt(api, oid, x, y) {
    return api.objects_at(x, y).some(item => item.id === 'boulder' && item.oid === oid);
}

// Follow the hall blocks from turn to turn, so the reset can tell a block
// that plugged a lane hole from one that was destroyed.  Each block is looked
// for where it was last seen, then beside it, then anywhere on the level; a
// block found nowhere is gone.  A lane hole plugged this turn is credited to
// a hall block gone this turn (`hall_filled`); a block gone with no hole to
// show for it was destroyed.
function trackHallBlocks(api) {
    const holes = api.state.get('hall_holes') ?? [];
    let where = api.state.get('hall_where');
    if (!where) {
        const starts = api.state.get('hall_starts') ?? [];
        where = (api.state.get('hall_boulders') ?? []).map((oid,
            i) => ({ oid, x:starts[i].x, y:starts[i].y }));
    }
    const next = [], lost = [];
    for (const block of where) {
        let found = null;
        if (blockAt(api, block.oid, block.x, block.y))
            found = { oid:block.oid, x:block.x, y:block.y };
        for (let dy = -1; dy <= 1 && !found; dy++) for (let dx = -1; dx <= 1 && !found; dx++)
            if (blockAt(api, block.oid, block.x + dx, block.y + dy))
                found = { oid:block.oid, x:block.x + dx, y:block.y + dy };
        next.push(found);
        if (!found) lost.push(next.length - 1);
    }
    if (lost.length) {
        for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++)
            for (const item of api.objects_at(x, y)) for (const i of lost)
                if (!next[i] && item.id === 'boulder' && item.oid === where[i].oid)
                    next[i] = { oid:item.oid, x, y };
    }
    const seen = api.state.get('hall_plugs_seen') ?? holes.map(() => false);
    const newly = [];
    const plugs = holes.map(({ x, y }, i) => {
        const plugged = !api.map.getmap(x, y).has_trap;
        if (plugged && !seen[i]) newly.push(i);
        return plugged;
    });
    const filled = api.state.get('hall_filled') ?? [];
    for (const i of lost) if (!next[i] && newly.length) {
        const { x, y } = holes[newly.shift()];
        filled.push({ x, y });
    }
    api.state.set('hall_where', next.filter(block => block));
    api.state.set('hall_plugs_seen', plugs);
    api.state.set('hall_filled', filled);
}

async function onTurn(api, event = {}) {
    if (api.hero().level !== LEVEL_2.id) return;
    await recoverRaft(api, event);
    await noticeSeam(api);
    await mapHall(api);
    if (!api.state.get('hall_complete')) trackHallBlocks(api);
    const hallDoor = [board.puzzle_origin[0], board.puzzle_origin[1] + 2];
    // A tunnelling dwarf breaks the hall door like any door; a broken door
    // could never be closed again to reset the hall, so it is hung again,
    // open, once nothing stands in the doorway.
    if (terrainSymbol(api, ...hallDoor) === '.')
        await api.map.setStructure(...hallDoor, 'open door');
    const doorFlags = api.map.getmap(...hallDoor).flags;
    const closed = Boolean(doorFlags.closed || doorFlags.locked);
    const wasClosed = api.state.get('hall_door_closed');
    api.state.set('hall_door_closed', closed);
    const hero = api.hero();
    if (closed && wasClosed === false && !withinHall(hero.x, hero.y)) await resetHall(api);
    if (api.state.get('hall_complete')) return;
    const holes = api.state.get('hall_holes') ?? [];
    if (holes.length && holes.every(({ x, y }) => !api.map.getmap(x, y).has_trap))
        api.state.set('hall_complete', true);
}

async function dropEgg(api, x, y, lead, message) {
    // `lead` is the message that comes before the egg appears, if any.
    if (lead) await api.pline(lead);
    // The egg falls locked, and the hero does not know that yet: she may find out by trying it.
    // The tree has only the one egg: should its artifact somehow exist already, nothing falls and
    // NetHack's own kick, climb or #loot goes on.
    const egg = await api.createObject({ id:'quendor:jeweled_egg',
        artifact:'quendor:egg_artifact' }, x, y);
    api.state.set('quarry_egg_dropped', true);
    if (!egg) return true;
    await api.setLock(egg.oid, 'locked', false);
    api.state.set('egg_home', 'quarry-floor');
    // Remembered here, so that it can be found wherever the hero carries it.
    if (api.state.get('clockwork_key') == null) api.state.set('clockwork_key', egg.oid);
    api.state.set('clockwork_form', 'egg');
    api.state.set('clockwork_oid', egg.oid);
    await api.pline(message);
    return false;
}

async function onKick(api, attempt) {
    if (attempt.level !== LEVEL_2.id || api.state.get('quarry_egg_dropped')) return true;
    const [x, y] = board.golden_tree;
    if (attempt.to.x !== x || attempt.to.y !== y) return true;
    return await dropEgg(api, attempt.from.x, attempt.from.y, null,
        'A jewel-encrusted egg tumbles from the golden branches and lands at your feet!');
}

async function onClimb(api, attempt) {
    if (attempt.level !== LEVEL_2.id || api.state.get('quarry_egg_dropped')) return true;
    const [x, y] = board.golden_tree;
    if (Math.abs(attempt.at.x - x) > 1 || Math.abs(attempt.at.y - y) > 1) return true;
    return await dropEgg(api, attempt.at.x, attempt.at.y,
        'You grab the golden branches.',
        'A jewel-encrusted egg drops out of the tree and lands at your feet!');
}

async function onCommand(api, name) {
    if (api.hero().level !== LEVEL_2.id) return true;
    const hero = api.hero();
    const [x, y] = board.golden_tree;
    if (name === 'loot') {
        // Looting the golden tree, from under it or beside it, shakes its
        // branches; the egg falls the first time.
        if (Math.abs(hero.x - x) > 1 || Math.abs(hero.y - y) > 1) return true;
        if (api.state.get('quarry_egg_dropped')) {
            await api.pline('You shake the golden branches, but nothing else falls.');
            return false;
        }
        return await dropEgg(api, hero.x, hero.y, 'You shake the golden branches.',
            'A jewel-encrusted egg tumbles from the branches and lands at your feet!');
    }
    if (name !== 'look' || hero.x !== x || hero.y !== y) return true;
    await api.pline(hero.blind ? TREE_FELT : TREE_SEEN);
    return false;
}

async function resetHall(api) {
    const starts = api.state.get('hall_starts') ?? [];
    const ids = api.state.get('hall_boulders') ?? [];
    const holes = api.state.get('hall_holes') ?? [];
    const plugged = holes.filter(({ x, y }) => !api.map.getmap(x, y).has_trap);
    if (plugged.length === holes.length) return;

    // A hall block shoved out through the doorway still exists, so search
    // the whole level: only a broken or transformed block stops the reset.
    const wanted = new Set(ids), left = [], occupied = new Set();
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++)
        for (const item of api.objects_at(x, y)) if (item.id === 'boulder'
            && wanted.has(item.oid)) {
            left.push(item.oid);
            occupied.add(`${x},${y}`);
        }
    // Only a lane hole a hall block plugged accounts for a missing block.
    const filled = api.state.get('hall_filled') ?? [];
    if (left.length + filled.length < ids.length) {
        await api.pline('You hear the sound of machinery whining briefly.');
        return;
    }
    const moved = starts.filter(({ x, y }) => !occupied.has(`${x},${y}`)).length;
    if (!moved) return;
    await api.pline(moved === 1
        ? 'You hear the sound of grinding stone.'
        : 'BOOM! Suddenly the air is filled with the sound of crashing stones.');
    for (const oid of left) await api.consume(oid);
    for (const { x, y } of plugged) {
        const cell = api.map.getmap(x, y), here = api.hero();
        if ((cell.typ_name === 'room' || cell.typ_name === 'corridor') && !cell.has_trap
            && !api.objects_at(x, y).some(item => item.id === 'boulder')
            && !api.monsterAt(x, y) && !(here.x === x && here.y === y)) {
            await api.des.trap({ type: 'hole', coord: [x, y], seen: true });
        }
    }
    const fresh = [];
    for (const { x, y } of starts) fresh.push((await api.createObject({ id:'boulder' }, x, y)).oid);
    api.state.set('hall_boulders', fresh);
    api.state.set('hall_where', fresh.map((oid, i) => ({ oid, x:starts[i].x, y:starts[i].y })));
    api.state.set('hall_plugs_seen', holes.map(() => false));
    api.state.set('hall_filled', []);
    api.state.set('puzzle_hall_mapped', false);
    if (moved > 1) await api.pline('The noise stops.');
}

export function installQuarry(api) {
    api.on('cmd_before', name => onCommand(api, name));
    api.on('hero_step', move => onStep(api, move));
    api.on('end_turn', event => onTurn(api, event));
    api.on('level_travel', () => recoverRaft(api, { timeSpent:false }));
    api.on('hero_kick', attempt => onKick(api, attempt));
    api.on('hero_climb', attempt => onClimb(api, attempt));
}

export const internals = Object.freeze({
    HINTS, withinHall, trackHallBlocks, onStep, onTurn, noticeSeam, mapHall, recoverRaft, resetHall,
        dropEgg, onKick, onClimb, onCommand,
});
