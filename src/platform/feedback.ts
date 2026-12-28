import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
export function feedback(kind: 'place' | 'win' | 'loss' | 'draw' | 'select'): void {
  if (Capacitor.isNativePlatform()) {
    const action = kind === 'win' || kind === 'loss' || kind === 'draw'
      ? Haptics.notification({ type: kind === 'win' ? NotificationType.Success : kind === 'loss' ? NotificationType.Error : NotificationType.Warning })
      : Haptics.impact({ style: kind === 'place' ? ImpactStyle.Medium : ImpactStyle.Light });
    void action.catch(() => {});
  } else if (kind === 'place' && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
}
