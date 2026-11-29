# NetHack C behind Phase II

Phase II's Base recordings, and the reference behavior for every other task,
come from one pinned C checkpoint. This page lists exactly what that
checkpoint changes relative to Phase I, so you can find each change in the C
and make the same change in your port.

## The checkpoint

| Layer | Commits | Where to read it |
|---|---|---|
| Phase I reference | tag `NetHack-5.0.0_Release`, `16ff59115` | the Phase I kit |
| Upstream fixes since 5.0.0 | 1197 upstream commits, `16ff59115..8ac2e6ebd` (to 2026-11-07) | [compare on GitHub](https://github.com/NetHack/NetHack/compare/16ff59115...8ac2e6ebd) |
| Curated fixes | 45 commits, `8ac2e6ebd..f08b2abe3` (listed below) | [compare on GitHub](https://github.com/davidbau/NetHack/compare/8ac2e6ebd...f08b2abe387955a52602b0e2e9495f402bd9b703) |

The pinned checkpoint is `f08b2abe387955a52602b0e2e9495f402bd9b703`.
The table describes the source changes. Base recordings sample their observable gameplay effects.

Phase I scoring is frozen and behind us — Phase I will not be scored again, and this checkpoint replaces `16ff59115` as the ground truth for Phase II scoring. Because upstream and curated commits add rooms, adjust quest and Lua initialization, and fix gameplay and table details, seeded maps, PRNG sequences and generated tables legitimately shift relative to Phase I's 5.0.0 recordings, PRNG ledgers and unit tests. Do not hold back Phase II changes or pushes to preserve obsolete Phase I test expectations; re-record or update any local checks you keep against this checkpoint.

## Recording build differences

The Base sessions are recorded on a "plain" build of the checkpoint. Besides
determinism and logging patches that do not change what the game does, it
differs from upstream in five ways that a player can see:

1. **`#undo` and `#redo`** are in the extended-command table (in your port
   they undo and redo moves), and the boolean option
   `undo` (on by default) appears in the options menu. Neither command is
   autocompleted, so `#u` still completes to `#untrap`, and `#r` stays
   ambiguous between `#ride` and `#rub` exactly as upstream. The exact table
   rows and option entry are in the contest template's
   `nethack-c/patches/007-phase2-visible-deviations.patch`. Both commands are
   keyless rows flagged `IFBURIED | GENERALCMD`: `redo` ("take back an undo")
   and `undo` ("take back the last move"), and the `undo` option carries
   description `"^Z, #undo and #redo take back moves"` (`minmatch: 3`, `und`).
   `undo` is an `Advanced`, `set_in_game` boolean, so it is listed only in the
   full options menu. `^Z`
   keeps its upstream binding, so `&` followed by `^Z` still describes
   `suspend`.
2. **`perm_invent` and `perminv_mode`** are listed as settable options in the
   tty options menu, though no persistent inventory window is drawn.
3. **The status line** clears a shrinking right-indented condition under
   `statuslines:3` (without the fix, `Blind` becomes `Blindnd`).
4. **A development-build shopkeeper check** (`shop_keeper()` readiness, which
   prints messages during level creation on this pre-release checkpoint) is
   compiled out, as in release builds.
5. **The port name** is pinned to `PORT_ID "Teleport"` (the template's
   `009-port-name.patch`; `001` pins the build date), so on every host the
   startup banner reads "Version 5.0.1-0 Teleport Work-in-progress, built
   May  2 2026 12:00:00." and `V` shows "Teleport NetHack Version 5.0.1-0
   Work-in-progress - last build May  2 2026 12:00:00.", as in the
   recordings.

The contestant recorder includes all five changes. Patch
`007-phase2-visible-deviations` supplies the first four and
`009-port-name` supplies the banner's port name. Additional recording-build
patches enforce cross-host determinism and terminal defaults:

- `001-deterministic-runtime`: suppresses *"You are a very tricky wizard, it seems."* in `done(TRICKED)`, reads `ubirthday` from `getnow()`, and seeds Lua `math.randomseed(seed)`.
- `002-deterministic-qsort`: uses a deterministic index-preserving `qsort()` so equal-key elements stay in stable order.
- `006-nomux-capture`: pins tty defaults `erase = '\177'`, `kill = '\025'`, `intr = '\003'` and remaps `CLR_BLACK` to palette index `8` when `use_darkgray` is on.
- `008-portable-argument-order`: removes the macOS apple joke (printing `"Core dumped."` on all hosts) and evaluates dual-PRNG function arguments strictly left-to-right at 14 sites.

## The 45 curated fixes

Each fix is one commit with a full explanation in its message. "C memory
safety" fixes change nothing a JavaScript port can observe beyond not
crashing.

| # | Commit | Area | What changes |
|---:|---|---|---|
| 1 | [`b86120d09`](https://github.com/davidbau/NetHack/commit/b86120d0934f1d8d69614c9ed0f6107018169245) | Shops | stolen_value() treats a container that is in transit (not in your inventory) as off your person when pricing its contents (upstream issue #1701). |
| 2 | [`adc9e5c79`](https://github.com/davidbau/NetHack/commit/adc9e5c790544a72c97d46e1b5012debf15500c1) | Combat | Good armor class no longer saves you from total digestion (upstream issue #1694). |
| 3 | [`397020147`](https://github.com/davidbau/NetHack/commit/3970201471bb36853d2e6569b96e5463bca1b9d4) | Display | Farlook on a long engraving no longer overflows its description buffer. |
| 4 | [`ddf370429`](https://github.com/davidbau/NetHack/commit/ddf3704295473ded83e3bf0fcee7ef7c3d59584b) | C memory safety | nh_snprintf() no longer writes one byte before a zero-size buffer. |
| 5 | [`354f9a799`](https://github.com/davidbau/NetHack/commit/354f9a799d45e62451753aa4884b497e7e904850) | Gameplay | Studying a spellbook stops cleanly if the book is destroyed mid-study. |
| 6 | [`0067db415`](https://github.com/davidbau/NetHack/commit/0067db4151dd4ded940d5ad98b2c4b8e8bfd06df) | Gameplay | A monster eating a pyrolisk egg now explodes ("Boom!"), rolling fire damage. |
| 7 | [`703ef4c6e`](https://github.com/davidbau/NetHack/commit/703ef4c6ea9081c80ec31dafeb2754e00d0172c8) | C memory safety | hmon_hitmon() stops using a weapon that one of its helpers used up. |
| 8 | [`f6f8f9111`](https://github.com/davidbau/NetHack/commit/f6f8f9111fae208bc55485f6ff0aa5f4dee81971) | Gameplay | A wand destroyed by a temple priest's god's bolt is no longer used afterwards. |
| 9 | [`2e9bf882a`](https://github.com/davidbau/NetHack/commit/2e9bf882a059bee2b61f3b61d65d4b31a5bdfe9e) | Gameplay | A wand used up by zapping yourself is no longer touched afterwards. |
| 10 | [`ec24fe08e`](https://github.com/davidbau/NetHack/commit/ec24fe08eed928de5ca5eb800b12f1a2127bd378) | Gameplay | Dying in lava no longer reads an amulet already used up by the inventory burn. |
| 11 | [`2c822700b`](https://github.com/davidbau/NetHack/commit/2c822700b1eb6d8b75d94b88ba58641493d19953) | Gameplay | A drawbridge moving a long worm moves its tail too. |
| 12 | [`9f2a57c2b`](https://github.com/davidbau/NetHack/commit/9f2a57c2bd5b2c3a494c04c83e9c5fd7a3e83143) | Gameplay | A monster dropping worn armor into lava loses the armor's extrinsics correctly. |
| 13 | [`531d6f8a5`](https://github.com/davidbau/NetHack/commit/531d6f8a505e65f728c2d26231b897b9bdfcadda) | Gameplay | A land mine that kills your steed no longer reads the saddle it burned. |
| 14 | [`352676a12`](https://github.com/davidbau/NetHack/commit/352676a1278abe9d50042010b52df33a3b73de0e) | Gameplay | An exploding bag of holding over a hole no longer panics. |
| 15 | [`d7310be32`](https://github.com/davidbau/NetHack/commit/d7310be321ea05c4801851f0bcd4399be6df04f4) | Gameplay | An exploding bag of holding no longer panics if the hero is moved by its effects. |
| 16 | [`66746647b`](https://github.com/davidbau/NetHack/commit/66746647b1e3344a8b61b88cfd348cc12d22cbe9) | Gameplay | An arriving shape changer is reverted only after it has a place on the map. |
| 17 | [`fdb9ef05d`](https://github.com/davidbau/NetHack/commit/fdb9ef05d7083c4347b064dbd3c1db8d19b8dcd2) | Lua | A nested Lua call no longer breaks the script step limit. |
| 18 | [`03ffe7548`](https://github.com/davidbau/NetHack/commit/03ffe75486c1130d367c3fb31b38abc6b6b287b2) | Display | #overview keeps the Fort Ludios annotation when the level is flipped. |
| 19 | [`66d9a74af`](https://github.com/davidbau/NetHack/commit/66d9a74afcfa66c06f48c9c5bc988fc8f39cad27) | Gameplay | A form change during polymorph finishes the right change (nested rehumanize). |
| 20 | [`584a8cdd5`](https://github.com/davidbau/NetHack/commit/584a8cdd5fc548ca0b950280c54472e40ddba72b) | Display | #wizborn shows its died/born totals line. |
| 21 | [`85b6c1578`](https://github.com/davidbau/NetHack/commit/85b6c15783b081475e5f2ac1dd8939bdb74a67a3) | Display | Slippery fingers (Glib) updates the status line when it changes. |
| 22 | [`f8d8a8eed`](https://github.com/davidbau/NetHack/commit/f8d8a8eedab9285516039eb9e0f8c94540b310e4) | Save/restore | A restored level keeps its subroom numbers (shops in subrooms stay shops). |
| 23 | [`3c71a7ccf`](https://github.com/davidbau/NetHack/commit/3c71a7ccfb769eaaa75fd196b7bad9fa039bf10e) | Shops | alter_cost() no longer loops forever with several billing shopkeepers. |
| 24 | [`ad7d3bac2`](https://github.com/davidbau/NetHack/commit/ad7d3bac2c220040095c45337826a2875bf01300) | Gameplay | A fixed crysknife on the floor no longer re-rolls its reversion on each level load. |
| 25 | [`6631a57e7`](https://github.com/davidbau/NetHack/commit/6631a57e7f1d0385529b31e13f3c5985ed55c766) | Display | Truncating a long engraving description no longer cuts an encoded glyph. |
| 26 | [`273fe4898`](https://github.com/davidbau/NetHack/commit/273fe48984beb04eeb99e0a9d5b79c6a62d8a973) | Options | perminv_mode:none turns perm_invent off, as the Guidebook says. |
| 27 | [`cd2f5acbf`](https://github.com/davidbau/NetHack/commit/cd2f5acbff1a45e504769784a11e2258c3dc932a) | Display | statuslines:3 weapon and armor fields no longer collide with conditions. |
| 28 | [`020f0f3d2`](https://github.com/davidbau/NetHack/commit/020f0f3d20c3b70f291745320a32387b7e47b466) | Shops | Identifying a gem reprices every bill entry, even after a used-up item. |
| 29 | [`582c2955c`](https://github.com/davidbau/NetHack/commit/582c2955c600986a6fa001867681cc75fb833dbe) | Options | The key-binding menu reports a rebinding and no longer reads freed memory. |
| 30 | [`410ddee8d`](https://github.com/davidbau/NetHack/commit/410ddee8dc3e67629dc7dbd8d2337ec205f245ce) | Save/restore | Restoring a level keeps its trap, stairway, engraving and zone order. |
| 31 | [`80efa98f8`](https://github.com/davidbau/NetHack/commit/80efa98f88ea3909546fd7c488d8efaa4aca6315) | Lua | Callbacks on one event run in a fixed order (by name). |
| 32 | [`8d2de22e8`](https://github.com/davidbau/NetHack/commit/8d2de22e83726fac04c4c6d60131ee554d5f9e48) | Options | BIND=<del>:... written by #saveoptions can be read back. |
| 33 | [`c4beafd4e`](https://github.com/davidbau/NetHack/commit/c4beafd4e4b07874d6529ca6f84f6c7518e1d7af) | Save/restore | A hero hiding as a mimic keeps the disguise across save and restore. |
| 34 | [`0cf071477`](https://github.com/davidbau/NetHack/commit/0cf0714779dc9848fcb12d5fd1b9ffd841ebffdc) | Shops | Shopkeepers check the right room before blocking a doorway. |
| 35 | [`e86403aee`](https://github.com/davidbau/NetHack/commit/e86403aee746ac8a954021d25a84ce260b623859) | Level generation | The water vault's escape chest is unlocked when the escape item is glass. |
| 36 | [`7503f3352`](https://github.com/davidbau/NetHack/commit/7503f335247c478bdf82c7a8e6961ea86bc98268) | Save/restore | Monsters hiding under objects stay hidden when their level is reloaded. |
| 37 | [`723f356c0`](https://github.com/davidbau/NetHack/commit/723f356c0da519ea374f3a9004cc013ec38a8a81) | Options | A duplicate option no longer reports "via alias: (null)". |
| 38 | [`a86011cdb`](https://github.com/davidbau/NetHack/commit/a86011cdb937fe17fdbfa3719d50d3de7316c3f9) | Lua | Lua selections keep points set after a clear; cloning one with -1 no longer overflows. |
| 39 | [`0a7f33444`](https://github.com/davidbau/NetHack/commit/0a7f33444293fbc78eaab099480fe5b97f29c412) | Options | The tutorial's OPTIONS=mention_decor takes effect. |
| 40 | [`5f9fb00bc`](https://github.com/davidbau/NetHack/commit/5f9fb00bc7c1c95db67c1e321facb41248a8abd2) | Display | A message after a no-history message no longer runs past column 80. |
| 41 | [`442755653`](https://github.com/davidbau/NetHack/commit/44275565349861a57030e9344063d48ed058198c) | Lua | Lua boolean options given as strings ("yes", "no") are no longer inverted. |
| 42 | [`820d1525a`](https://github.com/davidbau/NetHack/commit/820d1525afd675d8144e208b8972f82330c10770) | Lua | des.map with rows of different lengths pads short rows instead of reading past the map. |
| 43 | [`a3582e739`](https://github.com/davidbau/NetHack/commit/a3582e7399ac0190114cd88a18d39eeb4d183472) | Gameplay | #loot after an interrupted #force no longer locks a door on another level. |
| 44 | [`e825bb714`](https://github.com/davidbau/NetHack/commit/e825bb714923d4ab449b9fef9953fde33516f701) | Inventory | Offering a carried item uses that item even when another offering lies on the altar. |
| 45 | [`f08b2abe3`](https://github.com/davidbau/NetHack/commit/f08b2abe387955a52602b0e2e9495f402bd9b703) | Shops | Buying from inventory pays for the selected item and its applicable bill entries. The shopkeeper checks the full price against cash and credit before charging. |
