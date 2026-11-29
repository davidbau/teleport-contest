// One persistent thief and one persistent egg cross Levels 2, 4 and 5.
// Picking up the quarry egg arms a delayed encounter; the same thief steals
// that same object, opens its clasp at the theft, and carries it to the final stand.
//
// The masked stranger courts the hero before taking the egg. A melee attack
// cuts courtship short: he takes the carried egg and stands his ground.
// An unprovoked theft instead starts his flight to the workshop.

import { LEVEL_2, LEVEL_3 } from './boards_1_3.mjs';
import { THIEF_GEAR, THIEF_LAIR } from './sliding_maze.mjs';
import { WHITE_HOUSE } from './white_house.mjs';
import { roomFloor, terrainSymbol } from './map_read.mjs';

const THIEF = 'quendor:dread_pirate';
// The one egg, locked until it is picked or opened by him (or broken): the
// egg artifact.  An ordinary jeweled egg (a wish while the artifact
// exists makes one) is no concern of his.
import { isArtifactEgg as isEgg, packedEggOid } from './egg_identity.mjs';
// He comes 100 + rn2(101) turns after the egg is picked up, counting every turn
// on every level.
const GRACE_TURNS = 100;
const GRACE_HALL_EXTRA = 100;
const COUNTDOWN_SPAN = 101;
// The stranger is peaceful for STEAL_MIN + rn2(STEAL_SPAN) turns after he comes
// (drawn when he arrives); then he steals.  Meanwhile he keeps within
// COURT_DISTANCE of the hero, says something pleasant one turn in COURTESY_ODDS,
// and one turn in BLINK_ODDS is, quietly, on another square near the hero.
const STEAL_MIN = 10;
const STEAL_SPAN = 16;
const COURT_DISTANCE = 2;
const COURTESY_ODDS = 6;
// He makes at least MIN_COMMENTS pleasant remarks, COMMENT_GAP turns apart, close enough to be
// heard, before he steals; his time is up only once he has.
const MIN_COMMENTS = 2;
const COMMENT_GAP = 3;
const BLINK_ODDS = 9;
const BLINK_RANGE = 3;
// A hero who has no egg is left alone: he wanders off for WANDER_TURNS of his
// turns and is gone, to his lair.
const WANDER_TURNS = 4;

// What the peaceful stranger says to the hero (the first, to a hero who
// cannot see him, is all a blind hero hears).
const COURTESIES = Object.freeze([
    'The stranger tips a black hat and compliments you on your equipment.',
    'The stranger admires your armor. "Splendid craftsmanship," comes a muffled voice '
        + 'from behind the mask.',
    'The stranger remarks that it is fine weather for a dungeon, though a touch drafty.',
    'The stranger hums a sea shanty behind the mask.',
    'The stranger asks whether you have been lucky with treasure of late.',
    'The stranger compliments your boots and asks where you had them made.',
    'The stranger sighs that no one writes letters any more.',
    'The stranger inquires after your health, and listens most attentively.',
    'The stranger observes that the ceilings are higher than they look.',
    'The stranger polishes a stiletto on a black sleeve and wonders about the price of lamp oil.',
]);

// What the stranger does when the hero's rays, spells and missiles come this
// way: a thing for each kind of ray, a few for any other magic, a few for
// anything thrown.
const DODGE_RAYS = Object.freeze({
    'magic-missile': 'The stranger shifts aside, and the magic missiles streak harmlessly past.',
    fire: 'The stranger hops aside, and the flames only lick at the hem of a black coat.',
    cold: 'The stranger pirouettes, and the frost sweeps by.',
    sleep: 'The stranger stifles a yawn, and the sleep ray goes on its way.',
    death: 'The stranger bows low as the death ray hums over a black hat.',
    lightning: 'The stranger ducks, and the lightning cracks past.',
    'poison-gas': 'The stranger holds a handkerchief to the mask and steps out of the cloud.',
    acid: 'The stranger whisks aside, and the acid spatters the floor.',
});
const DODGE_MAGIC = Object.freeze([
    'The stranger wiggles gloved fingers, and your magic slides off like rain.',
    'The stranger is just not where your magic lands.',
    'The stranger steps aside with an apologetic little cough.',
    'The stranger glances at the glow in your hands, and it fizzles before it arrives.',
    'The stranger tips a hat, and your magic passes through the space where the stranger stood.',
    'The stranger sniffs, unimpressed, and your spell comes to nothing.',
]);
const DODGE_THROWN = Object.freeze([
    'The stranger leans aside, and your missile whistles past.',
    'With a courteous little bow, the stranger lets it fly by.',
    'The stranger steps neatly out of the way, as though it were a puddle.',
    'The stranger tilts a masked head, and the missile passes where it was.',
    'The stranger hops lightly over it.',
]);

// When he is due: the deadline drawn at pickup (100 to 200 turns on), and 100 turns more for as
// long as the hero has not yet entered the boulder hall (its layout not yet revealed), which takes
// about as long to solve: the extra is gone the moment she sees it, so a hero well into it is not
// kept waiting.
function dueMove(api) {
    const due = api.state.get('thief_due_move');
    return due === undefined || due === null ? due : due + (api.state.get('puzzle_hall_mapped')
        ? 0 : GRACE_HALL_EXTRA);
}

function armThief(api) {
    const start = api.moves();
    api.state.set('thief_stage', 'armed');
    api.state.set('thief_egg_move', start);
    api.state.set('thief_due_move', start + GRACE_TURNS + api.rn2(COUNTDOWN_SPAN));
    api.state.set('egg_home', 'hero');
}

// In the lair he strikes once (or acts for LAIR_TURNS of his turns) after
// bagging the egg, then runs for a closet.
const LAIR_STRIKES = 1, LAIR_TURNS = 8;
// He waits at his bench until the hero is this close.
const LAIR_WAKE = 3;

function distanceToHero(hero, x, y) {
    return Math.max(Math.abs(x - hero.x), Math.abs(y - hero.y));
}

// What he says as a ray, a spell or something thrown goes by him.
function dodgeLine(api, attack) {
    if (attack.kind === 'projectile') return DODGE_THROWN[api.rn2(DODGE_THROWN.length)];
    const name = attack.kind.replace(/^magic:/, '');
    return DODGE_RAYS[name] ?? DODGE_MAGIC[api.rn2(DODGE_MAGIC.length)];
}

// The peaceful stranger dodges a ray, a spell or a missile; a hero who force-fights him in melee
// makes him hostile at once, and he takes the carried egg (the blow itself then lands as any blow
// on a hostile monster). A melee blow while he escapes to his closet: one in two is parried.
async function onAttacked(api, attack) {
    if (attack.type !== THIEF) return true;
    if (attack.kind !== 'melee') {
        // the third stand: anywhere in the White House he can be shot
        if (api.state.get('thief_stage') === 'house') return true;
        if (seen(api, attack.mid)) await api.pline(dodgeLine(api, attack));
        return false;
    }
    if (api.state.get('thief_stage') === 'watching') {
        await defend(api, attack.mid,
            'The stranger\'s eyes narrow behind the mask. "I had hoped to do this more politely."');
        return true;
    }
    if (api.state.get('thief_stage') !== 'escaping') return true;
    if (api.rn2(2) !== 0) return true;
    await api.pline('The dread pirate parries your blow with a stiletto!');
    return false;
}

function inKitchen(x, y) {
    const room = WHITE_HOUSE.kitchenInterior;
    return x >= room.x1 && x <= room.x2 && y >= room.y1 && y <= room.y2;
}

// Within `range` king moves of the kitchen door.
function nearKitchenDoor(x, y, range) {
    const door = WHITE_HOUSE.kitchenDoor;
    return Math.max(Math.abs(x - door.x), Math.abs(y - door.y)) <= range;
}

// His final stand reaches the hero in the kitchen or in its doorway (on the
// door or beside it); his own ground is the kitchen and the squares within
// 2 of its door, so a fight in the doorway stays there.
const REACH_DISTANCE = 1, GROUND_DISTANCE = 2;
const withinReach = (x, y) => inKitchen(x, y) || nearKitchenDoor(x, y, REACH_DISTANCE);
const onGround = (x, y) => inKitchen(x, y) || nearKitchenDoor(x, y, GROUND_DISTANCE);

// His final stand is a duel.  There his stiletto strikes three times a turn
// (attack slots 1, 2 and 3, index.mjs); defending himself, and in his workshop, only slot 1, a
// light blow, lands; at any other time he does not hit.
const DUEL_SLOTS = [2, 3];
async function onAttackHero(api, attack) {
    if (attack.type !== THIEF) return true;
    const stage = api.state.get('thief_stage');
    // He hits to defend himself, in his workshop (the scene before he flees through the closet) and
    // in his final stand (the duel); never while he courts or runs with the egg.
    if (stage === 'defending' && attack.slot === 1 && api.state.get('egg_home') === 'thief-bag') {
        if (distanceToHero(api.hero(), attack.x, attack.y) > 1) return false;
        api.state.set('thief_stage', 'countered');
        return true;
    }
    if (stage === 'defending' || stage === 'striking') return !DUEL_SLOTS.includes(attack.slot);
    if (stage === 'house') return true;
    return false;
}

// He will not fight beside a crowd: another hostile monster the hero can
// see, within CROWD_DISTANCE of him or of the hero, and he backs off.
const CROWD_DISTANCE = 2;
function crowded(api, monster) {
    const hero = api.hero();
    return api.monsters().some(other => other.mid !== monster.mid && !other.tame && !other.peaceful
        && (Math.max(Math.abs(other.x - monster.x), Math.abs(other.y - monster.y)) <= CROWD_DISTANCE
            || distanceToHero(hero, other.x, other.y) <= CROWD_DISTANCE));
}

// Backing off: one step toward the kitchen square farthest from the hero
// (the first such square in row-major order).
async function withdraw(api, monster) {
    const hero = api.hero(), room = WHITE_HOUSE.kitchenInterior;
    let best = null, bestDistance = -1;
    for (let y = room.y1; y <= room.y2; y++) for (let x = room.x1; x <= room.x2; x++) {
        const distance = (x - hero.x) ** 2 + (y - hero.y) ** 2;
        if (distance > bestDistance) { best = [x, y]; bestDistance = distance; }
    }
    await api.step(monster.mid, ...best);
}

// His lair is on Level 4.
const THIEF_LAIR_LEVEL = 'twisty-maze';

// On his own ground, in his lair (Level 4) and in the White House (Level 5), the courtship is
// short: a hero who comes there with the egg in her pack has it taken on his first remark.  He
// does not wait out the timer drawn when the egg was picked up, nor go off "to come again when
// it is up" (leaveForNow): the timer is for the journey, not for his own rooms.
const QUICK_LEVELS = Object.freeze([THIEF_LAIR_LEVEL, 'white-house']);
const quickTheft = api => QUICK_LEVELS.includes(api.hero().level);

// The egg on this level: in the hero's pack, or lying anywhere on the floor,
// with where it is.
function findEgg(api) {
    const hero = api.hero();
    const carried = hero.inventory.find(isEgg);
    if (carried) return { ...carried, x:hero.x, y:hero.y, carried:true };
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++) {
        const egg = api.objects_at(x, y).find(isEgg);
        if (egg) return { ...egg, x, y, carried:false };
    }
    // In a container the hero carries: the module remembers the egg (egg_identity.mjs).
    const packed = packedEggOid(api);
    return packed === null ? null : { oid:packed, x:hero.x, y:hero.y, carried:true };
}

// An egg dropped inside a container (a sack, a bag, a chest) lies where nothing can see it:
// api.objects_at lists only what lies loose on the floor, and the object view has no contents.  The
// host's take and sendObject reach the egg by its id (state clockwork_oid) wherever it lies on the
// level, loose or inside any container on the floor, so he needs no container to take it: only, for
// his walk to it, to know where it is.  That is remembered (state egg_box): the turn the egg leaves
// the hero's pack and lies nowhere loose, the containers that left her pack with it (carried the
// turn before, not now: dropped, thrown or kicked), found again by object id wherever they come to
// rest; or, when none did (the egg went into a container already on the floor), the containers
// beside her.  Holding the egg again forgets them.
const CONTAINERS = Object.freeze(['sack', 'oilskin sack', 'bag of holding', 'large box', 'chest',
    'ice box']);
const isContainer = item => CONTAINERS.includes(item.id);
const EGG_BOX_RANGE = 2;

// What was seen of her pack the last turn (state egg_pack): whether she held the egg, the
// containers she carried, and the level last scanned for where the egg went.  It is state, not a
// variable: it must outlive the turn and the save.  Written only when it changes.
const packSignature = pack => `${pack.held}:${pack.boxes.join(',')}:${pack.scanned ?? null}`;

function rememberEggBox(api) {
    const held = heroHoldsEgg(api),
        boxes = (api.hero().inventory ?? []).filter(isContainer).map(item => item.oid);
    const before = api.state.get('egg_pack') ?? { held:false, boxes:[], scanned:null };
    const keep = scanned => {
        // No level scanned is no key: a save tells an absent key from a null one.
        const now = scanned === null || scanned === undefined
            ? { held, boxes } : { held, boxes, scanned };
        if (packSignature(now) !== packSignature(before)) api.state.set('egg_pack', now);
    };
    if (held) {
        if (api.state.get('egg_box')) api.state.set('egg_box', null);
        keep(null);
        return;
    }
    const stage = api.state.get('thief_stage'), form = api.state.get('clockwork_form');
    if (!['hero', 'floor'].includes(api.state.get('egg_home')) || stage === 'defeated'
        || stage === 'absent'
        // (a hatched egg: the canary is out of it, nothing was abandoned)
        || (form && form !== 'egg')) {
        keep(before.scanned);
        return;
    }
    const hero = api.hero();
    if (api.state.get('egg_box') || before.scanned === hero.level) {
        keep(before.scanned);
        return;
    }
    keep(hero.level);
    if (findEgg(api)) return;                    // loose on the floor: the ordinary dropped egg
    // The containers she carried when she last held the egg and carries no longer: wherever they
    // lie now.
    const oids = before.held ? before.boxes.filter(oid => !boxes.includes(oid)) : [];
    // None: the egg was put into a container already on the floor, beside her.
    for (let r = 0; r <= EGG_BOX_RANGE && !oids.length; r++)
        for (let y = hero.y - r; y <= hero.y + r; y++)
        for (let x = hero.x - r; x <= hero.x + r; x++) {
            if (Math.max(Math.abs(x - hero.x), Math.abs(y - hero.y)) !== r
                || !onMap(x, y)) continue;
            for (const item of api.objects_at(x, y)) if (isContainer(item)) oids.push(item.oid);
        }
    if (oids.length) api.state.set('egg_box', { level: hero.level, oids });
}

// Where the remembered containers lie on this level's floor now (the first, in row-major order):
// the place the egg is to be found.  None, when none lies here.
function eggBoxHere(api) {
    const memory = api.state.get('egg_box');
    if (!memory || memory.level !== api.hero().level) return null;
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++) {
        const item = api.objects_at(x, y).find(each => memory.oids.includes(each.oid));
        if (item) return { ...item, x, y, carried:false, box:true };
    }
    return null;
}

// His own gear, a stiletto, a bag of holding and a mask (a blindfold), is what he came with: of
// each, the last in his pack (a monster's newest things go on top, mpickobj).
function ownGear(api, mid, id) {
    return api.monster.inventory(mid).filter(item => item.id === id).at(-1) ?? null;
}
const bagOf = (api, mid) => ownGear(api, mid, 'bag of holding');

// The egg he took is his to open: a locked egg he unlocks, with the
// expertise the hero lacks.  An unlocked egg needs nothing, and a broken one
// stays broken.  Whatever its lock, an egg in his hands is mended: only an
// egg he has set right winds or sings (egg.mjs eggWorks), however the hero
// opened its clasp.
async function unlockEgg(api, egg) {
    if (!egg) return;
    api.state.set('egg_fixed', true);
    // What the hero knew of the lock is lost with the theft: she does not know its state.
    if (!egg.locked) {
        if (!egg.broken) await api.setLock(egg.oid, 'unlocked', false);
        return;
    }
    await api.setLock(egg.oid, 'unlocked', false);
    api.state.set('egg_unlocked_by_thief', true);
}

// At the theft the egg, in his pack, is opened (he has the expertise the hero lacks)
// and goes into his bag at once, unseen.  That egg is the branch's prize: the hero who
// takes it back completes Quendor (api.markPrize).  An egg the hero opens without him is
// not.
async function openAndBag(api, mid, oid) {
    api.state.set('thief_egg_oid', oid);
    await unlockEgg(api, api.monster.inventory(mid).find(item => item.oid === oid));
    const bag = bagOf(api, mid);
    if (bag) await api.monster.stow(mid, oid, bag.oid);
    api.state.set('egg_home', 'thief-bag');
    if (api.state.get('egg_box')) api.state.set('egg_box', null);      // where it lay is forgotten
    api.markPrize(oid);
}

// He keeps whatever he picks up or steals in his bag of holding: after each
// of his turns everything in his pack goes into it but his own stiletto and
// bag and mask and whatever he wears or wields (the host refuses to stow those).
// Native NetHack lets a monster take things back out of a bag it carries
// (muse.c mloot_container); they go back in.
async function stowLoot(api, mid) {
    const bag = bagOf(api, mid);
    if (!bag) return;
    const stiletto = ownGear(api, mid, 'stiletto'), mask = ownGear(api, mid, 'blindfold'),
        bagged = api.state.get('egg_home') === 'thief-bag';
    for (const item of api.monster.inventory(mid))
        if (item.oid !== bag.oid && item.oid !== stiletto?.oid && item.oid !== mask?.oid
            && (bagged || !isEgg(item)))
            await api.monster.stow(mid, item.oid, bag.oid);
}

// Whether the hero can see (or sense) the monster with this mid.  What the
// thief says and does is told only when it is seen.
function seen(api, mid) {
    return api.monsters().some(monster => monster.mid === mid);
}

// Elsewhere he enters a few steps from the egg, on a square from which he can
// walk to it: the farthest reachable floor within ENTRY_STEPS.
const ENTRY_STEPS = 6;

function walkableSquares(api, from) {
    const passable = (x, y) => {
        const symbol = terrainSymbol(api, x, y);
        return symbol === '.' || symbol === '#' || (symbol === '+'
            && api.map.getmap(x, y).flags.isopen);
    };
    const steps = new Map([[`${from.x},${from.y}`, 0]]), queue = [[from.x, from.y]];
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const [x, y] = queue[cursor], next = steps.get(`${x},${y}`) + 1;
        if (next > ENTRY_STEPS) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if ((dx || dy) && nx >= 1 && nx <= 79 && ny >= 0 && ny <= 20
                && !steps.has(`${nx},${ny}`) && passable(nx, ny)) {
                steps.set(`${nx},${ny}`, next); queue.push([nx, ny]);
            }
        }
    }
    return queue.filter(([x, y]) => steps.get(`${x},${y}`) > 1)
        .sort((a, b) => steps.get(`${b[0]},${b[1]}`) - steps.get(`${a[0]},${a[1]}`)
            || a[1] - b[1] || a[0] - b[0]);
}

function entranceCandidates(api, egg = findEgg(api)) {
    const authored = authoredEntrances(api);
    return egg ? [...authored, ...walkableSquares(api, egg)] : authored;
}

function authoredEntrances(api) {
    const level = api.hero().level;
    const board = level === LEVEL_2.id ? LEVEL_2.board : level === LEVEL_3.id
        ? LEVEL_3.board : null;
    if (!board) return [];
    const hero = api.hero();
    if (level === LEVEL_2.id) {
        // The quarry's western secret passage opens into the same cavern as
        // the golden tree. Other drawn doors lead into sealed puzzle rooms;
        // spawning there can leave the encounter permanently unreachable.
        const [x, y] = board.secret_doors[0];
        return [[x - 1, y]];
    }
    const doors = [...board.doors, ...board.secret_doors]
        .sort((a, b) => (b[0] - hero.x) ** 2 + (b[1] - hero.y) ** 2
            - (a[0] - hero.x) ** 2 - (a[1] - hero.y) ** 2);
    const result = [];
    for (const [x, y] of doors) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const candidate = [x + dx, y + dy];
        // A closed doorway is scenery for the entrance, not a valid arrival
        // square: placing him on it can strand him behind that door.
        result.push(candidate);
    }
    return result;
}

async function takeEgg(api, mid, oid, fromPack) {
    if (!await api.monster.take(mid, oid)) return false;
    await openAndBag(api, mid, oid);
    await api.monster.name(mid, 'the dread pirate');
    if (fromPack)
        await api.pline('Suddenly you realize that you are missing your Jewel-Encrusted Egg!');
    return true;
}

async function defend(api, mid, line) {
    if (line && seen(api, mid)) await api.pline(line);
    const oid = packedEggOid(api);
    if (oid !== null) await takeEgg(api, mid, oid, true);
    await api.monster.anger(mid);
    api.state.set('thief_stage', 'defending');
}

// How long he runs, once he has the egg, before he is gone to his lair.
const FLEE_TURNS = 6;

async function startFlight(api, mid) {
    api.state.set('thief_stage', 'fleeing');
    api.state.set('thief_flee_until', api.moves() + FLEE_TURNS);
    await api.monster.flee(mid, FLEE_TURNS + 2);
}

async function steal(api, mid, oid, fromPack) {
    if (!await takeEgg(api, mid, oid, fromPack)) return false;
    await api.monster.anger(mid);
    await startFlight(api, mid);
    return true;
}


const onMap = (x, y) => x >= 1 && x <= 79 && y >= 0 && y <= 20;

// The next square on the shortest walkable path (open floor, corridor, open doors; no
// diagonal through a doorway) from `from` to a square within `range` of `to`, or null if
// there is none: he comes to the hero or the egg on purpose, round walls and through doors,
// where a greedy api.step would stick against the first wall.
function pathStep(api, from, to, range) {
    const symbol = (x, y) => terrainSymbol(api, x, y);
    const passable = (x, y) => {
        const s = symbol(x, y);
        return s === '.' || s === '#' || (s === '+' && api.map.getmap(x, y).flags.isopen);
    };
    const near = (x, y) => Math.max(Math.abs(x - to.x), Math.abs(y - to.y)) <= range;
    if (near(from.x, from.y)) return null;
    const seen = new Map([[`${from.x},${from.y}`, null]]), queue = [[from.x, from.y]];
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const [x, y] = queue[cursor];
        // The nearer to the goal first, so that of equal paths the straightest is taken.
        const offsets = [];
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) if (dx || dy) offsets.push([dx, dy]);
        offsets.sort((a, b) => (x + a[0] - to.x) ** 2 + (y + a[1] - to.y) ** 2
            - (x + b[0] - to.x) ** 2 - (y + b[1] - to.y) ** 2);
        for (const [dx, dy] of offsets) {
            const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
            if (!onMap(nx, ny) || seen.has(key) || !passable(nx, ny)) continue;
            if (dx && dy && (symbol(x, y) === '+' || symbol(nx, ny) === '+')) continue;
            seen.set(key, [x, y]);
            if (near(nx, ny)) {
                // Back along the path to the first step.
                let step = [nx, ny], before = seen.get(key);
                while (before && !(before[0] === from.x && before[1] === from.y)) {
                    step = before;
                    before = seen.get(`${before[0]},${before[1]}`);
                }
                return step;
            }
            queue.push([nx, ny]);
        }
    }
    return null;
}

// One step toward `to` (to within `range` of it) by pathStep, falling back to a greedy step.
async function approach(api, monster, to, range) {
    const next = pathStep(api, monster, to, range);
    if (next) return await api.step(monster.mid, ...next);
    return await api.step(monster.mid, to.x, to.y);
}

// The peaceful stranger's turn.  `false` keeps NetHack's AI off him; `true` lets
// it run (as it does when he flees).
async function courtStep(api, monster) {
    const hero = api.hero();
    const egg = findEgg(api);
    if (!egg) {
        // No egg in her pack or loose on the floor.  It may lie in a container she dropped here: he
        // goes to where it is remembered, and takes the egg out of it (the host's take finds it by
        // its id wherever it lies on the level, and refuses when it is not here).  With nowhere
        // remembered he tries the same.
        const box = eggBoxHere(api);
        if (box && distanceToHero(box, monster.x, monster.y) > 1) {
            await approach(api, monster, box, 1);
            return false;
        }
        const oid = api.state.get('clockwork_oid');
        if (oid !== null && oid !== undefined && await steal(api, monster.mid, oid,
            false)) return true;
        return await wanderOff(api, monster);
    }
    // The egg lies on the floor of this level, dropped: he goes to it and takes it.
    if (!egg.carried) {
        if (distanceToHero({ x:egg.x, y:egg.y }, monster.x, monster.y) <= 1) {
            await steal(api, monster.mid, egg.oid, false);
            return true;
        }
        await approach(api, monster, { x:egg.x, y:egg.y }, 1);
        return false;
    }
    api.state.set('thief_gone_turns', 0);
    const visible = seen(api, monster.mid), comments = api.state.get('thief_comments') ?? 0;
    const quick = quickTheft(api);
    // Come again (followHero): beside her, and when his time is up, one remark, the egg, and gone.
    if (api.state.get('thief_snatch') && !quick) {
        // She is gone from where he came to her: he idles, and does not follow.
        if (!withHaunt(api)) return false;
        if (distanceToHero(hero, monster.x, monster.y) > 1) {
            await approach(api, monster, hero, 1);
            return false;
        }
        if (api.moves() < (api.state.get('thief_steal_at') ?? 0)) return false;
        if (hero.blind || visible)
            await api.pline(hero.blind ? COURTESIES[0] : COURTESIES[api.rn2(COURTESIES.length)]);
        api.state.set('thief_comments', comments + 1);
        api.state.set('thief_comment_at', api.moves());
        if (!await steal(api, monster.mid, egg.oid, true)) return false;
        api.state.set('thief_snatch', false);
        await departWithEgg(api, monster.mid);
        return false;
    }
    // He came for a dropped egg she has picked up again, and her time is not yet up: he has said
    // his pleasant things, and goes, to come again when it is.  Not on his own ground: there he
    // steals.
    if (!quick && api.moves() < (dueMove(api) ?? 0)
        && comments >= MIN_COMMENTS) return await leaveForNow(api, monster);
    // His time is up, and he has said his pleasant things: he comes beside her, says another
    // pleasant thing (the third or later), and as she listens the egg is gone from her pack: she
    // realizes it at once. On his own ground (quick) there is no waiting: the first remark is the
    // last.
    if (quick || (api.moves() >= (api.state.get('thief_steal_at') ?? 0)
        && comments >= MIN_COMMENTS)) {
        if (distanceToHero(hero, monster.x, monster.y) > 1) {
            await approach(api, monster, hero, 1);
            return false;
        }
        // Remarks are COMMENT_GAP or more turns apart, this one too: he waits, if it takes longer.
        if (!quick && api.moves() - (api.state.get('thief_comment_at')
            ?? -COMMENT_GAP) < COMMENT_GAP) return false;
        if (hero.blind || visible)
            await api.pline(hero.blind ? COURTESIES[0] : COURTESIES[api.rn2(COURTESIES.length)]);
        api.state.set('thief_comments', comments + 1);
        api.state.set('thief_comment_at', api.moves());
        await steal(api, monster.mid, egg.oid, true);
        return true;
    }
    // Close enough to be heard (or seen), he says something pleasant: the first as soon as he is
    // there, the next COMMENT_GAP turns later, until he has made MIN_COMMENTS; after that, now and
    // then.
    if ((hero.blind || visible) && distanceToHero(hero, monster.x, monster.y) <= COURT_DISTANCE) {
        const last = api.state.get('thief_comment_at') ?? -COMMENT_GAP;
        const due = comments < MIN_COMMENTS
            ? api.moves() - last >= COMMENT_GAP : api.rn2(COURTESY_ODDS) === 0;
        if (due) {
            await api.pline(hero.blind ? COURTESIES[0] : COURTESIES[api.rn2(COURTESIES.length)]);
            api.state.set('thief_comments', comments + 1);
            api.state.set('thief_comment_at', api.moves());
        }
    }
    if (api.rn2(BLINK_ODDS) === 0) {
        // Quietly on another square near the hero.
        for (let tries = 0; tries < 6; tries++) {
            const x = hero.x + api.rn2(2 * BLINK_RANGE + 1) - BLINK_RANGE,
                y = hero.y + api.rn2(2 * BLINK_RANGE + 1) - BLINK_RANGE;
            if (!onMap(x, y)) continue;
            if ((x !== hero.x || y !== hero.y) && await api.shove(monster.mid, x, y)) return false;
        }
    }
    if (distanceToHero(hero, monster.x, monster.y) > COURT_DISTANCE) await approach(api, monster,
        hero, COURT_DISTANCE);
    return false;
}

// Her time with the egg is not up: he strolls off, and after a few turns is gone, saying nothing;
// he comes again when it is (stage 'armed').
async function leaveForNow(api, monster) {
    const turns = (api.state.get('thief_leave_turns') ?? 0) + 1;
    api.state.set('thief_leave_turns', turns);
    if (turns < WANDER_TURNS) {
        const hero = api.hero();
        await api.step(monster.mid, Math.min(79, Math.max(1, 2 * monster.x - hero.x)),
            Math.min(20, Math.max(0, 2 * monster.y - hero.y)));
        return false;
    }
    api.state.set('thief_leave_turns', 0);
    await api.monster.remove(monster.mid);
    api.state.set('thief_mid', null);
    api.state.set('thief_stage', 'armed');
    api.state.set('thief_comments', 0);
    return false;
}

// The hero has no egg: he strolls away from her, and after a few turns is gone to his lair, saying
// nothing, peaceful as he was; he will court her there if she comes with the egg.
async function wanderOff(api, monster) {
    const turns = (api.state.get('thief_gone_turns') ?? 0) + 1;
    api.state.set('thief_gone_turns', turns);
    if (turns < WANDER_TURNS) {
        const hero = api.hero();
        const away = [Math.min(79, Math.max(1, 2 * monster.x - hero.x)),
            Math.min(20, Math.max(0, 2 * monster.y - hero.y))];
        await api.step(monster.mid, ...away);
        return false;
    }
    api.state.set('thief_gone_turns', 0);
    await sendToLair(api, monster.mid);
    return false;
}

async function summonThief(api, egg = findEgg(api), { quiet = false } = {}) {
    for (const [x, y] of entranceCandidates(api, egg)) {
        const thief = await api.monster.create({ id:THIEF, peaceful:true,
            inventory:THIEF_GEAR.map(item => ({ ...item })) }, x, y);
        if (!thief) continue;
        startCourting(api, thief.mid, egg?.carried);
        if (api.state.get('thief_snatch')) api.state.set('thief_snatch', false);
        // He has come for the egg she carries: from now on he follows her (followHero).
        if (egg?.carried) api.state.set('thief_followed', true);
        // He comes in at the quarry passage, often out of the hero's sight.
        if (!quiet && seen(api, thief.mid))
            await api.pline('A masked stranger in black enters the room.');
        return thief;
    }
    return null;
}

// A visit begins: he courts afresh.  A stranger who comes for an egg the hero carries steals it
// after a time; one who comes for a dropped egg goes to it (courtStep).
function startCourting(api, mid, carried) {
    api.state.set('thief_mid', mid);
    api.state.set('thief_stage', 'watching');
    api.state.set('thief_watch_turns', 0);
    api.state.set('thief_gone_turns', 0);
    api.state.set('thief_pack_noticed', false);
    api.state.set('thief_comments', 0);
    if (carried) api.state.set('thief_steal_at', api.moves() + STEAL_MIN + api.rn2(STEAL_SPAN));
}

// He follows her everywhere.  After his first visit (he has come for the egg she carries, state
// thief_followed), while he is not with her and she carries the egg, at the end of each of her
// moves that takes time (end_turn with timeSpent), not on his own ground (his lair, the White
// House: there the quick theft governs) and not once he has the egg or is beaten or retired (stage
// 'watching' only), he may come to her.  He is not with her when he is not on her level (sent on
// ahead to his lair as she left, or left behind on another level), or when, come to her this way,
// she has left the place he came to her in (withHaunt, below).
//  - A move that brings her into a room (her square's roomno is a room, ROOMOFFSET 3 or more, not
//    its wall or doorway (edge), and not the room she was last in, state hero_room, which a level
//    change also changes): one in ROOM_ODDS (api.rn2(4)), he is already in it, on a random square
//    of its floor (map_read roomFloor) other than hers, not beside her when any is not.
//  - Any other move: one in NEARBY_ODDS (api.rn2(50)), he is a few squares off, NEARBY_MIN to
//    NEARBY_MAX king moves from her, on floor, corridor or an open doorway she could walk to within
//    ENTRY_STEPS, out of her sight when any such square is.
// The one roll is drawn only when the conditions hold, the room roll instead of the nearby roll on
// a room-entry move.  Then, in order: rn2(n) picks the square among the n candidates (the next in
// order is tried when one is refused); api.monster.create makes him there (makemon's draws); and
// rn2(SNATCH_SPAN) sets his time to steal, SNATCH_MIN + rn2(SNATCH_SPAN), 2 to 4 turns on (state
// thief_steal_at, with thief_snatch set).  Where he came to her is remembered (state thief_haunt):
// the room, or the square he stands on.
// This time he does not court.  While she is in that room, or within HAUNT_RANGE (5) king moves of
// that square, he comes beside her, and when his time is up he makes one pleasant remark (heard as
// any remark is), takes the egg as any theft does, and is gone with it to his lair at once, as when
// his flight ends (departWithEgg: the "plover!" cry to a hero who sees him, the egg in his bag, his
// Level 4 scene ahead).  Once she is elsewhere he does not follow: he idles where he is, and he is
// not with her, so the rolls above are drawn again; one that comes up moves him (api.shove, 0 RNG)
// to the new square, with a new place remembered and his time to steal unchanged.  When she comes
// back to where he is, he goes on (his 2 to 4 turns are counted from his coming, never begun
// again).  Until he has the egg he can be fought as the courting stranger can (onAttacked), and a
// hero who leaves the level sends him on ahead with no theft (onLeave, which ends thief_snatch).
// No "enters the room": he is simply there.  A hero who sees him is told so (one of REAPPEARANCES,
// rn2 drawn as it is told); one who does not is told when he first comes into view (state
// thief_reappeared, set at each such appearance, cleared when told or when he goes).
//
// He cannot be brought from where he is: a monster migrating to his lair arrives only with the
// hero (api.monster.transfer redirects it, losedogs places it when she next arrives there), and
// one resting on another stored level is out of reach (current, shove and remove see only this
// level).  So he comes as a fresh actor with his own gear (THIEF_GEAR, makemon's draws), and the
// one left elsewhere, the same pirate, is stale: wherever he turns up he is gone at once,
// silently, with what he carries (purgeStale, onAction).
const ROOM_ODDS = 4, NEARBY_ODDS = 50, NEARBY_MIN = 3, NEARBY_MAX = 5;
const SNATCH_MIN = 2, SNATCH_SPAN = 3, HAUNT_RANGE = 5;
const ROOMOFFSET = 3;
// What she is told when she sees him there again: one of the lines that fit, in list order, drawn
// rn2(n) over the n that fit.  The first fits only when he stands next to a wall: one of the eight
// squares around him is a wall by getmap's mapchr ('-' for every horizontal, corner, T, cross or
// drawbridge wall, '|' a vertical one; not a door, a secret door, iron bars, a tree or rock).
const REAPPEARANCES = Object.freeze([
    'The stranger in black is leaning against the wall.',
    'You notice the masked stranger in black.',
    'A familiar figure in black idles nearby.',
    'The stranger in black is here, admiring the ceiling.',
]);
const AGAINST_WALL = 0;

function besideWall(api, x, y) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || !onMap(x + dx, y + dy)) continue;
        if (['-', '|'].includes(api.map.getmap(x + dx, y + dy).mapchr)) return true;
    }
    return false;
}

// The room the hero is inside (her level and roomno), or null in a corridor, a doorway or on no
// room's floor.
function heroRoom(api) {
    const hero = api.hero(), square = api.map.getmap(hero.x, hero.y);
    return square.roomno >= ROOMOFFSET && !square.edge ? `${hero.place}#${square.roomno}` : null;
}

async function followHero(api) {
    if (!api.state.get('thief_followed')) return false;
    const room = heroRoom(api), last = api.state.get('hero_room') ?? null;
    const entered = room !== null && room !== last;
    if (entered) api.state.set('hero_room', room);
    const mid = api.state.get('thief_mid'), here = mid ? api.monster.current(mid) : null;
    if (api.state.get('thief_stage') !== 'watching'
        || thiefHadEgg(api) || quickTheft(api) || !heroHoldsEgg(api)
        || (here && (!api.state.get('thief_snatch') || withHaunt(api)))) return false;
    if (api.rn2(entered ? ROOM_ODDS : NEARBY_ODDS) !== 0) return false;
    const squares = entered ? roomSquares(api) : await nearbySquares(api);
    if (!squares.length) return false;
    const first = api.rn2(squares.length);
    for (let k = 0; k < squares.length; k++) {
        const [x, y] = squares[(first + k) % squares.length];
        const haunt = entered ? { room } : { x, y };
        // Idle on this level, out of her way: moved (0 RNG), his time to steal unchanged.
        if (here) {
            if (!await api.shove(mid, x, y)) continue;
            api.state.set('thief_haunt', haunt);
            api.state.set('thief_reappeared', true);
            await noticeReappearance(api);
            return true;
        }
        const thief = await api.monster.create({ id:THIEF, peaceful:true,
            inventory:THIEF_GEAR.map(item => ({ ...item })) }, x, y);
        if (!thief) continue;
        startCourting(api, thief.mid, false);
        api.state.set('thief_snatch', true);
        api.state.set('thief_steal_at', api.moves() + SNATCH_MIN + api.rn2(SNATCH_SPAN));
        api.state.set('thief_haunt', haunt);
        api.state.set('thief_reappeared', true);
        await noticeReappearance(api);
        return true;
    }
    return false;
}

// Whether she is where he came to her (state thief_haunt): in the room he appeared in, or within
// HAUNT_RANGE king moves of the square he appeared on.
function withHaunt(api) {
    const haunt = api.state.get('thief_haunt');
    if (!haunt) return true;
    if (haunt.room) return heroRoom(api) === haunt.room;
    return distanceToHero(api.hero(), haunt.x, haunt.y) <= HAUNT_RANGE;
}

// His room's floor but her square, not beside her when any such square is not.
function roomSquares(api) {
    const hero = api.hero();
    const floor = roomFloor(api, hero.x, hero.y).filter(([x, y]) => (x !== hero.x || y !== hero.y)
        && !api.monsterAt(x, y));
    const apart = floor.filter(([x, y]) => distanceToHero(hero, x, y) > 1);
    return apart.length ? apart : floor;
}

// NEARBY_MIN to NEARBY_MAX king moves from her, where she could walk, in walkableSquares order;
// out of her sight when any is.
async function nearbySquares(api) {
    const hero = api.hero(), squares = [];
    for (const [x, y] of walkableSquares(api, hero)) {
        const distance = distanceToHero(hero, x, y);
        if (distance >= NEARBY_MIN && distance <= NEARBY_MAX && !api.monsterAt(x, y))
            squares.push([x, y]);
    }
    const hidden = [];
    for (const [x, y] of squares) if (!await api.map.canSee(x, y)) hidden.push([x, y]);
    return hidden.length ? hidden : squares;
}

// The hero sees him come again: she is told, once.
async function noticeReappearance(api) {
    if (!api.state.get('thief_reappeared')) return;
    const mid = api.state.get('thief_mid');
    if (api.state.get('thief_stage') !== 'watching' || !mid || !api.monster.current(mid)) {
        api.state.set('thief_reappeared', false);
        return;
    }
    if (api.hero().blind || !seen(api, mid)) return;
    api.state.set('thief_reappeared', false);
    const { x, y } = api.monster.current(mid);
    const lines = REAPPEARANCES.filter((line, n) => n !== AGAINST_WALL || besideWall(api, x, y));
    await api.pline(lines[api.rn2(lines.length)]);
}

// Every pirate on this level but the one he is (state thief_mid) is a stale one left elsewhere
// when he came to the hero again (followHero): he is gone, silently.  (Only once he follows her.)
async function purgeStale(api) {
    if (!api.state.get('thief_followed')) return;
    const mid = api.state.get('thief_mid');
    for (let y = 0; y <= 20; y++) for (let x = 1; x <= 79; x++) {
        const monster = api.monsterAt(x, y);
        if (monster && monster.type === THIEF && monster.mid !== mid)
            await api.monster.remove(monster.mid);
    }
}

// Sends him to his workbench: from another level he migrates there
// (api.monster.transfer); on Level 4 itself, where a transfer to the level
// he is on would leave him nowhere, he is moved to it (api.shove).  Whether
// he is there (or on his way).
async function sendToLair(api, mid) {
    if (api.hero().level !== THIEF_LAIR_LEVEL)
        return await api.monster.transfer(mid, THIEF_LAIR_LEVEL, ...THIEF_LAIR.workbench);
    const current = api.monster.current(mid);
    const [wx, wy] = THIEF_LAIR.workbench;
    return Boolean(current) && ((current.x === wx && current.y === wy)
        || await api.shove(mid, wx, wy));
}

// He has run for a few turns with the egg: he cries plover and is gone to his lair with it.
// Already on Level 4 (his lair), where sending him to his workbench would only put him back at
// his bench, he cries plover and is at one of his closets instead (closetEscape): his escape has
// begun, and escapeStep opens its seam on his next turn.  Not as the hero leaves the level
// (`leaving`, from level_leave): then he goes to his bench, to play his scene when she is back.
async function departWithEgg(api, mid, { quiet = false, leaving = false } = {}) {
    const visible = seen(api, mid);
    const hp = api.monster.current(mid).hp;
    const closet = !leaving && api.hero().level === THIEF_LAIR_LEVEL
        ? await closetEscape(api, mid) : null;
    if (!closet && !await sendToLair(api, mid)) return false;
    api.state.set('thief_workshop_hp', hp);
    api.state.set('thief_stage', closet ? 'escaping' : 'lair');
    if (visible && !quiet)
        await api.pline('The dread pirate tips his hat, cries "plover!", and vanishes '
            + 'with the jewel-encrusted egg.');
    return true;
}

// He is put on the square inside the secret door of the closet whose door is farthest from the
// hero (king moves; of equal distances the first in THIEF_LAIR.closets, north to south), or, that
// square taken, the next farthest (api.shove, 0 RNG); that closet is his (state thief_closet, 1 to
// 3).  The closet he is in, or null when every inside square is taken: then his workbench.
async function closetEscape(api, mid) {
    const hero = api.hero(), current = api.monster.current(mid);
    const order = THIEF_LAIR.closets.map((closet, index) => index)
        .sort((a, b) => distanceToHero(hero, ...THIEF_LAIR.closets[b].door)
            - distanceToHero(hero, ...THIEF_LAIR.closets[a].door) || a - b);
    for (const index of order) {
        const [x, y] = THIEF_LAIR.closets[index].door, inside = [x + 1, y];
        if ((current.x === inside[0] && current.y === inside[1])
            || await api.shove(mid, ...inside)) {
            api.state.set('thief_closet', index + 1);
            return index + 1;
        }
    }
    return null;
}

// Wounded below half, with the egg, he teleports out whatever the stage: before the workshop, to
// his lair; in the workshop or on his way to the closet, to the White House.  Only at the third
// stand, anywhere on the White House level (stage 'house'), can he be shot, killed or retired.
const WORKSHOP_STAGES = ['lair', 'striking', 'escaping'];
function carryingAway(api, stage) {
    return stage === 'fleeing' || stage === 'countered'
        || ((stage === 'defending' || WORKSHOP_STAGES.includes(stage))
        && api.state.get('egg_home') === 'thief-bag');
}

async function vanishToHouse(api, mid) {
    const visible = seen(api, mid);
    if (!await api.monster.transfer(mid, 'white-house', ...WHITE_HOUSE.thiefLanding)) return false;
    api.state.set('thief_workshop_hp', null);
    api.state.set('thief_stage', 'house');
    api.state.set('thief_seen_house', false);
    if (visible)
        await api.pline('The dread pirate gives the egg\'s golden key a twist, cries "xyzzy!", '
            + 'and vanishes.');
    return true;
}

async function escapeIfWounded(api, stage) {
    const pending = api.state.get('thief_escape_wounded');
    if (!pending && !carryingAway(api, stage)) return false;
    const mid = api.state.get('thief_mid'), mon = api.monster.current(mid);
    if (!mon) return false;
    const workshop = WORKSHOP_STAGES.includes(stage), previous = api.state.get('thief_workshop_hp');
    if (pending || (2 * mon.hp < mon.max_hp && (!workshop || mon.hp < previous))) {
        let gone;
        if (workshop) gone = await vanishToHouse(api, mid);
        else if (api.state.get('egg_home') === 'thief-bag') gone = await departWithEgg(api, mid);
        else {
            gone = await sendToLair(api, mid);
            if (gone) api.state.set('thief_stage', 'watching');
        }
        api.state.set('thief_escape_wounded', !gone);
        return true;
    }
    if (workshop && previous !== mon.hp) api.state.set('thief_workshop_hp', mon.hp);
    return false;
}

// Escaping, he runs to the square inside his closet's secret door, then in
// one turn opens it and slips through onto the closet's corridor; on his
// next turn the closet's trap carries him to the White House.
async function escapeStep(api, monster) {
    const closet = THIEF_LAIR.closets[(api.state.get('thief_closet') ?? 1) - 1];
    if (monster.x <= closet.corridor[0]) {
        await vanishToHouse(api, monster.mid);
        return false;
    }
    const inside = [closet.door[0] + 1, closet.door[1]];
    if (monster.x === inside[0] && monster.y === inside[1]) {
        const opened = await api.map.setStructure(...closet.door, 'open door');
        // Told only to a hero who sees him: the seam opens and he slips through.
        // One who cannot see him feels the seam only when standing beside it.
        const visible = seen(api, monster.mid), hero = api.hero();
        if (opened) {
            const beside = Math.abs(hero.x - closet.door[0]) <= 1
                && Math.abs(hero.y - closet.door[1]) <= 1;
            if (visible) await api.pline('A seam opens in the workshop wall!');
            else if (beside) await api.pline('You feel a narrow seam.');
        }
        if ((opened || api.map.getmap(...closet.door).flags.isopen)
            && await api.shove(monster.mid, ...closet.corridor) && visible)
            await api.pline('The dread pirate slips into a tiny dark closet.');
        return false;
    }
    await api.step(monster.mid, ...inside);
    return false;
}

// Whatever state a checkpoint, a scenario or an interrupted scene left him in, he is here, the hero
// holds the egg, and he has not yet taken it: then he is the courting stranger, and he steals as
// one.  (A scenario that hands the hero the egg without the pickup, or a pirate set at his bench
// before his scene, must not leave him pacing, striking or wandering off with the egg still in her
// pack.)
const NOT_YET_STOLEN = Object.freeze(['dormant', 'armed', 'absent', 'away', 'reset', 'lair',
    'striking', 'escaping']);
const heroHoldsEgg = api => Boolean(api.hero().inventory?.find(isEgg))
    || packedEggOid(api) !== null;
function reconcileStage(api, stage) {
    if (!NOT_YET_STOLEN.includes(stage) || thiefHadEgg(api) || !heroHoldsEgg(api)) return stage;
    if (api.state.get('thief_snatch')) api.state.set('thief_snatch', false);
    api.state.set('thief_stage', 'watching');
    api.state.set('thief_watch_turns', 0);
    api.state.set('thief_gone_turns', 0);
    api.state.set('thief_pack_noticed', false);
    api.state.set('thief_comments', 0);
    api.state.set('thief_steal_at', api.moves());
    return 'watching';
}

async function onAction(api, monster) {
    if (monster.type !== THIEF) return true;
    // A stale pirate (followHero) that turned up after all: gone at once.
    if (api.state.get('thief_followed') && monster.mid !== api.state.get('thief_mid')) {
        await api.monster.remove(monster.mid);
        return false;
    }
    // Retiring: no blow, no move, until the end of the turn.
    if (api.state.get('thief_retiring')) return monster.phase === 'after';
    const stage = reconcileStage(api, api.state.get('thief_stage'));
    if (await escapeIfWounded(api, stage)) return false;
    if (monster.phase === 'after') return await afterAction(api, monster, stage);
    if (stage === 'watching') {
        // Back again, he comes into her view: she is told before he says anything.
        await noticeReappearance(api);
        // Courtship owns this action, so the ordinary after-action hook may not run.
        await stowLoot(api, monster.mid);
        return await courtStep(api, monster);
    }
    if (stage === 'fleeing') {
        // He runs (NetHack's AI, flee for FLEE_TURNS + 2), and is gone to his lair when the time
        // comes.
        if (api.moves() >= (api.state.get('thief_flee_until') ?? 0)
            && await departWithEgg(api, monster.mid)) return false;
        return true;
    }
    // He brought the egg to his lair, already in his bag, and waits at his bench (NetHack's AI kept
    // off him) however long the hero is elsewhere on the level; when she comes within LAIR_WAKE
    // squares his scene begins.
    if (stage === 'lair' && api.state.get('egg_home') === 'thief-bag') {
        if (distanceToHero(api.hero(), monster.x, monster.y) > LAIR_WAKE) return false;
        startStriking(api);
    }
    if (api.state.get('thief_stage') === 'striking'
        && distanceToHero(api.hero(), monster.x, monster.y) <= 1)
        api.state.set('thief_strikes', (api.state.get('thief_strikes') ?? 0) + 1);
    if (stage === 'escaping') return await escapeStep(api, monster);
    if (stage === 'house') {
        // His final stand is in the kitchen: he fights the hero there or in
        // its doorway, only one on one; with the hero beyond reach he waits
        // in the kitchen, stepping back into it from the doorway.
        const hero = api.hero();
        if (!withinReach(hero.x, hero.y)) {
            if (!inKitchen(monster.x, monster.y)) await api.step(monster.mid,
                ...WHITE_HOUSE.thiefLanding);
            return false;
        }
        if (crowded(api, monster)) {
            await withdraw(api, monster);
            return false;
        }
        return true;
    }
    return stage !== 'defeated';
}

function startStriking(api) {
    api.state.set('thief_stage', 'striking');
    api.state.set('thief_strikes', 0);
    api.state.set('thief_fight_turns', 0);
}

async function afterAction(api, monster, stage) {
    await stowLoot(api, monster.mid);
    if (stage === 'countered') {
        await startFlight(api, monster.mid);
    } else if (stage === 'striking') {
        const turns = (api.state.get('thief_fight_turns') ?? 0) + 1;
        api.state.set('thief_fight_turns', turns);
        // He runs for the wall first; the seam opens only when he reaches it.
        if ((api.state.get('thief_strikes') ?? 0) >= LAIR_STRIKES || turns >= LAIR_TURNS)
            api.state.set('thief_stage', 'escaping');
    } else if (stage === 'house' && !onGround(monster.x, monster.y)) {
        await api.shove(monster.mid, ...WHITE_HOUSE.thiefLanding);
    }
    return true;
}

// There is one thief.  A stranger the hero leaves behind on the level where he came for the egg,
// the egg still in the hero's pack, goes on ahead to his lair (migrating, 0 RNG) and waits there
// for it. The hero leaves a level with the egg abandoned on it, loose on the floor or inside any
// container lying on the floor, however it got there (dropped, thrown, kicked): while the pirate is
// neither beaten nor retired, the egg is his, and it is never left behind to lie on a level she
// will not see again.  It is found by its id (state clockwork_oid), so it matters not where on the
// level it lies.
//  - A pirate on this level takes it where it lies (the host's take) and goes with it to his lair,
//    silently.
//  - Otherwise (he has not yet come, or rests in his lair, out of reach of api.monster.transfer)
//    the egg is sent to his lair (api.sendObject): it arrives when the hero next comes there, and
//    he takes it then (deliverSentEgg).  The host refuses when the egg is not lying on this level
//    (it is elsewhere, or a monster has it): nothing is done.
async function claimDroppedEgg(api) {
    const stage = api.state.get('thief_stage'), form = api.state.get('clockwork_form');
    // beaten or retired; or never coming
    if (stage === 'defeated' || stage === 'absent') return false;
    // not yet taken from the tree, or already his
    if (!['hero', 'floor'].includes(api.state.get('egg_home'))) return false;
    // hatched: nothing was abandoned
    if (form && form !== 'egg') return false;
    if (heroHoldsEgg(api)) return false;
    const oid = api.state.get('clockwork_oid');
    if (oid === null || oid === undefined) return false;
    const mid = api.state.get('thief_mid');
    if (mid && api.monster.current(mid)) {
        // refused: it does not lie on this level
        if (!await steal(api, mid, oid, false)) return false;
        api.state.set('egg_box', null);
        await departWithEgg(api, mid, { quiet: true, leaving: true });
        return true;
    }
    if (!await api.sendObject(oid, THIEF_LAIR_LEVEL)) return false;
    api.state.set('thief_egg_oid', oid);
    api.state.set('egg_home', 'sent');
    api.state.set('egg_box', null);
    return true;
}

// A pirate made at his bench (or the nearest open square), for an egg sent to his lair before he
// had come.
async function placePirate(api) {
    const [wx, wy] = THIEF_LAIR.workbench;
    for (const [x, y] of [[wx, wy], ...walkableSquares(api, { x:wx, y:wy })]) {
        const thief = await api.monster.create({ id:THIEF, peaceful:true,
            inventory:THIEF_GEAR.map(item => ({ ...item })) }, x, y);
        if (thief) {
            api.state.set('thief_mid', thief.mid);
            return thief;
        }
    }
    return null;
}

// The egg sent to his lair (claimDroppedEgg) has arrived, at a random spot, with the hero: he is
// there already, or came with her, or is made at his bench; he takes the egg at once, as the
// arrival ends, before it is seen, and his scene begins as for any stolen egg.  If he cannot, the
// egg lies loose and is the ordinary dropped egg again.  Tried every turn on his level until the
// egg is delivered.
async function deliverSentEgg(api) {
    if (api.state.get('egg_home') !== 'sent' || api.hero().level !== THIEF_LAIR_LEVEL) return;
    const oid = api.state.get('clockwork_oid');
    let mid = api.state.get('thief_mid');
    if (!mid || !api.monster.current(mid)) mid = (await placePirate(api))?.mid ?? null;
    if (mid && await takeEgg(api, mid, oid, false)) {
        await api.monster.anger(mid);
        api.state.set('thief_workshop_hp', api.monster.current(mid).hp);
        api.state.set('thief_stage', 'lair');
        return;
    }
    if (findEgg(api)) api.state.set('egg_home', 'floor');
}

async function onLeave(api) {
    if (await claimDroppedEgg(api)) return;
    const stage = api.state.get('thief_stage'), mid = api.state.get('thief_mid');
    if ((stage !== 'watching' && stage !== 'fleeing') || !api.monster.current(mid)) return;
    // Running with the egg when the hero leaves: he is gone to his lair at once.
    if (stage === 'fleeing') {
        await departWithEgg(api, mid, { leaving: true });
        return;
    }
    // Left behind with the egg in the hero's pack: he goes on ahead, as he was, and waits for it
    // there.
    if (!findEgg(api)?.carried) return;
    // Come again to snatch it, and left before he could: no theft; he goes on ahead as ever.
    if (api.state.get('thief_snatch')) api.state.set('thief_snatch', false);
    await sendToLair(api, mid);
}

async function onTravel(api) {
    await purgeStale(api);
    const stage = api.state.get('thief_stage');
    if (api.hero().level !== THIEF_LAIR_LEVEL) {
        if (stage === 'escaping') api.state.set('thief_stage', 'reset');
        return;
    }
    await deliverSentEgg(api);
    await resumeThief(api);
}

// A thief whose escape was interrupted (the hero left Level 4) goes back to
// his workbench and plays his scene again; if he cannot be put there (he
// came back with the hero, or the bench is occupied), he resumes his escape
// from where he stands.  Retried every turn on Level 4 until one works.
async function resumeThief(api) {
    if (api.state.get('thief_stage') !== 'reset' || api.hero().level !== THIEF_LAIR_LEVEL) return;
    const mid = api.state.get('thief_mid');
    const current = api.monster.current(mid);
    if (!current) return;
    const [wx, wy] = THIEF_LAIR.workbench;
    if ((current.x === wx && current.y === wy) || await api.shove(mid, wx,
        wy)) api.state.set('thief_stage', 'lair');
    else api.state.set('thief_stage', 'escaping');
}

async function onTurn(api, event = {}) {
    if (api.state.get('thief_retiring')) await retire(api);
    await escapeIfWounded(api, api.state.get('thief_stage'));
    await deliverSentEgg(api);
    await resumeThief(api);
    let stage = api.state.get('thief_stage');
    if (event.timeSpent) rememberEggBox(api);
    // The egg is recovered when the hero holds it again: taken out of the
    // dead thief's bag or picked up where he fell (taking it out of a bag is
    // no floor pickup, so the pickup event never sees it), or, with no thief
    // left to come for it (dead, or never coming because the hero reached
    // his lair before taking the egg), open in the hero's hands however that
    // came about (a Rogue picked its lock, or it was forced and broken).
    const held = api.hero().inventory.find(isEgg);
    if (held && (thiefHadEgg(api)
        || ((stage === 'defeated' || stage === 'absent') && !held.locked
            && !api.state.get('egg_recovered'))))
        await recoverEgg(api);
    if (event.timeSpent && (stage === 'dormant' || stage === 'armed')) {
        // the egg in a container dropped here brings him too
        const egg = findEgg(api) ?? eggBoxHere(api);
        // Recover safely if an older checkpoint or an unexercised pickup path
        // left the tree egg in hand without delivering its pickup callback.
        if (stage === 'dormant' && egg?.carried) {
            armThief(api);
            stage = 'armed';
        }
        if (stage === 'armed' && egg) {
            if (egg.carried && api.state.get('thief_due_move') === undefined) {
                const start = api.state.get('thief_egg_move') ?? api.moves();
                api.state.set('thief_due_move', start + GRACE_TURNS + api.rn2(COUNTDOWN_SPAN));
            }
            // A dropped egg brings him at once, on whatever level it lies. On his own ground (his
            // lair, the White House) he comes at once for the egg she carries.
            if (!egg.carried || api.moves() >= dueMove(api) || quickTheft(api)) {
                await summonThief(api, egg);
            }
        }
    }
    // He follows her: in a room she enters, or a few squares off (followHero).
    if (event.timeSpent) await followHero(api);
    await noticeReappearance(api);
    if (api.state.get('thief_stage') === 'away') {
        await returnToLair(api);
        return;
    }
    if (api.hero().level !== 'white-house' || api.state.get('thief_stage') !== 'house') return;
    const present = api.monster.current(api.state.get('thief_mid'));
    if (present) api.state.set('thief_seen_house', true);
    else if (api.state.get('thief_seen_house')) await returnToLair(api);
}

// He is beaten only when he is killed.  Gone from the White
// House any other way, teleported or following the hero off the level, he
// turns up again at his workbench and plays his lair scene anew.  Until he can
// be reached (resting on a level the hero has left), he is away, and each turn
// he is looked for again.
async function returnToLair(api) {
    const sent = await sendToLair(api, api.state.get('thief_mid'));
    api.state.set('thief_stage', sent ? 'lair' : 'away');
    api.state.set('thief_seen_house', false);
}

// The dread pirate had the egg, in his hands or his bag, when last seen with it.
function thiefHadEgg(api) {
    return ['thief', 'thief-bag'].includes(api.state.get('egg_home'));
}

// Killed with the egg in his hands, at any stage after the theft, he has
// opened it: it falls with him (where he died) unlocked.  In his bag it is
// unlocked already.
async function onKilled(api, monster) {
    if (monster.mid !== api.state.get('thief_mid')) return;
    await finishDefeat(api, monster.x, monster.y);
}

// He is beaten: the stage is set, and an egg that fell from his hands is opened.
async function finishDefeat(api, x, y) {
    api.state.set('thief_stage', 'defeated');
    if (api.state.get('egg_home') === 'thief') {
        const egg = api.objects_at(x, y).find(isEgg);
        if (egg) {
            await unlockEgg(api, egg);
            api.markPrize(egg.oid);
        }
    }
}

// What he says when the blow that would kill him lands: he retires instead.
const RETIREMENTS = Object.freeze([
    'The dread pirate lowers the stiletto. "Well fought. I find that I am retiring."',
    'The dread pirate holds up a gloved hand. "Enough! My retirement begins this moment."',
    'The dread pirate bows. "A pleasure doing business. I am retiring, and shall leave you '
        + 'my things."',
    'The dread pirate sighs behind the mask. "I have been at this a very long time. I think I '
        + 'shall retire now."',
    'The dread pirate laughs, muffled and delighted. "Splendid! Splendid! Consider me retired!"',
]);

// The blow that would kill him (the hero's, a pet's, a trap's) does not: the monster_lifesave
// hook saves him, he says so, and at the end of the turn he lays down everything he
// carries and is gone (retire).  Nothing is killed, and nothing is told as a death.
async function onLifesave(api, monster) {
    if (monster.type !== THIEF) return false;
    if (api.state.get('thief_stage') !== 'house' || api.hero().level !== 'white-house') {
        api.state.set('thief_escape_wounded', true);
        return true;
    }
    if (!api.state.get('thief_retiring')) {
        api.state.set('thief_retiring', true);
        // NetHack has already said "You kill the dread pirate!"; as with the Guardians, "But
        // wait..."
        const line = RETIREMENTS[api.rn2(RETIREMENTS.length)];
        if (await api.map.canSee(monster.x, monster.y)) {
            await api.pline('But wait...');
            await api.pline(line);
        }
    }
    return true;
}

async function retire(api) {
    api.state.set('thief_retiring', false);
    const mid = api.state.get('thief_mid'), monster = api.monster.current(mid);
    if (!monster) {
        api.state.set('thief_stage', 'defeated');
        return;
    }
    if (seen(api, mid))
        await api.pline('The dread pirate lays everything down, tips a black hat, and is gone.');
    await api.monster.remove(mid, true);
    await finishDefeat(api, monster.x, monster.y);
}

// The hero has the egg back from the thief; if he unlocked it, the hero is
// told so, once.
async function recoverEgg(api) {
    api.state.set('egg_home', 'hero');
    api.state.set('egg_recovered', true);
    if (api.state.get('egg_unlocked_by_thief')) {
        api.state.set('egg_unlocked_by_thief', false);
        await api.pline('The egg\'s delicate clasp has been expertly opened.');
    }
}

async function onPickup(api, item) {
    if (!isEgg(item)) return;
    if (api.state.get('egg_home') === 'floor') api.state.set('egg_home', 'hero');
    if (thiefHadEgg(api)) {
        await recoverEgg(api);
        return;
    }
    if (api.state.get('thief_stage') === 'dormant') armThief(api);
}

export function installThief(api) {
    api.on('monster_action', monster => onAction(api, monster));
    api.on('attack_monster', attack => onAttacked(api, attack));
    api.on('monster_attack_hero', attack => onAttackHero(api, attack));
    api.on('level_leave', () => onLeave(api));
    api.on('level_travel', () => onTravel(api));
    api.on('end_turn', event => onTurn(api, event));
    api.on('pickup', item => onPickup(api, item));
    api.on('monster_killed', monster => onKilled(api, monster));
    api.on('monster_lifesave', monster => onLifesave(api, monster));
}

export const internals = Object.freeze({
    onLifesave, retire, RETIREMENTS, GRACE_TURNS, GRACE_HALL_EXTRA, dueMove, leaveForNow,
        COUNTDOWN_SPAN, STEAL_MIN, STEAL_SPAN, COURT_DISTANCE, WANDER_TURNS, COURTESIES, DODGE_RAYS,
        DODGE_MAGIC,
    DODGE_THROWN, dodgeLine, courtStep, wanderOff, defend, steal, FLEE_TURNS, openAndBag,
        LAIR_STRIKES, LAIR_TURNS,
    armThief, findEgg, stowLoot, bagOf, entranceCandidates, summonThief,
    departWithEgg, sendToLair, inKitchen, withinReach, onGround, escapeStep, onAction, onAttacked,
        onLeave, onTravel, onTurn, onPickup,
    returnToLair, onKilled, onAttackHero, crowded, withdraw,
    quickTheft, reconcileStage, claimDroppedEgg, QUICK_LEVELS,
    rememberEggBox, eggBoxHere, isContainer, deliverSentEgg, placePirate,
    followHero, heroRoom, roomSquares, nearbySquares, noticeReappearance, purgeStale, REAPPEARANCES,
    besideWall, closetEscape,
    ROOM_ODDS, NEARBY_ODDS, NEARBY_MIN, NEARBY_MAX, SNATCH_MIN, SNATCH_SPAN, HAUNT_RANGE, withHaunt,
});
