import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBoardThreats,
  applyMove,
  checkWinAt,
  coordKey,
  createInitialGameState,
  jumpToMove,
  redoMove,
  undoMove,
} from './engine';
import type { CoordKey, Player } from './types';

function playSequence(
  coords: Array<[number, number]>,
  rule: 'vietnamese' | 'freestyle' = 'vietnamese',
) {
  let state = createInitialGameState({ rule, mode: 'pvp' });
  for (const [x, y] of coords) {
    const next = applyMove(state, x, y, 1000);
    assert.ok(next, `Move (${x}, ${y}) should be valid`);
    state = next;
  }
  return state;
}

test('initial sparse board starts at 15x15 centered at (0,0)', () => {
  const state = createInitialGameState();
  assert.equal(state.board.size, 0);
  assert.equal(state.bounds.minX, -7);
  assert.equal(state.bounds.maxX, 7);
  assert.equal(state.bounds.width, 15);
  assert.equal(state.bounds.height, 15);
  assert.equal(state.currentTurn, 'X');
});

test('dynamic auto-expansion grows smoothly when stone is within <=2 cells of edge', () => {
  let state = createInitialGameState({ mode: 'pvp' });
  // Place stone at (5, 0) -> distance 2 from edge maxX=7 -> must expand to maxX=8 (5+3)
  state = applyMove(state, 5, 0)!;
  assert.equal(state.bounds.maxX, 8);
  assert.equal(state.bounds.width, 16);

  // Place stone far away at (-14, 12) -> must expand minX=-17 and maxY=15
  state = applyMove(state, -14, 12)!;
  assert.equal(state.bounds.minX, -17);
  assert.equal(state.bounds.maxY, 15);
  assert.ok(state.bounds.width > 20);
  assert.ok(state.bounds.height > 20);

  // Undoing that far move shrinks bounds cleanly back
  const undone = undoMove(state, 1);
  assert.equal(undone.bounds.minX, -7);
  assert.equal(undone.bounds.maxY, 7);
  assert.equal(undone.bounds.maxX, 8);
});

test('duplicate move on occupied coordinate is rejected', () => {
  const s1 = applyMove(createInitialGameState({ mode: 'pvp' }), 0, 0)!;
  const dup = applyMove(s1, 0, 0);
  assert.equal(dup, null);
});

test('Vietnamese Caro rejects 5-in-a-row blocked on both ends, Freestyle accepts it', () => {
  const board = new Map<CoordKey, Player>();
  // O X X X X X O along y=0
  board.set(coordKey(-1, 0), 'O');
  board.set(coordKey(0, 0), 'X');
  board.set(coordKey(1, 0), 'X');
  board.set(coordKey(2, 0), 'X');
  board.set(coordKey(3, 0), 'X');
  board.set(coordKey(4, 0), 'X');
  board.set(coordKey(5, 0), 'O');

  assert.equal(checkWinAt(board, 2, 0, 'X', 'vietnamese'), null);
  const freestyleWin = checkWinAt(board, 2, 0, 'X', 'freestyle');
  assert.ok(freestyleWin);
  assert.equal(freestyleWin.winner, 'X');
  assert.equal(freestyleWin.cells.length, 5);

  // Remove one blocking O -> now Vietnamese Caro ALSO wins
  board.delete(coordKey(5, 0));
  const vnWin = checkWinAt(board, 2, 0, 'X', 'vietnamese');
  assert.ok(vnWin);
  assert.equal(vnWin.winner, 'X');
});

test('threat detector flags Open Three (Level 1), Open/Blocked Four (Level 2), and Double Threat', () => {
  // Open Three: X at (0,0), (1,0), (2,0) with both ends open
  const board3 = new Map<CoordKey, Player>([
    [coordKey(0, 0), 'X'],
    [coordKey(1, 0), 'X'],
    [coordKey(2, 0), 'X'],
    [coordKey(5, 5), 'O'],
    [coordKey(5, 6), 'O'],
  ]);
  const t3 = analyzeBoardThreats(board3, 'vietnamese', 'X');
  assert.equal(t3.maxLevel, 1);
  assert.equal(t3.activePlayerThreats[0].kind, 'open_three');

  // Blocked Four: O at (-1,0), X at (0,0),(1,0),(2,0),(3,0), open at (4,0)
  const board4 = new Map<CoordKey, Player>([
    [coordKey(-1, 0), 'O'],
    [coordKey(0, 0), 'X'],
    [coordKey(1, 0), 'X'],
    [coordKey(2, 0), 'X'],
    [coordKey(3, 0), 'X'],
  ]);
  const t4 = analyzeBoardThreats(board4, 'vietnamese', 'X');
  assert.equal(t4.maxLevel, 2);
  assert.equal(t4.activePlayerThreats[0].kind, 'blocked_four');

  // Double Three Fork: X has horizontal open-3 at (0,0),(1,0),(2,0) AND vertical open-3 at (0,0),(0,1),(0,2)
  const boardFork = new Map<CoordKey, Player>([
    [coordKey(0, 0), 'X'],
    [coordKey(1, 0), 'X'],
    [coordKey(2, 0), 'X'],
    [coordKey(0, 1), 'X'],
    [coordKey(0, 2), 'X'],
  ]);
  const tFork = analyzeBoardThreats(boardFork, 'vietnamese', 'X');
  assert.equal(tFork.maxLevel, 2);
  assert.equal(tFork.hasDoubleThreat, true);
});

test('time-travel Undo, Redo, Jump, and timeline branching work cleanly', () => {
  const s = playSequence([
    [0, 0], // 0: X
    [1, 0], // 1: O
    [0, 1], // 2: X
    [1, 1], // 3: O
    [0, 2], // 4: X
  ]);
  assert.equal(s.currentIndex, 4);
  assert.equal(s.board.size, 5);

  // Undo pair (2 moves)
  const u2 = undoMove(s, 2);
  assert.equal(u2.currentIndex, 2);
  assert.equal(u2.board.size, 3);
  assert.equal(u2.moves.length, 5); // future preserved for Redo

  // Redo 1
  const r1 = redoMove(u2, 1);
  assert.equal(r1.currentIndex, 3);
  assert.equal(r1.board.size, 4);

  // Jump directly to move 0
  const j0 = jumpToMove(r1, 0);
  assert.equal(j0.currentIndex, 0);
  assert.equal(j0.board.size, 1);
  assert.equal(j0.currentTurn, 'O');

  // Play a new move from move 0 -> branches cleanly
  const branched = applyMove(j0, -3, -3)!;
  assert.equal(branched.moves.length, 2);
  assert.equal(branched.currentIndex, 1);
  assert.equal(branched.board.get(coordKey(-3, -3)), 'O');
});
