import type {
  AIDifficulty,
  BoardBounds,
  Coord,
  CoordKey,
  GameMode,
  GameRule,
  GameState,
  MoveRecord,
  Player,
  ThreatAnalysis,
  ThreatLine,
  WinResult,
} from './types';

export const AXES: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

export const INITIAL_HALF_SPAN = 7; // 15x15 initial board [-7..7]
export const EXPAND_TRIGGER_MARGIN = 2; // expand when piece is <= 2 cells from edge
export const EXPAND_PADDING = 3; // guarantee at least 3 empty cells beyond outermost stone

export function coordKey(x: number, y: number): CoordKey {
  return `${x},${y}`;
}

export function parseCoordKey(key: CoordKey): Coord {
  const [xs, ys] = key.split(',');
  return { x: Number(xs), y: Number(ys) };
}

export function oppositePlayer(p: Player): Player {
  return p === 'X' ? 'O' : 'X';
}

/**
 * Human-readable coordinate label combining algebraic column+row anchored at (-7,-7)=A1
 * with clear fallback for coordinates extending into negative or large infinite space.
 */
export function formatCoordLabel(x: number, y: number): string {
  const colIdx = x + INITIAL_HALF_SPAN; // 0 => A, 7 => H
  const rowNum = y + INITIAL_HALF_SPAN + 1; // 0 => 8, -7 => 1
  if (colIdx >= 0 && colIdx < 26 && rowNum >= 1 && rowNum <= 99) {
    const colChar = String.fromCharCode(65 + colIdx);
    return `${colChar}${rowNum}`;
  }
  return `(${x},${y})`;
}

export function computeBoardBounds(board: ReadonlyMap<CoordKey, Player>): {
  bounds: BoardBounds;
  piecesBounds: BoardBounds;
} {
  if (board.size === 0) {
    const base: BoardBounds = {
      minX: -INITIAL_HALF_SPAN,
      maxX: INITIAL_HALF_SPAN,
      minY: -INITIAL_HALF_SPAN,
      maxY: INITIAL_HALF_SPAN,
      width: INITIAL_HALF_SPAN * 2 + 1,
      height: INITIAL_HALF_SPAN * 2 + 1,
    };
    const pieces: BoardBounds = {
      minX: -4,
      maxX: 4,
      minY: -4,
      maxY: 4,
      width: 9,
      height: 9,
    };
    return { bounds: base, piecesBounds: pieces };
  }

  let pMinX = Infinity;
  let pMaxX = -Infinity;
  let pMinY = Infinity;
  let pMaxY = -Infinity;

  for (const key of board.keys()) {
    const { x, y } = parseCoordKey(key);
    if (x < pMinX) pMinX = x;
    if (x > pMaxX) pMaxX = x;
    if (y < pMinY) pMinY = y;
    if (y > pMaxY) pMaxY = y;
  }

  let minX = -INITIAL_HALF_SPAN;
  let maxX = INITIAL_HALF_SPAN;
  let minY = -INITIAL_HALF_SPAN;
  let maxY = INITIAL_HALF_SPAN;

  // Dynamic auto-expansion: whenever any stone is within <= 2 cells of the current edge,
  // extend smoothly outward to preserve >= EXPAND_PADDING buffer cells.
  if (pMinX <= minX + EXPAND_TRIGGER_MARGIN) {
    minX = Math.min(minX, pMinX - EXPAND_PADDING);
  }
  if (pMaxX >= maxX - EXPAND_TRIGGER_MARGIN) {
    maxX = Math.max(maxX, pMaxX + EXPAND_PADDING);
  }
  if (pMinY <= minY + EXPAND_TRIGGER_MARGIN) {
    minY = Math.min(minY, pMinY - EXPAND_PADDING);
  }
  if (pMaxY >= maxY - EXPAND_TRIGGER_MARGIN) {
    maxY = Math.max(maxY, pMaxY + EXPAND_PADDING);
  }

  return {
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    },
    piecesBounds: {
      minX: pMinX,
      maxX: pMaxX,
      minY: pMinY,
      maxY: pMaxY,
      width: pMaxX - pMinX + 1,
      height: pMaxY - pMinY + 1,
    },
  };
}

/**
 * Checks whether placing (or having) `player` at (x, y) yields a legal win under `rule`.
 */
export function checkWinAt(
  board: ReadonlyMap<CoordKey, Player>,
  x: number,
  y: number,
  player: Player,
  rule: GameRule,
): WinResult | null {
  const opp = oppositePlayer(player);

  for (const [dx, dy] of AXES) {
    const line: Coord[] = [{ x, y }];

    let nx = x - dx;
    let ny = y - dy;
    while (board.get(coordKey(nx, ny)) === player) {
      line.unshift({ x: nx, y: ny });
      nx -= dx;
      ny -= dy;
    }
    const beforeBlocked = board.get(coordKey(nx, ny)) === opp;

    let px = x + dx;
    let py = y + dy;
    while (board.get(coordKey(px, py)) === player) {
      line.push({ x: px, y: py });
      px += dx;
      py += dy;
    }
    const afterBlocked = board.get(coordKey(px, py)) === opp;

    if (line.length >= 5) {
      if (rule === 'freestyle') {
        return {
          winner: player,
          cells: line,
          axis: [dx, dy],
        };
      }
      // Vietnamese Caro: 5+ in a row wins unless BOTH ends are blocked by opponent pieces
      if (!(beforeBlocked && afterBlocked)) {
        return {
          winner: player,
          cells: line,
          axis: [dx, dy],
        };
      }
    }
  }

  return null;
}

/**
 * Helper to check if placing `player` at an empty square (x, y) wins immediately.
 */
export function wouldWinAt(
  board: ReadonlyMap<CoordKey, Player>,
  x: number,
  y: number,
  player: Player,
  rule: GameRule,
): boolean {
  const key = coordKey(x, y);
  if (board.has(key)) return false;
  const opp = oppositePlayer(player);

  for (const [dx, dy] of AXES) {
    let count = 1;
    let nx = x - dx;
    let ny = y - dy;
    while (board.get(coordKey(nx, ny)) === player) {
      count++;
      nx -= dx;
      ny -= dy;
    }
    const beforeBlocked = board.get(coordKey(nx, ny)) === opp;

    let px = x + dx;
    let py = y + dy;
    while (board.get(coordKey(px, py)) === player) {
      count++;
      px += dx;
      py += dy;
    }
    const afterBlocked = board.get(coordKey(px, py)) === opp;

    if (count >= 5) {
      if (rule === 'freestyle' || !(beforeBlocked && afterBlocked)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks if placing `player` at (x, y) creates an Open Four along the specified axis (dx, dy),
 * meaning at least 2 distinct empty cells on that axis would immediately win on the next move.
 */
function createsOpenFourOnAxis(
  board: ReadonlyMap<CoordKey, Player>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  player: Player,
  rule: GameRule,
): boolean {
  const opp = oppositePlayer(player);
  const k0 = coordKey(x, y);
  if (board.has(k0)) return false;

  // Inspect a 9-cell strip centered at (x, y) along (dx, dy)
  // Simulate placing player at offset 0
  const getCell = (offset: number): Player | null => {
    if (offset === 0) return player;
    return board.get(coordKey(x + dx * offset, y + dy * offset)) ?? null;
  };

  // Count how many empty cells in [-4..4] would create a legal win along this axis
  const winningEmpties = new Set<number>();

  for (let emptyOff = -4; emptyOff <= 4; emptyOff++) {
    if (getCell(emptyOff) !== null) continue;

    // Count contiguous run passing through emptyOff if player played there
    let left = emptyOff - 1;
    while (left >= -6 && getCell(left) === player) left--;
    const leftBlocked = getCell(left) === opp;

    let right = emptyOff + 1;
    while (right <= 6 && getCell(right) === player) right++;
    const rightBlocked = getCell(right) === opp;

    const runLen = right - left - 1;
    if (runLen >= 5 && (rule === 'freestyle' || !(leftBlocked && rightBlocked))) {
      winningEmpties.add(emptyOff);
    }
  }

  return winningEmpties.size >= 2;
}

/**
 * Scans the entire sparse board for active threats (Level 1: Open Three;
 * Level 2: Open Four, Blocked Four, or Double Threat / Fork).
 */
export function analyzeBoardThreats(
  board: ReadonlyMap<CoordKey, Player>,
  rule: GameRule,
  lastMover: Player | null,
): ThreatAnalysis {
  if (board.size < 3) {
    return {
      maxLevel: 0,
      activePlayerThreats: [],
      allThreats: [],
      hasDoubleThreat: false,
      bannerTitle: null,
      bannerSubtitle: null,
      threateningPlayer: null,
    };
  }

  const threats: ThreatLine[] = [];
  const seenKeys = new Set<string>();

  // Gather all placed stones grouped by player
  const stonesByPlayer: Record<Player, Coord[]> = { X: [], O: [] };
  for (const [key, player] of board.entries()) {
    stonesByPlayer[player].push(parseCoordKey(key));
  }

  const players: Player[] = lastMover ? [lastMover, oppositePlayer(lastMover)] : ['X', 'O'];

  for (const player of players) {
    const opp = oppositePlayer(player);
    const stones = stonesByPlayer[player];
    if (stones.length < 3) continue;

    for (let axisIdx = 0; axisIdx < AXES.length; axisIdx++) {
      const [dx, dy] = AXES[axisIdx];

      // Group stones into unique lines perpendicular to (dx, dy)
      // For a line passing through (x, y) with direction (dx, dy),
      // invariant lineId = x * dy - y * dx
      const linesMap = new Map<number, Coord[]>();
      for (const s of stones) {
        const lineId = s.x * dy - s.y * dx;
        let arr = linesMap.get(lineId);
        if (!arr) {
          arr = [];
          linesMap.set(lineId, arr);
        }
        arr.push(s);
      }

      for (const lineStones of linesMap.values()) {
        if (lineStones.length < 3) continue;

        // Sort stones along the axis projection t = x * dx + y * dy
        // Note: for (1,1) and (1,-1), t = x works cleanly as a monotone coordinate.
        const project = (c: Coord) => (dx !== 0 ? c.x * dx : c.y * dy);
        lineStones.sort((a, b) => project(a) - project(b));

        // Split into clusters separated by > 2 empty cells (cannot form a 5-cell threat across a >2 gap)
        const clusters: Coord[][] = [];
        let currentCluster: Coord[] = [lineStones[0]];
        for (let i = 1; i < lineStones.length; i++) {
          const gap = project(lineStones[i]) - project(lineStones[i - 1]);
          if (gap <= 3) {
            currentCluster.push(lineStones[i]);
          } else {
            if (currentCluster.length >= 3) clusters.push(currentCluster);
            currentCluster = [lineStones[i]];
          }
        }
        if (currentCluster.length >= 3) clusters.push(currentCluster);

        for (const cluster of clusters) {
          const first = cluster[0];
          const last = cluster[cluster.length - 1];
          const span = project(last) - project(first);

          // Step 1: Check for winning empty cells along this cluster (Level 2: Four threats)
          const winSquares: Coord[] = [];
          const checkMin = -1;
          const checkMax = span + 1;

          for (let step = checkMin; step <= checkMax; step++) {
            const cx = first.x + dx * step;
            const cy = first.y + dy * step;
            if (!board.has(coordKey(cx, cy))) {
              if (wouldWinAt(board, cx, cy, player, rule)) {
                winSquares.push({ x: cx, y: cy });
              }
            }
          }

          if (winSquares.length > 0) {
            const kind = winSquares.length >= 2 ? 'open_four' : 'blocked_four';
            // Gather the 4+ stones participating in this threat
            const threatCells = cluster.filter((c) => {
              const t = project(c);
              return winSquares.some((w) => Math.abs(project(w) - t) <= 4);
            });
            if (threatCells.length >= 4) {
              const dedupKey = `${player}:2:${axisIdx}:${threatCells
                .map((c) => coordKey(c.x, c.y))
                .join('|')}`;
              if (!seenKeys.has(dedupKey)) {
                seenKeys.add(dedupKey);
                threats.push({
                  id: dedupKey,
                  player,
                  level: 2,
                  kind,
                  cells: threatCells,
                  criticalSquares: winSquares,
                  axis: [dx, dy],
                });
              }
              continue; // Already a level-2 threat on this cluster; skip open-3 check
            }
          }

          // Step 2: Check for Open Three (Level 1) — empty cells in/adjacent to cluster
          // that would immediately create an Open Four!
          const openThreeSquares: Coord[] = [];
          for (let step = -1; step <= span + 1; step++) {
            const cx = first.x + dx * step;
            const cy = first.y + dy * step;
            if (!board.has(coordKey(cx, cy))) {
              // Ensure opponent is not blocking immediately on the opposite side of a 3-stone run
              if (createsOpenFourOnAxis(board, cx, cy, dx, dy, player, rule)) {
                openThreeSquares.push({ x: cx, y: cy });
              }
            }
          }

          if (openThreeSquares.length > 0) {
            // Confirm at least 3 stones belong to this open-3 cluster
            const threatCells = cluster.filter((c) => {
              const t = project(c);
              return openThreeSquares.some((w) => Math.abs(project(w) - t) <= 3);
            });
            // Make sure this isn't dead-blocked by opponent right beside a 3-run
            const startBefore = board.get(coordKey(first.x - dx, first.y - dy));
            const endAfter = board.get(coordKey(last.x + dx, last.y + dy));
            if (threatCells.length >= 3 && !(startBefore === opp && endAfter === opp)) {
              const dedupKey = `${player}:1:${axisIdx}:${threatCells
                .map((c) => coordKey(c.x, c.y))
                .join('|')}`;
              if (!seenKeys.has(dedupKey)) {
                seenKeys.add(dedupKey);
                threats.push({
                  id: dedupKey,
                  player,
                  level: 1,
                  kind: 'open_three',
                  cells: threatCells,
                  criticalSquares: openThreeSquares,
                  axis: [dx, dy],
                });
              }
            }
          }
        }
      }
    }
  }

  // Detect Double Threat (Fork: 3-3, 4-3, 4-4) for the player who just moved (or either player)
  const priorityPlayer = lastMover ?? 'X';
  const moverThreats = threats.filter((t) => t.player === priorityPlayer);
  const opponentThreats = threats.filter((t) => t.player !== priorityPlayer);

  // Check if priority player has >= 2 threats with distinct axes (a true fork!)
  const distinctMoverAxes = new Set(moverThreats.map((t) => `${t.axis[0]},${t.axis[1]}`));
  const hasDoubleThreat = moverThreats.length >= 2 && distinctMoverAxes.size >= 2;

  // Upgrade Level 1 open-3 lines to Level 2 visually when part of a double-threat fork!
  if (hasDoubleThreat) {
    for (const t of moverThreats) {
      if (t.level === 1) {
        t.level = 2;
        t.kind = 'double_threat';
      }
    }
  }

  // Determine the highest-priority active alert to show the player
  const activePlayerThreats = moverThreats.length > 0 ? moverThreats : opponentThreats;
  const threateningPlayer =
    moverThreats.length > 0
      ? priorityPlayer
      : opponentThreats.length > 0
        ? opponentThreats[0].player
        : null;

  let maxLevel: 0 | 1 | 2 = 0;
  for (const t of activePlayerThreats) {
    if (t.level > maxLevel) maxLevel = t.level;
  }

  let bannerTitle: string | null = null;
  let bannerSubtitle: string | null = null;

  if (maxLevel === 2 && threateningPlayer) {
    const hasOpenFour = activePlayerThreats.some((t) => t.kind === 'open_four');
    const hasBlockedFour = activePlayerThreats.some((t) => t.kind === 'blocked_four');
    if (hasOpenFour) {
      bannerTitle = 'CHIẾU TỨ MỞ!';
      bannerSubtitle = `Bên ${threateningPlayer} sắp hoàn tất 5 quân — tình thế cực kỳ nguy hiểm`;
    } else if (hasDoubleThreat) {
      bannerTitle = 'NƯỚC ĐÔI CHÍ MẠNG!';
      bannerSubtitle = `Bên ${threateningPlayer} tạo thế gọng kìm kép (3-3 / 4-3)`;
    } else if (hasBlockedFour) {
      bannerTitle = 'NGUY HIỂM! CHẶN NGAY!';
      bannerSubtitle = `Bên ${threateningPlayer} đang chiếu tứ — buộc phải chặn lập tức`;
    }
  } else if (maxLevel === 1 && threateningPlayer) {
    bannerTitle = 'CẢNH BÁO! THẾ 3 MỞ';
    bannerSubtitle = `Bên ${threateningPlayer} đã tạo hàng 3 thông hai đầu`;
  }

  return {
    maxLevel,
    activePlayerThreats,
    allThreats: threats,
    hasDoubleThreat,
    bannerTitle,
    bannerSubtitle,
    threateningPlayer,
  };
}

function buildStateFromTimeline(
  rule: GameRule,
  mode: GameMode,
  difficulty: AIDifficulty,
  aiPlayer: Player,
  moves: MoveRecord[],
  currentIndex: number,
): GameState {
  const clampedIndex = Math.max(-1, Math.min(currentIndex, moves.length - 1));
  const board = new Map<CoordKey, Player>();

  for (let i = 0; i <= clampedIndex; i++) {
    const m = moves[i];
    board.set(m.key, m.player);
  }

  const lastMove = clampedIndex >= 0 ? moves[clampedIndex] : null;
  const currentTurn: Player = lastMove ? oppositePlayer(lastMove.player) : 'X';
  const { bounds, piecesBounds } = computeBoardBounds(board);

  let win: WinResult | null = null;
  if (lastMove) {
    win = checkWinAt(board, lastMove.x, lastMove.y, lastMove.player, rule);
  }

  const threats: ThreatAnalysis = win
    ? {
        maxLevel: 0,
        activePlayerThreats: [],
        allThreats: [],
        hasDoubleThreat: false,
        bannerTitle: null,
        bannerSubtitle: null,
        threateningPlayer: null,
      }
    : analyzeBoardThreats(board, rule, lastMove?.player ?? null);

  return {
    rule,
    mode,
    difficulty,
    aiPlayer,
    moves,
    currentIndex: clampedIndex,
    board,
    currentTurn,
    bounds,
    piecesBounds,
    win,
    threats,
  };
}

export function createInitialGameState(options?: {
  rule?: GameRule;
  mode?: GameMode;
  difficulty?: AIDifficulty;
  aiPlayer?: Player;
}): GameState {
  const rule = options?.rule ?? 'vietnamese';
  const mode = options?.mode ?? 'ai';
  const difficulty = options?.difficulty ?? 'medium';
  const aiPlayer = options?.aiPlayer ?? 'O';

  return buildStateFromTimeline(rule, mode, difficulty, aiPlayer, [], -1);
}

export function applyMove(
  state: GameState,
  x: number,
  y: number,
  timestamp: number = Date.now(),
): GameState | null {
  if (state.win) return null;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;

  const key = coordKey(x, y);
  if (state.board.has(key)) return null;

  const player = state.currentTurn;
  // Fork timeline cleanly if playing from an earlier time-travel point
  const prefix = state.moves.slice(0, state.currentIndex + 1);

  const nextBoard = new Map(state.board);
  nextBoard.set(key, player);

  const win = checkWinAt(nextBoard, x, y, player, state.rule);
  const threats = win
    ? {
        maxLevel: 0 as const,
        activePlayerThreats: [],
        allThreats: [],
        hasDoubleThreat: false,
        bannerTitle: null,
        bannerSubtitle: null,
        threateningPlayer: null,
      }
    : analyzeBoardThreats(nextBoard, state.rule, player);

  let threatTag: string | null = null;
  if (win) {
    threatTag = 'Chiến thắng';
  } else if (threats.threateningPlayer === player) {
    if (threats.hasDoubleThreat) {
      threatTag = 'Nước đôi';
    } else if (threats.activePlayerThreats.some((t) => t.kind === 'open_four')) {
      threatTag = 'Tứ mở';
    } else if (threats.activePlayerThreats.some((t) => t.kind === 'blocked_four')) {
      threatTag = 'Chiếu tứ';
    } else if (threats.maxLevel === 1) {
      threatTag = 'Thế 3 mở';
    }
  }

  const record: MoveRecord = {
    index: prefix.length,
    moveNumber: prefix.length + 1,
    player,
    x,
    y,
    key,
    label: formatCoordLabel(x, y),
    timestamp,
    threatLevel: win ? 2 : threats.threateningPlayer === player ? threats.maxLevel : 0,
    threatTag,
  };

  const nextMoves = [...prefix, record];
  const { bounds, piecesBounds } = computeBoardBounds(nextBoard);

  return {
    ...state,
    moves: nextMoves,
    currentIndex: nextMoves.length - 1,
    board: nextBoard,
    currentTurn: oppositePlayer(player),
    bounds,
    piecesBounds,
    win,
    threats,
  };
}

export function undoMove(state: GameState, steps: 1 | 2 = 1): GameState {
  if (state.currentIndex < 0) return state;
  const targetIndex = Math.max(-1, state.currentIndex - steps);
  return buildStateFromTimeline(
    state.rule,
    state.mode,
    state.difficulty,
    state.aiPlayer,
    state.moves,
    targetIndex,
  );
}

export function redoMove(state: GameState, steps: 1 | 2 = 1): GameState {
  if (state.currentIndex >= state.moves.length - 1) return state;
  const targetIndex = Math.min(state.moves.length - 1, state.currentIndex + steps);
  return buildStateFromTimeline(
    state.rule,
    state.mode,
    state.difficulty,
    state.aiPlayer,
    state.moves,
    targetIndex,
  );
}

export function jumpToMove(state: GameState, targetIndex: number): GameState {
  return buildStateFromTimeline(
    state.rule,
    state.mode,
    state.difficulty,
    state.aiPlayer,
    state.moves,
    targetIndex,
  );
}
