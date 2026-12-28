# Building phases side by side

Phase 0 is not parallel. Everything uses its loop, input and state, so finish and
tag it first. The one exception is Phase 3's Blender and style work, which has no
code.

## The order

| Stage | Main work | Side work | Blender, any time |
|---|---|---|---|
| A | Phase 0 | nothing | Phase 3 Steps 1 and 3 |
| B | Phase 1 Steps 1 to 5 | Phase 2 Steps 1 to 4 | Phase 3 Step 3 |
| C | Phase 1 Steps 6 and 7 | Phase 3 Steps 2, 4 and 5 | Phase 3 Step 5 |
| D | Phase 2 Steps 5 to 7 | Phase 3 Steps 6 to 8 | Phase 3 Step 9 models |
| E | Phase 3 Steps 9 and 10 | | |

- Run **two coding sessions at most**. I have to understand and write parts of
  both, so my attention is the limit, not Claude's speed.
- If one is stuck, finish it before starting anything new.
- Phase 1 Step 4 is the hardest step in the project. Pause the side work for it.

## One folder per phase

A **Git worktree** is a second folder of the same repository on its own branch.
The sessions cannot overwrite each other's files.

Everything must be committed on `main` first, including the plans and
`.claude/skills/`. Then, from the `racing-sim` folder:

```bash
git worktree add ../racing-sim-car -b phase-1-car
git worktree add ../racing-sim-tracks -b phase-2-tracks
```

When Stage C starts:

```bash
git worktree add ../racing-sim-look -b phase-3-look
```

In each new folder, run `npm install` once, then `claude`. Check that `/config`
still has the Learning output style. The `racing-sim` folder stays on `main`, and
I use it only for merging and playing the combined game.

`npm run dev` can run in several folders at once. Vite picks a different port for
each, so check the address before testing.

## After every finished step

1. In the phase folder, commit, then bring in the other phase's work:
   `git merge main`
2. Run the tests, run `npm run build`, and drive the car.
3. In the `racing-sim` folder: `git merge phase-2-tracks` (or whichever branch).
4. Play it there for a minute, then `git push`.

Merge after each step, not at the end of a phase. Small merges are easy and big
ones are painful. When a phase is done, tag `main`, then run
`git worktree remove ../racing-sim-tracks`.

## Who owns which files

| Files | Owner |
|---|---|
| `src/sim/` car files, `src/data/cars/` | Phase 1 |
| `src/sim/track/`, `src/sim/world.ts`, `src/data/tracks/`, `src/render/track.ts`, `editor.html` | Phase 2 |
| `src/render/` lighting and effects, `src/ui/hud*`, `src/audio/`, `public/`, `art/` | Phase 3 |

These are shared, so expect small conflicts:

| Shared file | Who touches it | Rule |
|---|---|---|
| `src/main.ts` | everyone | Only wiring. Put real code in its own file and add one line here |
| the car's render file | Phase 1 Steps 2 and 5, Phase 3 Step 4 | Finish those Phase 1 steps first, or merge right after each |
| the camera file | Phase 1 Step 2, Phase 3 Step 6 | Phase 1 adds the switch, then Phase 3 replaces the chase view |
| `src/ui/debug.ts` | Phases 1 and 2 | Each phase adds its own section |
| `stepCar` | Phase 1, then Phase 2 Step 6 | Phase 2 waits until Phase 1 Step 5 is merged |
| `LEARNING.md`, `README.md` | everyone | On a conflict, keep both parts |
| `package-lock.json` | everyone | On a conflict, fix `package.json`, then run `npm install` |

If there is a conflict, paste this into Claude Code: *"Explain both sides of this
merge conflict and what each was trying to do. Suggest a fix, then wait for my
OK."*

## Replace "Current phase" in CLAUDE.md with this

One line no longer fits, because each branch works on a different phase. Do this
on `main` before making the worktrees:

```
## Current phase
Several phases are built side by side. Read PARALLEL.md, then run
`git branch --show-current` to find which plan to follow:
- `phase-1-car`: PHASE-1.md
- `phase-2-tracks`: PHASE-2.md
- `phase-3-look`: PHASE-3.md
- `main`: merging and testing only. Do not build features here.
Work only on this branch's phase and its files. Before each step, check that the
steps it needs from other phases are already merged. If not, stop and tell me.
```

PHASE-1.md asks for its own one-line version of this. Use this one instead.
