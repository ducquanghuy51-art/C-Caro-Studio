import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Flame } from 'lucide-react';
import type { ThreatAnalysis } from '../game/types';

interface ThreatBannerProps {
  threats: ThreatAnalysis;
  hasWin: boolean;
}

export function ThreatBanner({ threats, hasWin }: ThreatBannerProps) {
  const visible = !hasWin && threats.maxLevel > 0 && Boolean(threats.bannerTitle);
  const isCritical = threats.maxLevel === 2;

  return (
    <div className="fixed top-[68px] sm:top-[72px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 max-w-[92vw]">
      <AnimatePresence mode="wait">
        {visible && (
          <motion.div
            key={`${threats.maxLevel}-${threats.bannerTitle}-${threats.threateningPlayer}`}
            initial={{ opacity: 0, y: -18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="assertive"
            data-testid="threat-banner"
            data-threat-level={threats.maxLevel}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl shadow-2xl"
            style={{
              backgroundColor: isCritical ? 'rgba(153, 27, 27, 0.96)' : 'rgba(146, 64, 14, 0.96)',
              border: isCritical
                ? '1.5px solid rgba(252, 165, 165, 0.7)'
                : '1.5px solid rgba(253, 224, 71, 0.6)',
              color: '#ffffff',
            }}
          >
            {isCritical ? (
              <Flame className="w-5 h-5 shrink-0 text-red-200" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-200" />
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-wide leading-tight whitespace-nowrap">
                {threats.bannerTitle}
              </div>
              {threats.bannerSubtitle && (
                <div className="text-xs opacity-90 leading-snug truncate">
                  {threats.bannerSubtitle}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
