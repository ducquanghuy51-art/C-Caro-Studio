import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Builds a sculpted, chamfered 3D X piece grounded at y = 0 (bottom-center pivot).
 * Uses ExtrudeGeometry with bevels for crisp specular highlights on edges.
 */
export function createSculptedXGeometry(): {
  body: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
} {
  const armLen = 0.37;
  const halfW = 0.085;
  const bevel = 0.032;

  const makeArmShape = (w: number, l: number) => {
    const s = new THREE.Shape();
    s.moveTo(-l, -w);
    s.lineTo(l, -w);
    s.lineTo(l, w);
    s.lineTo(-l, w);
    s.closePath();
    return s;
  };

  // Primary X cross made from two extruded beveled bars rotated ±45°
  const armGeo1 = new THREE.ExtrudeGeometry(makeArmShape(halfW, armLen), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  armGeo1.rotateX(-Math.PI / 2);
  armGeo1.translate(0, bevel, 0);
  armGeo1.rotateY(Math.PI / 4);

  const armGeo2 = armGeo1.clone();
  armGeo2.rotateY(Math.PI / 2);

  // Normalize attributes before merge
  const body = mergeGeometries([armGeo1, armGeo2], false);
  armGeo1.dispose();
  armGeo2.dispose();
  body.computeVertexNormals();

  // Accent crown & base plinth collar (contrasting material roughness/metalness)
  const collar = new THREE.CylinderGeometry(0.14, 0.17, 0.045, 24);
  collar.translate(0, 0.0225, 0);

  const centerGem = new THREE.CylinderGeometry(0.065, 0.085, 0.05, 16);
  centerGem.translate(0, 0.195, 0);

  const trim = mergeGeometries([collar, centerGem], false);
  collar.dispose();
  centerGem.dispose();
  trim.computeVertexNormals();

  return { body, trim };
}

/**
 * Builds a sculpted 3D O piece grounded at y = 0 with beveled torus crown and inner metallic trim ring.
 */
export function createSculptedOGeometry(): {
  body: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
} {
  // Lathe profile for a sculptural chamfered ring grounded flat at y = 0
  const rInner = 0.21;
  const rOuter = 0.38;
  const h = 0.2;
  const pts = [
    new THREE.Vector2(rInner + 0.02, 0.0),
    new THREE.Vector2(rOuter - 0.02, 0.0),
    new THREE.Vector2(rOuter, 0.03),
    new THREE.Vector2(rOuter, h - 0.055),
    new THREE.Vector2(rOuter - 0.045, h),
    new THREE.Vector2(rInner + 0.045, h),
    new THREE.Vector2(rInner, h - 0.055),
    new THREE.Vector2(rInner, 0.03),
    new THREE.Vector2(rInner + 0.02, 0.0),
  ];
  const body = new THREE.LatheGeometry(pts, 36);
  body.computeVertexNormals();

  // Delicate inner bevel accent ring at crown
  const trimRing = new THREE.TorusGeometry((rInner + rOuter) * 0.5, 0.018, 12, 36);
  trimRing.rotateX(Math.PI / 2);
  trimRing.translate(0, h + 0.004, 0);
  trimRing.computeVertexNormals();

  return { body, trim: trimRing };
}

/**
 * Builds an authentic biconvex Go stone (LatheGeometry) grounded cleanly at y = 0
 * plus a subtle equatorial accent ring for crisp silhouette legibility on any theme.
 */
export function createGoStoneGeometry(): {
  body: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
} {
  const radius = 0.42;
  const height = 0.22;
  const pts: THREE.Vector2[] = [];
  const steps = 16;

  // Flat stable contact foot -> smooth biconvex dome
  pts.push(new THREE.Vector2(0.0, 0.0));
  pts.push(new THREE.Vector2(radius * 0.52, 0.0));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0..1 from lower shoulder to crown
    const angle = -Math.PI * 0.35 + t * Math.PI * 0.85;
    const r = Math.max(0.001, Math.cos(angle) * radius);
    const y = Math.max(0.0, (Math.sin(angle) * 0.5 + 0.5) * height);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(0.0, height));

  const body = new THREE.LatheGeometry(pts, 32);
  body.computeVertexNormals();

  // Subtle decorative equatorial trim ring
  const trim = new THREE.TorusGeometry(radius * 0.97, 0.013, 10, 32);
  trim.rotateX(Math.PI / 2);
  trim.translate(0, height * 0.45, 0);
  trim.computeVertexNormals();

  return { body, trim };
}

/**
 * Builds the thin bevel frame perimeter around the board slab as 4 bars
 * positioned dynamically by the board controller.
 */
export function createRippleRingGeometry(): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(0.36, 0.46, 36);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
