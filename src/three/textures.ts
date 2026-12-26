import * as THREE from 'three';
import type { ThemeId } from '../game/types';

export interface ProceduralBoardTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeat: number = 2,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates paired color + grayscale bump CanvasTextures for each of the 4 themes.
 * 100% procedural — zero external network requests.
 */
export function createThemeBoardTextures(
  themeId: ThemeId,
  maxAnisotropy: number,
): ProceduralBoardTextures {
  const size = 512;
  const [cCanvas, cCtx] = makeCanvas(size);
  const [bCanvas, bCtx] = makeCanvas(size);

  if (themeId === 'hinoki') {
    // Rich warm Japanese Hinoki cypress grain
    cCtx.fillStyle = '#d3a263';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.045) * 0.5 + Math.sin(y * 0.13 + 1.2) * 0.5;
      const shade = Math.round(wave * 14);
      cCtx.fillStyle = `rgb(${210 + shade}, ${162 + shade}, ${102 + Math.round(shade * 0.75)})`;
      cCtx.fillRect(0, y, size, 2);

      const bVal = 128 + Math.round(wave * 28);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(0, y, size, 2);
    }

    // Fine organic wood fibers
    for (let i = 0; i < 160; i++) {
      const y = (i * 3.4) % size;
      const alpha = 0.06 + (i % 5) * 0.02;
      cCtx.strokeStyle = i % 2 === 0 ? `rgba(110, 62, 22, ${alpha})` : `rgba(255, 226, 180, ${alpha})`;
      cCtx.lineWidth = 1 + (i % 2);
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const dy = Math.sin((x / size) * Math.PI * 2 + i * 0.6) * 3.5;
        cCtx.lineTo(x, y + dy);
      }
      cCtx.stroke();
    }
  } else if (themeId === 'marble') {
    // Imperial Carrara marble with refined gray-gold veins
    cCtx.fillStyle = '#f3f4f6';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#858585';
    bCtx.fillRect(0, 0, size, size);

    // Subtle cloudy mineral washes
    for (let i = 0; i < 24; i++) {
      const gx = ((i * 97) % size);
      const gy = ((i * 151) % size);
      const r = 80 + (i % 5) * 30;
      const grad = cCtx.createRadialGradient(gx, gy, 4, gx, gy, r);
      grad.addColorStop(0, 'rgba(205, 210, 220, 0.22)');
      grad.addColorStop(1, 'rgba(243, 244, 246, 0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(0, 0, size, size);
    }

    // Diagonal veins
    for (let v = 0; v < 14; v++) {
      const startY = (v * 43) % size;
      const isGold = v % 4 === 0;
      cCtx.strokeStyle = isGold ? 'rgba(184, 148, 70, 0.24)' : 'rgba(120, 130, 148, 0.22)';
      cCtx.lineWidth = isGold ? 1.4 : 2.2;
      bCtx.strokeStyle = 'rgba(95, 95, 95, 0.35)';
      bCtx.lineWidth = 1.6;

      cCtx.beginPath();
      bCtx.beginPath();
      let y = startY;
      cCtx.moveTo(0, y);
      bCtx.moveTo(0, y);
      for (let x = 16; x <= size; x += 16) {
        y += Math.sin(x * 0.03 + v * 1.7) * 5 + 3.2;
        cCtx.lineTo(x, y % size);
        bCtx.lineTo(x, y % size);
      }
      cCtx.stroke();
      bCtx.stroke();
    }
  } else if (themeId === 'notebook') {
    // Classic warm cream student notebook paper fiber
    cCtx.fillStyle = '#fbfcf7';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const x = (i * 73) % size;
      const y = (i * 139) % size;
      const shade = i % 2 === 0 ? 'rgba(180, 195, 215, 0.14)' : 'rgba(215, 210, 195, 0.16)';
      cCtx.fillStyle = shade;
      cCtx.fillRect(x, y, 2, 1);

      const bv = i % 2 === 0 ? 118 : 138;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  } else {
    // Cyberpunk dark carbon-slate micro-grid
    cCtx.fillStyle = '#0e1528';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);

    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x / step) + (y / step)) % 2 === 0;
        cCtx.fillStyle = alt ? '#111a32' : '#0b1122';
        cCtx.fillRect(x + 1, y + 1, step - 2, step - 2);

        bCtx.fillStyle = alt ? '#969696' : '#646464';
        bCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  }

  return {
    map: configureTexture(cCanvas, true, maxAnisotropy, 3),
    bumpMap: configureTexture(bCanvas, false, maxAnisotropy, 3),
  };
}

/**
 * Generates a soft radial contact-shadow disc texture for grounding pieces cleanly on the board.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
