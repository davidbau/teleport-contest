// What the module reads of the map: from NetHack's own getmap record
// (api.map.getmap, nhlua.c nhl_getmap), the symbol a square was built from
// and the plain floor of a room; and the module's own monster at a square.

const KEPT = ' |-STF}L#';

// The level-map symbol (x, y) was built from: getmap's mapchr, where every
// joined wall is '-', with a secret corridor as rock, a pool as '}' and a
// doorless or broken door as floor; anything else that is not rock, wall,
// a secret door, bars, a tree, water, lava or corridor reads as floor.
export function terrainSymbol(api, x, y) {
    const { mapchr, flags } = api.map.getmap(x, y);
    if (mapchr === 'H') return ' ';
    if (mapchr === 'P') return '}';
    if (mapchr === '+') return flags.nodoor || flags.broken ? '.' : '+';
    return KEPT.includes(mapchr) ? mapchr : '.';
}

// The plain floor of the room that holds (x, y), as [x, y] pairs in row
// order: room squares with no trap (stairs, doorways and other terrain are
// not room).  Nothing when (x, y) is not inside a room (roomno below
// ROOMOFFSET, 3: no room, or a wall shared by rooms).
export function roomFloor(api, x, y) {
    const roomno = api.map.getmap(x, y).roomno;
    if (roomno < 3) return [];
    const squares = [];
    for (let sy = 0; sy <= 20; sy++)
        for (let sx = 1; sx <= 79; sx++) {
            const square = api.map.getmap(sx, sy);
            if (square.roomno === roomno && square.typ_name === 'room' && !square.has_trap)
                squares.push([sx, sy]);
        }
    return squares;
}

// The module's own monster at (x, y) (its type is one of the module's
// content ids), or null.
export function ownMonsterAt(api, x, y) {
    const monster = api.monsterAt(x, y);
    return monster && monster.type.startsWith('quendor:') ? monster : null;
}
