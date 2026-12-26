import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Home, Pause, Play, RefreshCw, Trophy } from 'lucide-react';
import type { ThemeConfig } from '../game/themes';
import type { BoardBounds, PieceColors, Player } from '../game/types';

interface StatusModalProps {
  kind: 'paused' | 'victory' | null;
  theme: ThemeConfig;
  winner: Player | null;
  winnerLabel: string;
  pieceColors: PieceColors;
  moveCount: number;
  bounds: BoardBounds;
  elapsedSeconds: number;
  onResumeOrInspect: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function StatusModal({
  kind,
  theme,
  winner,
  winnerLabel,
  pieceColors,
  moveCount,
  bounds,
  elapsedSeconds,
  onResumeOrInspect,
  onRestart,
  onReturnTitle,
}: StatusModalProps) {
  return (
    <AnimatePresence>
      {kind && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(6, 10, 20, 0.56)' }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={kind === 'victory' ? 'Kết quả ván đấu' : 'Tạm dừng ván đấu'}
            className="w-full max-w-[380px] rounded-2xl p-6 shadow-2xl"
            style={{
              backgroundColor: theme.uiSurfaceElevated,
              border: `1px solid ${theme.uiBorder}`,
              color: theme.uiText,
            }}
          >
            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor:
                    kind === 'victory' && winner ? pieceColors[winner] : theme.uiAccent,
                  color: '#ffffff',
                }}
              >
                {kind === 'victory' ? (
                  <Trophy className="w-5 h-5" />
                ) : (
                  <Pause className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold leading-tight">
                  {kind === 'victory' ? `${winnerLabel} chiến thắng` : 'Tạm dừng'}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: theme.uiTextMuted }}>
                  {kind === 'victory'
                    ? 'Hoàn thành đường 5 quân hợp lệ trên bàn cờ vô hạn'
                    : 'Trận đấu đang được giữ nguyên trạng thái'}
                </p>
              </div>
            </div>

            {/* Run stats (tabular-nums) */}
            <div
              className="grid grid-cols-3 gap-2.5 p-3 rounded-xl mb-5"
              style={{ backgroundColor: theme.uiControlBg }}
            >
              <div>
                <div className="text-[11px]" style={{ color: theme.uiTextMuted }}>
                  Số nước
                </div>
                <div className="font-mono-num text-lg font-bold">{moveCount}</div>
              </div>
              <div>
                <div className="text-[11px]" style={{ color: theme.uiTextMuted }}>
                  Bàn cờ
                </div>
                <div className="font-mono-num text-lg font-bold">
                  {bounds.width}×{bounds.height}
                </div>
              </div>
              <div>
                <div className="text-[11px]" style={{ color: theme.uiTextMuted }}>
                  Thời gian
                </div>
                <div className="font-mono-num text-lg font-bold">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              {kind === 'paused' ? (
                <button
                  type="button"
                  onClick={onResumeOrInspect}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold cursor-pointer"
                  style={{
                    backgroundColor: theme.uiAccent,
                    color: theme.uiAccentText,
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Tiếp tục trận đấu</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestart}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold cursor-pointer"
                  style={{
                    backgroundColor: theme.uiAccent,
                    color: theme.uiAccentText,
                  }}
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Chơi ván mới</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {kind === 'victory' ? (
                  <button
                    type="button"
                    onClick={onResumeOrInspect}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: theme.uiControlBg,
                      color: theme.uiText,
                    }}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem bàn cờ</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: theme.uiControlBg,
                      color: theme.uiText,
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Ván mới</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: theme.uiControlBg,
                    color: theme.uiText,
                  }}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Màn hình chính</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
