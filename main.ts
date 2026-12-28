// Sliding 15-Puzzle Blitz: Fastest Solver — make.fun entry.
//
// Reads a solvable 4x4 board (tiles 1..15, 0 = blank) and prints the
// minimum number of single-tile slides to reach 1..15,0.
//
// Method: IDA* (iterative-deepening A*) guided by Manhattan distance
// plus linear conflicts (each conflicting pair in its goal row/column
// forces at least two extra moves). Both terms are admissible, so the
// first solution found at the tightest bound is optimal. Moves are
// ordered by resulting Manhattan distance and the reverse of the
// previous slide is never tried, which keeps the search lean.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, extname, join } from "node:path";

const SIZE = 4;
const CELLS = SIZE * SIZE;

// Goal row/column for each tile value (tile t belongs at index t-1).
const GOAL_ROW = new Int8Array(CELLS);
const GOAL_COL = new Int8Array(CELLS);
for (let tile = 1; tile < CELLS; tile++) {
  GOAL_ROW[tile] = Math.floor((tile - 1) / SIZE);
  GOAL_COL[tile] = (tile - 1) % SIZE;
}

// MANHATTAN[tile][pos]: grid distance from pos to the tile's goal cell.
const MANHATTAN: Int8Array[] = [];
for (let tile = 0; tile < CELLS; tile++) {
  const row = new Int8Array(CELLS);
  for (let pos = 0; pos < CELLS; pos++) {
    row[pos] =
      Math.abs(Math.floor(pos / SIZE) - GOAL_ROW[tile]) +
      Math.abs((pos % SIZE) - GOAL_COL[tile]);
  }
  MANHATTAN.push(row);
}

// Blank moves available from each cell (neighbour cell indices).
const NEIGHBOURS: number[][] = [];
for (let pos = 0; pos < CELLS; pos++) {
  const r = Math.floor(pos / SIZE);
  const c = pos % SIZE;
  const list: number[] = [];
  if (r > 0) list.push(pos - SIZE);
  if (r < SIZE - 1) list.push(pos + SIZE);
  if (c > 0) list.push(pos - 1);
  if (c < SIZE - 1) list.push(pos + 1);
  NEIGHBOURS.push(list);
}

// Twice the number of linear conflicts: pairs of tiles sitting in
// their goal row (column) but in reversed goal-column (goal-row)
// order. At least one of each pair must step aside and come back.
function linearConflictPenalty(board: Int8Array): number {
  let conflicts = 0;
  // Rows.
  for (let r = 0; r < SIZE; r++) {
    for (let c1 = 0; c1 < SIZE; c1++) {
      const t1 = board[r * SIZE + c1];
      if (t1 === 0 || GOAL_ROW[t1] !== r) continue;
      for (let c2 = c1 + 1; c2 < SIZE; c2++) {
        const t2 = board[r * SIZE + c2];
        if (t2 === 0 || GOAL_ROW[t2] !== r) continue;
        if (GOAL_COL[t1] > GOAL_COL[t2]) conflicts++;
      }
    }
  }
  // Columns.
  for (let c = 0; c < SIZE; c++) {
    for (let r1 = 0; r1 < SIZE; r1++) {
      const t1 = board[r1 * SIZE + c];
      if (t1 === 0 || GOAL_COL[t1] !== c) continue;
      for (let r2 = r1 + 1; r2 < SIZE; r2++) {
        const t2 = board[r2 * SIZE + c];
        if (t2 === 0 || GOAL_COL[t2] !== c) continue;
        if (GOAL_ROW[t1] > GOAL_ROW[t2]) conflicts++;
      }
    }
  }
  return conflicts * 2;
}

function isSolvable(board: Int8Array, blank: number): boolean {
  let inversions = 0;
  for (let i = 0; i < CELLS; i++) {
    if (board[i] === 0) continue;
    for (let j = i + 1; j < CELLS; j++) {
      if (board[j] !== 0 && board[j] < board[i]) inversions++;
    }
  }
  // Even width: solvable iff inversions + blank row from bottom is odd.
  const blankRowFromBottom = SIZE - Math.floor(blank / SIZE);
  return (inversions + blankRowFromBottom) % 2 === 1;
}

const FOUND = -1;

function solveOptimal(start: number[]): number {
  const board = Int8Array.from(start);
  let blank = board.indexOf(0);
  if (blank < 0) throw new Error("board has no blank (0) tile");
  if (!isSolvable(board, blank)) return -1;

  let manhattan = 0;
  for (let pos = 0; pos < CELLS; pos++) {
    if (board[pos] !== 0) manhattan += MANHATTAN[board[pos]][pos];
  }
  if (manhattan === 0) return 0;

  // Depth-first search bounded by f = g + h. Returns FOUND when the
  // goal is reached, otherwise the smallest f that exceeded the bound
  // (the next iteration's bound).
  function dfs(
    g: number,
    bound: number,
    blankPos: number,
    prevBlank: number,
    md: number,
  ): number {
    const h = md + linearConflictPenalty(board);
    const f = g + h;
    if (f > bound) return f;
    if (md === 0) return FOUND;

    // Generate candidate slides, best (lowest Manhattan) first.
    const candidates: { from: number; tile: number; md: number }[] = [];
    for (const from of NEIGHBOURS[blankPos]) {
      if (from === prevBlank) continue; // never undo the last slide
      const tile = board[from];
      const nextMd = md - MANHATTAN[tile][from] + MANHATTAN[tile][blankPos];
      candidates.push({ from, tile, md: nextMd });
    }
    candidates.sort((a, b) => a.md - b.md);

    let minNext = Infinity;
    for (const cand of candidates) {
      board[blankPos] = cand.tile;
      board[cand.from] = 0;
      const result = dfs(g + 1, bound, cand.from, blankPos, cand.md);
      board[cand.from] = cand.tile;
      board[blankPos] = 0;
      if (result === FOUND) return FOUND;
      if (result < minNext) minNext = result;
    }
    return minNext;
  }

  let bound = manhattan + linearConflictPenalty(board);
  for (;;) {
    const result = dfs(0, bound, blank, -1, manhattan);
    if (result === FOUND) return bound;
    if (!Number.isFinite(result)) return -1;
    bound = result;
  }
}

function parseBoard(text: string): number[] {
  const nums = text
    .split(/[^0-9]+/)
    .filter((s) => s.length > 0)
    .map((s) => Number.parseInt(s, 10));
  if (nums.length !== CELLS) {
    throw new Error(`expected 16 numbers, got ${nums.length}`);
  }
  const seen = new Set(nums);
  if (seen.size !== CELLS || nums.some((n) => n < 0 || n >= CELLS)) {
    throw new Error("board must contain each of 0..15 exactly once");
  }
  return nums;
}

function solveText(text: string): string {
  return String(solveOptimal(parseBoard(text)));
}

// Dual-channel I/O: files under $MAKEFUN_INPUT_DIR (default /input)
// when present, otherwise stdin. File mode also mirrors the answer to
// entry.txt, output.txt and a same-named .out in the output dir.
function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

  let inputFile: string | null = null;
  if (existsSync(inputDir)) {
    const files = readdirSync(inputDir)
      .filter((name) => {
        try {
          return statSync(join(inputDir, name)).isFile();
        } catch {
          return false;
        }
      })
      .sort();
    inputFile =
      files.find((name) => extname(name).toLowerCase() === ".in") ??
      files[0] ??
      null;
  }

  if (inputFile !== null) {
    const text = readFileSync(join(inputDir, inputFile), "utf8");
    const answer = solveText(text);
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(join(outputDir, "entry.txt"), answer + "\n", "utf8");
    writeFileSync(join(outputDir, "output.txt"), answer + "\n", "utf8");
    const stem = basename(inputFile, extname(inputFile));
    writeFileSync(join(outputDir, stem + ".out"), answer + "\n", "utf8");
    console.log(answer);
  } else {
    const text = readFileSync(0, "utf8");
    console.log(solveText(text));
  }
}

main();
