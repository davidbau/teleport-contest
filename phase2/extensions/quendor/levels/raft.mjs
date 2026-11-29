// Floating & pushable raft mechanics for Levels 2 and 3, built on `floatState`,
// `api.map.setDescription`, `api.teleport`, and `cmd_before` `'handled'`.

import { LEVEL_2, LEVEL_3 } from './boards_1_3.mjs';

const COMPASS = Object.freeze([
    [-1, 0], [-1, -1], [0, -1], [1, -1],
    [1, 0], [1, 1], [0, 1], [-1, 1],
]);

const POOL_TYPES = new Set(['pool', 'moat', 'water']);

const NON_ACCESSIBLE_TYPES = new Set([
    '', 'stone', 'vertical wall', 'horizontal wall', 'top-left corner wall',
    'top-right corner wall', 'bottom-left corner wall', 'bottom-right corner wall',
    'cross wall', 'tee-up wall', 'tee-down wall', 'tee-left wall', 'tee-right wall',
    'drawbridge wall', 'tree', 'secret door', 'secret corridor', 'pool', 'moat',
    'water', 'drawbridge up', 'lava pool', 'lava wall', 'iron bars', 'unreachable/undiggable',
]);

export const RAFT_STATE_KEY = Object.freeze({
    [LEVEL_2.id]: 'quarry_raft',
    [LEVEL_3.id]: 'dam_raft',
});

const onMap = (x, y) => x >= 1 && x <= 79 && y >= 0 && y <= 20;

export function raftStateKey(levelId = null) {
    return levelId ? (RAFT_STATE_KEY[levelId] ?? null) : null;
}

export function getRaft(api, levelId = api.hero().level) {
    const key = raftStateKey(levelId);
    if (!key) return null;
    const pos = api.state.get(key);
    return Array.isArray(pos) && pos.length === 2 ? pos : null;
}

export function isPool(api, x, y) {
    if (!onMap(x, y)) return false;
    return POOL_TYPES.has(api.map.getmap(x, y).typ_name);
}

export function isAccessible(api, x, y, allowClosedDoor = false) {
    if (!onMap(x, y)) return false;
    const cell = api.map.getmap(x, y);
    if (NON_ACCESSIBLE_TYPES.has(cell.typ_name)) return false;
    if (!allowClosedDoor && cell.typ_name === 'door' && (cell.flags.closed || cell.flags.locked))
        return false;
    return true;
}

export function isAboardAfloat(api) {
    const raft = getRaft(api);
    if (!raft) return false;
    const hero = api.hero();
    return hero.x === raft[0] && hero.y === raft[1] && isPool(api, raft[0], raft[1]);
}

export function shoreBeside(api, x, y) {
    for (const [dx, dy] of COMPASS) {
        const nx = x + dx, ny = y + dy;
        if (onMap(nx, ny) && isAccessible(api, nx, ny, true) && !api.monsterAt(nx, ny))
            return [nx, ny];
    }
    return null;
}

export async function restoreUnderRaft(api, levelId, x, y) {
    if (api.hero().level !== levelId) return;
    if (levelId === LEVEL_2.id) {
        const [tx, ty] = LEVEL_2.board.golden_tree;
        if (x === tx && y === ty) {
            await api.map.setDescription(x, y, 'a tree with low branches and golden foliage',
                'yellow', 'S_tree');
            return;
        }
        await api.map.setDescription(x, y, null);
        return;
    }
    if (levelId === LEVEL_3.id) {
        const b3 = LEVEL_3.board;
        const btnIndex = b3.buttons.findIndex(([bx, by]) => bx === x && by === y);
        if (btnIndex >= 0) {
            const powered = api.state.get('dam_powered') === true && !api.hero().blind;
            const color = powered ? api.state.get(`dam_button_${btnIndex + 1}`) : null;
            await api.map.setDescription(x, y, 'a button', color, '^');
            return;
        }
        const airPos = b3.fixtures[(api.state.get('dam_air_fixture') ?? 1) - 1];
        if (airPos && airPos[0] === x && airPos[1] === y) {
            await api.map.setDescription(x, y, 'a dry fountain hissing with compressed air',
                'gray', 'S_fountain');
            return;
        }
        if (api.state.get('dam_waterfall') === true
            && b3.waterfall.some(([wx, wy]) => wx === x && wy === y)) {
            await api.map.setDescription(x, y, 'a roaring waterfall', 'cyan', null);
            return;
        }
        await api.map.setDescription(x, y, null);
    }
}

export async function setRaft(api, levelId, nextPos) {
    const key = raftStateKey(levelId);
    if (!key) return;
    const prev = api.state.get(key);
    if (Array.isArray(prev) && prev.length === 2) {
        await restoreUnderRaft(api, levelId, prev[0], prev[1]);
    }
    if (nextPos) {
        api.state.set(key, [nextPos[0], nextPos[1]]);
        if (api.hero().level === levelId)
            await api.map.setDescription(nextPos[0], nextPos[1], 'inflatable raft', 'yellow', '0');
    } else {
        api.state.set(key, null);
    }
}

export async function inflateRaft(api, levelId, x, y) {
    if (!onMap(x, y) || getRaft(api, levelId)) return false;
    if ((!isAccessible(api, x, y, true) && !isPool(api, x, y)) || api.monsterAt(x, y)) return false;
    await setRaft(api, levelId, [x, y]);
    return true;
}

export async function deflateRaft(api, levelId, x, y) {
    const raft = getRaft(api, levelId);
    if (!raft || raft[0] !== x || raft[1] !== y) return false;
    const hero = api.hero();
    let scrambled = false;
    if (api.hero().level === levelId && hero.x === x && hero.y === y && isPool(api, x, y)) {
        const shore = shoreBeside(api, x, y);
        if (!shore) return false;
        scrambled = true;
        await api.teleport(shore[0], shore[1]);
    }
    await setRaft(api, levelId, null);
    return { ok: true, scrambled };
}

export async function driftRaft(api, levelId, x, y, tx, ty) {
    const raft = getRaft(api, levelId);
    if (!raft || raft[0] !== x || raft[1] !== y) return false;
    if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) !== 1) return false;
    if (!isPool(api, tx, ty) || api.monsterAt(tx, ty)) return false;
    const hero = api.hero();
    const occupied = api.hero().level === levelId && hero.x === x && hero.y === y;
    await setRaft(api, levelId, [tx, ty]);
    if (occupied) await api.teleport(tx, ty);
    return true;
}

async function finishDeflate(api, levelId, x, y) {
    const result = await deflateRaft(api, levelId, x, y);
    if (!result) {
        await api.pline('You cannot deflate the raft with no shore to scramble onto.');
        return true;
    }
    if (result.scrambled) await api.pline('You scramble ashore as the raft deflates.');
    await api.pline('With a long wheeze, the raft folds back into a pile of plastic.');
    await api.createObject({ id: 'quendor:folded_raft', buc: 'uncursed' });
    api.state.set('raft_packed', true);
    api.state.set('raft_recovery', null);
    api.state.set('recovery_beached', null);
    return true;
}

export async function onRaftCommand(api, cmd) {
    if (cmd !== 'apply' && cmd !== 'untrap') return true;
    const levelId = api.hero().level;
    const raft = getRaft(api, levelId);
    if (!raft) return true;
    const hero = api.hero();
    const [rx, ry] = raft;
    if (cmd === 'untrap') {
        if (Math.max(Math.abs(rx - hero.x), Math.abs(ry - hero.y)) > 1) return true;
        if (await api.yn('Deflate the raft?') !== 'y') return false;
        await finishDeflate(api, levelId, rx, ry);
        return 'handled';
    }
    if (rx !== hero.x || ry !== hero.y) return true;
    if (isPool(api, rx, ry) && !shoreBeside(api, rx, ry)) return true;
    if (await api.yn('There is an inflated raft here.  Deflate it?') !== 'y') return true;
    await finishDeflate(api, levelId, rx, ry);
    return 'handled';
}

export async function onRaftStep(api, move) {
    const levelId = move.level;
    const key = raftStateKey(levelId);
    if (!key) return true;
    const hero = api.hero();
    if (hero.x !== move.from.x || hero.y !== move.from.y) return true;
    const raft = getRaft(api, levelId);
    if (!raft) return true;
    const [rx, ry] = raft;
    if (rx === move.from.x && ry === move.from.y && isPool(api, move.from.x, move.from.y)) {
        if (!isPool(api, move.to.x, move.to.y)) {
            await api.pline('You step off the raft onto dry ground.');
            return true;
        }
        if (api.monsterAt(move.to.x, move.to.y)) {
            await api.pline('The inflatable raft will not move that way.');
            return false;
        }
        await setRaft(api, levelId, [move.to.x, move.to.y]);
        await api.teleport(move.to.x, move.to.y);
        await api.pline('You paddle smoothly across the water.');
        return true;
    }
    if (rx === move.to.x && ry === move.to.y) {
        if (isPool(api, move.to.x, move.to.y)) {
            await api.pline('You climb aboard the inflatable raft.');
            return true;
        }
        const dx = move.to.x - move.from.x, dy = move.to.y - move.from.y;
        const px = move.to.x + dx, py = move.to.y + dy;
        if (!(dx && dy) && onMap(px, py)
            && (isAccessible(api, px, py, false) || isPool(api, px, py))
            && !api.monsterAt(px, py)) {
            await setRaft(api, levelId, [px, py]);
            await api.pline(isPool(api, px, py)
                ? 'The inflatable raft bobs buoyantly upon the water.'
                : 'You push the inflatable raft.');
            return true;
        }
        await api.pline('You climb aboard the inflatable raft.');
        return true;
    }
    return true;
}

async function onTravel(api) {
    const levelId = api.hero().level;
    const raft = getRaft(api, levelId);
    if (raft) await api.map.setDescription(raft[0], raft[1], 'inflatable raft', 'yellow', '0');
}

export function installRaft(api) {
    api.on('cmd_before', cmd => onRaftCommand(api, cmd));
    api.on('hero_step', move => onRaftStep(api, move));
    api.on('level_travel', () => onTravel(api));
}

export const internals = Object.freeze({
    RAFT_STATE_KEY, getRaft, isPool, isAccessible, isAboardAfloat, shoreBeside,
    restoreUnderRaft, setRaft, inflateRaft, deflateRaft, driftRaft, onRaftCommand,
        onRaftStep, onTravel,
});
