import { motion } from 'framer-motion';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Grid,
  History,
  Maximize2,
  Palette,
} from 'lucide-react';
import type { ThemeConfig } from '../game/themes';
import type { CameraMode } from '../game/types';

interface BottomDockProps {
  theme: ThemeConfig;
  collapsed: boolean;
  moveCount: number;
  cameraMode: CameraMode;
  autoFit: boolean;
  historyOpen: boolean;
  customizeOpen: boolean;
  onToggleCollapse: () => void;
  onToggleCameraMode: () => void;
  onFitAll: () => void;
  onToggleHistory: () => void;
  onToggleCustomize: () => void;
}

export function BottomDock({
  theme,
  collapsed,
  moveCount,
  cameraMode,
  autoFit,
  historyOpen,
  customizeOpen,
  onToggleCollapse,
  onToggleCameraMode,
  onFitAll,
  onToggleHistory,
  onToggleCustomize,
}: BottomDockProps) {
  const btnStyle = (active = false) => ({
    backgroundColor: active ? theme.uiAccent : theme.uiControlBg,
    color: active ? theme.uiAccentText : theme.uiText,
  });

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw] pointer-events-none">
      {/* Collapse / Expand toggle handle */}
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleCollapse();
        }}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Hiện bảng điều khiển' : 'Ẩn bảng điều khiển'}
        className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-t-xl text-[11px] font-semibold transition-colors cursor-pointer"
        style={{
          backgroundColor: theme.uiSurface,
          borderTop: `1px solid ${theme.uiBorder}`,
          borderLeft: `1px solid ${theme.uiBorder}`,
          borderRight: `1px solid ${theme.uiBorder}`,
          color: theme.uiTextMuted,
        }}
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Hiện điều khiển</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Ẩn điều khiển</span>
          </>
        )}
      </button>

      {/* Streamlined 4-Control Horizontal Dock */}
      <motion.div
        initial={false}
        animate={{
          y: collapsed ? 88 : 0,
          opacity: collapsed ? 0 : 1,
        }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl px-2 sm:px-2.5 py-1.5 sm:py-2 shadow-2xl flex items-center gap-1.5 max-w-full"
        style={{
          pointerEvents: collapsed ? 'none' : 'auto',
          backgroundColor: theme.uiSurface,
          border: `1px solid ${theme.uiBorder}`,
          color: theme.uiText,
        }}
      >
        {/* 1. 3D / 2D Camera Perspective */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCameraMode();
          }}
          aria-label={
            cameraMode === '3d'
              ? 'Chuyển sang góc nhìn 2D từ trên xuống'
              : 'Chuyển sang góc nhìn 3D điện ảnh'
          }
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={btnStyle(cameraMode === '2d')}
        >
          {cameraMode === '3d' ? (
            <>
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">3D Điện ảnh</span>
            </>
          ) : (
            <>
              <Grid className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">2D</span>
              <span className="hidden sm:inline">2D Từ trên</span>
            </>
          )}
        </button>

        {/* 2. Unified One-Click Fit & Auto-Center Camera */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onFitAll();
          }}
          title={
            autoFit
              ? 'Đang tự động căn toàn bàn — nhấp để đặt lại góc nhìn chuẩn (F)'
              : 'Đưa camera về chính giữa, bao quát toàn bàn cờ và bật lại tự động căn (F)'
          }
          aria-label="Bao quát toàn bàn"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={btnStyle(!autoFit)}
        >
          <Maximize2 className="w-3.5 h-3.5 shrink-0" />
          <span>Bao quát</span>
        </button>

        <div
          className="w-px h-5 mx-0.5 shrink-0"
          style={{ backgroundColor: theme.uiBorder }}
          aria-hidden="true"
        />

        {/* 3. Unified Move History (contains Đi lại, Đi tiếp, Nước vừa đi & timeline) */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleHistory();
          }}
          title="Mở lịch sử nước đi, đi lại, đi tiếp và tới nước vừa đi (L)"
          aria-label="Lịch sử nước đi"
          aria-expanded={historyOpen}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={btnStyle(historyOpen)}
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span>Lịch sử</span>
          {moveCount > 0 && (
            <span className="font-mono-num text-[11px] opacity-80">({moveCount})</span>
          )}
        </button>

        {/* 4. Theme & Piece Color Studio */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCustomize();
          }}
          title="Đổi chủ đề bàn cờ & màu quân 3D (T)"
          aria-label="Chủ đề và màu quân cờ"
          aria-expanded={customizeOpen}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={btnStyle(customizeOpen)}
        >
          <Palette className="w-3.5 h-3.5 shrink-0" />
          <span>Chủ đề</span>
        </button>
      </motion.div>
    </div>
  );
}
