export type Player = 'X' | 'O';

export type CoordKey = `${number},${number}`;

export interface Coord {
  x: number;
  y: number;
}

export type GameRule = 'vietnamese' | 'freestyle';

export type GameMode = 'ai' | 'pvp';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type ThreatLevel = 0 | 1 | 2;

export type ThreatKind =
  | 'open_three'
  | 'blocked_four'
  | 'open_four'
  | 'double_threat';

export interface ThreatLine {
  id: string;
  player: Player;
  level: 1 | 2;
  kind: ThreatKind;
  cells: Coord[];
  criticalSquares: Coord[];
  axis: [number, number];
}

export interface ThreatAnalysis {
  maxLevel: ThreatLevel;
  activePlayerThreats: ThreatLine[];
  allThreats: ThreatLine[];
  hasDoubleThreat: boolean;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  threateningPlayer: Player | null;
}

export interface WinResult {
  winner: Player;
  cells: Coord[];
  axis: [number, number];
}

export interface BoardBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

export interface MoveRecord {
  index: number;
  moveNumber: number;
  player: Player;
  x: number;
  y: number;
  key: CoordKey;
  label: string;
  timestamp: number;
  threatLevel: ThreatLevel;
  threatTag: string | null;
}

export interface GameState {
  rule: GameRule;
  mode: GameMode;
  difficulty: AIDifficulty;
  aiPlayer: Player;
  moves: MoveRecord[];
  currentIndex: number; // -1 = empty board
  board: Map<CoordKey, Player>;
  currentTurn: Player;
  bounds: BoardBounds;
  piecesBounds: BoardBounds;
  win: WinResult | null;
  threats: ThreatAnalysis;
}

export type ThemeId = 'hinoki' | 'cyberpunk' | 'marble' | 'notebook';

export type PieceStyle = 'sculpted' | 'stones';

export type CameraMode = '3d' | '2d';

export interface PieceColors {
  X: string;
  O: string;
}

export interface ViewportRect {
  centerX: number;
  centerY: number;
  spanX: number;
  spanY: number;
}
