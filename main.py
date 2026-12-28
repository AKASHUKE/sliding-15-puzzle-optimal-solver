#!/usr/bin/env python3
"""Sliding 15-Puzzle Blitz: Fastest Solver -- make.fun entrypoint.

Reads a solvable 4x4 board (tiles 1..15, 0 = blank) and prints the
minimum number of single-tile slides to reach 1..15,0.

Method: IDA* (iterative-deepening A*) guided by Manhattan distance
plus linear conflicts (each conflicting pair in its goal row/column
forces at least two extra moves). Both terms are admissible, so the
first solution found at the tightest bound is optimal. Manhattan
distance is maintained incrementally (only the slid tile's term
changes), moves are ordered by resulting Manhattan distance, and the
reverse of the previous slide is never tried.

This is the Python entrypoint (main.py); main.ts is an equivalent
TypeScript implementation of the same solver. Pure standard library.
"""

import os
import re
import sys

SIZE = 4
CELLS = SIZE * SIZE

# Goal row/column for each tile value (tile t belongs at index t-1).
GOAL_ROW = [0] * CELLS
GOAL_COL = [0] * CELLS
for _tile in range(1, CELLS):
    GOAL_ROW[_tile] = (_tile - 1) // SIZE
    GOAL_COL[_tile] = (_tile - 1) % SIZE

# MANHATTAN[tile][pos]: grid distance from pos to the tile's goal cell.
MANHATTAN = [
    tuple(
        abs(pos // SIZE - GOAL_ROW[tile]) + abs(pos % SIZE - GOAL_COL[tile])
        for pos in range(CELLS)
    )
    for tile in range(CELLS)
]

# Blank moves available from each cell (neighbour cell indices).
NEIGHBOURS = []
for _pos in range(CELLS):
    _r, _c = divmod(_pos, SIZE)
    _list = []
    if _r > 0:
        _list.append(_pos - SIZE)
    if _r < SIZE - 1:
        _list.append(_pos + SIZE)
    if _c > 0:
        _list.append(_pos - 1)
    if _c < SIZE - 1:
        _list.append(_pos + 1)
    NEIGHBOURS.append(tuple(_list))
NEIGHBOURS = tuple(NEIGHBOURS)

FOUND = -1
INF = float("inf")


def linear_conflict_penalty(board):
    """Twice the number of linear conflicts.

    Pairs of tiles sitting in their goal row (column) but in reversed
    goal-column (goal-row) order: at least one of each pair must step
    aside and come back, costing at least two extra moves.
    """
    conflicts = 0
    # Rows.
    for r in range(SIZE):
        base = r * SIZE
        for c1 in range(SIZE):
            t1 = board[base + c1]
            if t1 == 0 or GOAL_ROW[t1] != r:
                continue
            g1 = GOAL_COL[t1]
            for c2 in range(c1 + 1, SIZE):
                t2 = board[base + c2]
                if t2 == 0 or GOAL_ROW[t2] != r:
                    continue
                if g1 > GOAL_COL[t2]:
                    conflicts += 1
    # Columns.
    for c in range(SIZE):
        for r1 in range(SIZE):
            t1 = board[r1 * SIZE + c]
            if t1 == 0 or GOAL_COL[t1] != c:
                continue
            g1 = GOAL_ROW[t1]
            for r2 in range(r1 + 1, SIZE):
                t2 = board[r2 * SIZE + c]
                if t2 == 0 or GOAL_COL[t2] != c:
                    continue
                if g1 > GOAL_ROW[t2]:
                    conflicts += 1
    return conflicts * 2


def is_solvable(board, blank):
    inversions = 0
    for i in range(CELLS):
        bi = board[i]
        if bi == 0:
            continue
        for j in range(i + 1, CELLS):
            bj = board[j]
            if bj != 0 and bj < bi:
                inversions += 1
    # Even width: solvable iff inversions + blank row from bottom is odd.
    blank_row_from_bottom = SIZE - blank // SIZE
    return (inversions + blank_row_from_bottom) % 2 == 1


def solve_optimal(start):
    board = list(start)
    try:
        blank = board.index(0)
    except ValueError:
        raise ValueError("board has no blank (0) tile")
    if not is_solvable(board, blank):
        return -1

    manhattan = 0
    for pos, tile in enumerate(board):
        if tile != 0:
            manhattan += MANHATTAN[tile][pos]
    if manhattan == 0:
        return 0

    sys.setrecursionlimit(10000)

    # Depth-first search bounded by f = g + h. Returns FOUND when the
    # goal is reached, otherwise the smallest f that exceeded the
    # bound (the next iteration's bound).
    def dfs(g, bound, blank_pos, prev_blank, md):
        f = g + md + linear_conflict_penalty(board)
        if f > bound:
            return f
        if md == 0:
            return FOUND

        # Generate candidate slides, best (lowest Manhattan) first.
        candidates = []
        for frm in NEIGHBOURS[blank_pos]:
            if frm == prev_blank:  # never undo the last slide
                continue
            tile = board[frm]
            next_md = md - MANHATTAN[tile][frm] + MANHATTAN[tile][blank_pos]
            candidates.append((next_md, frm, tile))
        candidates.sort()

        min_next = INF
        for next_md, frm, tile in candidates:
            board[blank_pos] = tile
            board[frm] = 0
            result = dfs(g + 1, bound, frm, blank_pos, next_md)
            board[frm] = tile
            board[blank_pos] = 0
            if result == FOUND:
                return FOUND
            if result < min_next:
                min_next = result
        return min_next

    bound = manhattan + linear_conflict_penalty(board)
    while True:
        result = dfs(0, bound, blank, -1, manhattan)
        if result == FOUND:
            return bound
        if result == INF:
            return -1
        bound = result


def parse_board(text):
    nums = [int(s) for s in re.findall(r"[0-9]+", text)]
    if len(nums) != CELLS:
        raise ValueError("expected 16 numbers, got %d" % len(nums))
    if len(set(nums)) != CELLS or any(n < 0 or n >= CELLS for n in nums):
        raise ValueError("board must contain each of 0..15 exactly once")
    return nums


def solve_text(text):
    return str(solve_optimal(parse_board(text)))


def main():
    """Dual-channel I/O.

    Files under $MAKEFUN_INPUT_DIR (default /input) when present,
    otherwise stdin. File mode also mirrors the answer to entry.txt,
    output.txt and a same-named .out in the output dir, and prints it.
    """
    input_dir = os.environ.get("MAKEFUN_INPUT_DIR", "/input")
    output_dir = os.environ.get("MAKEFUN_OUTPUT_DIR", "/output")

    input_file = None
    if os.path.isdir(input_dir):
        files = sorted(
            name
            for name in os.listdir(input_dir)
            if os.path.isfile(os.path.join(input_dir, name))
        )
        in_files = [n for n in files if os.path.splitext(n)[1].lower() == ".in"]
        if in_files:
            input_file = in_files[0]
        elif files:
            input_file = files[0]

    if input_file is not None:
        with open(os.path.join(input_dir, input_file), encoding="utf-8") as fh:
            text = fh.read()
        answer = solve_text(text)
        os.makedirs(output_dir, exist_ok=True)
        stem = os.path.splitext(input_file)[0]
        for name in ("entry.txt", "output.txt", stem + ".out"):
            with open(os.path.join(output_dir, name), "w", encoding="utf-8") as fh:
                fh.write(answer + "\n")
        print(answer)
    else:
        text = sys.stdin.read()
        print(solve_text(text))


if __name__ == "__main__":
    main()
