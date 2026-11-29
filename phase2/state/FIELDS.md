# Portable Livesnap version-1 field registry

Status: normative field registry for the portable State format.

This registry closes the phrase “save all fields.” A version-1 writer emits only
the fields specified here; a reader does not discover state by inspecting its
own implementation. Each port maintains a reviewed mapping from its internal
state to these fields.

This document names the semantic records and fields. Exact enum vocabularies and
ruleset-dependent bounds are supplied by the selected immutable ruleset
registry. The generated JSON Schema is the mechanically closed structural view
of this registry; this document remains authoritative for cross-record meaning
and invariants which JSON Schema cannot express.

## Reading the schema and companion tables

An engine can implement these rules directly. Loading the tables or schema at
runtime is optional. During development, a JSON Schema 2020-12 validator can
check an exported game bundle for required fields, types, and allowed values.
Use the two tables below to write assertions about relationships and tests of
restored play.

Both tables identify their kind with `format` and their version with
`schemaVersion`. Their entries use field names and plain English.

- **`authority.json`** lists one rule per entry in `facts`. The `fact` names
  a game fact, `authority` names the field or fields that define it, and
  `invariant` states the assertion to check. Where present, `copies` lists
  other representations that must agree, `indexes` lists collections whose
  membership must agree, and `independentFrom` identifies facts with their
  own ordering or meaning. For example, check that an object carried by the
  hero appears exactly once in the hero’s inventory. Both fields can have
  valid types even when they disagree.
- **`derivations.json`** lists restore steps in dependency order in `order`.
  Each name selects an entry in `derivations` with `inputs` (saved or
  ruleset facts), `outputs` (information the restored game must provide),
  and `rng` (import must consume no random numbers). A port may store that
  information or compute it on demand. For example, after loading a pile,
  check that looking at it shows the original top object and that picking it
  up exposes the next object in saved order. The engine chooses how to look
  up the pile.

## 0. Phase II session record and semantic comparison

![Session record hierarchy. Enabled module sources go in config, saved module values in the global part, and map descriptions in individual level parts.](session-record.svg)

An adapter's `exportLivesnap()` returns and `importLivesnap(record, config?, context?)` accepts one closed
`mazes-phase2-session-3` JSON object:

```json
{
  "format": "mazes-phase2-session-3",
  "config": {
    "seed": 2026,
    "datetime": "20260115120000",
    "tzOffset": 0,
    "nethackrc": "OPTIONS=name:Example,role:Valkyrie"
  },
  "settings": { "historyEnabled": true },
  "game": {
    "format": "nethack-livesnap-bundle-1",
    "schemaVersion": 1,
    "manifest": {},
    "parts": {}
  }
}
```

- **`config` (closed):** `seed` (safe integer), `datetime` (`YYYYMMDDhhmmss`), `tzOffset` (integer minutes),
  and `nethackrc` (string), plus optional `jsModules` (`[{id, entry, files}]` holding the exact module
  sources and `module.json` of each module enabled in the game, preserved verbatim), `unix_username`
  (string), and `configfile_path`
  (string). An exported `config` holds `seed`, `datetime`, `tzOffset` (0 if the launch omitted it) and `nethackrc`,
  plus `unix_username` and `configfile_path` when the launch gave them, and `jsModules` only when at least one module
  is enabled (otherwise the key is omitted, never `[]`). `historyLimit` is never recorded.
- **`settings` (closed):** `{ "historyEnabled": boolean }`, the game's boolean `undo` option at export.
- **`game`:** the `nethack-livesnap-bundle-1` bundle specified below (`schemaVersion` `1`).
- **Validation (`state/FIELDS.md` + `state/livesnap.schema.json`):** The JSON Schema (`state/livesnap.schema.json`),
  ruleset registry (`state/nethack-5.0.0.json`), authority rules (`state/authority.json`), and derivations table
  (`state/derivations.json`) specify every rule of the `mazes-phase2-session-3` envelope and bundle; the judge
  validates exported records against these artifacts internally.
- **Semantic comparison:** When comparing two exported session records, the judge validates both against those rules,
  expands schema defaults, treats null last-seen terrain cells as stone, omits the column if all cells are stone,
  and trims trailing blanks from message-window rows. At a command boundary it treats `heroMovesThisCycle` as true
  and a monster alignment cache from a different move as move `"0"` and level `null` (section 12.1). It deletes process-local fields (`manifest.gameId`, `manifest.generation`,
  `manifest.producer`, `manifest.integrity`, `manifest.meta`, `manifest.presentation`, `manifest.checkpoint.inputSequence`,
  `manifest.checkpoint.turnSequence`, `parts.presentation`, `parts.global.identity.gameId`, and `parts.global.time.turnSequence`),
  sorts `manifest.levels` by `levelId`, omits `false` species in the active and tutorial-suspended egg knowledge maps, sorts object keys, and compares deep JSON equality.
  Everything else must equal the reference record exactly, including `config` (only enabled modules, no `historyLimit`),
  `settings.historyEnabled`, array order and every counter. Optional manifest members are compared too, so write
  `ruleset` with only `name`, `version` and `variant`, each part reference with only `partId` and `format`, and no
  `summary` on level part references, as the reference does.
- **How exports are scored:** A scored session can ask your adapter to export at a command boundary. The judge validates
  the record (a record that fails validation fails that export) and compares it with the reference record as above. An
  `exportLivesnap()` that throws, returns a non-object, or returns more than 32 MiB of JSON fails that export; one that
  takes more than 10 seconds stops the session there. Checkpoint exports and resume observations score inside Livesnap
  without inflating Base or Extension screen totals.
- **How imports are scored:** The judge loads reference saves into fresh engine instances via `importLivesnap(record, config)`
  and scores positional screen parity along short continuations inside Livesnap. An import must return a `command`
  observation with no PRNG calls within 10 seconds, or that session stops there. A failed export never prevents import credit.
- **How reloads are scored:** A scored session can also ask your adapter to reload its own save at a command boundary:
  `exportLivesnap()`, `close()`, `importLivesnap()` of the record just exported, then `exportLivesnap()` again at once,
  and play goes on from the restored game: the first export equals the
  reference record (as above), the screen your import returns equals the screen the exporting game showed, and the
  second export equals the record imported by the semantic comparison above (so process-local fields such as
  `manifest.checkpoint.inputSequence` and `turnSequence` may differ) with `parts.presentation` equal too. A restored game starts a fresh undo
  history at its restored boundary. If the first export fails the session goes on unrestored; if the import fails the
  session stops there.
- **The config of an import:** the judge passes the record's own `config`, plus `historyLimit` in a session with undo,
  plus the session's `jsModules` when the record enables none (those modules are installed and stay disabled).
- **Refusing a record:** `importLivesnap(record, config)` refuses by throwing (a rejected promise) before any game owns
  input. It refuses when a module's bytes differ, when a module the record enabled is absent from `config`, or when
  `seed`, `datetime`, `tzOffset`, `nethackrc` or another launch setting differs. With `config` omitted it uses the
  record's own; `historyLimit` is never a conflict.
- **`manifest.requirements`:** Sorted array of required extension keys actually present in the bundle's `extensions` maps:
  include `"ai.mazesofmenace.phase2.modules.v1"` when `parts.global.extensions` carries it, and include
  `"ai.mazesofmenace.phase2.map-descriptions.v1"` if and only if at least one retained `LevelDocument` carries that extension.
- **Canonical identifiers:** Entity and level IDs are compared literally against the judge's reference saves; use these forms:

| Identifier | Form | Example |
|---|---|---|
| level | `level:<ledger number>` | `level:1` |
| monster | `monster:<m_id>` | `monster:43` |
| object | `object:<o_id>` | `object:36` |
| timer | `timer:<tid>` | `timer:1` |
| long worm | `worm:<worm number>` | `worm:1` |
| trap, stairway or ladder, engraving | `trap:<x>:<y>`, `stair:<x>:<y>`, `engraving:<x>:<y>` | `trap:53:12` |
| room | `room:<room number index>` | `room:0` |
| region | `region:<n>` (1-based in the level's region order) | `region:1` |
| light source | `light:object:<o_id>`, `light:monster:<m_id>`, `light:hero`, or `light:<n>` (`nextLightSource`) | `light:object:12`, `light:hero` |
| dungeon branch | `branch:<id>` (0-based C `branch->id`, `dungeon.c:545`) | `branch:0` |
| special level | `special:<k>` (1-based position in the special-level chain, `sp_levchn` order) | `special:1` |
| fruit | `fruit:<fid>` | `fruit:1` |

A `$ref` to an entity in the same part is `#/entities/<kind>/<id>`; to an entity owned by another part it is
`<partId>#/entities/<kind>/<id>`. So global `ordering.lightSources` writes a current-level light as
`level:N#/entities/lightSources/...`, and a timer on a floor corpse targets `level:N#/entities/objects/object:M`.
`config.extensions` never appears in a Phase II record.

## 1. Field descriptor conventions

Types used below:

- `bool`: JSON boolean;
- `int`: JSON integer in the interoperable range;
- `int64`: canonical decimal string;
- `u64hex`: sixteen lowercase hexadecimal digits;
- `u64decimal`: canonical unsigned 64-bit decimal string;
- `positive-decimal`: canonical positive decimal integer string with no bound;
- `string`: JSON string;
- `enum:X`: key from ruleset enum X;
- `coord`: `[x, y]`;
- `level-id`, `entity-id`: stable string identity;
- `ref:X`: `$ref` to record kind X;
- `historical-id:X`: plain stable-ID string typed by its field schema; it may
  outlive record kind X and therefore does not resolve;
- `array<X>`: ordered JSON array unless explicitly marked a set;
- `map<K,V>`: JSON object used as a key/value map; member order is irrelevant;
- `record:X`: nested record defined in this registry; and
- `extension-map`: registered extension object.

Presence codes describe the expanded semantic record. Canonical JSON may omit
a field that has an exact schema default even when the expanded field is marked
`R`; the rules below define that mechanical elision.

Presence codes:

- `R`: REQUIRED in the expanded semantic record and REQUIRED on the wire when
  the generated schema gives it no default;
- `N`: OPTIONAL, with the exact semantic default `null`;
- `D`: OPTIONAL, with the exact default shown in the field's type or meaning;
- `O`: OPTIONAL with the stated non-gameplay absence semantics; and
- `C`: conditionally REQUIRED when its named discriminator selects it.

Default elision is explicit and closed. Across all records, defaultable
booleans default to `false` unless the field states otherwise
(`GameplayFlags.statusUpdates` and the `displayOptions` flags marked true), nullable fields have default `null`, defaultable
variable-length collections have default `[]` or `{}`, and `extensions` has
default `{}`. The generated schema marks every such property with its exact
default and removes it from the JSON `required` array. Fixed-size arrays,
complete ruleset-keyed maps, identities, discriminators, ownership records,
and every number or string without an individually declared default remain
REQUIRED on the wire. There is no inference from C zero-initialization or a
JavaScript constructor.

A writer MAY emit an explicit default in non-canonical JSON. Canonical JSON
omits it. Readers expand defaults conceptually before applying the invariants in
this registry; they need not allocate the expanded representation.

Unknown members in core records are forbidden. Extension fields occur only in
`extensions`.

## 2. Manifest records

### 2.1 `Manifest`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `format` | string | R | Exact value `nethack-livesnap-manifest-1`. |
| `schemaVersion` | int | R | Exact released manifest schema revision. |
| `profile` | enum:restore-profile | R | `continuous` for version 1. |
| `ruleset` | record:Ruleset | R | Semantic game/table compatibility. |
| `producer` | record:Producer | O, absent | Provenance; never gameplay state. |
| `gameId` | string | R | Routing copy of `IdentityState.gameId`; retained by every copy, rollback, and fork and MUST match the global part. |
| `generation` | int64 | R | Publication generation along one branch; not unique across forks. |
| `checkpoint` | record:Checkpoint | R | Legal capture boundary and sequence. |
| `currentLevel` | level-id | R | The active level, present in `levels`. |
| `global` | record:PartReference | R | Global-state part. |
| `levels` | array<record:LevelPartReference> | R | One entry per retained generated level. Array MUST be sorted in lexicographic UTF-16 code-unit string order by `levelId` (e.g. `"level:10"` before `"level:2"`, matching JavaScript `Array.prototype.sort()` — NOT numeric ledger order); order is not gameplay state. |
| `presentation` | record:PartReference | O, absent | Optional presentation state. |
| `requirements` | array<string> | R | Sorted set of required capabilities. |
| `meta` | record:ManifestSummary | O, absent | Non-authoritative loading/lobby summary. |
| `integrity` | record:Integrity | O, absent | Present only on a repaired snapshot; absent means exact. |
| `extensions` | extension-map | R | Empty object when unused. |

`Integrity` records a snapshot its writer had to repair because the game state
it captured was corrupt or broke the writer's own checks. It has REQUIRED `status` (exactly `repaired`) and `repairs`, a non-empty
array of records with REQUIRED strings `entity` (what was affected) and
`problem` (why), and `action`, either `dropped` (the entity was left out) or
`reference cut` (a reference to a left-out entity was set to null or removed).

### 2.2 `Ruleset`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `name` | string | R | Game family, normally `NetHack`. |
| `version` | string | R | Exact supported NetHack version, 5.0.0 or newer. |
| `variant` | string | R | Game variant, normally `upstream`. |
| `revision` | string | O, absent | More precise semantic source revision. |
| `dataRevision` | string | O, absent | Static table registry revision. |
| `tableDigests` | map<string,string> | O, absent | Optional exact table hashes. |

Version 1 defines no pre-5.0 ruleset. The exact writer version selects the
normative static-key and C-identifier mapping tables in the ruleset registry (`nethack-5.0.0.json`);
those tables are specification material and are not serialized in this record.
Compatible upstream patch releases are forward-readable: a 5.0.1 reader MUST
accept 5.0.0, using the registry's explicit migration/default table. No reader
infers compatibility from version syntax or unknown field presence. After a
forward patch migration, re-export names the later active ruleset and subsequent
play follows that release; exact behavior equivalence across the patches is
claimed only when the registry explicitly declares it.

### 2.3 `Producer`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `port` | string | R | Producing implementation. |
| `version` | string | O, absent | Producer release. |
| `engineHash` | string | O, absent | Optional exact-build identity. |

### 2.4 `Checkpoint`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `kind` | enum:checkpoint-kind | R | `top-level-command-boundary`. |
| `moves` | int64 | R | NetHack move counter. |
| `inputSequence` | int64 | R | Count/index of committed player input. |
| `turnSequence` | int64 | R | Completed engine-turn sequence, distinct from moves where the ruleset distinguishes them. |

### 2.5 `PartReference`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `partId` | string | R | Logical part identity. |
| `format` | string | R | Required document format. |
| `href` | string | O, absent | Packaging address. |
| `digest` | record:Digest | O, absent | Optional integrity/content address. |
| `contentEncoding` | enum:content-encoding | O, `identity` | Storage encoding applied to the part bytes. |
| `byteLength` | int | O, absent | Stored encoded byte length. |
| `decodedByteLength` | int | O, absent | UTF-8 JSON byte length after storage decoding. |

At least one of `href`, an enclosing bundle entry with the same `partId`, or a
storage-profile resolver is REQUIRED.

### 2.6 `LevelPartReference`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `levelId` | level-id | R | Stable level identity. |
| `part` | record:PartReference | R | Level document. |
| `roomOrder` | array<room-id> | R | Authoritative small directory of local room IDs in semantic room-number order; MUST equal the level body's `roomOrder` when loaded. |
| `summary` | record:LevelSummary | O, absent | Non-authoritative prefetch/UI facts. |

## 3. Common gameplay records

### 3.1 `LevelAddress`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `levelId` | level-id | R | Stable identity used by references. |
| `dungeon` | enum:dungeon-key | R | Ruleset dungeon/branch key. |
| `depth` | int | R | Global dungeon depth matching C's `depth(&lev)` (`dungeon.depth_start + dlevel - 1`, e.g. `3..10` in the Gnomish Mines, `-5..0` in the Elemental Planes); local branch depth `dlevel` is `ledger - dungeon.ledgerStart`. |
| `ledger` | int | R | Upstream `ledger_no()` = `ledger_start + dlevel` (`dungeon.c:1411`). |

Semantic checkpoint comparison checks entity IDs and reference strings
verbatim, so adapters MUST emit the canonical ID formats:

| Entity / reference | Canonical format | Notes |
|---|---|---|
| Objects | `object:<o_id>` | Numeric C `o_id`. |
| Monsters | `monster:<m_id>` | Numeric C `m_id` (`monster:0` legal only on embedded bones remnants). |
| Timers | `timer:<tid>` | Numeric C timer ID. |
| Branches | `branch:<id>` | Zero-based dungeon/branch index. |
| Levels | `level:<ledger>` | 1-based ruleset level ledger. |
| Rooms / subrooms | `room:<roomNumberIndex>` | 0-based; main rooms `0..nroom-1`, subrooms start at `MAXNROFROOMS + 1` (`41`). |
| Fruits | `fruit:<fid>` | Numeric C fruit ID. |
| Long worms | `worm:<wormno>` | 1-based worm number. |
| Traps, engravings, stairs | `trap:<x>:<y>`, `engraving:<x>:<y>`, `stair:<x>:<y>` | Map coordinates of the feature. |
| Level regions, bubbles, specials | `region:<n>`, `bubble:<n>`, `special:<n>` | 1-based positional index `1..N`. |
| Light sources | `light:object:<o_id>`, `light:monster:<m_id>`, `light:hero` | Derived from owner target (`light:hero` when `m_id === 1` / `youmonst`); `light:<n>` only when unattached. |

### 3.2 `Alignment`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `type` | enum:alignment | R | Lawful, neutral, chaotic, or unaligned. |
| `record` | int | R | Current alignment record. |
| `abuse` | int | R | Alignment abuse counter. |
| `baseOriginal` | enum:alignment | R | Initial alignment. |
| `baseCurrent` | enum:alignment | R | Alignment after conversion. |

### 3.3 `Attributes`

Each of `strength`, `intelligence`, `wisdom`, `dexterity`, `constitution`, and
`charisma` is REQUIRED. Every attribute value is a `record:AttributeValue`:

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `current` | int | R | Upstream `u.acurr` (`ABASE()`): the stored base value, not the effective `ACURR()`, which adds `bonus`, `temporary` and equipment such as gauntlets of power. |
| `maximum` | int | R | Upstream `u.amax` (`AMAX()`). |
| `bonus` | int | R | Upstream `u.abon` (`ABON()`), from rings and other worn items. |
| `exercise` | int | R | Upstream `u.aexe` (`AEXE()`), the exercise/abuse accumulator. |
| `temporary` | int | R | Upstream `u.atemp` (`ATEMP()`). |
| `temporaryTimeout` | int | R | Upstream `u.atime` (`ATIME()`). |

### 3.4 `PropertyState`

`properties` is a map keyed by every ruleset property. Each value is:

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `intrinsic` | int64 | R | Upstream `u.uprops[p].intrinsic`, written as the raw value: the low `TIMEOUT` bits are the remaining timeout, and the `FROMEXPER`, `FROMRACE`, `FROMOUTSIDE`, `FROMFORM` and `I_SPECIAL` bits (prop.h) stay set in it. |
| `extrinsic` | int64 | R | Upstream `u.uprops[p].extrinsic`, the raw `W_*` worn-slot mask. |
| `blocked` | int64 | R | Upstream `u.uprops[p].blocked`, the raw `W_*` mask of items blocking the property. |

All ruleset properties are present, including zero-valued entries. A port must
not infer absence from which properties its internal object happened to allocate.

### 3.5 Auxiliary closed records

- `Digest`: REQUIRED `algorithm` and `value` strings.
- `Direction3`: REQUIRED integer `dx`, `dy`, and `dz`.
- `Rectangle`: REQUIRED integer `lowX`, `highX`, `lowY`, and `highY`, with the
  registry's inclusive-bound convention.
- `ArrivalState`: `upDestination` and `downDestination` are `N`; each non-null
  destination has REQUIRED inclusive rectangles `area` and `exclusionArea`.
- `ExclusionZone`: REQUIRED `type` (one of `down stair`, `up stair`, `portal`,
  `branch`, `teleport`, `up teleport`, `down teleport`, or `monster generation`)
  and inclusive `rectangle`. Array order preserves the upstream chain.
- `LevelEntities`: REQUIRED maps `monsters`, `objects`, `traps`, `engravings`,
  `stairs`, `regions`, `lightSources`, and `worms`, plus ordered arrays
  `cemetery` and `shopDamage`.  `cemetery` and `shopDamage` are sequences rather
  than ID registries because their C records have no independent identity and
  are never referenced.
- `ManifestSummary`: OPTIONAL non-authoritative `playerName`, `role`,
  `experienceLevel`, `hitPoints`, `maximumHitPoints`, `moves`, and `savedAt`.
- `LevelSummary`: OPTIONAL non-authoritative `displayName`, `lastActiveMove`,
  `upConnections`, and `downConnections`.
- `SpellState`: REQUIRED `spell`, `level`, and `knowledge`; the enclosing
  spell array contains learned entries in ruleset slot order. The unlisted
  trailing slots are empty, and a reader MUST reconstruct the full slot
  capacity defined by its compatible ruleset so later learning can use them.
  `spell` is the object key of upstream `sp_id`, `level` is raw `sp_lev`, and
  `knowledge` is raw `sp_know`, the turns of retention left (20000 when freshly
  learned), not the percentage the spell menu shows. Empty (`NO_SPELL`) slots
  are skipped.
- `HeroEventState`: REQUIRED `minorOracle`, `majorOracle`, `readTribute`,
  `questCalled`, `questExpelled`, `questCompleted`, `castleTuneKnowledge`,
  `openedCastleDrawbridge`, `invoked`, `enteredGehennom`, `handOfElbereth`,
  `demigod`, `vibratingSquare`, `ascended`, and `amuletWish`: upstream
  `u.uevent` (`you.h:39`). `castleTuneKnowledge` (`uheard_tune`) and
  `handOfElbereth` (`uhand_of_elbereth`) are integers 0-3 copied raw; every
  other field is a boolean.
- `UniquePossessions`: REQUIRED `amulet`, `bell`, `book`, `candelabrum`, and
  `questArtifact` booleans: upstream `u.uhave` (`you.h:30`), with
  `candelabrum` from `menorah` and `questArtifact` from `questart`.
- `ObjectPlacement`: REQUIRED `kind` and exactly the selected arm's fields as
  detailed in section 7; it is not a fixed bag of nullable owner pointers.
- Object type-conditioned state has no nested record or second discriminator.
  `Object.type` selects exactly the direct fields declared for that type's
  registry `stateKind`. Every object type has an explicit registered shape,
  including `none`; unknown shapes require a capability.

## 4. Global document

### 4.1 `GlobalDocument`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `format` | string | R | `nethack-livesnap-global-1`. |
| `schemaVersion` | int | R | Global schema revision. |
| `ruleset` | record:Ruleset | R | Must match manifest. |
| `partId` | string | R | `global`. |
| `identity` | record:IdentityState | R | Dynamic ID allocation state. |
| `time` | record:TimeState | R | In-game counters and historical time facts; never the current host clock. |
| `rng` | record:RngState | R | Every logical RNG stream. |
| `player` | record:PlayerIdentity | R | Character selection and names. |
| `gameplayFlags` | record:GameplayFlags | R | Closed persistent option/flag state. |
| `hero` | record:Hero | R | Complete hero state. |
| `dungeon` | record:DungeonState | R | Topology and special-level assignments. |
| `knowledge` | record:KnowledgeState | R | Discoveries and remembered overview. |
| `progress` | record:ProgressState | R | Quest/artifact/oracle/event progress. |
| `entities` | record:GlobalEntities | R | Global/transit dynamic records. |
| `ordering` | record:GlobalOrdering | R | Significant global sequences. |
| `scheduler` | record:Scheduler | R | Timers and scheduled facts. |
| `commandContext` | record:CommandContextState | R | Persistent command-related facts valid after a completed command; never a suspended call stack. |
| `history` | record:HistoryState | R | Message/game history. |
| `staticOverlays` | record:StaticOverlays | R | Per-game changes to ruleset tables. |
| `scriptState` | record:ScriptState | R | Closed ruleset script variables, never a VM dump. |
| `tutorial` | record:TutorialState | D | Global tutorial event progress and optional suspended real-game state; default `{hungerWarningCompleted:false,suspension:null}`. |
| `extensions` | extension-map | R | Registered semantics only. |

#### 4.1.1 Phase II global extensions

The contestant profile treats port-specific global extensions as opaque objects. Contest modules use the following public records.

##### `ai.mazesofmenace.phase2.modules.v1`

This GlobalDocument extension records the JavaScript modules enabled in a game. `modules` lists them with exact keys `{id, version, namespace}` (keep `namespace: null` explicit if none; each declared content namespace has one enabled owner) in `config.jsModules` order; `moduleState` maps each listed module id to a JSON object holding `__host_enabled` (always `true` in a save) alongside the values the module stored with `api.state`; `objectTypes` and `monsterTypes` contain the `{key, like}` records (where `like` MUST name a base ruleset type, not another module type) of the object and monster types those modules add, in registration order, and `artifactTypes` the `{key}` records of the artifacts they declare. `namespace` and added type-key segments MUST match `/^[a-z][a-z0-9_]{1,31}$/` (min length 2, no hyphens). A module installed but disabled (via the `?` selector or `OPTIONS=mods`) is left out entirely: its entry in `modules`, its `moduleState` entry, and the types only it adds (a type several modules add stays while any of them is enabled). A game with no module enabled carries no such extension (an empty `{}` or `{modules: []}` is rejected), and its record is an ordinary NetHack record. Every field defaults to empty. Module sources come from the session configuration, so the extension holds data only and binds those sources to added type keys and saved state without exposing an implementation table index. List `"ai.mazesofmenace.phase2.modules.v1"` in `manifest.requirements` whenever this extension is present.

**`moduleState`.** Every listed module has an entry: the host writes `__host_enabled` when it installs the module. A module's other keys are exactly those it stored with `api.state.set`: a key it never set is absent, and a key set to `null` is present with the value `null`. Each value is plain JSON. A `moduleState` key that names no listed module makes the record invalid. Semantic comparison (section 0) sorts object members, so member order carries no meaning; array order does. Absent, `null` and `false` are three different values.

**Added types.** An added type's `key` is `mod:` followed by its content id, which begins with its module's `namespace` (Quendor's egg: `mod:quendor:jeweled_egg`). The key appears wherever the ruleset's own key of that kind may: an object's `type`, a monster's `species`, an artifact's entry in `progress.artifacts` and an object's `artifact`. An added object or monster type is valid in exactly the schema positions where its `like` type is; `like` selects the record shape and defaults, not the type's identity. Added artifacts follow the ruleset's own artifacts and carry the same artifact flags. Every added object type MUST appear in `staticOverlays.objectDefinitions` with its own declared `material` override (not its `like` type's `material`), omitted/null `descriptionSource`, no `unidentifiedDescription`, `generationProbability` 0, and `directionBehavior: "non-directional"` for a wand-like type; it MUST also appear in `knowledge.objectTypeKnowledge` starting `{encountered: true, nameKnown: true}`, and never appears in `knowledge.objectDiscoveries`. An added monster type is never generated at random and cannot be genocided; its `progress.monsterVitality` entry starts as every monster's does: `born` and `died` 0, the other facts false.

**Replacing Sokoban.** A module with `nativeRole: "sokoban"` is saved under that branch identity: its dungeon keeps the native name (`Sokoban`), with `levelCount` the module's number of levels; its levels are ordinary level parts of that dungeon (`identity.dungeon` `Sokoban`, ids `level:<ledger number>`); the native achievements keep their names (*entered Sokoban*), and a prize marked with `api.markPrize` is the native Sokoban prize in `CommandContext.achievementTracking`. Each module level is a `dungeon.specialLevels` entry whose `key` is the level's `id` in `definition.levels`, but they are saved in the reverse of that order. The branch climbs, so `definition.levels[0]` is its entry level, the bottom one: with `n` levels and the dungeon's `ledgerStart` `L`, `definition.levels[i]` is dungeon level `n − i`, saved as part `level:<L + n − i>`, and the branch's entries run through `specialLevelOrder` from dungeon level 1 (the last of `definition.levels`) to the entry level (the first); in the worked example, `ledgerStart` is 67, so `white-house` is `level:68` and `colossal-cave` is `level:72`. Compute these IDs from each game’s dungeon layout. A special-level entry names its level even before the hero visits it or a level part exists. Objects and monsters the module creates or moves are ordinary records: an object sent with `api.sendObject` has placement `migrating` (random arrival, `doNotBreak` true) until the hero arrives at its destination, and a name given with `api.monster.name` is the monster's given name.

**A monster between levels.** When Quendor sends the pirate away with `api.monster.transfer`, his existing `monster:<mid>` moves into the global monster registry and `ordering.migratingMonsters`. His bag and its contents move into the global object registry with their IDs and ownership intact. His `placement` is `migrating`, `position` is null, `believedHeroPosition` is `[0, 0]`, and `track` is empty. Write the target ledger ID in `destinationLevel`, `"exact coordinates"` in `arrivalMode`, and the landing square in `preferredPosition`. If the module redirects him before arrival, only those three fields change. Keep his `originLevel`, both departure flags and his place in the migration order. Section 6 gives the full monster record.

##### `ai.mazesofmenace.phase2.map-descriptions.v1`

This LevelDocument extension (permitted only on a level part) records the farlook descriptions a module gives map squares (`api.des.map_description` in `extensions/API.md`), in absolute map coordinates. It is exactly `{descriptions:[...]}`; each entry is `{position:[x,y], text, glyph?, color?}` with x 1 to 79 and y 0 to 20, `text` 1 to 160 UTF-16 characters with no NUL or line break, `glyph` either one non-space printable ASCII character (`0x21..0x7e`, rejecting `" "`) or a map symbol name such as `S_tree` (drawn with that symbol of the player's symset), and `color` a color name of the game's color options (`red`, `light blue`, `no color`, ...). Optional `glyph` and `color` are non-nullable: omit the field when absent (setting `null` is rejected). Entries are unique by position and sorted row-major (by y, then x). A level with no descriptions omits the extension, and `manifest.requirements` includes `"ai.mazesofmenace.phase2.map-descriptions.v1"` if and only if at least one retained level part carries it.

### 4.2 `IdentityState`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `gameId` | string | R | Immutable game-family identity, retained unchanged by all copies, rollbacks, and forks. |
| `nextEntity` | int64 | R | Next value in the single shared object/monster identity sequence. Upstream `next_ident()` uses this one RNG-stepped allocator for both record kinds. |
| `nextTimer` | int64 | R | Next timer identity sequence. |
| `nextLightSource` | int64 | R | `max(nextEntity, 1 + n)`, where `n` is the largest number of any anonymous `light:<n>` identity issued. In NetHack 5.0 every light belongs to an object, a monster or the hero, so it equals `nextEntity`. A reader rejects a value not above every live `light:<n>`. |
| `nextDungeonBranch` | int64 | R | NetHack's `branch_id` counter in `add_branch()` (`dungeon.c`): the id the next dungeon branch would receive, which is the number of branches made so far. All branches are made when the dungeon is set up (7 in an ordinary game, and also 7 with Quendor). Unrelated to snapshot forks. |
| `heroSequence` | int64 | R | NetHack's `hero_seq` (`allmain.c`): set to `8 * moves` when a new turn begins and increased by one just before each hero action, so at a command boundary it is `8 * moves + n`, with `n` numbering the hero action about to be entered this turn. A command that takes no time does not change it. Upstream saves recompute it; Livesnap stores it, and a reader restores it exactly. |

### 4.3 `TimeState`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `moves` | int64 | R | NetHack move counter. |
| `turnSequence` | int64 | R | Engine turn sequence. |
| `elapsedSimulationSeconds` | int64 | R | Deterministic simulated elapsed time. In Phase II the clock is pinned at `config.datetime`, so it is `"0"`. |
| `birthDatetime` | string | R | Character birth instant as canonical UTC `YYYY-MM-DDTHH:mm:ssZ`: `config.datetime` read as local time and converted with `config.tzOffset` (minutes to add to reach UTC), so `20260115120000` with `tzOffset` 300 is `2026-01-15T17:00:00Z`. |
| `realTimeSeconds` | int64 | R | Accumulated play time when ruleset-visible (`urealtime.realtime`). In Phase II the clock is pinned, so it is `"0"`. |

The current datetime, timezone, moon phase, Friday-the-13th observation, host
monotonic origin, and start of the current timing interval are not wire fields.
`birthDatetime` has exactly one representation: the proleptic-Gregorian UTC
instant at whole-second precision, with four-digit year and literal `T` and
`Z`; offsets, fractional seconds, and implementation-local civil time strings
are forbidden. A loader converts that instant to the ruleset's saved birth-time
value.
On human restore the implementation queries its current real clock. A controlled
clock for replay or multiplayer is execution-environment input, not livesnap
state. Any effect already applied to luck or another gameplay field is preserved
in that field.

### 4.4 `RngState`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `core` | record:RngStream | R | Gameplay RNG. |
| `display` | record:RngStream | R | Hallucination/display RNG. |
| `lua` | record:RngStream | R | Special-level/Lua RNG. |
| `boundaryReseeding` | record:BoundaryReseeding | O, absent | Deterministic level-stream mode and the exact state of its level and event-key streams. Absence disables the mode. |

Each `RngStream` has REQUIRED `algorithm` (exactly `isaac64`),
`algorithmVersion` (exactly `1`), `wordEncoding` (exactly
`u64-lower-hex-16`), `accumulator`, `lastResult`, `counter`, `remaining`,
`memory`, and `results`. The three scalar words and every array element are
`u64hex`; `remaining` is an integer 0..256; and `memory` and `results` each have
exactly 256 elements. These are respectively ISAAC64 state `a`, `b`, `c`, `n`,
`m[256]`, and `r[256]`. Their values and the set of streams are fixed by the
selected ruleset, not selected by the producer. Upstream 5.0 has only the core
and display streams (`rnd.c:24-28`); Lua's random calls draw from core
(`nhlua.c:940`). `lua` is a reserved stream that no gameplay draws from: write
the state of a fresh ISAAC64 seeded the way `init_isaac64()` seeds
(`rnd.c:43`), from the 8 little-endian bytes of `config.seed` (the same state
an untouched display stream holds), and never advance it. A diagnostic call
count is not gameplay state and is not stored; a producer may put one in
non-authoritative manifest metadata.

`BoundaryReseeding` has REQUIRED `derivation` (exactly `level-streams-v1`),
`masterSeed` (`u64decimal`) and `levels`, and OPTIONAL `keyed`. Each
`LevelStream` row has REQUIRED non-negative integer `dungeonNumber`, positive
integer `levelNumber`, and `state` (`u64decimal`); the rows are unique and
sorted by dungeon number, then level number. `keyed` (`KeyedEventStreams`) is
present exactly when the keyed event streams are on. It has REQUIRED
`arrivalSeed` (`u64decimal`), non-negative integers `arrivalTurn` and
`labelTurn`, and arrays `keys`, `labels`, `counts` and `monsters`:

- each `KeyedEventStream` row has REQUIRED `key`, `state` (`u64decimal`) and
  non-negative integer `births`, one row per event key in exact order (`spawn`,
  `hero-melee`, `monster-melee`, `monster-vs-monster`, `hero-missile`,
  `missile-at-hero`, `monster-move`, `pet`, `search`, `teleport`, `upkeep`,
  `sounds`, `prayer`, `engrave`, `eat`);
- each `KeyedLabelStream` row has REQUIRED non-empty `label` of the form
  `key|...`, `state` (`u64decimal`) and non-negative integer `births`; rows are
  unique and sorted by label;
- each `KeyedEventCount` row has REQUIRED non-empty `label` and positive integer
  `count`; rows are unique and sorted by label;
- each `KeyedMonsterLabel` row has REQUIRED non-negative integer `monsterId` and
  non-empty `label`; rows are unique and sorted by monster id.

A record with any other derivation, including the earlier `fnv1a64-ascii-v1`, is
rejected.

Both the three current stream contexts and this optional record are
authoritative. Restore installs both without drawing or reseeding. A fork
copies both and advances its own streams independently. The implementation's
diagnostic history of past seeds is not a field.

### 4.5 `PlayerIdentity`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `name` | string | R | Player/hero name. |
| `role` | enum:role | R | Selected role. A reader applies what `role_init()` derives from it, as C's restore does (`restore.c:605`): for a Priest, the light spell is a clerical spell (`role.c:2088`); for every other role it stays a divination spell. |
| `race` | enum:race | R | Selected race. |
| `gender` | enum:gender | R | Current human-form gender. |
| `initialGender` | enum:gender | R | Initial gender where distinct. |
| `alignment` | enum:alignment | R | Selected starting alignment. |
| `characterCode` | string | R | NetHack's `pl_character`: the role's name as character creation sets it (`role.c:2000`, the masculine name, such as `"Valkyrie"` or `"Caveman"`), or the feminine one after a sex change by polymorph (`polyself.c:325`). |
| `preferredPet` | enum:monster-key | N | Requested starting pet species from `OPTIONS=pettype` (`'d'` -> `"little dog"`, `'c'` -> `"kitten"`, `'h'` -> `"pony"`, `'n'` / unset -> `null`). |
| `dogName` | string | R | Empty when unnamed. |
| `catName` | string | R | Empty when unnamed. |
| `horseName` | string | R | Empty when unnamed. |
| `fruitName` | string | R | Preferred fruit name. |
| `gameSeed` | string | R | `config.seed` as a decimal string (`2026` is `"2026"`). |

Configuration is not an open map.  Every persistent option is represented in
the following `GameplayFlags` record, even if a particular port exposes it under
a different user-interface name.

An importer reads the options a game cannot change once it has begun from
`config.nethackrc`, as a restored NetHack reads its rc file again: `legacy`,
which a record does not carry, and `pettype`, whose `preferredPet` `null`
stands for both "no pet" (`pettype:none` / `!pettype`) and "random" (`*` or unset).
Upstream stores `preferred_pet` as a single character (`'d'` / `'c'` / `'h'` / `'n'` / `'\0'`,
`options.c`): writers MUST export `'d'` (`dog`) as `"little dog"`, `'c'` (`cat` / `feline`)
as `"kitten"`, `'h'` (`horse` / `quadruped`) as `"pony"`, and `'n'` or `'\0'` as `null`,
reflecting the configured preference even when a role (such as Healer or Knight) overrides
the actual spawned pet. The Options menu (`O`) of an imported
game therefore shows the rc file's `pettype` and `legacy`. (`dogname`,
`catname` and `horsename` likewise come from the rc file and always agree with
`dogName`, `catName` and `horseName`.)

### 4.6 `GameplayFlags`

Every field below is part of the expanded record; canonical JSON omits a
boolean equal to its default. Field
names are normative wire names, not a request to copy a port's option object.

- Boolean input/gameplay fields: `acoustics`, `autoDig`, `autoQuiver`,
  `autoOpen`, `beginner`, `mailEnabled`, `bonesEnabled`, `confirmTameAttack`,
  `debugMode`, `exploreMode`, `helpEnabled`, `tipsEnabled`,
  `tutorialEnabled`, `ignoreInterrupts`, `insuranceCheckpoint`,
  `constantInventoryLetters`, `mentionDecor`, `mentionWalls`, `timedDelay`,
  `pickupDropped`, `pickup`, `pickupStolen`, `pickupThrown`, `pushOldWeapon`,
  `quickFarsight`, `restOnSpace`, `safePet`, `safeWait`, `commandAssistance`,
  `fireAssist`, `autoDescribe`, and `statusUpdates`. The last four are retained
  because they alter future prompts or semantic descriptions, not because a
  particular windowport exposes them in the same way. `statusUpdates` also controls
  whether later gameplay changes ever reach the visible status lines; it
  defaults to true when omitted by an earlier v1 writer.
- Boolean description/presentation fields which can alter future prompts or
  messages: `armorStatus`, `darkRoom`, `goldUsesUnknownClass`,
  `implicitUncursed`, `litCorridor`, `showOwnScores`, `showExperience`,
  `showScore`, `showVersion`, `silentBell`, `sortInventory`, `sparkleEffects`,
  `standoutMore`, `terrainStatus`, `showTime`, `tombstone`, `verboseCombat`, and
  `weaponStatus`.

Canonical JSON default elision (`false` omitted on the wire for every boolean
above except `statusUpdates`, whose wire default is `true`) is a wire encoding
rule, not NetHack's initial runtime state when an option is omitted from
`nethackrc`. In standard `MAIL`-enabled NetHack 5.0 builds, options whose
upstream `optlist` / `initoptions()` default is on -- including `mailEnabled`
(`flags.biff`, controlled by `mail` / `!mail`), `acoustics`, `autoOpen`,
`bonesEnabled`, `confirmTameAttack`, `constantInventoryLetters`, `darkRoom`,
`helpEnabled`, `implicitUncursed`, `insuranceCheckpoint`, `pickupStolen`,
`pickupThrown`, `safePet`, `safeWait`, `silentBell`, `sortInventory`,
`sparkleEffects`, `tipsEnabled`, `tombstone`, `travelCommandEnabled`
(`flags.travelcmd`), `tutorialEnabled` (unless negated or declined),
`verboseCombat`, `commandAssistance`, `fireAssist`, `autoDescribe`, and
`statusUpdates` -- initialize to `true` at game start unless negated in
`nethackrc` (and `dropped_nopick` defaults on, making `pickupDropped` `false`),
while `beginner` (`flags.beginner`) initializes to `true` in `u_init()` until
cleared by earning experience. Writers MUST export the live `flags` / `iflags`
values rather than assuming `false` when `nethackrc` omits an option.
- Integer, bitset, and version fields: `paranoidConfirmations` (int64 bitset string,
  `flags.paranoia_bits`, default `"0"`), `versionComponents` (int64 bitset string,
  `flags.versinfo`, bits `1` number + `2` name + `4` branch, default `"1"`),
  `pickupBurden` (enum:burden), `pileLimit` (int, default `5`), `vanquishedSort`
  (enum:vanquished-sort), `selectedPantheon` (enum:pantheon-key), `scoreListTop`
  (int, default `3`), `scoreListAround` (int, default `2`), `messageHistoryLimit`
  (int, default `20`), `autoUnlockActions` (int64 bitset string, `flags.autounlock`,
  bits `1` untrap + `2` apply + `4` kick + `8` force, default `"2"`), and
  `suppressAlertsBefore` (string: `""` empty string when unset/`flags.suppress_alert == 0`,
  or `"major.minor.patch"` such as `"3.4.3"` when set; **never** `"0.0.0"`).
- Ordered/class fields: `discoverySort` (enum:discovery-sort), `lootSort`
  (enum:loot-sort), `inventoryClassOrder` (ordered array of
  enum:object-class), `pickupClasses` (ordered set of enum:object-class), and
  `menuStyle` (enum:menu-style).
- Saved interaction/presentation controls: `lootLetterStyle`
  (enum:loot-letter-style), `showHeroAsRace` (bool), `travelCommandEnabled`
  (bool), and `runDisplayMode` (enum:run-display-mode).
- Continuous input and prompt controls: `directionKeyLayout` (enum),
  `combineMetaEscape`, `eightBitInput`, `extendedCommandMenu`,
  `inventorySelectionMenus`, `locationCommandMenu`, `queryMenus`, and
  `popupDialogs` (bool), `menuInvertBehavior` (enum), and
  `previousMessageDisplay` (enum). `directionKeyLayout` is exactly one of
  `vi`, `vi with y-z swap`, `numeric keypad`, `numeric keypad with pc
  compatibility`, `phone keypad`, or `phone keypad with pc compatibility`.
  `menuInvertBehavior` is exactly `toggle every row`, `skip protected rows
  when selecting`, or `never toggle protected rows`. `previousMessageDisplay`
  is exactly `single message`, `combination`, `full history`, or `reversed
  history`.
- Continuous message-boundary controls: `accessibleMessages`,
  `showDamageMessages`, `showPriceQuotes`, `announceMonsterSpots`,
  `announceMonsterMovement`, and `announceMapChanges` (bool). These are core
  state because changing emitted messages can add or remove an acknowledgement
  read and thereby change how a recorded input stream is consumed.
- Ordered continuous rules: `autopickupExceptions` is an array of closed
  `AutopickupException` records in evaluation order; `messageRules` is an
  array of closed `MessageRule` records in first-match precedence order;
  `commandBindings` is an array of closed `CommandBinding` records; and
  `commandAutocompletions` is an array of closed `CommandAutocomplete`
  records. Empty arrays mean ruleset defaults with no per-game overrides.
- `fruitCreated` is a REQUIRED boolean (`flags.made_fruit`): starts `false` and
  becomes `true` when any slime-mold fruit object is first created (`mkobj.c`,
  `makemon.c`).
- `disclosurePolicy` is a REQUIRED `record:DisclosurePolicy`.

Complete mapping from `GameplayFlags` wire fields to NetHack `nethackrc` options
and C storage (92 fields total):

| Wire field | NetHack option / syntax | C field & encoding |
|---|---|---|
| `acoustics` | `acoustics` | `flags.acoustics` (default true) |
| `autoDig` | `autodig` | `flags.autodig` |
| `autoQuiver` | `autoquiver` | `flags.autoquiver` |
| `autoOpen` | `autoopen` | `flags.autoopen` (default true) |
| `beginner` | (none; cleared on XP gain) | `flags.beginner` (`true` in `u_init()`) |
| `mailEnabled` | `mail` | `flags.biff` (default true when `MAIL` enabled) |
| `bonesEnabled` | `bones` | `flags.bones` (default true) |
| `confirmTameAttack` | `confirm` | `flags.confirm` (default true) |
| `debugMode` | `playmode:debug` (or `-D`) | `flags.debug` |
| `exploreMode` | `playmode:explore` (or `-X`) | `flags.explore` |
| `helpEnabled` | `help` | `flags.help` (default true) |
| `tipsEnabled` | `tips` | `flags.tips` (default true) |
| `tutorialEnabled` | `tutorial` | `flags.tutorial` (default true unless declined) |
| `ignoreInterrupts` | `ignintr` | `flags.ignintr` |
| `insuranceCheckpoint` | `checkpoint` | `flags.ins_chkpt` (default true) |
| `constantInventoryLetters` | `fixinv` | `flags.invlet_constant` (default true) |
| `mentionDecor` | `mention_decor` | `flags.mention_decor` |
| `mentionWalls` | `mention_walls` | `flags.mention_walls` |
| `timedDelay` | `timed_delay` | `flags.nap` |
| `pickupDropped` | `dropped_nopick` | `!flags.nopick_dropped` (inverted; `dropped_nopick` defaults on, so `pickupDropped` starts `false`) |
| `pickup` | `autopickup` | `flags.pickup` |
| `pickupStolen` | `pickup_stolen` | `flags.pickup_stolen` (default true) |
| `pickupThrown` | `pickup_thrown` | `flags.pickup_thrown` (default true) |
| `pushOldWeapon` | `pushweapon` | `flags.pushweapon` |
| `quickFarsight` | `quick_farsight` | `flags.quick_farsight` |
| `restOnSpace` | `rest_on_space` | `flags.rest_on_space` |
| `safePet` | `safe_pet` | `flags.safe_dog` (default true) |
| `safeWait` | `safe_wait` | `flags.safe_wait` (default true) |
| `armorStatus` | `armorstatus` | `flags.armorstatus` |
| `darkRoom` | `dark_room` | `flags.dark_room` (default true) |
| `goldUsesUnknownClass` | `goldX` | `flags.goldX` |
| `implicitUncursed` | `implicit_uncursed` | `flags.implicit_uncursed` (default true) |
| `litCorridor` | `lit_corridor` | `flags.lit_corridor` |
| `showOwnScores` | `scores:own` | `flags.end_own` |
| `showExperience` | `showexp` | `flags.showexp` |
| `showScore` | `showscore` | `flags.showscore` |
| `showVersion` | `showvers` | `flags.showvers` |
| `silentBell` | `silent` | `flags.silent` (default true) |
| `sortInventory` | `sortpack` | `flags.sortpack` (default true) |
| `sparkleEffects` | `sparkle` | `flags.sparkle` (default true) |
| `standoutMore` | `standout` | `flags.standout` |
| `terrainStatus` | `terrainstatus` | `flags.terrainstatus` |
| `showTime` | `time` | `flags.time` |
| `tombstone` | `tombstone` | `flags.tombstone` (default true) |
| `verboseCombat` | `verbose` | `flags.verbose` (default true) |
| `weaponStatus` | `weaponstatus` | `flags.weaponstatus` |
| `showHeroAsRace` | `showrace` | `flags.showrace` |
| `travelCommandEnabled` | `travel` | `flags.travelcmd` (default true) |
| `fruitCreated` | (none; runtime event) | `flags.made_fruit` |
| `commandAssistance` | `cmdassist` | `iflags.cmdassist` (default true) |
| `fireAssist` | `fireassist` | `iflags.fireassist` (default true) |
| `autoDescribe` | `autodescribe` | `iflags.autodescribe` (default true) |
| `statusUpdates` | `status_updates` | `iflags.status_updates` (default true; wire default `true`) |
| `accessibleMessages` | `accessiblemsg` | `a11y.accessiblemsg` |
| `combineMetaEscape` | `altmeta` | `iflags.altmeta` |
| `eightBitInput` | `eight_bit_tty` | `iflags.wc_eight_bit_input` |
| `extendedCommandMenu` | `extmenu` | `iflags.extmenu` |
| `inventorySelectionMenus` | `force_invmenu` | `iflags.force_invmenu` |
| `locationCommandMenu` | `herecmd_menu` | `iflags.herecmd_menu` |
| `queryMenus` | `query_menu` | `iflags.query_menu` |
| `popupDialogs` | `popup_dialog` | `iflags.wc_popup_dialog` |
| `showDamageMessages` | `showdamage` | `iflags.showdamage` |
| `showPriceQuotes` | `price_quotes` | `iflags.pricequotes` |
| `announceMonsterSpots` | `spot_monsters` | `a11y.mon_notices` |
| `announceMonsterMovement` | `mon_movement` | `a11y.mon_movement` |
| `announceMapChanges` | `mention_map` | `a11y.glyph_updates` |
| `paranoidConfirmations` | `paranoid_confirmation` / `prayconfirm` | `flags.paranoia_bits` (int64 string, default `"0"`) |
| `versionComponents` | `versinfo` | `flags.versinfo` (int64 string: `1` number, `2` name, `4` branch; default `"1"`) |
| `autoUnlockActions` | `autounlock` | `flags.autounlock` (int64 string: `1` untrap, `2` apply, `4` kick, `8` force; default `"2"`) |
| `pileLimit` | `pile_limit` | `flags.pile_limit` (default `5`) |
| `scoreListTop` | `scores:<N>top` | `flags.end_top` (default `3`) |
| `scoreListAround` | `scores:<N>around` | `flags.end_around` (default `2`) |
| `messageHistoryLimit` | `msghistory` | allocated message history window capacity or normalized `iflags.msg_history` (default `20`) |
| `pickupBurden` | `pickup_burden` | `flags.pickup_burden` (enum:burden) |
| `vanquishedSort` | `sortvanquished` | `flags.vanq_sortmode` (enum:vanquished-sort) |
| `selectedPantheon` | (none; set by role) | `flags.pantheon` (enum:pantheon-key) |
| `suppressAlertsBefore` | `suppress_alert` | `flags.suppress_alert` (`""` when 0/unset, else `"major.minor.patch"`) |
| `discoverySort` | `sortdiscoveries` | `flags.discosort` (`'o'`/`'s'`/`'c'`/`'a'`, default `'o'`) |
| `lootSort` | `sortloot` | `flags.sortloot` (`'n'`/`'l'`/`'f'`, default `'l'`) |
| `inventoryClassOrder` | `packorder` | `flags.inv_order` (`array<enum:object-class>`) |
| `pickupClasses` | `pickup_types` | `flags.pickup_types` (`array<enum:object-class>`) |
| `menuStyle` | `menustyle` | `flags.menu_style` (enum:menu-style) |
| `lootLetterStyle` | `lootabc` | `flags.lootabc` (enum:loot-letter-style) |
| `runDisplayMode` | `runmode` | `flags.runmode` (enum:run-display-mode) |
| `disclosurePolicy` | `disclose` | `flags.end_disclose` (see `DisclosurePolicy` below) |
| `directionKeyLayout` | `number_pad` | `iflags.num_pad` + `iflags.num_pad_mode` |
| `menuInvertBehavior` | `menuinvertmode` | `iflags.menuinvertmode` |
| `previousMessageDisplay` | `msg_window` | `iflags.prevmsg_window` (`'s'`/`'c'`/`'f'`/`'r'`) |
| `autopickupExceptions` | `AUTOPICKUP_EXCEPTION` | `apelist` / `iflags.autopickup_exceptions` (precedence order) |
| `messageRules` | `MSGTYPE` | message-type rule chain (first-match order) |
| `commandBindings` | `BIND` / `#bind` | non-default key bindings |
| `commandAutocompletions` | `AUTOCOMPLETE` | non-default command autocompletion flags |

`AutopickupException` has REQUIRED `pattern` (a ruleset regular-expression
string) and `action` (`always pick up` or `never pick up`). A reader MUST
compile every pattern while staging and reject an invalid pattern before
publication. Array order is the exact rule-test order.

`MessageRule` has REQUIRED `pattern` and `action`; action is exactly `show`,
`hide`, `stop for acknowledgement`, or `suppress repeats`. A reader likewise
validates every pattern before publication. The first matching array member
wins.

`CommandBinding` has REQUIRED `key` and `command` strings. `key` uses the
portable NetHack key spelling: a printable character, `^X`, `M-X`, or one of
`<space>`, `<enter>`, `<esc>`, and `<del>`. `command` is the ruleset's
player-visible canonical extended-command name, optionally followed by its
ruleset-supported parenthesized parameter. The name `nothing` explicitly
unbinds the key. A reader MUST reject an unknown key spelling, command, or
parameter form before publication. `CommandAutocomplete` has REQUIRED
`command` and boolean `enabled`; it records only deviations from ruleset
defaults. No two bindings may resolve to the same byte-valued key, and no
command may occur twice in `commandAutocompletions`. A continuous reader
rebuilds the ruleset command table, applies the saved direction layout and
`restOnSpace`, then installs these two override arrays. This reconstructs
behavior rather than copying a port's dispatch table.

These continuous fields deliberately include upstream `instance_flags` and
file-static command state which C does not put in a save file. They are
authoritative under the `continuous` restore policy used for live checkpoints,
wire handoff, multiplayer, and TAS. A `c-load` reader MAY retain the new
process's corresponding input, prompt, and window preferences instead, which
reproduces upstream save/reload behavior without changing the wire format.

`DisclosurePolicy` has the REQUIRED enum fields `inventory`, `attributes`,
`vanquished`, `genocided`, `conduct`, and `overview`. Each value is `never`,
`always`, `prompt yes`, or `prompt no`.  The
`vanquished` and `genocided` fields additionally permit `always choose order`
and `prompt choose order`: both request the ruleset's ordering chooser before
showing the list, with the latter first asking whether to show it. These modes
correspond directly to NetHack's `flags.end_disclose` characters: `'-'` ->
`never` (including `OPTIONS=disclose:none`, which sets `'-'` on every slot),
`'+'` -> `always`, `'y'` -> `prompt yes`, `'n'` -> `prompt no` (the default
when unset), `'#'` -> `always choose order`, and `'?'` -> `prompt choose order`.
Writers MUST reject the two
order-choosing values for the other four fields.

Fields used only before
character creation (`initRole`, `initRace`, `initGender`, `initAlignment`, and
`randomAll`) are not written after the version-1 checkpoint boundary; the
resolved selections are in `PlayerIdentity`. `female` is represented by the
hero's current gender. Terminal-null handling and legacy introduction output do
not affect a restored, already-started game and are also omitted. A coverage
matrix must record those exclusions rather than silently dropping them.

This list accounts for every member of upstream NetHack's saved `struct flag`
and the named continuous interaction state above; a variant adds fields only
through a registered extension capability.

Pure map-rendering preferences are not `GameplayFlags`. The optional
`PresentationDocument.mapWindow` carries `highlightPets` (bool, default false),
`highlightObjectPiles` (bool, default false), `useLocationMenus` (bool, default
false), `coordinateDisplay` (default `none`; enum `none`, `map`, `compass`,
`full compass`, or `screen`), `locationFilter` (default `none`; enum `none`,
`view`, or `area`), `skipSimilarTerrain` (bool, default false), and
`petHighlightAttribute` (default `inverse`; enum `none`, `bold`, `dim`,
`italic`, `underline`, `blink`, or `inverse`). The location-menu field selects
portable semantic category menus during map-location input and does not
prescribe a toolkit. The coordinate, filter, and fast-motion fields preserve
the remembered behavior of subsequent map-location pickers without storing a
rendered candidate list or implementation cursor. Keeping the pet enable flag and selected
attribute separate preserves an in-game disable/re-enable cycle without
placing terminal policy in the semantic core.

## 5. Hero record

### 5.1 `Hero`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `position` | coord | R | Current map coordinate. |
| `previousPosition` | coord | R | Previous coordinate. |
| `direction` | record:Direction3 | R | Current command direction `(dx,dy,dz)`. |
| `travelTarget` | coord | N | Upstream `(u.tx, u.ty)` while `context.travel` is non-zero; null otherwise. Not `iflags.travelcc`, which keeps its value after travel ends. |
| `level` | level-id | R | Current level. |
| `previousLevel` | level-id | R | Previous level. |
| `destinationLevel` | level-id | N | Deferred/teleport destination. |
| `destinationType` | record:LevelTransition | R | Semantic form of the pending level-transition flags. |
| `cameFromLevel` | level-id | N | Tutorial/arrival origin: upstream `u.ucamefrom`, null exactly when its `dlevel` is 0 (never set). |
| `moved` | bool | R | Whether map position changed in current completed turn state. |
| `corridorTurnBias` | int | R | Accumulated signed half-turn/full-turn bias used to prevent automatic corridor running from turning too far; upstream range is -2..2. |
| `movementPoints` | int | R | Hero movement-point accumulator. |
| `experience` | record:HeroExperience | R | Level and XP state. |
| `health` | record:HeroHealth | R | Human-form HP state. |
| `energy` | record:HeroEnergy | R | Power state. |
| `polymorph` | record:HeroPolymorph | R | Current/base monster-form state. |
| `attributes` | record:Attributes | R | All six attributes and components. |
| `properties` | map<enum:property,record:PropertyState> | R | Complete property table. |
| `visionRanges` | record:VisionRanges | R | Night, x-ray, and unblind telepathy ranges. |
| `hunger` | record:HungerState | R | Nutrition and hunger category. |
| `alignment` | record:Alignment | R | Alignment state. |
| `luck` | record:LuckState | R | Base luck and carried-luck bonus. |
| `combatBonuses` | record:CombatBonuses | R | Hit, damage, and armor class. |
| `prayer` | record:PrayerState | R | Blessing, cooldown, anger, gifts, invulnerability. |
| `rooms` | record:RoomMembership | R | Current/previous/entered rooms and shops. |
| `trap` | record:HeroTrapState | R | Hero trap kind and timeout. |
| `swallowing` | record:SwallowState | R | Swallowed flag, timer, and swallower/stuck reference. |
| `riding` | record:RidingState | R | Steed, gallop, and riding-turn state. |
| `punishment` | record:PunishmentState | R | Ball/chain refs and exact semantic under-glyph/order facts. |
| `equipment` | record:HeroEquipment | R | Every equipment reference. |
| `inventory` | array<object-id> | R | Hero inventory chain order. |
| `skills` | record:SkillState | R | Weapon skills, advancement history, slots, two-weapon state. |
| `spells` | array<record:SpellState> | R | Learned spellbook entries in ruleset slot order; omitted trailing slots are empty up to the ruleset capacity. |
| `conduct` | record:ConductState | R | Every conduct violation counter. |
| `roleplay` | record:RoleplayState | R | Permanent roleplay challenges and counters. |
| `events` | record:HeroEventState | R | Ruleset `u_event` flags. |
| `possessions` | record:UniquePossessions | R | Ruleset `u_have` flags. |
| `achievements` | array<record:HeroAchievement> | R | Achievement acquisition order, including historical rank gender. |
| `mortality` | int | R | Number of deaths/lifesavings. |
| `graveAriseSpecies` | enum:monster-key | N | Death transformation species. |
| `moneyAtStart` | int64 | R | Upstream `u.umoney0`: the gold the hero started with (`u_init.c:680, 756`, e.g. a Healer's or Tourist's starting gold), used as the score baseline. Zero only for a role that starts without gold. |
| `vaultTurns` | int | R | Turns continuously in a vault. |
| `sleepStartMove` | int64 | R | Move sleep began or zero. |
| `lycanthropeSpecies` | enum:monster-key | N | Lycanthrope form. |
| `sicknessKinds` | array<enum:sickness-kind> | R | Active sickness causes. |
| `confuseMonsterCharges` | int | R | Remaining confuse-monster touch attacks. |
| `creamBlindnessTurns` | int | R | Cream/glop blindness counter independent of the blindness property timeout. |
| `inWater` | bool | R | Hero is currently underwater/in water. |
| `canSenseUnsafeFood` | bool | R | Blessed food-detection edibility sense is active. |
| `lastCleansedMove` | int64 | R | Move at which the hero was last cleansed, or zero. |
| `buried` | bool | R | Hero is buried. |
| `undetected` | bool | R | Hero is hiding. |
| `handedness` | enum:handedness | R | Flavor/gameplay handedness. |
| `extensions` | extension-map | R | Variant hero semantics. |

`LevelTransition` has required field `mechanism`, whose enum:level-arrival
value is `ordinary`, `stairs`, `falling`, or `portal`; and boolean fields
`removePortal` and `deferred`. The two booleans default to false. Together
these fields losslessly represent upstream's independent `UTOTYPE_*` bits. A
writer MUST reject a source value with an unknown bit. `destinationLevel` MUST
be null when no transition is pending; otherwise it identifies the pending
target.

Nested hero records have the following closed fields:

- `HeroExperience`: `currentLevel`, `highestRecoverableLevel`,
  `highestLevelEver`, `experiencePoints`, `scoreExperience`, `levelHpGains`,
  `levelEnergyGains` (`levelHpGains` and `levelEnergyGains` are full 30-element
  arrays `uhpinc[MAXULEV]` / `ueninc[MAXULEV]`, not truncated to
  `currentLevel`). `highestLevelEver` is the historical level-up peak, not
  an alias for either current-level field; zero is valid before the first
  recorded promotion, as in a zero-initialized upstream game at level 1.
  In those two arrays unused entries are 0, and entry *i* is the gain recorded
  while `u.ulevel` was *i* (`attrib.c:1131`), so a level-up from L to L+1 is
  stored at index L.
- `HeroHealth`: `current`, `maximum`, `peakMaximum`.
- `HeroEnergy`: `current`, `maximum`, `peakMaximum`.
- `HeroPolymorph`: `baseSpecies`, `currentSpecies`, `chameleonBaseSpecies`,
  `currentHp`, `maximumHp`, `remainingTurns`, `savedHumanCurrentAttributes`,
  `savedHumanMaximumAttributes`, `savedHumanGender`, and `appearance`
  (`record:MonsterAppearance`). `appearance` preserves the hero-as-monster
  disguise which is live state even though the historical C save path did not
  preserve it. The two saved-human attribute records and gender are the values
  parked while polymorphed; they are not aliases for active `Hero.attributes`.
  Each parked record is an `AttributeSet`: the six named integer values only,
  matching the two saved current/maximum arrays rather than duplicating active
  bonus, exercise, temporary, or timeout components.
- `VisionRanges`: `night`, `xray`, `unblindTelepathy`.
- `HungerState`: `nutrition`, `category`.
- `AlignmentState`: `type`, `record`, `abuse`, `baseOriginal`, `baseCurrent`.
  `type`, `record`, and `abuse` are the complete current alignment record;
  `baseOriginal` and `baseCurrent` preserve the ruleset's alignment bases.
- `LuckState`: `base`, `carriedBonus`.
- `CombatBonuses`: `toHit`, `damage`, `armorClass`, `spellProtection`,
  `spellProtectionRemaining`, `spellProtectionInterval`.
- `PrayerState`: `godAnger`, `artifactGifts`, `blessing`, `blessingCooldown`,
  `invulnerable`, `demigodTurns`.
- `RoomMembership`: `currentRooms`, `previousRooms`, `enteredRooms`,
  `currentShops`, `previousShops`, `enteredShops`, `leftShops`; every value is an
  ordered array of stable room-slot IDs of the form `room:<roomNumberIndex>`.
  Each entry is a character of the matching upstream string (`u.urooms`,
  `u.urooms0`, `u.uentered`, `u.ushops`, `u.ushops0`, `u.ushops_entered`,
  `u.ushops_left`) minus `ROOMOFFSET` (3), in string order up to the
  terminating NUL, so the first room is `room:0`.
  A slot normally names a `Room` in the current `LevelDocument`, but NetHack's
  membership buffers can retain a slot across level replacement or transition
  after that room record has ceased to exist. Such a retained slot is valid
  historical numeric state, not a live reference: readers MUST preserve its
  number and MUST NOT reject it, clear it, or invent a placeholder `Room`.
- `HeroTrapState`: `kind` (`"none"`, `"bear trap"`, `"pit"`, `"web"`,
  `"lava"`, `"embedded in floor"`, or `"buried ball"`), `remainingTurns`.
  Writers MUST emit `kind: "none"` whenever `remainingTurns === 0` (`u.utrap === 0`),
  ignoring any stale `u.utraptype`.
- `SwallowState`: `active`, `swallowedTurns`, `stuckTo` (`ref:monster`, nullable).
- `RidingState`: `steed` (`ref:monster`, nullable), `gallopTurns`,
  `totalRidingTurns`. A non-null `steed` names a current-level-owned monster
  retained in monster order but excluded from the derived monster-at-cell
  index; its position equals the hero position.
- `PunishmentState`: `ball`, `chain` (nullable object refs), `feltMask`,
  `displayOrder`, `ballUnderlyingGlyph`, `chainUnderlyingGlyph`.
  `displayOrder` is empty when the ball and chain are not on the same square;
  otherwise it names both, from the bottom of that square's pile up (so
  `["ball", "chain"]` is the chain lying on top of the ball).
  `ballUnderlyingGlyph` and `chainUnderlyingGlyph` (`u.bglyph` and `u.cglyph`)
  are REQUIRED and round-trip unconditionally even when `ball` and `chain` are
  `null` (including values retained after unpunishment): `NO_GLYPH` (`-1`) encodes
  `{ "kind": "unexplored" }`, while zero-initialized `0` encodes glyph `0`
  (`{ "kind": "monster", "species": "giant ant", "gender": "male", "presentation": "normal" }`).
  Ownership follows physical placement: a carried ball is a global
  hero-inventory object, a temporarily loose ball or chain is a global free
  object, and either floor piece is current-level-owned and reached by a scoped
  reference. A punishment reference to an inactive level is invalid. The chain
  cannot be hero inventory.

Each underlying glyph is a closed `RememberedGlyph` tagged record. Its `kind`
is one of `unexplored`, `nothing`, `terrain`, `object`, `trap`, `monster`,
`invisible monster`, or `warning`. Terrain records carry required `symbol`
(enum:map-symbol), nullable `wallSet` (default `null`; `"main"`, `"Mines"`,
`"Gehennom"`, `"Fort Ludios"`, or `"Sokoban"` when wall-set specific), and
nullable `altarAlignment` (default `null`; `"unaligned"`, `"chaotic"`,
`"neutral"`, or `"lawful"`, or `null` for non-altars and Sanctum altars).
Object records carry `pileTop` (boolean, default `false`) and `detail`, a
`RememberedObjectGlyph` tagged union (`kind` is `"object"` with `object`
[enum:object-key], `"appearance"` with `appearance` [enum:object-appearance],
`"object class"` with `objectClass` [enum:object-class], `"corpse"` with
`species` [enum:monster-key], or `"statue"` with `species` and binary `gender`).
The appearance arm uses `enum:object-appearance` for
displayable ruleset rows which are not creatable object types, such as spare
scroll labels and wand appearances reached by hallucinated display. Monster records carry species, binary
display gender, and `normal`, `pet`, `ridden`, or `detected` presentation.
Trap records carry `trap` (the exact enum:trap); warning records carry `level`
(the warning level in the ruleset range 0 through 5). This is the implementation-independent decomposition of the
saved ball-and-chain under-glyph; storing only its broad category is lossy.
- `HeroEquipment`: `primaryWeapon`, `secondaryWeapon`, `quiver`, `armor`,
  `cloak`, `helmet`, `shield`, `gloves`, `boots`, `shirt`, `amulet`, `leftRing`,
  `rightRing`, `facewear`, and `skin` are REQUIRED nullable object refs;
  `facewear` is the blindfold, towel, or lenses slot. REQUIRED boolean
  `showBashingReminder` records whether the next physical attack must announce
  bare-handed or unconventional-weapon bashing. Ball and chain have one
  authoritative home in `PunishmentState`, not duplicate equipment slots.
- `SkillState`: `slots`, `advances`, `advancementHistory` (sliced to
  `advances`, i.e. `u.skills_advanced` entries), `skills`,
  `twoWeaponing`. `advancementHistory` is an ordered array of enum:skill;
  `skills` is a closed `SkillMap` keyed by enum:skill with `current`, `maximum`,
  and practice-point `advance` in each entry. The ruleset registry fixes every
  skill key and its C mapping; role-dependent display wording such as “martial
  arts” does not alter the identity `bare handed combat`.

`ConductState` contains REQUIRED integer counters `animalFood`, `animalProduct`,
`food`, `gnostic`, `weaponHits`, `kills`, `literate`, `objectPolymorphs`,
`selfPolymorphs`, `wishes`, `artifactWishes`, `historicElbereth`, `sokobanCheats`, `petsObtained`,
and the four version-reserved counters `reserved1`, `reserved2`, `reserved3`,
and `reserved4`. `reserved1` holds the undo conduct: the number of moves
that discarded undone moves waiting to be redone (the first key of such a move
increments it before that key is played, using no turn and no randomness; see
the kit's `UNDO.md`); the other three stay 0. `RoleplayState` contains REQUIRED `blind`,
`nudist`, `deaf`, `pauper`, `rerollEnabled`, `bonesFilesLoaded`, and
`rerollsUsed`; `bonesFilesLoaded` is the exact non-negative count, not a
boolean summary.

`HeroAchievement` has REQUIRED `achievement` (enum:achievement) and nullable
binary `gender`. `gender` MUST be `male` or `female` for the rank achievements
whose historical title depends on the hero's gender at acquisition time, and
MUST be null for all other achievements. Acquisition order is significant.

## 6. Monster record

### 6.1 `Monster`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `id` | entity-id | R | Stable monster identity. |
| `species` | enum:monster-key | R | Current species/template. |
| `originalShapechangerSpecies` | enum:monster-key | N | Original shapechanger species. |
| `placement` | enum:monster-placement | R | Exactly one of `floor`, `migrating`, `following`, `limbo`, `detached`, or `deleted`. |
| `position` | coord | N | Current coordinate for `floor`; for any other placement, upstream `(mx, my)` if either is non-zero, otherwise null. It never by itself implies occupancy. |
| `believedHeroPosition` | coord | R | Upstream `(mux, muy)`. While the monster is `migrating` or in `limbo`, upstream reuses those members for the destination level (`dog.c:934`), so write `[0, 0]`. |
| `track` | array<coord> | R | Four-entry recent movement track whenever that state remains present, including a detached, following, or deleted monster; empty when the native slots are represented by the placement-conditioned migration fields. |
| `goal` | coord | R | AI strategy goal. |
| `hitPoints` | int | R | Current HP. |
| `maximumHitPoints` | int | R | Maximum HP. |
| `level` | int | R | Adjusted monster level. |
| `alignmentValue` | int | R | Alignment value relative to hero. |
| `movement` | int | R | Movement-point accumulator. |
| `speed` | enum:monster-speed | R | Current speed. |
| `intrinsicSpeed` | enum:monster-speed | R | Base/permanent speed state. |
| `lastMove` | int64 | R | Last active move for catch-up. |
| `specialCooldown` | int | R | Special-attack timeout. |
| `eatingTurns` | int | R | Remaining eating occupation. |
| `tameness` | int | R | Tameness value. |
| `fleeTurns` | int | R | Flee timeout. |
| `blindTurns` | int | R | Temporary blindness. |
| `frozenTurns` | int | R | Paralysis/frozen timeout. |
| `strategy` | int64 | R | Upstream `mstrategy`, an `unsigned long`: with `STRAT_APPEARMSG` (bit 31) set it is `"2147483648"` or more, never negative. |
| `trapKnowledge` | int64 | R | Known trap-type bitmap matching signed `long mtrapseen`; all bits set (`~0L`, `mondata.c:1632`) MUST be written `"-1"` (not `"4294967295"`). |
| `transitState` | record:MonsterTransitState | R | Independent in-transit flags not represented by `placement`. |
| `destinationLevel` | level-id | C | Pending destination; REQUIRED exactly when `placement` is `migrating` or `limbo`. |
| `arrivalMode` | enum:migration-arrival | C | Arrival placement mode; REQUIRED exactly when `placement` is `migrating` or `limbo`. |
| `preferredPosition` | coord | C | Preferred arrival coordinate; REQUIRED exactly when `placement` is `migrating` or `limbo`. |
| `originLevel` | record:LevelAddress | C | Level migrated from; REQUIRED exactly when `placement` is `migrating` or `limbo`. |
| `arrivingFromDeeperLevel` | bool | D(false) | Direction bit for a pending migration; permitted only when `placement` is `migrating` or `limbo`. |
| `originWasWizardTower` | bool | D(false) | Wizard's Tower origin bit for a pending migration; permitted only when `placement` is `migrating` or `limbo`. |
| `speciesLeftovers` | bool | D(false) | Whether a future arrival collects remaining objects marked for this species; meaningful for every placement. |
| `intrinsicResistances` | int64 | R | Monster intrinsic resistance mask. |
| `extrinsicResistances` | int64 | R | Equipment resistance mask. |
| `observedHeroResistances` | int64 | R | Resistances monster has seen hero exhibit. |
| `statuses` | record:MonsterStatuses | R | Closed status/role flag record. |
| `appearance` | record:MonsterAppearance | R | Mimic/disguise facts. |
| `inventory` | array<object-id> | R | Monster inventory chain order. |
| `wielded` | ref:object | N | Wielded object. |
| `wornMask` | int64 | R | Aggregate equipment mask (`monsterAggregateFlags`), excluding C's overloaded `I_SPECIAL` (`0x20000000`, mapped to `gearRecheckPending`; see section 10.4). |
| `gearRecheckPending` | bool | D(false) | The monster must reassess replacement equipment on a later turn. |
| `weaponPreference` | enum:weapon-check | R | Weapon selection state. |
| `wormState` | record:MonsterWormState | R | Level worm identity or detached segment count, according to placement. |
| `extra` | record:MonsterExtra | R | All extension arms present as nullable fields. |
| `extensions` | extension-map | R | Variant semantics. |
| `unmodeledState` | map:int | D | Unmodeled ruleset state (specification section 10.5), keyed by `struct monst` member; default `{}`. |

`Monster.unmodeledState` may name `mstate`. NetHack 5.0 can leave the off-map
bit on a monster that `m_into_limbo` then made migrating (a displaced monster
with no room to land); it also keeps a parked-vault-guard bit and pending
terrain-fallout bits in that word. These are durable ruleset facts even though
the v1 typed Monster fields do not name them. `placement` follows the semantic
placement fields, while `unmodeledState.mstate` carries the complete native
word whenever any such residue is present. A writer MUST NOT mask the word down
to placement and transit bits, and a reader applies it only after reconstructing
those typed fields.

The terrain-fallout bits (`nonflyer_vs_liquid` `0x10000000` and
`candrown_vs_liquid` `0x20000000`, `hack.h`) are set by
`maybe_set_terrain_effects()` (`mon.c`) when a monster polymorphs or is revived
on water, lava or a fountain in a form that cannot stay above it or survive in
it. They are acted on (`terrain_effects()`, which runs `minliquid()` and clears
them) at the start of the next monster phase (`allmain.c`). Every command that
takes time is followed by a monster phase, which acts on bits that command set;
bits set later in a turn wait for the next one. So a record carries them when
they were set during the monsters' moves or at the start of a turn and the hero
moves next (a corpse in a pool whose revival timer raises it, `do.c`
`revive_corpse()`; a shapeshifter changing form), and so does a level left
before its monsters moved. NetHack's global
`pending_terrain_effects` is not saved: a reader re-derives it, as `getlev()`
does (`restore.c`), as the union of the fallout bits of the current level's
monsters, so the resumed game drowns or burns the monster at the same point as
the original.

`placement` is ownership and occupancy state, not membership in a native
processing list. Every top-level monster in a level document, including a
`limbo`, `detached`, or `deleted` monster, occurs exactly once in
`LevelOrdering.monsters`. Only `floor` monsters normally contribute to the
derived monster-at-cell index (with the mounted-steed exception described
below). A `deleted` monster is a dead node awaiting the ruleset's deferred
monster cleanup; a reader reconstructs any implementation cleanup counter from
the number of such nodes rather than expecting an implementation-specific
counter in the document. Embedded remnants inside objects are nested records,
not top-level level entities, and do not occur in `LevelOrdering.monsters`.
An off-map monster's non-null `position` is retained semantic history, not a
claim that the monster occupies that cell. This distinction preserves the
upstream coordinate values intentionally left available between detach and
deferred cleanup, and preserves the prior cell carried by migration/follower
records, without polluting the derived monster-at-cell index.

`MonsterTransitState` contains REQUIRED booleans `bubbleMoving`, `endgameFree`,
`endgameMigrating`, `obliterate`, and `stillArriving`.
`placement` is the sole discriminator for migration payload. A `migrating` or
`limbo` monster has REQUIRED `destinationLevel`, `arrivalMode`,
`preferredPosition`, and `originLevel`, plus default-false
`arrivingFromDeeperLevel` and `originWasWizardTower`. Every other placement
prohibits those six fields; a `following` monster arrives with the hero and
therefore has no independent destination payload. `speciesLeftovers` defaults
to false and is permitted with every placement. It directs the monster to
collect remaining objects marked for delivery to its species on a future
arrival and is independent of whether an arrival is currently pending.
Upstream deliberately retains this policy after `mon_arrive()` has consumed
the presently available objects, so a floor monster can have the value true;
writers MUST NOT discard or reject it as stale migration scratch.
Upstream limbo is represented by `MON_LIMBO | MON_MIGRATING`: such a monster
has `placement: "limbo"` and retains the same migration fields as a
`migrating` monster so its destination and arrival scratch are not lost.
`MonsterWormState.kind` is `none`, `level worm`, or `detached segments`; its
latter two arms have respectively `wormId` or `segmentCount`. Together these
records are the semantic decomposition of upstream `mstate`, `migflags`, and
the placement-dependent overloads of `mux`/`muy`, `mtrack`, and `wormno`; a
writer MUST reject impossible combinations instead of retaining unknown bits.

`MonsterStatuses` contains REQUIRED fields: `female`, `invisible`,
`invisibilityBlocked`, `intrinsicallyInvisible`, `cancelled`, `buried`,
`undetected`, `canSee`, `revived`, `cloned`, `vengeful`, `fleeing`, `sleeping`,
`stunned`, `canMove`, `confused`, `peaceful`, `trapped`, `leashed`, `shopkeeper`,
`minion`, `vaultGuard`, `priest`, `wizard`, `temporarilyLit`, `everSeen`,
`currentlySpotted`, `wandExperienced`, and `generatedWithLevel`. Death is
derived by the ruleset from hit points and placement; upstream NetHack has no
independent saved `dead` member, so version 1 does not invent one.

`MonsterAppearance` has REQUIRED `kind`, `value`, and `descriptionKnown`.
`kind` is one of `self`, `map feature`, `object`, or `monster`.
`value` is respectively null, an enum:map-symbol, an enum:object-key, or an
enum:monster-key. The apparent value itself selects any additional field:
`objectSpecies` defaults to null for corpse, statue, figurine, egg, or tin;
`fruit` is REQUIRED for slime mold; and `altarAlignment` is REQUIRED for an
altar. All other apparent values prohibit those fields. This preserves every
interpretation of upstream
`m_ap_type`, `mappearance`, and `mextra.mcorpsenm`, including the
`M_AP_F_DKNOWN` flag; no numeric display glyph is written. Because
`mextra.mcorpsenm` is an overloaded storage member, a stale value can survive
while the current appearance has no matching semantic detail (for example, a
non-altar furniture mimic). Such inactive residue is not state and MUST be
omitted; a reader reconstructs the neutral sentinel.

`MonsterExtra` has REQUIRED nullable fields `givenName`, `vaultGuard`, `priest`,
`shopkeeper`, `minion`, `pet`, and `bones`. Their non-null schemas are:

- `VaultGuardExtra`: `parentMonster`, `restoreCursor`, `constructedLength`, `vaultRoom`,
  `goal`, `previousPosition`, `homeLevel`, `warningCount`, `dropGoldDemandCount`,
  `released`, `witnessFlags`, `fakeCorridor` (ordered array of
  `{position,state}` where `state` is `TerrainFlagState`).
- `PriestExtra`: `parentMonster`, `shrineAlignment`, `shrineRoom`,
  `shrinePosition`, `shrineLevel`, `cheapskateCount`, `lastIntoneMove`,
  `lastEnterMove`, `lastHostileMove`, `lastPeacefulMove`.
- `ShopkeeperExtra`: `parentMonster`, `robbed`, `credit`, `debit`, `loan`,
  `shopType`, `shopRoom`, `following`, `surcharge`, `dismissKops`,
  `homePosition`, `doorPosition`, `shopLevel`, `bill` (ordered `BillEntry`),
  `occupancyRecheckPending` (boolean, default false), `breakSequence`,
  `sequenceWasPeaceful`, `visitCount`, `customerName`, `shopkeeperName`.
- `BillEntry`: `objectId`, `usedUp`, `unitPrice`, `usedQuantity`.
- `MinionExtra`: `parentMonster`, `alignment`, `renegade`.
- `PetExtra`: `parentMonster`, `lastDropMove`, `lastDropDistance`, `apport`,
  `lastWhistleMove`, `hungryAtMove`, `previousGoal`, `abuse`, `revivals`,
  `maximumHpPenalty`, `heroTriedToKill`.
- `BonesExtra`: `parentMonster`, `role`, `race`, `oldAlignment`, `experienceLevelAtDeath`,
  `luck`, `species`, `female`, `demigod`, `crowned`.

`parentMonster` is REQUIRED and must equal the enclosing monster ID; it remains
explicit as a wire-integrity check rather than a pointer. A writer MUST derive
it from record containment and MUST NOT copy or validate an implementation's
source `parentmid`. Upstream uses `parentmid` only as clobber-detection
bookkeeping: it can be zero when an extension precedes `m_id` assignment, stale
on an embedded `save_mtraits()` remnant, or stale on a live monster because
ghostly bones restore assigns a fresh `m_id` without rewriting any `mextra`
cookie. A reader MUST rebuild its native cookie from the authoritative
`parentMonster` and enclosing record ID.

`ShopkeeperExtra.occupancyRecheckPending` records the semantic state that the
hero entered this shop while its resident shopkeeper was away and that shop
occupancy must therefore be recalculated when the shopkeeper returns home. It
is independent of whether `bill` is empty. Upstream C represents this state by
putting the non-pointer sentinel `(struct bill_x *) -1000` in `eshk.bill_p`;
that implementation detail MUST NOT appear on the wire. A C-compatible reader
reconstructs that sentinel when this field is true. When it is false, a reader
binds its native active-bill view to the ordered `bill` collection, including
when the collection is empty. This binding is derived referential state and is
not separately serialized.

`VaultGuardExtra.restoreCursor` and `constructedLength` are non-negative
integers with `restoreCursor <= constructedLength`; `fakeCorridor` has exactly
`constructedLength` entries. Entries before `restoreCursor` have already been
restored, while entries from `restoreCursor` onward are the still-active
temporary corridor. These are the semantic cursor and extent of upstream
`fcbeg` and `fcend`, which are array indexes rather than map coordinates.
`BonesExtra.experienceLevelAtDeath` is the former hero's experience level
(`u.ulevel`), not a dungeon level or level identity. Its `oldAlignment` is an
`AlignmentRecord` with REQUIRED `type`, `record`, and `abuse`; upstream copies
the complete former-hero alignment record, not only its alignment type.

## 7. Object record

### 7.1 `Object`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `id` | entity-id | R | Stable object identity. |
| `type` | enum:object-key | R | Ruleset object type. |
| `placement` | record:ObjectPlacement | R | Exactly one owner/location. |
| `position` | coord | N | Coordinate for floor or buried placement; null for every owner/off-map placement. |
| `quantity` | int64 | R | Stack quantity. |
| `weight` | int | R | Upstream `owt`: the weight of the whole stack (all `quantity` items, plus contents for a container), as `weight()` computes it, not the weight of one item. |
| `inventoryLetter` | string | R | Upstream `invlet` as stored, for every placement (a dropped or stolen object keeps its old letter); the empty string only when `invlet` is 0. |
| `artifact` | enum:artifact-key | N | Artifact identity. |
| `age` | int64 | R | Creation/burn/corpse age. |
| `wornMask` | int64 | R | Upstream `owornmask` (`W_*` bits). For a `migrating` object write 0: upstream reuses that member for the arrival code, which `placement` carries. |
| `propertiesMask` | int64 | R | Always 0 for NetHack 5.0, whose `struct obj` has no property mask. Reserved for variants. |
| `nutritionRemaining` | int | R | Partly eaten amount. |
| `timersAttached` | int | R | Count of scheduler timers targeting object. |
| `condition` | record:ObjectCondition | R | Damage, proofing, recharge/on-ice, lock, and type-selected hazard state. |
| `blessed` | bool | R | Blessed state. |
| `cursed` | bool | R | Cursed state. |
| `knownExact` | bool | R | Exact nature/charges known. |
| `knownDescription` | bool | R | Description observed. |
| `knownBuc` | bool | R | BUC known. |
| `knownErosionProof` | bool | R | Erosion-proof state known. |
| `knownContents` | bool | R | Container/tin/horn contents known. |
| `knownLock` | bool | R | Lock status known. |
| `knownTrap` | bool | R | Trap status known. |
| `unpaid` | bool | R | Shop billing flag. |
| `noCharge` | bool | R | Shop free-item flag. |
| `lit` | bool | R | Active light source. |
| `greased` | bool | R | Greased. |
| `globby` | bool | R | Glob merging behavior. |
| `pickedUpPreviously` | bool | R | Pickup history flag. |
| `ghostly` | bool | R | Bones-import state. |
| `lossReason` | enum:object-loss-reason | R | How object left prior owner. |
| `nameSource` | enum:object-name-source | R | Source of custom name. |
| `contents` | array<object-id> | R | Container contents chain order. |
| `enchantment` through `transformedFromSpecialLight` | type-conditioned fields | C | Direct fields selected exclusively by `type`; the complete list, presence rules, defaults, and meanings follow below. |
| `extra` | record:ObjectExtra | R | Closed extension record. |
| `extensions` | extension-map | R | Variant semantics. |
| `unmodeledState` | map:int | D | Unmodeled ruleset state (specification section 10.5), keyed by `struct obj` member; default `{}`. |

In base NetHack, `lossReason` records how the hero last lost possession of
the object, with one additional state used during an explosion.

| Wire label | Gameplay meaning |
|---|---|
| `none` | The hero still has the object, or the method of loss was untracked. |
| `other` | The hero threw or fired the object. |
| `dropped` | The hero dropped the object or tipped it out of a container. |
| `stolen` | A monster stole the object from the hero. |
| `destroyed` | The object is currently exploding (for example, a potion of oil). |

The wire enum also allows `used`, `sold`, and `migrated`. Base NetHack has
no corresponding loss states. A reader that cannot represent one must report
the unsupported `lossReason` when restoring gameplay. Object migration has
its own representation in `placement`.

`nameSource` records why an object has its `extra.givenName`:

| Wire label | Meaning |
|---|---|
| `none` | `extra.givenName` is `null` (the object has no individual `oname`). |
| `artifact` | `extra.givenName` is non-null and `artifact` is non-null (`oartifact != 0`, including module-defined artifacts). |
| `bones` | `extra.givenName` is non-null, `artifact` is `null`, and `ghostly` is `true`. |
| `player` | `extra.givenName` is non-null, `artifact` is `null`, and `ghostly` is `false` (christened via `#name` / `oname()`). |
| `ruleset` | Reserved wire enum value; not emitted by upstream NetHack 5.0.0. |

Object class is derived from `type`. C's `lua_ref_cnt` is derived by counting
references from `ScriptState` and is not stored as VM bookkeeping. Linked
pointers are represented by placement and the ordering arrays.

For any non-migrating `saddle` whose ruleset `corpsenm` holds a carrier
monster ID (`corpsenm !== NON_PM`), including both worn saddles and unworn
formerly-used saddles, writers emit
`extensions["org.nethack.saddle-carrier-history"] = { "formerCarrier": "monster:<corpsenm>" }`
when `corpsenm` identifies the carrier (`placement.monster` remains
authoritative for current ownership).

`ObjectCondition` has REQUIRED `primaryDamage` and `secondaryDamage` (integers
0..3), `damageProof` (bool), `rechargeCount` (integer), `onIce` (bool), `locked`
(bool), `broken` (bool), and `hazardActive` (bool). Their meanings are fixed by
the selected object's `conditionSemantics` entry in the ruleset registry.
`rechargeCount` is C's 3-bit `recharged` counter (0..7) for every type:
polymorph copies it onto whatever type the object becomes, so a type whose
registry entry is `unused zero` or `on ice` may still carry a nonzero count.
A corpse's `onIce` is true exactly when its count is nonzero; every other type
requires `onIce == false`. Likewise `hazardActive` means poison coating, container trap, or
tripped rolling-boulder trap only when the registry names that meaning. Any
nonzero `otrapped`, `obroken`, or `olocked` bit whose `conditionSemantics`
entry gives it no semantic meaning MUST write `false` in `condition` and `1`
in `unmodeledState.<cField>`. This
closed record preserves the shared C bits without exposing or conflating their
type-dependent semantics.

`Object.unmodeledState` may name `spe`, `otrapped`, `obroken`, `olocked`, `bypass`,
`usecount`, and `corpsenm`. Examples of NetHack 5.0 states it carries: `spe`
of a species-free tin or a candy bar wished for as "+0", or any type-selected
`spe` a debug-mode wish sets outside the typed field's range; `otrapped` of a
tin wished for as "trapped"; `usecount` (wished-for count) of any non-book/non-novel
wished object that retains nonzero `usecount`; `corpsenm` outside `0..1` on
`potion origin` (writing `fromSink: false` + `unmodeledState.corpsenm`);
and `corpsenm` of a worn saddle whose stored
carrier identity was not renumbered when its steed was restored from bones. The
reader applies them after placement and the type-conditioned fields. When `spe`
is outside a typed field's range, write that typed field as if `spe` were the
range minimum (0; for a candy wrapper, the registry's first wrapper; for a light
origin, which reads `spe == 0`, this gives `transformedFromSpecialLight: true`),
not the field's default, and put the raw value in `unmodeledState.spe`.

`ObjectPlacement.kind` and its additional REQUIRED fields are closed:

| `kind` | Additional fields |
|---|---|
| `free`, `hero-inventory`, or `deleted` | none |
| `floor` or `buried` | `level` (level ID) |
| `contained` | `container` (object ref) |
| `monster-inventory` | `monster` (monster ref) |
| `shop-bill` | `shopkeeper` (monster ref) |
| `migrating` | `destination` (nullable `LevelAddress`) and `migrationOrigin` (`LevelAddress`), `arrival` (enum:migration-arrival), `doNotBreak`, `doNotScatter`, `toSpecies`, and `leftovers` (booleans), and `migrationTraits` (unique array of enum:migration-trait in registry order) |

For `migrating`, `destination` is null for an object migrating with no
destination level: upstream's Orcish Town loot is put on the migration chain
with zero level coordinates and is given to a matching monster wherever it
arrives. `migrationTraits` is non-empty exactly when `toSpecies` is
true. Despite upstream's `migr_species` member name, its value is a mask of
required monster traits selected from `M2_UNDEAD`, `M2_WERE`, `M2_HUMAN`,
`M2_ELF`, `M2_DWARF`, `M2_GNOME`, `M2_ORC`, `M2_DEMON`, and `M2_GIANT`; it is
not a monster species index. A receiving monster matches only when its complete
subset of those traits equals `migrationTraits`. C's placement-dependent
`corpsenm` and `owornmask` overloads therefore never leak onto the wire.
Ordinary migration (`toSpecies: false`) does not replace the object's
type-conditioned state: a corpse, egg, tin, statue, figurine, novel or potion
retains the same semantic type fields it had before migration. Only
`toSpecies: true` selects C's migration-trait interpretation of the overloaded
native cell; a reader must not clear ordinary type state merely because the
object's placement is `migrating`.

`ObjectExtra` has REQUIRED nullable `givenName`, `attachedMonster`,
`associatedIdentity`, and `billingWeight`. `associatedIdentity` is a historical monster identity:
for an upstream corpse it is the identity of that corpse's former ghost and may
remain after the monster record is gone. The attached monster is a complete nested/remnant monster semantic record
only where NetHack's object extension owns one; it is not a duplicated live level
monster.

Upstream C overloads `oextra->omid`: for a glob currently or formerly on a
shop bill it is the glob's weight when billing began, while for every other
object it is a historical monster identity (in upstream 5.0, the corpse/ghost
association). II decomposes those meanings. A globby object MUST have
`associatedIdentity: null` and maps a nonzero source value to `billingWeight`;
a non-globby object MUST have `billingWeight: null` and maps a nonzero source
value to `associatedIdentity`. Source zero maps to null. This retained billing
weight remains relevant after a used-up glob reaches the bill-object chain,
because billing display may restore it before formatting the object.

Upstream `OMAILCMD` is an operating-system command suggested when a mail scroll
is read. It is not gameplay data and is never in the portable core. A producer
may retain it only in the registered `org.nethack.mail-response-command`
extension, whose value is inert text; a reader MUST NOT execute it merely
because it came from a snapshot. This is the one upstream object-save member
whose behavior intentionally crosses the game/host boundary.

The selected object registry entry's `stateKind` determines the object's
closed record arm. There is no `typeState` wrapper and no redundant `kind` on
the wire. The exact direct fields are:

| Registry `stateKind` | Direct fields | Meaning |
|---|---|---|
| `none` | none | No type-specific state. |
| `enchantment` | `enchantment` (int, D `0`) | Weapon, armor, charged ring, or weapon-tool enchantment. |
| `charges` | `charges` (int, D `0`) | Remaining uses of a wand or charged tool; `-1` is exhausted/cancelled where the ruleset permits it. |
| `corpse` | `species` (monster key, R), `gender` (enum:gender, D `unspecified`) | Corpse identity. `unspecified` preserves an upstream `CORPSTAT_RANDOM` value; it is distinct from explicitly `neuter`. |
| `statue` | `species` (R), `gender` (D `unspecified`), `historic` (bool, D `false`) | Statue identity and historic status. |
| `figurine` | `species` (R), `gender` (D `unspecified`) | Figurine identity. |
| `egg` | `species` (nullable monster key, D `null`), `laidByHero` (bool, D `false`), `royalJellyUpgraded` (bool, D `false`) | Egg species and provenance; the two booleans are mutually exclusive. |
| `tin` | `tinContents` (`empty`, `spinach`, or `monster`, R), `species` (nullable monster key, D `null`), `preparation` (nullable enum:tin-preparation, D `null`) | Tin contents. Null preparation means it has not been selected yet and opening it will use RNG. In upstream `eat.c` / `objnam.c`: `spe == 1` selects `tinContents: "spinach"` and `preparation: null` (retaining `species` if non-`NON_PM`); otherwise `species == null` (`NON_PM`) selects `"empty"` and `preparation: null` (carrying any nonzero `spe` in `unmodeledState.spe`); for a monster species, `spe == 0` selects `"monster"` with `preparation: null`, and negative `spe` (`-(cIndex + 1)`, `set_tin_variety`) selects `tinPreparation` at `cIndex = -spe - 1` (out-of-range `spe` goes to `unmodeledState.spe`). The distinct `tinContents` name cannot be confused with the enclosing object's contained-object sequence. |
| `fruit` | `fruit` (fruit ID) | Slime-mold fruit identity. |
| `candy wrapper` | `wrapper` (enum:candy-wrapper) | Printed wrapper text identity. |
| `towel` | `wetness` (integer 0..7, D `0`) | Towel moisture. |
| `candelabrum` | `attachedCandles` (integer 0..7, D `0`) | Candles attached to the Candelabrum. |
| `magic lamp` | `djinniPresent` (bool, D `false`) | Whether the magic lamp still contains a djinni. |
| `special container` | `specialContents` (`ordinary`, `Schrodinger's cat`, or `royal coffers`, D `ordinary`) | Deferred/special box contents. |
| `leash` | `leashedMonster` (nullable monster ref, D `null`) | Currently leashed monster. |
| `potion origin` | `fromSink` (bool, D `false`) | Whether this potion is sink water. |
| `spellbook study` | `studyCount` (int, D `0`) | Number of studies, including polymorph-retained counts. |
| `novel` | `novelIndex` (int, D `0`), `studyCount` (int, D `0`) | Tribute novel and retained study count. |
| `scare monster scroll` | `pickupState` (`untouched` or `picked up`, D `untouched`) | Stored dust-on-pickup counter. Blessed/cursed state is represented independently and MUST NOT erase this counter: blessing, unblessing, or uncursing can make the retained value observable later. |
| `mail scroll` | `provenance` (`normal`, `bones or wish`, or `written`, D `normal`) | Mail creation provenance. |
| `venom` | `createdByHero` (bool, D `false`) | Whether the splash was produced by the hero. |
| `light origin` | `transformedFromSpecialLight` (bool, D `false`) | True for a mundane light produced from a special light (for example Candelabrum to wax candle or magic lamp to oil lamp), false for ordinary initialization. Upstream `mksobj` (`mkobj.c:991, 1000`) initializes ordinary `oil lamp`, `brass lantern`, `tallow candle`, and `wax candle` objects to `spe = 1` (`transformedFromSpecialLight: false`), whereas transformation from a special light (`apply.c:1828`) sets `spe = 0` (`transformedFromSpecialLight: true`); for `spe` in `0..1`, this boolean is `true` **if and only if** `spe == 0`. Upstream's otherwise overloaded value participates in generic candle stack compatibility, so this historical origin can affect later play. |
| `stack variant` | `stackVariant` (integer 0..7, D `0`) | Compatibility class for a rock produced by fracturing a statue. Upstream leaves the former statue's gender/historic bits in generic item storage and then compares that storage while merging rocks. The value is therefore observable even though it no longer describes the rock itself. |

No arm called `specialQuality` exists. The registry assigns all 458 upstream
5.0.0 object types to one arm, so an adapter never guesses from an internal
class or from the numeric value. Temporary C values `next_boulder` and
`in_use` MUST be neutral at a legal checkpoint and have no wire
fields; nonzero `wishedfor` (`usecount`) and `bypass` are preserved via
`Object.unmodeledState` as described above. `nomerge` is likewise operation scratch except for the live Mines' End
or Sokoban achievement prize named by `CommandContext.achievementTracking`;
that persistent case is reconstructed solely from the authoritative prize
identity. Writers MUST ignore the implementation cache bit, which can be absent
after an implementation's own level paging, and readers MUST derive it when
their runtime needs it. The corpse-to-ghost identity is
`ObjectExtra.associatedIdentity`, not type-conditioned object state.

## 8. Level document and map

### 8.1 `LevelDocument`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `format` | string | R | `nethack-livesnap-level-1`. |
| `schemaVersion` | int | R | Level schema revision. |
| `ruleset` | record:Ruleset | R | Must match manifest. |
| `partId` | string | R | Equal to `levelId`. |
| `levelId` | level-id | R | Stable level identity. |
| `identity` | record:LevelAddress | R | Dungeon/depth/ledger address. |
| `lastActiveMove` | int64 | R | Current level: the current `moves`. Any other level: `moves` when it was last left (upstream's saved level timestamp, `save.c:562-565`). |
| `regionAllocationCapacity` | nullable int | D, null | Upstream `#stats` accounting capacity for the region table. Always write the number: on the current level `gm.max_regions` (grows by 10, `region.c:289-298`; 0 after `clear_regions`, `region.c:403`), on every other level the live region count (`region.c:815`). Null is valid but never matches. Must not be below the live count. |
| `flags` | record:LevelFlags | R | Complete level-property flags. |
| `arrival` | record:ArrivalState | R | Up/down arrival regions and destinations. |
| `map` | record:Map | R | Terrain and remembered cells. |
| `doors` | array<coord> | R | The first `doorindex` entries of upstream `doors[]`, in array order; unused allocated slots are not written. |
| `rooms` | map<room-id,record:Room> | R | Room records. |
| `roomOrder` | array<room-id> | R | Main rooms in upstream `rooms[]` order, then all subrooms in `subrooms[]` order (not nested after their parents). |
| `entities` | record:LevelEntities | R | Monsters, objects, traps, engravings, lights, regions, worms. |
| `ordering` | record:LevelOrdering | R | Significant level sequences/indexes. |
| `exclusions` | array<record:ExclusionZone> | R | Level-generation/teleport exclusion zones. |
| `heroTrack` | record:HeroTrack | R | Level-local circular trail used by tracking monsters. |
| `waterLevel` | record:WaterLevelState | N | Bubble/cloud state on the Water/Air planes, otherwise null. |
| `specialState` | record:SpecialLevelState | R | Closed level-local special-script facts. |
| `extensions` | extension-map | R | Special-level/variant semantic state. |

`LevelFlags` contains the following REQUIRED fields: `fountainCount` and
`sinkCount` (integers); `hasShop`, `hasVault`, `hasZoo`, `hasCourt`, `hasMorgue`,
`hasBeehive`, `hasBarracks`, `hasTemple`, `hasSwamp`, `noTeleport`, `hardFloor`,
`noMagicMapping`, `heroMemory`, `shortSightedMonsters`, `graveyard`,
`sokobanRules`, `maze`, `cavernous`, `arboreal`, `hasTown`, `wizardBones`,
`corridorMaze`, `randomMonsterGeneration`, `deathDrops`, `noAutoSearch`,
`fumaroles`, and `stormy` (booleans); `temperature` (bounded integer); and
`stasisUntilMove` (`int64`). False booleans are canonically elided; numeric zero
is explicit unless the field has an individually declared zero default.

The active level's Rogue identity is intentionally not duplicated in
`LevelFlags`. A loader MUST derive it by comparing `LevelDocument.identity`
with `DungeonState.levelAnchors.rogueLevel`, then select its host's Rogue or
primary symbol table before resuming play. This derived runtime marker affects
rendering but has no independent authority: `DungeonState` remains the sole
source of the Rogue level's identity.

An implementation's cached `hasOracle`-style level marker is also absent. It
is reconstructed, when needed, by testing whether any room or subroom has
`originalType: "oracle room"`; `Room.originalType` is the authority.

### 8.2 `Map`, `MapColumns`, and `CellMemoryColumns`

`Map` expanded fields are `width`, `height`, `cellOrder` (exactly
`row-major-yx`), `columns` (`record:MapColumns`), and `memory`
(`record:CellMemoryColumns`). `width` is exactly 80 and `height` is exactly 21
for upstream NetHack 5.0.0. A later ruleset registry may declare different
exact dimensions. Every present column array below has exactly
`width * height` elements; an absent column is the virtual constant column
formed from its declared scalar default.

`MapColumns` has:

| Field | Element type | Presence | Meaning |
|---|---|---|---|
| `terrain` | enum:terrain | D `stone` | Actual terrain type. |
| `orientation` | nullable enum:orientation | D `null` | Horizontal/vertical orientation for walls, doors, bars, or drawbridges. Other terrain may carry `horizontal` when terrain replacement retained that non-neutral orientation hint; the neutral value is null. |
| `wallMode` | nullable int 0..6 | D `null` | Finished-wall shape mode for a wall or secret door; null otherwise. |
| `wallNonDiggable` | bool | D `false` | Stone, wall, tree, or bars cannot be dug. Secret doors use the same bit positions for their locked/trapped state, and secret corridors carry such bits only as transition residue. |
| `wallNonPassable` | bool | D `false` | Stone, wall, tree, or bars resist pass-wall movement. Secret doors use the same bit positions for their locked/trapped state, and secret corridors carry such bits only as transition residue. |
| `doorState` | nullable enum:door-state | D `null` | Doorway/broken/open/closed/locked state for a revealed door; `locked` for a locked secret door; null means a closed secret door or inapplicable terrain. |
| `doorTrapped` | bool | D `false` | Revealed or secret door has the ruleset's trapped-door bit. NetHack 5.0 uses this same one-bit authority as the vault guard's warned-door marker; a reader MUST NOT store or infer a second warning bit. |
| `terrainTransitionResidue` | int 0..31 | D `0` | Ruleset state bits retained from an earlier terrain type but not named by any semantic field applicable to the current terrain. It MUST be bit-disjoint from the current terrain's named flag fields. |
| `drawbridgeDirection` | nullable enum:drawbridge-direction | D `null` | Drawbridge direction; null for non-drawbridges. |
| `drawbridgeSubstrate` | nullable enum:drawbridge-substrate | D `null` | What lies under a raised or lowered drawbridge. |
| `sinkLootedPudding` | bool | D `false` | Sink pudding result has occurred. |
| `sinkLootedDishwasher` | bool | D `false` | Sink dishwasher result has occurred. |
| `sinkLootedRing` | bool | D `false` | Sink ring result has occurred. |
| `treeLooted` | bool | D `false` | Tree fruit/object result has occurred. |
| `treeSwarmReleased` | bool | D `false` | Tree bee-swarm result has occurred. |
| `throneLooted` | bool | D `false` | Throne loot result has occurred. |
| `fountainLooted` | bool | D `false` | Fountain loot result has occurred. |
| `fountainWarned` | bool | D `false` | Fountain warning has occurred. |
| `fountainBlessed` | bool | D `false` | Fountain is the blessed attribute fountain. |
| `ladderDirection` | nullable enum:ladder-direction | D `null` | Up/down ladder direction; null for non-ladders. |
| `iceOrigin` | nullable enum:ice-origin | D `null` | Explicit pool/moat origin restored if ice melts. Null means non-ice or unmarked ice; unmarked ice melts to the ruleset default moat. |
| `graveEmpty` | bool | D `false` | Grave has already yielded its corpse. |
| `graveDisturbed` | bool | D `false` | Grave has already produced its disturbance result. |
| `altarAlignment` | nullable enum:alignment | D `null` | Altar alignment; null for non-altars. |
| `altarShrine` | bool | D `false` | Altar is a shrine. |
| `altarSanctum` | bool | D `false` | Altar is the high altar in the Sanctum. |
| `digDownAllowed` | bool | D `false` | Floor exception permitting downward digging. |
| `arborealSecretDoor` | bool | D `false` | Secret door is the arboreal variant. |
| `lit` | bool | D `false` | Current terrain lighting fact. |
| `wasLit` | bool | D `false` | Remembered prior lighting. |
| `seenDirections` | int 0..255 | D `0` | Seen-vector bitmask. |
| `roomMembershipSearch` | nullable enum:room-membership-search | D `null` | For a shared room boundary, how neighboring cells determine its room memberships: diagonal neighbors or all neighbors. Null means no shared-boundary search. |
| `room` | nullable room-id | D `null` | Owning room/boundary identity. |
| `roomEdge` | bool | D `false` | Special-room boundary marker. |

`CellMemoryColumns` has `rememberedGlyph` (`RememberedGlyph`, default
`{ "kind": "unexplored" }`). This is the semantic, implementation-neutral
projection of upstream `rm.glyph`, which is saved state: it distinguishes
remembered terrain symbols, objects (including class-only, corpse, statue, and
pile-top forms), traps, monsters and their presentation, invisible monsters,
warnings, unexplored cells, and `nothing` (a remembered blank display cell)
without exposing any port's generated glyph number. `nothing` is not an alias
for `unexplored`: NetHack uses it for remembered dark room floor and later map
logic observes the distinction.

The remaining defaultable columns are `background`
(enum:memory-background, default `unexplored`), `object` (nullable
enum:object-key, default null; from a 1-based remembered-object number, where `0` is
`null` and `n > 0` is `objects[n - 1]`), `objectColor` (nullable enum:color,
default null; MUST be `null` whenever `object` is `null` / `mem_obj === 0`), `trap` (nullable enum:trap, default null), `invisibleMonster` (bool,
default false), and `lastSeenTerrain` (enum:terrain, default `"stone"`).
This column records the terrain the hero last observed at each square. A
square with no recorded terrain has the same value as one remembered as
stone. Readers MUST accept a legacy `null` cell as `"stone"`; writers
SHOULD emit the terrain key or omit an all-default column. This field
corresponds to C's `lastseentyp[x][y]`. The current terrain, seen directions
and remembered display symbol retain their own meanings. For NetHack 5.0 the decomposed columns
`background`, `object`, `objectColor`, `trap` and `invisibleMonster` have no
upstream source: write them at their defaults (or omit them). Only
`rememberedGlyph` and `lastSeenTerrain` carry remembered state, and
`rememberedGlyph` is authoritative for the complete upstream remembered-symbol state because the
decomposed subset cannot express remembered warnings, monsters, corpse species,
statue gender, pile-top state, or branch-specific wall symbols. Current rendered
terminal cells remain presentation and are not stored here. Names such as C
`doormask`, `altarmask`, `wall_info`,
`ladder`, `looted`, `icedpool`, `emptygrave`, `horizontal`, and `candig` are
adapter inputs to the semantic columns above, never wire fields or bit masks.

Applicability is fail-closed. For example, `doorState` is non-null on every
revealed door. A secret door has `wallMode` and uses the compact C-shaped rule
that `doorState: "locked"` means locked while the neutral null value means
closed; other non-null secret-door states are invalid. This preserves the
semantic distinction without exposing upstream C's overloaded `rm.flags`
representation. All sink-result booleans are false on non-sinks;
`fountainBlessed` is meaningful only on a fountain. On walls, doors, bars, and
drawbridges, `orientation` is the terrain's horizontal or vertical orientation.
On other terrain except fountains and graves, `horizontal` preserves a
non-neutral orientation hint retained when upstream `set_levltyp()` changes the
terrain without clearing the shared bit; null is the neutral state and
`vertical` is invalid. The hint is semantically observable because later
terrain replacement and upstream door-orientation logic can consult the saved
horizontal state independently of the current terrain. Fountains and graves
use `fountainBlessed` and `graveDisturbed` instead, so they MUST leave
`orientation` null rather than duplicate authority.

Room membership also has one authority per cell. `room` names one room
directly. `roomMembershipSearch: "diagonal neighbors"` identifies a shared
boundary whose memberships are inferred from diagonally neighboring cells;
`"all neighbors"` expands that inference to every neighboring cell. The two
fields MUST NOT both be non-null. This represents NetHack 5.0.0's normal and
expanded shared-boundary behavior without exposing the numeric `roomno`
sentinels used by one implementation.

Ice also has a discriminator-dependent neutral state. `iceOrigin: null` on an
ice cell means that no origin marker was recorded. NetHack 5.0.0 melts such ice
to the ruleset-default moat, but retains the unmarked state until melting;
therefore null must not be normalized to explicit `"moat"`. On non-ice terrain,
`iceOrigin` must be null.

### 8.3 `Room`

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `id` | room-id | R | Stable within level document. |
| `bounds` | record:Rectangle | R | Inclusive low/high x/y. |
| `type` | enum:room-type | R | Current room type. |
| `originalType` | enum:room-type | R | Pre-conversion room type. |
| `lit` | bool | R | Room lighting. |
| `needsFilling` | bool | R | Whether a deferred special-level room fill remains. |
| `fillingMode` | absent or `level flags only` | D absent | When present, filling applies the room type and level flags without stocking monsters, objects, or terrain. It is valid only when `needsFilling` is true. Absent with `needsFilling` true means normal filling. |
| `needsJoining` | bool | R | Special-level join state. |
| `firstDoorIndex` | int | R | Start in level door order. |
| `doorCount` | int | R | Count in level door order. |
| `irregular` | bool | R | Non-rectangular room. |
| `roomNumberIndex` | int | R | Ruleset room-number index. |
| `subrooms` | array<room-id> | R | Subroom pointer-array order. |
| `resident` | ref:monster | N | Priest/shopkeeper/guard resident. |

Width, height, stair-presence flags, the subroom count, and other pointer/index
aliases are reconstructed. In particular, the runtime subroom count is exactly
the length of `subrooms`; it is not a second serialized authority. Main rooms
occupy 0-based indices `0..nroom-1`, and subrooms start at `MAXNROFROOMS + 1`
(`41`). In NetHack's C fields, `urooms*`, `ushops*`, `rm.roomno`,
`eshk.shoproom`, and `epri.shroom` carry a `ROOMOFFSET` (`+3`) bias
(`NO_ROOM = 0`, `SHARED = 1`, `SHARED_PLUS = 2`), so a wire `room:<n>`
subtracts `3`; **`VaultGuardExtra.vaultRoom` (`egd.vroom`) is the
exception** — C stores an unbiased 0-based `rooms[]` index directly
(`room:<egd.vroom>`, no `-3` subtraction).

### 8.4 `LevelOrdering`

Every field is REQUIRED. For every NetHack 5.0 linked list maintained by
prepending at the head (`fmon`, `fobj`, `buriedobjlist`, `gf.ftrap`,
`head_engr`, `gs.stairs`, `light_base`), **`array[0]` is the list head
(most recently prepended entry first, walking `next`/`ntrap`/`nxt_engr`/`nobj`
to the oldest tail entry)**; level save/reload in NetHack reverses prepended
chains once after reading so reload preserves this head-to-tail order:

- `monsters`: complete monster processing chain (`gf.fmon`, `array[0]` is head),
  containing every top-level monster entity in the level document exactly once.
  This includes off-map `limbo`, `detached`, and deferred-`deleted` nodes;
  placement, not omission from this sequence, controls occupancy;
- `floorObjects`: global floor-object chain (`svl.level.objlist` / `fobj`,
  `array[0]` is head / newest floor object);
- `buriedObjects`: buried-object chain (`buriedobjlist`, `array[0]` is head);
- `piles`: array of `Pile` records in row-major coordinate order (ascending
  `y`, then ascending `x`). Each pile has
  REQUIRED `at` (coord) and `objects` (array<object-id>), with the latter
  preserving `nexthere` top-to-bottom stack order;
- `traps`: trap chain (`gf.ftrap`, `maketrap()` prepends at head in
  `trap.c:578`, so `array[0]` is the newest trap on the head-to-tail chain);
- `engravings`: engraving chain (`head_engr`, `make_engr_at()` prepends at head
  in `engrave.c:432`, so `array[0]` is the newest engraving on the head-to-tail
  chain);
- `stairs`: stairway chain (`gs.stairs`, head-to-tail order);
- `regions`: region table order (`gr.regions` index order, oldest/lowest index first);
- `lightSources`: exact local light-source chain (`light_base` projection,
  head-to-tail order). This makes the level document
  independently sufficient for gameplay paging; in a complete package it MUST
  equal the projection of `GlobalOrdering.lightSources` onto this level;
- `worms`: long-worm order (ascending `wormno` 1..`MAX_NUM_WORMS-1` where observed).

`LevelDocument.exclusions` (`exclusion_zones`), `LevelEntities.cemetery`
(`bonesinfo`), and `LevelEntities.shopDamage` (`damagelist`) likewise preserve
their list order with `array[0]` at the list head.

## 9. Remaining level entity records

### 9.1 `Trap`

Every trap has `id`, `position`, and `type`. `destinationLevel` (`dst`)
defaults to `null`; `seen`, `triggeredOnce`, and `madeByHero` default to
`false`; and `extensions` defaults to an empty map. Only `"level teleporter"`,
`"magic portal"`, `"trap door"`, and `"hole"` carry a non-null
`destinationLevel`: in particular, `"trap door"` and `"hole"` choose and fix
their `destinationLevel` when the trap is created via `hole_destination()` in
`maketrap()` (`trap.c:442, 522`), leaving `null` only where downward falling is
disallowed or unset. Every other 5.0 trap type has `destinationLevel: null`.
Type-conditioned attribute sets are written directly on the trap record:

- a teleportation trap MAY have `destinationPosition`; absence means a random
  destination. Upstream's "unset" value `(-1,-1)` is written by leaving the
  attribute out, never as `[-1, -1]`;
- a rolling-boulder trap MUST have `launchPosition` and
  `secondaryLaunchPosition`;
- a pit or spiked pit MAY have an eight-bit `adjacentPitMask`, default 0;
- a squeaky board MAY have `noteIndex` in 0..11, default 0;
- every other 5.0 trap carries none of those four type-conditioned attributes.

These attribute sets are strictly disjoint. A record MUST NOT carry an
attribute which its `type` does not select. The outer `type` is already the
complete semantic discriminator, so the format does not add a redundant
nested union tag. These fields interpret C's `launch` and `vlaunchinfo` union;
they are not separately authoritative native storage cells. C's `teledest` is
a macro alias for the exact same coordinate storage as `launch`, not an
additional field. A rolling-boulder trap's projectile is fixed by the ruleset:
the secondary field is a launch coordinate, not a redundant object type. The
trap chain is stored in `LevelOrdering.traps`; no `next` pointer is stored.

### 9.2 `Engraving`

Required fields: `id`, `position`, `type`, `completionMove`, `actualText`,
`rememberedText`, `pristineText`, `guardsObjects`, `wipeproof`, `read`,
`revealed`, and `extensions`. `type` is exact enum: `"dust"` (`DUST`),
`"engraving"` (`ENGRAVE`), `"burn"` (`BURN`), `"mark"` (`MARK` in `engrave.h`,
never `"marked"`), `"blood"` (`ENGR_BLOOD`), or `"headstone"` (`HEADSTONE`).
Optional `recoverableText` and `recoverableRememberedText` preserve text before
the currently visible `actualText` and `rememberedText` suffixes; when omitted
each defaults to its corresponding visible field. If present, each recoverable
value MUST end with its corresponding visible value.

This distinction is semantic, not a C pointer dump. Wiping an engraving can
hide leading erased characters from the current text while retaining them for
a later NetHack level-save operation, which re-exposes the complete storage
before writing it. A loader reconstructs that recoverable prefix and the
current visible suffix; it need not reproduce an allocation length or numeric
pointer. `pristineText` never advances and requires no analogous recoverable
field. Capture and restore do not trim text, rewrite completion time, or reverse
order. A loader emulating C level reload semantics separately applies the
specified leading-space strip and chain-order steps at the level-load boundary.

### 9.3 `Stairway`

Required fields: `id`, `position`, `up`, `ladder`, `destinationLevel`,
`traversedByHero`, and `extensions`. Upstream stairways have no saved remote
coordinate; readers MUST NOT infer or invent one. The record is authoritative
for membership and traversal in the stairway chain, not for the terrain or
five-bit state of its map position. Those remain authoritative in `map`, even
when wizard terrain replacement leaves a stairway record at a non-stair cell.

### 9.4 `LightSource`

Required fields: `id`, `target` (a typed object or monster ref, or null),
`radius` (non-negative integer), and `extensions`; defaultable `heroAttached`
(bool, default false). The target ref's kind replaces C's
`LS_OBJECT`/`LS_MONSTER` discriminator. A hero polymorphed into a form that
emits light carries a monster light source; the hero is not an entity, so that
source has `heroAttached` true and a null `target`, and it is always global.
Exactly one of a non-null `target` and a true `heroAttached` holds. Position is derived from the target.
C's `LSF_SHOW`, `LSF_NEEDS_FIXUP`, and `LSF_IS_PROBLEMATIC` bits are transient
vision/save-loader state and MUST NOT appear on the wire. Camera flashes exist
only inside a display operation and are excluded by the checkpoint boundary.
The source's owning part follows the target's ownership closure.

### 9.5 `Timer`

Required fields: `id`, `deadline` (absolute game move), `kind`
(enum:timer-kind), `action` (enum:timer-action), `target`, and `extensions`.
For `kind: object`, `target` is exactly one typed object ref. For `kind: level`,
`target` is exactly `{level: level-id, position: coord}`; in NetHack 5.0 (`timeout.c:2418`, `melt ice`), C packs the square into `timer.arg` as `(x << 16) | y`, decoding to `position: [(arg >>> 16) & 0xffff, arg & 0xffff]`. The NetHack 5.0
registry rejects `global` and `monster` timer kinds because no timer action in
that ruleset can create them. It also maps every action to its one permitted
kind. C's `needs_fixup` is save-loader state, not game state. Local/global save
ranges and inactive-level catch-up behavior are ruleset algorithms derived from
the target owner and the absolute deadline; they are not per-timer fields.
Timer execution order is the scheduler's ordered `timerQueue`, never map-member
order or `(deadline,id)`. As §10.3 specifies, that queue is a portable sequence
of observable owner batches rather than a claim that every simultaneously
inactive level once occupied one live upstream queue. Within each batch, the
stored order is exact and MUST NOT be reconstructed by sorting.

### 9.6 `LongWorm`

Required fields: `id`, `monster` reference, `segments`, and `nextGrowthMove`.
`segments` is the exact C-semantic tail-to-head-helper sequence, including the
final non-rendered helper segment at the monster head. It is never a set and is
never reduced to visible body cells. `nextGrowthMove` is the absolute move in
the ruleset's worm growth schedule; zero has its upstream sentinel meaning
"choose the first growth deadline on the next eligible move." A worm record is
present exactly when its monster has a tail identity. This is sufficient to
reconstruct tail occupancy and the next growth decision without RNG.

### 9.7 `Region`

For the NetHack 5.0 ruleset every reachable persistent region is a gas cloud,
so `Region` is a closed record rather than a bag of callback slots. Required
fields are `id`, `kind` (exactly `gas cloud`), `rectangles` (non-empty ordered
array of inclusive `Rectangle` records), `attachment`, `enterMessage`,
`leaveMessage`, `expirationMove`, `heroInside`, `blamedOnHero`,
`monstersInside`, `visible`, `displaySymbol`, `damage`, and `extensions`.
`monsterRosterCapacity` is a defaultable nullable non-negative integer, at
least the `monstersInside` length. Always write the number: on the current
level the region's `max_monst` (grows by `MONST_INC`, `region.c:174-183`), on
every other level its `n_monst` (`region.c:873`). Null is valid but never
matches.

`attachment` is a closed union: `{kind:"none"}`, `{kind:"hero"}`, or
`{kind:"monster", monster: ref:monster}`. `enterMessage` and `leaveMessage`
are nullable strings. `expirationMove` is a nullable absolute game move; `null`
means forever. This is the portable form of C's remaining `ttl` plus the move
at which an inactive level was encoded: write the level's last active move
(for the current level, the current `moves`) plus the stored `ttl`, with no
further adjustment, and write `null` for `ttl === -1` (`region.c:108`). `monstersInside` preserves its array
order as plain `monster:<m_id>` ID strings (never `{ "$ref": ... }` objects). `displaySymbol` is enum:map-symbol and, for this ruleset, MUST be `"poison cloud"`
when `damage > 0` and `"cloud"` when `damage === 0`; `damage` is a non-negative integer and determines the gas
cloud's inside/expiry behavior. The bounding box is derived from `rectangles`.
Specifically, its low coordinates are the minima and its high coordinates are
the maxima across every rectangle. Runtime rectangle count is the array length;
Runtime monster-roster count is the `monstersInside` length. Under continuous
restore, `monsterRosterCapacity` preserves the separately observable upstream
accounting capacity used by `#stats`; under C-load, the reader compacts it to
the live count as `rest_regions()` does. These derivations consume no RNG.

The ruleset fixes the gas-cloud inside and expiry algorithms. Its unused
enter/leave permission callbacks and function-table indexes have no wire form.
C's `REG_HERO_INSIDE` and `REG_NOT_HEROS` map to `heroInside = !!(flags & REG_HERO_INSIDE)` and inverted **`blamedOnHero = !(flags & REG_NOT_HEROS)`** (bit clear -> `true`, bit set -> `false`). Allocation pointers remain omitted. The two capacity fields are
portable only because NetHack exposes their accounted byte totals through the
player-visible `#stats` command; they never expose addresses or allocator data.

### 9.8 `CemeteryEntry` and `ShopDamage`

`CemeteryEntry` has REQUIRED `who`, `deathReason`, `deathDatetime`, `position`,
and `known`: upstream `who`, `how`, `when`, `(frpx, frpy)` and `bonesknown`.
`deathDatetime` is upstream's raw 14-digit `YYYYMMDDhhmmss` string, not
reformatted. Array order is newest victim first. This is the semantic form of
NetHack's level `bonesinfo` chain.

`TerrainFlagState` is the implementation-independent scalar projection of a
cell's terrain plus the five saved NetHack `rm.flags` bits. Its REQUIRED
`terrain` selects which of these defaultable semantic fields may be non-neutral:
`wallMode`, `wallNonDiggable`, `wallNonPassable`, `doorState`, `doorTrapped`,
`terrainTransitionResidue`, `drawbridgeDirection`, `drawbridgeSubstrate`,
`sinkLootedPudding`, `sinkLootedDishwasher`, `sinkLootedRing`, `treeLooted`,
`treeSwarmReleased`, `throneLooted`, `fountainLooted`, `fountainWarned`,
`ladderDirection`, `iceOrigin`, `graveEmpty`, `altarAlignment`, `altarShrine`,
and `altarSanctum`. Their types, defaults, and terrain applicability are exactly
those of the same-named `MapColumns` fields. Non-applicable fields MUST be
neutral. It intentionally excludes facts stored outside `rm.flags`, including
`orientation`, `fountainBlessed`, `graveDisturbed`, `digDownAllowed`, and
`arborealSecretDoor`.

NetHack 5.0 stores all of these terrain-dependent facts in one five-bit ruleset
state word. A saver MUST project the bits named by the current terrain into the
semantic fields and place every remaining set bit in
`terrainTransitionResidue`. A loader MUST combine the semantic fields and the
residue into that one ruleset value before adapting it to its own storage. For
example, a `room` with residue `8` is valid: an earlier terrain state left bit
8 set, and a later ruleset operation can observe it after another type change.
Residue is not an escape hatch for a raw C member or a port-private field; it is
the implementation-independent representation of state which the selected
ruleset deliberately retains while its current discriminator gives that state
no active name. A non-zero residue which overlaps a currently named semantic
bit is invalid because it would create two authorities.

For NetHack 5.0 the named masks are: all five bits for walls, doors, secret
doors, drawbridges, and altars; bits 8 and 16 for stone and iron bars; bits 1,
2, 8, and 16 for trees; bits 1, 2, and 4 for sinks (`0x07`); bits 1 and 2 for fountains
and ladders; bits 8 and 16 for ice; and bit 1 for thrones and graves. Other
terrains have no named flag bits in `TerrainFlagState`; any retained bits use
`terrainTransitionResidue`. Stair-cell bits remain residue here and MUST be
restored from the map without being overwritten from a colocated `Stairway`
record. In ordinary state they agree with that record's direction; the two
authorities can legitimately differ after wizard terrain replacement.

`ShopDamage` has expanded fields `createdMove`, `repairCost`, `position`, and
`originalTerrain` (`TerrainFlagState`). This preserves the complete saved
terrain-and-flags value without a raw layout-dependent mask. Array order is the
pending-repair chain order. The record is not reconstructed from current
terrain: it controls future shopkeeper repair. `VaultGuardExtra.fakeCorridor`
uses the same record because upstream saves exactly a position, terrain, and
the same five flag bits for each corridor cell.

### 9.9 `HeroTrack`

`HeroTrack` has REQUIRED `capacity`, `count`, `nextIndex`, and `slots`.
`capacity` is selected by the ruleset (`100` upstream); `slots` has exactly
`capacity` coordinates, including canonical zero coordinates in unused slots.
This preserves the circular buffer without assuming a port's array layout.

### 9.10 `WaterLevelState`

Required fields are `kind` (`water bubbles` or `air clouds`), `bounds`,
`bubbles`, and `order`. The OPTIONAL `heroSteeringBubble` is a bubble ID and
defaults to null. `bounds` is an inclusive
`Rectangle`: the cells a bubble may occupy, which bubble movement bounces off
(upstream's `gbxmin`..`gbxmax` and `gbymin`..`gbymax`, that is `xmin + 1`
through `xmax - 1` and `ymin + 1` through `ymax - 1` of the file-static
`xmin`, `xmax`, `ymin`, `ymax` that `setup_waterlevel()` sets). In NetHack 5.0
on an 80x21 map it is `{lowX:4, highX:77, lowY:2, highY:19}`; a C writer adds 1
to `xmin`/`ymin` and subtracts 1 from `xmax`/`ymax`, and a C reader does the
reverse. Each bubble registry entry has REQUIRED `id`, `origin`, `velocity`,
`width`, `height`, `rows`, and `extensions`. `velocity` has integer `dx` and
`dy`, each in -1..1. `rows` has exactly `height` non-negative integers; bit x of
row y is one exactly when local cell `(x,y)` belongs to the bubble, and bits at
indices greater than or equal to `width` MUST be zero. Width and height are
positive and no greater than the ruleset maxima (8 and 4 in NetHack 5.0).
`order` contains every bubble ID exactly once in the forward linked-list order.
When non-null, `heroSteeringBubble` MUST name an entry in `bubbles`, and is
permitted only when `kind` is `water bubbles`. It identifies the Water-plane
bubble whose velocity the next successful hero movement may steer. It is not a
general entity reference and cannot name a bubble in another level document.
Although upstream calls the corresponding file-static pointer `hero_bubble`,
it is not always derivable from the final hero coordinate: overlapping bubbles
collect in one traversal direction and move/replace in the opposite direction,
so the bubble selected during collection need not be the one which finally
places the hero. Losing the identity can suppress the next `rn2(2)` call and
therefore changes both gameplay and the core RNG sequence.

The direction from which the next `movebubbles` collection pass starts is the
single game-global `DungeonState.planeBubbleTraversal` fact, not a property of
one level. Upstream implements it as one function-static `up` bit shared by the
Planes of Air and Water, and its value survives ordinary level transitions.

At a top-level command checkpoint every bubble's transient carried-content
list is empty: objects, monsters, the hero, and traps have already been placed
back into their authoritative registries. A producer MUST NOT checkpoint during
the internal collect/move/replace phase. Bubble linked-list pointers, transient
contents, and cached end pointers are derived or transient and are not stored.
Continuous restore MUST preserve `heroSteeringBubble`. An explicit historical
C-load resets it to null because upstream `save_bubbles()` omits the
file-static pointer; the next ordinary `movebubbles()` pass can establish a new
one. Inactive Plane levels use null because no hero movement can steer one of
their bubbles, and level re-entry runs the ordinary bubble pass before the next
legal top-level checkpoint.

### 9.11 `SpecialLevelState`

Required fields are `kind` and `data`. For upstream NetHack 5.0.0, `kind` is
exactly `none` and `data` is exactly an empty object. Its special-level Lua files
are generation programs; they leave their results in ordinary map, room, entity,
dungeon, and water-level facts and have no level-local persistent VM variables.
A later ruleset which introduces a persistent special-level variable must add a
closed arm and migration before using it. `data` is never an arbitrary
serialization of a Lua VM or JavaScript object.

Every persistent script variable receives exactly one semantic owner. Variables
whose lifetime and meaning are confined to this level are stored here, even when
the producing port keeps them in a process-global VM. This record may refer to
entities in its own level and to stable level IDs, but MUST NOT contain a live
entity ref into another inactive level. Truly game-global variables belong in
global `ScriptState`.

## 10. Global collections and scheduler

### 10.1 `GlobalEntities`

Required maps: `monsters`, `objects`, `timers`, and `lightSources`. Global
monster/object registries contain only global/transit ownership closures; current
level entities remain in the current level part. While a tutorial suspension is
active, its sequestered inventory closure is also global; its top-level objects
use `placement.kind:free` and are ordered only by
`TutorialSuspension.hero.inventory`.

### 10.2 `GlobalOrdering`

Required ordered arrays: `migratingMonsters`, `migratingObjects`, `billObjects`,
`followersInTransit`, and `lightSources`. `lightSources` contains scoped refs to
every level-owned and global light record. It preserves the active/global
upstream processing batch first, then each inactive level's exact local batch in
ascending numeric ledger order of the inactive levels (not the string order
of `manifest.levels`). Inactive levels never coexist in the upstream light list,
so no unobservable cross-level interleaving is invented.
`billObjects` contains global Object IDs whose `shop-bill` placement points to
their level-owned shopkeeper. It likewise preserves the current level's exact
native batch first, followed by each inactive level's exact saved batch in
ascending numeric ledger order of the inactive levels (not the string order
of `manifest.levels`). A reader partitions those batches back into the current
or inactive native level by the referenced shopkeeper's owning part; it MUST
reject a bill object whose shopkeeper is absent, is not a shopkeeper, or does
not belong to an encoded level. The concatenation records no cross-level
interleaving because upstream exposes only the current level's bill-object
chain at run time.
Hero inventory order has exactly one authoritative home in `Hero.inventory`; it
is not duplicated here.

### 10.3 `Scheduler`

Required fields: `timerQueue` (ordered timer IDs) and `extensions`.
`IdentityState.nextTimer` is the single authoritative allocation counter.
`timerQueue` contains every timer exactly once, including timers
whose target belongs to an encoded level. It preserves the active/global queue
batch first, followed by each inactive level's exact saved timer batch in
ascending numeric ledger order of the inactive levels (not the string order
of `manifest.levels`). A reader restores the selected batch with the ruleset's
normal insertion semantics; relative order between two simultaneously inactive
levels is not observable and is not claimed to have existed upstream.

### 10.4 Authority and consistency matrix

The following rules are normative, not implementation suggestions:

| Fact | Authority | Required relationship to other fields |
|---|---|---|
| Game-family identity | `IdentityState.gameId` | `Manifest.gameId` is a routing copy and MUST equal it. |
| Current level | `Hero.level` | `Manifest.currentLevel` is a routing copy and MUST equal it. |
| Object ownership | `Object.placement` | A placement with an active ownership index occurs exactly once in its matching array. Free and deleted objects have no active ownership index. Suspended tutorial inventory separately orders its sequestered free objects. |
| Level monster ownership and processing order | `Monster.placement` plus `LevelOrdering.monsters` | Every top-level level-owned monster occurs exactly once in the processing sequence, including `limbo`, `detached`, and `deleted` nodes. Only eligible `floor` members enter the derived occupancy index. |
| Hero inventory order | `Hero.inventory` | Contains exactly the objects placed in `hero-inventory`. |
| Monster inventory order | `Monster.inventory` | Contains exactly the objects placed with that monster. |
| Container contents order | `Object.contents` | Contains exactly the objects placed in that container. |
| Floor ownership-chain order | `LevelOrdering.floorObjects` | Contains every floor object once; per-cell `piles` is a separate authoritative secondary order. |
| Equipment slots | `HeroEquipment` and `Monster.wielded` | Referenced objects must have compatible ownership and worn state. |
| Per-object worn state | `Object.wornMask` | Independently observable and essential; MUST agree with equipment slots and ruleset slot exclusivity. |
| Monk body-armor penalty | `PlayerIdentity.role` plus `HeroEquipment.armor` | An implementation cache such as NetHack's `iflags.tux_penalty` MUST be derived after role and equipment restoration; it is not an independent wire fact. |
| Priest Light-spell school | `PlayerIdentity.role` | NetHack's `role_init()` makes the Light spell a clerical spell for a Priest (`objects[SPE_LIGHT].oc_skill`, role.c); a reader MUST derive this from the role. It is not an independent wire fact. |
| Monster aggregate worn state | `Monster.wornMask` | Independently observable armor/accessory aggregate; MUST equal the ruleset-defined aggregation of carried objects' non-weapon worn masks. The separately referenced wielded object carries its own primary-weapon bit. `gearRecheckPending` is separate and is never part of this aggregate. |
| Timer existence and order | `GlobalEntities.timers` plus `Scheduler.timerQueue` | Queue contains every timer exactly once. |
| Attached-timer count | `Object.timersAttached` | Independently read ruleset cache; MUST equal the count of timer records targeting the object. |
| Light existence and order | owning `lightSources` registry, `LevelOrdering.lightSources`, and `GlobalOrdering.lightSources` | Each level order contains its local lights exactly once. The global directory contains every local or global light exactly once, preserves every observable per-owner batch, and its projection for each level MUST equal that level's local order. |
| Plane bubble traversal direction | `DungeonState.planeBubbleTraversal` | One global bit governs both Air clouds and Water bubbles; no level document duplicates it. |

The immutable ruleset registry makes the two worn-mask invariants executable.
`bitsets.objectWornMask.flags` assigns every permitted numeric bit a semantic
name; `heroEquipmentSlots` and `punishmentSlots` map reference fields to those
names; and `monsterAggregateFlags` names the carried armor/accessory bits whose
union is `Monster.wornMask`. A monster weapon's `W_WEP`-equivalent object bit is
validated against `Monster.wielded` but is not part of that aggregate, matching
upstream's separation of `MON_WEP(mon)` from `mon->misc_worn_check`. Values
remain canonical `int64` strings on the wire. A
reader MUST reject an unknown bit, a slot whose referenced object lacks its
required bits, any competing object claiming that slot, or a monster aggregate
which differs from the declared union. `skin` requires both `body armor` and
`embedded skin`, which distinguishes it from ordinary armor despite their
shared body-armor bit. Artifact carried/invoked bits are independent semantic
flags and do not invent equipment slots.

Upstream also overloads `monster.misc_worn_check` with `I_SPECIAL` to request a
deferred call to its monster-equipment reassessment path. That bit is not worn
equipment and need not correspond to an inventory object. A 5.0 adapter maps it
only to `gearRecheckPending`; it MUST NOT include it in `wornMask`.

For every other duplicated source field, the source-to-wire coverage matrix must
either add a row here, name one deterministic reconstruction, or demonstrate
that the apparent duplicate represents a different semantic fact. No released
registry may leave authority implicit.

## 11. Dungeon, knowledge, progress, and overlays

These records are closed and REQUIRED even when their arrays are empty.

### 11.1 `DungeonState`

Fields: `dungeons`, `branches`, `branchOrder`, `specialLevels`, `specialLevelOrder`, `generatedLevels`,
`mainDungeon`, `minesDungeon`, `questDungeon`,
`sokobanDungeon`, `tutorialDungeon`, `towerDungeon`, `levelAnchors`,
`planeBubbleTraversal` (enum:bubble-traversal), and OPTIONAL nullable
`invocationPosition` (coordinate, default null).

`invocationPosition` is the center of the future Invocation transformation on
the ruleset-defined Invocation level. Null means that no vibrating-square
position has been selected. NetHack's native `{0,0}` sentinel maps to null;
the sentinel is not a map coordinate in the interchange format. Both
continuous restore and historical C-load retain a non-null value because
upstream `save_dungeon()` explicitly saves it. Early schema-1 input defaults
to null.

`planeBubbleTraversal` is the authoritative direction (`forward` when
`plane_bubble_up` is true, `reverse` when false) from which the next Plane
bubble/cloud collection pass starts. Because C's `movebubbles()`
(`mkmaze.c:1546`) initializes `up = FALSE`, **every fresh game starts with
`"reverse"`** (not `"forward"`). It is global
even while the hero is between the Air and Water planes and neither current
level uses bubbles. A producer MUST NOT copy it into each `WaterLevelState`.
An upstream-compatible save-and-quit loader deliberately resets it to the
fresh-process static default; an ordinary continuous Livesnap restore preserves
the wire value.

The current and previous levels have one authoritative home in `Hero.level` and
`Hero.previousLevel`; the manifest's `currentLevel` is a routing summary and
MUST equal `Hero.level`.

Each `Dungeon` map key is its ruleset dungeon key; no second dungeon ID is
stored. Each `Dungeon` record has REQUIRED `displayName`, `prototype`, `bonesKey`
(empty string `""` when C's `boneid` is `0`/`'\0'`, never `null`),
`fillLevel`, `themedRooms`, `entryLevelNumber`, `reachedLevelNumber`,
`levelCount`, `ledgerStart`, `depthStart`, `alignment` (decoded via
`Amask2align()` from C's bitmask `flags.align`: `AM_NONE = 0 -> "unaligned"`,
`AM_CHAOTIC = 1 -> "chaotic"`, `AM_NEUTRAL = 2 -> "neutral"`,
`AM_LAWFUL = 4 -> "lawful"` — NOT `aligntyp`), `hellish`, `mazeLike`, `rogueLike`, and
`unconnected`. `themedRooms` is mutable: it becomes empty once the ruleset has
consumed that one-time themed-room source, so it cannot be reconstructed from
the static ruleset. Each `Dungeon` also has defaultable
`themedRoomsAlignmentOrder` (default null). The first ordinary level made in a
dungeon whose `themedRooms` names a themed-room script loads that script once
for the rest of the game (upstream `makerooms()`, `mklev.c:373-390`, keeps its
Lua state in `gl.luathemes[dnum]`); loading it runs the ruleset's helper
library, whose `shuffle(align)` (`nhlib.lua:24-25`) draws `rn2(3)` and
`rn2(2)` from the core PRNG, and themed rooms made later read the shuffled
order. `themedRoomsAlignmentOrder` is null while the script is not loaded, and
once it is, the three alignments `lawful`, `neutral` and `chaotic` in the
shuffled order (`nhlib.lua`'s `law`, `neutral`, `chaos`). A reader leaves a
null dungeon's script unloaded, so its next ordinary level loads it and draws
the shuffle, and makes later themed rooms of a loaded dungeon read the
recorded order without drawing. Continuous restore retains the value.
Explicit historical C-load compatibility resets it to null, because upstream
`dorecover()` frees the themed-room states (`save.c:1121`). `reachedLevelNumber` is the farthest level number reached
from that dungeon's entry and remains `0` for an unvisited dungeon; it is
required for level teleportation and dungeon-progress behavior. Each `Branch`
has REQUIRED `id`, `endpointA`, `endpointB`,
`type`, and `endOrientation`. A branch endpoint is exactly
`{kind:"level",level,position}` with nullable `position` (always `null` in
NetHack 5.0.0 since `struct branch` stores no coordinates), or
`{kind:"unplaced"}`. The latter preserves a ruleset branch whose entrance has
not yet been attached to a generated level, such as the initial Fort Ludios
portal; an implementation's placeholder dungeon number or unused candidate
depth is not serialized. Each `SpecialLevelAssignment` has REQUIRED `key`,
`level`, `bonesKey` (`""` when absent, never `null`), `variantCount`,
`alignment` (via `Amask2align(flags.align)`), and `flags`.
`branchOrder` is the authoritative dungeon branch-link chain. It MUST contain
every key of `branches` exactly once, in forward processing/display order;
JSON object-member order in `branches` is never semantic.
`specialLevelOrder` is the authoritative special-level processing chain. It
MUST contain every key of `specialLevels` exactly once, in forward chain order;
JSON object-member order in `specialLevels` is never semantic.
`variantCount` is the number of interchangeable prototypes from which the
ruleset will choose when that already-assigned level is generated; it is not
the pre-assignment percentage chance from the dungeon-definition input. It is
`rndlevs`, the level's `nlevels` in `dungeon.lua` (`dungeon.c:845`, `:861`),
or 0 when the level has no variants (module levels included).

Each `GeneratedLevel` has REQUIRED `level`, `address`, `visited`, `partExists`,
and `annotation`. There is one record for each level that has a level part, a
`mapseen` record, or the `level_info` `VISITED` bit. `visited` is that
`VISITED` bit (not "has a `mapseen` record"), and `annotation` is
`mapseen.custom`, `null` when unset. `partExists` is a semantic retention fact and must agree with
the manifest; it is not a host filename. `levelAnchors` is a closed record whose
REQUIRED nullable level IDs are `oracle`, `medusa`, `castle`, `valley`,
`sanctum`, `waterPlane`, `firePlane`, `airPlane`, `earthPlane`, `astralPlane`,
`questHome`, `questLocate`, `questGoal`, `minesEnd`, `sokobanEnd`, `asmodeus`,
`baalzebub`, `bigRoom`, `fakeWizardPortal`, `juiblex`, `knox`, `orcus`,
`rogueLevel`, `wizardTower1`, `wizardTower2`, and `wizardTower3`. This list is
closed for Livesnap 1; it contains no `vladTower` shorthand.

`SpecialLevelAssignment.flags` expands to the five defaultable booleans `town`,
`hellish`, `mazeLike`, `rogueLike`, and `unconnected`. These are semantic
properties of the assignment, not an implementation bit mask.

### 11.2 `KnowledgeState`

Required fields are `objectDiscoveries` (ordered ruleset object keys matching
upstream's `disco[]` array with empty slots skipped, `o_init.c:472`: grouped by
object class in ruleset `bases[oc_class]` class order, preserving discovery
order **only within each object class**, not global chronological order across
classes),
`objectTypeKnowledge`, `levelOverview`, `eggKnowledge`, and `extensions`.

`objectTypeKnowledge` contains one entry for every ruleset object key
(including every enabled module's added object types, section 4.1). Each
entry has REQUIRED `nameKnown`, `encountered` (`objects[otyp].oc_encountered`:
starts `false` for base ruleset types — `true` for module-added types — and
becomes `true` when an object of that type is observed or
discovered), nullable `userName`, and nullable `int64` decimal-string bounds
`sellPriceMinimumSeen`, `sellPriceMaximumSeen`, `buyPriceMinimumSeen`, and
`buyPriceMaximumSeen`. Each price bound pair is either both `null` or both
present (C's unseen reversed sentinel where minimum > maximum, e.g. `0UL - 1UL`
vs `0` in `shk.c:461`, MUST be written `null, null`),
and present minimum is no greater than maximum. These are player-knowledge facts
corresponding to the mutable discovery/name/price-observation portion of the
reference object definition; appearance assignment itself lives only in
`StaticOverlays.objectDefinitions`.
`eggKnowledge` maps monster keys to a boolean saying whether that species' egg
is recognized. An absent key means `false` (the schema default), so a writer
MAY omit unrecognized species: a writer may emit only the recognized species or
every species. Both forms denote the same state and compare equal semantically.

`levelOverview` is a map keyed by level ID. Each `LevelMemory` has REQUIRED
`level`, `features`, `flags`, `customName`, `rooms`, and `finalRestingPlaces`,
plus OPTIONAL nullable `knownBranch`, default null. A non-null `knownBranch` is
the stable branch ID from authoritative `DungeonState.branches`; it records the
player's knowledge that the branch has been traversed forward without copying
the branch's type, orientation, or destination. Its endpoint A MUST be the
`LevelMemory.level`. The map key MUST equal `LevelMemory.level`.
`features` has bounded counts `fountains`, `sinks`, `altars`, `thrones`,
`graves`, `trees`, `water`, `lava`, `ice`, `shops`, and `temples`, plus nullable
`altarAlignment` (from C's `mapseen_feat.msalign`: `MSA_NONE = 0` maps to
`null`, never `"unaligned"`; `MSA_CHAOTIC`/`MSA_NEUTRAL`/`MSA_LAWFUL` decode
to `"chaotic"`/`"neutral"`/`"lawful"`) and nullable `shopType`. `shopType` is null when no shop or
shops of several kinds were seen, `untended` when the shop seen has no
shopkeeper tending it (upstream stores this as one below its first shop room
type), and otherwise the shop's room type. `flags` has REQUIRED booleans
`notReachable`, `forgotten`, `knownBones`, `oracle`, `sokobanSolved`, `bigRoom`,
`castle`, `castleTuneKnown`, `valley`, `sanctum`, `ludios`, `rogueLevel`,
`questSummons`, `questing`, and `vibratingSquare`. Writers MUST omit
`rooms` entries where `!seen && !untended` and sort retained entries in
ascending numeric `roomNumberIndex` order (note C's `msrooms[]` index is
already an unbiased 0-based `roomNumberIndex`, with no `- ROOMOFFSET`
subtraction). Each room memory has REQUIRED
nullable `room`, `seen`, and `untended`. For NetHack 5.0, a non-null `room` is
the stable room-slot ID `room:<roomNumberIndex>`. It preserves the numeric slot,
not the position of that ID in `roomOrder`: main-room slots are commonly 0
through 39 while subroom slots commonly begin at 41. The slot token remains
valid when no current `Room` record occupies it, just like the historical room
membership tokens described in section 5.1. Only `msrooms` slots with `seen` or `untended` set are
written, in ascending slot order. A NetHack 5.0 writer MUST emit the
slot token whenever it has an `msrooms` entry; null is retained only for
interchange with rulesets which have room memory but no stable slot identity.
Room type and name remain authoritative in the level and are not duplicated
here.
`finalRestingPlaces` is an ordered array of `CemeteryEntry` (falling back
to the corresponding level part's `entities.cemetery` when C's
`mapseen.final_resting_place` is absent). Artifact discovery
is not duplicated here; it is the ordered
`ProgressState.artifactDiscoveryOrder`.

### 11.3 `ProgressState`

Required fields are `quest`, `artifacts`, `artifactDiscoveryOrder`,
`monsterVitality`, `remainingOracles`, `castleTune`, `immediateKiller`,
`delayedKillers`, and
`extensions`. Hero achievements, conduct, and `u_event` flags have one
authoritative home in the Hero record; wish history has one authoritative home
in `HistoryState`.

`QuestState` has REQUIRED `firstHomeReached`, `metLeader`, `readinessRejections`, `leaderAngry`,
`questAssigned`, `leaderKilled`, `firstLocateReached`, `metIntermediary`,
`finalQuestAssigned`, `goalVisits`, `metNemesis`, `nemesisKilled`,
`fightingNemesis`, `cheatingDetected`, `touchedArtifact`, `offeredArtifact`,
`receivedThanks`, `leaderGender`, `nemesisGender`, `deityGender`,
`leaderDead`, and nullable `leader` (`historical-id:monster`, which need not
resolve if the leader is dead).

`artifacts` contains one `ArtifactState` per ruleset artifact key. Each state has
REQUIRED booleans `exists`, `found`, `gift`, `wish`, `named`, `viaDip`,
`levelDefined`, `bones`, and `randomlyGenerated`. `artifactDiscoveryOrder` is
the exact ordered sequence of discovered artifact keys.

`monsterVitality` contains one entry for every ruleset monster key with REQUIRED
`born`, `died`, `genocided`, `extinct`, `seenClose`, and `photographed` facts.
`remainingOracles` is the ordered sequence of semantic oracle keys which may
still be delivered; file offsets are forbidden. For NetHack 5.0.0 the keys are
`scornful oracle` for the reserved first entry and `oracle 1` through
`oracle 20` for the ordinary entries. Each entry keeps its original key, and
the list is upstream's `oracle_loc[0 .. oracle_cnt)` in current array order:
upstream removes a delivered entry by moving the last entry into its slot
(`rumors.c:669`), so the order changes after consultations. The list is
empty (`[]`) until the oracle file is first loaded (or when `oracle_flg < 0`).
`castleTune` is the exact
five-character tune or the empty string. `immediateKiller` is nullable and
defaults to null; a non-null `ImmediateKiller` has REQUIRED `format`
(`"killed by an"` for `KILLED_BY_AN`, `"killed by"` for `KILLED_BY`, or
`"no prefix"` for `NO_KILLER_PREFIX`) and `name`, and it is `null` exactly
when upstream `killer.name` is empty (`""`).
`delayedKillers` is upstream's `killer.next` chain from the head, so the
newest entry comes first (`end.c:1716`). It is the live immediate death attribution retained after nonfatal
damage and consulted when a later death supplies no more specific cause.
Each ordered `DelayedKiller` has
REQUIRED `property`, `format` (same three values), and `name`.

### 11.4 `StaticOverlays`

Required fields are `fruits`, `objectDefinitions`, `appearanceDefinitions`, and
`extensions`. `fruits` is
an ordered array of `FruitDefinition`, each with REQUIRED stable `id` and `name`;
IDs can therefore be used by objects and `CommandContextState.currentFruit`
without depending on a port's linked-list or array index.

`objectDefinitions` is a complete map with one `ObjectDefinitionOverlay` for
every ruleset object key, including objects whose current values equal the
static defaults. Each overlay has these REQUIRED fields:

| Field | Type | Meaning |
|---|---|---|
| `unidentifiedDescription` | string, nullable | Current unlocalized appearance phrase; null for an object with no unidentified description. |
| `color` | enum:color | Current appearance color. |
| `material` | enum:material | Current gameplay material. |
| `tough` | bool | Current toughness fact shuffled with applicable appearances. |
| `generationProbability` | int | Current class-relative generation weight, including depth-adjusted gem probabilities. |
| `directionBehavior` | enum:object-direction | Current direction or weapon-strike behavior, including randomized wand behavior. |
| `descriptionSource` | enum:object-key or enum:object-appearance, nullable | The entry whose appearance phrase this entry currently renders with; null when it uses its own. |

`appearanceDefinitions` is a complete map with one `AppearanceDefinitionOverlay`
for every ruleset object-appearance key. Appearance keys name the slots in the
same object table which carry no object name of their own -- the randomized
scroll labels and the unassigned wand appearances. They are a separate map
because they are a separate ruleset enum, not because they are a separate table:
together the two maps cover that table exactly, with no slot in both and none in
neither. An overlay has the same REQUIRED `unidentifiedDescription`, `color`,
`material`, `tough`, and `descriptionSource` fields as an
`ObjectDefinitionOverlay`, and omits `generationProbability` and
`directionBehavior`, which an appearance slot does not carry.

Both maps are REQUIRED because the appearance permutation runs across the whole
object table at once: a single exchange routinely pairs a named object with an
appearance-only slot. A file which records one side of an exchange and leaves
the other to be re-derived does not describe a weaker permutation, it describes
no permutation at all -- two entries may claim one appearance and a third none.
A reader MUST therefore treat a file which omits `appearanceDefinitions` as
carrying no appearance permutation for those slots, rather than as a file whose
permutation happens to be the initialized one.

This is the complete portable projection of upstream mutable object-definition
state which can differ after initialization or during play. The static registry
supplies actual names and all immutable combat/nutrition/cost fields. Object
table positions are adapter details; where upstream redirects one entry's
appearance to another entry's (C `oc_descr_idx`, which the gem-appearance
randomization repoints) the redirection is semantic and travels as
`descriptionSource`, naming its target by key. A future
upstream release which makes another static-table member mutable adds a named
semantic overlay field through its forward ruleset migration.

Upstream `oc_dir` is interpreted by object class rather than copied as a
number. For wands and spellbooks, zero maps to `not applicable`, while `NODIR`,
`IMMEDIATE`, and `RAY` map to `non-directional`, `immediate`, and `ray`.
`NODIR` is not neutral: it changes charge generation for applicable wands.
For weapons, weapon-like tools, iron balls, and chains, the
`PIERCE | SLASH | WHACK` mask maps to `piercing`, `slashing`, and `whacking`,
joined in that order with `and`; zero maps to `none`. These twelve enum values
cover every combination, including the currently unused
`slashing and whacking` and `piercing, slashing, and whacking`, so no C bitmask
or class-dependent ambiguity reaches the wire. Semantic validation MUST reject
a direction value outside the subset selected by that object's ruleset class;
all other object classes permit only `none`. The legacy spelling `none` remains
accepted for a wand or spellbook solely so an early Livesnap v1 file can be
migrated using the ruleset-initialized definition to distinguish zero from
`NODIR`.

User-assigned object type names and discovery state have one home in
`KnowledgeState.objectTypeKnowledge`. Static combat statistics, callbacks,
object-class base indexes, and compiled tables are selected by `ruleset` and
absent.

### 11.5 `ScriptState`

Required fields are `kind` and `data`. For upstream NetHack 5.0.0, `kind` is
exactly `upstream-5.0.0` and `data` is a `record:UpstreamScriptState` containing
one REQUIRED field, `callbacks`, and two defaultable fields,
`tutorialTransitionAvailable` (boolean, default `true`) and
`questTextLoaded` (boolean, default `false`). `callbacks` is a
closed record with four REQUIRED ordered-set arrays:

| Field | Registered handler enum |
|---|---|
| `commandBefore` | enum:command-before-handler |
| `levelEnter` | enum:level-enter-handler |
| `levelLeave` | enum:level-leave-handler |
| `endTurn` | enum:end-turn-handler |

The only registered 5.0.0 values are respectively `tutorial command filter`,
`tutorial enter`, `tutorial leave`, and `tutorial turn`. Each array is empty or
contains its one registered value. This is the complete semantic projection of
the saved `nh_lua_variables` callback tables; the Lua source function names,
hash-table buckets, serializer text, and `nhcb_counts` cache are not wire facts.
The count cache is reconstructed from these arrays. There are no other calls to
`nh.variable()` in the upstream 5.0.0 ruleset.

`tutorialTransitionAvailable` records whether the one-shot core tutorial entry
and exit hooks remain callable. The two native gates always change together:
they start `true`, become `false` after leaving the tutorial, and are reset to
`true` by a traditional C load. A continuous reader restores the recorded
value; a `c-load` reader performs the native reset. An omitted field denotes
`true`, preserving the meaning of v1 documents written before this projection
was added.

`questTextLoaded` records whether the cached quest-message script state has
already been initialized in the active process, performing its one-time startup
shuffle draws. A continuous reader restores the recorded boolean so those draws
are not repeated on resume; a `c-load` reader resets it to `false` to match a
fresh process. An omitted field denotes `false`.

In later rulesets, `kind` selects a closed registry arm and `data` contains only
named persistent Lua/script variables whose semantics are global to the game.
A writer cannot enumerate its VM globals, serialize closures, or place an
implementation object graph here. Every variable handled by upstream 5.0.0
`save_luadata()` has the named callback representation above. A later ruleset
must give each additional persistent variable a named field and an exact
scalar/reference/ordered-container type before publishing that ruleset. A port
without a scripting VM still imports and exports those semantic variables.

Persistent script state is partitioned by semantic ownership, not VM location.
A variable confined to one level is stored in that level's
`SpecialLevelState`; a truly global variable is stored here. A global script
record may hold a scoped ref to the current level or a transit entity when the
field registry explicitly permits it, but it cannot retain a live ref into an
inactive level. Cross-level relationships use level IDs, historical identities,
or a registered global semantic record.

### 11.6 `TutorialState` and `TutorialSuspension`

`TutorialState` has REQUIRED `hungerWarningCompleted` (boolean) and nullable
`suspension` (`TutorialSuspension`). The neutral state is
`{hungerWarningCompleted:false,suspension:null}` and is the default for the
`GlobalDocument.tutorial` field. The completion boolean is the semantic fact
that upstream 5.0.0 removed its one hunger-warning entry from the global
`tutorial_events` table. It remains global across both tutorial levels and
after tutorial exit; it is not level-local `SpecialLevelState` and is never a
Lua table dump. By global authority invariant, `suspension` MUST be non-null if
and only if the hero's current level belongs to `dungeon.tutorialDungeon`
(`contradictory-authority` otherwise).

`TutorialSuspension` exists exactly while the current hero is in the ruleset's
tutorial dungeon. It has these REQUIRED fields:

| Field | Type | Meaning |
|---|---|---|
| `moves` | int64 | Move counter to restore when tutorial play ends. |
| `hero` | record:Hero | The semantic hero state suspended by `nh.gamestate()`. |
| `objectDiscoveries` | array<enum:object-key> | Suspended discovery sequence in ruleset class order. |
| `monsterVitality` | map<record:MonsterVitality> | Suspended birth, death, genocide, extinction, sighting, and photograph state, with complete ruleset-key coverage. |
| `eggKnowledge` | map<boolean> | Suspended per-species egg recognition; an absent ruleset key means `false`. |

The suspended `Hero.inventory` names global objects whose `placement.kind` is
`free`, matching upstream's sequestered `gmst_invent` chain. They MUST be
disjoint from the active `Hero.inventory`; their contained-object closures use
ordinary containment ownership. Suspended equipment references MUST name those
objects and agree with their saved worn masks. A writer for the upstream C
representation reconstructs those equipment references from the saved worn
masks because `setnotworn()` clears the live slot pointers before C copies
`struct you`.

The reused `Hero` record has canonical neutral values for facts which
`nh.gamestate()` does not suspend: `travelTarget` is null,
`equipment.showBashingReminder` is false, and `polymorph.appearance` is `self`.
A reader reconstructs only the suspended hero/inventory/spell facts represented
by upstream's `gmst_ubak`, `gmst_invent`, and `gmst_spl_book`; those neutral
carrier fields do not overwrite the active command context or appearance.
The suspended hero's `level`, `position`, and `rooms` lists describe the level
the tutorial was entered from, which is inactive while the tutorial is played;
its room IDs are that level's room IDs (its manifest `roomOrder`), not the
tutorial level's.

On normal tutorial exit, the ruleset discards the tutorial inventory, restores
`moves`, `hero`, `objectDiscoveries`, `monsterVitality`, `eggKnowledge`, and the
suspended spell list, clears user-assigned object-type names as upstream does,
and consumes the suspension. This behavior is a ruleset operation after load,
not a format-specific degradation. Although upstream disables ordinary save
files inside the tutorial, continuous Livesnap checkpoints are legal there and
MUST preserve this record.

## 12. Command-boundary context and history

### 12.1 `CommandContextState`

This record is a semantic, closed decomposition of NetHack's saved context; it
is not a JavaScript command object. The following scalar fields are REQUIRED:

- `wizardCount`, `runMode`, `startingPet` (nullable historical monster identity),
  `startingPetSpecies` (nullable monster key), `currentFruit` (nullable fruit
  ID), `mysteriousForceCounter`, `randomizedEscapeIntroducer`, `warningLevel`,
  `nextAttributeCheckMove`, `nextClairvoyanceMove`, `lastSnickersneeMove`, and
  `lastStethoscopeMove`, plus `makeObjectTrapWarningCount`. These are upstream
  `context.no_of_wizards`, `context.mysteryforce`, `context.rndencode` and
  `context.warnlevel` for the counters, and `context.seer_turn` for
  `nextClairvoyanceMove`, written as an absolute move (not the relative value
  `savegamestate()` writes, `save.c:278`). `lastStethoscopeMove` is
  `context.stethoscope_seq`, a hero-action sequence number (`8 * moves + n`,
  see `heroSequence`), not a move number;
- `travel`, `firstTravelStep`, `forceFight`, `suppressPickup`, `madeAmulet`,
  `monstersMoving`, `heroMovesThisCycle`, `movementInProgress`,
  `objectBypassesPresent`, `doorOpenedThisMonsterTurn`, and `resumeWish`
  (`heroMovesThisCycle` is upstream's `context.move`; at a
  `top-level-command-boundary` it is always `true`, because `moveloop_core()`
  sets it (allmain.c:484) before `rhack()` reads the command key, and a
  resumed game's `moveloop_preamble()` resets it anyway (allmain.c:94).
  Writers emit `true` there and comparisons treat it as `true`); and
- `tipsShown`, a non-negative int64 bitset whose meanings and allowed mask are
  fixed by `ruleset.bitsets.tipsShown`; and
- `jingle`, a string of at most five ruleset characters.

For upstream NetHack 5.0, `tipsShown` has exactly four permitted flags, in bit
order: `skill enhancement` (`TIP_ENHANCE`, bit 0), `swimming` (`TIP_SWIM`, bit
1), `untrapping a monster` (`TIP_UNTRAP_MON`, bit 2), and `farlooking or
selecting a map location` (`TIP_GETPOS`, bit 3). Bits outside the registry's
allowed mask are invalid. The bitset is a compact wire representation, not a
required runtime layout: readers MUST reconstruct their native semantic
representation before gameplay resumes.

`IdentityState.nextEntity` is the single authoritative representation of C's
`context.ident`; it is not duplicated here or split by entity kind.

`startingPet` (`monster:<m_id>` historical identity, nullable) and
`startingPetSpecies` (`enum:monster-key`, nullable) record upstream
`context.startingpet_mid` and `context.startingpet_typ` (`NON_PM` mapped to
`null`), captured when the initial pet spawns during game launch (`makedog()`).
Because `startingPet` is a historical monster identity rather than a live-level
reference, both fields remain populated even if the starting pet later dies or
changes level; they are `null` only when no starting pet was created (for
example under `OPTIONS=pettype:none`). The
following nested records are
also REQUIRED, including their neutral values at a legal checkpoint:

- `digging` (`lastDigMove` is upstream `context.digging.lastdigtime` as an
  absolute move, not the relative value `savegamestate()` writes): `effort`,
  nullable `level`, `position`, `lastDigMove`, `down`,
  `chewing`, `warned`, and `quiet`; `level` is null whenever no generated
  level is remembered, both in the fully neutral state and after a digging
  target has been invalidated. Readers MUST reconstruct a native invalid-level
  representation and MUST NOT interpret null as the current level. In
  particular, upstream 5.0 uses both a zeroed `d_level` and `{ dnum: 0,
  dlevel: -1 }`; those are implementation sentinels for the same semantic null
  and are not wire-level dungeon addresses. The other digging fields remain
  independently authoritative when `level` is null;
- `lockAttempt` is null when the lock-operation context has no target and no
  elapsed turns. Otherwise it contains `usedTurns` in the inclusive range 0
  through 50, integer `successChance`, `magicKey`, a semantic `method`, a
  nullable live object reference `box`, and a nullable current-level
  coordinate `door`. A picking method names exactly one of `skeleton key`,
  `lock pick`, or `credit card`; a forcing method names `blade` or `blunt`.
  `blunt` is upstream's pick type 0, which upstream also leaves after an
  untrap attempt made with no tool; a later attempt reads it the same way.
  Upstream 5.0 holds the box and door side by side and reaches every
  combination: `doforce()` sets the box without clearing a door left by an
  interrupted door pick, and a declined `#force` clears only the box while
  keeping the method, chance, and elapsed turns that a later `#force` or
  apply reads again. Any method, `magicKey`, and target combination is
  therefore valid, including neither target with positive `usedTurns`. Early
  v1 writers stored a single tagged `target`; readers accept it when `box` and
  `door` are both null, and writers MUST NOT emit it. This separation is normative:
  implementations MUST NOT expose upstream's overloaded `picktyp` integer or
  its object/map-cell pointers on the wire. At a legal top-level checkpoint an
  zero used turns is not neutral when a target exists: it represents an
  initialized attempt before its first elapsed occupation turn and can remain
  after immediate interruption or completion. Under NetHack 5.0 rules it is
  not resumable until `usedTurns` is positive, but the prepared context remains
  part of the boundary state.
  Readers MUST resolve a box reference to the authoritative object instance and
  a door coordinate to the authoritative current-level map cell before play
  resumes; an equal-looking detached copy is not sufficient because successful
  continuation mutates that exact entity or cell;
- `tin`: nullable `object`, `usedTurns`, and `requiredTurns`;
- `spellbook`: nullable `object` and `remainingDelay`;
- `takeoff`: `remainingMask`, `currentMask`, `remainingDelay`,
  `cancelledPuttingOn`, and `verb` (`remainingMask` and `currentMask` are raw
  `W_*` masks from upstream `context.takeoff.mask` and `.what`; `verb` is the
  raw `context.takeoff.disrobing` text: `""`, `"disrobing"` or `"disarming"`);
- `meal`: nullable `object`, `usedTurns`, `requiredTurns`,
  `nutritionPerTurnCode`, `couldChoke`, `fullWarningGiven`, `eating`, and
  `resetAtTurnEnd` (`nutritionPerTurnCode` is upstream `context.victual.nmod`
  copied raw, with its sign convention from `eat.c:3074-3081`);
- `engraving`: `text`, `nextCharacterIndex`, nullable `stylus`, `type`,
  `position`, and `actionCount`; `type` is `none` in the neutral state;
- `warningTarget`: ordered sets `objectTraits` and `polymorphedTraits`, plus
  nullable `species`; the trait sets use the ruleset's monster-trait keys and
  exactly represent upstream's two warning-selection masks;
- `polearm`: nullable `lastTarget` monster ref;
- `splitObjects`: nullable historical object identities `parent` and `child`;
- `tribute`: `enabled`, `bookStocked`, and `deathNoticed`;
- `novel`: nullable historical `object` identity, `passageCount`, and ordered
  `passageIndices` (sliced to `passageCount` entries); the identity may outlive
  the object whose passage pool it selected;
- `achievementTracking`: nullable historical object identities `minesPrize`,
  `sokobanPrize`, and `castlePrize`; their nullable object-type keys
  `minesPrizeType`, `sokobanPrizeType`, and `castlePrizeType` (each MUST be
  `null` whenever its paired prize object identity is `null` / `*_prize_oid === 0`,
  never `"strange object"`); and
  `minetownReached`;
- `lifeLists`: int64 aggregate counts `seenUpClose` and `photographed`;
- `repeatCommand`: the ordered `RepeatCommandEntry` sequence needed to repeat the
  previous command. Each entry is one of five closed objects:
  `{ "kind": "key", "character": "<1-char>" }` (a single-character key — note
  the property name is `character`, not `key`),
  `{ "kind": "command", "command": "<name>" }` (canonical extended command name),
  `{ "kind": "direction", "direction": { "dx": int, "dy": int, "dz": int } }`,
  `{ "kind": "user input" }`, or `{ "kind": "integer", "value": int }`. At a legal
  checkpoint the canned command queue is empty and repeat execution is inactive,
  so neither is serialized;
  and
- `lastPushedBoulder` (nullable historical object identity) and
  `lastBoulderPushMessageMove` (absolute move) preserve the cross-command
  warning debounce used by repeated boulder pushes; the object identity remains
  historical if that boulder has since been destroyed;
- `lastMonsterCombatNoiseMove` and `lastMonsterCombatNoiseWasFar` preserve the
  ten-move near/far combat-noise suppression state;
- `lastWarningWailMove` and `lastShopkeeperFollowMessageMove` preserve the
  fifty-move low-health warning and four-move shopkeeper-follow message gates;
- `lastHitPosition` (coordinate, default `[0, 0]`) preserves the shared impact
  position which later long-worm and chain-lightning logic may read before
  another projectile initializes it;
- `lastMonsterCorpseDestroyed` (boolean, default false) preserves whether the
  last monster death used the disintegration/digestion/burning corpse path;
  upstream's vampire-shifter recovery logic reads this retained value;
- `savedMealHungerCategory` (nullable hunger category, default null) preserves
  the pre-meal hunger category while upstream has deferred the aggregate meal
  transition message. Null means that no saved category is pending;
- `lastShopkeeperPickComplaintMove` (int64 move, default zero) preserves the
  one-complaint-per-move gate a shopkeeper applies to a pick-axe taken out of
  a container; a fast hero can take out several items within one move;
- `deferredDecorPending` (boolean, default false) records that a terrain
  mention was postponed until the fumbling timeout resolves, so the resumed
  game still delivers it from the next timeout pass;
- `monsterAlignmentCacheMove` (int64 move, default zero) and
  `monsterAlignmentCacheSpecialLevel` (nullable level identity in the
  `level:<ledger number>` form, not a `special:<k>` ID; default null)
  preserve the random-monster alignment weighting cache (upstream
  `align_shift()`'s `oldmoves` and `lev`, makemon.c), which is keyed on the
  move it was computed: a level created later in the same move keeps weighting
  monsters by the departed special level's alignment. `align_shift()`
  recomputes whenever `oldmoves` differs from the current move, so a cache
  from an earlier move is never read: writers emit it as move `0` and level
  `null`, and comparisons treat any cache whose move differs from
  `manifest.checkpoint.moves` as that neutral pair;
- `lastReportedBurden` records the last encumbrance category announced to the
  player, so restore does not invent a burden-change message;
- `inventoryLetterCursor` is the next-search cursor in the 52-letter inventory
  namespace (0..51, initial/default 51), upstream `lastinvnr`, where 0..25 are
  `a`..`z` and 26..51 are `A`..`Z`; occupied letters alone do not determine
  which free letter upstream will choose next; and
- `rememberedTravelTarget` is the nullable map coordinate last chosen for
  travel. It defaults to null and remains independent of `Hero.travelTarget`:
  the hero field is non-null only during active automatic travel, while this
  command memory supplies the initial cursor for a later travel or controlled
  teleport prompt and is the destination used by retravel. It is reset to null
  when the destination is reached or a level transition invalidates it; and
- `unsafeWaitWarningCount` and `unsafeSearchWarningCount` preserve whether the
  next repeated safety rejection includes the force-command hint;
- `extensions`.

`runMode` is the semantic interpretation of upstream `context.run`: `none`
(0), `run past interest` (1), `rush straight` (2), `rush to interest` (3), or
`automatic travel` (8). These names describe their observable stopping
behavior rather than a port's key bindings. `none` is the exact semantic
default and MAY be omitted; every non-neutral mode is explicit. A genuine
top-level checkpoint can
retain a non-neutral mode after a command tail, and the next time-consuming
command can observe it before reset; writers MUST therefore preserve it.

The top-level checkpoint requires no active occupation, no prompt owner, and no
pending level-transition call stack. Partially eaten food and other
completed-command context can remain meaningful, so writers emit the fields
above rather than dropping the whole context structure. Function pointers,
callbacks, queued host events, modal state, and call-stack locals are forbidden
and have no wire fields. The source-to-wire coverage matrix must classify each
such member with the checkpoint invariant which makes it absent. Upstream's
traditional disk-save path deliberately clears both command queues during
teardown. A loader which must reproduce that historical save/reload degradation
clears `repeatCommand` after decoding; live handoff and multiplayer loaders
retain it.

`lastHitPosition`, `lastMonsterCorpseDestroyed`, and
`savedMealHungerCategory` are continuous-handoff facts omitted by upstream's
traditional disk-save path. A historical-C-load reader resets them to their
neutral defaults. `immediateKiller`, by contrast, is included by upstream's
`save_killers()` and is retained by both read policies.

### 12.2 `HistoryState`

Fields: `messages` (chronological committed `MessageEntry` array),
`pendingMessage` (nullable `MessageEntry`, default null),
`messageRecallOffset` (nonnegative integer, default zero),
`oldestAtNextWrite` (boolean, default false),
`repeatSuppressionMessage` (string, default empty), `lastMessageKind` (enum,
default `none`), `lastHidingMonster` (nullable historical monster ID, default
null), `whatDoesIntroShown` (boolean, default false),
`versionInformationInitialized` (boolean, default false),
`simpleOptionsHelpEnabled` (boolean, default false),
`warningArtifactVisibleMonsterCount` (nonnegative integer, default zero),
`autoSelectHintWithoutConfirmationCount` and
`autoSelectHintWithConfirmationCount` (nonnegative integers, default zero),
`returningWeaponMessageCooldownMove` and
`elementalSiegeMessageCooldownMove` (int64 moves, default zero),
`nextCleaverSweepDirection` (`clockwise` or `counterclockwise`, default
`counterclockwise`), `pendingDelayedShapeChange` (`none`, `polymorph`, or
`lycanthropy`, default `none`), `lastCannibalismCheckMove` (int64 move,
default zero), `lastMentionedDecor` (terrain kind, default `stone`), `gameLog`
(chronological `GameLogEntry` array), and `wishHistory` (chronological string
array, maximum 20 entries for the NetHack 5.0.0 ruleset). Array position is
authoritative order; entries do not duplicate it with a sequence number. A
runtime ring reconstructs its fixed capacity. When `oldestAtNextWrite` is
false, the entries are contiguous and the next-write cursor follows the newest.
When it is true, the next committed message replaces `messages[0]`: the cursor
is at that entry, followed by the ring's empty slots, then the remaining
entries. A full ring is always this case. Upstream also reaches it without a
full ring: its insurance checkpoint (taken on a level change) copies the live
top line into the next history slot without advancing, and that copy is then
the oldest entry, overwritten by the next message.

`messageRecallOffset` is the number of committed entries between the pending
live message and the next entry selected by single/combination-window `^P`
recall. Zero selects the live message; one selects the newest committed
message. It MUST NOT exceed `messages.length`. Naming the semantic distance
rather than a ring slot keeps the state independent of runtime ring capacity
and rotation. A command-boundary snapshot can retain a nonzero value after a
recall, and resetting it changes whether the next recall wraps and requests
acknowledgement.

`pendingMessage` is the logical message buffer which has not yet been inserted
into `messages` but will enter recall history when the next message replaces
it. It remains meaningful even after an acknowledgement clears the visible
message window. This is saved gameplay-continuation state, not a terminal
cursor or renderer detail: upstream tty retains `gt.toplines` after `more()`
and its next `remember_topl()` commits that text. A writer MUST NOT fold the
pending entry into `messages`, because doing so changes both its order and the
effect of the next replacement. When the pending message is also visible, the
presentation document's `currentMessages` describes that visibility; when it
is no longer visible, `currentMessages` is empty while `pendingMessage` remains.

The same logical `pendingMessage` text is also the text consulted when the next
message decides whether to concatenate with the preceding text or replace it.
Upstream has one `gt.toplines` buffer for both operations; II therefore has no
second composition field. A visible `SUPPRESS_HISTORY` prompt can differ from
that logical buffer, but it belongs solely to `PresentationDocument`. A loader
MUST NOT promote visible or staged presentation text into `pendingMessage`.

`repeatSuppressionMessage` is the last message text consulted by the ruleset's
"do not repeat" message operation. It is independent of `pendingMessage`: the
last processed message can differ from the logical recall buffer, and choosing
the wrong one changes whether a future message is emitted, how messages are
packed into `--More--` pages, and which physical key is consumed. An empty
string is the neutral value and disables suppression until another message is
processed. The text is stored exactly as the ruleset passed it, including any
trailing space (a prompt such as `"Call a golden potion: "` keeps its final
space).

`lastMessageKind` is the short-lived semantic classification used by later
ruleset code to combine or specialize related messages. NetHack 5.0.0 uses the
following complete mapping; the names are wire values and the C identifiers are
adapter guidance only:

| Wire value | NetHack 5.0.0 identifier |
|---|---|
| `none` | `PLNMSG_UNKNOWN` |
| `one item here` | `PLNMSG_ONE_ITEM_HERE` |
| `tower of flame` | `PLNMSG_TOWER_OF_FLAME` |
| `caught in explosion` | `PLNMSG_CAUGHT_IN_EXPLOSION` |
| `enveloped in gas` | `PLNMSG_ENVELOPED_IN_GAS` |
| `object glows` | `PLNMSG_OBJ_GLOWS` |
| `object name only` | `PLNMSG_OBJNAM_ONLY` |
| `okay do not die` | `PLNMSG_OK_DONT_DIE` |
| `back on ground` | `PLNMSG_BACK_ON_GROUND` |
| `growl` | `PLNMSG_GROWL` |
| `hide under` | `PLNMSG_HIDE_UNDER` |
| `monster removes item` | `PLNMSG_MON_TAKES_OFF_ITEM` |
| `not a specific message` | `PLNMSG_enum` |

Despite its identifier, C assigns `PLNMSG_enum` as a temporary “not a specific
message” marker while detecting whether a nested operation emitted a message.
It is therefore a legal continuous-checkpoint value rather than merely a count
sentinel.

Traditional NetHack 5.0.0 save files omit both the process-global repeat text
and the transient last-message kind. A continuous reader retains them. A reader
explicitly applying historical C-save compatibility resets them to the empty
string and `none` after decoding.

`lastHidingMonster` identifies the monster most recently seen entering a
hide-under state. It is a historical identity, not a live entity reference:
the monster MAY have died, migrated, or otherwise be absent from every entity
pool by the time of capture. When the next reveal concerns that same identity,
the ruleset combines this fact with `lastMessageKind` to choose “emerges from
hiding” or “you notice”; another identity produces the surprise wording. A
continuous reader retains the identity. Traditional NetHack 5.0.0 save files
omit the process-global value, so explicit historical C-load compatibility
resets it to null after decoding.

`whatDoesIntroShown` records whether the ruleset has already displayed the
one-time introductory reminder before asking which command key to explain.
Losing a true value adds a message and acknowledgement before the next
what-does prompt, so it can consume a different physical key even though it
does not alter dungeon state. Continuous restore retains it. The upstream
value is a function-static boolean omitted by traditional NetHack 5.0.0 save
files; explicit historical C-load compatibility resets it to false.

`versionInformationInitialized` records whether the ruleset's one-time
run-time version-information discovery has already occurred. In upstream
NetHack 5.0.0, the first long-version display calls `get_lua_version()`, whose
temporary Lua state loads `nhlib.lua` and initializes shuffled helpers using
the core RNG. The cached version string is an implementation detail and is not
stored; this boolean is the semantic history needed to prevent a continuous
handoff from repeating those RNG draws. A port without Lua MUST preserve the
same one-time ruleset behavior. Continuous restore retains the value. Early
schema-1 input defaults it to false, and explicit historical C-load resets it
to false because a fresh upstream process begins with an empty version cache.

`simpleOptionsHelpEnabled` records whether the compact Options menu includes
the explanatory description rows beneath each setting. NetHack 5.0.0 retains
this process-global toggle after the menu closes, so losing it changes the
contents and layout of a later menu even though it is omitted by traditional
save files. It is distinct from spell-list sorting scratch held in the same C
instance-global container: `dovspell()` destroys that permutation and resets
its selector before returning. Continuous restore retains the help toggle;
early schema-1 input and explicit historical C-load use false.

`warningArtifactVisibleMonsterCount` records the count from the last completed
warning-artifact visibility refresh. The next refresh compares its new count
with this historical count to choose start, stop, and intensity messages, and
object naming uses it to describe the currently wielded artifact's glow.
Continuous restore retains the count. Early schema-1 input and explicit
historical C-load use zero because traditional save files omit the
process-global cache.

`autoSelectHintWithoutConfirmationCount` and
`autoSelectHintWithConfirmationCount` record how often the ruleset has reached
the two explanatory-hint branches for a full-menu `Auto-select` entry. The
first branch applies when selecting every item does not require confirmation;
the second applies when paranoid auto-all confirmation is enabled. Their exact
counts are retained, not reduced to booleans, because the upstream facts are
counters and ruleset extensions may inspect or threshold them. With command
assistance disabled, a zero value adds an explanatory menu line while a
nonzero value omits it; losing the counter can therefore change menu paging and
which physical key is consumed.

Upstream NetHack 5.0.0 does not include these two process-global counters in a
traditional save file. A continuous reader retains them. A reader explicitly
applying the historical C-save compatibility policy resets both to zero after
decoding, just as a fresh C process does.

`returningWeaponMessageCooldownMove` is the last move on which the ruleset
reported that a monster's tethered or returning weapon returned to its hand.
Zero means that no such report has occurred. Upstream suppresses another copy
for 500 moves. Losing this fact can add a message during a monster turn,
interrupt an occupation with another `--More--`, and consume a different key.
The value originates in a function-static C variable which traditional C save
files omit, so continuous restore retains it and historical C-save compatibility
resets it to zero after decoding.

`elementalSiegeMessageCooldownMove` is the last move on which endgame
overcrowding reached the ruleset's elemental-clog message gate. Zero means the
gate has not yet been reached. For 200 moves after a nonzero value, upstream
skips both the optional `You feel besieged` report and the `rn2(2)` draw which
chooses whether to show it. The field therefore preserves RNG as well as
message continuation. It originates in a function-static C variable omitted
by a traditional save file; continuous restore retains it and explicit
historical C-load resets it to zero.

`pendingDelayedShapeChange` is a delayed polymorph or lycanthropy roll that
the new-turn pass has made but not yet applied because the hero was Unchanging
or helpless at the time. Upstream keeps it in a function-static variable and
applies it on the first later turn on which both conditions clear, without
rolling again. Continuous restore retains it; explicit historical C-load
resets it to `none`.

`lastCannibalismCheckMove` is the move on which the cannibalism penalty was
last evaluated. A second evaluation within the same move (a fast hero attacking
or eating twice per move as a mind flayer or against its own race) is skipped
in full, including its luck-penalty RNG draw. It originates in a function-static
C variable; continuous restore retains it and historical C-load resets it to
zero.

`lastMentionedDecor` is the terrain kind most recently announced by the
mention_decor feature. The next announcement is suppressed while the hero
remains on that kind, a return to ordinary floor from a pool, lava, or ice
produces the back-on-ground message, and the look-here command reads it to
describe ice. Continuous restore retains it; historical C-load resets it to
`stone`, the value a fresh process starts with.

`nextCleaverSweepDirection` is the direction in which the next Cleaver
artifact attack traverses its three adjacent target squares. NetHack
alternates the traversal direction after every such attack. This ordering is
semantic: an early target can die, explode, destroy the weapon, kill the hero,
or otherwise prevent later targets from being attacked. The upstream value is
a function-static boolean omitted by traditional save files. Continuous
restore retains it; explicit historical C-load resets it to
`counterclockwise`, the fresh-process first-sweep direction.

Upstream's process-teardown path also discards the in-memory wish-history ring.
That is a legacy loader transformation, not a reason to omit it from an II
snapshot: live handoff retains `wishHistory`, while a strict historical-C-load
profile may clear it after decoding. In NetHack 5.0 (`wish_history_add()`,
`zap.c:6273`), entries are recorded **only while wizard (`debugMode`) mode is
active**: it appends the raw typed or configured wish text (including `WIZKIT`
entries and terrain wishes, holding up to 20 chronological entries) unless an
existing entry in the ring is already a case-insensitive prefix of the new string
(`strncmpi(entry, buf, strlen(entry)) == 0`).

`MessageEntry` has REQUIRED `text` and OPTIONAL nullable `move`, default null.
`move` is the value of `moves` when `update_topl()` started the line, i.e.
just after its `remember_topl()` call (`win/tty/topl.c:283`). A message joined
onto that line keeps the line's move. A line placed by a prompt (`yn_function`
or `getlin`: the prompt is shown with `SUPPRESS_HISTORY` through
`remember_topl()`/`show_topl()`, `wintty.c:2292-2300`, and the answer is
written into `gt.toplines` at `topl.c:545` or `getline.c:81`) has `move`
null, and so does a line placed by `putmsghistory()` (`topl.c:683-723`, for
example the quest summary). `pendingMessage.move` follows the same rule. The
judge compares this field. Styling,
line wrapping, terminal coordinates, DOM state, and acknowledgement state are
presentation facts and are not included.

`GameLogEntry` has exactly these fields:

| Field | Type | Presence | Meaning |
|---|---|---|---|
| `move` | int64 | R | Absolute game move stored by upstream `gamelog_line.turn`. |
| `text` | string | R | Unformatted UTF-8 event text stored by `gamelog_line.text`. |
| `attributes` | array<enum:game-log-attribute> | D, `[]` | Set projection of `gamelog_line.flags`, in the canonical order below. |

The `game-log-attribute` registry is exhaustive for the sixteen upstream bits:

| Wire key | C binding | Meaning |
|---|---|---|
| `wish` | `LL_WISH` | Wish-prompt input and wish result. |
| `achievement` | `LL_ACHIEVE` | Major achievements, invocation, and planes. |
| `unique monster` | `LL_UMONST` | Defeat of a unique monster. |
| `divine gift` | `LL_DIVINEGIFT` | Sacrifice gift or crowning. |
| `life saving` | `LL_LIFESAVE` | Consumption of life-saving protection. |
| `conduct` | `LL_CONDUCT` | Conduct break. |
| `artifact` | `LL_ARTIFACT` | Artifact bestowed, found, wished for, or made. |
| `genocide` | `LL_GENOCIDE` | Genocide event. |
| `killed pet` | `LL_KILLEDPET` | Hero killed a tame monster. |
| `alignment` | `LL_ALIGNMENT` | Temporary or permanent alignment change. |
| `ascension dump` | `LL_DUMP_ASC` | Ascension-only dump-log URL category. |
| `game dump` | `LL_DUMP_ALL` | All-games dump-log URL category. |
| `minor achievement` | `LL_MINORAC` | Minor, potentially frequent achievement. |
| `spoiler` | `LL_SPOILER` | Entry hidden from ordinary in-game chronicle display. |
| `dump only` | `LL_DUMP` | Entry intended only for the dump log. |
| `debug` | `LL_DEBUG` | Debug or otherwise noisy entry. |

Combinations are retained without serializing a numeric mask. Canonical JSON
orders selected attributes in the registry/table order above, which is
ascending upstream bit value; duplicates and any other string are forbidden.
Empty attributes are permitted and canonically omitted under the array default.
No separate URL field, terminal formatting, linked-list pointer, allocation
length, or producer-local sequence counter is implied by the record. The containing
`gameLog` array is the authoritative linked-list order; equal `move` values
retain that order and MUST NOT be secondarily sorted by text or attributes.

## 13. Source-to-wire coverage rule for adapters

For each field in NetHack’s saved structures and in your port’s persistent game state, record one disposition:

```text
wire:<record>.<field>
derive:<semantic-derivation-id>
internal:<legal-boundary-invariant>
extension:<capability>.<field>
```

The matrix is conformance evidence associated with the adapter; private or
implementation-specific source names are not added to the portable wire schema.
“Not observed,” “not enumerable,” “the implementation can recompute it,” and
“the other port does not have this property” are not valid dispositions by
themselves. A derivation needs declared inputs and cross-port continuation tests;
an internal classification needs an invariant proving it cannot affect future
behavior at the legal boundary.

## 14. Closed subrecord catalog and naming

Every structured type referenced above is closed. This section supplies exact
record names for compact inline definitions elsewhere in the registry and makes
clear that a capitalized type name is not an invitation for an implementation
to choose its members. Lower-camel JSON Schema definition names are mechanical
spellings of the same records.

`Bundle` is the optional single-document transport envelope. It has exactly
four REQUIRED fields: `format` (exactly `nethack-livesnap-bundle-1`),
`schemaVersion` (exactly 1), `manifest` (a `Manifest` record), and `parts` (a
map keyed by part ID whose values are `GlobalDocument`, `LevelDocument`, or
`PresentationDocument`). The manifest references and map keys MUST agree; the
map is transport framing and does not alter gameplay ownership or ordering.

- `MonsterAppearance` is a type-conditioned record. Its existing `kind` and
  `value` fields select `objectSpecies`, `fruit`, or `altarAlignment` when one
  is meaningful. No display glyph, nested wrapper, or redundant local union
  tag is retained.
- `SkillEntry` has REQUIRED integer `current`, `maximum`, and `advance`; these
  are respectively current proficiency, maximum permitted proficiency, and the
  practice/advance counter represented by the ruleset skill row: upstream
  `weapon_skills[].skill`, `.max_skill` and `.advance` copied raw, where 0 is
  restricted, 1 unskilled, 2 basic, 3 skilled, 4 expert, 5 master and 6 grand
  master (`skills.h:91-103`).
- `FakeCorridorCell` has REQUIRED `position` and `state`
  (`TerrainFlagState`). Its array position is the vault-guard fake-corridor
  traversal order.
- `ArrivalDestination` has REQUIRED `area` and `exclusionArea`, both inclusive
  `Rectangle` records. `ArrivalState.upDestination` and `downDestination` are
  nullable records of this exact type.
- `RegionAttachment` is exactly one of `{kind:"none"}`, `{kind:"hero"}`, or
  `{kind:"monster", monster:<ref>}`. It replaces a callback-specific owner
  pointer.
- `BranchEndpoint` is the tagged union `{kind:"level",level,position}` (with
  nullable `position`; for NetHack 5.0 `position` is always null, since a
  branch records no coordinate) or `{kind:"unplaced"}`. `Branch` has
  REQUIRED `id`, `endpointA`, `endpointB`, `type` (`stairs`, `no endpoint A`,
  `no endpoint B`, or `portal`), and `endOrientation` (`endpoint A upward` or
  `endpoint B upward`). The schema definition name `branchRecord` denotes this
  `Branch` record; it is not a different wire type.
- `SpecialLevelFlags` has REQUIRED booleans `town`, `hellish`, `mazeLike`,
  `rogueLike`, and `unconnected`.
- `LevelMemoryFeatures` has REQUIRED non-negative counts `fountains`, `sinks`,
  `altars`, `thrones`, `graves`, `trees`, `water`, `lava`, `ice`, `shops`, and
  `temples`, plus nullable `altarAlignment` and `shopType`.
- `LevelMemoryFlags` has REQUIRED booleans `notReachable`, `forgotten`,
  `knownBones`, `oracle`, `sokobanSolved`, `bigRoom`, `castle`,
  `castleTuneKnown`, `valley`, `sanctum`, `ludios`, `rogueLevel`,
  `questSummons`, `questing`, and `vibratingSquare`.
- `RoomMemory` has REQUIRED nullable `room`, boolean `seen`, and boolean
  `untended`; for NetHack 5.0, non-null `room:<n>` preserves room-number slot
  `n`, including sparse subroom slots, rather than `roomOrder` position. It does
  not duplicate the retained room's type or name.
- `ScriptCallbacks` has REQUIRED ordered-set arrays `commandBefore`,
  `levelEnter`, `levelLeave`, and `endTurn`, each restricted to the corresponding
  ruleset handler enum. Array order is handler execution order; duplicates are
  forbidden.

The command-context subrecord names are exactly `DiggingContext`,
`LockAttemptContext`, `TinContext`,
`SpellbookContext`, `TakeoffContext`, `MealContext`, `EngravingContext`,
`WarningTargetContext`, `PolearmContext`, `SplitObjectsContext`,
`TributeContext`, `NovelContext`, `AchievementTrackingContext`,
and `LifeListsContext`. Their members are the correspondingly named groups in
section 12.1; no subrecord accepts additional properties. `RepeatCommandEntry`
is the closed tagged union defined there and appears directly in the
`CommandContextState.repeatCommand` array.
`LockAttemptMethod` is the closed tagged union for the `picking` and `forcing`
method arms, and `LockAttemptTarget` is the closed tagged union for the `box`
and `door` target arms described in section 12.1.
Specifically, a nullable object or monster field in those definitions is a
typed ref, and a nullable parent/child/prize identity is historical and need not
resolve.

`PresentationDocument`, when present, has REQUIRED `format` (exactly
`nethack-livesnap-presentation-1`), `schemaVersion`, `partId` (exactly
`presentation`), `terminal`, and `messageWindow`, plus defaultable `mapWindow`,
`displayOptions`, `drawnGlyphs` (null) and `statusTimeShown` (null), and
`extensions`. `terminal` has REQUIRED non-negative
`columns` and `rows`. `messageWindow` has defaultable `currentMessages`
(`[]`), `requiresAcknowledgement` (`false`) and `stagedMessages` (`[]`),
defined under *Presentation and the top line* below.
`MapWindowPresentation` is the closed record selected by `mapWindow`; its
defaultable fields are booleans `highlightPets`, `highlightObjectPiles`,
`useLocationMenus`, and `skipSimilarTerrain`; enums `coordinateDisplay` and
`locationFilter`; and enum `petHighlightAttribute`. `coordinateDisplay`
permits exactly `none`, `map`, `compass`, `full compass`, and `screen`.
`locationFilter` permits exactly `none`, `view`, and `area`.
`petHighlightAttribute` permits exactly `none`, `bold`, `dim`, `italic`,
`underline`, `blink`, and `inverse`.

`DisplayOptionsPresentation` is the closed record selected by
`displayOptions`. Its defaultable booleans are `useColor` (true), `useInverse`
(true), `customColors` (true), `customSymbols` (true), `hitPointBar` (false),
`persistentInventory` (false), `menuOverlay` (true), `useMenuColor` (false),
and `topScoresWindow` (false). `primarySymbolSet` and `rogueSymbolSet` are
nullable ruleset-defined, player-visible symbol-set names and default to null;
they are never host file paths or a port's numeric table identifier.
`boulderCodePoint` is the selected byte-valued map symbol (0 through 255) and
defaults to 96 (the grave-accent character).

`primarySymbolOverrides` and `rogueSymbolOverrides` are ordered arrays of
closed `SymbolOverride` records and default to `[]`. Each record has REQUIRED
`symbol`, the canonical NetHack 5.0 player-option name such as `S_sink` or
`S_altar`, and REQUIRED byte-valued `codePoint`. The ruleset's `SYMBOLS` name
table is the authority for those names; an unknown name, alias instead of the
canonical name, or duplicate name in one array is invalid. A reader first
constructs the named base symbol set, then applies these arrays. They therefore
encode only semantic deviations, not positional implementation tables.
`boulderCodePoint` is applied before the arrays, so an explicit `S_boulder`
record preserves the legal case where primary and rogue tables differ.
The arrays remain effective when a named symbol set is selected later: the
named set rebuilds its base, then the corresponding overrides are reapplied.
This order is semantic and MUST NOT be implemented by modifying the named base
table in place.

`warningCodePoints` is the six-element ordered array for warning levels 0
through 5 and defaults to `[48, 49, 50, 51, 52, 53]` (`0` through `5`). Each
element is a byte-valued code point. Warning level supplies the semantic
identity; array position is not an implementation table offset.
For NetHack 5.0 these are the player-configurable `WARNINGS` recognition
aliases, not replacements for the warning glyphs rendered on the map.  A
NetHack-5.0-compatible reader MUST retain the ruleset's rendered warning
characters in the selected primary or Rogue symbol table and use these code
points only where 5.0 consults its warning-alias authority (notably screen
description/look-up).  This apparently inconsistent split is observable C
behavior and is therefore part of the ruleset compatibility semantics.

`primaryCustomGlyphOverrides` and `rogueCustomGlyphOverrides` are ordered
arrays of closed `CustomGlyphOverride` records and default to `[]`. Each has
REQUIRED `symbolSet`, a ruleset-defined player-visible symbol-set name, and
REQUIRED `glyph`, the canonical normalized NetHack 5.0 `CUSTOMGLYPH` key (for
example `g_male_giant_ant` or `g_sink`). At least one of optional Unicode scalar
`codePoint` (1 through `0x10ffff`, excluding surrogate code points) and canonical `color` is REQUIRED. A
basic `color` uses its lowercase player-visible name (`red`, `light blue`, and
so on); an enhanced color uses lowercase `#rrggbb`. Exact RGB is semantic
state and MUST NOT be reduced to a basic palette color. RGB black canonicalizes
to `black`, matching NetHack 5.0's nonzero tagged representation of a custom
black color. Decimal `R-G-B` is accepted player-option syntax but is not a
canonical II spelling. The two
arrays identify the primary or rogue configuration slot; `symbolSet` preserves
overrides retained for a named set even when another set is currently selected.
Writers compare each field independently with the named set's definition in
`dat/symbols`. Omit a color or code point equal to its default and omit a
record when neither field differs. Readers install the named set before
applying these deviations.
Records are sorted by `symbolSet`, then `glyph`; duplicate pairs are invalid.
Readers rebuild per-glyph maps from these names and MUST NOT serialize numeric
glyph indices or JavaScript `Map` structure.

`statusLines` is `two` or `three` and defaults to `two`.
`statusHighlightTurns` is non-negative and defaults to zero.
`statusHighlightRules` is an ordered array, default `[]`, of canonical NetHack
5.0 status-highlight rule strings. Each string has the ruleset grammar
`field/selector/style[/selector/style...]`: `field`, selector forms, color
names, attribute names, escaping, and first/last-match behavior are exactly the
5.0 ruleset's published `hilite_status` grammar. The string is semantic option
syntax, not a serialized parser object; readers compile it into their own rule
representation. Array order is the ruleset's canonical projection: fields in
status-field order, rules for each field in add order, then condition rules
coalesced by their shared color and attributes in condition-table order.

`statusConditions` is an ordered set of the ruleset's player-visible status
condition keys; its schema enumerates all 30 NetHack 5.0 keys. Presence means
that condition is displayed when active. Its default is the 16 compiled-in
opt-out conditions (`blind`, `conf`, `deaf`, `iron`, `fly`, `foodPois`, `grab`,
`hallucinat`, `lava`, `levitate`, `ride`, `slime`, `stone`, `strngl`, `stun`,
and `termIll`). `statusConditionSort` is `alphabetical` or `ranking`, defaults
to `alphabetical`, and preserves the next status-condition editor's ordering.

`persistentInventoryMode` defaults to `none` and is one of `none`, `all except
gold`, `full including gold`, `all except gold with unused letters`, `full
including gold with unused letters`, or `items in use`, which are upstream `iflags.perminv_mode` values 0, 1, 2, 5,
6 and 8 in that order. It remains independent
of `persistentInventory`: a disabled panel retains the mode that a later toggle
will reactivate. `menuHeadingColor` defaults to `"no color"` (`-1`, schema allows 16 colors +
`no color`), and `menuHeadingAttribute` defaults to `"inverse"` (using the
same seven semantic attributes as pet highlighting). `menuObjectSymbols`
defaults to `"entries without headers"` (`iflags.menuobjsyms == 4`, NOT
`"none"`) and is one
of `none`, `headers`, `entries`, `headers and entries`, `entries without
headers`, or `headers or entries`: upstream `iflags.menuobjsyms` 0 to 5 in that
order.

`menuColorRules` is an ordered array of closed `MenuColorRule` records in
declaration order, with REQUIRED `pattern` and `colorSpec`. `pattern` is a
ruleset regular expression; `colorSpec` is a canonical 5.0 color name
optionally followed by `&` and one canonical presentation attribute. Readers
validate the expression before publication. As in 5.0 configuration, later
matching declarations take precedence over earlier ones. `useMenuColor`
controls whether the retained rules are active, so rules are preserved even
when it is false.

The presentation document never affects PRNG use or the gameplay records, and
`HistoryState` remains the only owner of message history and the pending
message. It is nonetheless required for parity, and a reader MUST apply it:
`displayOptions` decide how every later screen is drawn (symbols, colour,
status lines, highlights, the persistent inventory); `mapWindow` changes which
keys position-selection prompts accept; and `messageWindow` decides the screen
shown right after import, with `drawnGlyphs` and `statusTimeShown`. Direction-key layout, meta-key combining, command
bindings, autocompletion, autopickup exceptions and message filtering are
`GameplayFlags`. A record exported again at the same boundary, before any key,
reproduces the presentation document exactly.

`stagedMessages` has exact default `[]`; `mapWindow` defaults as a unit to a
record whose four booleans are false, whose `coordinateDisplay` and
`locationFilter` are `none`, and whose `petHighlightAttribute` is `inverse`.
Within an explicit map-window record, those same seven defaults apply
independently. A reader derives an empty, visible, or
acknowledgement-pending window from these generic fields; no private implementation namespace
or internal topline integer appears on the wire.
`displayOptions` likewise defaults as a unit to the neutral values stated
above; every member has the same independent default when the record is
present.

**Presentation and the top line.** `messageWindow` records the tty message
window at the checkpoint, in terms of NetHack 5.0's tty state:

- `currentMessages` is the text visible in the message window: rows 0 through
  the window's `cury`, as one string with `\n` where the text continues on the
  next screen row. Trailing blanks on each row are not part of the text: a
  screen cannot show them, and clearing the window erases whole rows
  (`tty_clear_nhwindow()`: `cl_end()` on row 0 and `docorner()` below), so
  they never affect what is drawn or erased. Writers omit them (a prompt such
  as `[ynq] (q) ` is written without its final space); readers and comparisons
  treat a row with trailing blanks as the same row without them. It is
  non-empty exactly when `ttyDisplay->toplin` is not `TOPLINE_EMPTY`. Writers
  emit at most one element; readers join the elements with `\n`.
- `requiresAcknowledgement` is true exactly when `ttyDisplay->toplin` is
  `TOPLINE_NEED_MORE`: a message was printed during the last command and no key
  has been read since. It is false for `TOPLINE_NON_EMPTY` (for example a
  prompt line left showing after it was answered), and MUST NOT be true when
  `currentMessages` is empty.
- `stagedMessages` repeats `gt.toplines`, the line that enters `^P` history
  when the next message replaces it, which is `HistoryState`'s
  `pendingMessage.text`. Writers MAY omit it; readers take `gt.toplines` from
  `HistoryState` and MUST NOT use `stagedMessages` to change it.

On import, after drawing the map and status lines (`docrt()`), a reader sets
the message window: the window's `curx` and `cury` to 0; if `currentMessages`
is non-empty, its text painted from row 0 as `addtopl()` paints, leaving `cury`
on its last row, and `toplin` set to `TOPLINE_NEED_MORE` if
`requiresAcknowledgement`, otherwise `TOPLINE_NON_EMPTY`; otherwise `toplin`
set to `TOPLINE_EMPTY` with row 0 blank. The cursor goes on the hero
(`curs_on_u()`), not after the message. The screen `importLivesnap` returns is
the map and status lines with row 0 showing `currentMessages` and the cursor on
the hero, and it equals the screen the exporting game showed at that boundary.

The checkpoint is a top-level command boundary, so the next key is read by
`parse()`: `tty_nhgetch()` lowers `TOPLINE_NEED_MORE` to `TOPLINE_NON_EMPTY`
when the key arrives, and `parse()` then calls `clear_nhwindow(WIN_MESSAGE)`,
which erases the message rows (since `toplin` is not empty) and sets
`TOPLINE_EMPTY`. The next message therefore never joins the restored text and
never gets a `--More--` because of it; it starts a fresh line, and
`remember_topl()` moves `gt.toplines` (`pendingMessage`) into history. After
the next key, `TOPLINE_NEED_MORE` and `TOPLINE_NON_EMPTY` make no visible
difference; `requiresAcknowledgement` is kept so the window round-trips
exactly.

**Drawn glyphs.** A save records what the hero remembers of each square
(`rememberedGlyph`); `drawnGlyphs` records what the map window draws
(NetHack's screen buffer, `gg.gbuf`, scanning `x = 1..79`, `y = 0..20` and
skipping column `0`) where that differs: one `{ x, y, glyph }`
entry (absolute map coordinates) for every map square whose drawn glyph is not
its remembered glyph, in row-major order (`y`, then `x`). That is usually the
hero and the monsters in view; while the hero hallucinates, the random images
of the monsters and objects in view, which a redraw would pick anew from the
display PRNG; while the hero is engulfed, the box drawn around the hero and
every remembered square the box hides; and squares a redraw would draw
differently, such as the trap a magic mapping (`^F`) drew over the hero, which
stays until that square is next drawn. An entry's `glyph` is a `DrawnGlyph`:
a `RememberedGlyph`, or a `swallow` record for one of the eight squares of the
engulfing box, with `species` (the engulfer's, or the random species drawn
while hallucinating) and `symbol`, the box square's `enum:map-symbol`
(`swallow top left` through `swallow bottom right`). A writer emits the list,
possibly empty, whenever the hero is on a level; null (the default) marks a
record from a writer that did not, and then a reader redraws instead. On
import, after the redraw (`docrt()`), a reader with a list sets every map
square's drawn glyph to its `drawnGlyphs` entry, or else to its remembered
glyph, and flushes the map, without drawing any random number, so the map
equals the exporter's and the display stream is untouched.

**Status time shown.** `statusTimeShown` (nullable int64, default null) is the
turn the status line's time field (`T:`, shown when the `time` option is on)
displays, when that is not the current turn. Upstream `moveloop()` asks for
the time to be redrawn after a turn only when the hero is not running
(`allmain.c:263`), so the last step of a run or travel leaves the status line
one turn behind until its next update. A writer emits it exactly when `time`
is on and the status line's stored time (`gb.blstats[gn.now_or_before_idx]
[BL_TIME]`) differs from `moves`. On import, after the status lines are drawn,
a reader with a value does what `timebot()` does with `moves` equal to it, the
field drawn even if its previous value is the same (`gu.update_all`): the
status line shows that turn, the stored time is that turn, and the next status
update compares against it as the exporter's would. `moves` is unchanged.

The two kit examples show both cases. `base.livesnap.json` has only
`stagedMessages` (the welcome line): it was shown at turn 1 and erased by the
next command key (`toplin` empty, so the other two fields take their
defaults), and since no later message has replaced it, it is still
`gt.toplines` and the history's `pendingMessage`. `quendor.livesnap.json` has
`currentMessages` and `stagedMessages` both the lever's *"Click! ..."* line and
`requiresAcknowledgement: true`: the last command printed it, and no key has
been read since.

Finally, `MessageEntry` and `GameLogEntry` are fully defined in section 12.2.
In particular, they are not interchangeable: ordinary saved message history
may lack an originating move, while every game-log entry has an upstream move
and a closed semantic `LL_*` attribute set.
