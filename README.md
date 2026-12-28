# Sliding 15-Puzzle Blitz: Fastest Solver

[![make.fun · u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)
[![rank](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/AKASHUKE/sliding-15-puzzle-optimal-solver/rank.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)
[![reward](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/AKASHUKE/sliding-15-puzzle-optimal-solver/reward.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)

Given a solvable 4x4 sliding puzzle (tiles 1-15, `0` is the blank), print the
minimum number of single-tile slides needed to reach `1 2 ... 15 0` — exactly
one integer on stdout, with no extra prose.

## Algorithm

IDA\* (iterative-deepening A\*) with an admissible heuristic, so the first
solution found at the tightest bound is provably optimal:

- **Manhattan distance** — the sum, over all tiles, of grid distance to the
  goal cell. It is maintained incrementally: only the slid tile's term changes
  per move, so no full-board rescan is needed at each node.
- **Linear conflicts** — two tiles in their goal row (or column) but in
  reversed order cannot both slide home directly; at least one must step
  aside and return, costing at least two extra moves per conflicting pair.
  This penalty is added on top of Manhattan distance.
- **Move ordering and pruning** — candidate slides are tried
  lowest-Manhattan first, and the reverse of the previous slide is never
  tried. Both cut the search tree substantially without affecting optimality.
- A parity check rejects unsolvable boards up front (`-1`); an already-solved
  board answers `0` immediately without entering the search.

The sample board below solves to `9`. Note the bound only ever rises to the
smallest `f = g + h` that overshot it, so no optimal depth is ever skipped.

## Run

The entrypoint is `main.py` (pure Python standard library, no third-party
dependencies); `main.ts` is an equivalent TypeScript implementation of the
same IDA\* solver with identical I/O, kept for reference.

```sh
printf '2 3 7 4\n1 5 0 8\n9 6 10 12\n13 14 11 15\n' | python3 main.py
# 9
```

Input is 16 whitespace-separated integers (0-15, each exactly once), in any
row layout. Dual-channel I/O: if `$MAKEFUN_INPUT_DIR` (default `/input`)
contains a regular file (`.in` preferred), the board is read from it and the
answer is written to `$MAKEFUN_OUTPUT_DIR` (default `/output`) as
`entry.txt`, `output.txt` and a same-named `.out`, and also printed to
stdout. Otherwise the board is read from stdin and only the integer is printed.
