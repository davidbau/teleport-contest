# Mazes of Menace — Phase II

Welcome to Phase II of The Teleport Coding Challenge.

Build on your Phase I JavaScript NetHack port. The judge measures how faithfully it plays and how small and readable your changes are. Phase II has four parts.

1. **Upstream bugfixes.** Update your port to play the updated C NetHack: 1,197 upstream commits since the 5.0.0 release, plus 45 additional curated bug-fix commits, listed in [BUGFIXES.md](BUGFIXES.md).
2. **Undo and redo.** Make `^Z` / `#undo` a player command that rolls the game back by any number of player moves, and add a `#redo` that plays them forward again, instantly.
3. **Livesnap portable saves.** Save a game at any command boundary as a portable JSON record that conforms to a [detailed specification](state/FIELDS.md), and resume both your own saves and saves supplied by the judge.
4. **The JavaScript Extension API.** Host extension modules that add levels, monsters, objects and rules, so that the supplied five-level **Quendor** (replacement for Sokoban) runs faithfully.

At the end of Phase I, we captured the git checkpoint hash of each of the top contestants. Do not delete or force-push-over that Phase I checkpoint!  Your submission will be measured in relation to both its functionality and its diff to that checkpoint, so your submission must have a git commit history built on top of that checkpoint: a revision whose history does not contain your Phase I commit is not scored. Each contestant faces a different challenge, because you all will want to stay close to your original Phase I submission. Phase I scoring is frozen and behind us — Phase I will not be scored again, and we are now on to Phase II scoring. Updating NetHack C for Phase II intentionally changes some seeded maps, quest generation, tables and PRNG sequences relative to 5.0.0, so Phase I session recordings, PRNG ledgers and 5.0.0-pinned unit tests in your repository are expected to diverge and should not hold back your Phase II commits or pushes.

After you implement the four features in your JS NetHack engine, you will make them scorable by the judge by connecting them through one minimal ES-module adapter at your repository root, and pushing your work to GitHub.

## Get started

If your fork has no remote named `upstream`, run `git remote add upstream https://github.com/davidbau/teleport-contest.git` once. Merge the kit from the `phase2` branch of `teleport-contest` into your registered repository (if your repository was created from scratch rather than forked from `teleport-contest`, pass `--allow-unrelated-histories` to `git merge`):

```sh
git fetch upstream
git merge upstream/phase2
```

Besides `phase2/`, the merge updates the C recorder to the Phase II reference: `nethack-c/` (its README, `build-recorder.sh` and patches) and `scripts/record-session.mjs`. If you edited those files in Phase I, the merge reports conflicts there; take the Phase II versions with `git checkout --theirs nethack-c scripts/record-session.mjs`, keep your own top-level `README.md` with `git checkout --ours README.md` if it conflicts, then `git add` and commit. If your repository does not share history with `teleport-contest`, git refuses with "refusing to merge unrelated histories"; add `--allow-unrelated-histories` to the merge.

Create `phase2-adapter.mjs` at your repository root that exports two async functions, `createSession(config, context?)` and `importLivesnap(record, config?, context?)`. Each returns `{ session, observation }`, and `session.step(key)` returns the observation after that key (*Launch `config` and `observation`*, below). The judge will drive your engine by awaiting one call at a time:

```js
const { session, observation } = await createSession(config, { storage });
let current = observation;
for (const key of keys) current = await session.step(key);
const record = current.phase === 'command' ? await session.exportLivesnap() : null;
await session.close();
if (record) {
  const resumed = await importLivesnap(record, config, { storage: freshStorage });
  await resumed.session.close();
}
```

Run the worked example from your repository root:

```sh
node phase2/run-example.mjs
```

The first game starts ordinary NetHack and resumes a save. The second selects Quendor with `?`, shows `#version`, whose window names the enabled module on the line `Extensions: Quendor 5` below the version banner (*Module identity and loading* in [extensions/API.md](extensions/API.md)), operates a Mirror Box lever, uses undo and redo, and resumes a Quendor save. In the reference, the box travels seven columns in five animation frames, by 1, 1, 3, 1 and 1 columns. The Twisty Passages use the same weights. After the restore, the Guardians fling the box back, then hurl the hero on foot. Both games compare your exported state with a supplied save and continue from the supplied save. The Quendor game names its module by its directory in the kit (`jsModules: [{ id, entry, source: "extensions/quendor/" }]`); `run-example.mjs`, like the judge, passes that directory's `module.json` and `.mjs` files, read verbatim, to `createSession` as `config.jsModules`, so your adapter receives the `{ id, entry, files }` form described under *Launch `config` and `observation`*, never `source`. The example is unscored, and it is the only reference trace in the kit: every scored session is private. Work out the rest of the behavior from the specifications, the C source and the Quendor code.

Push to your registered repository’s default branch to submit. Phase II opens with this kit's release at 9pm Eastern on November 28, 2026 (02:00 UTC November 29); the judge starts shortly after and then checks new revisions every eight hours. Your final Phase II submission is the last revision you push before the contest ends at midnight UTC as January 1, 2027 begins (7pm Eastern on December 31, 2026), the same deadline as `REFLECTION.md`. Standings appear on the contest leaderboard, [mazesofmenace.ai/leaderboard](https://mazesofmenace.ai/leaderboard/). A revision that cannot load is not ranked (it shows as failed); the judge tries again when you push a new revision.

### Declaring working JavaScript paths (`package.json`)

If your repository contains only shipping JavaScript code (alongside `phase2/`, `REFLECTION.md` and `phase2-participant.json`), no manifest configuration is needed: your repository root is evaluated as-is. A fork of the contest template also holds `frozen/`, `sessions/`, `nethack-c/`, `scripts/`, `tools/` and `docs/`, so most forks should declare their sources, for example `"sources": ["js"]`; otherwise changes there, including re-recorded sessions, count toward your code-change size. If your repository also commits TypeScript or transpiler inputs, build scripts, test suites, C reference checkouts, or other non-runtime files, declare your shipping JavaScript directories or files in `package.json` at the repository root:

```json
{
  "phase2": {
    "sources": ["js"]
  }
}
```

- `"phase2"` may contain only `"sources"`: an array of 1 to 256 safe relative file or directory paths inside the repository (no `..` segments or symlinks; `["."]` selects the whole repository). Every path in `"sources"` must exist as a regular file or directory, or the submission is marked ineligible.
- `phase2-adapter.mjs`, `package.json` and `phase2/` are included automatically at runtime; list any additional directories or files your adapter needs under `"sources"`.
- Both the judge and `node phase2/run-example.mjs` enforce `"sources"` with Node's `--permission` filesystem sandbox, so `node phase2/run-example.mjs` fails immediately with `ERR_ACCESS_DENIED` if your adapter reads anything outside your declared runtime set.

### Tell us who you are

We need each participant's real name, email address and mailing address, so that we can reach winners and send them a token of appreciation. Your repository is public, so we recommend the participant form below. Alternatively, commit `phase2-participant.json` at your repository root: `{ "name": "...", "email": "...", "mailingAddress": "..." }`, which makes that information public. The participant form: **[participant form](https://docs.google.com/forms/d/e/1FAIpQLSdlxSqxwEgttLNoEfkOZmbVcwvgF7GlcZpnsQqA67Izpj7aYw/viewform)**.

---

## Detailed specification

### What your adapter receives

`context.storage` is the same `localStorage`-shaped object (`getItem`, `setItem`, `removeItem`, `key` and `length`) provided as `input.storage` in Phase I, used for virtual files such as saves, bones and the scoreboard. Every `createSession` and `importLivesnap` call receives `{ storage }`: on a multi-game replay, the same store is shared across sequential launches in that case (an imported game begins with empty storage, and the judge never resumes a game by import when a later game in the same case must read files written before that point). The judge supplies the Quendor JavaScript sources in `config.jsModules`.

Judge workers use Linux and Node 25.6.0 with a 768 MiB V8 heap, 1 GiB process-tree RSS limit, 64 MiB diagnostic output limit and a 60-second timeout for each scored session as a whole. Filesystem writes, network access, child processes and worker threads are disabled — your port should run in memory and through `context.storage`, so the same adapter works in a browser and in the judge.

### Livesnap

Livesnap is a portable, implementation-independent save format. A Livesnap record is one JSON object holding the complete state of a game at a command boundary: the map and its levels, monsters, objects, the hero, the PRNG states and any extension module's state, all described by meaning rather than by any engine's memory layout. Your engine exports a record with `session.exportLivesnap()` and resumes one with `importLivesnap(record, config?, context?)`. A resumed game must continue exactly as the original would have, including when you resume a supplied save. The full specification is [state/FIELDS.md](state/FIELDS.md), with its [JSON Schema](state/livesnap.schema.json), [ruleset registry](state/nethack-5.0.0.json), [authority rules](state/authority.json), and [derivations table](state/derivations.json).

### The extension API and Quendor

The extension API is a JavaScript modding interface for NetHack that allows a programmer to add levels, objects, monsters, and new behavior to the game. It registers hooks on game events (a level being built, a turn ending, the hero stepping or attacking) and calls operations on the game (placing terrain, objects and monsters, showing messages, keeping its own saved state). Your engine implements the host side of this API. It is tested by checking that the supplied Quendor module, a five-level Sokoban replacement, runs faithfully: every screen and PRNG call of a Quendor game must match the reference. Quendor's state also travels in Livesnap saves and rolls back with undo. The full specification is [extensions/API.md](extensions/API.md), and the Quendor code is in [extensions/quendor/](extensions/quendor/index.mjs).

### Undo and redo

Undo rolls the whole game back by a number of player moves: all gameplay since that point is undone, and all PRNG state is rewound to that same point. Redo replays undone moves. For example, playing moves `A B C D E F`, then `#undo 5`, then `B C G` plays the same game as `A B C G`: the same screens, PRNG calls and state, except that the hero's conduct records that undo was used.

A player move is one completed command at a top-level command boundary (`phase === 'command'`). A command that asks questions or opens menus along the way is one move, however many keys it takes, and so is a command with a numeric count typed before it. Commands that take no game time, such as `^R` redraw (`'\x12'`), are also moves. History begins at the first command prompt. Importing a Livesnap starts a fresh undo history at the restored boundary. The saved undo preference and conduct carry over.

Undo earns up to 15 points for correct behavior and 10 for performance. Aim for an interactive restore within 10 ms. The benchmark and command rules are in [UNDO.md](UNDO.md).

- Retain exactly `config.historyLimit ?? 100` moves.
- **`OPTIONS=undo` / `OPTIONS=!undo`:** Undo is on by default. With `!undo`, `^Z` is NetHack's suspend command (*"Suspend command not available."*), and bare `#undo` and `#redo` do nothing and are not moves; history is still recorded, and reachable once undo is turned back on.
- **Controls:**
  - `^Z` (`'\x1a'`, or `^Y` `'\x19'` when `number_pad:-1` swaps `y` and `z`), optionally preceded by a positive decimal count (`87^Z`), at a top-level command boundary rolls back that many moves (or as many as retained). At a top-level command boundary, or right after a count typed there (`87`, or `n87` with the number pad on, even though the observation then reports `phase: 'prompt'`), `^Z` undoes. Anywhere else (answering a prompt, or partway through a command such as `F` waiting for a direction) it is an ordinary keystroke read by that prompt or command, and it undoes nothing.
  - `#undo [N]` and `#redo [N]` undo or redo `N` moves; a bare `#undo` or `#redo` is the same as `#undo 1` or `#redo 1`. They run through the ordinary extended-command parser without autocompletion (so `#u` still completes to `#untrap`, and `#r` stays ambiguous between `#ride` and `#rub` exactly as upstream); canceling the prompt (`Esc`, empty `Enter`, or canceling the `extmenu` menu) leaves history and the redo tail intact, and at the tip of history keeps the settled post-cancel screen.
- Undo and redo return the settled command-boundary `screen` and `turn` directly. They run no gameplay, so the observation lists no PRNG calls and no animation frames (`rng: []`, `animationFrames: []`).
- Any new move (any command that returns to the prompt, free ones such as `i` or `^R` included) while undone moves sit ahead clears that redo tail and increments the hero's undo conduct (`conduct.reserved1` in [state/FIELDS.md](state/FIELDS.md)) before running the replacement command (replayed redo keeps that branch marker once without incrementing again).

### Reference NetHack C Checkpoint

All Base behavior corresponds to pinned NetHack C commit [`f08b2abe387955a52602b0e2e9495f402bd9b703`](https://github.com/davidbau/NetHack/compare/16ff59115...f08b2abe387955a52602b0e2e9495f402bd9b703) (1,197 post-5.0.0 upstream commits plus 45 additional curated fix commits relative to Phase I's `16ff59115`). Five recording-build details are visible in sessions:

1. `#undo` and `#redo` exist in the extended-command table (un-autocompleted) and boolean option `undo` (default `true`) appears in the options menu.
2. `perm_invent` and `perminv_mode` appear as settable options in the tty options menu.
3. The status line clears shrinking right-aligned conditions under `statuslines:3`.
4. Development-only `shop_keeper()` readiness messages during level creation are compiled out, as in release builds.
5. The port name is pinned to `PORT_ID "Teleport"` (and the build date to `May  2 2026 12:00:00`), so the startup banner reads *"Version 5.0.1-0 Teleport Work-in-progress, built May  2 2026 12:00:00."* and `V` shows *"Teleport NetHack Version 5.0.1-0 Work-in-progress - last build May  2 2026 12:00:00."*, which wraps onto a second top-line row ending in `--More--`. The judge ignores a row's text from "Version" onward, but not the text before it or the wrapped row.

The repository's `nethack-c/` recorder (`bash nethack-c/build-recorder.sh`) builds this checkpoint with these five differences, so a session you re-record with `node scripts/record-session.mjs` matches the judge's Base recording of it. Because Phase I is frozen and will not be scored again, this Phase II C build replaces Phase I's 5.0.0 baseline (`frozen/score.sh`, old session recordings and 5.0.0-pinned regression checks) as the ground truth.

### Launch `config` and `observation`

- `config`: `{ seed, datetime, tzOffset, nethackrc, jsModules?, unix_username?, configfile_path?, historyLimit? }`
  - `seed`: safe integer PRNG seed.
  - `datetime`: 14-digit `"YYYYMMDDhhmmss"` string, the game's clock.
  - `tzOffset`: integer minutes to add to the local `datetime` to obtain UTC. For example, 09:00 with `tzOffset: 300` is 14:00 UTC.
  - `nethackrc`: string, the game's options file.
  - `jsModules`: optional array of `{ id, entry, files }`, one per configured extension module.
    - `files` maps safe relative `.mjs` paths to UTF-8 module sources, and `module.json` to the module's static listing ([extensions/API.md](extensions/API.md), *Module identity and loading*); `entry` names the module's entry `.mjs` path in `files` (such as `"index.mjs"`).
    - List every module from its `module.json`, and load only the enabled modules' code, once the selection is final. Store and load these dynamically in memory (for example, resolving relative imports within `files` to `data:text/javascript;base64,...` URLs for `import()`, which works in both browsers and Node without filesystem writes or Node-only module hooks), without hard-coding Quendor by name or pre-bundling private puzzle logic.
    - An exported record's `config.jsModules` lists only the modules enabled in the game (none when none is).
    - `importLivesnap(record, config)` must refuse (throw) a record unless its modules are configured in `config`, in the same order, with the same bytes and identities, and its other settings match (ignoring `config.historyLimit`, which is a host session setting never stored in `record.config`); modules the record leaves out stay installed but disabled.
  - `unix_username`: optional string, the account name NetHack's sysconf checks see (`WIZARDS`, `EXPLORERS`, `SHELLERS`, …). It is never the player name: without `name` in `nethackrc` the game asks *"Who are you?"*. When omitted, no account matches any list except `*`.
  - `configfile_path`: optional string, the options file's pathname, which NetHack prints in option help, options-file error messages and `#saveoptions`; default `/home/rodney/.nethackrc`.
  - `historyLimit`: optional integer `1..250` (default `100`) overriding the retained undo window, for testing overflow. An exported `record.config` holds `seed`, `datetime`, `tzOffset` (`0` if omitted from the launch `config`) and `nethackrc`, plus `unix_username` and `configfile_path` when the launch gave them. It holds `jsModules` only when at least one module is enabled; otherwise the key is omitted, never `[]`. `historyLimit` is never recorded.
- `observation`: `{ phase, turn, screen, rng, animationFrames }`, returned by `createSession`, `importLivesnap` and each `session.step(key)`.
  - `phase`: where the game stands after the key, that is, what will read the next key:
    - `'command'`: a top-level command boundary. The key's effects are complete, and NetHack's command reader `parse()` takes the next key, which starts a new command. This is the only moment a game can be saved (`exportLivesnap`) and the only kind of undo point.
    - `'prompt'`: any other wait for a key: a menu, `--More--`, a direction or text input, the rest of a command after a prefix (`F`, `m`, `g`, `G`), and a count partway through being typed (after `2`, or after `n` with the number pad on), since a count begins a command.
    - `'terminal'`: the game has ended or been saved.
  - `turn`: non-negative integer (`game.moves`).
  - `screen`: closed object `{ cells, cursor }` (extra own properties fail strict judge validation).
    - `cells`: `24` rows × `80` closed `{ ch, color, attr }` objects (no extra properties such as `fg`, `bg`, or `glyph`).
      - `ch`: one non-surrogate Unicode scalar, with `DECgraphics` decoded to Unicode.
      - `color`: `'default'`, a palette index `0..255` (`0..7` are ANSI 30–37 and `8..15` bright ANSI 90–97, distinct from `'default'`), or lowercase `'#rrggbb'`.
      - `attr`: bitmask `0..7`, with `1` inverse, `2` bold, `4` underline.
      - The recording terminal is `xterm-256color` (`colorcount` 256). Recorded colors are `'default'` or `0..15`. Dim, blink and italic have no bit, so such cells report `attr` 0.
    - `cursor`: closed object `{ row, col, visible }`, with zero-based row and column. `visible` is always `true`, animation frames included: the recording does not track NetHack's cursor hiding.
  - `rng`: dense array (always present, never `undefined`) of canonical PRNG calls consumed since the previous observation, each matching `/^(?:rn2|rnd|rn1|rnl|rne|rnz|d)\(-?\d+(?:,-?\d+)?\)=-?\d+$/` (e.g. `"rn2(10)=4"`, `"d(2,6)=7"`) in return order with decimal arguments and no spaces or caller annotations. `rn1(x,y)` logs its inner `rn2(x)`; `d(n,x)` logs one result for the whole roll; `rne(x)`, `rnl(x)`, and `rnz(i)` log their inner `rn2`/`rne` draws before their own result. Display-only PRNG calls (`rn2_on_display_rng` / `~drn2`) MUST NOT be logged. Include startup calls in the launch observation. `importLivesnap`, undo and redo return `rng: []`.
  - `animationFrames`: array of the intermediate screens `{ cells, cursor }` drawn during animations since the last observation (`[]` when none). `importLivesnap`, undo, and redo return `animationFrames: []`. Each frame is the screen at one call of NetHack's `delay_output()`, in order, and all of them come before `screen`. Frames carry no timing: NetHack's tty pauses about 50 ms at each, but for fast scoring the judge does not add or expect any delay.

---

## Scoring

Your Phase II correctness score runs from `0` to `100`, divided equally across four `25`-point components:

- **Base (25 points):** Positional screen parity (including cursor position/visibility and logical `animationFrames` in order before each settled screen) during private ordinary NetHack gameplay sessions.
- **Extension (25 points):** Positional screen parity across private gameplay sessions with the Quendor module enabled.
- **Livesnap (25 points):** Semantic comparison of exported `exportLivesnap()` saves at marked moments across ordinary and Quendor games (`12.5` points) and, independently, loading supplied reference saves into fresh engine instances via `importLivesnap()` and matching screens along short continuations (`12.5` points). A failed export does not prevent import credit, and save provenance is not tested. Some sessions also reload your own save (export, close, import that record, export again; see [state/FIELDS.md](state/FIELDS.md)). A reload earns no points of its own, but if its import fails the session stops there, so its later screens earn nothing. Note that the judge imports `phase2-adapter.mjs` once per worker and runs sequential `createSession()` / `importLivesnap()` → `step()` → `close()` sessions in the same process and ES module graph (leaving no stale module-level state after `close()`); serialized `exportLivesnap()` records are capped at 32 MiB and `exportLivesnap()`, `importLivesnap()`, and `close()` are bounded by a 10-second checkpoint timeout.
- **Undo (25 points):** Different-decision branches earn up to 10 points for screen parity, including what happens when you try to redo after taking a different action. Additional undo/redo probes earn up to 5 points. The remaining 10 measure performance while retaining history and restoring earlier positions.

Screens are compared at the same position throughout each session, so a later match still earns credit; each excess screen beyond the reference length costs one matched screen, down to zero for that session. Animation frames count once per image, and a frame that repeats the one before it still counts. PRNG calls are logged and checked for exact-replay diagnostics, earning no separate correctness points. Checkpoint export and resume observations score inside **Livesnap** without inflating **Base** or **Extension** screen totals. [state/FIELDS.md](state/FIELDS.md) specifies how portable saves are canonicalized and compared.

Your ranked total score is your `0–100` correctness score multiplied by a maintainability factor between `0` and `1`: `(Delta Efficiency + Diff Readability) / 100`. Delta Efficiency (`0–50`) measures the size of your code changes since Phase I (`phase2/`, `REFLECTION.md`, and `phase2-participant.json` are excluded), and Diff Readability (`0–50`) measures how clearly a reader can answer questions about how your Livesnap, Undo, and Extension changes work. Correctness and Delta Efficiency are measured for every revision the judge checks; Diff Readability is measured once a week. Until a revision's own readability has been measured, its total uses your team's newest Diff Readability result measured under the current kit and is marked provisional; a team that has not yet been measured is scored at an assumed `25` of `50`.

**Calculate your Delta Efficiency.** From your fork's root, run `node phase2/score-diff.mjs PHASE_I_COMMIT`, substituting your SHA from the [official Phase I checkpoint table](FINALISTS.md). The calculator compares that commit with HEAD. To score an earlier committed revision, pass its SHA as the second argument. It reads the kit's file hashes from `upstream/phase2` when present, or from `phase2/` in `HEAD` otherwise, to identify unchanged supplied files. Uncommitted edits are outside the comparison.

Let `B` be the added bytes in the normalized diff of your selected source files, including your adapter. Deletions cost zero. The judge strips code comments and normalizes whitespace while preserving literal contents. A changed binary counts at its full new size. Up to and including 262,144 bytes (256 KiB) earns all 50 points. Above that, the score is `50 × (262144 / B)^(1/4)`. For example, 512 KiB earns about 42.04 points.


When `package.json` declares `"phase2": { "sources": [...] }`, maintainability scoring measures **only** changes inside `"sources"` and `phase2-adapter.mjs` (`package.json` itself and all unselected paths such as `src/` or `test/` are excluded from both code-change size and the readability diff). Combined with the runtime filesystem sandbox above, this ensures TypeScript or generated ports count their shipping JavaScript changes once rather than counting source and emitted code twice, while guaranteeing that the scored JavaScript is the only code that runs.

## Optional submissions

For an additional gameplay challenge, design an extension you would pitch to the NetHack DevTeam as a replacement for Sokoban. It may be an improvement of Quendor, or something completely different that will be fun, well-balanced, consistent and interesting for NetHack players: a worthy addition to the venerable game. Push your extension along with your ordinary submission as the "frobozz" extension; an empty frobozz stub is provided in [`extensions/frobozz/`](extensions/frobozz/index.mjs) for you to replace. It will not be tested as part of your score.

For Best Method, submit `REFLECTION.md` by the end of the contest, midnight UTC as January 1, 2027 begins (7pm Eastern time on December 31, 2026). Tell us how you built your port and what you learned, including any work on the gameplay challenge. An informative, interesting account can be one paragraph or many pages. (The write-up does not need to be long to win Best Method, and we are not looking for a slop write-up. A high Pangram AI score could be a disadvantage.)

## Contents of `phase2/`

| Path | Purpose |
|---|---|
| [`README.md`](README.md) | Complete Phase II adapter contract, rules, scoring summary, C reference checkpoint, and file index. |
| [`BUGFIXES.md`](BUGFIXES.md) | The updated C NetHack: a link to its upstream range and the 45 curated fixes, one line each with a link to the C commit. |
| [`FINALISTS.md`](FINALISTS.md) | Each finalist's registered repository and official Phase I commit. |
| [`score-diff.mjs`](score-diff.mjs) | Calculates your Delta Efficiency locally (uses `diff/`). |
| [`UNDO.md`](UNDO.md) | The exact rules of undo and redo: moves, counts, `#undo`/`#redo` forms, redo and the undo conduct, and the `undo` option. |
| [`run-example.mjs`](run-example.mjs) | Runs the worked example against your adapter. |
| [`example/session.json`](example/session.json) | Unscored unified `mazes-phase2-case-1` worked example (ordinary Base + Quendor startup, `#version`, a single-floor Quendor action, undo/redo, Livesnap export/import). |
| [`example/base.livesnap.json`](example/base.livesnap.json) | Reference-format `mazes-phase2-session-3` Livesnap save for Game 1 (Base NetHack). |
| [`example/quendor.livesnap.json`](example/quendor.livesnap.json) | Reference-format `mazes-phase2-session-3` Livesnap save for Game 2 (`modules.v1` + `map-descriptions.v1`). |
| [`extensions/API.md`](extensions/API.md) | Normative Phase II JavaScript extension host API specification. |
| [`extensions/quendor/module.json`](extensions/quendor/module.json) | Static module listing and identity for the supplied Quendor extension. |
| [`extensions/quendor/index.mjs`](extensions/quendor/index.mjs) | Supplied Quendor five-level adventure ES module (`index.mjs` + `levels/*.mjs` submodules). |
| [`extensions/frobozz/module.json`](extensions/frobozz/module.json) | Static module listing and identity for the `frobozz` stub extension. |
| [`extensions/frobozz/index.mjs`](extensions/frobozz/index.mjs) | Empty stub extension for the gameplay challenge; replace it with your own. |
| [`state/FIELDS.md`](state/FIELDS.md) | Normative portable Livesnap (`mazes-phase2-session-3` + `nethack-livesnap-bundle-1`) field, ID, and comparison rules. |
| [`state/livesnap.schema.json`](state/livesnap.schema.json) | Complete JSON Schema 2020-12 structural profile for portable Livesnap bundles. |
| [`state/nethack-5.0.0.json`](state/nethack-5.0.0.json) | Canonical NetHack `5.0.0` ruleset key, symbol, and table registry. |
| [`state/authority.json`](state/authority.json) | Single-owner authority rules preventing conflicting state copies across parts. |
| [`state/derivations.json`](state/derivations.json) | Ordered RNG-free derived state rebuild table on `importLivesnap`. |
