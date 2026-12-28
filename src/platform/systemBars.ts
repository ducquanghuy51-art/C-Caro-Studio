import { Capacitor, registerPlugin } from '@capacitor/core';
const bars = registerPlugin<{ setDark: (options: { dark: boolean }) => Promise<void> }>('CaroSystemBars');
export function setSystemBarTheme(dark: boolean): void {
  if (Capacitor.getPlatform() === 'android') void bars.setDark({dark}).catch(() => {});
}
