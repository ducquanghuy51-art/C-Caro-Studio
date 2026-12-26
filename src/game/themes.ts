import type { ThemeId } from './types';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  // 3D Scene & Atmosphere
  bgHex: string;
  fogHex: string;
  fogDensity: number;
  floorHex: string;
  boardBaseHex: string;
  boardEdgeHex: string;
  boardRoughness: number;
  boardMetalness: number;
  gridLineHex: string;
  gridAccentHex: string;
  gridLineOpacity: number;
  gridGlow: number;
  keyLightHex: string;
  keyLightIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimLightHex: string;
  rimLightIntensity: number;
  // UI Palette (solid / high-opacity rgba — zero backdrop-filter!)
  uiSurface: string;
  uiSurfaceElevated: string;
  uiBorder: string;
  uiText: string;
  uiTextMuted: string;
  uiAccent: string;
  uiAccentText: string;
  uiControlBg: string;
  uiControlHover: string;
  swatchPreview: [string, string, string];
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  hinoki: {
    id: 'hinoki',
    name: 'Zen Gỗ Hinoki',
    subtitle: 'Gỗ bách Nhật Bản thủ công, ánh sáng studio ấm',
    isDark: false,
    bgHex: '#dfd3be',
    fogHex: '#dfd3be',
    fogDensity: 0.009,
    floorHex: '#cec0a8',
    boardBaseHex: '#d5a365',
    boardEdgeHex: '#6b4423',
    boardRoughness: 0.72,
    boardMetalness: 0.03,
    gridLineHex: '#3f2814',
    gridAccentHex: '#7c4516',
    gridLineOpacity: 0.78,
    gridGlow: 0.0,
    keyLightHex: '#fff0d6',
    keyLightIntensity: 1.45,
    hemiSkyHex: '#e8f1ff',
    hemiGroundHex: '#966b3c',
    hemiIntensity: 0.52,
    rimLightHex: '#ffdca8',
    rimLightIntensity: 0.42,
    uiSurface: 'rgba(250, 246, 238, 0.96)',
    uiSurfaceElevated: 'rgba(255, 252, 247, 0.98)',
    uiBorder: 'rgba(116, 82, 46, 0.24)',
    uiText: '#23180e',
    uiTextMuted: '#634d39',
    uiAccent: '#9a4f1b',
    uiAccentText: '#ffffff',
    uiControlBg: 'rgba(122, 85, 48, 0.09)',
    uiControlHover: 'rgba(122, 85, 48, 0.16)',
    swatchPreview: ['#d5a365', '#6b4423', '#9a4f1b'],
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    subtitle: 'Lưới không gian phát sáng, quân cờ phát quang',
    isDark: true,
    bgHex: '#050812',
    fogHex: '#050812',
    fogDensity: 0.0085,
    floorHex: '#04060e',
    boardBaseHex: '#0b1122',
    boardEdgeHex: '#00d4ff',
    boardRoughness: 0.42,
    boardMetalness: 0.35,
    gridLineHex: '#00e5ff',
    gridAccentHex: '#ff2a85',
    gridLineOpacity: 0.88,
    gridGlow: 0.9,
    keyLightHex: '#d8f0ff',
    keyLightIntensity: 1.25,
    hemiSkyHex: '#1d4ed8',
    hemiGroundHex: '#3b0764',
    hemiIntensity: 0.48,
    rimLightHex: '#ff2a85',
    rimLightIntensity: 0.85,
    uiSurface: 'rgba(11, 16, 30, 0.96)',
    uiSurfaceElevated: 'rgba(16, 23, 42, 0.98)',
    uiBorder: 'rgba(0, 229, 255, 0.3)',
    uiText: '#f0f7ff',
    uiTextMuted: '#94a8c8',
    uiAccent: '#00d4ff',
    uiAccentText: '#04101d',
    uiControlBg: 'rgba(0, 229, 255, 0.11)',
    uiControlHover: 'rgba(0, 229, 255, 0.2)',
    swatchPreview: ['#0b1122', '#00e5ff', '#ff2a85'],
  },
  marble: {
    id: 'marble',
    name: 'Cẩm Thạch Hoàng Gia',
    subtitle: 'Đá cẩm thạch trắng vân xám, viền vàng ánh kim',
    isDark: false,
    bgHex: '#dde1e8',
    fogHex: '#dde1e8',
    fogDensity: 0.0085,
    floorHex: '#cbd1dc',
    boardBaseHex: '#eceef2',
    boardEdgeHex: '#a88438',
    boardRoughness: 0.32,
    boardMetalness: 0.06,
    gridLineHex: '#876b2c',
    gridAccentHex: '#b88f30',
    gridLineOpacity: 0.76,
    gridGlow: 0.0,
    keyLightHex: '#fff7e8',
    keyLightIntensity: 1.4,
    hemiSkyHex: '#e2e8f0',
    hemiGroundHex: '#7c8494',
    hemiIntensity: 0.54,
    rimLightHex: '#f5d484',
    rimLightIntensity: 0.45,
    uiSurface: 'rgba(248, 249, 251, 0.96)',
    uiSurfaceElevated: 'rgba(255, 255, 255, 0.98)',
    uiBorder: 'rgba(154, 122, 54, 0.26)',
    uiText: '#141820',
    uiTextMuted: '#545c6c',
    uiAccent: '#8e6b23',
    uiAccentText: '#ffffff',
    uiControlBg: 'rgba(142, 107, 35, 0.09)',
    uiControlHover: 'rgba(142, 107, 35, 0.16)',
    swatchPreview: ['#eceef2', '#a88438', '#1e293b'],
  },
  notebook: {
    id: 'notebook',
    name: 'Giấy Kẻ Ô Cổ Điển',
    subtitle: 'Vở ô ly học đường 3D dịu mắt, nét mực xanh',
    isDark: false,
    bgHex: '#e2e8f0',
    fogHex: '#e2e8f0',
    fogDensity: 0.0085,
    floorHex: '#cfd8e4',
    boardBaseHex: '#f6f7f2',
    boardEdgeHex: '#2b4f73',
    boardRoughness: 0.88,
    boardMetalness: 0.0,
    gridLineHex: '#4a79aa',
    gridAccentHex: '#c24141',
    gridLineOpacity: 0.72,
    gridGlow: 0.0,
    keyLightHex: '#fffcf5',
    keyLightIntensity: 1.35,
    hemiSkyHex: '#f8fafc',
    hemiGroundHex: '#94a3b8',
    hemiIntensity: 0.56,
    rimLightHex: '#dbeafe',
    rimLightIntensity: 0.35,
    uiSurface: 'rgba(252, 253, 250, 0.96)',
    uiSurfaceElevated: 'rgba(255, 255, 255, 0.98)',
    uiBorder: 'rgba(51, 92, 133, 0.24)',
    uiText: '#172536',
    uiTextMuted: '#4c627a',
    uiAccent: '#265380',
    uiAccentText: '#ffffff',
    uiControlBg: 'rgba(38, 83, 128, 0.09)',
    uiControlHover: 'rgba(38, 83, 128, 0.16)',
    swatchPreview: ['#f6f7f2', '#4a79aa', '#c24141'],
  },
};

export const THEME_ORDER: ThemeId[] = ['hinoki', 'cyberpunk', 'marble', 'notebook'];

export interface ColorSwatch {
  name: string;
  hex: string;
}

export const CURATED_PIECE_SWATCHES: ColorSwatch[] = [
  { name: 'Đỏ Ruby', hex: '#d92638' },
  { name: 'Xanh Cobalt', hex: '#1d5fd6' },
  { name: 'Vàng Hoàng Kim', hex: '#d49b1a' },
  { name: 'Ngọc Lục Bảo', hex: '#0d9468' },
  { name: 'Tím Hoàng Gia', hex: '#7c3aed' },
  { name: 'Hồng Rose Gold', hex: '#e05780' },
  { name: 'Cam San Hô', hex: '#ea580c' },
  { name: 'Xanh Cyan', hex: '#06b6d4' },
  { name: 'Đen Obsidian', hex: '#1c2028' },
  { name: 'Trắng Ngọc Trai', hex: '#f1f5f9' },
  { name: 'Xanh Lá Mạ', hex: '#65a30d' },
  { name: 'Đỏ Rượu Vang', hex: '#881337' },
];

export const DEFAULT_PIECE_COLORS = {
  X: '#d92638', // Đỏ Ruby
  O: '#1d5fd6', // Xanh Cobalt
};

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const hn = ((h % 360) + 360) % 360;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hn < 60) {
    r = c;
    g = x;
  } else if (hn < 120) {
    r = x;
    g = c;
  } else if (hn < 180) {
    g = c;
    b = x;
  } else if (hn < 240) {
    g = x;
    b = c;
  } else if (hn < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Computes relative luminance (0..1) to automatically derive high-contrast metallic rim
 * & emissive intensity so pieces stay crisp on both light (Hinoki/Marble/Notebook) and dark (Cyberpunk) boards.
 */
export function getColorLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastingRimHex(pieceHex: string, theme: ThemeConfig): string {
  const pieceLum = getColorLuminance(pieceHex);
  if (theme.isDark) {
    // On dark cyberpunk boards, dark pieces get a bright luminous rim
    return pieceLum < 0.35 ? '#cbd5e1' : '#ffffff';
  }
  // On light boards, very light pieces (e.g. Pearl White) get a refined dark bronze/slate rim
  return pieceLum > 0.72 ? '#334155' : '#f8fafc';
}
