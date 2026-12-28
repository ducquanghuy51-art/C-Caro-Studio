import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, createInitialGameState, undoMove } from '../game/engine';
import { decodeSession } from './caroSession';
test('restore a timeline and its undo cursor', () => {
  const first = applyMove(createInitialGameState({ mode: 'pvp' }), 0, 0, 1)!;
  const second = applyMove(first, 1, 0, 2)!;
  const undone = undoMove(second);
  const raw = JSON.stringify({ version: 1, id: 'match', seconds: 42, options: {
    mode: 'pvp', rule: 'vietnamese', difficulty: 'medium' }, moves: undone.moves, index: undone.currentIndex });
  const restored = decodeSession(raw)!;
  assert.equal(restored.game.board.size, 1);
  assert.equal(restored.game.moves.length, 2);
  assert.equal(restored.game.currentIndex, 0);
  assert.equal(restored.seconds, 42);
});
test('invalid saved data is ignored', () => {
  assert.equal(decodeSession('{'), null);
  assert.equal(decodeSession(JSON.stringify({ version: 1, id: 'x', seconds: 0, options: {}, moves: [], index: -1 })), null);
});
