import { Compass } from 'lucide-react';
import type React from 'react';
import { parseCoordKey } from '../game/engine';
import type { ThemeConfig } from '../game/themes';
import type {
  BoardBounds,
  Coord,
  CoordKey,
  PieceColors,
  Player,
  ViewportRect,
} from '../game/types';

interface MinimapProps {
  visible: boolean;
  theme: ThemeConfig;
  board: ReadonlyMap<CoordKey, Player>;
  bounds: BoardBounds;
  lastMove: Coord | null;
  pieceColors: PieceColors;
  viewport: ViewportRect;
  onNavigate: (x: number, y: number) => void;
}

export function Minimap({
  visible,
  theme,
  board,
  bounds,
  lastMove,
  pieceColors,
  viewport,
  onNavigate,
}: MinimapProps) {
  if (!visible) return null;

  const size = 148;
  const pad = 10;
  const inner = size - pad * 2;
  const span = Math.max(bounds.width, bounds.height, 15);
  const centerX = (bounds.minX + bounds.maxX) * 0.5;
  const centerY = (bounds.minY + bounds.maxY) * 0.5;

  const toSvgX = (gx: number) => pad + ((gx - centerX) / span + 0.5) * inner;
  const toSvgY = (gy: number) => pad + ((gy - centerY) / span + 0.5) * inner;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left - pad) / inner - 0.5;
    const ry = (e.clientY - rect.top - pad) / inner - 0.5;
    const targetX = Math.round(centerX + rx * span);
    const targetY = Math.round(centerY + ry * span);
    onNavigate(targetX, targetY);
  };

  const vpW = Math.min(inner, (viewport.spanX / span) * inner);
  const vpH = Math.min(inner, (viewport.spanY / span) * inner);
  const vpX = toSvgX(viewport.centerX) - vpW / 2;
  const vpY = toSvgY(viewport.centerY) - vpH / 2;

  const pieces: Array<{ x: number; y: number; player: Player }> = [];
  for (const [k, p] of board.entries()) {
    const c = parseCoordKey(k);
    pieces.push({ x: c.x, y: c.y, player: p });
  }

  return (
    <div
      data-testid="minimap"
      className="fixed bottom-24 right-4 z-20 rounded-xl p-2 shadow-xl pointer-events-auto"
      style={{
        backgroundColor: theme.uiSurface,
        border: `1px solid ${theme.uiBorder}`,
        color: theme.uiText,
      }}
    >
      <div className="flex items-center justify-between px-1 pb-1.5 text-[11px] font-semibold">
        <span className="flex items-center gap-1">
          <Compass className="w-3 h-3" style={{ color: theme.uiAccent }} />
          Bản đồ
        </span>
        <span className="font-mono-num" style={{ color: theme.uiTextMuted }}>
          {bounds.width}×{bounds.height}
        </span>
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        onClick={handleClick}
        role="button"
        aria-label="Bản đồ thu nhỏ bàn cờ vô hạn, nhấp để di chuyển camera"
        className="rounded-lg cursor-crosshair block"
        style={{
          backgroundColor: theme.isDark ? '#0a1020' : '#f1ece2',
          border: `1px solid ${theme.uiBorder}`,
        }}
      >
        {/* Origin crosshair */}
        <line
          x1={toSvgX(0)}
          y1={pad}
          x2={toSvgX(0)}
          y2={size - pad}
          stroke={theme.uiBorder}
          strokeDasharray="2 2"
        />
        <line
          x1={pad}
          y1={toSvgY(0)}
          x2={size - pad}
          y2={toSvgY(0)}
          stroke={theme.uiBorder}
          strokeDasharray="2 2"
        />

        {/* Placed stones */}
        {pieces.map((p) => (
          <circle
            key={`${p.x},${p.y}`}
            cx={toSvgX(p.x)}
            cy={toSvgY(p.y)}
            r={Math.max(2.1, Math.min(3.8, inner / span / 2.2))}
            fill={pieceColors[p.player]}
          />
        ))}

        {/* Last move marker */}
        {lastMove && (
          <circle
            cx={toSvgX(lastMove.x)}
            cy={toSvgY(lastMove.y)}
            r={Math.max(3.6, Math.min(5.5, inner / span / 1.5))}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.5"
          />
        )}

        {/* Current Camera Viewport Box */}
        <rect
          x={Math.max(2, Math.min(size - vpW - 2, vpX))}
          y={Math.max(2, Math.min(size - vpH - 2, vpY))}
          width={Math.max(12, vpW)}
          height={Math.max(12, vpH)}
          rx="3"
          fill="none"
          stroke={theme.uiAccent}
          strokeWidth="1.4"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
