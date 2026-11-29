# Undo and redo

This page gives the exact rules for undo and redo, including the edge cases.
[README.md](README.md) has the overview.

**Moves.** History points are the top-level command boundaries
(`phase: 'command'`). The first is the first command prompt of a new game, or
the restored boundary after `importLivesnap`. An imported game starts with
empty history and cannot be undone past its load point; its `undo` option and
undo conduct come from the save. A move is everything typed between two
boundaries: one command with all its prompts, menus and `--More--`s, plus any
count typed before it. Every command that returns to the prompt is a move,
whether or not it uses time or succeeds: `i`, `^R`, `^P`, an options change,
an unknown key, a `^A` that prints *"There is no command available to
repeat."*, an unknown extended command (*"#foo: unknown extended command."*),
and a prompt cancelled with *"Never mind."*. The one exception is the
extended-command prompt cancelled with Esc or left empty (see **Cancelling**).

**Retention.** Exactly `config.historyLimit` moves (default 100, range 1 to
250) are kept behind the current point; older ones are discarded. Asking to
undo or redo more moves than are available goes as far as possible, silently.

**`^Z`.** At a command boundary with undo on, `^Z` (`'\x1a'`) undoes one move;
with `number_pad:-1`, which swaps `y` and `z`, the undo key is `^Y`
(`'\x19'`) and `^Z` keeps its rush meaning. The undo key never reaches the
game. A decimal count typed first (`87^Z`, leading zeros allowed) undoes that
many moves, and the count's keys and any *"Count: 87"* display are discarded.
With `number_pad` on (1 to 4), digits are movement keys, so the count is typed
after `n`, as for any command (`n87^Z`). A bare `n^Z` (no digits after `n`)
undoes 1 move, while an all-zero count (`0^Z` or `n0^Z`) is not an undo: the
game receives `^Z`. Count recognition matches raw `'0'..'9'` characters
(preceded by literal `'n'` with `number_pad`), so editing a count with
Backspace (`5<BS>^Z`) cancels the count and sends `^Z` to the game. Anywhere else, in a prompt, a menu, or after a
prefix such as `F`, `^Z` is an ordinary key for whatever is reading input (`F`
then `^Z` prints *"The 'F' prefix should be followed by a movement
command."*). Startup prompts also read their own keys, before history begins. At a command
boundary with undo off and the ordinary key bindings, `^Z` is
NetHack's suspend command, which prints *"Suspend command not available."*
(and nothing if repeated at once, since that message is not repeated); that
`^Z` is itself a move.

**`#undo` and `#redo`.** These are extended commands that are never
autocompleted (`#u` still completes to `#untrap`, and `#r` stays ambiguous
between `#ride` and `#rub` exactly as upstream). Bare `#undo`
and `#redo` mean 1. A count is one space and then decimal digits worth at
least 1 (`#undo 87`); repeated spaces are collapsed (any leading numeric prefix
typed before `#`, such as `3#undo`, is ignored). `#undo 0`, `#undo x` and
other forms are unknown commands (*"#undo 0: unknown extended command."*), and
that line is a move. With nothing to undo or redo, nothing changes: the
screen returns to how it was before `#` was typed.

**What undo and redo show.** Undo, redo and a no-op `#undo` or `#redo` return
the screen and turn of the boundary reached, exactly as originally shown, top
line included. They run no gameplay, so the observation reports no PRNG calls
and no animation frames: its `rng` and `animationFrames` are empty arrays.

**Redo and branching.** Undone moves wait to be redone, and `#redo N` replays
them. The first new move (as defined above) discards every waiting move, after
which redo does nothing. Undo, redo and a cancelled extended-command prompt do
not discard them.

**Undo conduct.** When the first key of a move that discards waiting moves is
typed (in other words, when you resume play after a string of undos),
`conduct.reserved1` goes up by one before that key is played, using no time
and no PRNG. If later in the game you undo other moves and resume,
`conduct.reserved1` will continue to rise. However, if an after-undo move is
later itself undone, the count goes back down with it. Redo replays a move with the mark it was first played with, so redo never
changes the count by itself. While the count is above zero, `#conduct` lists
*"You have used undo once."* (*"twice"*, *"thrice"*, *"N times"*, from
`N_times()`, `insight.c:363`) as its last conduct line: after the wishes lines
and after the Sokoban line when that is shown, just before the achievements
(`insight.c:2231`). The end-of-game disclosure prints the same line in the past
tense, *"You used undo once."*.

**Cancelling.** Esc on an empty line (if text was typed, the first Esc only
erases it and the prompt stays, as in NetHack's tty `getline.c`), or Enter on an
empty line, at the extended-command prompt
(including after viewing `#?` help and pressing Esc on the re-prompt, or cancelling the `extmenu` menu) is not a move. If moves are waiting to be
redone, the screen returns to how it was before `#`, and the waiting moves stay.
Otherwise the screen after the cancel stays (the prompt erased), and the keys
join the previous move, so redoing that move ends on the same screen. With no
previous move (the first boundary, or just after an import), the screen after
the cancel becomes the starting point: undoing back to the start shows it.

Once a game reaches `phase: 'terminal'`, undo and redo are no longer available.

**The `undo` option.** A boolean, on by default, saved as
`settings.historyEnabled`, set in the rc file or in the full options menu
(*"'undo' option toggled off."*). Because `undo` and `redo` are excluded from autocompletion, `OPTIONS=extmenu` omits both from the `#` command menu. While `undo` is off, history is still recorded,
but `^Z` suspends, and bare `#undo` and `#redo` behave like a no-op `#undo`:
they are not moves, they keep any waiting moves, and the screen returns to how
it was before `#` was typed (`rng: []`). The counted forms are
unknown commands, since counts are recognized only while undo is on. Changing
the option is itself a move, so the first `^Z` after turning undo back on
takes back that change and leaves undo off again; `2^Z` or `#undo 2` reaches
the moves made while it was off.

**The 10 performance points.** The judge drives the same `session.step(key)`
interface a player uses. It times forward play with history enabled (“capture”)
and the counted undo that returns to the starting position (“restore”). It also
checks that playing forward again and using redo reproduce the expected
observations. Startup and initial Livesnap import are outside the timed intervals.
After warmup, and before the timed samples, the judge plays a number of `^R`
moves set by the workload, so history already holds moves while timing runs;
resident memory growth is measured from before those moves. The timed undo is
a counted `^Z`, and the redo check types `#redo N` and Enter.

For each workload the judge runs the reference immediately before and after
your engine on the same machine. It averages the two reference 95th-percentile
times and treats an average below 0.1 ms as 0.1 ms. Full capture credit allows twice the
reference capture time. Full restore credit allows the larger of 10 ms and
twice the reference restore time. Each doubling above an allowance costs a
quarter of that measure’s credit. The lower of the two credits counts.

A workload earns performance credit when its behavior checks pass and it stays
within both memory allowances. Peak resident memory may be up to four times the
larger reference peak. Resident memory growth after warmup may be up to eight
times the larger of 64 MiB and the growth measured on either reference run.
The 15 points for undo/redo screen correctness are scored separately.

**Time and size limits.** A scored replay session has 60 seconds in total, from
launch through every step (there is no per-step limit). Each performance
workload, including warmup, has 120 seconds in total; a timeout or any failed
behavior check earns no credit for that workload. Also, each `exportLivesnap()`,
`importLivesnap()`, or `close()` checkpoint call has 10 seconds, and serialized
`exportLivesnap()` JSON is capped at 32 MiB.
