import { AnimatePresence, motion } from 'framer-motion';
import { Check, Palette, Shapes, X } from 'lucide-react';
import { useState } from 'react';
import {
  CURATED_PIECE_SWATCHES,
  hexToHsl,
  hslToHex,
  THEME_ORDER,
  THEMES,
  type ThemeConfig,
} from '../game/themes';
import type { PieceColors, PieceStyle, Player, ThemeId } from '../game/types';

interface CustomizeDrawerProps {
  open: boolean;
  theme: ThemeConfig;
  themeId: ThemeId;
  pieceStyle: PieceStyle;
  pieceColors: PieceColors;
  onThemeChange: (id: ThemeId) => void;
  onPieceStyleChange: (style: PieceStyle) => void;
  onPieceColorChange: (player: Player, hex: string) => void;
  onClose: () => void;
}

export function CustomizeDrawer({
  open,
  theme,
  themeId,
  pieceStyle,
  pieceColors,
  onThemeChange,
  onPieceStyleChange,
  onPieceColorChange,
  onClose,
}: CustomizeDrawerProps) {
  const [activeSide, setActiveSide] = useState<Player>('X');
  const activeHex = pieceColors[activeSide];
  const hsl = hexToHsl(activeHex);

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 360, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 360, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Tùy biến giao diện và màu quân cờ"
          data-testid="customize-drawer"
          className="fixed top-16 right-4 bottom-24 z-30 w-[332px] max-w-[calc(100vw-2rem)] rounded-2xl flex flex-col shadow-2xl pointer-events-auto overflow-hidden"
          style={{
            backgroundColor: theme.uiSurface,
            border: `1px solid ${theme.uiBorder}`,
            color: theme.uiText,
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3.5"
            style={{ borderBottom: `1px solid ${theme.uiBorder}` }}
          >
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4" style={{ color: theme.uiAccent }} />
              <h2 className="text-sm font-bold">Chủ đề & Màu quân 3D</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng tùy biến"
              className="p-1.5 rounded-lg transition-colors cursor-pointer"
              style={{ backgroundColor: theme.uiControlBg, color: theme.uiText }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
            {/* 1. 4 Studio Themes */}
            <section>
              <h3
                className="text-xs font-semibold mb-2.5"
                style={{ color: theme.uiTextMuted }}
              >
                Phong cách bàn cờ 3D
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {THEME_ORDER.map((id) => {
                  const cfg = THEMES[id];
                  const selected = id === themeId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onThemeChange(id)}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? theme.uiAccent : theme.uiControlBg,
                        color: selected ? theme.uiAccentText : theme.uiText,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug">{cfg.name}</div>
                        <div
                          className="text-[11px] truncate"
                          style={{ opacity: selected ? 0.88 : 0.7 }}
                        >
                          {cfg.subtitle}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {cfg.swatchPreview.map((sw, idx) => (
                          <span
                            key={idx}
                            className="w-4 h-4 rounded-full"
                            style={{
                              backgroundColor: sw,
                              border: '1px solid rgba(128,128,128,0.45)',
                            }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. 3D Piece Style */}
            <section>
              <h3
                className="text-xs font-semibold mb-2.5 flex items-center gap-1.5"
                style={{ color: theme.uiTextMuted }}
              >
                <Shapes className="w-3.5 h-3.5" />
                Kiểu dáng quân cờ 3D
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['sculpted', 'X / O Khối 3D'],
                    ['stones', 'Đá Cờ Vây 3D'],
                  ] as const
                ).map(([st, label]) => {
                  const active = pieceStyle === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onPieceStyleChange(st)}
                      className="py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: active ? theme.uiAccent : theme.uiControlBg,
                        color: active ? theme.uiAccentText : theme.uiText,
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Custom Piece Colors (Both Sides + Curated Swatches + Full-Spectrum HSL) */}
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3
                  className="text-xs font-semibold"
                  style={{ color: theme.uiTextMuted }}
                >
                  Phổ màu quân cờ
                </h3>
                <span className="font-mono-num text-[11px]" style={{ color: theme.uiTextMuted }}>
                  {activeHex.toUpperCase()}
                </span>
              </div>

              {/* Player side selector tabs */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                {(['X', 'O'] as const).map((side) => {
                  const selected = activeSide === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setActiveSide(side)}
                      className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? theme.uiAccent : theme.uiControlBg,
                        color: selected ? theme.uiAccentText : theme.uiText,
                      }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: pieceColors[side],
                          border: '1.5px solid rgba(255,255,255,0.8)',
                        }}
                      />
                      <span>Bên {side}</span>
                    </button>
                  );
                })}
              </div>

              {/* Curated luxury swatches */}
              <div className="grid grid-cols-6 gap-2 mb-4">
                {CURATED_PIECE_SWATCHES.map((sw) => {
                  const isMatch = activeHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      aria-label={`Chọn màu ${sw.name} cho bên ${activeSide}`}
                      onClick={() => onPieceColorChange(activeSide, sw.hex)}
                      className="w-full aspect-square rounded-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                      style={{
                        backgroundColor: sw.hex,
                        border: isMatch
                          ? `2.5px solid ${theme.uiText}`
                          : '1px solid rgba(128,128,128,0.35)',
                      }}
                    >
                      {isMatch && (
                        <Check
                          className="w-3.5 h-3.5"
                          style={{
                            color: sw.hex === '#f1f5f9' ? '#0f172a' : '#ffffff',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Full-Spectrum HSL Sliders */}
              <div
                className="p-3 rounded-xl space-y-3"
                style={{ backgroundColor: theme.uiControlBg }}
              >
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <label htmlFor="hsl-hue">Sắc độ (Hue)</label>
                    <span className="font-mono-num">{hsl.h}°</span>
                  </div>
                  <input
                    id="hsl-hue"
                    type="range"
                    min={0}
                    max={359}
                    value={hsl.h}
                    onChange={(e) =>
                      onPieceColorChange(
                        activeSide,
                        hslToHex(Number(e.target.value), Math.max(hsl.s, 45), hsl.l),
                      )
                    }
                    className="w-full studio-slider rounded-full"
                    style={{
                      background:
                        'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                    }}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <label htmlFor="hsl-sat">Độ bão hòa (Saturation)</label>
                    <span className="font-mono-num">{hsl.s}%</span>
                  </div>
                  <input
                    id="hsl-sat"
                    type="range"
                    min={0}
                    max={100}
                    value={hsl.s}
                    onChange={(e) =>
                      onPieceColorChange(
                        activeSide,
                        hslToHex(hsl.h, Number(e.target.value), hsl.l),
                      )
                    }
                    className="w-full studio-slider rounded-full"
                    style={{
                      background: `linear-gradient(to right, ${hslToHex(hsl.h, 0, hsl.l)}, ${hslToHex(hsl.h, 100, hsl.l)})`,
                    }}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <label htmlFor="hsl-light">Độ sáng (Lightness)</label>
                    <span className="font-mono-num">{hsl.l}%</span>
                  </div>
                  <input
                    id="hsl-light"
                    type="range"
                    min={10}
                    max={92}
                    value={hsl.l}
                    onChange={(e) =>
                      onPieceColorChange(
                        activeSide,
                        hslToHex(hsl.h, hsl.s, Number(e.target.value)),
                      )
                    }
                    className="w-full studio-slider rounded-full"
                    style={{
                      background: `linear-gradient(to right, #111827, ${hslToHex(hsl.h, hsl.s, 50)}, #f8fafc)`,
                    }}
                  />
                </div>
              </div>
            </section>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
