# NetHack 5.0 recorder patches

Ten patches that turn the Phase II reference source (commit `f08b2abe3`
of github.com/davidbau/NetHack) into a deterministic, reproducible
"recorder" build whose run-to-run behavior is exactly what the JS port has
to match.

| # | Patch | What it does | Why it's needed |
|---|---|---|---|
| 001 | `deterministic-runtime` | Pin date/time and RNG seed via env vars (`NETHACK_FIXED_DATETIME`, `NETHACK_SEED`); pin the build banner's date | Time-of-day affects moon phase, shopkeeper greetings, hire date — non-determinism unless pinned |
| 002 | `deterministic-qsort` | Replace `qsort` with a stable sort | Tie-breaking order in standard `qsort` varies by libc implementation |
| 003 | `rng-log-core` | Log every `rn2/rnd/rne/rnz/rnl/rn1/d` call to `NETHACK_RNGLOG` | Core PRNG — first of three contexts the port has to reproduce |
| 004 | `rng-log-lua-context` | Tag Lua-side PRNG calls with their `<file>:<line>` source location | Lua scripts (special levels) use the same PRNG; need to know which call is which |
| 005 | `rng-display-logging` | Log the third PRNG context (display/hallucination) to `NETHACK_RNGLOG_DISP` | Hallucination uses a separate stream so it doesn't perturb gameplay RNG |
| 006 | `nomux-capture` | Capture the 24×80 terminal and cursor at every input boundary (`NOMUX_MARKERS=1`), raw output included | Need exact terminal contents at every input boundary, with no terminal multiplexer |
| 007 | `phase2-visible-deviations` | The `undo` option and `#undo`/`#redo` rows, `perm_invent`/`perminv_mode` in the options menu, the `statuslines:3` condition fix, a development shopkeeper check compiled out | The reference build has these four visible differences from upstream |
| 008 | `portable-argument-order` | Evaluate PRNG-consuming call arguments left to right at 14 call sites; the UNIX apple joke on every host | The same PRNG stream and text on every build host |
| 009 | `port-name` | Pin `PORT_ID` to `Teleport` | The version banner reads the same as the reference build's on every host |
| 010 | `fmt-ptr-placeholder` | Print `<ptr>` (or `<null>`) for every pointer `fmt_ptr()` formats, in place of the address | `#timeout`, `#lightsources` and other wizard-mode screens print addresses, which ASLR changes on every run, so no recording matches another run of C, let alone a port |

## Apply

```bash
bash ../build-recorder.sh    # one-shot: fetches the pinned commit, applies patches, builds
```

Or by hand, from a tree of the pinned commit, in order:

```bash
for p in ../patches/*.patch; do git apply --recount "$p"; done
```

`--recount` matters: the patches carry explanatory text between their
sections, and their hunk line counts are fixed up on apply.

## What's NOT in here

These patches are **only what the contest needs**. They produce a
build whose externally-observable PRNG sequence and screen output
are deterministic and match the reference recordings. They do **not**
add internal debugging hooks (event logs, map-state hashing, etc.).
