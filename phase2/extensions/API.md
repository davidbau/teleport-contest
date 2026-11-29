# Phase II JavaScript extension API

This is a plug-in interface for NetHack. An extension module is an ordinary
ES module tree that changes the game through it: it declares new objects,
monsters and artifacts, replaces a native dungeon branch with levels of its
own, builds those levels with its own level builders, and adds behavior by
listening to game events (a command about to run, the hero stepping, a monster
dying, a turn ending) and
calling operations on the game (building terrain, placing and moving objects
and monsters, showing messages, asking questions, keeping its own saved
state). Your engine implements the host side of this interface, so that any
module written against it runs in your port exactly as it would in the
reference.

A module is a directory: a static `module.json` that names and lists it, and
its JavaScript, whose entry file exports `install(api)` and the module's static
declarations. A host lists every configured module from its `module.json` alone,
and loads only the modules enabled in the game, once that choice is final (see
*Module identity and loading*, below). Loading registers the module's static
`content`, `definition`, `levels` and `notices` exports (custom types, the
branch definition with its level builders in `definition.levels`, optional
replacement builders for native special levels, and license notices). A
module's optional `levels` export is one object `{ <level name>: build }`;
each builder runs in place of the native special level of that name (for
example `oracle`), and the host refuses a name outside `[A-Za-z0-9_-]{1,31}`
or a value that is not a function. During loading, `install(api)` synchronously writes initial semantic state and
registers gameplay callbacks, without consuming input, turns or random numbers.

The kit supplies Quendor (`./quendor/index.mjs`) and an empty Frobozz starter for the optional design challenge. Quendor is a five-level
replacement for Sokoban that uses most of this interface. It serves as this
document's running example, and it is how scoring tests your implementation:
Quendor games must play in your port exactly as they do in the reference. The
interface is not specific to Quendor, though. Treat every module the same
way: do not recognize a module by name or substitute built-in logic for its
callbacks, and reject a module before starting a game if it uses an operation
your engine does not provide.

For a worked example of hook timing, follow a [Mirror Box lever pull](#the-end-of-a-command) from the movement key to the next command prompt.

### Module identity and loading

Every module has a `module.json` beside its entry file. It is the module's
identity and its listing for players, and it is static data: reading it runs
none of the module's code. Quendor's:

```json
{
  "id": "quendor",
  "version": 5,
  "name": "Quendor",
  "description": "Explore the Colossal Cave and the mechanical wonders of Quendor.",
  "defaultEnabled": false,
  "entry": "index.mjs",
  "replaces": "sokoban"
}
```

`module.json` is JSON text whose value is one object with exactly these
fields. Every field but `replaces` and `adds` is required, and no other field
is allowed.

- **`id`**: a string of 2 to 32 characters, a lowercase letter followed by
  lowercase letters, digits, `_` or `-` (`/^[a-z][a-z0-9_-]{1,31}$/`). It must
  equal the `id` of the module's `config.jsModules` record.
- **`version`**: a positive integer (at most 2^53 - 1). `id` and `version`
  identify the module in recipes, sessions, saves and portable State. They do
  not change when its title is edited. A module whose saved state stores
  `schema_version` stamps this `version` there (*Versioning*, below).
- **`name`**: 1 to 60 printable ASCII characters (space through `~`).
- **`description`**: 0 to 160 printable ASCII characters. A description longer
  than 72 characters wraps in the selector below, so a module meant to be
  chosen by players keeps it to one line of that width.
- **`defaultEnabled`**: `true` or `false`, whether the module is enabled when
  neither the selector nor the `mods` option chooses. Quendor's and Frobozz's
  are `false`: a game with no `mods` option is ordinary NetHack until the
  player selects a module with `?`, and a game meant to play Quendor says
  `OPTIONS=mods:quendor` in its `.nethackrc` (*The `mods` option*, below).
- **`entry`**: the path of the module's entry file, which exports `install(api)`.
  It is a module-tree path (below) and must equal the `entry` of the module's
  `config.jsModules` record. Quendor's and Frobozz's are `index.mjs`.
- **`replaces`** (optional): the native branch the module's `definition`
  replaces, one of the names in *Replaceable branches* (below). A module that
  exports a `definition` should state it: the selector and the `mods` option
  turn off a second module that replaces the same branch (*Several modules
  for one branch*) only by this field, before any module code runs. When it
  is present, the host checks it against the loaded definition's
  `nativeRole`, and a module whose definition disagrees fails to load.
- **`adds`** (optional, never with `replaces`): `"unconnected"`, for a module
  whose `definition` adds a dungeon of its own instead of replacing a native
  one (*An added unconnected branch*, below).

**In the game.** The `#version` window (also `M-v` and the `?` menu's "About
NetHack") names the modules enabled in the game, by `name` and `version`, on
one line right below the version banner: `Extensions: ` followed by each
enabled module's `name`, a space and its `version`, in installed order,
joined by `, `, as in `Extensions: Quendor 5` or
`Extensions: Quendor 5, Frobozz 1`. A game with no module enabled (none
installed, or every installed module disabled by the selector or `mods`) has
no such line, and its window is NetHack's own.

In `config.jsModules`, a module is a record with exactly the fields
`{ id, entry, files }`. `files` is an object mapping each file of the module
tree to its text, read verbatim from the module's directory, and must contain
`entry`. A module tree holds:

- its JavaScript files, each at a relative path of letters, digits, `.`, `_`,
  `-` and `/`, ending in `.mjs`, not starting with `/` and with no `..`
  component (`levels/thief.mjs`); relative imports resolve inside the tree,
  and nothing outside it can be imported; and
- `module.json`, at the top of the tree. It is the one file that is not
  JavaScript.

A host refuses a configured module whose record or `module.json` breaks any of
these rules (a file that is not JSON, a missing, extra or out-of-range field,
an `id` or `entry` that differs from the record's), before character creation:
no game starts with it, and the error names the module and the rule.

**Replaceable branches.** These are the names `replaces` and a definition's
`nativeRole` may take, one for each NetHack 5.0 dungeon that is entered from
another (`dat/dungeon.lua`); the Dungeons of Doom themselves cannot be
replaced. Any other string is invalid.

| Name | NetHack dungeon |
|---|---|
| `sokoban` | Sokoban |
| `mines` | The Gnomish Mines |
| `quest` | The Quest |
| `ludios` | Fort Ludios |
| `gehennom` | Gehennom |
| `vlad` | Vlad's Tower |
| `planes` | The Elemental Planes |
| `tutorial` | The Tutorial |

Every host must support replacing `sokoban`; it is the one branch the judge
tests, with Quendor. A host may also support any of the others, with branch
rules of its own design; this document does not define how a module's levels
map onto them, and no judge case uses them. A host that does not support a
module's `replaces` refuses that module before character creation, as for
the rules above, naming the branch. The reference implementation
supports `sokoban` only.

**An added unconnected branch.** Instead of replacing a native branch, a
module may add a dungeon of its own: `module.json` says `"adds":
"unconnected"` and its `definition` says `nativeRole: "unconnected"` (the
two must agree, as for `replaces`). Like every branch but Sokoban, this is
optional for a host, no judge case uses it, and the reference implementation
refuses such a module before character creation. A host that supports it
follows these rules:

- **Placement.** The added dungeon comes after the native ones, one per
  enabled module that adds one, in `config.jsModules` order. Its name is the
  definition's `displayName`, and its levels are `definition.levels`, in
  order from level 1, built by their `build` functions. Adding it changes
  nothing about how the native dungeons are laid out, and nothing of it is
  generated until the hero first arrives.
- **No connection.** As with a dungeon `dat/dungeon.lua` flags
  `"unconnected"` (The Tutorial), no stairs, ladder, portal or branch joins it
  to any other dungeon. The hero enters and leaves it only by `api.transfer`,
  naming one of its level ids or, to leave, any other level's `place`.
  `direction` (`"up"` or `"down"`) orders its levels' stairs among
  themselves.
- **Within the game.** Its levels persist like any other level (unlike The
  Tutorial's, which are discarded when the hero leaves). A magic portal or
  the Quest artifact cannot lead into it, as for The Tutorial. Level
  teleport within it stays within it. `api.hero()` reports its `level` ids
  and its `dungeon` name.
- **Saves.** How a save records the added dungeon is the host's.
  [`../state/FIELDS.md`](../state/FIELDS.md) does not define it, so a game
  that has one has no portable State.
- **Several modules.** Modules that add dungeons never conflict with each
  other or with a module that replaces a branch.

*An overworld above level 1*, below, shows a use for it.

**Loading.** A host starts a fresh game in this order:

1. Before character creation, it reads every configured module's `module.json`,
   in `config.jsModules` order. That is the listing: the selector, the `mods`
   option and the defaults choose from it alone. No module's JavaScript is
   imported or run.
2. Character creation runs, with the selector and the `mods` option (below).
3. When the selection is final, after character creation and before the game is
   made (before the first level is built), the host imports each enabled module,
   in `config.jsModules` order. For each, it registers its `content` (objects,
   then monsters, then artifacts), its `definition` and its `levels`, then runs
   its `install(api)`, then registers its `notices`. None of this draws a
   random number.

A disabled module's JavaScript is never loaded: none of its code runs, and its
types never exist in the game. A restored game loads the modules its save
records (the ones enabled in it) before it reads the save, in the same way.

Before a fresh game's character generation is complete, typing `?` as the first
character at *"Who are you?"*, or at *"Shall I pick character's ... for you?"*,
opens the host's **Game extensions** selector, which lists every configured
module by its `name` and `description`. Selected modules are enabled.
Escape cancels; Enter accepts the displayed selection and returns to the prompt.
The selected state is semantic game state: local single-player, MP and P2P must
record, replay, save and restore it exactly. A disabled module takes no part in
play. When at least one module is configured (whatever `mods` says), the
*"Shall I pick …"* prompt accepts `?` silently: the prompt is never changed (its
choice list stays the stock `[ynaq]`,
[`role.c:1654`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/role.c#L1654)),
and nothing on screen reveals that modules are configured until `?` is pressed;
the typed key is echoed after the prompt as usual. If no module is configured, startup behaves exactly
like ordinary NetHack and `?` retains its native meaning.

**The selector is a page of its own.** The host clears the whole screen before
drawing it, opens an `NHW_MENU` (`PICK_ANY`) with two header text rows
(`"Selected extensions are enabled for this game."` followed by `""`), adds each
configured module in install order (accelerator `'a' + index` for `index < 26`,
selected flag `*` when enabled, item text `choice.name`) with its description
indented by **4 spaces** (`"    " + choice.description`, omitted if empty) on
the line below, and prompts `"Enable which game extensions?"`. On acceptance, if
multiple modules replace the same native branch, newly toggled-on modules take
precedence over previously enabled ones (else first in install order). When the selector closes, by Enter or
Escape, the host restores the screen exactly as it was when `?` was typed: the
banner, the prompt (*"Who are you?"* or the *"Shall I pick ..."* line), the
cursor and the cell attributes, all as before. Opening and closing the selector
spends no turn, draws no random number and is not a failed attempt at the name
prompt (it does not count toward its ten tries). A recorded session that opens
the selector therefore replays screen for screen, including the repainted
prompt.

**Replay sessions start here.** A recorded session that uses a module begins
the way a player's game does: its `.nethackrc` leaves one facet of the character open, so
the game stops at *"Shall I pick character's ... for you?"*; the first keys
press `?` to open the selector, accept it with Enter (a session for another
module first selects that module's line, `b` for the second), answer `n` and
choose the open facet from its menu, answer `y` to *"Is this ok?"* and go on
to the opening story. These keys and the screens they produce, the selector
and the character menus included, are part of the recording, so an
implementation reproduces them like any other keys. Sessions are played in
debug mode (`playmode:debug`), which names the hero itself, with the mail
daemon off (`OPTIONS=!mail`), and with `OPTIONS=mods:quendor`, since Quendor
is off by default: the selector opens with Quendor selected. About nine in ten sessions use a rich
`.nethackrc` that includes DECgraphics (`symset:DECgraphics`), so screens
carry line-drawing walls and floor dots; the rest use a minimal `.nethackrc`
with NetHack's default ASCII drawing.

**Undo and redo in recorded sessions.** Recorded sessions may include
history requests in their keys: `^Z`, a count before it (`87^Z`), `#undo [N]`,
and `#redo [N]` (window `config.historyLimit ?? 100` completed commands).
Your session's `step(key)` handles those requests directly, so replaying the
keystream reproduces the undone and redone screens and PRNG calls at each step
(and the empty `rng: []` / `animationFrames: []` of restored/redone boundaries).

### Several modules for one branch

More than one installed module may declare a `definition` that replaces the
same native branch (two Sokoban replacements, say); at most one of them is
enabled in a game. The host lists them all, by their `module.json`
`replaces`, and the selector and the `mods` option each leave only one of them
enabled: choosing one turns the other off. If more than one is enabled by
`defaultEnabled`, the first listed stays. Only the enabled one is loaded. Modules built from the same files declare the same content (objects,
monsters, artifacts under one `content.namespace`); a type with one id and
identical text in several modules is one type, owned by each of them, and the
same id with different text is an error that refuses the second module. The
kit's `extensions/frobozz/` is an empty stub module (`id: "frobozz"`,
`defaultEnabled: false`) for your own design. A Frobozz made from a copy of
Quendor's files declares the same content and replaces the same branch, and the
rules above let it be installed beside Quendor without changing Quendor's own
files.

### An overworld above level 1

NetHack's first level has two staircases. Its down stairs lead deeper; its up
stairs are the branch stairs to the Elemental Planes. Climbing them without
the Amulet of Yendor asks whether to leave the dungeon, and leaving ends the
game; with the real Amulet the hero rises to the Plane of Earth. A module can
change the first rule and keep the second: with an added unconnected branch
(*An added unconnected branch*, above; optional for a host, refused by the
reference) for its overworld and a `cmd_before` hook on `<`, climbing out of
level 1 without the Amulet leads to the overworld, and the Planes stay
native.

```json
{
  "id": "overworld",
  "version": 1,
  "name": "Overworld",
  "description": "Climb out of the dungeon into the land above it.",
  "defaultEnabled": false,
  "entry": "index.mjs",
  "adds": "unconnected"
}
```

```js
export const definition = {
  id: 'overworld',
  displayName: 'The Overworld',
  nativeRole: 'unconnected',
  direction: 'up',
  levels: [
    { id: 'meadow', displayName: 'meadow', build: buildMeadow },
  ],
};

export function install(api) {
  api.on('cmd_before', async command => {
    if (command !== 'up') return true;
    const hero = api.hero();
    if (hero.dungeon !== 'The Dungeons of Doom' || !hero.place.endsWith(':1')) return true;
    const here = api.map.getmap(hero.x, hero.y);
    if (here.typ_name !== 'stairs' || here.flags.up !== true) return true;
    if (hero.amulet) return true; // the native climb, to the Plane of Earth
    // Remember the stairs, for the way back.
    api.state.set('stairs', { place: hero.place, x: hero.x, y: hero.y });
    await api.transfer('meadow', 'You climb out into daylight.');
    return 'handled'; // one turn; the move happens at the end of the command
  });
}
```

The meadow's way back is the module's own: for instance a `hero_climb` or
`cmd_before` handler on a marked square that calls
`api.transfer(stairs.place, 'You climb back down.', [stairs.x, stairs.y])`
with the `stairs` it saved, which lands the hero on level 1's up stairs.
`api.hero().amulet` is read at the moment of each climb, so a hero who
returns with the Amulet later takes the native stairs to the Planes.

### The `mods` option

A `.nethackrc` can choose the modules without the selector:

```
OPTIONS=mods:quendor
OPTIONS=mods:frobozz
OPTIONS=mods:quendor my_module
OPTIONS=mods:quendor+my_module,time
OPTIONS=mods:none
```

- **Value.** A list of module ids separated by spaces or `+` (one or more of
  either, mixed as `quendor + my_module`; leading and trailing ones are
  ignored), as NetHack's own list options are written (`paranoid_confirmation`
  and `disclose` use spaces, `autounlock` uses `+`). The list never contains a
  comma: a comma separates options on an `OPTIONS=` line, so it ends the `mods`
  value and what follows it is the next option (`time` above). Each name is a
  module's `id`, compared without regard to case (`quendor`, `Quendor` and
  `QUENDOR` all name the module whose id is `quendor`); a module's display
  `name` is not accepted. An id listed more than once counts once. `none`
  (in any case), when it is the only name, is the empty list. As with every
  string option, a later `mods` line replaces an earlier one, and `!mods` or
  `OPTIONS=mods:` gives the default (below).
- **Meaning.** The listed modules are enabled and every other installed module
  is disabled, whatever its `defaultEnabled`: the list is the whole selection.
  With no `mods` option the selection is each module's `defaultEnabled`, as
  before; Quendor's is `false`, so a game that plays Quendor without the
  selector names it here (`OPTIONS=mods:quendor`). The option is read before character generation and before any random
  number is drawn, once the host knows which modules are installed, and it
  sets the same semantic enabled state the selector sets.
- **With the selector.** The option sets the selection the selector first
  shows; the player may still open the selector with `?` and change it. A
  game whose rc names a role, race, gender, alignment and a name never shows
  either prompt, so for it the option is the only way to choose; a game with
  no `mods` option and an unspecified role reaches the selector at the
  *"Shall I pick ..."* prompt.
- **Errors.** A name that is no installed module's id (such as a display
  name that differs from its module's id) is a startup
  configuration error reported with the other option errors (*"mods: no
  extension named 'foo'"*), and the name is skipped; the rest of the list
  applies. A module that is not installed in this host is never an error for
  the other names. If the list names two modules that each replace the same
  native branch, only the first listed is enabled and the second is reported
  (*"mods: 'second' replaces the same branch as 'first'"*); the selector holds
  to the same rule by turning the other off when one is selected.
- **Reported value.** When at least one module is installed, the game reports
  the option's value as the ids of the modules enabled in this game, in
  installed order, separated by a single space (`quendor`), or `none` when
  none is enabled, whatever enabled them: the `mods` option, the selector or
  a module's `defaultEnabled`. That is the value `#saveoptions` writes (as
  `OPTIONS=mods:quendor`, when the rc set `mods`) and every other place that
  asks NetHack for an option's value. Like NetHack's other config-file-only
  options, `mods` is not listed in the in-game options menus (`O`, `m O`).
- **Replay.** The `.nethackrc` is part of a recipe, so the option is part of
  the recorded configuration and is replayed exactly; the enabled state it
  produces is saved, restored and synchronised like the selector's.

---

## 1. Execution, State, and Data Views

### Sequential Execution
All callbacks and level builders run on the engine's single active gameplay call
stack. The host `await`s every callback (sync or `Promise`-returning) before
native execution continues. There are no background timers, concurrent turns,
reentrant commands, or competing input readers; prompts initiated via `api.yn`,
`api.passage` own input identically to native NetHack prompts.

### Persistent State (`api.state`)
**`api.state.get(key)`** — returns a deep JSON clone of the stored value for `key`,
or `undefined` when absent.

**`api.state.set(key, value)`** — stores a deep JSON clone of `value` under this
module's namespace (`undefined` is stored as `null`; JSON's own rules make
`NaN`, `Infinity` and array holes `null` and drop `undefined` members). It
throws, storing nothing, for a value with no JSON clone (a `TypeError` for a
cycle or a `BigInt`, a `SyntaxError` for a bare function or symbol) and a
`TypeError` for one a save cannot hold: a key or member named `__proto__`, a member `constructor` whose value
is an object with its own `prototype`, nesting deeper than the save allows
(the State's 256 levels, counted from its global part, of which the
module's value starts at the fifth), or a string longer than 1048576 code
points. A save keeps each object's members, not their order.

**Persistence.** A module's saved state is exactly its `api.state` map. Nothing
else the module holds is saved: module-scope JavaScript variables, closures,
registered callbacks and level builders are rebuilt by installing the module
again. The save stores the exact enabled module files in `record.config.jsModules`.
Undo rolls the state map back with the rest of the game.

**Where it is saved.** In a Livesnap record the map is the module's entry in
`moduleState`, in the `ai.mazesofmenace.phase2.modules.v1` extension of the
global part ([`../state/FIELDS.md`](../state/FIELDS.md), section 4.1.1). That
extension also lists the modules and the object, monster and artifact types
they add; FIELDS.md 4.1.1 also says how the added types, the replaced branch
and module map descriptions appear elsewhere in the save. Besides the
module's own keys, each entry holds the host's `__host_enabled`, which the
host writes when it installs the module and which is `true` in every saved
entry. In the worked example, follow `box_slot` from the Mirror Box lever in
`extensions/quendor/levels/mirror.mjs` to `moduleState.quendor.box_slot` in
`example/quendor.livesnap.json`. Its saved value is 2. The lever has already
moved the chamber. Resume from the saved terrain and position without operating it again.

**Only enabled modules are saved.** A save records the modules enabled in its
game and nothing of the others: not their source in `config.jsModules`, not
their `moduleState` entry, not the types only they add. Which modules are
enabled is fixed before character creation ends (the selector and the `mods`
option), and a save exists only at a command boundary after that, so a
disabled module takes no further part in the game. A game with no module
enabled is saved as an ordinary NetHack game, with no modules extension at
all.

**What the judge compares.** An exported entry must equal the reference entry
as JSON values:

- a key the module never set is absent, and a key set to `null` is present
  with the value `null`: the two differ, as do absent and `false`;
- the order of an object's members does not matter, the order of an array's
  elements does;
- numbers compare by value (`2` and `2.0` are one number; so are `0` and `-0`).

**On import.** The host checks that the save's modules are configured, in the
same order, with the same source bytes, `version` and `namespace`. The
configuration may list other modules the save does not name; they stay
disabled and are never loaded. The host loads each of the save's modules as a
fresh game loads an enabled one (*Loading*: its content, definition and levels
are registered and `install(api)` runs, rebuilding callbacks and builders), and
then replaces each module's whole `api.state` map with the saved entry. Keys
that `install(api)` set and the saved entry lacks are therefore absent after
import; no defaults are merged in.

**Versioning.** A module that stores `schema_version` in its state stamps its
`version` there. A restore refuses a saved state whose `schema_version`
differs from the installed module's `version` (a `TypeError` naming the
module and both versions); `install(api)` runs when the module is loaded, before the
saved map replaces the state, so it never sees or upgrades an older
module's state. A module that changes its state's meaning raises `version`,
and games saved under the old one do not restore under it.

**Identity in a save.** The global extension identifies each enabled module by `id`, `version` and content
`namespace`. These fields and the source files in the record configuration must
match on import (for Quendor: `id: "quendor"`, `version: 5`,
`namespace: "quendor"`). Any change to what the saved state means (a
key added, removed or reinterpreted) must raise `version`; a fix that leaves
the state's meaning alone keeps it.

### Semantic Entity Views (No Engine Pointers)
Engine structs, heap offsets, and mutable internal references never cross the
extension API. Objects and monsters are passed and returned as plain copied records:

```ts
type ObjectView = {
  oid: number;           // Stable semantic object ID (o_id)
  id: string;            // The type's own name, objects[otyp].oc_name: the identified
                         // name whatever the hero knows (e.g. "bag of holding",
                         // "mirror", "boulder"), unaffected by hallucination. For a
                         // module type it is the module's own `name` (or the id's
                         // suffix with "_" as " "), never its `like` prototype's:
                         // Quendor's raft is "folded pile of plastic with a valve",
                         // not "sack"; its egg "jeweled egg", not "large box".
  type: string;          // Module semantic ID if custom (e.g. "quendor:jeweled_egg"), else base name
  quantity: number;      // Stack count (quan)
  class: string;         // def_oc_syms[oclass].sym, the default class symbol ("$", "*"); symset
                         // and boulder options never apply. A module type has its like type's class.
  material: string;      // materialnm[oc_material] (e.g. "gemstone", "glass"); a module
                         // type reports its declared material
  called: string | null; // Given name (oextra.oname): artifact name (e.g. "The Jewel-Encrusted Egg"), christened name, or null
  eroded: number;        // Rust or burn level (oeroded, 0..3)
  artifact: string | null; // Module artifact id; null for native artifacts and non-artifacts
  locked: boolean;       // NetHack’s olocked bit, as a boolean. For a box this means locked.
  broken: boolean;       // NetHack’s obroken bit. A broken box lock and a degraded unicorn horn both report true.
  lit?: boolean;         // Present on api.hero().inventory entries (!!lamplit)
};

type MonsterView = {
  mid: number;           // Stable semantic monster ID (m_id)
  name: string;          // mname of its current form (data): for a species with gendered
                         // names, the male form ("dwarf lord", "priest", "caveman");
                         // a module type's own name. Never given or hallucinated.
  type: string;          // mod_id if a module type (e.g. "quendor:stone_guardian"), else the same string as name
  called: string | null; // Given name (mgivenname), else null
  x: number;             // Map column (1..79)
  y: number;             // Map row (0..20)
  peaceful: boolean;
  tame: boolean;
};
```

### Coordinate Conventions
NetHack's playable map occupies columns **`x = 1..79`** (`COLNO = 80`, column `0`
unused) and rows **`y = 0..20`** (`ROWNO = 21`).

- **Runtime queries, effects, and event payloads** (`api.hero`, `api.map.*`,
  `api.monster.*`, `api.objects_at`, `api.createObject`,
  `api.step`, `api.shove`, `api.moveObject`, and all `api.on` callbacks) use
  **absolute map coordinates** `(x = 1..79, y = 0..20)`.
- **Level construction (`api.des.*` and `api.selection.*`)** follows NetHack 5.0
  special-level (`sp_lev`) origin rules: placing a full-width map with
  `api.des.map({ x: 1, y: 0, map })` sets the active map origin to `(1, 0)`.
  Subsequent `api.des.*` and `api.selection.*` coordinates inside `build(api)`
  (including `region` bounds and `teledest` pairs) are therefore **0-based
  relative to that map origin** (`0..78` for `x = 1..79`, `0..20` for
  `y = 0..20`).

---

## 2. Install-Time Declarations

### `export const notices`
A module that quotes licensed text exports
`notices = [{ title, text }, ...]`: a printable title of 1 to 60 characters
and the license text, printable ASCII in lines of at most 79 characters
separated by `\n` (a final `\n` is optional). A notice that breaks these
limits refuses the module when it is loaded.

- **Where they appear.** The `?` help menu lists the titles after *"The
  NetHack license."* and before *"Support information."*: the modules' notices
  in load order (the order of `config.jsModules`), and each module's in its
  array order. Only enabled modules are loaded, so only their notices appear.
- **Menu letters.** The help menu letters its entries in order, so with every
  standard entry shown, the first notice is `o`, the next `p`, and so on.
- **Showing one.** Choosing a title shows its text exactly as choosing *"The
  NetHack license."* shows NetHack's own license file: the message window is
  cleared, then the text is paged in the same text window, one line per
  `\n`-separated line, with the final empty line (after a trailing `\n`)
  dropped.

Quendor's notices are its Zork and Colossal Cave Adventure licenses
(`levels/notices.mjs`).

### `export const content`: objects and monsters
A module declares its own object and monster types in its static
`export const content = { namespace, objects, monsters, artifacts? }`. The host
reads these declarations when it loads the module (*Loading*) and builds the
types once every enabled module's `install(api)` has run: the objects, then the
monsters, then the artifacts, in array order, with no RNG. Every `spec.id` must
be prefixed with `${namespace}:`. `spec.like` names the native NetHack object
or monster type the new type copies and then overrides (*Types made `like` a
native one*, below):

**Object specs** — `{ id, like, name?, weight?, cost?, material?, invokable?, fixed?, holds? }`.

**`fixed`** — `fixed: "<line>"` (1 to 80 plain characters) makes the type a fixture:

- the hero cannot pick it up: `pickup.c` `lift_object` refuses it with the
  line, at the place and with the result (`-1`, nothing lifted, the pickup
  loop stops) of its Sokoban-boulder refusal, before any weight check; so
  the time cost is that refusal's (`pickup` counts the attempt, so the
  command takes its turn), and no RNG is drawn;
- no monster picks it up or carries it off: `mon.c` `can_carry` answers 0
  for it right after its `notake` test (which covers `mpickstuff`, pets'
  `dog_invent` / `dog_goal`, nymphs and shopkeepers, whose own rules skip
  the weight check), and `meatobj` skips it as it skips the Mines and
  Sokoban prizes, so a gelatinous cube neither eats nor engulfs it;
- autopickup never takes it: `pickup.c` `autopick_testobj` answers no for
  it after its unpaid-in-a-shop and `in_use` tests and before the
  `pickup_thrown` / `pickup_stolen` overrides, `pickup_types` and the
  autopickup exceptions.

Kicking, `#loot`, opening, putting things in and farlook stay NetHack's
(a 5000-weight box already does not move when kicked: `dokick.c`
`really_kick_object`'s range is below 2). Quendor's trophy case
is `fixed: "The trophy case is securely fastened to the wall."` and its
mailbox `fixed: "It is securely anchored."` (Zork's lines).

**Box types** — A type made `like: "large box"` or `like: "chest"` is a box (`Is_box`,
`Is_container`): it has NetHack's box lock (`olocked`, `obroken`, shown
by `doname` as *"locked"*, *"unlocked"* or *"broken"* once `lknown`), it
is opened by `#loot`, `#apply` and `#tip` as its template is
(`use_container`), `#force` and kicks break its lock, and a lock pick,
credit card or key picks it (`lock.c` `pick_lock`, with the `pick_lock`
hook, section 3). An unhandled `#apply` of a carried module box (its
`object_used` listeners all answer `false`) runs NetHack's own
`use_container(obj, held = TRUE)`, so a locked one says `Tobjnam(obj,
"are")` + *" locked."* and *"You must put it down to unlock."* (for the
egg, an artifact with a proper name that C's `the()` leaves without an
article: *"Jewel-Encrusted Egg is locked."*) and takes no time (`ECMD_OK`).

**`holds`** — `holds: false` (only on such a type; any other `like` refuses the module
at startup; default `true`) makes a box that holds nothing:

- nothing can be put in it: `pickup.c` `in_container`, at the place of its
  *"boxes, boulders, and big statues can't fit"* test (after the ball and
  chain, the box itself, worn items, a cursed loadstone, the invocation
  items, a leash and the wielded weapons), refuses every object with
  NetHack's line for that test, *"You cannot fit <the object> into <the
  box>."* (returning 0: the object stays in the pack and the put-in loop
  goes on to the next); `#tip` never offers it as a target
  (`tipcontainer_gettarget` skips it as a known bag of tricks); and
  `api.monster.stow` into it returns `false`;
- it is not a box to another container: that same test lets it into a
  sack or another box as any small object;
- `doname` never calls it *"empty"* (the `cknown` *"empty "* prefix is
  left out);
- everything else (its lock, `#loot`, `#tip` of it, *"The <box> is
  empty."* when looted or tipped, the turn a put-in attempt takes, its
  weight) is its template's.

Quendor's egg, for example, is `like: "large box"`, `holds: false`.

**`like` templates** — Quendor's include `"sack"` (its folded raft, which is
not a container: see *Types made `like` a native one*), `"novel"`
(always identified, non-random paperback; Quendor's visitor's guide and
leaflet, both read through `object_used` and kept), and `"large box"` (Quendor's trophy case, mailbox and
egg). Custom types are
excluded from random dungeon generation.

**`invokable`** — `invokable: true` lets `#invoke`
offer the type; invoking it is its module's `object_used` `"invoke"` (when
every listener answers `false`, NetHack says *"Nothing happens."* and the
turn is spent).

**Monster specs** — `{ id, like, name?, level?, speed?, ac?, magic_resistance?, alignment?, weight?, nutrition?, flying?, breathless?, no_corpse?, diet?, resistances?, killer?, sound?, color?, attacks? }`.
Custom species are excluded from random monster generation unless explicitly
placed by `api.des.monster` or `api.monster.create`.

**`color`** — `color` is a color name of NetHack's color options exactly as a `map_description`'s `color` takes it (`"black"`, `"red"`, ..., `"bright cyan"`, `"white"`, and the aliases `"gray"`/`"grey"`, `"purple"`, ...; not `"no color"` or `"transparent"`; anything else refuses the module at startup): it becomes the type's `mcolor`, which NetHack reads wherever it reads a monster type's color, and a module monster of the type is drawn in it on the map wherever it stands (a module type has no glyphs of its own: it is drawn with the glyph of the type it is `like`, so `map_glyphinfo` takes the color of the monster standing on the square when that monster's type declares one and the glyph shown is its `like` type's; not for the hero's own square, under Rogue-level colors, or while hallucinating). `"black"` (`CLR_BLACK`) shows dark gray where NetHack shows black so (`use_darkgray`). Without `color` the type keeps its prototype's color; NetHack's own types never change. 0 RNG. Quendor's canary is `"orange"`, and the thief and the grue `"black"`.

**`sound`** — `sound` (`silent`, `bark`, `mew`, `roar`, `growl`, `squeak`, `squawk`, `chirp`, `hiss`, `buzz`, `grunt`, `neigh`, `moo` or `wail`) replaces the prototype's sound; a silent monster never growls, so mistreating it wakes nothing.

**`killer`** — `killer` (1 to 40 plain characters) is how a death notice names this type: `killer: "grue"` reads "killed by a grue" however the monster was seen (`end.c` `done_in_by`: the type's `killer` replaces the whole name, a given name such as *"called the thief"* included, with `KILLED_BY_AN`, so *"killed by a"* or *"killed by an"* by its first letter). Quendor uses the native death notice for the gentleman so his acquired name is visible.

### `content.artifacts`
A module artifact, declared in `content.artifacts`:
`{ id, object, name, cost?, identified? }`. `object` is one of the module's own object types,
and `name` is the artifact's NetHack name (1 to 40 plain characters, not
NetHack's own artifacts' names; for example `"The Jewel-Encrusted Egg"`). It
follows NetHack's artifacts in `artilist[]`, is never generated at random or by
`#name` (`SPFX_NOGEN | SPFX_RESTR`), belongs to no role or race, and has no
invoked power of its own: invoking it is its module's `object_used` business.
A game without module artifacts has exactly NetHack's artifact table.

**Wishing for it.** A wish finds a module artifact as it finds NetHack's own.
`readobjnam()` drops a leading *"the "* and looks the rest up first as an
object type name (`rnd_otyp_by_namedesc()`, [`objnam.c:4791`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L4791)), and only when no
type matches as an artifact name (`artifact_name()`, [`objnam.c:4918`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L4918)), ignoring
case and treating spaces and dashes alike. So *"The Jewel-Encrusted Egg"*,
*"The Jewel Encrusted Egg"* and *"uncursed locked The Jewel-Encrusted Egg"*
each make Quendor's egg artifact (a box takes *"locked"*, *"unlocked"* or
*"broken"* because `Is_box()` is true for it, [`objnam.c:5366`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L5366)), and so does
*"jeweled egg named The Jewel-Encrusted Egg"*, through `oname(..., ONAME_WISH)`.
NetHack's own wish rules then apply: `rn2(nartifact_exist())` is drawn, and
outside wizard mode a result above 1 refuses the wish
([`objnam.c:5416`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L5416)); and while the artifact exists a wish for it makes an
ordinary object of its type (*"a jeweled egg"*). Because the type lookup
comes first, an artifact named like one of the game's object types (apart
from a leading *"The "*) cannot be wished for by its name alone. No NetHack
artifact is, and Quendor names its egg type *"jeweled egg"* so that its
artifact's name stays distinct.
A module artifact on a box type is never destroyed by `#force`: in `lock.c`
`forcelock`, a blunt weapon's success still draws `!rn2(3)` as for any box,
but `breakchestlock` is called with `destroyit = FALSE` for it, so its lock
breaks (`obroken`, *"You succeed in forcing the lock."*) and nothing of it
is destroyed.

`identified: true` means: the artifact's identity is known, **except its
curse status**. Every object of the artifact, however the game makes it
(`api.createObject`, a level's object, a wish), is identified as it
becomes the artifact: its name, its type, its enchantment and its erosion are
known, everything `fully_identify_obj` (invent.c:2632) reveals except
blessed/uncursed/cursed. NetHack therefore names it in its proper-name form
(objnam.c:333 `obj_is_pname`) without a curse status: *"the locked
Jewel-Encrusted Egg"*, never *"the uncursed locked Jewel-Encrusted Egg"*.

**Curse status.** It is not revealed. The hero learns it only the ordinary
NetHack ways: dropping the artifact on an altar, a pet that steps
reluctantly onto a cursed object, a scroll or spell of identify (which still
offers the artifact), or playing a Priest. From then on it reads *"the
uncursed locked Jewel-Encrusted Egg"* (under `implicit_uncursed` an
uncharged tool keeps *"uncursed"*, objnam.c `doname`).

**RNG.** None. A module object type is known and met from the start, so
identifying makes no discovery and exercises no Wisdom.

**How.** `oname` (do_name.c:372), right after `artifact_exists`, calls
`fully_identify_obj` (`makeknown`, `discover_artifact`, `observe_object`,
`known`, `rknown`, `cknown`/`lknown` for a container) and puts back the
object's previous `bknown`; `obj_is_pname` exempts both
`bknown` and (when `Is_box(obj)`) `lknown` when calling `not_fully_identified(obj)` (`objnam.c`), so clearing `lknown` with `api.setLock(..., false)` still prints the proper-name form (*"the Jewel-Encrusted Egg"*).

**Without the field** (the default, `false`) the artifact is identified only
as NetHack identifies any object: `api.createObject` with `artifact` still
makes its appearance, enchantment and erosion known, but an artifact is shown
by its own name only when fully identified, so it reads *"a locked
jeweled egg named The Jewel-Encrusted Egg"* until the hero also
learns its curse status.

NetHack still forgets what it forgets natively: an unseen monster that picks
the object up (`mpickobj` `unknow_object`) clears its `dknown`/`bknown`/`known`.

### Types made `like` a native one

**What `like` names.** An object's `like` is one of NetHack's own object
types, written as the game prints it (`"large box"`, `"potion of water"`,
`"wand of striking"`, and the plain `"novel"`); a monster's is a native
`mname` (`"gremlin"`, `"stone giant"`, `"rogue"`). Only the game's own types
qualify, so a module type is never `like` another module type. The module is
refused when loaded after character creation if a monster is `like` a unique monster
(`G_UNIQ`), or an object `like` a spellbook (other than the novel), coins, the
iron ball, the chain or venom. `object.weight` and `object.cost` accept `0..30000`, `artifact.cost` accepts `0..100000`, `:` is forbidden in object/artifact names and monster `killer`, artifact names are unique case-insensitively, and `monster.resistances` rejects duplicates.

**A copy, then overrides.** The new type starts as a copy of every field of
its `like` entry; the module's fields then replace the matching ones, and
everything else stays the prototype's.

**Monster fields** (`struct permonst`, [`permonst.h:56`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/include/permonst.h#L56)):

- `pmnames` is dropped: `mname` is `name` for every gender (by default the id
  after the colon, with `_` read as a space; 1 to 40 printable characters, no
  `:`, and no existing monster's name).
- `mlet`, `msize`, `mconveys`, `mflags2` and `mflags3` are the prototype's;
  they cannot be set.
- `mlevel` comes from `level` (0..49), `mmove` from `speed` (0..60), `ac` from
  `ac` (-40..10), `mr` from `magic_resistance` (0..100), `maligntyp` from
  `alignment` (-20..20), `cwt` from `weight` (0..30000) and `cnutrit` from
  `nutrition` (0..30000).
- `geno` is the prototype's with `G_GENO` cleared and `G_NOGEN` set;
  `no_corpse` sets or clears `G_NOCORPSE`. `G_SGROUP` and `G_LGROUP` stay but
  affect only difficulty, since groups form only for random creation
  ([`makemon.c:1430`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/makemon.c#L1430)).
- `mattk` comes from `attacks`. Without it the prototype's attacks are copied,
  special ones included (a gremlin's `AD_CURS`). With it the list replaces all
  six slots, padded with `AT_NONE` (`attacks: []` means none). Each attack is
  `{ type, damage?, dice, sides }`, with `dice` and `sides` 0..100 becoming
  `damn` and `damd`. `type` is one of `claw` (`AT_CLAW`), `bite` (`AT_BITE`),
  `kick` (`AT_KICK`), `butt` (`AT_BUTT`), `touch` (`AT_TUCH`), `sting`
  (`AT_STNG`), `hug` (`AT_HUGS`), `spit` (`AT_SPIT`), `breath` (`AT_BREA`),
  `gaze` (`AT_GAZE`), `tentacle` (`AT_TENT`) and `weapon` (`AT_WEAP`).
  `damage` (default `physical`) is one of `physical` (`AD_PHYS`),
  `magic_missile` (`AD_MAGM`), `fire` (`AD_FIRE`), `cold` (`AD_COLD`), `sleep`
  (`AD_SLEE`), `shock` (`AD_ELEC`), `poison` (`AD_DRST`), `acid` (`AD_ACID`),
  `blind` (`AD_BLND`), `stun` (`AD_STUN`), `slow` (`AD_SLOW`), `paralyze`
  (`AD_PLYS`), `drain_life` (`AD_DRLI`), `drain_energy` (`AD_DREN`),
  `wound_legs` (`AD_LEGS`), `stick` (`AD_STCK`), `rust` (`AD_RUST`),
  `confuse` (`AD_CONF`), `drain_dexterity` (`AD_DRDX`), `drain_constitution`
  (`AD_DRCO`), `disease` (`AD_DISE`), `decay` (`AD_DCAY`), `hallucinate`
  (`AD_HALU`) and `corrode` (`AD_CORR`).
- `mresists` comes from `resistances`, which replaces the whole set (`[]` means
  none): `fire` (`MR_FIRE`), `cold` (`MR_COLD`), `sleep` (`MR_SLEEP`),
  `disintegration` (`MR_DISINT`), `shock` (`MR_ELEC`), `poison`
  (`MR_POISON`), `acid` (`MR_ACID`) and `stone` (`MR_STONE`).
- `mflags1` is the prototype's with three changes: `flying` sets or clears
  `M1_FLY`, `breathless` sets or clears `M1_BREATHLESS`, and `diet` clears
  `M1_CARNIVORE | M1_HERBIVORE | M1_METALLIVORE` and then sets one of `none`,
  `carnivore`, `herbivore`, `omnivore` (`M1_OMNIVORE`) or `metal`.
- `msound` comes from `sound` and `mcolor` from `color` (below).
- `difficulty` is recomputed by `mstrength()` ([`mondata.c:428`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mondata.c#L428)) from the
  finished record (kept group bits, the new attacks, AC and speed). Quendor's:
  grue 10, canary 7, stranger in black 18, stone Guardian 50, company mason
  12.
- Experience is not stored: `experience()` (`exper.c`) works it out at each
  kill, as for any monster. A created monster's `m_lev` is `adj_lev()` of
  `mlevel`, and its hit points `d(m_lev, 8)` ([`makemon.c:1041`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/makemon.c#L1041)).

**What carries over.** NetHack's tests on fields and flags treat the new type
as its prototype: the class (a gnome-like type gets the Mines candle),
`M2_COLLECT`, `M2_GREEDY` and `M2_JEWELS` pickup, `M2_ROCKTHROW`, the race
bits in `race_peaceful()`, `peace_minded()`'s alignment roll (with the new
`maligntyp`), and `MR_STONE` for `resists_ston()`. Tests that name one
particular type never match a module type: a type `like` a chickatrice does
not petrify by touch (`touch_petrifies()`, [`mondata.h:200`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/include/mondata.h#L200)), one `like` a
gremlin does not multiply in water ([`mon.c:987`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L987)), and one `like` a rogue is
not a player monster (`is_mplayer()`, [`mondata.h:157`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/include/mondata.h#L157)). Two tests by index
answer as the index does: a type `like` a golem gets `golemhp()` 0, so 1 hit
point ([`makemon.c:1018`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/makemon.c#L1018)), and one `like` a baby dragon gets adult-dragon hit
points, its index being above `PM_GRAY_DRAGON` ([`makemon.c:1032`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/makemon.c#L1032)).

**Object fields** (`struct objclass`, [`objclass.h:47`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/include/objclass.h#L47)):

- `oc_name` comes from `name`, and every `ObjectView.id` of an object of the
  type is this `oc_name` (by default from the id, as for monsters; 1 to 40
  characters, unlike every `oc_name` in the table).
- `oc_descr` and `oc_uname` are null, `oc_name_known` and `oc_encountered` 1,
  `oc_prob` 0 and `oc_unique` 0: the type is never shuffled, never listed as a
  discovery, and always named.
- `oc_weight` comes from `weight`, `oc_cost` from `cost` (0..30000) and
  `oc_material` from `material`, a `materialnm` word (`"wooden"`, `"gold"`,
  `"plastic"`, ...). A wand-like type gets `oc_dir = NODIR`.
- Everything else is the prototype's (class, color, merging, `oc_uses_known`,
  magic, charged, `oc_nowish`, big, tough, subtype or skill, `oc_oprop`, delay,
  damage, `a_ac`/`a_can`, nutrition), and it is drawn with the prototype's
  glyph.

Rules that test the class or fields carry over (armor AC and slot, weapon
damage and skill, food nutrition); rules that test `otyp` do not, except that
`Is_box()` and `Is_container()` are true for a type `like` `"large box"` or
`"chest"`, and a type `like` `"novel"` keeps `SPE_NOVEL`'s book naming in
`xname()` ([`objnam.c:882`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L882): its own `oc_name`, never prefixed with
`"spellbook of "`, and `"book"` when unseen) and `"words"` in `doread()`'s
blind message ([`read.c:565`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L565)). A type `like` `"sack"` (Quendor's folded raft)
is therefore not a container. Applying, dipping, invoking, reading, looting, and
lock-breaking a module type dispatch to its module's `object_used`. Shops price it from `oc_cost`.

**Artifacts.** Each is inserted before `artilist`'s terminator (with matching
`artiexist[]` and `artidisco[]` capacity, [`artifact.c:70`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/artifact.c#L70), [`1119`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/artifact.c#L1119)) with
`SPFX_NOGEN | SPFX_RESTR`, no attack or defense, `A_NONE`, no role or race,
and `cost` (by default the object's `oc_cost`).

**Where types go.** Monsters are numbered from `NUMMONS` (383), objects from
`NUM_OBJECTS` (481) and artifacts after `NROFARTIFACTS`: the enabled modules
in `config.jsModules` order, each contributing its objects, then monsters,
then artifacts, in array order. The same modules therefore always give the
same indexes, which is why a save must be resumed with the same modules. The
types are built once, after every enabled module's `install(api)` has run;
that is also when a bad `like` or field refuses the module.

**Never random, never genocided, no bones.** NetHack's loops over types stop
at `NUMMONS` and `NUM_OBJECTS`: random monsters and classes, genocide, random
objects, the shuffle and discoveries never reach a module type. A module
monster exists only through `api.monster.create` (`makemon()` with
`NO_MINVENT | MM_NOMSG`), `api.des.monster`, or wizard mode's `^G` by name;
its `mvitals` row starts with `mvflags = geno & G_NOCORPSE`. No bones file is
made from a level holding a module type (`can_make_bones()`). A wish that
names a module object by name, with no class word, finds it: the host's name
search runs to the end of the table, where C's `rnd_otyp_by_namedesc()` sizes
`validobjs[]` to `NUM_OBJECTS` and stops at `NUM_OBJECTS - 1`
([`objnam.c:3504`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L3504), [`3523`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L3523); see also `safe_typename()`, [`objnam.c:317`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/objnam.c#L317)).

### `export const definition`
A module's static `definition` export, which the host reads when it installs
the module (after its content, before `install(api)`), replaces the native
Sokoban branch (`nativeRole: "sokoban"`, chained one level below the Oracle
in the Dungeons of Doom, climbing `"up"`) with the ordered special levels in
`definition.levels`. (`nativeRole` takes a name from *Replaceable branches*;
this section describes `sokoban`, the one every host supports.) The host
refuses the module at load if `definition` has a field other than `id`,
`nativeRole`, `displayName`, `rulesName`, `conducts`, `direction` and
`levels`, or a level has a field other than `id`, `displayName`,
`completionState`, `waterNames`, `stashState`, `floatState`,
`reflectionState` and `build`. `definition.id` and each level `id` match
`/^[a-z][a-z0-9-]{1,31}$/`, and level ids are distinct. `displayName` is
required, 1 to 40 printable ASCII characters (as is `rulesName` when given). A
Sokoban replacement has one to five levels and `direction: "up"`. Each
`completionState`, and each conduct `state`, matches `/^[a-z][a-z0-9_]{1,31}$/`
and is distinct. A `waterNames` name is 1 to 30 lowercase letters or spaces,
starting with a letter. Quendor's definition declares five:

```js
export const definition = {
  id: 'quendor',
  displayName: 'Quendor',
  rulesName: 'Quendor',
  nativeRole: 'sokoban',
  direction: 'up',
  levels: [
    { id: 'colossal-cave', displayName: 'colossal-cave', completionState: 'mirror_complete',
      reflectionState: 'mirror_targets', build: buildMirrorBox },
    { id: 'quarry', displayName: 'quarry', completionState: 'hall_complete',
      floatState: 'quarry_raft',
      waterNames: [{ name: 'river' }], build: buildQuarry },
    { id: 'flood-dam-3', displayName: 'flood-dam-3', completionState: 'reservoir_complete',
      floatState: 'dam_raft',
      waterNames: [{ name: 'reservoir', area: [51, 0, 79, 20] }, { name: 'river' }],
      build: buildReservoir },
    { id: 'twisty-maze', displayName: 'twisty-maze', completionState: 'maze_complete', build: buildSlidingMaze },
    { id: 'white-house', displayName: 'house', completionState: 'egg_recovered', stashState: 'trophy_case',
      reflectionState: 'trophy_mirror_image', build: buildWhiteHouse },
  ],
};
```

**Sokoban rules.** Native `In_sokoban` rules (no level teleport, trap-aware monster generation,
no initial boulder-thrower) continue to apply to this branch; boulder-push
penalties and diagonal-squeeze restrictions apply only on levels that set the
`"sokoban"` flag in `api.des.level_flags`.

**`level.displayName`** (optional) — An optional `level.displayName` (1–40 printable ASCII characters) labels the floor in the wizard level-teleport menu, the wizard dungeon listing and the overview of visited levels. The wizard lists a level by its ID when the field is omitted. Level builders and travel destinations use the ID.

**`definition.displayName` and `level.completionState`** — `level.completionState` is **required** on every level definition (matching `/^[a-z][a-z0-9_]{1,31}$/`). `#overview` displays `definition.displayName` as the branch title and reads
`api.state.get(level.completionState) === true` for each level's
solved/unsolved status without invoking module code during rendering.

**Branch name in game text.** Wherever the game's own text names the replaced dungeon in a sentence, it
uses `definition.displayName` (a leading `"The "` lowered where NetHack lowers
dungeon names): the `ACH_SOKO` achievement in the end-of-game disclosure,
dumplog and `#chronicle` (*"You entered Quendor."*, and
*"completed ..."* for the prize achievement), `^X`'s *"You are in ..."*,
the death line (*"You died in Quendor on dungeon level 6"*),
the high-score list, a stair's description and the branch line under the
Oracle level in `#overview`, the game-log entry for a finished boulder level in dumplog and `#chronicle` (*"completed 2nd Quendor level"*, where NetHack says *"completed 2nd Sokoban level"*; levels count from the branch's entry level, which is the 1st), the refusal when a hero who can pass through walls tries a wall anywhere in the branch (*"The Quendor walls resist your ability."*), and level annotation prompts. In those last two the display name stands before a noun, so a leading `"The "` is dropped (*"The Foo walls ..."*, *"completed 2nd Foo level"* for `"The Foo"`). A game without
a replacement branch reads exactly as NetHack does.

**`definition.rulesName`** — `definition.rulesName` (optional, 1 to 40 plain characters) names the branch's
boulder rules in the conduct disclosure that NetHack shows once the hero
has entered the branch (`insight.c` `show_conduct`): *"You did not violate
any Quendor rules."* or *"You violated the Quendor rules
3 times."* in place of *"... any of the special Sokoban rules"* and
*"... the special Sokoban rules 3 times"*. The count is NetHack's own
`sokocheat` conduct, kept on every level that sets the `"sokoban"` flag.
Without `rulesName` the native wording stays.

**`definition.conducts`** — `definition.conducts` (optional, at most four `{ state, text }`) adds the module's own voluntary
challenges to the same disclosure, listed once the hero has entered the branch: `text` (1 to 60 plain
characters) completes *"You have been ..."* while the module state value `state` is not true. The module
sets that value true (`api.state.set`) the moment the hero breaks the conduct, and the line is gone. The value lives in `api.state`, so it is saved in the module's `moduleState` entry, restored and undone with the rest of the module's state; while the conduct is kept the module need not set the key at all.

**`level.floatState`** (optional) — A level's optional `floatState` (`string`, matching `/^[a-z][a-z0-9_]{1,31}$/`
and unique across `definition.levels`) names a key in the owning module's
`api.state`. While the branch is enabled and `api.state.get(level.floatState)`
on the current level holds an integer map coordinate pair `[x, y]` (`1 <= x <= 79`,
`0 <= y <= 20`), the engine treats `(x, y)` as dry floating support with 0 RNG
and no extra level-document state:

- in `pooleffects`, if `is_pool(u.ux, u.uy)` and `(u.ux, u.uy)` matches
  `floatState`, `u.uinwater` is cleared (`set_uinwater(0)`) and immersion,
  drowning, and inventory water damage are skipped;
- in `domove`, stepping onto `(newx, newy)` when it matches `floatState`
  skips `swim_move_danger` (`paranoid_confirm:swim`);
- in `hurtle_step`, forced movement landing on `(u.ux, u.uy)` treats it as
  supported (`extension_water_support_at`);
- in `api.map.setStructure`, converting `POOL` or `MOAT` at `(x, y)` is
  refused (`false`) while `floatState` rests there;
- `api.teleport(x, y)` and `api.transfer(..., [x, y])` allow landing on
  `(x, y)` when it is `POOL` or `MOAT` and monster-free.

Any other value (`null`, `undefined`, non-pair) provides no support.

**`level.reflectionState`** (optional) — A level's optional `reflectionState` (`string`, matching
`/^[a-z][a-z0-9_]{1,31}$/` and unique across `definition.levels`) names a key
in the owning module's `api.state`. When the level is active, it holds an array
of `[sourceX, sourceY, targetX, targetY]` integer coordinate tuples matching
active `api.map.reflect(sourceX, sourceY, targetX, targetY)` overlays. On
`goto_level`, transient reflection overlays are cleared right after
`level_leave` hooks finish; on save, Livesnap, or portable `State` restore, the
host reconstructs the active level's transient reflection overlays directly from
`api.state.get(level.reflectionState)` without invoking module callbacks or
drawing RNG.

**`level.waterNames`** (optional) — A level's optional `waterNames` is a nonempty list of `{ name, area? }`:
what `pager.c` `waterbody_name` calls the level's deep water (moat squares)
in place of *"moat"*, as it calls Medusa's *"shallow sea"* and Juiblex's
*"swamp"*. `name` is 1 to 30 lowercase letters or spaces; the first entry
whose inclusive `area` `[x1, y1, x2, y2]` in **absolute** map coordinates (`0 <= x1 <= x2 < COLNO`) holds the square names it, and an
entry without an area names every square. A hallucinating hero still sees
*"deep water"*. It is read from the install-time declaration, so it adds
nothing to a saved game.

**`level.stashState`** (optional) — A level's optional `stashState` (`string`, matching `/^[a-z][a-z0-9_]{1,31}$/`
and unique across `definition.levels`) names a key in the owning module's
`api.state`. While the branch is enabled and `api.state.get(level.stashState)`
holds a positive safe integer `oid` (`>= 1`), it designates one uncarried
container (`Is_container`, floor or buried — never carried in hero or monster
inventory) on that level as an end-of-game stash; any other value
(`undefined`, `null`, non-integer, `< 1`, non-container, carried, or missing)
resolves to no stash. No `build` or event callback runs during resolution:

- **Endgame retention (`do.c` `cant_go_back`):** When entering the endgame
  (before non-endgame levels and migrations are discarded; not when leaving
  the tutorial), the host locates each active stash container on the departing
  current level or an inactive saved level, detaches it, recursively stops any
  timers and zeroes `.timed` on the container and all nested contents (`cobj`),
  resets lock-picking context (`maybe_reset_pick`), clears `no_charge`, and
  pushes it onto `migrating_objs` (`OBJ_MIGRATING`, `MIGR_RANDOM`, origin and
  destination `{ dnum, dlevel }` set to its branch level); `discard_migrations`
  preserves it so it survives through all endgame planes and portable `State`
  / Livesnap II checkpoints without dropping onto endgame floors.
- **End-of-game disclosure and scoring (`end.c` `really_done` / `topten`):**
  On non-`PANICKED` endings, each resolved stash container (checked on its
  current level, saved level, or `migrating_objs`) and its nested contents
  are recursively identified (resolving Schroedinger's box once if present)
  right after inventory identification. Possessions (`'i'`) disclosure
  (`disclose`) prompts when either `invent` is non-empty or at least one
  resolved stash satisfies `Has_contents`, and on `'y'` follows inventory
  disclosure with `container_contents(box, true, true, false)` isolated from
  sibling `nobj` links (e.g. *"Contents of the trophy case:"* plus nested
  containers). Vanilla scoring adds `contained_gold(box, true)` to `umoney`
  (feeding `u.umoney0`, the `-10%` death adjustment for `how < PANICKED`,
  ascension alignment multipliers, and `done_money`), and on `ESCAPED` /
  `ASCENDED` adds real gems and non-artifact amulets via `get_valuables` and
  artifacts / invocation items via `artifact_score` (both counting pass and
  final listing). Consumes 0 RNG calls and 0 turns (except vanilla
  `observe_quantum_cat` if an unobserved Schroedinger's box is inside).

---

### Replacing Sokoban during dungeon setup

Enabling a replacement branch changes the dungeon's layout before the first
level is made, so it changes the random numbers drawn at the start of every
game with the module enabled, not only games that visit the branch. To match
the reference, set up the dungeon exactly as NetHack would from a
`dat/dungeon.lua` whose Sokoban entry is rewritten as below, and run
NetHack's own `init_dungeons()` ([`dungeon.c:1240`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1240)) on it unchanged.

**The rewritten entry.** Only the Sokoban dungeon changes. The Dungeons of
Doom's branch to it stays as it is: one level below the Oracle
(`chainlevel = "oracle"`, `base = 1`, `direction = "up"`). With `n` the
number of `definition.levels` (Quendor has five; a definition may have one to
five, since the entry level is at the Oracle's depth, 5 to 9, and the top level
must stay at depth 1 or below):

```lua
{
   name = "Sokoban",        -- the internal name stays; displayName is only shown
   base = n,                -- no range: exactly n levels
   alignment = "neutral",
   flags = { "mazelike" },
   entry = -1,              -- entered at the bottom level
   levels = {
      { name = levels[0].id,   base = n },      -- the entry level
      { name = levels[1].id,   base = n - 1 },
      -- ...
      { name = levels[n-1].id, base = 1 },      -- the top level
   }
}
```

Nothing else is set: no `bonetag` (so no bones are ever left in the branch,
[`bones.c:25`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/bones.c#L25) `no_bones_level()`), no `range`, `chainlevel`, `protofile`,
`lvlfill` or `themerooms`, and no per-level `chance` (the default, 100),
`nlevels` or flags. `definition.levels[0]` is the bottom level, where the
stairs from the Dungeons of Doom arrive; the last is the top, which NetHack
treats as `sokoend_level`, the role native Sokoban gives `soko1`
([`dungeon.c:751`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L751)). The levels are listed entry first, so `init_dungeons()`
takes them in that order.

**What `init_dungeons()` draws for the branch.** It reaches Sokoban after the
Quest and before Fort Ludios, and draws:

1. `rn2(100)` for the dungeon's `chance` ([`dungeon.c:1046`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1046)), except in debug
   (wizard) mode.
2. No `rn1` for the number of levels, since the range is 0
   ([`dungeon.c:1108-1111`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1108-L1111)).
3. `rn2(1)` in `parent_dlevel()` ([`dungeon.c:445`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L445)), choosing the branch level
   below the Oracle, reached from `add_branch()` ([`dungeon.c:548`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L548)) through
   `init_dungeon_set_depth()` ([`dungeon.c:1135`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1135)).
4. One `rn2(100)` per level for its `chance` in `init_level()`
   ([`dungeon.c:591`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L591), called from [`dungeon.c:1320`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1320)), except in debug mode.
5. One `rn2(1)` per level in `place_level()` ([`dungeon.c:706`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L706)). Each level has
   exactly one possible position, so placement never backtracks.

A five-level replacement therefore draws one more `rn2(100)` in step 4 and one
more `rn2(1)` in step 5 than native Sokoban's four levels, and every later
draw (Fort Ludios's portal level `rn2(4)`, Vlad's Tower, the castle tune at
[`dungeon.c:1347`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1347), and everything after) comes one or two places later. The
kit's example shows it: both games use seed 2026 in debug mode, and at call
234 the plain game has drawn eight `rn2(1)` (three Quest levels, then
Sokoban's branch and its four levels) before Ludios's `rn2(4)=1`, while the
Quendor game has drawn nine before `rn2(4)=0`.

**Depth and ledger numbers.** The entry level is one level above the branch
stairs, at the Oracle's depth, and the top level is `n - 1` levels above it, so with five levels the top
can be at depth 1. Every dungeon set up after Sokoban (Fort Ludios, Vlad's
Tower, the Planes, the Tutorial) starts one ledger number higher
([`dungeon.c:1113-1117`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dungeon.c#L1113-L1117)).

**The first visit to a level.** `goto_level()` sets `u.uz` to the new level
([`do.c:1693`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1693)) before it calls `mklev()` ([`do.c:1717`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1717)). The level is then made
in this order:

1. `mklev()` ([`mklev.c:1583`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1583)) runs `init_mapseen()` and `getbones()`; with the
   `bones` option on, `getbones()` draws its `rn2(3)` ([`bones.c:650`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/bones.c#L650)) and
   finds no bones.
2. `makelevel()` sees a special level and calls `makemaz(id)`
   ([`mklev.c:1273-1274`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1273-L1274)).
3. `makemaz()` draws no variant roll: native Sokoban draws `rnd(2)` here to
   choose between the two versions of each level ([`mkmaze.c:1133-1136`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mkmaze.c#L1133-L1136)), but a
   replacement level has none, and its file name is its id. Then come
   `check_ransacked()` and `load_special(id)` ([`mkmaze.c:1185-1188`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mkmaze.c#L1185-L1188)).
4. `load_special()` ([`sp_lev.c:6483`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sp_lev.c#L6483)) makes a fresh level coder
   (`allow_flips = 3`, not premapped, not solidified; [`sp_lev.c:6370-6373`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sp_lev.c#L6370-L6373)),
   and `nhl_init()` runs `nhlib.lua`, which shuffles its `align` table with
   `rn2(3)` and then `rn2(2)` ([`nhlib.lua:5-25`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/dat/nhlib.lua#L5-L25)). These two draws come first on
   every level made. **`build(api)` then runs where the level's `.lua` script
   would**: its `api.des.*`, `api.selection.*` and `api.rn2` draws happen in
   source order, with no others between them.
5. After `build` returns, `load_special()` goes on ([`sp_lev.c:6493-6522`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sp_lev.c#L6493-L6522)):
   `link_doors_rooms()`, `remove_boundary_syms()`, `ensure_way_out()` (only
   with the `"inaccessibles"` flag), `map_cleanup()`, `wallification()`
   (unless `corrmaze`); `flip_level_rnd()`, drawing `rn2(2)` for each axis
   still allowed ([`sp_lev.c:992-995`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sp_lev.c#L992-L995); nothing with `"noflip"`, which every
   Quendor level sets); `count_level_features()`; `solidify_map()` (with
   `"solidify"`); `fixup_special()` ([`mkmaze.c:570`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mkmaze.c#L570)), which places each level
   region and the branch stairs with `place_lregion()`, drawing an `rn1` pair
   per try even for a one-square region ([`mkmaze.c:395-396`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mkmaze.c#L395-L396)), and puts the
   branch stairs anywhere on the level if the entry level declares no branch
   region; and `premap_detect()` (with `"premapped"`).
6. Back in `makemaz()`, `dmonsfree()` runs ([`mkmaze.c:1191`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mkmaze.c#L1191)). Back in
   `makelevel()`, ordinary rooms are not filled, but `fill_special_room()`
   runs for each room ([`mklev.c:1420-1422`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1420-L1422)); no themed rooms are loaded for
   the branch.
7. `level_finalize_topology()` ([`mklev.c:1550`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1550)) runs `bound_digging()` and
   then `mineralize()`, which scans columns `x = 2 .. COLNO-3` and, inside,
   rows `y = 1 .. ROWNO-2`, drawing `rn2(10)` for each pool square and
   `rn2(30)` for each moat square (`}` in a map) to decide on kelp
   ([`mklev.c:1440-1443`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1440-L1443), `1471-1474`), and stops before gold and gems, as on
   every special level outside the Mines ([`mklev.c:1478-1483`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mklev.c#L1478-L1483)).
8. `goto_level()` places the hero ([`do.c:1754-1822`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1754-L1822)) and then the arriving
   pets (`losedogs()`, [`do.c:1834`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1834)).

**Inside `build(api)`.** The builder runs before the hero arrives:
`api.hero().level` is already the level being built, the hero's inventory is
current, and her `x` and `y` are still those on the level she is leaving.
Values a builder stores with `api.state.set` are saved, restored and undone
like any other module state. A builder takes all its randomness from
`api.rn2`. Its behavior is defined for `api.des.*`, `api.selection.*`,
`api.rn2`, `api.state.get` and `api.state.set`, and the read-only
`api.hero()`, `api.monsterAt()` and `api.moves()`; printing, asking a
question, or moving or transferring the hero during `build` has no defined
behavior, and no judged module does it.

**Level ids.** A builder is found by its level's id, as NetHack finds
`<name>.lua`, so an id must not be the name of a native special level such as
`oracle` or `medusa-1`.

## 3. Event Hooks (`api.on(event, callback)`)

Listeners run one at a time on the active call stack. Enabled modules run in
`config.jsModules` order, even when the rc lists them in a different order.
Within one module, listeners run in `api.on` registration order. Every
listener receives its own copy of the payload, so a change one listener makes
to it never reaches the next. Each hook
ends its loop by one of four rules, and only the listed answers end it; any
other return value, including `undefined`, passes to the next listener:

- **First `false` stops** (admission): `cmd_before` (which also stops at
  `"handled"`), `hero_step`, `hero_kick`, `hero_climb`, `pick_lock`,
  `monster_action`, `monster_attack_hero`, `attack_monster`,
  `hero_attack_monster`.
- **First `true` stops**: `monster_lifesave`, `chat`, and `object_used` for
  `how` `"apply"`, `"dip"`, `"invoke"` and `"read"`, where `"used_up"` also
  stops it. A `false` from one of these listeners never stops the loop:
  Quendor's mirror answers `false` to every dying monster that is not its
  Guardian, and its thief's listener, installed later, still saves the pirate.
- **First non-empty string stops**: `door_message`.
- **Every listener runs, return values ignored**: `hero_bump`, `pickup`,
  `monster_killed`, `level_leave`, `level_travel`, `end_turn`, and
  `object_used` for `"loot"` and `"broken"`.

C line numbers below are those of the reference checkpoint's source
(`f08b2abe3`). Each hook's description says where it runs and what NetHack has
already done by then; matching that position is what keeps prompts, messages
and random draws in the reference's order.

**`cmd_before`** — At the top of `can_do_extcmd()`, after NetHack's own
`NHCB_CMD_BEFORE` callbacks ([`cmd.c:467-477`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L467-L477), the tutorial's) and before its
wizard-mode, buried and fuzzer refusals ([`cmd.c:479`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L479)). It is asked from
`rhack()` ([`cmd.c:3705`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L3705)) for every command read from a key or the command
queue, and again from `doextcmd()` ([`cmd.c:505`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L505)) for the named extended
command: `#` arrives as `"#"` and then as the command's own name, a prefix
arrives as its own call (`"fight"`, `"run"`, `"rush"`, `"reqmenu"`) followed
by the command it applies to, and `^A` as `"repeat"` followed by the repeated
command. Moves arrive as `"movewest"` … `"movesouthwest"`, `"runwest"` … and
`"rushwest"` …. A counted or running move asks once: its later steps come from
`moveloop_core()` calling `domove()` directly ([`allmain.c:527`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L527)). A counted
command that is neither a move nor an occupation is re-entered through
`rhack(cmd_key)` ([`allmain.c:531`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L531)), so it asks on every repeat; `20s` and `20.`
become occupations at [`cmd.c:3744`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L3744), after this hook, so they ask once. Quendor
uses it to clear per-flight pose latches, answer `look` on its golden tree,
deflate the raft on `#untrap` / `#apply`, and check the Mirror Box levers.

- **Payload:** `commandName: string`, the command's `ext_func_tab` name (e.g. `"search"`, `"look"`, `"untrap"`, `"apply"`, `"moveeast"`)
- **Returns:** NetHack's own callbacks run first, then the module listeners; a `false` from any of them stops the rest and vetoes the command (`reset_cmd_vars(TRUE)`: no message, no time, no RNG). `"handled"` skips the command's function and returns `ECMD_TIME` (**1 turn**); on the `#` path it also records the extended command (`ext_tlist`). `true` / `undefined` continues to native execution.

**`hero_step`** — In `domove_core()` once `test_move(..., DO_MOVE)` has
admitted the step ([`hack.c:2843`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/hack.c#L2843)) and before the dangerous-swim check
`swim_move_danger()` ([`hack.c:2851`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/hack.c#L2851)), unless the hero is swapping places with
a displacer. By then NetHack has decided not to attack or displace,
checked `u_rooted()`, asked `paranoid_confirm:trap`, run `trapmove()` (which
may have rolled an escape from a trap) and run `test_move()` itself, which
pushes a boulder (`moverock()`) and checks squeezing and diagonals. So a
refused step can leave a boulder already pushed and trap-escape RNG already
drawn. It runs on every step of a counted move, a run or travel.

- **Payload:** `{ from: {x, y}, to: {x, y}, level: string | null }`
- **Returns:** `false` cancels the step (`context.move = 0`, `nomul(0)`): no time passes and the hook draws nothing. Anything else continues normal movement, unless a listener already relocated the hero (`u.ux !== from.x || u.uy !== from.y`, e.g. via `api.teleport`): then `domove_core()` returns at once, the turn counts, and ball-and-chain, regions, `swim_move_danger()` and arrival on `(to.x, to.y)` never run. On water the module supports (`floatState`), `swim_move_danger()` is skipped.

**`monster_lifesave`** — In `lifesaved_monster()` ([`mon.c:2852`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L2852)) when
`mlifesaver()` finds no amulet of life saving, the case where C does nothing
([`mon.c:2857`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L2857)). It runs for every dying monster, native or module-owned,
reached through `mondead()` ([`mon.c:3105`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L3105)) or `monstone()` ([`mon.c:3316`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L3316)),
so after `xkilled()`'s *"You kill it!"* and the kill conduct.

- **Payload:** `MonsterView`
- **Returns:** The first `true` saves it (`false` or anything else passes to the next listener): `mcanmove` set, `mfrozen` cleared, `mhpmax` raised to at least 10, and full hit points; the kill is not counted. Unlike the amulet there is no genocide check, no `wary_dog()` and no message: the handler says its own words.

**`hero_bump`** — In `domove_core()` when `test_move(..., DO_MOVE)` refuses
the step ([`hack.c:2843`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/hack.c#L2843)), after `test_move()`'s own lines and before the
`context.door_opened` test ([`hack.c:2844`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/hack.c#L2844)): rock and walls, a closed or locked
door (including an `autoopen` attempt), a diagonal move through a doorway,
squeezing, Sokoban diagonals, and a boulder that will not move.

- **Payload:** `{ from: {x, y}, to: {x, y}, level: string | null }`
- **Returns:** Observation only. The bump costs no time unless `autoopen` tried the door (`door_opened`, which spends the turn) or a listener scheduled a level change.

**`hero_kick`** — In `dokick()` right after `maploc = &levl[x][y]`
([`dokick.c:1393`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dokick.c#L1393)), before the monster, pool, object, door and terrain tests
([`dokick.c:1408`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dokick.c#L1408) on). Already done: the direction prompt, the engulfed, pit and
levitation-bracing exits, `maybe_kick_monster()` (whose peaceful-target
confirmation may have stopped the kick), `wake_nearby()` and `u_wipe_engr(2)`.
A kick off the map never reaches it.

- **Payload:** `{ from: {x, y}, to: {x, y}, level: string | null }`
- **Returns:** `false` replaces native kick resolution while **retaining the kick's 1-turn cost** (`ECMD_TIME`, nothing kicked); `true` runs native `dokick`.

**`hero_climb`** — In `doup()` (`<`) just before *"You can't go up here."*
([`do.c:1314`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1314)), so only when no upward stair or ladder is at `(at.x, at.y)`,
and not when `u_rooted()` ([`do.c:1304`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1304)) or the pit climb ([`do.c:1308`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1308))
handled the `<`.

- **Payload:** `{ at: {x, y}, level: string | null }`
- **Returns:** `false` replaces NetHack's free refusal and **spends 1 turn** (`ECMD_TIME`); `true` preserves the native free refusal.

**`door_message`** — Just before NetHack prints one of its door lines, once
per line, with that line as `message`: in `lock.c`, the `picklock()`
occupation's lines ([`lock.c:81-87`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L81-L87), [`:93`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L93), [`:128`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L128), [`:132`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L132), [`:138`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L138), [`:141`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L141)),
`pick_lock()` ([`:590`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L590), [`:595-601`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L595-L601), [`:615`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L615)), `#open` in `doopen_indir()`
([`:857`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L857), [`:881`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L881), [`:905`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L905), [`:912`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L912), [`:914`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L914), [`:925`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L925)), `#close` in `doclose()`
([`:1021-1052`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1021-L1052)) and a wand or spell of locking, opening, striking or force bolt
in `doorlock()` ([`:1129`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1129), [`:1172`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1172), [`:1229`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1229)/[`:1232`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1232), [`:1247`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1247)/[`:1250`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1250), [`:1265`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L1265));
kicking a door or a secret door ([`dokick.c:936-988`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dokick.c#L936-L988)); digging through a door
([`dig.c:524`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dig.c#L524), [`:536`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dig.c#L536)) and a wand of digging razing one (`zap_dig()`,
[`dig.c:1677`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dig.c#L1677)); probing ([`zap.c:3779`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L3779)) and a ray or blast against a door
(`zap_over_floor()`, [`zap.c:5451`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L5451), [`:5503-5508`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L5503-L5508), [`:5522`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L5522) and the sense and
hear lines after it); and a monster oozing under, unlocking, opening or
smashing a door or a booby trap exploding under it (`mb_trapped()`,
[`monmove.c:58`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L58)/[`:60`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L60); `postmov()`, [`:1553`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L1553), [`:1567`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L1567), [`:1585`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L1585), [`:1609`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L1609)), and a
booby-trapped door exploding for the hero (`b_trapped()`). When striking or
force bolt hits a booby-trapped door occupied by a monster, `doorlock()`
delegates to `mb_trapped()`, which reports `action: "exploded", command:
"monster"`. Not hooked: `#untrap` on a door ([`trap.c:6075-6098`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/trap.c#L6075-L6098)), the Bell of
Opening's `openone()` ([`detect.c:1753`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/detect.c#L1753)), a rock-eater chewing through a door
(`still_chewing()`, [`hack.c:802`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/hack.c#L802)), a rising vampire smashing one, and the
drawbridge's lines. A line NetHack does not print (deaf, unseen, `!verbose`)
reaches no hook. The door's state may or may not have changed yet (*"The door
opens."* prints before the door opens; a monster's lines after).

- **Payload:** `{ x, y, level: string | null, action, command, message }`:
  - `(x, y)` the target square (absolute map coordinates; `#close` aimed outside the map can pass `(x, y)` one step off `1..79, 0..20` with `action: "no_door", command: "close"`);
  - `message` NetHack's own line, exactly as it would print it (blind, deaf and hallucinated variants included);
  - `command` what did it: `"open"`, `"close"`, `"lock"` (a lock tool), `"kick"`, `"dig"`, `"magic"` (wands, spells, rays, probing) or `"monster"`;
  - `action` what happened: `"no_door"` (not a door there), `"is_open"`, `"is_closed"`, `"is_locked"`, `"is_broken"`, `"is_doorway"` (the door's state stops the command), `"too_small"`, `"card_refused"`, `"opened"`, `"closed"`, `"resisted"` (the hero's open, close or kick fails; for a kick the *"Thwack!!"* / *"Whammm!!"*), `"locked"`, `"unlocked"`, `"picked"`, `"stopped"`, `"disarmed"`, `"gave_up"`, `"trapped"` (*"KABOOM!! The door was booby-trapped!"*), `"exploded"`, `"kicked"`, `"shattered"`, `"crashed_open"`, `"revealed"`, `"broken"` (dug through), `"razed"`, `"burned"`, `"disintegrated"`, `"splintered"`, `"absorbed"`, `"dissipated"`, `"oozed"`
- **Returns:** Message replacement, in install order: the first non-empty string returned is printed in place of `message` (through NetHack's own message handling: `--More--`, message history, `MSGTYPE`), anything else keeps it. It cannot stop or change what happened; the hook may do other work (state, descriptions, its own lines) with **0 extra RNG** and unchanged turn/time accounting. Logic that must see every door change belongs in `end_turn`.

**`attack_monster`** — Asked only when the target is a module-owned monster
(`mtmp.data.mod_id`), before the effect resolves against it, with these
`kind` strings and sites:

- `"melee"`, `"projectile"` (thrown or kicked) and the `"magic:<name>"` kinds of
  `hero_attack_monster`, at that hook's sites, just before it;
- `"projectile"` for an applied polearm's hit ([`dothrow.c:2257`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dothrow.c#L2257), after the hit
  roll), a potion the hero throws (before `potionhit()`, [`dothrow.c:2322`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dothrow.c#L2322),
  after the Dexterity roll), and any missile reaching the monster in
  `ohitmon()` ([`mthrowu.c:340`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mthrowu.c#L340), before the to-hit; a refused missile drops
  there, or flies on if it has range left);
- `"magic:wand"` at the top of `mbhitm()` ([`muse.c:1597`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/muse.c#L1597)), for another
  monster's wand;
- `"magic:<ray>"` (the ray names below) in `dobuzz()` at `buzzmonst:`
  ([`zap.c:4915`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L4915), before `zap_hit()` at [`:4918`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L4918)), for a monster's ray;
- `"magic:blast"` for each square of an `explode()`, before
  `zap_over_floor()` ([`explode.c:497`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/explode.c#L497)) and before the monster there is hurt;
- `"magic:charm"` at the top of `maybe_tame()` ([`read.c:1045`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L1045)), for the charm
  monster spell (not the scroll of taming);
- `"magic:fear"` in `seffect_scare_monster()` ([`read.c:1467`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L1467)), for the cause
  fear spell;
- `"magic:lightning"` in `cast_chain_lightning()` before `zhitm()`
  ([`spell.c:1044`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/spell.c#L1044)).

Monster-against-monster melee (`mattackm()`) and kicking a monster are not
asked. The hook draws no RNG of its own.

- **Payload:** `{ ...MonsterView, kind: string }`
- **Returns:** `false` evades the effect on this monster. A blast still affects the floor and everyone else in range. A permitted hero attack then goes through `hero_attack_monster`.

**`hero_attack_monster`** — For **any** target monster (module-owned or
native; filter by `monster.type`), after `attack_monster` (for a module-owned
target):

- **Melee:** in `do_attack()` just before `override_confirmation = FALSE`
  ([`uhitm.c:515`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/uhitm.c#L515)), so before `attack_checks()` ([`uhitm.c:521`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/uhitm.c#L521)) asks *"Really
  attack?"*, and before `check_capacity()`, `overexertion()`, `exercise()`,
  `u_wipe_engr(3)` and the leprechaun dodge; after the safe-monster swap and
  *"You stop. <pet> is in the way."*, which never reach it.
- **Projectile:** at the top of `hmon()` ([`uhitm.c:826`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/uhitm.c#L826)) for `HMON_THROWN` or
  `HMON_KICKED`, so only once `thitmonst()` has already hit
  ([`dothrow.c:2251`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/dothrow.c#L2251)); a boulder pushed into a pit onto a monster reaches it too
  ([`do.c:223`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L223)). Applied polearms and thrown potions do not (they reach
  `attack_monster` only).
- **Immediate magic:** at the top of `bhitm()` ([`zap.c:160`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L160)): `bhit()` beams,
  zapping one's steed or engulfer ([`zap.c:3162`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L3162), [`:3475`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L3475)), a broken wand
  ([`apply.c:4097`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/apply.c#L4097)), and a potion of polymorph breaking on a monster
  ([`potion.c:1886`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/potion.c#L1886)), whoever threw it.
- **Rays:** in `dobuzz()` at `buzzmonst:`, before `zap_hit()` ([`zap.c:4918`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/zap.c#L4918)),
  for every ray with `type >= 0`, a polymorphed hero's breath included, but not
  a ray redirected to the steed.

- **Payload:** `{ ...MonsterView, kind: "melee" | "projectile" | "magic:<name>" }`; immediate `bhitm` / `POT_POLYMORPH` effects are `"magic:striking"`, `"magic:slow"`, `"magic:speed"`, `"magic:turn-undead"`, `"magic:polymorph"`, `"magic:cancellation"`, `"magic:teleportation"`, `"magic:invisibility"`, `"magic:locking"`, `"magic:probing"`, `"magic:opening"`, `"magic:healing"`, `"magic:light"`, `"magic:sleep"`, `"magic:stone-to-flesh"`, and `"magic:drain-life"`; `buzz` rays are `"magic:magic-missile"`, `"magic:fire"`, `"magic:cold"`, `"magic:sleep"`, `"magic:death"`, `"magic:lightning"`, `"magic:poison-gas"`, and `"magic:acid"`
- **Returns:** `false` cancels the hit or effect, after the command has spent its normal turn; `true` resolves natively. A refused melee makes `do_attack()` return TRUE (the turn is spent). A refused projectile skips only the damage: `thitmonst()` still runs `cutworm()`, `exercise(A_DEX)`, the missile-breakage roll and `passive_obj()`. A refused `bhitm()` beam returns 0, so the beam goes on and still loses 3 range. A refused ray neither hits nor misses: it passes on through the monster's square with its range unchanged.

**`object_used`** — Dispatched by `how`, at these sites:

- `"apply"`, on **any** object (module-owned or native, on any level of any
  dungeon): in `doapply()` after `getobj()` and `retouch_object()`, before the
  wand, spellbook and coin tests ([`apply.c:4235`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/apply.c#L4235)). A module object no listener takes is a box
  (`use_container()`) or gets *"Sorry, I don't know how to use that."*
  (`ECMD_OK`).
- `"invoke"`, **only** on module-owned objects declared with `invokable: true`:
  at the top of `arti_invoke()` ([`artifact.c:2140`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/artifact.c#L2140)), after `doinvoke()`'s
  `retouch_object()`.
- `"dip"`, **only** on module-owned objects being dipped: in `dodip()` after
  `inaccessible_equipment()` ([`potion.c:2285`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/potion.c#L2285)), before the fountain, sink,
  pool and potion questions.
- `"read"`, **only** on module-owned spellbook-class objects (the `"novel"`
  types) and module-owned scrolls: for a book in `doread()` just before
  `study_book()` ([`read.c:609`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L609)), after the blind refusal and the `literate`
  conduct ([`read.c:603`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L603)); for a scroll in `seffects()` after
  `exercise(A_WIS)` ([`read.c:2201`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/read.c#L2201)), when the read and confusion messages have
  been printed.
- `"loot"`, **only** for module-owned containers: in `use_container()` at
  `return used` ([`pickup.c:3240`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/pickup.c#L3240), including early `'n'`/`'q'`) when the box was
  not destroyed and was used or inspected (`':'`), in `tipcontainer_checks()`
  after *"<Box> is empty."* ([`pickup.c:4118`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/pickup.c#L4118)), and at the end of
  `tipcontainer()` ([`pickup.c:3876`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/pickup.c#L3876)) if the box was neither freed nor deleted.
- `"broken"`, **only** for module-owned boxes: in `breakchestlock()` right
  after `lknown = 1` ([`lock.c:172`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L172)), when it breaks the lock without
  destroying the box (at the end of `forcelock()` after *"You succeed in
  forcing the lock."*, and in `dokick.c` after a kick's *"THUD!"* when
  `range < 2` or *"WHAMM!!"* then *"You break open the lock!"*).

There is no `"eat"`, `"quaff"`, `"zap"` or `"wield"`.

- **Payload:** `{ ...ObjectView, how: "apply" | "dip" | "invoke" | "read" | "loot" | "broken" }`
- **Returns:** For `"apply"` and `"dip"`, `false` leaves native handling to run (for a module box's `"apply"`, `use_container()`; section 2), and `true` marks it handled and spends 1 turn. For `"invoke"`, a book's `"read"`, and a scroll's `"read"`, anything other than `true` or `"used_up"` prints NetHack's line (*"Nothing happens."*; *"You have a strange feeling for a moment, then it passes."*) and the turn is still spent (a scroll's `"read"` is also consumed by `doread()` after `trycall()` whatever the listeners return). For `"apply"`, `"dip"`, `"invoke"` and a book's `"read"`, a listener may return `"used_up"` instead of `true`: handled, 1 turn, and NetHack itself calls `useup(obj)` to consume the object (do **not** call `api.consume()` before returning `"used_up"`; if the module consumes the object with `api.consume()`, return `true` instead). For `"loot"` and `"broken"`, the hook is observation-only: every listener runs, return values are ignored, and NetHack's own time, turn and RNG accounting stands. Listeners are asked in install order until one returns `true` or `"used_up"`; that answer is final, and no later listener sees the event (this holds for a scroll's `"read"` too). The hook draws only what the module draws.

**`pick_lock`** — In `pick_lock()` ([`lock.c:519`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L519) for a box, [`lock.c:637`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/lock.c#L637) for a door), for an attempt with an unlocking tool, whether `#apply`ing a lock pick, credit card or skeleton key (manual) or started by `autounlock`'s apply-key (`do_loot_cont` on a locked box, `doopen_indir` on a locked door): after the target is chosen and every native refusal and question before an attempt has passed, and before the first attempt (`xlock` set up, `set_occupation(picklock)`). For a box at the hero's feet: after NetHack's question for that box, *"There is <doname> here; <verb> <it | its lock>?"* (*"There is the locked Jewel-Encrusted Egg here; pick its lock?"*, *"... unlock it?"*, *"... lock it?"*; or, by `autounlock`, *"Unlock it with <tool>?"*), is answered `y`, after the broken-lock and credit-card refusals and `autounlock`'s `touch_artifact`, before the chance (`ch`) is computed. Boxes answered `n` are skipped natively and never reach the hook; a refused box ends the command (the remaining boxes of the pile are not asked). For a door: after *"Lock it?"* / *"Unlock it?"* is answered `y` and `autounlock`'s `touch_artifact`, before `ch`. It does not run when an interrupted attempt is resumed (*"You resume your attempt at ..."*), nor when native refuses first (no box or door, an open or broken door, a monster in the way, *"You can't fix its broken lock"*).

- **Payload:** `{ tool: ObjectView | null, target: "door" | "box", x, y, object?: ObjectView }`: `tool` is the lock pick, card or key (`null` only for `autounlock` on a door with no tool, its untrap check declined); `(x, y)` the box's square (the hero's) or the door's; `object` (boxes only) the box
- **Returns:** Admission: the first `false` refuses the attempt: `pick_lock` returns `PICKLOCK_DID_NOTHING`, so no time passes (`#apply` returns `ECMD_OK`), no occupation starts, nothing is drawn, and the lock is unchanged; the listener prints its own line (`api.pline`). Anything else lets native run: the attempt with NetHack's chance in percent (box: lock pick `4 * Dex`, credit card `Dex`, each plus `25` / `20` for a Rogue, skeleton key `75 + Dex`, all halved for a cursed box; door: lock pick `3 * Dex` plus `30` for a Rogue, card `2 * Dex` plus `20` for a Rogue, key `70 + Dex`), one `rn2(100)` per turn of the `picklock` occupation, at most 50 turns. Listeners run in install order; `(x, y)` are absolute map coordinates. 0 RNG of its own.

**`pickup`** — In `pickup_object()` after `pickup_prinv()` has printed the
inventory line ([`pickup.c:1890`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/pickup.c#L1890)) and before `fix_ghostly_obj()`. Taking things
out of a container (`out_container()`) does not reach it.

- **Payload:** `ObjectView` of the merged inventory stack, with `quantity` set to the number picked up
- **Returns:** Observation only.

**`monster_action`** — Around each turn of a **module-owned** monster
(`mtmp.data.mod_id`). `"before"` runs at the top of `dochug()`
([`monmove.c:690`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L690), called from `dochugw()` at [`monmove.c:214`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L214)), after
`movemon()` has taken the monster's `NORMAL_SPEED` movement and run
`m_everyturn_effect()`, `minliquid()`, `m_dowear()`, a hider's or eel's
re-hiding (`rn2(4)`) and Conflict's `fightm()` (turns those end never reach the
hook), and before `STRAT_ARRIVE`, the frozen or waiting exit
([`monmove.c:717`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L717)), the sleep and `disturb()` exit ([`:727`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L727)), `m_respond()`
([`:753`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L753)) and `distfleeck()` ([`:791`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L791)), so it runs for sleeping and paralyzed
monsters too. `"after"` runs once `dochug()` returns, whatever it returned, if
the monster is still alive and on the map (`!DEADMONSTER && !mon_offmap`).

- **Payload:** `{ ...MonsterView, phase: "before" | "after" }`
- **Returns:** On `"before"`, `false` replaces native AI for this monster turn: `dochug()` returns 0 (even if the listener removed or killed the monster during `"before"`; `DEADMONSTER` is checked to return 1 only when `"before"` returns non-`false`), so `dochugw()`'s occupation-interrupt check still runs, and `"after"` is not dispatched. `true` runs native AI and then dispatches `"after"`.

**`monster_attack_hero`** — In `mattacku()` ([`mhitu.c:491`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mhitu.c#L491)) for each attack
slot of a **module-owned** monster: after `getmattk()` and the engulfed,
`skipnonmagc` and `skipdrin` skips ([`mhitu.c:786-791`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mhitu.c#L786-L791)), and before
`switch (mattk->aatyp)` ([`mhitu.c:793`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mhitu.c#L793)), so after the to-hit setup, the guess
at the hero's position and `find_offensive()` / `use_offensive()`.

- **Payload:** `{ ...MonsterView, slot: number }` (1-based, non-`AT_NONE` slots only)
- **Returns:** `false` skips this attack slot; `true` resolves the native attack. A listener that kills the monster ends `mattacku()` (it returns 1).

**`monster_killed`** — `how: "hero"` at the end of `xkilled()`, after the
corpse and treasure drop, murder and Luck, experience and
`adjalign(mtmp->malign)` ([`mon.c:3740`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L3740)); `how: "other"` at the end of
`monkilled()`, after *"May … rest in peace."* ([`mon.c:3428`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L3428)). A life-saved
monster does not reach it, nor does a death that calls `mondead()`,
`mondied()`, `monstone()` or `mongone()` directly (many trap, drowning and
genocide deaths).

- **Payload:** `{ ...MonsterView, how: "hero" | "other" }`
- **Returns:** Post-death observation; death is already complete. Every listener runs, whatever it returns, and each gets its own copy of the payload.

**`chat`** — In `dochat()` just before `return domonnoise(mtmp)`
([`sounds.c:1410`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sounds.c#L1410)), for **any** monster: after the speech checks, the
direction prompt, the statue and wall cases, the helpless refusal (*"… seems
not to notice you."*), clearing `STRAT_WAITMASK`, the eating-pet line and the
deaf line. Chatting with one's steed ([`sounds.c:1304`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sounds.c#L1304)) does not reach it.

- **Payload:** `MonsterView`
- **Returns:** Listeners run in install order until one returns `true` (the monster spoke: skips `domonnoise` and spends **1 turn**, `ECMD_TIME`); otherwise continues to native `domonnoise`.

**`level_leave`** — In `goto_level()` right after NetHack's `NHCB_LVL_LEAVE`
callbacks ([`do.c:1604-1609`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1604-L1609)): after the same-level return ([`do.c:1601`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1601)), the
*"mysterious force"* rolls and the quest-entry refusal, and before
`buried_ball_to_punishment()`, `currentlevel_rewrite()`, `keepdogs()`
([`do.c:1642`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1642)) and `savelev()` ([`do.c:1668`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L1668)). The hero and the old level are
still current; transient reflection overlays are cleared right after the
listeners return.

- **Payload:** `undefined`
- **Returns:** Observation, 0 time and 0 RNG of its own. The departure always continues. A monster still on the old level may be sent ahead (`api.monster.transfer`).

**`level_travel`** — At the end of `goto_level()` when `!gameover`, after
`pickup(1)` ([`do.c:2014`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/do.c#L2014)): arrival messages, `check_special_room()`,
`obj_delivery()` and fall damage have happened. Then `deferred_goto()` applies
`api.transfer`'s optional `at` relocation and prints its post-arrival
`message`. It is skipped on any early return from `goto_level()`.

- **Payload:** `{ from: { dnum: number, dlevel: number }, to: { dnum: number, dlevel: number, x: number, y: number }, new_level: boolean }`
- **Returns:** Observation/arrival work on the new level.

**`end_turn`** — At the end of a pass of NetHack's main loop
(`moveloop_core()`, at [`allmain.c:559`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L559) where NetHack runs its `end_turn`
callbacks, after them), once the command, `deferred_goto()`, the post-command
vision update and `cliparound()` are done (*The end of a command*, below). It
runs once after each command, after each step of a counted or running command
(`8l` runs it after each of its eight steps), and once per hero move while the
hero is helpless (`multi < 0`, with `timeSpent: true`). The further turns of an
occupation do not run it ([`allmain.c:486-511`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L486-L511) returns first): a multi-turn
action that NetHack carries on as an occupation (a counted search or wait such
as `20s` or `20.`, which `rhack()` turns into a `searching` or `waiting`
occupation at [`cmd.c:3744`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L3744); eating; digging; picking a lock; and the like) runs
it once, after the command that starts it. It does not run when
`lookaround()` stops a run ([`allmain.c:520`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L520)).

- **Payload:** `{ timeSpent: boolean }`
- **Returns:** Runs on both free (`timeSpent: false`) and time-consuming (`timeSpent: true`) commands so visual overlays stay current while clocks advance only when `timeSpent` is true.

---

### The end of a command

![The worked example takes two keys to pull one lever. Its five slide frames occur in end_turn, before monsters can respond and before the next command boundary.](mirror-move.svg)

The figure follows the first successful pull in the worked example. A free command skips the elapsed-time work on the next pass. Counts, occupations and helplessness take the paths described below.

**One pass, one command.** Each pass of `moveloop_core()` (`allmain.c`) lets
the monsters answer the previous command, then reads and runs one command (or
one step of an occupation or a count), then finishes up. So `end_turn` sees
the hero's action before any monster has answered it.

**1. Time passes**, only if the previous pass set `context.move`
([`allmain.c:199`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L199)). The hero loses `NORMAL_SPEED` movement ([`allmain.c:201`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L201)); then,
until the hero has `NORMAL_SPEED` again, `encumber_msg()` ([`allmain.c:204`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L204)) and
`movemon()` while monsters can move ([`allmain.c:212-216`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L212-L216)). When no one can move, a new
turn starts ([`allmain.c:223-389`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L223-L389)): `mcalcdistress()`, monster movement allotment,
perhaps a random monster, the hero's movement, `moves++` and the once-a-turn
effects, ending with the helplessness countdown, which can run
`deferred_goto()` ([`allmain.c:380-388`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L380-L388)). Then the once-per-hero-move work
([`allmain.c:393-437`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L393-L437)): the encumbrance message, clairvoyance, lava and pool effects,
`see_nearby_monsters()`. `movemon()` stops before any monster moves while a
level change is pending ([`mon.c:1217`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L1217)) and runs `deferred_goto()` itself
([`mon.c:1348`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/mon.c#L1348)).

**2. Before the command** ([`allmain.c:439-484`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L439-L484)): the Amulet's wish check, `find_ac()`,
the hallucination, telepathy and warning redraws, `vision_recalc()`, `bot()`
or `timebot()` with the cursor on the hero, `m_everyturn_effect()`, and
`context.move = 1`.

**3. The command** ([`allmain.c:486-537`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L486-L537)), one of:

- an occupation's further turn: one call of it, the `monster_nearby()`
  interrupt, and **return** ([`allmain.c:511`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L511));
- a count or run (`multi > 0`): `lookaround()`, which may clear the count
  (then `context.move = 0` and **return**, [`allmain.c:519-522`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L519-L522)); otherwise one
  `domove()`, or one repeat of the counted command through `rhack(cmd_key)`;
- `multi == 0`: the mail check, then `rhack(0)` reads a new command.

A command that takes no time sets `context.move = 0`, so the next pass skips
step 1.

**4. The tail** ([`allmain.c:539-564`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L539-L564)), in order: `deferred_goto()` if `u.utotype` is
set ([`allmain.c:539`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L539)); `vision_recalc()` if needed ([`allmain.c:542`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L542)); `cliparound()` ([`allmain.c:547`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L547));
the map display every seventh step of a teleport-mode run or travel
([`allmain.c:549-557`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L549-L557)); and the end-of-turn callbacks ([`allmain.c:559`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L559)). There the host runs
NetHack's own `NHCB_END_TURN` callbacks (the tutorial's), then the extension
`end_turn` listeners, in install order and then registration order, with
`{ timeSpent: !!context.move }`, and then, if any `end_turn` listener exists,
`flush_screen(1)`, which updates a changed status line, flushes the map and
puts the cursor on the hero (C has no such flush, having no listeners).

**When `end_turn` runs.** After each command, free or timed (a free one passes
`timeSpent: false`). After each step of a count, run or travel: `8l` runs it
eight times. Once for an occupation: the command that starts one runs it in its
own pass, and the further turns return early ([`allmain.c:511`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/allmain.c#L511)) and never run it,
including the turn the occupation ends or is interrupted; `20s` and `20.`
count here, because `rhack()` turns a counted command with occupation text
into a timed occupation ([`cmd.c:3744`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/cmd.c#L3744)). Once per hero move while helpless: a
paralyzed or fainted hero (`multi < 0`) runs no command, but the pass reaches
the tail, with `timeSpent: true`. It does not run when `lookaround()` stops a
count, or once the game has ended.

**An `api.transfer` from `end_turn`.** The tail's `deferred_goto()` has
already run, so the transfer stays pending past this pass. After a timed
command (`timeSpent` true), the next pass's step 1 takes the hero's movement
and runs `encumber_msg()`; `movemon()` then stops before the first monster of
the old level, which gets no answer to the command, and runs
`deferred_goto()`: `goto_level()`, the `level_travel` listeners, the `at`
landing and the message. If the hero is out of movement, a new turn starts on
the new level and its monsters move before the next input; `goto_level()`
does not end a count or run, so `multi > 0` carries on there. After a free
command (`timeSpent` false), step 1 is skipped: the next command is read and
run on the old level, and the transfer happens in that command's tail. A
module that wants the arrival before the next input transfers only when
`timeSpent` is true, as Quendor does.

## 4. Level Construction (`api.des.*` & `api.selection.*`)

Construction operations run in `build(api)` in source order with exact NetHack
5.0 `sp_lev` argument and PRNG semantics:

```text
api.des.door                 api.des.engraving
api.des.exclusion            api.des.feature
api.des.ladder               api.des.level_flags
api.des.level_init           api.des.levregion
api.des.map                  api.des.map_description
api.des.monster              api.des.non_diggable
api.des.non_passwall         api.des.object
api.des.region               api.des.stair
api.des.teleport_region      api.des.terrain
api.des.trap
api.selection.area
```

**Selections and region builders (`api.selection.area`, `api.des.region`, `api.des.non_diggable`, `api.des.non_passwall`).**
`api.selection.area(x1, y1, x2, y2)` (`selvar.c` `l_selection_fillrect`) returns an opaque selection value covering the inclusive origin-relative rectangle `(x1..x2, y1..y2)`. Quendor passes that selection to two-argument `api.des.region` and to `non_diggable` / `non_passwall`:

| Call form | Meaning (`sp_lev.c`) |
|---|---|
| `api.selection.area(x1, y1, x2, y2)` | Selection of every square in origin-relative `[x1..x2, y1..y2]`. |
| `api.des.region(selection, 'lit' \| 'unlit')` | Two-argument `lspo_region`: sets `levl[x][y].lit` on the selection (first growing a clone of `selection` by 1 square in all 8 directions when `'lit'`; lava stays lit, and `waslit` is unchanged until seen). Draws 0 RNG. |
| `api.des.region({ region: [x1, y1, x2, y2], lit?, type?, irregular?, filled?, joined?, arrival_room?, contents? })` | Single-object `lspo_region`: `lit` is `1` (lit), `0` (unlit), or `-1`/omitted (depth-random `litstate_rnd`, which draws before checking `MAXNROFROOMS`); `type` defaults to `'ordinary'`; when `irregular` is truthy (`1`/`true`), flood-fills from `(x1, y1)` and creates a room (`add_room`); when ordinary, regular, non-arrival, and outside themed rooms, lights `[x1..x2, y1..y2]` (`light_region`, expanding by 1 square when lit) without adding a room. |
| `api.des.non_diggable(selection?)` / `api.des.non_passwall(selection?)` | Marks `W_NONDIGGABLE` / `W_NONPASSWALL` on `selection`, or on the entire map when called with no arguments. |
| `api.des.map({ x, y, map })` | Places ASCII map rows `map` with **(x, y) in absolute map coordinates** and sets the level map origin for subsequent origin-relative `api.des.*` calls. |
| `api.des.level_init({ style, fg?, lit?, ... })` | Initializes map grid; omitting `lit` defaults to random lighting and draws `rn2(2)`. |
| `api.des.level_flags(...names)` | Variadic flag strings (not an array), e.g. `api.des.level_flags('nomongen', 'mazelevel')`. |
| `api.des.stair(dir, x, y)` / `ladder` / `door(state, x, y)` / `terrain(x, y, ch)` | 3-argument positional forms (origin-relative during `build(api)`). |
| `api.des.trap({ type, x, y, ... })` or `{ type, coord: [x, y], ... }` | Accepts either `x, y` or `coord: [x, y]` (origin-relative in `build`, absolute at runtime). |
| `api.des.object(spec)` / `api.des.monster(spec)` | Accept module IDs (`"quendor:..."`), return `ObjectView` / `MonsterView`, and support async `contents: async (objView) => ...` / `inventory: async (monView) => ...` callbacks (coordinate-less nested `api.des.object` calls insert into that container or monster, running `m_dowear` after `inventory`). |

There is no zero-visibility region: a dark room is an ordinary unlit
`api.des.region` (`lit = 0`), where a hero without light sees the adjacent
squares as in any dark room. Quendor's grue chamber is one.

**`api.des.teleport_region({ region, exclude?, dir? })`** — NetHack's
`des.teleport_region`: a hero arriving other than by stairs (level teleport,
trap door, `api.transfer` without a landing, `api.teleport()`) is placed in
`region` outside `exclude` (both origin-relative, like every `api.des`
coordinate). The White House, whose map origin is `x = 1`, passes
`region = [28, 7, 42, 13]` and `exclude = [29, 11, 41, 13]`: absolute
squares `(29..43, 7..13)`, the living room's interior, less its zoo
`(31..41, 12..13)` around the trophy case and the squares beside it
`(30..42, 11..13)`, the zoo's edge, so an arrival lands on rows
`y = 7..10` or on `x = 29, 43` of rows 11 to 13. With no `dir` it
sets both the up and the down arrival region.

Key Phase II construction extensions in `api.des`:

**`api.des.trap(spec)`** — identical to NetHack's `des.trap`, taking coordinates
relative to the current map origin during `build(api)` and **absolute map
coordinates** when called at runtime (outside `build(api)`). Any `api.des.*`
call made outside `build(api)` runs with map origin `(0, 0)`, window
`(COLNO, ROWNO)`, and no active `croom`, without resetting live
`level.flags` (`nomongen`, `mazelevel`, `deathdrops`, `temperature`, etc.)
or leaking a special-level coder after returning. When `api.des.trap` is
called at runtime, any newly created or updated trap square automatically
refreshes the display via `newsym(tx, ty)` with **0 extra RNG**.

**`api.des.map_description({ x, y, text, glyph?, color? })`** — attaches a
persistent terrain description to origin-relative `(x, y)` without changing
the terrain (`levl[x][y]`) in any way. `text` is 1 to 160 non-NUL, non-CR/LF UTF-16 characters;
`glyph` is one non-space printable ASCII character (`'!'..'~'`, rejecting `' '`) or a map-symbol name in NetHack's
`defsyms` order (`"S_stone"` .. `"S_expl_br"`, e.g. `"S_tree"`,
`"S_vcdoor"`, `"S_teleportation_trap"`); `color` is a color name of NetHack's
color options (`"brown"`, `"yellow"`, `"gray"`, ...). A second description on
the same square is an error. Saved on `LevelDocument` extension
`ai.mazesofmenace.phase2.map-descriptions.v1` in absolute map coordinates
(`state/FIELDS.md` section 4.1.1 gives the record exactly). 0 RNG.

- **Farlook** (`;`, `/` and autodescribe): whenever the glyph shown at the
  square is a map-symbol (cmap) glyph (or an overlaid `map_description`
  `glyph`), the description is `text` in place of the symbol's own
  explanation (`pager.c` `lookat`). An object, monster or remembered `I` on
  the square is described as usual.
- **Drawing**: the override applies only while the glyph to be drawn at the
  square is exactly the square's own background glyph (`back_to_glyph(x, y)`,
  or `S_darkroom` where that is `S_room`). Then the symbol is the named map
  symbol of the player's symset (or the literal character); with colors on,
  the color is `color` when one is given and otherwise the background
  glyph's own color. Anything else shown there (an object, a monster,
  a trap, a never-seen blank) is drawn natively.
- **A described wall** (for example a bricked-up archway; no supplied module
  uses one now) is an ordinary wall square (`VWALL`, from `|` in the map),
  made non-diggable and non-passwall with `api.des.non_diggable` /
  `api.des.non_passwall`, carrying `{ text: "a bricked-up archway",
  glyph: "S_vcdoor", color: "brown" }`. It looks like a closed door and
  farlook describes it so, while commands treat it natively as the wall it is;
  a module's `door_message` hook can reword `#open`, `#close`, and unlocking
  tools there (`action: "no_door"`), and `hero_bump` can print a bump message.

**`api.des.object(spec)` / `api.des.monster(spec)`** — places an object or monster
(supporting async `contents` / `inventory` callbacks for containers and
monster gear) and returns its semantic `ObjectView` / `MonsterView` (never a
raw engine struct).

---

## 5. Runtime Queries and Effects

### Core & Inventory Operations

**`api.hero(oid?) -> { carries?: boolean, x, y, blind, hallucinating, dex, cha, female, role, inventory: ObjectView[], amulet, dungeon, level, place, zone }`** — hero
position, `Blind()`, `Hallucination()`, current Dexterity and Charisma (`ACURR(A_DEX)`,
`ACURR(A_CHA)`), whether the hero is female (`flags.female`, which can change during polymorph), role name
(`urole.name.m`, e.g. `"Rogue"`), carried top-level inventory in pack
order (each entry includes `lit: boolean`), whether the hero carries the
Amulet (`u.uhave.amulet`), the current dungeon's name (`dname`), and `level`,
the extension level ID the hero is on (`"colossal-cave"` .. `"white-house"`), or
`null` outside the extension branch. `place` names
the level on any dungeon, the branch's included: `"dungeon:<dnum>:<dlevel>"`
from `u.uz` (stable for the game; `api.transfer` accepts it), and `zone`
the special part of the dungeon the hero stands in, by NetHack's own
tests in this order: `"endgame"` (`In_endgame`: the Planes, the Astral
Plane included), `"sanctum"` (`Is_sanctum`), `"wizard_tower"`
(`In_W_tower(u.ux, u.uy, &u.uz)`, `dungeon.c`: inside the Wizard's Tower,
the level-teleport exclusion region of its three levels) or `"sokoban"`
(`In_sokoban`, but not on an extension branch level: a branch that takes
Sokoban's place is its own); `null` anywhere else.
With an object ID, the result also includes `carries`: true exactly when that object
is in the hero's inventory, directly or at any depth inside a carried container.
An unknown or invalid ID returns false. Omitting the argument or passing null omits
the field. The query costs no turns or RNG and reveals no container contents.

**`api.moves() -> number`** — current gameplay turn counter (`moves`).

**`api.monsters() -> MonsterView[]`** — every living monster on the level the hero
can spot (`canspotmon`), in `fmon` order.

**`api.rn2(n) -> number`** — draws `rn2(n)` from the gameplay PRNG.

**`api.displayRn2(n) -> number`** — draws `rn2(n)` from NetHack's deterministic
display PRNG. Use this for hallucinated prose and other presentation-only
choices so they cannot change subsequent gameplay.

**`api.objects_at(x, y) -> ObjectView[]`** — floor objects (`OBJ_FLOOR`) at
absolute `(x, y)` on the current level, **oldest-placed first** (reverse
`fobj` order; non-integer or off-map coordinates return `[]`, **0 RNG**).

**`api.pline(text) -> Promise<void>`** — displays one top-line message (`pline("%s", text)`).

**`api.yn(question) -> Promise<"y" | "n">`** — native one-key `yn_function(question, "yn", 'n', FALSE)`: `addcmdq` is FALSE (unlike `y_n()`, [`hack.h:1342`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/include/hack.h#L1342)), so a queued key is never used as the answer, the answer is not recorded for `^A`, and a `^A` repeat asks again.

**`api.passage(text) -> Promise<void>`** — displays multi-line lore `text` as
`read_tribute()` shows a novel passage: an `NHW_MENU` window filled with
`putstr`, shown with `display_nhwindow(win, FALSE)` (tty renders it as a text
window ending in `--More--`), then destroyed; unaffected by menu color rules.
Unlike `read_tribute()`, nothing is added to message history. Lines: drop one
trailing newline, split at newlines, and break any line longer than 76
characters at its last space within the first 77 characters (the space is
dropped), or hard at 76 if there is none; repeat on the rest. `text` must be printable ASCII and newlines, at most 65536
bytes (a `TypeError` otherwise).

**`api.createObject({ id, artifact?, quantity?, spe?, buc? }, x?, y?) -> Promise<ObjectView | null>`** — resolves `id` (accepting module IDs and native object names such as `"boulder"`), creates an object via `mksobj(otyp, false, false)` (**`init = false`**,
`artif = false`, so random initial enchantment/BUC rolls are skipped unless
native `mksobj` itself draws for that class), applies explicit `quantity`,
`spe`, and `bless`/`curse`/`uncurse` overrides (**0 extra RNG**), and returns
its semantic view. With `(x, y)` it is placed on the floor there and `(x, y)`
is refreshed. With no square it is given to the hero as a newly written
scroll is: `hold_another_object(obj, "Oops!  %s out of your grasp!",
The(aobjnam(obj, "slip")), NULL)` ([`write.c:381`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/write.c#L381)). If
it is held, its inventory line is printed, then any encumbrance message, and
the result is the view of the inventory object it became (merged into a
stack, the stack, its whole `quantity` included). If it cannot be held,
*"Oops!  The <object> slips out of your grasp!"* is printed, it is dropped
(`dropx()`, or `hitfloor()` when the hero cannot reach the floor), drawing what
any such drop draws, and the result is `null`
([`invent.c:1294-1306`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/invent.c#L1294-L1306)). With
`artifact` (a module artifact id) the object becomes that artifact, named as
a level designer's artifact is (`oname` with `ONAME_LEVEL_DEF |
ONAME_KNOW_ARTI`), its appearance, enchantment and erosion known
(`dknown`, `known`, `rknown`) and the artifact discovered
(`discover_artifact`); an artifact declared `identified: true` is identified
as well, all but its curse status (below). If `artifact` already exists (and is not kept only by its module after
`api.consume`, below), the host frees the already-allocated `mksobj` instance
(`obfree`) and returns `null` (so `o_id` still advances); `obj.owt = weight(obj)`
is recomputed after applying `quantity`/`spe`/`buc` overrides. A box made this way
(`init = false`) is unlocked, untrapped and empty (`olocked = obroken =
otrapped = 0`).

**`api.setLock(oid, lock, known?) -> Promise<boolean>`** — sets the box lock of object
`oid`, one of the calling module's own types made like a box (`Is_box`),
wherever it is (the hero's pack, a floor of the current level, buried, a
monster's pack, or inside any container there, as `api.consume` finds
objects): `lock` is `"locked"` (`olocked = 1`, `obroken = 0`),
`"unlocked"` (`olocked = 0`, `obroken = 0`) or `"broken"` (`olocked = 0`,
`obroken = 1`); any other value throws a `TypeError`. It returns `false`
without effect when no such object is found or it is not one of the
module's box types (a native large box or chest is not), else `true` (also
when the lock already was so). The optional third argument `known` sets what the hero knows of the lock
(`lknown`, which makes the name say locked, unlocked or broken): `true` sets it, `false` clears it, and
left out (or `null`) it stays as it was; anything else throws a `TypeError`. It changes nothing else: not
`otrapped`, not a lock-picking attempt in progress (`xlock`), no message,
no time, **0 RNG**. The inventory is refreshed (`update_inventory`) for a
carried box and its square redrawn (`newsym`) for one on the floor. The
state is NetHack's own object fields, so saves, Livesnap and portable
State keep it with the object.

**`api.markPrize(oid) -> boolean`** — makes object `oid` the prize of this
module's branch when it replaces Sokoban, as `des.object`'s
`achievement = true` makes Sokoban's bag or amulet (`sp_lev.c`
`create_object`): it records `context.achieveo.soko_prize_oid` and `otyp`
and sets `nomerge`. The next time the object enters the hero's inventory,
by any route (picked up, taken out of a container, stolen back), NetHack
records the prize achievement (`invent.c` `addinv_core1`,
`is_soko_prize`): *"You completed Quendor"* in the disclosure,
and the livelog line *"acquired the jeweled egg of Quendor"*
(C's *"acquired the Sokoban bag of holding"*, naming the branch).
As NetHack's prize, monsters and pets leave it lying where it is. It
returns `false`, and changes nothing, when there is no such object, when the
module has no branch that replaces Sokoban, when a prize is already marked,
or when the achievement is already recorded: one prize per game. An object
already in the hero's inventory earns the achievement only when it next
enters it. **0 RNG.**

**`api.consume(oid) -> Promise<boolean>`** — uses up one of object `oid`: one the
hero carries unworn (wielded or quivered items are unwielded as `useup`
does), one inside a container the hero carries or that lies on the floor of
the current level (at any depth: `obj_extract_self` then `obfree`, or one of a
stack, and the containers' weights follow), or one lying on the floor of the
current level (`useupf(obj, 1)`), or returns `false`. It accepts ordinary objects as well
as module-owned ones, allowing, for example, the canary to eat one coin of a
stack. A module artifact it uses up
lives on in what its module made of it (the Quendor egg unfolding into its
canary): it still exists (`exist_artifact`, `nartifact_exist`), so a wish
for it makes an ordinary object of its type, and it is **kept** by its
module: its `artiexist[]` entry keeps `exists` and `found` and loses its
origin bit (`artifact_origin` always sets exactly one, so no origin marks a
kept artifact). Only `api.createObject` with that `artifact` makes it
again, which ends the keeping (the new object's origin is
`ONAME_LEVEL_DEF`). A kept artifact saves, restores and travels in
Livesnap and portable State as its `artiexist[]` bits do; consumes **0 RNG**
of its own before calling native `useup` / `useupf`.

**`api.step(mid, x, y) -> Promise<boolean>`** — moves live monster `mid` (unless
`wormno`, `mtrapped`, `usteed`, or `ustuck`) one step toward `(x, y)` with
**0 RNG**. Initializes `bestDist = (mx - x)^2 + (my - y)^2` (`dist2`) and scans
neighbors in exact row-major order **`for dy = -1..1`, `for dx = -1..1`**,
skipping out-of-bounds cells, `!goodpos(nx, ny, mtmp, 0)`, diagonal doorway
entries/exits (`dx !== 0 && dy !== 0` when source or destination `IS_DOOR`),
and non-improvements (`d >= bestDist` — ties keep the **earlier** neighbor in
scan order). Returns whether it moved. On success it removes the monster from
its square, places it on the new one, and redraws the old square and then the
new one (`newsym`). Nothing else happens. The monster's track (`mtrack`) is
left unchanged, unlike a native move ([`monmove.c:2064`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/monmove.c#L2064)). No trap,
liquid, region or vision effect runs on arrival (they apply at the monster's
next own move). The monster's sleep, paralysis or hiding state does not prevent
the step and is not changed by it.

**`api.monsterAt(x, y) -> MonsterView | null`** — the live monster at `(x, y)`,
module-owned or any other, or `null`. A module finds its own by the view's
`type` (one of its content ids).

**`api.shove(mid, x, y) -> Promise<boolean>`** — moves live monster `mid`, whoever
owns it, to exactly `(x, y)` as `rloc_to(mtmp, x, y)` places a relocated
monster. That is not free of RNG: `rloc_to` runs `set_apparxy()`, which draws
`rn2` when the hero is invisible to the monster, displaced or underwater, or
the monster cannot see (`monmove.c:2241`); if the hero has an occupation it
runs `dochugw(mtmp, FALSE)`, which may interrupt it; and it runs the shop
checks. It draws nothing else. It refuses (returning `false`) a worm (`wormno`), a trapped
monster, `usteed`, `ustuck`, the hero's square, the monster's own square, and
any square failing `goodpos(x, y, mtmp, 0)`. Machinery uses it to push a
monster out of its path or throw one back.

**`api.moveObject(oid, x, y) -> Promise<boolean>`** — moves the floor stack `oid`
of the current level to open (`ACCESSIBLE`) ground at `(x, y)`
(`obj_extract_self`, `place_object`, then `newsym` of the old square and the
new) with **0 RNG**, or returns `false` for a boulder, the hero's ball or
chain, an object not on this level's floor, or a square that is not open.

**`api.sendObject(oid, levelId) -> Promise<boolean>`** — sends object `oid` to another level of the
module's branch, as a trap door sends what falls through it (`ship_object`): it leaves this level
now (`obj_extract_self`, then `add_to_migration`, with `MIGR_RANDOM | MIGR_NOBREAK`) and arrives on
that level at a random spot, whole (what it holds goes with it) and unbroken, the next time the
hero comes there (`obj_delivery`, before the `level_travel` hook). The object may lie loose on this
level's floor, or inside a container lying on the floor, at any depth. It returns `false` for
anything else (carried or worn by the hero, in a monster's pack, buried, on another level, or
`levelId` being the level the hero is on) and throws for a level id that is not in the branch.
**0 RNG**. (Quendor's pirate sends the egg a hero abandoned to his lair this way, when he is not on
the level to take it himself.)

**`api.hurtle(dx, dy, distance) -> Promise<void>`** — native `hurtle(dx, dy, distance, false)`,
animating square-by-square forced flight across up to `distance` squares.

**`api.teleport(x, y) -> Promise<boolean>` and `api.teleport() -> Promise<boolean>`** — the hero teleports within the current level exactly as NetHack's
`teleds(x, y, TELEDS_NO_FLAGS)` (teleport.c) moves him: trap and engulfer
released, ball and chain carried, old square redrawn, vision recomputed,
`nomul(0)`, then `spoteffects(TRUE)` on the new square (traps, pools,
objects there, engravings read). With no flags `teleds` prints no
*"You materialize..."* line; every message comes from those native steps,
in their order. The operation spends no turn of its own; it runs inside
the calling hook's command.

- With `(x, y)` (both integers on the map, else `TypeError`): returns `false`
  without effect when `(x, y)` is neither `ACCESSIBLE` (`typ >= DOOR`, so a
  door in any state counts) nor supported by the active level's `floatState`
  square, or when a monster stands there (`m_at`); otherwise lands
  exactly there and returns `true`. The Guardians use this to reposition
  the hero before a throw, and the dam waterfall raft uses it to paddle.
- With no arguments: the square is chosen exactly as `u_on_rndspot(1)`
  places an arrival from below (without its Wizard's Tower case):
  `place_lregion` over the level's up-arrival region `updest` (set by
  `api.des.teleport_region` without `dir` or with `dir = "up"`; the whole
  map, `x = 1..79, y = 0..20`, when the level has none), excluding its
  `exclude` rectangle and `LR_UPTELE`/`LR_TELE` exclusion zones. RNG: up to
  200 tries, each `rn1(hx - lx + 1, lx)` then `rn1(hy - ly + 1, ly)`; a try
  fails on `bad_location` (a trap, furniture such as stairs, lava, a pool,
  the invocation square, or terrain other than `ROOM`, `AIR`, or `CORR` on
  a maze level) or a monster on the square. After 200 failures every square
  is scanned in column-major order (`x` outer) as `place_lregion` does,
  deleting a non-portal trap and moving a blocking monster with
  `rloc(RLOC_NOMSG)`. When the region is a single square, every try behaves
  as the scan does (`oneshot`, `mkmaze.c:394`): a destroyable trap there is
  deleted and a monster there is moved with `rloc(RLOC_NOMSG)`, which draws,
  or sent to limbo if that fails, before the hero lands. The hero then lands by `teleds` as above (not by
  `u_on_newpos`). Returns `true`, or `false` after native
  `impossible("Couldn't place lregion type 4!")` when nothing could be
  placed. The hero's own square is a possible landing.

**`api.transfer(levelId, message, at?) -> Promise<boolean>`** — moves the hero to
another level of the branch, or to any dungeon level named by its place
(`"dungeon:<dnum>:<dlevel>"`, as `api.hero().place` gives it: a `d_level`
as `level_tele`'s `get_level` makes one, `teleport.c`), at the end of the
current command, as a level
teleport or trap door takes him: `schedule_goto(level, UTOTYPE_NONE, NULL,
message)`, where an empty `message` (`""`) is passed as `NULL`: no message
is printed after the move (C prints a post message with `pline1`, so an empty
string would otherwise show a bare `--More--`); native `deferred_goto` then runs `goto_level(level, FALSE,
FALSE, FALSE)` (the destination is generated only if unvisited; adjacent
pets follow; `level_travel` hooks run at its end). The hero lands where
`goto_level` places any arrival not by stairs: `u_on_rndspot`, using the
destination's `updest` when it is shallower than the current level and its
`dndest` otherwise (RNG and rules as for `api.teleport()`, landing by
`u_on_newpos`). With `at = [x, y]` he is then moved, after the
`level_travel` hooks, to `(x, y)` (`u_on_newpos`, both squares redrawn,
vision recomputed) when `(x, y)` is monster-free and either `ACCESSIBLE` or
supported by the destination level's `floatState`; if `(x, y)` is blocked or
occupied, it automatically falls back to `enexto(&cc, x, y, NULL)`: a random
square among the nearest that pass `goodpos` for the hero's form, each ring of
squares shuffled with `rn2` (printing native `impossible("extension hero transfer
could not use its requested landing")` only if `enexto` finds no open square).
Finally `message` is printed with `pline` (`dfr_post_msg`). Returns `false`
without effect while another `api.transfer` is pending in the same command;
throws for an unknown `levelId` or a place with no such dungeon or level
(`dnum >= n_dgns`, `dlevel` outside `1..dunlevs_in_dungeon`), the current
level, a non-string `message`, or a malformed `at`. Scheduling draws no RNG
and spends no time of its own. The pending transfer (`{ dnum, dlevel, at }`
in the command context) is consumed by the command's own `deferred_goto()`, or,
when scheduled from `end_turn`, early in the next pass (*The end of a
command*): before the next input after a timed command, but only after the
next command following a free one, so a save at that prompt carries it. `message` may be `""`: then nothing is printed (`pline` of an
empty string prints nothing). The egg's flight home uses no `at` and no
message: it lands anywhere on the living room's free floor outside the zoo
(its `level_travel` listener may then `api.teleport` the hero before the
trophy case and says the song's close itself); the White House's return mirror
lands on or beside the spot bookmarked (`beacon`) when `#apply`ing a mirror; and the
reservoir's waterfall carries the raft rider to the quarry's recovery
channel onto its `quarry_raft` landing.

### Map Operations (`api.map.*`)
All map operations take absolute map coordinates and throw `TypeError` for a
square off the map. None spends a turn.

**`getmap(x, y) -> object`** — returns the map-cell record for the absolute square
`(x, y)` (matching `nhlua.c` `nhl_getmap`; no special-level origin is applied).
0 RNG, no display change. Fields:
`glyph` (the remembered glyph `levl[x][y].glyph`), `typ` (the `levltyp`
number), `typ_name` (`levltyp_to_name`: `"stone"`, `"vertical wall"`,
`"horizontal wall"`, ..., `"secret door"`, `"secret corridor"`, `"pool"`,
`"moat"`, ..., `"iron bars"`, `"door"`, `"corridor"`, `"room"`, `"stairs"`,
`"ladder"`, `"fountain"`, ...), `mapchr` (the special-level map character
of `typ`: `"-"` for every horizontal, corner, T, cross or drawbridge wall,
`"|"`, `"+"` for a door in any state, `"S"`, `"H"`, `"P"` pool, `"}"` moat,
`"."`, `"#"`, `"{"`, `"T"`, `"F"`, `" "` stone, `"x"` for a type without
one), `seenv`, `horizontal`, `lit`, `waslit`, `roomno`, `edge`, `candig`,
`has_trap` (`t_at` is non-null), and `flags`, a table whose fields depend on
`typ`: a `DOOR` has `nodoor` (`doormask == D_NODOOR`), `broken`, `isopen`,
`closed`, `locked`, `trapped`; an altar `shrine`; a throne `looted`; a tree
`looted`, `swarm`; a fountain `looted`, `warned`; a sink `pudding`,
`dishwasher`, `ring`; stairs and a ladder `up`, whether its stairway leads
up (`stairway_at(x, y)->up`; absent when the square has no stairway, as
special-level terrain can make), which NetHack's own Lua `nh.getmap` does
not give; any other terrain an empty table. Booleans are
JavaScript booleans. Quendor
reads `has_trap`, `typ_name` (`"fountain"`, `"secret door"`, `"door"`,
`"room"`), `mapchr`, `roomno` and the door flags.

**`canSee(x, y) -> Promise<boolean>`** — true if the hero sees `(x, y)` now
(`cansee`, after vision is brought up to date when flagged stale); a blind
hero sees nothing.

**`isLit(x, y) -> boolean`** — synchronous (awaiting it is also safe): true if `(x, y)` is lit, by its own
lighting or by a light source reaching it.

**`reveal(x1, y1, x2, y2) -> Promise<void>`** — maps the rectangle
`(x1..x2, y1..y2)` (`x1 <= x2`, `y1 <= y2`, else `TypeError`) into hero
memory exactly as NetHack's `premap_detect` (detect.c) maps a premapped
level, restricted to the rectangle: for `x = x1..x2` (outer) and
`y = y1..y2` (inner), skipping `STONE` marked non-diggable or non-passwall
(`skip_premap_detect`), it sets `seenv = SVALL`, sets `waslit = TRUE`,
clears a secret door's `wall_info`, maps and shows the background
(`map_background(x, y, 1)`), and
maps and shows the first boulder on the square (`sobj_at(BOULDER)`); then
every trap inside the rectangle, in `ftrap` order, becomes `tseen` and is
mapped and shown (`map_trap`). One difference from `premap_detect`: a
square the hero can see right now (`cansee`) keeps its `waslit`, which
vision keeps equal to its `lit` while it is in sight (so a save and
restore, which rebuilds vision, sees the same value). Monsters and other
objects are not shown; nothing grants continued vision. Last, unlike
`premap_detect`, which runs before a new level is first drawn, every square
of the rectangle the hero sees now (`cansee`), and the hero's own, is drawn
again (`newsym`, x outer, y inner), so the hero and what the hero sees there
stay shown. 0 RNG.

**`setDescription(x, y, text, color?, glyph?) -> Promise<boolean>`** — sets,
replaces or (with `text = null`) clears the `map_description` of `(x, y)`
during play, with the same fields, validation, drawing and farlook as
`api.des.map_description`, then redraws `(x, y)` (`newsym`). `color` and
`glyph` may also be `null` (treated the same as `undefined`, omitting that
override); clearing with `text = null` while passing a non-null `color` or
`glyph` throws `TypeError`. Returns `false` when nothing changed. 0 RNG.

**`setStructure(x, y, kind) -> Promise<boolean>`** — rebuilds `(x, y)` as one of
`"vertical wall"` (`VWALL`), `"horizontal wall"` (`HWALL`), `"iron bars"`
(`IRONBARS`), `"secret door"` (`SDOOR`, doormask 0), `"closed door"`
(`DOOR`, `D_CLOSED`), `"locked door"` (`DOOR`, `D_LOCKED`) or `"open door"`
(`DOOR`, `D_ISOPEN`); any other `kind` throws. It returns `false` without
effect, checking in this order, when:

1. the square's current type is not `STONE`, `VWALL`, `HWALL`, `SDOOR`,
   `DOOR`, `IRONBARS`, `ROOM`, `CORR`, `POOL` or `MOAT`;
2. it is `POOL` or `MOAT` and the hero, a monster, an active `floatState`
   square (`extension_water_support_at(x, y)`), or any object is on it;
3. it already has exactly that type and doormask;
4. the kind is anything but `"open door"` and either the hero is on the
   square or native `obstructed(x, y, TRUE)` (lock.c, the check that stops
   a door closing) is true: a monster not disguised as furniture (an unseen
   one is then remembered as `I`, `map_invisible`), or any object. So
   nothing ever shuts, walls or bars over the hero, a monster or an object.

Otherwise it sets the type (`set_levltyp`) and doormask; for a door or
secret door sets `horizontal` when a wall is beside it to the west or east
and not walls both north and south; for a horizontal wall sets
`horizontal`, otherwise clears it; then `recalc_block_point(x, y)`, a full
vision recalculation and `newsym(x, y)`, and returns `true`. No message,
0 RNG. Neighbouring wall spines are not recomputed. Quendor uses it to
shut a Mirror Box door, to open a thief's closet, to show a found quarry
seam, to raise and lower the dam's gates, and for the mason's repairs.

**`setTerrain(x, y, kind) -> Promise<boolean>`** — converts `(x, y)` from a
convertible source terrain (`STONE`, `ROOM`, `CORR`, `POOL`, `MOAT`, `VWALL`,
`HWALL`) to `kind` (`"floor"`, `"pool"`, or `"moat"`; anything else throws
`TypeError`). Other terrains or an unchanged target return `false` without
effect. Converts terrain via `set_levltyp`, clears cell `flags` and
`horizontal`, calls `recalc_block_point(x, y)`, sets `vision_full_recalc`,
runs `liquid_flow` (for `"pool"` / `"moat"`) or `pooleffects(false)` /
`minliquid` (for `"floor"`), updates vision and calls `newsym(x, y)`, and
returns `true`.

**`reflect(sourceX, sourceY, targetX, targetY) -> Promise<boolean>` and
`unreflect(targetX, targetY) -> Promise<boolean>`** — registers or clears a
transient reflected-glyph overlay at `(targetX, targetY)` showing any actor or
floor object at `(sourceX, sourceY)` (`unreflect` removes any overlay at
`(targetX, targetY)`, redraws with `newsym(targetX, targetY)`, and returns
`true`; off-map coordinates throw `TypeError`). Overlays are display-only
(never written to map memory and recomputed across redraws). The target shows,
recomputed each time the target is drawn and on every screen flush: the hero's
glyph if the hero is at the source; else the source monster's glyph (any
monster, seen or not, invisible or hiding; no pet marking; a worm tail shows the
worm); else the top floor object's glyph; else what the target would show
without the overlay. Hallucination substitutes random monsters or objects from
the display PRNG, the hero included. Neither square needs to be in view. The
overlay is painted at once (`show_glyph`, not `newsym`), with the attributes and
color of the glyph at the target square, and is never remembered. `reflect`
returns whether the source held the hero, a monster or an object.

**`permuteRectangles(rectangles, order, { animationStep = 1 } | { animationWeights } = {})`** — atomically permutes equal-sized disjoint map rectangles
(`[{ x, y, width, height }, ...]`; rectangle `i` moves to the place of
rectangle `order[i] - 1`, `order` a `1`-based bijection), moving terrain,
rooms, doors, stairs, traps (including `teledest`/`launch` endpoints),
objects, monsters, hero, engravings, map descriptions,
exclusion zones, and ice-melt timers together. Each rectangle object must have exact keys `{ x, y, width, height }`. Returns
`{ ok: true }` on success, or refuses without mutation returning
`{ ok: false, reason }` (`reason` is `'split_room'`, `'split_arrival'`,
`'split_worm'`, `'split_trap'`, `'split_pit'`, or `'split_drawbridge'`)
if the permutation would split one of those structures. Before
committing, renders intermediate frames advancing `animationStep` squares
per frame with **0 turns and 0 RNG**. A row of equal columns (the Mirror
Box's six-slot groove) is simply that many rectangles side by side.
The options hold exactly one of `animationStep` (an integer from 1 to 79)
and `animationWeights`, a nonempty array of at most 80 integers from 1 to 79
`[w1, .., wn]`: then there are exactly `n` frames (none when nothing
moves), and after frame `k` each rectangle's displacement `d` along each
axis (destination minus source, in squares) is drawn at
`sign(d) * floor((|d| * P_k * 2 + T) / (2 * T))`, the round-half-up of
`|d| * P_k / T`, where `P_k = w1 + .. + wk` and `T = w1 + .. + wn`; the last
frame lands every rectangle exactly. With `[1, 2, 3, 2, 1]` (`T = 9`), a
move of 9 columns is drawn at 1, 3, 6, 8 and 9 columns (advancing 1, 2, 3, 2,
1), a move of 5 rows at 1, 2, 3, 4 and 5 rows (`5 * 1 / 9` rounds to 1,
`5 * 3 / 9` to 2, `5 * 6 / 9` to 3, `5 * 8 / 9` to 4), and a move of 18
columns at 2, 6, 12, 16 and 18. Each frame is shown and delayed as an
`animationStep` frame is. For a fixed step, advance each axis by that many
squares per frame, stopping each axis at its destination.

**Drawing the frames.** Take an image of the displayed glyphs, and of each
square's landmark (its `map_description` glyph and color, but only where the
displayed glyph is a map symbol showing that square's current terrain: equal
to its `back_to_glyph`, or dark floor over lit floor), in each rectangle that
changes position and contains terrain other than solid stone. If there is at
least one image, first settle the message window exactly as
`display_nhwindow(WIN_MESSAGE, FALSE)` does in tty ([`wintty.c:1876-1883`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/win/tty/wintty.c#L1876-L1883)):
if a message is still waiting to be seen (none has been followed by a key
read), show `--More--`, wait for a key and clear the top line; otherwise just
mark the top line empty and leave its text on screen. A message printed in the
same command just before the call therefore always gets a `--More--` before the
first frame. If there are no images, commit immediately with no animation. Use
these same images throughout the slide, including the hero and any creatures
that were visible at the start. Before moving anything, turn off the hero's
vision (`vision_recalc(2)`). After moving, run
`fix_wall_spines(1, 0, COLNO-1, ROWNO-1)` and `set_wall_state()` over the whole
level (as [`sp_lev.c:932-934`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/sp_lev.c#L932-L934) does), then `vision_reset()` and a full
`docrt()`. This happens whether or not frames were drawn. `docrt()`'s `cls()`
([`display.c:2230-2243`](https://github.com/davidbau/NetHack/blob/f08b2abe387955a52602b0e2e9495f402bd9b703/src/display.c#L2230-L2243)) settles any pending message and clears the
whole screen, so the top line is blank afterwards.

For each frame, use the following paint order. Open ground here means a
stone, room, dark room, corridor or lit corridor glyph.

1. Clear the moving images at their previous positions. Inside the original
   image footprints, show the open-ground glyph that will land there, or
   blank stone otherwise. Outside those footprints, restore the remembered
   map glyph.
2. In rectangle order, draw each image made entirely of open ground and
   carrying no hero at both its original position and its destination.
   This keeps the groove visible as the box passes over it.
3. Draw the remaining images at their interpolated positions, first their
   open-ground cells, then their other cells. Within each pass draw the
   hero’s image last and otherwise keep rectangle order. Each painted cell
   carries its own landmark, if any, replacing whatever was there. Flush the
   screen and emit one animation frame.

### Monster Operations (`api.monster.*`)
These operations identify an actor by its current monster type. The calling
module must have declared that type. The items the actor carries, takes or
stows can be ordinary NetHack items. An actor on another level is out of
reach, except that `transfer` can redirect one already migrating.

**`current(mid) -> (MonsterView & { hp: number, max_hp: number }) | null`** — module-owned live monster on the current level, with current and maximum hit points.

**`name(mid, text) -> Promise<boolean>`** — gives one module-owned live monster
the persistent displayed name `text` through native monster naming and
redraws its square. This changes presentation, not species, identity, stats,
inventory, turns, or RNG; it returns `false` for a missing actor or empty name.

**`create({ id, peaceful?, tame?, inventory? }, x, y) -> Promise<MonsterView | null>`** — in this order:

1. Validates the owned type, coordinates and inventory specifications before
   checking `goodpos(x, y, probe, GP_AVOID_MONPOS)`; if blocked, returns
   `null` immediately with **0 RNG** (never searching nearby squares).
2. Calls `makemon(mons[mndx], x, y, NO_MINVENT | MM_NOMSG | (peaceful === false ? MM_ANGRY : 0))`
   (consuming exact native `makemon` creation RNG without default monster gear).
   With `peaceful: true` and without `tame: true`, the monster is then made peaceful and its alignment
   record set (`set_malign`), as a special level's peaceful monster is.
3. If `tame: true`, calls `tamedog(monster, null, false)` (consuming exact pet
   initialization RNG) before creating `inventory`, removing the actor via
   `mongone` and returning `null` if taming fails.
4. Creates each `inventory` entry (`[{ id, quantity?, spe?, buc? }]`) in array
   order via `mksobj(otyp, false, false)` + explicit `quan`/`spe`/BUC overrides
   + `mpickobj`.

**`remove(mid, drop?) -> Promise<boolean>`** — returns `false` for a missing
actor. With `drop === true`, first call `relobj(monster, 1, FALSE)` to drop its
inventory on its square, including any native floor effects. Then call
`mongone` and return `true`. With `drop` omitted or false, call `mongone`
directly. Its `mdrop_special_objs` checks each top-level carried item with
`obj_resists(obj, 0, 0)`. For an ordinary item even that zero-percent check
draws `rn2(100)`. Protected items such as the Amulet of Yendor fall on the
square, and the remaining inventory leaves with the monster.

**`inventory(mid) -> ObjectView[]`** — lists the monster’s top-level items in
`minvent` chain order. Returns `[]` if the actor is absent.

**`stow(mid, oid, containerOid) -> Promise<boolean>`** — both IDs must name
distinct top-level items in that monster’s pack. The container must accept
contents. A bag of tricks, a module container declared with `holds: false`,
or an item being stowed with any worn or wielded bit set makes the call return
`false`, leaving the pack intact. On success, extract the item, insert it
with native `add_to_container` (compatible stacks may merge), recompute the
container’s weight, redraw the monster’s square and return `true`.

**`take(mid, oid) -> Promise<boolean>`** — the module-owned live monster takes object `oid`
into its own pack at once: from the hero's pack, from inside a container the hero carries (at
any depth), from the floor of this level, or from inside a container lying on the floor of this
level (at any depth), wherever on the level it lies (`freeinv` or `obj_extract_self`, then
`mpickobj`; the containers' weights follow). An object the hero wears or wields (`owornmask`) is refused (`false`), as is
one that is gone, on another level or in a monster's pack. **0 RNG**, no
message. (Quendor's masked stranger takes the egg this way; NetHack's covetous AI and its
`steal_amulet` attack are not part of this API.)

**`anger(mid) -> Promise<boolean>`** — a peaceful, untame module-owned live monster
turns hostile (`mpeaceful = 0`, then `set_malign`): with no message, no
alignment or Luck penalty and no change but its attitude, **0 RNG**. A tame or
already hostile monster, or one that is gone, is refused: `false`. (Quendor's
masked stranger is created peaceful and angered when he comes for the egg.)

**`flee(mid, turns) -> Promise<boolean>`** — the owned monster flees for `turns`
(1..127) turns, as `monflee(mon, turns, TRUE, FALSE)`.

**`transfer(mid, levelId, x, y) -> Promise<boolean>`** — detaches `mid` (with its
complete inventory and container contents intact) onto native off-level
migration (`migrate_to_level` with `MIGR_EXACT_XY` targeting `(x, y)` on
`levelId`), consuming **0 turns and 0 RNG**. A monster already in transit
between levels (on `migrating_mons`) is redirected to `(x, y)` on `levelId`
instead. Redirection changes only the destination, arrival mode and preferred
square. It preserves the original departure level, direction flags, inventory
and position in the migration list. The destination accepts the same branch ids and dungeon places as
the hero’s `api.transfer`. An off-map or non-integer `(x, y)` or a monster resting on another stored
level returns `false` (does not throw `TypeError`), and transferring to the
current level is allowed.

---

## 6. Seeded PRNG Determinism Summary

Conforming engines must preserve exact seeded PRNG continuity across the extension API:
- **Explicit module draws**: `api.rn2(n)` draws directly for module logic;
  `api.displayRn2(n)` draws from the independent display stream for presentation only.
- **Level builders.** Random choices made by `api.des.*` and `api.selection.*` use the gameplay stream in native `sp_lev` call order, interleaved with the module’s own `api.rn2` calls. They leave the reserved Livesnap `rng.lua` stream untouched (see [RngState](../state/FIELDS.md#44-rngstate)).
- **Entity creation**: `api.createObject` and `api.monster.create` inventory call `mksobj(otyp, false, false)` (`init = false`); `api.monster.create` checks `goodpos` before `makemon(..., NO_MINVENT | MM_NOMSG | ...)` and runs `tamedog` before creating `inventory`. An object given to the hero that cannot be held is dropped, and draws what that drop draws.
- **Zero-RNG spatial/state operations**: `api.state.*`, `api.map.*` (including `permuteRectangles`; but see `setTerrain`, below), `api.step`, `api.moveObject`, `api.setLock`, `api.monster.flee`, `api.monster.anger`, `api.monster.take`, `api.monster.transfer` and `api.monster.stow` consume **0 gameplay PRNG calls**. Drawing a hallucinated reflection can use the display stream. See `api.monster.remove` above for native inventory checks. The terrain exception is `api.map.setTerrain`, which runs NetHack's own water handling: making pool or moat runs `liquid_flow()` (water damage to the objects there, the hero's or a monster's drowning), and making floor runs `pooleffects(FALSE)` or `minliquid()`; these draw exactly what NetHack's water damage, `drown()` and `minliquid()` draw.
- **Hooks**: dispatching a hook draws nothing; a refused `pick_lock` draws nothing (the native attempt's `rn2(100)` per turn never starts); `#force` on a module artifact box draws exactly what it draws on any box (the blade's breakage roll, `rn2(100)` per turn, a blunt weapon's `rn2(3)` on success).
- **Native movement draws**: `api.teleport(x, y)` draws nothing of its own but runs `teleds`, whose `spoteffects` may draw (a trap, a pool); `api.teleport()` first draws `place_lregion`'s `rn1` pairs; `api.transfer` draws nothing when called, and the transition (at the end of the command, or early in the next pass when scheduled from `end_turn`) draws exactly what `goto_level` draws (level creation if unvisited, `u_on_rndspot`'s `rn1` pairs, arriving pets), plus `enexto`'s ring-shuffling `rn2` when `at` is blocked; `api.shove` draws what `rloc_to` draws (see `api.shove`).

---

## 7. Scope

The operations and hooks in this document are the whole interface. A module
may use any of them, so a complete host implements all of them. Scoring
exercises the interface through Quendor, which uses 64 operations (counting `api.on`) and 19 hook
events across its five levels. The worked example visits only one Quendor
level and a small slice of the API; the scored sessions play the complete
module.
