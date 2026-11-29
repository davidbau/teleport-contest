// The level-builder helpers used by Level 4's Troll Room and Level 5's White
// House, adapting absolute map coordinates to the engine's `api.des.*`
// builders.
//
// Every position given to these helpers is an absolute map square (x, y),
// as in the specification.  The map is placed at x = 1, so a level-relative
// position is one column less, as in the prototype's `pos[1] - 1`.

const ORIGIN_X = 1;
const rel = (x) => x - ORIGIN_X;

export function host(api) {
    return {
        flags: (...names) => api.des.level_flags(...names),
        litArea: (x1, y1, x2, y2) =>
            api.des.region(api.selection.area(rel(x1), y1, rel(x2), y2), 'lit'),
        // rows: map rows for x = 1..79 (column 0 is never part of the map).
        map: (rows, y = 0) => api.des.map({ x: ORIGIN_X, y, map: rows.join('\n') }),
        lit: (x1, y1, x2, y2, lit) => api.des.region({ region: [rel(x1), y1, rel(x2), y2],
            lit: lit ? 1 : 0,
            type: 'ordinary', irregular: 1, filled: 0 }),
        litSquares: async (points, lit) => {
            for (const [x, y] of points) await api.des.region(api.selection.area(rel(x), y, rel(x),
                y), lit ? 'lit' : 'unlit');
        },
        noSpawn: (x1, y1, x2, y2) => api.des.exclusion({ type: 'monster-generation',
            region: [rel(x1), y1, rel(x2), y2] }),
        nonDiggable: async () => { await api.des.non_diggable(); await api.des.non_passwall(); },
        // Only these rectangles (absolute) are made non-diggable and non-passwall.
        nonDiggableAreas: async (areas) => {
            for (const [x1, y1, x2, y2] of areas) {
                await api.des.non_diggable(api.selection.area(rel(x1), y1, rel(x2), y2));
                await api.des.non_passwall(api.selection.area(rel(x1), y1, rel(x2), y2));
            }
        },
        stair: (dir, x, y) => api.des.stair(dir, rel(x), y),
        ladder: (dir, x, y) => api.des.ladder(dir, rel(x), y),
        branch: (x, y) => api.des.levregion({ region: [rel(x), y, rel(x), y], type: 'branch' }),
        door: (state, x, y) => api.des.door(state, rel(x), y),
        terrain: (x, y, ch) => api.des.terrain(rel(x), y, ch),
        trap: (type, x, y, extra = {}) =>
            api.des.trap({ type, x: rel(x), y, seen: true, ...extra }),
        feature: (type, x, y) => api.des.feature({ type, x: rel(x), y }),
        object: (spec, x, y) => api.des.object({ ...spec, x: rel(x), y }),
        monster: (spec, x, y) => api.des.monster({ ...spec, x: rel(x), y }),
        // An object inside a monster's or container's inventory function.
        carry: (spec) => api.des.object(spec),
        engraving: (x, y, text, type = 'engrave') =>
            api.des.engraving({ x: rel(x), y, type, degrade: false, text }),
        describe: (x, y, text, extra = {}) =>
            api.des.map_description({ x: rel(x), y, text, ...extra }),
        arrivalRegion: (x, y, dir = undefined) => api.des.teleport_region({
            region: [rel(x), y, rel(x), y], ...(dir === undefined ? {} : { dir }),
        }),
        // A hero arriving other than by stairs lands anywhere in this area,
        // outside the excluded rectangle [x1, y1, x2, y2].
        arrivalArea: (x1, y1, x2, y2, [ex1, ey1, ex2, ey2]) => api.des.teleport_region({
            region: [rel(x1), y1, rel(x2), y2], exclude: [rel(ex1), ey1, rel(ex2), ey2] }),
    };
}
