# nethack-c/

The C side of the contest. Three things live here:

```
nethack-c/
├── upstream/        ← submodule: github.com/davidbau/NetHack, the Phase II reference
├── patches/         ← 8 patches: determinism, PRNG logging, screen capture,
│                      portability and the reference build's visible deviations
├── build-recorder.sh   ← builds the recorder from the pinned commit + patches
└── recorder/        ← (gitignored) built source tree and install/
```

## The reference

Phase II's C reference is commit
[`f08b2abe3`](https://github.com/davidbau/NetHack/commit/f08b2abe387955a52602b0e2e9495f402bd9b703)
of [davidbau/NetHack](https://github.com/davidbau/NetHack): upstream
NetHack through `8ac2e6ebd` (1,197 commits since the 5.0.0 release) plus 45
curated bug fixes, listed in `phase2/BUGFIXES.md`. `build-recorder.sh`
builds exactly that commit, fetching it from the fork if your `upstream/`
checkout doesn't have it yet.

A recorder built here reproduces the reference's Base recordings: the
same PRNG calls, the same screens and the same cursor at every step. Two
things differ by design, and neither is scored:

- the build-provenance text after `Version 5.0.1-0` on the version banner
  row (the recorder names your host, such as `Unix`);
- the recorder's PRNG log appends each call's caller
  (`rn2(10)=4 @ dog_move(dogmove.c:1191)`); a Phase II observation's `rng`
  carries the call alone (`rn2(10)=4`).

The Phase I recorder, which built the NetHack-5.0.0_Release tag
(`16ff59115`) with six patches, is in this repository's history: check out
`nethack-c/` from the last Phase I version of the template (the commit
before the Phase II update) if you need to re-record a Phase I session.

## You don't need to build this

To enter the contest, you don't need any C compiler at all. You're
porting NetHack 5.0 to JavaScript — the upstream submodule is the
**reference C source you're porting from**, and you read it with your
eyes, not with a compiler.

## When you would build this

You only need the recorder build if you want to:

- **Record your own debugging session.** Pin a seed + datetime, play
  any keyplan you want, get back a `.session.json` your JS port can
  be diff'd against.
- **Audit the sessions.** Verify they came from the reference commit +
  these specific patches and nothing else.
- **Cross-check live.** Run a session in C and JS side-by-side to
  see where their RNG sequences diverge.

## Build

```bash
git submodule update --init nethack-c/upstream
bash nethack-c/build-recorder.sh
```

Requires: `clang` (not gcc — see below), `make`, `bison`, `flex`, and
`ncurses` development headers.

Keep the repository at a short path. NetHack ignores an environment
value longer than 128 bytes, and the recorder's data directory
(`<repository>/nethack-c/recorder/install/games/lib/nethackdir`) is passed
in one; with a longer path the game reports
`Cannot chdir to /usr/games/lib/nethackdir`.

## Why clang specifically

C's argument-evaluation order is officially undefined, and compilers
differ: gcc evaluates right to left, and clang's order can differ between
hosts. A single line like `d(rn2(5), rn2(3))` consumes PRNG calls in
opposite orders depending on the compiler — completely scrambling the
PRNG sequence. We pin to clang, and patch `008-portable-argument-order`
rewrites every call that passes two PRNG-consuming arguments to evaluate
them left to right, as the JS port does, so the recorder's PRNG stream is
the same on every machine.

## What the patches do

See `patches/README.md` for a per-patch table. The short version:

- **Determinism**: pin date/time, pin seed, replace `qsort` with
  a stable sort, pin the build banner.
- **Observability**: log every PRNG call (three contexts: core, Lua,
  display) and capture the 24×80 terminal at every input boundary.
- **Portability**: the same PRNG stream and text on every build host,
  including the port name (`009`), so the startup banner and `V` read
  "Teleport" as in the reference recordings.
- **The reference build's four visible deviations** (`007`): the `undo`
  option and the `#undo`/`#redo` commands, `perm_invent`/`perminv_mode` in
  the options menu, the `statuslines:3` condition fix, and a development
  shopkeeper check compiled out. They are also described in
  `phase2/BUGFIXES.md`.

That's the entire delta from the reference commit. No internal
debugging machinery, no porting hints.

The build also leaves save files uncompressed (modern Linux has no
`/usr/bin/compress`, and a save that tries it prints an error) and
installs `sysconf` with debug mode open to every user, as the reference
recordings are played.

## Recording your own sessions

`scripts/record-session.mjs` re-records a session from its recipe (each
segment's seed, datetime, `.nethackrc` and keys) through the built
recorder:

```bash
node scripts/record-session.mjs input.session.json output.session.json
```

It plays each segment in the time zone its `tzOffset` names, at the
`.nethackrc` path its `configfile_path` names, and as the user its
`unix_username` names, so a re-recording matches the original whatever the
season or machine.

Once built, the recorder is just a NetHack binary that reads a few
env vars and writes a few files.

| Env var | What it does |
|---|---|
| `NETHACK_SEED=<int>` | Pin the core PRNG seed |
| `NETHACK_FIXED_DATETIME=YYYYMMDDHHMMSS` | Pin the wall clock (moon phase, hire date, shopkeeper line all derive from this) |
| `NETHACK_RNGLOG=<path>` | Write every core PRNG call as one line (`rn2(N)=M @ <caller>(file:line)`) |
| `NETHACK_RNGLOG_DISP=<path>` | Same, for the display/hallucination PRNG context |
| `NETHACKDIR=<dir>` | NetHack data files location (use the install dir) |
| `NOMUX_MARKERS=1` | Write the 24×80 screen and cursor to stdout at every input boundary |
| `TZ=<zone>` | The time zone the game's local time uses (`record-session.mjs` sets it from `tzOffset`) |
