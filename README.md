# Sliding 15-Puzzle Blitz: Fastest Solver

[![make.fun · u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)
[![rank](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/AKASHUKE/sliding-15-puzzle-optimal-solver/rank.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)
[![reward](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/AKASHUKE/sliding-15-puzzle-optimal-solver/reward.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)

Given a solvable 4x4 sliding puzzle (tiles 1-15, `0` is the blank), print the
minimum number of single-tile slides needed to reach `1 2 ... 15 0` — one
integer, nothing else.

## Algorithm

IDA\* (iterative-deepening A\*) with an admissible heuristic, so the answer is
provably optimal:

- **Manhattan distance** — sum over tiles of grid distance to the goal cell,
  maintained incrementally (only the slid tile's term changes per move).
- **Linear conflicts** — two tiles sitting in their goal row (or column) in
  reversed order force at least two extra moves per conflicting pair; the
  penalty is added on top of Manhattan distance.
- **Move ordering** — candidate slides are tried lowest-Manhattan first, and
  the reverse of the previous slide is pruned, which cuts the search tree
  hard without affecting optimality.
- A parity check rejects unsolvable boards up front (`-1`); a solved board
  answers `0` immediately.

The sample board solves to `9`.

## Run

```sh
printf '2 3 7 4\n1 5 0 8\n9 6 10 12\n13 14 11 15\n' | node main.ts
# 9
```

Dual-channel I/O: if `$MAKEFUN_INPUT_DIR` (default `/input`) contains a
regular file (`.in` preferred), the board is read from it and the answer is
written to `$MAKEFUN_OUTPUT_DIR` (default `/output`) as `entry.txt`,
`output.txt` and a same-named `.out`, and also printed to stdout. Otherwise
the board is read from stdin and only the integer is printed.
