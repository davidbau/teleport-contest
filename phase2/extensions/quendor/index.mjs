// Quendor: the Phase II JavaScript adventure.
//
// The complete module tree is one digest-bound extension artifact.  Level
// builders are ordinary imports; installation registers them synchronously
// before startup and no module-scope mutable state survives a restore.
import { buildMirrorBox, buildQuarry, buildReservoir } from './levels/boards_1_3.mjs';
import { installMirror } from './levels/mirror.mjs';
import { installQuarry } from './levels/quarry.mjs';
import { installReservoir } from './levels/reservoir.mjs';
import { installRaft } from './levels/raft.mjs';
import { buildSlidingMaze, installSlidingMaze } from './levels/sliding_maze.mjs';
import { buildWhiteHouse, installWhiteHouse } from './levels/white_house.mjs';
import { installThief } from './levels/thief.mjs';
import { installGuide } from './levels/guide.mjs';
import { installEgg } from './levels/egg.mjs';
import { ADVENTURE_LICENSE, ZORK_LICENSE } from './levels/notices.mjs';

// The module's identity and its startup listing (id, version, name,
// description, defaultEnabled) are in module.json.  Its saved state carries
// this version as schema_version; it is module.json's version.
const version = 5;

// The license notices the module quotes.
export const notices = Object.freeze([ZORK_LICENSE, ADVENTURE_LICENSE]);

const freezeRecords = records => Object.freeze(records.map(record => Object.freeze(record)));

// The module's types and its branch are static exports: the extension host
// declares them, in this order, before install runs.
export const content = Object.freeze({
    namespace: 'quendor',
    objects: freezeRecords([
        // A small golden box with NetHack's own box lock (locked, unlocked or
        // broken), which holds nothing: its clasp is the lock.  The type is
        // named apart from its artifact, as every NetHack artifact is, so a
        // wish for "The Jewel-Encrusted Egg" names the artifact, not the type.
        { id: 'quendor:jeweled_egg', like: 'large box', name: 'jeweled egg',
            weight: 35, cost: 4500, material: 'gold', invokable: true, holds: false },
        { id: 'quendor:folded_raft', like: 'sack', name: 'folded pile of plastic with a valve',
            weight: 40, cost: 250, material: 'plastic' },
        { id: 'quendor:visitor_guide', like: 'novel',
            name: "Colossal Cave visitor's guide", weight: 20, cost: 3 },
        { id: 'quendor:leaflet', like: 'novel', name: 'leaflet', weight: 5, cost: 0 },
        // Fixtures: heavier than any hero (three times MAX_CARR_CAP, pickup.c
        // carry_count) or monster (a dragon's max_mon_load, 3103) can lift, so
        // NetHack's own weight checks keep them where they stand.  They are
        // fixed, as in Zork: picking one up is refused with Zork's line, no
        // monster takes one, and autopickup never tries.
        { id: 'quendor:trophy_case', like: 'large box', name: 'trophy case', weight: 5000,
            fixed: 'The trophy case is securely fastened to the wall.' },
        { id: 'quendor:mailbox', like: 'large box', name: 'mailbox', weight: 5000,
            fixed: 'It is securely anchored.' },
    ]),
    // The one egg of the game is a NetHack artifact, fully identified from
    // the start: "the locked Jewel-Encrusted Egg".  It may be put in a bag: the
    // pirate takes it out of one (api.monster.take).
    artifacts: freezeRecords([
        { id: 'quendor:egg_artifact', object: 'quendor:jeweled_egg',
            name: 'The Jewel-Encrusted Egg', cost: 4500, identified: true },
    ]),
    monsters: freezeRecords([
        // A hero it kills was "killed by a grue", though it was never seen.
        // Dark gray, to a hero who sees invisible.
        { id: 'quendor:grue', like: 'gremlin', name: 'grue', killer: 'grue', color: 'black',
            level: 8, speed: 15, ac: 4, magic_resistance: 0, alignment: -8,
            weight: 100, nutrition: 10,
            attacks: [{ type: 'claw', dice: 4, sides: 8 }, { type: 'bite', dice: 6, sides: 8 }] },
        { id: 'quendor:canary', like: 'chickatrice', name: 'clockwork canary',
            level: 6, speed: 15, ac: 2, magic_resistance: 20, weight: 20, nutrition: 0,
            flying: true, breathless: true, no_corpse: true, diet: 'none', sound: 'silent',
            // The unfolded bird has bronze plumage.
            color: 'orange',
            // A songbird toy with no attacks.  Like any pet it still goes for
            // a hostile monster beside it, and mattackm wakes a sleeping
            // defender, so it unfolds clear of the living room zoo.
            resistances: ['poison', 'sleep', 'stone'], attacks: [] },
        // He is no covetous monster: the module walks him up to the hero, takes the egg from her
        // pack at once (api.monster.take) and runs him off with it (levels/thief.mjs).  His
        // stiletto blows are for defending himself, and for his final stand.
        { id: 'quendor:dread_pirate', like: 'rogue', name: 'masked stranger in black',
            // Dark gray (black, drawn dark gray: use_darkgray), not a
            // rogue's white @.
            color: 'black',
            level: 14, speed: 14, ac: 1, magic_resistance: 10, alignment: -10,
            weight: 1450, nutrition: 400,
            // Slot 1, a light 1d6 blow, is for defending himself; slots 2 and 3, his
            // stiletto's duel blows, land only in his final stand
            // (levels/thief.mjs onAttackHero).
            attacks: [{ type: 'weapon', dice: 1, sides: 6 },
                { type: 'weapon', dice: 2, sides: 4 },
                { type: 'weapon', dice: 2, sides: 4 }] },
        // Armor class 10: a missile cannot miss a stone giant and bounces off
        // it (levels/mirror.mjs onAttack).  Melee and kicks are refused before
        // any roll, while wands, spells and rays resolve against its
        // resistances and life saving, and pets never attack so high a target.
        { id: 'quendor:stone_guardian', like: 'stone giant', name: 'stone Guardian',
            level: 49, speed: 0, ac: 10, magic_resistance: 100, alignment: 0,
            weight: 2250, nutrition: 0, no_corpse: true, diet: 'none',
            resistances: ['fire', 'cold', 'sleep', 'disintegration', 'shock', 'poison',
                'acid', 'stone'],
            attacks: [] },
        { id: 'quendor:company_mason', like: 'gnome', name: 'company mason',
            level: 10, speed: 12, ac: 4, magic_resistance: 10, alignment: 0,
            weight: 650, nutrition: 0, no_corpse: true,
            attacks: [{ type: 'weapon', dice: 1, sides: 6 }] },
    ]),
});

export const definition = Object.freeze({
    id: 'quendor',
    displayName: 'Quendor',
    rulesName: 'Quendor',
    // Never teleporting home by xyzzy: the egg's song or the fireplace mirror.
    conducts: Object.freeze([Object.freeze({ state: 'xyzzy_used',
        text: 'xyzzyless (no egg flight, no mirror return)' })]),
    nativeRole: 'sokoban',
    direction: 'up',
    levels: Object.freeze([
        Object.freeze({ id: 'colossal-cave', displayName: 'colossal-cave',
            completionState: 'mirror_complete',
            reflectionState: 'mirror_targets', build:buildMirrorBox }),
        // The quarry's water is a river; at the dam it is the reservoir east of
        // the dam and the river below it.
        Object.freeze({ id: 'quarry', displayName: 'quarry', completionState: 'hall_complete',
            floatState: 'quarry_raft',
            waterNames: Object.freeze([Object.freeze({ name: 'river' })]), build:buildQuarry }),
        Object.freeze({ id: 'flood-dam-3', displayName: 'flood-dam-3',
            completionState: 'reservoir_complete',
            floatState: 'dam_raft',
            waterNames: Object.freeze([Object.freeze({ name: 'reservoir',
                area: Object.freeze([51, 0, 79, 20]) }),
                Object.freeze({ name: 'river' })]), build:buildReservoir }),
        Object.freeze({ id: 'twisty-maze', displayName: 'twisty-maze',
            completionState: 'maze_complete', build:buildSlidingMaze }),
        Object.freeze({ id: 'white-house', displayName: 'house', completionState: 'egg_recovered',
            stashState: 'trophy_case',
            reflectionState: 'trophy_mirror_image', build:buildWhiteHouse }),
    ]),
});

const INITIAL_STATE = Object.freeze({
    schema_version: version,
    mirror_complete: false,
    hall_complete: false,
    reservoir_complete: false,
    maze_complete: false,
    egg_recovered: false,
    thief_stage: 'dormant',
    egg_home: 'golden-tree',
    clockwork_form: null,
    clockwork_key: null,
    clockwork_oid: null,
    clockwork_mid: null,
    clockwork_hungry_at: null,
    clockwork_hungry: false,
    egg_unlocked_by_thief: false,
    egg_fixed: false,
    egg_pick_started: null,
    egg_flight_oid: null,
    canary_exit_at: null,
    egg_song: null,
    egg_wound: false,
    quarry_raft: null,
    dam_raft: null,
    mirror_targets: Object.freeze([]),
    trophy_mirror_image: Object.freeze([]),
    grue_inside: false,
    grue_attacked: false,
    grue_home: null,
    mason_state: Object.freeze({ stage: 'quiet' }),
    mason_mid: null,
});

// Installation is synchronous and consumes no RNG, time or input.  The state
// is semantic puzzle state, not a loader receipt: writing it now makes the
// same initial owner available to preview checkpoints and to the final game.
export function install(api) {
    if (!api?.state || typeof api.state.get !== 'function' || typeof api.state.set !== 'function')
        throw new TypeError('Quendor requires the Phase II state API');
    installMirror(api);
    installQuarry(api);
    installReservoir(api);
    installRaft(api);
    installSlidingMaze(api);
    installThief(api);
    installGuide(api);
    installEgg(api);
    installWhiteHouse(api);
    api.on('chat', async who => {
        if (who.type === 'quendor:stone_guardian') {
            await api.pline('The stone Guardian maintains a stony silence.');
            return true;
        }
        if (who.type === 'quendor:company_mason') {
            await api.pline('The gnome mason mutters, "No permits, either."');
            return true;
        }
        if (who.type === 'quendor:dread_pirate') {
            await api.pline('The stranger tips a black hat. "Strictly business, my friend."');
            return true;
        }
        if (who.type === 'quendor:canary') {
            await api.pline(api.rn2(2) === 0 ? 'The canary tilts its bronze head.'
                : 'The canary trills a tiny mechanical tune.');
            return true;
        }
        return false;
    });
    // A new game's state.  A restored game's state replaces it afterwards;
    // the host refuses one saved under another schema_version.
    if (api.state.get('schema_version') === undefined)
        for (const [key, value] of Object.entries(INITIAL_STATE)) api.state.set(key, value);
}

export const internals = Object.freeze({ INITIAL_STATE });
