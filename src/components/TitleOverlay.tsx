import { motion } from 'framer-motion';
import { Bot, Play, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { ThemeConfig } from '../game/themes';
import type { AIDifficulty, GameMode, GameRule } from '../game/types';

interface TitleOverlayProps {
  theme: ThemeConfig;
  mode: GameMode;
  difficulty: AIDifficulty;
  rule: GameRule;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (d: AIDifficulty) => void;
  onRuleChange: (r: GameRule) => void;
  onStart: () => void;
}

export function TitleOverlay({
  theme,
  mode,
  difficulty,
  rule,
  onModeChange,
  onDifficultyChange,
  onRuleChange,
  onStart,
}: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none"
      style={{
        background: theme.isDark
          ? 'linear-gradient(90deg, rgba(5,8,18,0.92) 0%, rgba(5,8,18,0.62) 34%, rgba(5,8,18,0.06) 64%, rgba(5,8,18,0) 100%)'
          : 'linear-gradient(90deg, rgba(226,215,197,0.92) 0%, rgba(226,215,197,0.58) 34%, rgba(226,215,197,0.06) 62%, rgba(226,215,197,0) 100%)',
      }}
    >
      {/* Top spacer */}
      <div />

      {/* Left-aligned Hero Lockup + Setup Card over calm negative space */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[430px] pointer-events-auto"
      >
        {/* Bespoke inline SVG Title Emblem */}
        <div className="mb-5">
          <svg
            viewBox="0 0 460 84"
            className="w-full max-w-[430px] h-auto"
            role="img"
            aria-label="Caro 3D Vô Hạn"
          >
            {/* Geometric 3x3 infinite grid insignia */}
            <g transform="translate(2, 10)">
              <rect
                x="0"
                y="0"
                width="58"
                height="58"
                rx="10"
                fill={theme.uiSurfaceElevated}
                stroke={theme.uiAccent}
                strokeWidth="2"
              />
              <line x1="20" y1="6" x2="20" y2="52" stroke={theme.uiBorder} strokeWidth="1.4" />
              <line x1="38" y1="6" x2="38" y2="52" stroke={theme.uiBorder} strokeWidth="1.4" />
              <line x1="6" y1="20" x2="52" y2="20" stroke={theme.uiBorder} strokeWidth="1.4" />
              <line x1="6" y1="38" x2="52" y2="38" stroke={theme.uiBorder} strokeWidth="1.4" />
              {/* Sculpted X mark */}
              <path
                d="M11 11 L17 17 M17 11 L11 17"
                stroke="#d92638"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M26 26 L32 32 M32 26 L26 32"
                stroke="#d92638"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              {/* Sculpted O mark */}
              <circle
                cx="45"
                cy="45"
                r="4.2"
                fill="none"
                stroke="#1d5fd6"
                strokeWidth="2.6"
              />
              <circle
                cx="45"
                cy="14"
                r="4.2"
                fill="none"
                stroke="#1d5fd6"
                strokeWidth="2.6"
              />
            </g>

            {/* Editorial Display Typography */}
            <text
              x="74"
              y="40"
              fill={theme.uiText}
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '34px',
                fontWeight: 700,
                letterSpacing: '0.015em',
              }}
            >
              CARO 3D VÔ HẠN
            </text>
            <text
              x="76"
              y="62"
              fill={theme.uiTextMuted}
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: '11.5px',
                fontWeight: 600,
                letterSpacing: '0.045em',
              }}
            >
              BÀN CỜ MỞ RỘNG KHÔNG GIỚI HẠN · GOMOKU STUDIO
            </text>
          </svg>
        </div>

        {/* Setup Card (single elevation, crisp hairline border, zero backdrop-filter) */}
        <div
          className="rounded-2xl p-5 shadow-xl"
          style={{
            backgroundColor: theme.uiSurface,
            border: `1px solid ${theme.uiBorder}`,
            color: theme.uiText,
          }}
        >
          {/* Mode selection */}
          <div className="mb-4">
            <div
              className="text-xs font-semibold mb-2"
              style={{ color: theme.uiTextMuted }}
            >
              Chế độ thi đấu
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onModeChange('ai')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: mode === 'ai' ? theme.uiAccent : theme.uiControlBg,
                  color: mode === 'ai' ? theme.uiAccentText : theme.uiText,
                }}
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>Đấu với AI</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange('pvp')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: mode === 'pvp' ? theme.uiAccent : theme.uiControlBg,
                  color: mode === 'pvp' ? theme.uiAccentText : theme.uiText,
                }}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>2 Người chơi</span>
              </button>
            </div>
          </div>

          {/* AI Difficulty selector (only shown in AI mode) */}
          {mode === 'ai' && (
            <div className="mb-4">
              <div
                className="text-xs font-semibold mb-2"
                style={{ color: theme.uiTextMuted }}
              >
                Trình độ AI
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['easy', 'Dễ'],
                    ['medium', 'Trung bình'],
                    ['hard', 'Cao thủ'],
                  ] as const
                ).map(([val, label]) => {
                  const active = difficulty === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onDifficultyChange(val)}
                      className="py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
            </div>
          )}

          {/* Game Rule selector */}
          <div className="mb-5">
            <div
              className="text-xs font-semibold mb-2"
              style={{ color: theme.uiTextMuted }}
            >
              Luật chiến thắng
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onRuleChange('vietnamese')}
                className="flex flex-col items-start p-2.5 rounded-xl text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor:
                    rule === 'vietnamese' ? theme.uiAccent : theme.uiControlBg,
                  color: rule === 'vietnamese' ? theme.uiAccentText : theme.uiText,
                }}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  Caro Việt Nam
                </span>
                <span
                  className="text-[11px] mt-0.5 leading-snug"
                  style={{
                    opacity: rule === 'vietnamese' ? 0.9 : 0.72,
                  }}
                >
                  Đủ 5 quân, không bị chặn 2 đầu
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRuleChange('freestyle')}
                className="flex flex-col items-start p-2.5 rounded-xl text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor:
                    rule === 'freestyle' ? theme.uiAccent : theme.uiControlBg,
                  color: rule === 'freestyle' ? theme.uiAccentText : theme.uiText,
                }}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Gomoku Tự do
                </span>
                <span
                  className="text-[11px] mt-0.5 leading-snug"
                  style={{
                    opacity: rule === 'freestyle' ? 0.9 : 0.72,
                  }}
                >
                  Đủ 5 quân liên tiếp là thắng
                </span>
              </button>
            </div>
          </div>

          {/* Primary Start CTA */}
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl text-sm font-bold tracking-wide shadow-md transition-transform active:scale-[0.99] cursor-pointer"
            style={{
              backgroundColor: theme.uiAccent,
              color: theme.uiAccentText,
            }}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Bắt đầu ván đấu</span>
          </button>
        </div>
      </motion.div>

      {/* Single flat borderless bottom control hint */}
      <div
        className="text-xs font-medium tracking-wide"
        style={{ color: theme.uiTextMuted }}
      >
        Chuột trái Đặt quân · Kéo chuột Di chuyển bàn cờ vô hạn · Cuộn Phóng to/thu nhỏ · Enter Bắt đầu
      </div>
    </div>
  );
}
