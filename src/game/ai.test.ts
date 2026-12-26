import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBestAIMove, getCandidateMoves } from './ai';
import { coordKey } from './engine';
import type { CoordKey, Player } from './types';

test('AI immediately completes a winning 5-in-a-row', () => {
  const board = new Map<CoordKey, Player>([
    [coordKey(0, 0), 'O'],
    [coordKey(1, 0), 'O'],
    [coordKey(2, 0), 'O'],
    [coordKey(3, 0), 'O'],
    [coordKey(0, 2), 'X'],
    [coordKey(1, 2), 'X'],
    [coordKey(2, 2), 'X'],
  ]);

  const move = computeBestAIMove(board, 'O', 'vietnamese', 'hard');
  assert.ok(
    (move.x === -1 && move.y === 0) || (move.x === 4 && move.y === 0),
    `Expected winning move at (-1,0) or (4,0), got (${move.x},${move.y})`,
  );
});

test('AI immediately blocks opponent 4-in-a-row threat', () => {
  const board = new Map<CoordKey, Player>([
    [coordKey(-1, 0), 'O'],
    [coordKey(0, 0), 'X'],
    [coordKey(1, 0), 'X'],
    [coordKey(2, 0), 'X'],
    [coordKey(3, 0), 'X'],
    [coordKey(0, 3), 'O'],
    [coordKey(1, 3), 'O'],
  ]);

  const move = computeBestAIMove(board, 'O', 'vietnamese', 'medium');
  assert.deepEqual(move, { x: 4, y: 0 });
});

test('AI blocks opponent Open Three on hard difficulty', () => {
  const board = new Map<CoordKey, Player>([
    [coordKey(10, -10), 'X'],
    [coordKey(11, -10), 'X'],
    [coordKey(12, -10), 'X'],
    [coordKey(10, -12), 'O'],
    [coordKey(11, -12), 'O'],
  ]);

  const move = computeBestAIMove(board, 'O', 'vietnamese', 'hard');
  assert.ok(
    (move.x === 9 && move.y === -10) || (move.x === 13 && move.y === -10),
    `Expected open-3 block at (9,-10) or (13,-10), got (${move.x},${move.y})`,
  );
});

test('getCandidateMoves works efficiently on far-flung infinite sparse coordinates', () => {
  const board = new Map<CoordKey, Player>([[coordKey(500, -400), 'X']]);
  const candidates = getCandidateMoves(board, 2);
  // 5x5 neighborhood minus center = 24 cells
  assert.equal(candidates.length, 24);
  assert.ok(candidates.some((c) => c.x === 502 && c.y === -398));
});
