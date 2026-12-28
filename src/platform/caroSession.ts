import { createInitialGameState, coordKey, formatCoordLabel, jumpToMove } from '../game/engine';
import type { AIDifficulty, GameMode, GameRule, GameState, MoveRecord, Player } from '../game/types';

export interface CaroSession { version: 1; id: string; game: GameState; seconds: number }
export interface CaroRecord { id: string; winner: Player; moves: number; seconds: number; mode: GameMode; rule: GameRule; finishedAt: string }
export interface CaroOptions { mode: GameMode; difficulty: AIDifficulty; rule: GameRule }
const SESSION = 'caro_studio_session_v1', OPTIONS = 'caro_studio_options_v1', RECORDS = 'caro_studio_records_v1';
export const defaultOptions: CaroOptions = { mode: 'ai', difficulty: 'medium', rule: 'vietnamese' };
function validOptions(v: any): v is CaroOptions {
  return !!v && ['ai','pvp'].includes(v.mode) && ['easy','medium','hard'].includes(v.difficulty) &&
    ['vietnamese','freestyle'].includes(v.rule);
}
export function decodeSession(raw: string | null): CaroSession | null {
  try {
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s.version !== 1 || typeof s.id !== 'string' || !validOptions(s.options) ||
      !Number.isFinite(s.seconds) || s.seconds < 0 || !Array.isArray(s.moves) || s.moves.length > 10000 ||
      !Number.isInteger(s.index) || s.index < -1 || s.index >= s.moves.length) return null;
    const seen = new Set<string>();
    const moves: MoveRecord[] = [];
    for (const [i, m] of s.moves.entries()) {
      if (!m || !Number.isSafeInteger(m.x) || !Number.isSafeInteger(m.y) || Math.abs(m.x) > 1000000 ||
        Math.abs(m.y) > 1000000 || !Number.isFinite(m.timestamp)) return null;
      const key = coordKey(m.x, m.y);
      if (seen.has(key)) return null;
      seen.add(key);
      moves.push({ index: i, moveNumber: i + 1, player: i % 2 ? 'O' : 'X', x: m.x, y: m.y, key,
        label: formatCoordLabel(m.x, m.y), timestamp: m.timestamp,
        threatLevel: [0,1,2].includes(m.threatLevel) ? m.threatLevel : 0,
        threatTag: typeof m.threatTag === 'string' ? m.threatTag : null });
    }
    const initial = createInitialGameState({ ...s.options, aiPlayer: 'O' });
    const game = jumpToMove({ ...initial, moves }, s.index);
    return { version: 1, id: s.id, game, seconds: Math.floor(s.seconds) };
  } catch { return null; }
}
export function readSession(): CaroSession | null {
  try { return decodeSession(localStorage.getItem(SESSION)); } catch { return null; }
}
export function writeSession(s: CaroSession): void {
  try {
    const { game } = s;
    localStorage.setItem(SESSION, JSON.stringify({ version: 1, id: s.id, seconds: s.seconds,
      options: { mode: game.mode, difficulty: game.difficulty, rule: game.rule }, moves: game.moves, index: game.currentIndex }));
  } catch { /* Storage may be unavailable. */ }
}
export function readOptions(): CaroOptions {
  try { const v = JSON.parse(localStorage.getItem(OPTIONS) ?? 'null'); return validOptions(v) ? v : defaultOptions; }
  catch { return defaultOptions; }
}
export function writeOptions(v: CaroOptions): void { try { localStorage.setItem(OPTIONS, JSON.stringify(v)); } catch {} }
export function readRecords(): CaroRecord[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECORDS) ?? '[]');
    return Array.isArray(v) ? v.filter(r => r && typeof r.id === 'string' && ['X','O'].includes(r.winner) &&
      Number.isFinite(r.moves) && Number.isFinite(r.seconds) && ['ai','pvp'].includes(r.mode)) : [];
  } catch { return []; }
}
export function saveRecord(record: CaroRecord): CaroRecord[] {
  const records = [record, ...readRecords().filter(r => r.id !== record.id)].slice(0, 200);
  try { localStorage.setItem(RECORDS, JSON.stringify(records)); } catch {}
  return records;
}
export function newMatchId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}
