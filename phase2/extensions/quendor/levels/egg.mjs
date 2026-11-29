// The recovered egg is one logical artifact while its native body alternates
// between an inventory object and a tame clockwork canary.  All durable state
// lives in the module state owner so save, undo and continuation preserve the
// same lifecycle without retaining JavaScript object identity.
//
// The egg is a small box (index.mjs: like a large box, holding nothing) with
// NetHack's own box lock: locked, unlocked or broken (ObjectView `locked`,
// `broken`).  Only a Rogue or an Archeologist with a lock pick may pick its clasp (pick_lock);
// #force breaks it for good; the thief opens a locked egg he steals.
import { WHITE_HOUSE, eggLandings } from './white_house.mjs';

const EGG = 'quendor:jeweled_egg';
import { EGG_ARTIFACT as ARTIFACT, isArtifactEgg, packedEggOid } from './egg_identity.mjs';
const CANARY = 'quendor:canary';
const HOME = 'white-house';
// The trophy case, then (while a zoo monster holds it) the squares clear of
// the zoo nearest the hero.
const perches = (hero) => [[WHITE_HOUSE.trophyCase.x, WHITE_HOUSE.trophyCase.y],
    ...eggLandings([hero.x, hero.y])];
// The square in front of the trophy case, where the flight home sets the
// hero down when no one stands there.

// Who may open the egg's clasp: a Rogue or an Archeologist with a lock pick.
const NO_EXPERTISE = 'You do not have the expertise to open the egg.';
const NO_LOCK_EXPERTISE = 'You do not have the expertise to lock the egg.';
const NEITHER = 'You have neither the tools nor the expertise.';
const FORCED = 'Damage has seriously compromised its esthetic appeal.';
const BROKEN = 'The broken clockwork will not stir.';

// The flight home: one of four songs (one draw for song and phrasing).  Each is its
// opening, the trip, then its closing stem and one of the three endings.
export const SONGS = Object.freeze([
    Object.freeze({
        first: "The egg opens, and the canary sings slightly off-key.",
        altFirst: "The egg opens; the canary sings an aria from a forgotten opera.",
        second: "The melody gathers around you like a warm wind... xyzzy, xyzzy...",
        stem: "As the last note fades, you find yourself",
    }),
    Object.freeze({
        first: "The jewel-encrusted egg springs open.",
        second: "It unfolds into a bronze canary, and its whirring wings sweep you away!",
        altSecond: "It blooms into a brass canary, and its wings whisk you away!",
        stem: "With a flutter of wings, you find yourself",
    }),
    Object.freeze({
        first: "The egg springs open, and the canary bursts into song.",
        altFirst: "The egg chimes open like a music box, and the canary trills.",
        second: "You feel yourself borne up on the melody, light as a feather...",
        stem: "The song ends, and you are set gently down",
    }),
    Object.freeze({
        first: "You release the egg's latch, and the canary's wings begin to whirr!",
        altFirst: "The canary springs from the egg and circles your head.",
        second: "They whirr faster and faster, xyzzy, until everything blurs...",
        altSecond: "Its wings whirr, xyzzy, and everything blurs...",
        stem: "The whirring slows, and you are standing",
    }),
]);
export const ENDINGS = Object.freeze({ case: ' before the trophy case.',
    room: ' in the living room.',
    same: ' in the same place.' });

// Only the artifact egg is the egg: an ordinary jeweled egg (a wish
// while the artifact exists makes one) is NetHack's box of its base type and
// nothing more.

function carriedEgg(api) {
    return api.hero().inventory.find(isArtifactEgg) ?? null;
}

// The egg forgotten: no carried egg and no canary (its artifact is made again
// only by the module, and only from the canary).
function forgetEgg(api) {
    api.state.set('clockwork_form', null);
    api.state.set('clockwork_oid', null);
    api.state.set('clockwork_mid', null);
}

function rememberEgg(api, egg) {
    if (api.state.get('clockwork_key') == null) api.state.set('clockwork_key', egg.oid);
    api.state.set('clockwork_form', 'egg');
    api.state.set('clockwork_oid', egg.oid);
    api.state.set('clockwork_mid', null);
}

// The thief mends the egg he steals (thief.mjs unlockEgg).  With no thief
// left, dead or never coming, an egg the hero has opened is all there is.
const eggWorks = api => api.state.get('egg_fixed') === true
    || ['defeated', 'absent'].includes(api.state.get('thief_stage'));

const canPickClasp = hero => hero.role === 'Rogue' || hero.role === 'Archeologist';
const hasLockPick = hero => hero.inventory.some(item => item.id === 'lock pick');

async function hatch(api, oid) {
    const egg = carriedEgg(api);
    if (!egg || egg.oid !== oid) {
        await api.pline('The wings fail to unfold.');
        return false;
    }
    let bird = null;
    for (const [x, y] of perches(api.hero())) {
        bird = await api.monster.create({ id:CANARY, tame:true }, x, y);
        if (bird) break;
    }
    if (!bird) {
        await api.pline('There is no space for the clockwork canary to unfold.');
        return false;
    }
    if (!await api.consume(oid)) {
        await api.monster.remove(bird.mid);
        await api.pline('The wings fail to unfold.');
        return false;
    }
    api.state.set('clockwork_form', 'canary');
    api.state.set('clockwork_oid', null);
    api.state.set('clockwork_mid', bird.mid);
    api.state.set('egg_home', 'canary');
    api.state.set('clockwork_hungry_at', api.moves() + 100 + api.rn2(101));
    api.state.set('clockwork_hungry', false);
    return true;
}

// The song's close: its stem and the ending for where the hero stands.
async function close(api, song, ending) {
    await api.pline(SONGS[song].stem + ENDINGS[ending]);
}

// On Level 5: before the trophy case when no one stands there, else
// anywhere in the living room's arrival area (api.teleport()).  Which
// ending, or null when there is no landing.
async function land(api, arrived) {
    if (await api.teleport(WHITE_HOUSE.trophyCase.x, WHITE_HOUSE.trophyCase.y - 1)) return 'case';
    if (arrived) return 'room';
    return await api.teleport() ? 'room' : null;
}

// #invoke on an unlocked egg: the canary sings one of its four songs and
// carries the hero to the living room, where the egg hatches.  Where the
// trip cannot be made the song ends with the hero in the same place and
// the egg unhatched in the pack.
async function sing(api, oid) {
    const tune = api.rn2(2 * SONGS.length);
    const song = tune % SONGS.length;
    const verse = SONGS[song], alternate = tune >= SONGS.length;
    await api.pline((alternate && verse.altFirst) || verse.first);
    await api.pline((alternate && verse.altSecond) || verse.second);
    const hero = api.hero();
    if ((hero.amulet && hero.dungeon === 'Gehennom') || hero.zone !== null) {
        await close(api, song, 'same');
        return true;
    }
    if (hero.level === HOME) {
        const ending = await land(api, false);
        if (ending) api.state.set('xyzzy_used', true);   // the xyzzyless conduct is broken
        await close(api, song, ending ?? 'same');
        if (ending) await hatch(api, oid);
        return true;
    }
    api.state.set('egg_flight_oid', oid);
    api.state.set('egg_song', song);
    // The song closes on arrival (onTravel), so the transfer says nothing.
    if (!await api.transfer(HOME, '')) {
        api.state.set('egg_flight_oid', null);
        api.state.set('egg_song', null);
        await close(api, song, 'same');
    } else api.state.set('xyzzy_used', true);   // the xyzzyless conduct is broken
    return true;
}

async function onUsed(api, item) {
    if (!isArtifactEgg(item)) return false;
    // Its lock broken (#force, or a kick): Zork's line, after NetHack's own.
    if (item.how === 'broken') {
        await api.pline('The egg is open.');
        await api.pline(FORCED);
        return true;
    }
    if (item.how !== 'apply' && item.how !== 'invoke') return false;
    rememberEgg(api, item);
    if (item.broken) {
        await api.pline(BROKEN);
        return true;
    }
    if (item.locked) {
        // A Rogue or Archeologist with a lock pick is told NetHack's own way (use_container:
        // "... is locked.  You must put it down to unlock."); a locked egg's
        // key will not turn (#invoke: NetHack's "Nothing happens.").
        if (item.how === 'invoke') return false;
        const hero = api.hero();
        if (canPickClasp(hero) && hasLockPick(hero)) return false;
        await api.pline(NEITHER);
        return true;
    }
    // An egg opened any way but the thief's (a wand of opening, a spell of
    // knock, a Rogue's pick) is only an empty box: its clockwork is jammed
    // until he has set it right, or until there is no thief left to do it.
    if (!eggWorks(api)) return false;
    if (item.how === 'apply') {
        api.state.set('egg_wound', true);
        await api.pline('You wind the golden key.');
        await api.pline('Tiny clockwork gears whirr inside the egg.');
        await api.pline('A muffled metallic chirp trills from within.');
        return true;
    }
    return sing(api, item.oid);
}

// Only a Rogue or an Archeologist with a lock pick may pick the egg's clasp, with NetHack's own
// box odds; anyone else is refused before the first try.
async function onPickLock(api, attempt) {
    if (attempt.target !== 'box' || !isArtifactEgg(attempt.object)) return true;
    const hero = api.hero();
    if (canPickClasp(hero) && attempt.tool?.id === 'lock pick') {
        // Their own attempt: if the clasp opens within the picking's limit, the
        // egg is mended as the thief mends it (onEndTurn).
        if (attempt.object.locked !== false) api.state.set('egg_pick_started', api.moves());
        return true;
    }
    const expertise = attempt.object.locked === false ? NO_LOCK_EXPERTISE : NO_EXPERTISE;
    await api.pline(!canPickClasp(hero) && hasLockPick(hero) ? expertise : NEITHER);
    return false;
}

// A Rogue's pick sets the clasp right: an egg found open within the picking's
// limit (NetHack's own 50 tries, with a little slack) of her attempt began is
// fixed.  An egg opened any other way, or later, is not.
const PICK_WINDOW = 55;
function mendPickedEgg(api) {
    const started = api.state.get('egg_pick_started');
    if (started === null || started === undefined) return;
    if (api.moves() - started > PICK_WINDOW) { api.state.set('egg_pick_started', null); return; }
    const hero = api.hero();
    const egg = api.objects_at(hero.x, hero.y).find(isArtifactEgg) ?? carriedEgg(api);
    if (egg && !egg.locked && !egg.broken) {
        api.state.set('egg_fixed', true);
        api.state.set('egg_pick_started', null);
    }
}

function onEndTurn(api) {
    mendPickedEgg(api);
    return canaryLeaves(api);
}

// The way out: back in the Dungeons of Doom, on the level that holds the branch stairs or any level
// above it, with the Amulet, an egg in the pack, in hand or in a bag the hero carries, hatches; the
// canary flutters about the hero for a few turns (FLIGHT_MIN to FLIGHT_MIN + FLIGHT_SPREAD - 1) and
// is gone.  The egg is back in the golden tree, locked and unmended as it was first found, for a
// hero who returns to kick it down again. The branch level is learned when the hero comes up out of
// Quendor's first level (`branch_dlevel`).
const MAIN_DUNGEON = 0;
const FLIGHT_MIN = 4;
const FLIGHT_SPREAD = 4;
async function hatchAtExit(api, travel) {
    const hero = api.hero();
    if (hero.level === 'colossal-cave'
        && travel.from.dnum === MAIN_DUNGEON) api.state.set('branch_dlevel', travel.from.dlevel);
    if (!hero.amulet || travel.to.dnum !== MAIN_DUNGEON
        || travel.to.dlevel > (api.state.get('branch_dlevel') ?? 1)) return false;
    const oid = packedEggOid(api);
    if (oid === null) return false;
    // A broken egg (forced open, or left by a killed canary) is broken for good: it does not hatch.
    if (hero.inventory.some(item => isArtifactEgg(item) && item.broken)) return false;
    let bird = null;
    for (const [dx, dy] of BLINK_OFFSETS) {
        bird = await api.monster.create({ id:CANARY, tame:true }, hero.x + dx, hero.y + dy);
        if (bird) break;
    }
    if (!bird) return false;
    if (!await api.consume(oid)) {
        await api.monster.remove(bird.mid);
        return false;
    }
    api.state.set('clockwork_form', 'canary');
    api.state.set('clockwork_oid', null);
    api.state.set('clockwork_mid', bird.mid);
    api.state.set('egg_home', 'canary');
    // No hunger clock: with clockwork_hungry_at null, onAction's
    // `api.moves() < null` is false, so this canary is hungry from its first
    // turn (it pecks at the purse once, and may eat a coin or gem in reach,
    // folding back into the egg) until it flies off.
    api.state.set('clockwork_hungry_at', null);
    api.state.set('clockwork_hungry', false);
    api.state.set('canary_exit_at', api.moves() + FLIGHT_MIN + api.rn2(FLIGHT_SPREAD));
    await api.pline('The egg unfolds into a bronze canary.');
    await api.pline('Its brass wings whirr as it takes flight.');
    return true;
}

// `now`: the hero is leaving the level, and the canary does not follow (a pet
// beside the hero would): it goes at once, still on the level it is leaving.
async function canaryLeaves(api, now = false) {
    const at = api.state.get('canary_exit_at');
    if (at === null || at === undefined || (!now && api.moves() < at)) return;
    const mid = api.state.get('clockwork_mid');
    api.state.set('canary_exit_at', null);
    if (mid !== null && mid !== undefined) await api.monster.remove(mid);
    forgetEgg(api);
    api.state.set('clockwork_hungry_at', null);
    api.state.set('clockwork_hungry', false);
    api.state.set('egg_wound', false);
    api.state.set('egg_fixed', false);
    api.state.set('egg_home', 'golden-tree');
    api.state.set('quarry_egg_dropped', false);
    await api.pline('With a whir of brass wings, the canary is gone.');
}

async function onTravel(api, travel) {
    if (await hatchAtExit(api, travel)) return;
    const oid = api.state.get('egg_flight_oid');
    if (oid === null || oid === undefined) return;
    const song = api.state.get('egg_song');
    api.state.set('egg_flight_oid', null);
    api.state.set('egg_song', null);
    if (api.hero().level !== HOME) {
        await close(api, song, 'same');
        return;
    }
    await close(api, song, await land(api, true));
    await hatch(api, oid);
}

function offering(api, monster) {
    const squares = [[monster.x, monster.y]];
    const hero = api.hero();
    if (Math.max(Math.abs(monster.x - hero.x), Math.abs(monster.y - hero.y)) <= 1)
        squares.push([hero.x, hero.y]);
    for (const [x, y] of squares) {
        // Only gold and real gems: glass and rocks will not do.
        const found = api.objects_at(x, y).find(item => item.id === 'gold piece'
            || (item.class === '*' && item.material === 'gemstone'));
        if (found) return found;
    }
    return null;
}

// It eats exactly one coin or one gemstone, even from a stack.
async function fold(api, monster, food) {
    if (!await api.consume(food.oid)
        || !await api.monster.remove(monster.mid)) return false;
    api.state.set('clockwork_hungry_at', null);
    api.state.set('clockwork_hungry', false);
    api.state.set('canary_exit_at', null);
    // Told first, then the egg is in the pack.
    const meal = food.id === 'gold piece' ? 'gold' : 'gem';
    await api.pline(`The canary pecks up the ${meal} with metallic clicks.`);
    await api.pline('It hops into your pack and folds into a jewel-encrusted egg.');
    // Made again from the canary, which kept its artifact (api.consume).
    const egg = await api.createObject({ id:EGG, artifact:ARTIFACT, buc:'uncursed' });
    if (!egg) {
        forgetEgg(api);
        return true;
    }
    rememberEgg(api, egg);
    api.state.set('egg_home', 'hero');
    return true;
}

// Its blink back to the hero: one of these, or by ear
// alone for a blind hero.
export const BLINK_LINES = Object.freeze([
    'You hear a whir of clockwork wings as the canary appears.',
    'With a tiny mechanical trill, the canary materializes at your side.',
    'The canary trills three bright notes, and it is beside you.',
    'A glint of gold, a tick of gears, and the canary is perched nearby.',
    'The canary sings a phrase of a half-remembered aria.',
    'Somewhere a tiny spring unwinds; the canary is here.',
    'Brass feathers flash, and the canary settles nearby.',
]);
export const BLINK_BLIND = 'You hear a whir of clockwork wings close beside you.';

const CANARY_STRAY = 6;
const CANARY_BLINK_ODDS = 10;
const BLINK_OFFSETS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

async function blinkHome(api, monster, hero) {
    for (const [dx, dy] of BLINK_OFFSETS) {
        if (await api.shove(monster.mid, hero.x + dx, hero.y + dy)) {
            await api.pline(api.hero().blind
                ? BLINK_BLIND : BLINK_LINES[api.rn2(BLINK_LINES.length)]);
            return true;
        }
    }
    return false;
}

async function onAction(api, monster) {
    if (monster.type !== CANARY || monster.mid !== api.state.get('clockwork_mid')) return true;
    const hero = api.hero();
    if (monster.phase !== 'after'
        && Math.max(Math.abs(monster.x - hero.x), Math.abs(monster.y - hero.y)) > CANARY_STRAY
        && api.rn2(CANARY_BLINK_ODDS) === 0
        && await blinkHome(api, monster, hero)) {
        return false;
    }
    if (api.moves() < api.state.get('clockwork_hungry_at')) return true;
    if (!api.state.get('clockwork_hungry')) {
        api.state.set('clockwork_hungry', true);
        await api.pline("The canary pecks at your purse, hungry for gold!");
    }
    const food = offering(api, monster);
    if (food) await fold(api, monster, food);
    return true;
}

// A fallen canary folds into a broken egg where it fell.
async function onKilled(api, monster) {
    if (monster.type !== CANARY || api.state.get('clockwork_form') !== 'canary'
        || monster.mid !== api.state.get('clockwork_mid')) return;
    const egg = await api.createObject({ id:EGG, artifact:ARTIFACT, buc:'uncursed' },
        monster.x, monster.y);
    if (!egg) {
        forgetEgg(api);
        return;
    }
    await api.setLock(egg.oid, 'broken');
    rememberEgg(api, egg);
    api.state.set('egg_fixed', false);
    api.state.set('egg_wound', false);
    api.state.set('clockwork_hungry', false);
    api.state.set('clockwork_hungry_at', null);
    api.state.set('egg_home', 'floor');
    api.state.set('canary_exit_at', null);
    await api.pline('The canary\'s clockwork recoils.');
    await api.pline('A broken jewel-encrusted egg drops to the floor.');
}

export function installEgg(api) {
    api.on('object_used', item => onUsed(api, item));
    api.on('pick_lock', attempt => onPickLock(api, attempt));
    api.on('end_turn', () => onEndTurn(api));
    api.on('level_travel', travel => onTravel(api, travel));
    api.on('level_leave', () => canaryLeaves(api, true));
    api.on('monster_action', monster => onAction(api, monster));
    api.on('monster_killed', monster => onKilled(api, monster));
}

export const eggInternals = Object.freeze({ carriedEgg, packedEggOid, hatchAtExit, canaryLeaves,
    hatch, sing, land, onUsed, onPickLock, onEndTurn, onTravel,
    offering, fold, onAction, onKilled });
