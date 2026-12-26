import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Crosshair, Redo2, RotateCcw, Undo2, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ThemeConfig } from '../game/themes';
import type { MoveRecord, PieceColors } from '../game/types';

interface HistoryDrawerProps {
  open: boolean;
  theme: ThemeConfig;
  moves: MoveRecord[];
  currentIndex: number;
  pieceColors: PieceColors;
  canUndo: boolean;
  canRedo: boolean;
  hasLastMove: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFocusLastMove: () => void;
  onJumpToMove: (index: number) => void;
  onClose: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function HistoryDrawer({
  open,
  theme,
  moves,
  currentIndex,
  pieceColors,
  canUndo,
  canRedo,
  hasLastMove,
  onUndo,
  onRedo,
  onFocusLastMove,
  onJumpToMove,
  onClose,
}: HistoryDrawerProps) {
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open && activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [open, currentIndex, moves.length]);

  const actionBtnStyle = (disabled: boolean) => ({
    backgroundColor: theme.uiControlBg,
    color: theme.uiText,
    opacity: disabled ? 0.42 : 1,
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 340, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 340, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Lịch sử nước đi"
          data-testid="history-drawer"
          className="fixed top-16 right-4 bottom-24 z-30 w-[312px] max-w-[calc(100vw-2rem)] rounded-2xl flex flex-col shadow-2xl pointer-events-auto overflow-hidden"
          style={{
            backgroundColor: theme.uiSurface,
            border: `1px solid ${theme.uiBorder}`,
            color: theme.uiText,
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: `1px solid ${theme.uiBorder}` }}
          >
            <div>
              <h2 className="text-sm font-bold">Lịch sử nước đi</h2>
              <div className="text-xs font-mono-num" style={{ color: theme.uiTextMuted }}>
                Nước {Math.max(0, currentIndex + 1)} / {moves.length} · Nhấp để tua ngược
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng lịch sử nước đi"
              className="p-1.5 rounded-lg transition-colors cursor-pointer"
              style={{ backgroundColor: theme.uiControlBg, color: theme.uiText }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Unified Time-Travel & Focus Action Bar: Đi lại, Đi tiếp, Nước vừa đi */}
          <div
            className="grid grid-cols-3 gap-1.5 px-3 py-2.5"
            style={{ borderBottom: `1px solid ${theme.uiBorder}` }}
          >
            <button
              type="button"
              disabled={!canUndo}
              onClick={(e) => {
                e.currentTarget.blur();
                onUndo();
              }}
              title="Đi lại nước trước (Z)"
              aria-label="Đi lại"
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-opacity cursor-pointer disabled:cursor-not-allowed"
              style={actionBtnStyle(!canUndo)}
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span>Đi lại</span>
            </button>

            <button
              type="button"
              disabled={!canRedo}
              onClick={(e) => {
                e.currentTarget.blur();
                onRedo();
              }}
              title="Đi tiếp nước đã lùi (Y)"
              aria-label="Đi tiếp"
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-opacity cursor-pointer disabled:cursor-not-allowed"
              style={actionBtnStyle(!canRedo)}
            >
              <Redo2 className="w-3.5 h-3.5 shrink-0" />
              <span>Đi tiếp</span>
            </button>

            <button
              type="button"
              disabled={!hasLastMove}
              onClick={(e) => {
                e.currentTarget.blur();
                onFocusLastMove();
              }}
              title="Đưa camera tới nước vừa đi"
              aria-label="Nước vừa đi"
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-opacity cursor-pointer disabled:cursor-not-allowed"
              style={actionBtnStyle(!hasLastMove)}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Vừa đi</span>
            </button>
          </div>

          {/* Initial empty board state button */}
          <div className="px-3 pt-2.5 pb-1">
            <button
              type="button"
              onClick={() => onJumpToMove(-1)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  currentIndex === -1 ? theme.uiAccent : theme.uiControlBg,
                color: currentIndex === -1 ? theme.uiAccentText : theme.uiTextMuted,
              }}
            >
              <span className="flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Khởi đầu ván đấu (0 nước)
              </span>
              <span className="font-mono-num">#0</span>
            </button>
          </div>

          {/* Chronological Move List */}
          <div className="flex-1 overflow-y-auto studio-scroll px-3 py-2 space-y-1">
            {moves.length === 0 ? (
              <div
                className="py-10 text-center text-xs"
                style={{ color: theme.uiTextMuted }}
              >
                Chưa có nước đi nào. Hãy nhấp lên bàn cờ 3D để bắt đầu.
              </div>
            ) : (
              moves.map((m) => {
                const isCurrent = m.index === currentIndex;
                const isFuture = m.index > currentIndex;
                const pColor = pieceColors[m.player];

                return (
                  <button
                    key={`${m.index}-${m.key}`}
                    ref={isCurrent ? activeRowRef : null}
                    type="button"
                    onClick={() => onJumpToMove(m.index)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isCurrent
                        ? theme.uiAccent
                        : theme.uiControlBg,
                      color: isCurrent ? theme.uiAccentText : theme.uiText,
                      opacity: isFuture ? 0.45 : 1,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="font-mono-num text-[11px] w-6 shrink-0"
                        style={{
                          opacity: isCurrent ? 0.9 : 0.65,
                        }}
                      >
                        #{m.moveNumber}
                      </span>
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0"
                        style={{
                          backgroundColor: pColor,
                          color: '#ffffff',
                          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.28)',
                        }}
                      >
                        {m.player}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold font-mono-num">
                          <span>{m.label}</span>
                          <span style={{ opacity: 0.7 }}>
                            ({m.x},{m.y})
                          </span>
                        </div>
                        {m.threatTag && (
                          <div
                            className="text-[11px] font-semibold leading-tight"
                            style={{
                              color: isCurrent
                                ? theme.uiAccentText
                                : m.threatLevel === 2
                                  ? '#dc2626'
                                  : '#d97706',
                            }}
                          >
                            {m.threatTag}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 text-[11px] font-mono-num shrink-0"
                      style={{ opacity: isCurrent ? 0.88 : 0.6 }}
                    >
                      <Clock className="w-3 h-3" />
                      <span>{formatTime(m.timestamp)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
