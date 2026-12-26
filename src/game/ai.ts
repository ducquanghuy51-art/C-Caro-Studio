import { AXES, coordKey, oppositePlayer, parseCoordKey, wouldWinAt } from './engine';
import type { AIDifficulty, Coord, CoordKey, GameRule, Player } from './types';

// Pattern scores calibrated so winning > blocking win > open 4 > fork > open 3 > blocked 4
const SCORE_WIN = 10_000_000;
const SCORE_OPEN_FOUR = 1_200_000;
const SCORE_BLOCKED_FOUR = 95_000;
const SCORE_OPEN_THREE = 65_000;
const SCORE_BLOCKED_THREE = 6_000;
const SCORE_OPEN_TWO = 4_500;
const SCORE_BLOCKED_TWO = 600;
const SCORE_ONE = 50;

/**
 * Generates candidate empty coordinates within Chebyshev distance `radius` (default 2)
 * of any existing piece on the infinite sparse board.
 */
export function getCandidateMoves(
  board: ReadonlyMap<CoordKey, Player>,
  radius: number = 2,
): Coord[] {
  if (board.size === 0) {
    return [{ x: 0, y: 0 }];
  }

  const candidateSet = new Set<CoordKey>();
  const candidates: Coord[] = [];

  for (const key of board.keys()) {
    const { x, y } = parseCoordKey(key);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        const nKey = coordKey(nx, ny);
        if (!board.has(nKey) && !candidateSet.has(nKey)) {
          candidateSet.add(nKey);
          candidates.push({ x: nx, y: ny });
        }
      }
    }
  }

  return candidates;
}

/**
 * Evaluates a single candidate move (x, y) locally along all 4 axes for `player`.
 * Counts contiguous + 1-gap patterns and open ends to score both offense and defense rapidly.
 */
function evaluatePointForPlayer(
  board: ReadonlyMap<CoordKey, Player>,
  x: number,
  y: number,
  player: Player,
  rule: GameRule,
): number {
  const opp = oppositePlayer(player);
  let total = 0;
  let openThrees = 0;
  let blockedFours = 0;

  for (const [dx, dy] of AXES) {
    // Count forward
    let fwdCount = 0;
    let fwdGapCount = 0;
    let fwdGapUsed = false;
    let fwdOpen = false;

    for (let step = 1; step <= 5; step++) {
      const cell = board.get(coordKey(x + dx * step, y + dy * step));
      if (cell === player) {
        if (!fwdGapUsed) fwdCount++;
        else fwdGapCount++;
      } else if (cell === undefined) {
        if (!fwdGapUsed && step <= 4) {
          // Peek one step further to see if there's a 1-gap continuation
          const peek = board.get(coordKey(x + dx * (step + 1), y + dy * (step + 1)));
          if (peek === player) {
            fwdGapUsed = true;
            continue;
          }
        }
        fwdOpen = true;
        break;
      } else {
        // Opponent blocks
        break;
      }
    }

    // Count backward
    let bwdCount = 0;
    let bwdGapCount = 0;
    let bwdGapUsed = false;
    let bwdOpen = false;

    for (let step = 1; step <= 5; step++) {
      const cell = board.get(coordKey(x - dx * step, y - dy * step));
      if (cell === player) {
        if (!bwdGapUsed) bwdCount++;
        else bwdGapCount++;
      } else if (cell === undefined) {
        if (!bwdGapUsed && step <= 4) {
          const peek = board.get(coordKey(x - dx * (step + 1), y - dy * (step + 1)));
          if (peek === player) {
            bwdGapUsed = true;
            continue;
          }
        }
        bwdOpen = true;
        break;
      } else {
        break;
      }
    }

    const contiguous = 1 + fwdCount + bwdCount;
    const immediateFwdBlock =
      board.get(coordKey(x + dx * (fwdCount + 1), y + dy * (fwdCount + 1))) === opp;
    const immediateBwdBlock =
      board.get(coordKey(x - dx * (bwdCount + 1), y - dy * (bwdCount + 1))) === opp;

    // 1. Check immediate win (5+ contiguous)
    if (contiguous >= 5) {
      if (rule === 'freestyle' || !(immediateFwdBlock && immediateBwdBlock)) {
        return SCORE_WIN;
      }
      // In Vietnamese Caro, 5 blocked at both ends is NOT a win
      continue;
    }

    // 2. Check contiguous 4
    if (contiguous === 4) {
      if (!immediateFwdBlock && !immediateBwdBlock) {
        total += SCORE_OPEN_FOUR;
      } else if (!immediateFwdBlock || !immediateBwdBlock) {
        // Check Vietnamese rule: if extending the open end would still leave both ends blocked, worth 0
        const openEndStep = !immediateFwdBlock ? fwdCount + 1 : -(bwdCount + 1);
        const beyondOpenEnd =
          board.get(coordKey(x + dx * (openEndStep + Math.sign(openEndStep)), y + dy * (openEndStep + Math.sign(openEndStep)))) === opp;
        if (rule === 'freestyle' || !beyondOpenEnd) {
          total += SCORE_BLOCKED_FOUR;
          blockedFours++;
        }
      }
      continue;
    }

    // 3. Check 1-gap broken four (e.g. XXX.X or XX.XX)
    const bestGapLine = Math.max(
      fwdGapUsed ? contiguous + fwdGapCount : 0,
      bwdGapUsed ? contiguous + bwdGapCount : 0,
    );
    if (bestGapLine >= 4) {
      total += SCORE_BLOCKED_FOUR * 0.85;
      blockedFours++;
      continue;
    }

    // 4. Check contiguous 3
    if (contiguous === 3) {
      if (!immediateFwdBlock && !immediateBwdBlock) {
        // Verify at least 1 extra space on one end to actually grow to 5
        const fwd2 = board.get(coordKey(x + dx * (fwdCount + 2), y + dy * (fwdCount + 2)));
        const bwd2 = board.get(coordKey(x - dx * (bwdCount + 2), y - dy * (bwdCount + 2)));
        if (fwd2 !== opp || bwd2 !== opp) {
          total += SCORE_OPEN_THREE;
          openThrees++;
        } else {
          total += SCORE_BLOCKED_THREE;
        }
      } else if (!immediateFwdBlock || !immediateBwdBlock) {
        total += SCORE_BLOCKED_THREE;
      }
      continue;
    }

    // 5. Check 1-gap broken three (e.g. .XX.X.)
    if (bestGapLine === 3) {
      const bothOpen = fwdOpen && bwdOpen;
      if (bothOpen) {
        total += SCORE_OPEN_THREE * 0.78;
        openThrees++;
      } else if (fwdOpen || bwdOpen) {
        total += SCORE_BLOCKED_THREE * 0.7;
      }
      continue;
    }

    // 6. Twos and single proximity
    if (contiguous === 2) {
      if (!immediateFwdBlock && !immediateBwdBlock) total += SCORE_OPEN_TWO;
      else if (!immediateFwdBlock || !immediateBwdBlock) total += SCORE_BLOCKED_TWO;
    } else if (contiguous === 1 && (!immediateFwdBlock || !immediateBwdBlock)) {
      total += SCORE_ONE;
    }
  }

  // Fork bonuses: Double-4, 4-3, or Double-3 (3-3)
  if (blockedFours >= 2) {
    total += SCORE_OPEN_FOUR * 0.95;
  } else if (blockedFours >= 1 && openThrees >= 1) {
    total += SCORE_OPEN_FOUR * 0.85;
  } else if (openThrees >= 2) {
    total += SCORE_OPEN_THREE * 4.5;
  }

  return total;
}

/**
 * Evaluates the whole sparse board from `aiPlayer`'s perspective by scanning lines
 * formed by placed stones. Fast O(N * 4) evaluation for Alpha-Beta leaf nodes.
 */
function evaluateBoard(
  board: ReadonlyMap<CoordKey, Player>,
  aiPlayer: Player,
  rule: GameRule,
): number {
  const human = oppositePlayer(aiPlayer);
  let score = 0;

  for (const [key, player] of board.entries()) {
    const { x, y } = parseCoordKey(key);
    const mult = player === aiPlayer ? 1 : -1.12; // Slightly prioritize defense

    for (const [dx, dy] of AXES) {
      // Only start from the beginning of a contiguous run so each run is counted once
      const prev = board.get(coordKey(x - dx, y - dy));
      if (prev === player) continue;

      let len = 1;
      while (board.get(coordKey(x + dx * len, y + dy * len)) === player) {
        len++;
      }

      const opp = oppositePlayer(player);
      const startBlocked = prev === opp;
      const endBlocked = board.get(coordKey(x + dx * len, y + dy * len)) === opp;

      if (len >= 5) {
        if (rule === 'freestyle' || !(startBlocked && endBlocked)) {
          score += mult * SCORE_WIN;
        }
      } else if (len === 4) {
        if (!startBlocked && !endBlocked) score += mult * SCORE_OPEN_FOUR;
        else if (!startBlocked || !endBlocked) score += mult * SCORE_BLOCKED_FOUR;
      } else if (len === 3) {
        if (!startBlocked && !endBlocked) score += mult * SCORE_OPEN_THREE;
        else if (!startBlocked || !endBlocked) score += mult * SCORE_BLOCKED_THREE;
      } else if (len === 2) {
        if (!startBlocked && !endBlocked) score += mult * SCORE_OPEN_TWO;
        else if (!startBlocked || !endBlocked) score += mult * SCORE_BLOCKED_TWO;
      }
    }
  }

  // Tie-break slightly toward center / active cluster
  if (human === aiPlayer) return 0;
  return score;
}

interface ScoredMove {
  coord: Coord;
  heuristic: number;
  attack: number;
  defense: number;
}

function rankCandidates(
  board: ReadonlyMap<CoordKey, Player>,
  candidates: Coord[],
  mover: Player,
  rule: GameRule,
  limit: number,
): ScoredMove[] {
  const opp = oppositePlayer(mover);
  const scored: ScoredMove[] = new Array(candidates.length);

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const attack = evaluatePointForPlayer(board, c.x, c.y, mover, rule);
    const defense = evaluatePointForPlayer(board, c.x, c.y, opp, rule);
    // Combine offensive and defensive urgency; center proximity breaks ties
    const centerBias = 1 / (1 + Math.abs(c.x) * 0.05 + Math.abs(c.y) * 0.05);
    scored[i] = {
      coord: c,
      attack,
      defense,
      heuristic: Math.max(attack, defense * 0.96) + (attack + defense) * 0.22 + centerBias,
    };
  }

  scored.sort((a, b) => b.heuristic - a.heuristic);
  return scored.slice(0, limit);
}

/**
 * Computes the best AI move on an infinite sparse board using tactical short-circuits
 * + Pattern Scoring + Alpha-Beta Pruning restricted to radius-2 neighborhood.
 */
export function computeBestAIMove(
  boardInput: ReadonlyMap<CoordKey, Player>,
  aiPlayer: Player,
  rule: GameRule,
  difficulty: AIDifficulty,
): Coord {
  if (boardInput.size === 0) {
    return { x: 0, y: 0 };
  }

  // Opening response: play adjacent to the first piece
  if (boardInput.size === 1) {
    const onlyKey = boardInput.keys().next().value as CoordKey;
    const { x, y } = parseCoordKey(onlyKey);
    const offsets: Coord[] = [
      { x: x + 1, y: y + 1 },
      { x: x - 1, y: y + 1 },
      { x: x + 1, y: y - 1 },
      { x: x - 1, y: y - 1 },
    ];
    return offsets[Math.abs(x + y) % offsets.length];
  }

  const opp = oppositePlayer(aiPlayer);
  const board = new Map(boardInput);
  const candidates = getCandidateMoves(board, 2);

  // 1. Tactical fast path: Always take an immediate winning 5-in-a-row
  for (const c of candidates) {
    if (wouldWinAt(board, c.x, c.y, aiPlayer, rule)) {
      return c;
    }
  }

  // 2. Tactical fast path: Always block opponent's immediate winning 5-in-a-row
  const urgentBlocks: Coord[] = [];
  for (const c of candidates) {
    if (wouldWinAt(board, c.x, c.y, opp, rule)) {
      urgentBlocks.push(c);
    }
  }
  if (urgentBlocks.length > 0) {
    if (urgentBlocks.length === 1) return urgentBlocks[0];
    const rankedUrgent = rankCandidates(board, urgentBlocks, aiPlayer, rule, urgentBlocks.length);
    return rankedUrgent[0].coord;
  }

  // Configure search parameters per difficulty level
  const config =
    difficulty === 'easy'
      ? { depth: 1, branch: 8, noise: 0.25 }
      : difficulty === 'medium'
        ? { depth: 2, branch: 12, noise: 0.03 }
        : { depth: 3, branch: 14, noise: 0 };

  const topMoves = rankCandidates(board, candidates, aiPlayer, rule, config.branch);

  // Immediate killer tactic check (Open Four / Double Threat for medium & hard)
  if (difficulty !== 'easy') {
    if (topMoves[0].attack >= SCORE_OPEN_FOUR) {
      return topMoves[0].coord;
    }
    if (topMoves[0].defense >= SCORE_OPEN_FOUR) {
      return topMoves[0].coord;
    }
  }

  // Easy difficulty: pick probabilistically among top few reasonable moves
  if (difficulty === 'easy') {
    if (topMoves[0].defense >= SCORE_OPEN_THREE) {
      // Even easy AI occasionally blocks open threes, keeping it engaging
      return topMoves[0].coord;
    }
    const pool = topMoves.slice(0, Math.min(4, topMoves.length));
    const pickIdx = Math.floor(Math.random() * pool.length);
    return pool[pickIdx].coord;
  }

  // Alpha-Beta Pruning search
  const startTime = Date.now();
  const timeBudgetMs = difficulty === 'hard' ? 450 : 200;

  function alphaBeta(
    depth: number,
    alpha: number,
    beta: number,
    maximizing: boolean,
  ): number {
    if (depth === 0 || Date.now() - startTime > timeBudgetMs) {
      return evaluateBoard(board, aiPlayer, rule);
    }

    const mover = maximizing ? aiPlayer : opp;
    const localCandidates = getCandidateMoves(board, 2);
    const ordered = rankCandidates(board, localCandidates, mover, rule, Math.max(6, config.branch - 2));

    if (ordered.length === 0) {
      return evaluateBoard(board, aiPlayer, rule);
    }

    // Immediate tactical win cutoff
    if (ordered[0].attack >= SCORE_WIN) {
      return maximizing ? SCORE_WIN + depth * 1000 : -(SCORE_WIN + depth * 1000);
    }

    if (maximizing) {
      let bestVal = -Infinity;
      for (const m of ordered) {
        const k = coordKey(m.coord.x, m.coord.y);
        board.set(k, aiPlayer);
        const val = alphaBeta(depth - 1, alpha, beta, false);
        board.delete(k);

        if (val > bestVal) bestVal = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return bestVal;
    } else {
      let bestVal = Infinity;
      for (const m of ordered) {
        const k = coordKey(m.coord.x, m.coord.y);
        board.set(k, opp);
        const val = alphaBeta(depth - 1, alpha, beta, true);
        board.delete(k);

        if (val < bestVal) bestVal = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return bestVal;
    }
  }

  let bestCoord = topMoves[0].coord;
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (const m of topMoves) {
    const k = coordKey(m.coord.x, m.coord.y);
    board.set(k, aiPlayer);
    let score = alphaBeta(config.depth - 1, alpha, beta, false);
    board.delete(k);

    // Blend in immediate local tactical bonus so alpha-beta breaks ties cleanly
    score += m.heuristic * 0.15;

    if (score > bestScore) {
      bestScore = score;
      bestCoord = m.coord;
    }
    if (score > alpha) {
      alpha = score;
    }

    if (Date.now() - startTime > timeBudgetMs) break;
  }

  return bestCoord;
}
