import { computeBestAIMove } from './ai';
import type { AIDifficulty, CoordKey, GameRule, Player } from './types';

export interface AIWorkerRequest {
  requestId: number;
  entries: Array<[CoordKey, Player]>;
  aiPlayer: Player;
  rule: GameRule;
  difficulty: AIDifficulty;
}

export interface AIWorkerResponse {
  requestId: number;
  x: number;
  y: number;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { requestId, entries, aiPlayer, rule, difficulty } = event.data;
  const board = new Map<CoordKey, Player>(entries);
  const move = computeBestAIMove(board, aiPlayer, rule, difficulty);
  const response: AIWorkerResponse = {
    requestId,
    x: move.x,
    y: move.y,
  };
  self.postMessage(response);
};
