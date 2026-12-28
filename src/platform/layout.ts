import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
const query = '(max-width: 1024px), (pointer: coarse)';
export function useTouchLayout(): boolean {
  const [touch, setTouch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query), update = () => setTouch(m.matches);
    m.addEventListener('change', update); update();
    return () => m.removeEventListener('change', update);
  }, []);
  return Capacitor.isNativePlatform() || touch;
}
