import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { parseCoordKey } from '../game/engine';
import { getColorLuminance, getContrastingRimHex, THEMES } from '../game/themes';
import type {
  BoardBounds,
  CameraMode,
  Coord,
  CoordKey,
  PieceColors,
  PieceStyle,
  Player,
  ThemeId,
  ThreatAnalysis,
  ViewportRect,
  WinResult,
} from '../game/types';
import {
  createGoStoneGeometry,
  createRippleRingGeometry,
  createSculptedOGeometry,
  createSculptedXGeometry,
} from './geometries';
import { createContactShadowTexture, createThemeBoardTextures } from './textures';

const MAX_PIECES_PER_SIDE = 1024;
const MAX_CONFETTI = 160;
const MAX_RIPPLES = 12;
const BOARD_THICKNESS = 0.34;
const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Reusable zero-GC math scratch objects
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _rayHit = new THREE.Vector3();
const _color = new THREE.Color();
const _panRight = new THREE.Vector3();
const _panForward = new THREE.Vector3();

interface PieceAnimEntry {
  x: number;
  y: number;
  player: Player;
  bornAt: number;
}

interface RippleEntry {
  active: boolean;
  x: number;
  z: number;
  age: number;
  duration: number;
  color: THREE.Color;
}

interface ConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  age: number;
  life: number;
}

export interface CaroSceneCallbacks {
  onCellClick: (x: number, y: number) => void;
  onAutoFitBroken: () => void;
  onViewportChange: (rect: ViewportRect) => void;
}

export interface CaroSceneSyncPayload {
  isTitle: boolean;
  board: ReadonlyMap<CoordKey, Player>;
  bounds: BoardBounds;
  piecesBounds: BoardBounds;
  lastMove: Coord | null;
  currentTurn: Player;
  threats: ThreatAnalysis;
  win: WinResult | null;
  themeId: ThemeId;
  pieceStyle: PieceStyle;
  pieceColors: PieceColors;
  cameraMode: CameraMode;
  autoFit: boolean;
  canInteract: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Curated opening formation displayed live on the 3D Title Showcase stage
const TITLE_DEMO_PIECES: Array<[number, number, Player]> = [
  [0, 0, 'X'],
  [1, 0, 'O'],
  [0, 1, 'X'],
  [1, 1, 'O'],
  [-1, -1, 'X'],
  [2, -1, 'O'],
  [-1, 1, 'X'],
  [-2, 2, 'O'],
  [1, -1, 'X'],
  [2, 0, 'O'],
  [0, -1, 'X'],
];

export class CaroScene3D {
  private container: HTMLElement;
  private callbacks: CaroSceneCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;

  // Lighting
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Board & infinite virtualized grid
  private studioFloor: THREE.Mesh;
  private boardSlab: THREE.Mesh;
  private boardSlabMat: THREE.MeshStandardMaterial;
  private boardRimGroup: THREE.Group;
  private boardRimMat: THREE.MeshStandardMaterial;
  private rimBars: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  private gridMesh: THREE.Mesh;
  private gridShaderMat: THREE.ShaderMaterial;
  private activeTextures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
  private shadowTex: THREE.CanvasTexture;

  // Geometries for switching between Sculpted X/O and Go Stones
  private sculptedXGeo: { body: THREE.BufferGeometry; trim: THREE.BufferGeometry };
  private sculptedOGeo: { body: THREE.BufferGeometry; trim: THREE.BufferGeometry };
  private stoneGeo: { body: THREE.BufferGeometry; trim: THREE.BufferGeometry };

  // Instanced meshes for high-FPS infinite boards
  private xBodyMat: THREE.MeshPhysicalMaterial;
  private xTrimMat: THREE.MeshStandardMaterial;
  private oBodyMat: THREE.MeshPhysicalMaterial;
  private oTrimMat: THREE.MeshStandardMaterial;
  private xInstanced: THREE.InstancedMesh;
  private xTrimInstanced: THREE.InstancedMesh;
  private oInstanced: THREE.InstancedMesh;
  private oTrimInstanced: THREE.InstancedMesh;
  private shadowInstanced: THREE.InstancedMesh;

  // Hover ghost & Last move indicator
  private hoverGroup: THREE.Group;
  private hoverMeshX: THREE.Mesh;
  private hoverMeshO: THREE.Mesh;
  private hoverMat: THREE.MeshStandardMaterial;
  private hoverRing: THREE.Mesh;
  private lastMoveRing: THREE.Mesh;
  private lastMoveRingMat: THREE.MeshBasicMaterial;

  // Ripples, Threat VFX & Confetti
  private rippleMeshes: THREE.Mesh[] = [];
  private ripples: RippleEntry[] = [];
  private threatGroup: THREE.Group;
  private threatBeamGroup: THREE.Group;
  private winBeamGroup: THREE.Group;
  private confettiMesh: THREE.InstancedMesh;
  private confetti: ConfettiParticle[] = [];

  // State mirror (no React coupling in loop)
  private currentTheme: ThemeId = 'hinoki';
  private currentStyle: PieceStyle = 'sculpted';
  private currentColors: PieceColors = { X: '#d92638', O: '#1d5fd6' };
  private isTitle = true;
  private canInteract = false;
  private currentTurn: Player = 'X';
  private cameraMode: CameraMode = '3d';
  private autoFit = true;
  private boardBounds: BoardBounds = {
    minX: -7,
    maxX: 7,
    minY: -7,
    maxY: 7,
    width: 15,
    height: 15,
  };
  private piecesBounds: BoardBounds = {
    minX: -4,
    maxX: 4,
    minY: -4,
    maxY: 4,
    width: 9,
    height: 9,
  };
  private smoothBounds = { minX: -7, maxX: 7, minY: -7, maxY: 7 };
  private pieceEntries: Map<CoordKey, PieceAnimEntry> = new Map();
  private lastMove: Coord | null = null;
  private lastWinKey: string | null = null;
  private lastThreatKey = '';
  private hoveredCell: Coord | null = null;

  // Camera spherical rig with exponential damping
  private camTarget = new THREE.Vector3(0, 0, 0);
  private camDesiredTarget = new THREE.Vector3(0, 0, 0);
  private camDistance = 17.5;
  private camDesiredDistance = 17.5;
  private camPolar = THREE.MathUtils.degToRad(44); // angle from +Y axis
  private camDesiredPolar = THREE.MathUtils.degToRad(44);
  private camAzimuth = 0;
  private camDesiredAzimuth = 0;
  private trauma = 0;

  // Pointer & Pan/Orbit tracking
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private isDragging = false;
  private dragMode: 'pan' | 'orbit' | null = null;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private totalDragDist = 0;
  private lastHoverRaycast = 0;
  private lastViewportEmit = 0;

  // Animation loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: CaroSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    // 1. Renderer setup with mandatory software-WebGL guard & ACES Filmic pipeline
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'caro-webgl-canvas';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Camera & Studio RoomEnvironment reflections
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 450);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // 3. 3-Point Warm/Cool Studio Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xeef5ff, 0xb48a5a, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.35);
    this.keyLight.position.set(14, 24, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 80;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xffe2b8, 0.85);
    this.rimLight.position.set(-16, 12, -18);
    this.scene.add(this.rimLight);

    // 4. Studio Ground Plane & Dynamic Expanding Board Slab
    const floorGeo = new THREE.PlaneGeometry(500, 500);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xddd3c2,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.studioFloor = new THREE.Mesh(floorGeo, floorMat);
    this.studioFloor.position.y = -BOARD_THICKNESS - 0.04;
    this.studioFloor.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.studioFloor);

    this.boardSlabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
      bumpScale: 0.015,
    });
    const slabGeo = new THREE.BoxGeometry(1, BOARD_THICKNESS, 1);
    this.boardSlab = new THREE.Mesh(slabGeo, this.boardSlabMat);
    this.boardSlab.position.y = -BOARD_THICKNESS / 2;
    this.boardSlab.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.boardSlab);

    // Architectural beveled perimeter border bars framing the infinite board slab
    this.boardRimGroup = new THREE.Group();
    this.boardRimMat = new THREE.MeshStandardMaterial({
      color: 0x7d5630,
      roughness: 0.34,
      metalness: 0.28,
    });
    const barGeo = new THREE.BoxGeometry(1, BOARD_THICKNESS + 0.04, 1);
    this.rimBars = [
      new THREE.Mesh(barGeo, this.boardRimMat),
      new THREE.Mesh(barGeo, this.boardRimMat),
      new THREE.Mesh(barGeo, this.boardRimMat),
      new THREE.Mesh(barGeo, this.boardRimMat),
    ];
    this.rimBars.forEach((b) => {
      b.castShadow = !this.isSoftwareGl;
      b.receiveShadow = !this.isSoftwareGl;
      this.boardRimGroup.add(b);
    });
    this.scene.add(this.boardRimGroup);

    // 5. Virtualized Infinite Grid Shader (crisp screen-space AA lines, zero rebuild on expansion!)
    const gridGeo = new THREE.PlaneGeometry(1, 1);
    gridGeo.rotateX(-Math.PI / 2);
    this.gridShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        uLineColor: { value: new THREE.Color('#4b331c') },
        uAccentColor: { value: new THREE.Color('#8a5220') },
        uOpacity: { value: 0.72 },
        uGlow: { value: 0.0 },
        uBoundsMin: { value: new THREE.Vector2(-7.5, -7.5) },
        uBoundsMax: { value: new THREE.Vector2(7.5, 7.5) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 uLineColor;
        uniform vec3 uAccentColor;
        uniform float uOpacity;
        uniform float uGlow;
        uniform vec2 uBoundsMin;
        uniform vec2 uBoundsMax;
        uniform float uTime;

        void main() {
          // Cell centers are at integer (x, z), so cell boundaries lie at x + 0.5, z + 0.5
          vec2 coord = vWorldPos.xz + 0.5;
          vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2(0.0005));
          float line = 1.0 - min(min(grid.x, grid.y), 1.0);

          // Emphasize every 5th grid line for spatial orientation on huge infinite boards
          vec2 majorCoord = (vWorldPos.xz + 0.5) / 5.0;
          vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / max(fwidth(majorCoord), vec2(0.0005));
          float majorLine = (1.0 - min(min(majorGrid.x, majorGrid.y), 1.0)) * 0.45;

          // Subtle center origin star marker (0, 0) & 4 nearby hoshi points (±4, ±4)
          float dCenter = length(vWorldPos.xz);
          float centerDot = 1.0 - smoothstep(0.075, 0.115, dCenter);

          vec2 rel = abs(vWorldPos.xz - vec2(0.0));
          float dHoshi = length(rel - vec2(4.0, 4.0));
          float hoshiDot = 1.0 - smoothstep(0.055, 0.09, dHoshi);

          // Crisp outer perimeter border of active expanding bounds
          vec2 dMin = abs(vWorldPos.xz - uBoundsMin);
          vec2 dMax = abs(vWorldPos.xz - uBoundsMax);
          float edgeDist = min(min(dMin.x, dMin.y), min(dMax.x, dMax.y));
          float borderGlow = 1.0 - smoothstep(0.0, 0.08, edgeDist);

          float combined = clamp(line * 0.85 + majorLine + borderGlow * 0.9, 0.0, 1.0);
          float dots = clamp(centerDot + hoshiDot * 0.75, 0.0, 1.0);

          vec3 col = mix(uLineColor, uAccentColor, clamp(borderGlow + dots + majorLine * 0.4, 0.0, 1.0));
          if (uGlow > 0.01) {
            float pulse = 0.88 + 0.12 * sin(uTime * 2.2 + length(vWorldPos.xz) * 0.35);
            col *= (1.0 + uGlow * 0.75 * pulse);
          }

          float alpha = clamp(max(combined * uOpacity, dots * 0.92), 0.0, 0.96);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.gridMesh = new THREE.Mesh(gridGeo, this.gridShaderMat);
    this.gridMesh.position.y = 0.006;
    this.gridMesh.renderOrder = 2;
    this.scene.add(this.gridMesh);

    // 6. Sculpted & Go Stone Piece Geometries + InstancedMesh Pools
    this.sculptedXGeo = createSculptedXGeometry();
    this.sculptedOGeo = createSculptedOGeometry();
    this.stoneGeo = createGoStoneGeometry();

    this.xBodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.currentColors.X),
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.45,
    });
    this.xTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      metalness: 0.55,
      envMapIntensity: 0.5,
    });

    this.oBodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.currentColors.O),
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.45,
    });
    this.oTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      metalness: 0.55,
      envMapIntensity: 0.5,
    });

    this.xInstanced = new THREE.InstancedMesh(
      this.sculptedXGeo.body,
      this.xBodyMat,
      MAX_PIECES_PER_SIDE,
    );
    this.xInstanced.count = 0;
    this.xInstanced.frustumCulled = false;
    this.xInstanced.castShadow = !this.isSoftwareGl;
    this.xInstanced.receiveShadow = !this.isSoftwareGl;

    this.xTrimInstanced = new THREE.InstancedMesh(
      this.sculptedXGeo.trim,
      this.xTrimMat,
      MAX_PIECES_PER_SIDE,
    );
    this.xTrimInstanced.count = 0;
    this.xTrimInstanced.frustumCulled = false;

    this.oInstanced = new THREE.InstancedMesh(
      this.sculptedOGeo.body,
      this.oBodyMat,
      MAX_PIECES_PER_SIDE,
    );
    this.oInstanced.count = 0;
    this.oInstanced.frustumCulled = false;
    this.oInstanced.castShadow = !this.isSoftwareGl;
    this.oInstanced.receiveShadow = !this.isSoftwareGl;

    this.oTrimInstanced = new THREE.InstancedMesh(
      this.sculptedOGeo.trim,
      this.oTrimMat,
      MAX_PIECES_PER_SIDE,
    );
    this.oTrimInstanced.count = 0;
    this.oTrimInstanced.frustumCulled = false;

    this.shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.PlaneGeometry(1.06, 1.06);
    shadowPlane.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.shadowInstanced = new THREE.InstancedMesh(
      shadowPlane,
      shadowMat,
      MAX_PIECES_PER_SIDE * 2,
    );
    this.shadowInstanced.count = 0;
    this.shadowInstanced.frustumCulled = false;
    this.shadowInstanced.renderOrder = 3;

    this.scene.add(
      this.shadowInstanced,
      this.xInstanced,
      this.xTrimInstanced,
      this.oInstanced,
      this.oTrimInstanced,
    );

    // 7. Hover Ghost & Last Move Ring
    this.hoverGroup = new THREE.Group();
    this.hoverGroup.visible = false;
    this.hoverMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.currentColors.X),
      transparent: true,
      opacity: 0.42,
      roughness: 0.35,
      depthWrite: false,
    });
    this.hoverMeshX = new THREE.Mesh(this.sculptedXGeo.body, this.hoverMat);
    this.hoverMeshO = new THREE.Mesh(this.sculptedOGeo.body, this.hoverMat);
    this.hoverMeshO.visible = false;

    const hoverRingGeo = new THREE.RingGeometry(0.41, 0.47, 32);
    hoverRingGeo.rotateX(-Math.PI / 2);
    this.hoverRing = new THREE.Mesh(
      hoverRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.hoverRing.position.y = 0.018;
    this.hoverGroup.add(this.hoverMeshX, this.hoverMeshO, this.hoverRing);
    this.scene.add(this.hoverGroup);

    const lastRingGeo = new THREE.RingGeometry(0.42, 0.49, 36);
    lastRingGeo.rotateX(-Math.PI / 2);
    this.lastMoveRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.lastMoveRing = new THREE.Mesh(lastRingGeo, this.lastMoveRingMat);
    this.lastMoveRing.position.y = 0.022;
    this.lastMoveRing.visible = false;
    this.lastMoveRing.renderOrder = 5;
    this.scene.add(this.lastMoveRing);

    // 8. Placement Ripple Ring Pool
    const rippleGeo = createRippleRingGeometry();
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(rippleGeo, rMat);
      rMesh.visible = false;
      rMesh.position.y = 0.025;
      rMesh.renderOrder = 6;
      this.scene.add(rMesh);
      this.rippleMeshes.push(rMesh);
      this.ripples.push({
        active: false,
        x: 0,
        z: 0,
        age: 0,
        duration: 0.55,
        color: new THREE.Color(0xffffff),
      });
    }

    // 9. Threat & Victory Visual Effects Groups
    this.threatGroup = new THREE.Group();
    this.threatBeamGroup = new THREE.Group();
    this.winBeamGroup = new THREE.Group();
    this.scene.add(this.threatGroup, this.threatBeamGroup, this.winBeamGroup);

    // 10. Zero-GC Pooled Confetti InstancedMesh
    const confettiGeo = new THREE.PlaneGeometry(0.18, 0.09);
    const confettiMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, MAX_CONFETTI);
    this.confettiMesh.count = 0;
    this.confettiMesh.frustumCulled = false;
    this.scene.add(this.confettiMesh);
    for (let i = 0; i < MAX_CONFETTI; i++) {
      this.confetti.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        age: 0,
        life: 1,
      });
    }

    // Apply initial theme & showcase pieces
    this.applyTheme('hinoki');
    this.seedTitleDemo();
    this.updateBoardGeometryImmediate();
    this.updateCameraTransform(1);

    // Pre-warm shaders on GPU (skip on software WebGL)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input & ResizeObserver
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start render loop (paced via afterDraw on software WebGL)
    this.lastTime = performance.now();
    this.scheduleNextTick(true);
  }

  private seedTitleDemo(): void {
    this.pieceEntries.clear();
    for (const [x, y, player] of TITLE_DEMO_PIECES) {
      this.pieceEntries.set(`${x},${y}`, {
        x,
        y,
        player,
        bornAt: -10, // already settled
      });
    }
  }

  public syncState(payload: CaroSceneSyncPayload): void {
    const wasTitle = this.isTitle;
    this.isTitle = payload.isTitle;
    this.canInteract = payload.canInteract;
    this.currentTurn = payload.currentTurn;
    this.boardBounds = payload.bounds;
    this.piecesBounds = payload.piecesBounds;
    this.lastMove = payload.lastMove;
    this.autoFit = payload.autoFit;

    if (payload.themeId !== this.currentTheme) {
      this.applyTheme(payload.themeId);
    }
    if (payload.pieceStyle !== this.currentStyle) {
      this.applyPieceStyle(payload.pieceStyle);
    }
    if (
      payload.pieceColors.X !== this.currentColors.X ||
      payload.pieceColors.O !== this.currentColors.O
    ) {
      this.applyPieceColors(payload.pieceColors);
    }
    if (payload.cameraMode !== this.cameraMode) {
      this.cameraMode = payload.cameraMode;
      this.camDesiredPolar =
        this.cameraMode === '2d'
          ? THREE.MathUtils.degToRad(1.8)
          : THREE.MathUtils.degToRad(44);
      if (this.cameraMode === '2d') {
        this.camDesiredAzimuth = 0;
      }
      if (!this.isTitle && this.autoFit) {
        this.computeAutoFitCamera();
      }
    }

    if (this.isTitle) {
      if (!wasTitle || this.pieceEntries.size === 0) {
        this.seedTitleDemo();
      }
      this.hoverGroup.visible = false;
      this.lastMoveRing.visible = false;
      this.clearGroup(this.threatGroup);
      this.clearGroup(this.threatBeamGroup);
      this.clearGroup(this.winBeamGroup);
      return;
    }

    // Reconcile sparse pieces map with animated entry map
    const now = this.elapsed;
    if (wasTitle) {
      this.pieceEntries.clear();
      this.camDesiredAzimuth = 0;
      this.camDesiredPolar =
        this.cameraMode === '2d'
          ? THREE.MathUtils.degToRad(1.8)
          : THREE.MathUtils.degToRad(44);
    }

    for (const key of Array.from(this.pieceEntries.keys())) {
      if (!payload.board.has(key)) {
        this.pieceEntries.delete(key);
      }
    }

    for (const [key, player] of payload.board.entries()) {
      const existing = this.pieceEntries.get(key);
      if (!existing || existing.player !== player) {
        const { x, y } = parseCoordKey(key);
        this.pieceEntries.set(key, { x, y, player, bornAt: now });
        this.spawnRipple(x, y, player === 'X' ? this.currentColors.X : this.currentColors.O);
      }
    }

    // Update last move ring
    if (payload.lastMove) {
      this.lastMoveRing.visible = true;
      this.lastMoveRing.position.set(payload.lastMove.x, 0.022, payload.lastMove.y);
      const lastPlayer = payload.board.get(`${payload.lastMove.x},${payload.lastMove.y}`);
      const ringCol =
        lastPlayer === 'X' ? this.currentColors.X : lastPlayer === 'O' ? this.currentColors.O : '#f59e0b';
      this.lastMoveRingMat.color.set(ringCol);
    } else {
      this.lastMoveRing.visible = false;
    }

    // Rebuild threat visual indicators when threats change
    const threatSig = payload.threats.allThreats
      .map((t) => `${t.id}:${t.level}`)
      .join(';');
    if (threatSig !== this.lastThreatKey) {
      const prevMax = this.lastThreatKey.includes(':2') ? 2 : 0;
      this.lastThreatKey = threatSig;
      this.rebuildThreatVisuals(payload.threats);
      if (payload.threats.maxLevel === 2 && !payload.win && prevMax < 2) {
        this.trauma = Math.min(1, this.trauma + 0.55);
      }
    }

    // Rebuild victory laser & trigger confetti once per win
    const winSig = payload.win
      ? `${payload.win.winner}:${payload.win.cells.map((c) => `${c.x},${c.y}`).join('|')}`
      : null;
    if (winSig !== this.lastWinKey) {
      this.lastWinKey = winSig;
      this.rebuildWinVisuals(payload.win);
      if (payload.win) {
        this.trauma = Math.min(1, this.trauma + 0.65);
        this.triggerVictoryCelebration(payload.win);
      }
    }

    // Smart auto-fit camera cleanly frames the active expanding board when autoFit is enabled
    if (this.autoFit && !payload.win) {
      this.computeAutoFitCamera();
    }
  }

  public fitAll(): void {
    this.autoFit = true;
    this.camDesiredAzimuth = 0;
    this.camDesiredPolar =
      this.cameraMode === '2d'
        ? THREE.MathUtils.degToRad(1.8)
        : THREE.MathUtils.degToRad(44);
    this.computeAutoFitCamera();
  }

  public focusCell(x: number, y: number, zoomDistance?: number): void {
    this.autoFit = false;
    this.camDesiredTarget.set(x, 0, y);
    if (zoomDistance !== undefined) {
      this.camDesiredDistance = THREE.MathUtils.clamp(zoomDistance, 8, 65);
    } else {
      this.camDesiredDistance = Math.min(this.camDesiredDistance, 13.5);
    }
  }

  public getCameraState(): {
    targetX: number;
    targetZ: number;
    distance: number;
    desiredTargetX: number;
    desiredTargetZ: number;
    desiredDistance: number;
    azimuth: number;
    polar: number;
    autoFit: boolean;
  } {
    return {
      targetX: this.camTarget.x,
      targetZ: this.camTarget.z,
      distance: this.camDistance,
      desiredTargetX: this.camDesiredTarget.x,
      desiredTargetZ: this.camDesiredTarget.z,
      desiredDistance: this.camDesiredDistance,
      azimuth: this.camAzimuth,
      polar: this.camPolar,
      autoFit: this.autoFit,
    };
  }

  private computeAutoFitCamera(): void {
    const b = this.boardBounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minY + b.maxY) * 0.5;
    this.camDesiredTarget.set(cx, 0, cz);

    // Include wooden slab + beveled border margin so all 4 corners remain cleanly visible
    const spanX = Math.max(12, b.width + 2.2);
    const spanZ = Math.max(12, b.height + 2.2);

    const aspect = Math.max(0.4, this.camera.aspect);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFov / 2);
    const tanHalfH = tanHalfV * aspect;

    const polar = this.camDesiredPolar;
    const cosP = Math.cos(polar);
    const sinP = Math.sin(polar);

    // Exact near-edge perspective fit so all 4 corners + beveled rim sit cleanly above BottomDock
    const nearEdgeOffset = 0.5 * spanZ * sinP;
    const distForZ = (0.5 * spanZ * cosP) / (tanHalfV * 0.78) + nearEdgeOffset;
    const distForX = (0.5 * spanX) / (tanHalfH * 0.86) + nearEdgeOffset;

    const targetDist = Math.max(16, distForZ, distForX);
    this.camDesiredDistance = THREE.MathUtils.clamp(targetDist, 15, 130);
  }

  private applyTheme(themeId: ThemeId): void {
    this.currentTheme = themeId;
    const theme = THEMES[themeId];

    this.scene.background = new THREE.Color(theme.bgHex);
    this.scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);
    this.scene.environmentIntensity = theme.isDark ? 0.22 : 0.34;

    (this.studioFloor.material as THREE.MeshStandardMaterial).color.set(theme.floorHex);

    // Dispose previous procedural board textures cleanly
    if (this.activeTextures) {
      this.activeTextures.map.dispose();
      this.activeTextures.bumpMap.dispose();
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.activeTextures = createThemeBoardTextures(themeId, maxAniso);

    this.boardSlabMat.map = this.activeTextures.map;
    this.boardSlabMat.bumpMap = this.activeTextures.bumpMap;
    this.boardSlabMat.color.setHex(0xffffff); // never multiply-darken textured albedo
    this.boardSlabMat.roughness = theme.boardRoughness;
    this.boardSlabMat.metalness = theme.boardMetalness;
    this.boardSlabMat.needsUpdate = true;

    this.boardRimMat.color.set(theme.boardEdgeHex);
    this.boardRimMat.emissive.set(theme.isDark ? theme.boardEdgeHex : '#000000');
    this.boardRimMat.emissiveIntensity = theme.isDark ? 0.35 : 0;
    this.boardRimMat.metalness = themeId === 'marble' ? 0.72 : themeId === 'cyberpunk' ? 0.6 : 0.18;
    this.boardRimMat.roughness = themeId === 'marble' ? 0.22 : 0.42;

    this.gridShaderMat.uniforms.uLineColor.value.set(theme.gridLineHex);
    this.gridShaderMat.uniforms.uAccentColor.value.set(theme.gridAccentHex);
    this.gridShaderMat.uniforms.uOpacity.value = theme.gridLineOpacity;
    this.gridShaderMat.uniforms.uGlow.value = theme.gridGlow;

    this.keyLight.color.set(theme.keyLightHex);
    this.keyLight.intensity = theme.keyLightIntensity;
    this.hemiLight.color.set(theme.hemiSkyHex);
    this.hemiLight.groundColor.set(theme.hemiGroundHex);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.rimLight.color.set(theme.rimLightHex);
    this.rimLight.intensity = theme.rimLightIntensity;

    // Re-tune piece contrast & emissive glow for the new theme
    this.applyPieceColors(this.currentColors);
  }

  private applyPieceStyle(style: PieceStyle): void {
    this.currentStyle = style;
    const isStones = style === 'stones';

    this.xInstanced.geometry = isStones ? this.stoneGeo.body : this.sculptedXGeo.body;
    this.xTrimInstanced.geometry = isStones ? this.stoneGeo.trim : this.sculptedXGeo.trim;
    this.oInstanced.geometry = isStones ? this.stoneGeo.body : this.sculptedOGeo.body;
    this.oTrimInstanced.geometry = isStones ? this.stoneGeo.trim : this.sculptedOGeo.trim;

    this.hoverMeshX.geometry = isStones ? this.stoneGeo.body : this.sculptedXGeo.body;
    this.hoverMeshO.geometry = isStones ? this.stoneGeo.body : this.sculptedOGeo.body;

    // Go stones look lustrous with porcelain clearcoat while keeping deep saturated pigment
    const rough = isStones ? 0.22 : 0.32;
    this.xBodyMat.roughness = rough;
    this.oBodyMat.roughness = rough;
    this.xBodyMat.clearcoat = isStones ? 0.52 : 0.32;
    this.oBodyMat.clearcoat = isStones ? 0.52 : 0.32;
  }

  private applyPieceColors(colors: PieceColors): void {
    this.currentColors = { ...colors };
    const theme = THEMES[this.currentTheme];

    const tuneMaterial = (
      bodyMat: THREE.MeshPhysicalMaterial,
      trimMat: THREE.MeshStandardMaterial,
      hex: string,
    ) => {
      const lum = getColorLuminance(hex);
      bodyMat.color.set(hex);

      if (theme.isDark) {
        // Luminous neon emissive lift on dark cyberpunk board
        bodyMat.emissive.set(hex);
        bodyMat.emissiveIntensity = lum < 0.2 ? 0.55 : 0.34;
      } else {
        // Subtle self-illumination only if color is ultra-dark so contours stay readable
        bodyMat.emissive.set(hex);
        bodyMat.emissiveIntensity = lum < 0.1 ? 0.08 : 0.02;
      }

      trimMat.color.set(getContrastingRimHex(hex, theme));
      trimMat.emissive.set(theme.isDark ? hex : '#000000');
      trimMat.emissiveIntensity = theme.isDark ? 0.45 : 0;
    };

    tuneMaterial(this.xBodyMat, this.xTrimMat, colors.X);
    tuneMaterial(this.oBodyMat, this.oTrimMat, colors.O);
  }

  private spawnRipple(x: number, y: number, hexColor: string): void {
    const slot = this.ripples.find((r) => !r.active) ?? this.ripples[0];
    slot.active = true;
    slot.x = x;
    slot.z = y;
    slot.age = 0;
    slot.duration = 0.55;
    slot.color.set(hexColor);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0] as THREE.Mesh;
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  private rebuildThreatVisuals(threats: ThreatAnalysis): void {
    this.clearGroup(this.threatGroup);
    this.clearGroup(this.threatBeamGroup);

    if (threats.maxLevel === 0) return;

    const ringGeo = new THREE.RingGeometry(0.43, 0.53, 32);
    ringGeo.rotateX(-Math.PI / 2);

    const addedRings = new Set<string>();

    for (const line of threats.activePlayerThreats) {
      const isCrit = line.level === 2;
      const colorHex = isCrit ? 0xff2244 : 0xf59e0b;

      // Glowing halo under each piece in the threatening formation
      for (const c of line.cells) {
        const k = `${c.x},${c.y}:${line.level}`;
        if (addedRings.has(k)) continue;
        addedRings.add(k);

        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: isCrit ? 0.92 : 0.78,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo.clone(), mat);
        ring.position.set(c.x, 0.028, c.y);
        ring.userData = { level: line.level, baseOpacity: isCrit ? 0.92 : 0.78 };
        ring.renderOrder = 7;
        this.threatGroup.add(ring);
      }

      // Highlight urgent empty blocking squares for Level 2 threats
      if (isCrit) {
        for (const sq of line.criticalSquares) {
          const targetMat = new THREE.MeshBasicMaterial({
            color: 0xff3b5c,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          });
          const sqGeo = new THREE.PlaneGeometry(0.76, 0.76);
          sqGeo.rotateX(-Math.PI / 2);
          const sqMesh = new THREE.Mesh(sqGeo, targetMat);
          sqMesh.position.set(sq.x, 0.02, sq.y);
          sqMesh.userData = { level: 2, isTarget: true };
          sqMesh.renderOrder = 4;
          this.threatGroup.add(sqMesh);
        }
      }

      // Energy beam connecting the first and last stone of the threat line
      if (line.cells.length >= 3) {
        const first = line.cells[0];
        const last = line.cells[line.cells.length - 1];
        const start = new THREE.Vector3(first.x, 0.16, first.y);
        const end = new THREE.Vector3(last.x, 0.16, last.y);
        const diff = end.clone().sub(start);
        const len = diff.length();

        if (len > 0.1) {
          const beamGeo = new THREE.CylinderGeometry(
            isCrit ? 0.055 : 0.032,
            isCrit ? 0.055 : 0.032,
            len,
            12,
          );
          const beamMat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: isCrit ? 0.85 : 0.55,
            depthWrite: false,
          });
          const beam = new THREE.Mesh(beamGeo, beamMat);
          beam.position.copy(start).addScaledVector(diff, 0.5);
          beam.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            diff.clone().normalize(),
          );
          beam.userData = { level: line.level };
          beam.renderOrder = 8;
          this.threatBeamGroup.add(beam);
        }
      }
    }

    ringGeo.dispose();
  }

  private rebuildWinVisuals(win: WinResult | null): void {
    this.clearGroup(this.winBeamGroup);
    if (!win || win.cells.length < 5) return;

    const first = win.cells[0];
    const last = win.cells[win.cells.length - 1];
    const start = new THREE.Vector3(first.x, 0.24, first.y);
    const end = new THREE.Vector3(last.x, 0.24, last.y);
    const diff = end.clone().sub(start);
    const len = diff.length() + 0.7;
    const dir = diff.clone().normalize();
    const mid = start.clone().addScaledVector(diff, 0.5);

    // Core radiant white-gold laser
    const coreGeo = new THREE.CylinderGeometry(0.065, 0.065, len, 16);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.copy(mid);
    coreMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    coreMesh.renderOrder = 10;

    // Outer golden aura sheath
    const auraGeo = new THREE.CylinderGeometry(0.16, 0.16, len, 16);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    auraMesh.position.copy(mid);
    auraMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    auraMesh.renderOrder = 9;

    // Golden rings around all winning pieces
    const ringGeo = new THREE.RingGeometry(0.42, 0.56, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });

    for (const c of win.cells) {
      const ring = new THREE.Mesh(ringGeo.clone(), ringMat.clone());
      ring.position.set(c.x, 0.032, c.y);
      ring.renderOrder = 9;
      this.winBeamGroup.add(ring);
    }

    ringGeo.dispose();
    ringMat.dispose();
    this.winBeamGroup.add(auraMesh, coreMesh);
  }

  private triggerVictoryCelebration(win: WinResult): void {
    const midIdx = Math.floor(win.cells.length / 2);
    const center = win.cells[midIdx];
    this.camDesiredTarget.set(center.x, 0, center.y);
    this.camDesiredDistance = Math.min(this.camDesiredDistance, 14.5);

    const palette = [
      new THREE.Color(this.currentColors[win.winner]),
      new THREE.Color('#fbbf24'),
      new THREE.Color('#38bdf8'),
      new THREE.Color('#f43f5e'),
      new THREE.Color('#ffffff'),
    ];

    for (let i = 0; i < MAX_CONFETTI; i++) {
      const p = this.confetti[i];
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.5;
      p.active = true;
      p.x = center.x + (Math.random() - 0.5) * 2.5;
      p.y = 0.5 + Math.random() * 0.8;
      p.z = center.y + (Math.random() - 0.5) * 2.5;
      p.vx = Math.cos(angle) * speed;
      p.vy = 5.5 + Math.random() * 6.5;
      p.vz = Math.sin(angle) * speed;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 10;
      p.vry = (Math.random() - 0.5) * 10;
      p.age = 0;
      p.life = 2.0 + Math.random() * 1.4;
      this.confettiMesh.setColorAt(i, palette[i % palette.length]);
    }
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateBoardGeometryImmediate(): void {
    const { minX, maxX, minY, maxY } = this.smoothBounds;
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    const cx = (minX + maxX) * 0.5;
    const cz = (minY + maxY) * 0.5;

    const slabMargin = 0.65;
    const slabW = width + slabMargin * 2;
    const slabH = height + slabMargin * 2;

    this.boardSlab.scale.set(slabW, 1, slabH);
    this.boardSlab.position.set(cx, -BOARD_THICKNESS / 2, cz);

    // Update texture repeat smoothly proportional to board size so wood/marble grain never stretches
    if (this.activeTextures) {
      const rx = Math.max(1, slabW / 6);
      const rz = Math.max(1, slabH / 6);
      this.activeTextures.map.repeat.set(rx, rz);
      this.activeTextures.bumpMap.repeat.set(rx, rz);
    }

    // Update architectural border bars
    const rimThick = 0.24;
    const [topBar, bottomBar, leftBar, rightBar] = this.rimBars;
    topBar.scale.set(slabW + rimThick * 2, 1, rimThick);
    topBar.position.set(cx, -BOARD_THICKNESS / 2 + 0.01, cz - slabH / 2 - rimThick / 2);

    bottomBar.scale.set(slabW + rimThick * 2, 1, rimThick);
    bottomBar.position.set(cx, -BOARD_THICKNESS / 2 + 0.01, cz + slabH / 2 + rimThick / 2);

    leftBar.scale.set(rimThick, 1, slabH);
    leftBar.position.set(cx - slabW / 2 - rimThick / 2, -BOARD_THICKNESS / 2 + 0.01, cz);

    rightBar.scale.set(rimThick, 1, slabH);
    rightBar.position.set(cx + slabW / 2 + rimThick / 2, -BOARD_THICKNESS / 2 + 0.01, cz);

    // Virtualized grid plane spans exact active integer cell bounds [-0.5 .. +0.5]
    this.gridMesh.scale.set(width, 1, height);
    this.gridMesh.position.set(cx, 0.006, cz);
    this.gridShaderMat.uniforms.uBoundsMin.value.set(minX - 0.5, minY - 0.5);
    this.gridShaderMat.uniforms.uBoundsMax.value.set(maxX + 0.5, maxY + 0.5);

    // Keep directional shadow frustum tightly centered around the visible board
    if (!this.isSoftwareGl) {
      const halfSpan = Math.min(42, Math.max(14, Math.max(width, height) * 0.65));
      this.keyLight.position.set(cx + halfSpan * 0.8, halfSpan * 1.4, cz + halfSpan * 0.9);
      this.keyLight.target.position.set(cx, 0, cz);
      this.keyLight.target.updateMatrixWorld();
      const sc = this.keyLight.shadow.camera;
      sc.left = -halfSpan;
      sc.right = halfSpan;
      sc.top = halfSpan;
      sc.bottom = -halfSpan;
      sc.far = halfSpan * 4.5;
      sc.updateProjectionMatrix();
    }
  }

  private updateCameraTransform(dt: number): void {
    const lambda = 7.5;
    if (this.isTitle) {
      // Gentle showcase orbit over the live 3D Hinoki board
      this.camDesiredTarget.set(0, 0, 0);
      this.camDesiredDistance = 15.2;
      this.camDesiredPolar = THREE.MathUtils.degToRad(46);
      this.camDesiredAzimuth = Math.sin(this.elapsed * 0.22) * 0.42;
    }

    const alpha = dt >= 1 ? 1 : 1 - Math.exp(-lambda * dt);
    this.camTarget.lerp(this.camDesiredTarget, alpha);
    this.camDistance = THREE.MathUtils.lerp(this.camDistance, this.camDesiredDistance, alpha);
    this.camPolar = THREE.MathUtils.lerp(this.camPolar, this.camDesiredPolar, alpha);
    this.camAzimuth = THREE.MathUtils.lerp(this.camAzimuth, this.camDesiredAzimuth, alpha);

    // Decaying trauma^2 camera shake on critical Level-2 threats & victory
    let shakeX = 0;
    let shakeY = 0;
    if (this.trauma > 0.001) {
      const mag = this.trauma * this.trauma * 0.24;
      shakeX = Math.sin(this.elapsed * 53) * mag;
      shakeY = Math.cos(this.elapsed * 47) * mag;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    const sinP = Math.sin(this.camPolar);
    const cosP = Math.cos(this.camPolar);
    const camX = this.camTarget.x + this.camDistance * sinP * Math.sin(this.camAzimuth) + shakeX;
    const camY = this.camTarget.y + this.camDistance * cosP + shakeY;
    const camZ = this.camTarget.z + this.camDistance * sinP * Math.cos(this.camAzimuth);

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y, this.camTarget.z);
  }

  private updatePiecesAndVFX(dt: number): void {
    let xCount = 0;
    let oCount = 0;
    let sCount = 0;
    const now = this.elapsed;

    for (const entry of this.pieceEntries.values()) {
      const age = Math.max(0, now - entry.bornAt);
      const t = Math.min(1, age / 0.26);
      // Smooth springy drop onto board surface
      const easeOut = 1 - Math.pow(1 - t, 3);
      const dropY = (1 - easeOut) * 1.15;
      const bounce = t < 1 ? Math.sin(t * Math.PI) * 0.07 : 0;
      const sxz = 0.72 + 0.28 * easeOut + bounce;
      const sy = 0.78 + 0.22 * easeOut - bounce * 0.6;

      _pos.set(entry.x, dropY, entry.y);
      _quat.identity();
      _scale.set(sxz, sy, sxz);
      _mat4.compose(_pos, _quat, _scale);

      if (entry.player === 'X' && xCount < MAX_PIECES_PER_SIDE) {
        this.xInstanced.setMatrixAt(xCount, _mat4);
        this.xTrimInstanced.setMatrixAt(xCount, _mat4);
        xCount++;
      } else if (entry.player === 'O' && oCount < MAX_PIECES_PER_SIDE) {
        this.oInstanced.setMatrixAt(oCount, _mat4);
        this.oTrimInstanced.setMatrixAt(oCount, _mat4);
        oCount++;
      }

      if (sCount < MAX_PIECES_PER_SIDE * 2) {
        const shadowScale = 0.7 + 0.3 * easeOut;
        _pos.set(entry.x, 0.008, entry.y);
        _scale.set(shadowScale, 1, shadowScale);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowInstanced.setMatrixAt(sCount, _mat4);
        sCount++;
      }
    }

    this.xInstanced.count = xCount;
    this.xTrimInstanced.count = xCount;
    this.oInstanced.count = oCount;
    this.oTrimInstanced.count = oCount;
    this.shadowInstanced.count = sCount;

    this.xInstanced.instanceMatrix.needsUpdate = true;
    this.xTrimInstanced.instanceMatrix.needsUpdate = true;
    this.oInstanced.instanceMatrix.needsUpdate = true;
    this.oTrimInstanced.instanceMatrix.needsUpdate = true;
    this.shadowInstanced.instanceMatrix.needsUpdate = true;

    // Animate placement ripples
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      const mesh = this.rippleMeshes[i];
      if (!r.active) {
        mesh.visible = false;
        continue;
      }
      r.age += dt;
      if (r.age >= r.duration) {
        r.active = false;
        mesh.visible = false;
        continue;
      }
      const p = r.age / r.duration;
      const sc = 0.75 + p * 1.95;
      mesh.visible = true;
      mesh.position.set(r.x, 0.025, r.z);
      mesh.scale.set(sc, 1, sc);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(r.color);
      mat.opacity = (1 - p) * 0.75;
    }

    // Pulse threat halos & beams
    const pulseFast = 0.55 + 0.45 * Math.sin(this.elapsed * 7.5);
    const pulseSlow = 0.65 + 0.35 * Math.sin(this.elapsed * 3.8);

    for (const child of this.threatGroup.children) {
      const m = child as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      const lvl = m.userData.level as number;
      if (m.userData.isTarget) {
        mat.opacity = 0.18 + 0.32 * pulseFast;
        const s = 0.88 + 0.12 * pulseFast;
        m.scale.set(s, 1, s);
      } else {
        const pulse = lvl === 2 ? pulseFast : pulseSlow;
        mat.opacity = (m.userData.baseOpacity ?? 0.8) * pulse;
        const s = 1.0 + (lvl === 2 ? 0.14 : 0.06) * pulse;
        m.scale.set(s, 1, s);
      }
    }

    for (const child of this.threatBeamGroup.children) {
      const m = child as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      const lvl = m.userData.level as number;
      mat.opacity = lvl === 2 ? 0.45 + 0.5 * pulseFast : 0.32 + 0.3 * pulseSlow;
    }

    // Update hover ghost piece pulse
    if (this.hoverGroup.visible) {
      this.hoverGroup.position.y = 0.04 + Math.sin(this.elapsed * 5) * 0.02;
    }

    // Update last-move subtle pulse
    if (this.lastMoveRing.visible) {
      const ls = 1.0 + Math.sin(this.elapsed * 4.5) * 0.04;
      this.lastMoveRing.scale.set(ls, 1, ls);
    }

    // Update pooled confetti
    let activeConfetti = 0;
    for (let i = 0; i < MAX_CONFETTI; i++) {
      const p = this.confetti[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life || p.y < -0.5) {
        p.active = false;
        continue;
      }
      p.vy -= 9.8 * dt;
      p.vx *= 0.99;
      p.vz *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;

      const fade = Math.max(0.01, 1 - p.age / p.life);
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(fade);
      _mat4.compose(_pos, _quat, _scale);
      this.confettiMesh.setMatrixAt(activeConfetti, _mat4);
      activeConfetti++;
    }
    this.confettiMesh.count = activeConfetti;
    if (activeConfetti > 0) {
      this.confettiMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Smoothly damp expanding board bounds so adding rows/columns never jumps
    const bAlpha = 1 - Math.exp(-8.5 * dt);
    const prevMinX = this.smoothBounds.minX;
    const prevMaxX = this.smoothBounds.maxX;
    const prevMinY = this.smoothBounds.minY;
    const prevMaxY = this.smoothBounds.maxY;

    this.smoothBounds.minX = THREE.MathUtils.lerp(prevMinX, this.boardBounds.minX, bAlpha);
    this.smoothBounds.maxX = THREE.MathUtils.lerp(prevMaxX, this.boardBounds.maxX, bAlpha);
    this.smoothBounds.minY = THREE.MathUtils.lerp(prevMinY, this.boardBounds.minY, bAlpha);
    this.smoothBounds.maxY = THREE.MathUtils.lerp(prevMaxY, this.boardBounds.maxY, bAlpha);

    if (
      Math.abs(this.smoothBounds.minX - prevMinX) > 0.0005 ||
      Math.abs(this.smoothBounds.maxX - prevMaxX) > 0.0005 ||
      Math.abs(this.smoothBounds.minY - prevMinY) > 0.0005 ||
      Math.abs(this.smoothBounds.maxY - prevMaxY) > 0.0005
    ) {
      this.updateBoardGeometryImmediate();
    }

    this.gridShaderMat.uniforms.uTime.value = this.elapsed;
    this.updateCameraTransform(dt);
    this.updatePiecesAndVFX(dt);

    this.renderer.render(this.scene, this.camera);

    // Throttled viewport emission for minimap (<= 6Hz)
    if (!this.isTitle && now - this.lastViewportEmit > 180) {
      this.lastViewportEmit = now;
      const vFov = THREE.MathUtils.degToRad(this.camera.fov);
      const spanY = 2 * this.camDistance * Math.tan(vFov / 2);
      const spanX = spanY * this.camera.aspect;
      this.callbacks.onViewportChange({
        centerX: this.camTarget.x,
        centerY: this.camTarget.z,
        spanX,
        spanY,
      });
    }

    this.scheduleNextTick(false);
  };

  private scheduleNextTick(immediate: boolean): void {
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    if (immediate) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }

    // Software WebGL path: wait for CPU draw sync fence, then pause 80ms so UI/Playwright never starves
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(this.tick, 90);
    }
  }

  private screenToBoardCell(clientX: number, clientY: number): Coord | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(GROUND_PLANE, _rayHit);
    if (!hit) return null;

    const gx = Math.round(_rayHit.x);
    const gy = Math.round(_rayHit.z);

    // Allow placing on any cell within the visible active board (plus 1 cell tolerance at edge)
    if (
      gx < this.boardBounds.minX ||
      gx > this.boardBounds.maxX ||
      gy < this.boardBounds.minY ||
      gy > this.boardBounds.maxY
    ) {
      return null;
    }

    return { x: gx, y: gy };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.isTitle) return;
    this.isDragging = true;
    this.totalDragDist = 0;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    // Right-click or Alt+drag orbits camera in 3D mode; left-click drag pans across infinite board
    if (e.button === 2 || e.button === 1 || e.altKey) {
      this.dragMode = 'orbit';
    } else {
      this.dragMode = 'pan';
    }

    this.renderer.domElement.setPointerCapture?.(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.isTitle) return;

    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerPos.x;
      const dy = e.clientY - this.lastPointerPos.y;
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.totalDragDist += Math.hypot(dx, dy);

      if (this.totalDragDist > 6) {
        if (this.autoFit) {
          this.autoFit = false;
          this.callbacks.onAutoFitBroken();
        }
        this.hoverGroup.visible = false;

        if (this.dragMode === 'orbit' && this.cameraMode === '3d') {
          this.camDesiredAzimuth -= dx * 0.0065;
          this.camDesiredPolar = THREE.MathUtils.clamp(
            this.camDesiredPolar - dy * 0.0055,
            THREE.MathUtils.degToRad(14),
            THREE.MathUtils.degToRad(66),
          );
        } else {
          // Smooth camera-basis ground pan across the infinite board
          const panSpeed = this.camDistance * 0.00145;
          const sinA = Math.sin(this.camAzimuth);
          const cosA = Math.cos(this.camAzimuth);
          _panRight.set(cosA, 0, -sinA);
          _panForward.set(sinA, 0, cosA);

          this.camDesiredTarget.addScaledVector(_panRight, -dx * panSpeed);
          this.camDesiredTarget.addScaledVector(_panForward, -dy * panSpeed);
        }
      }
      return;
    }

    // Throttled hover ghost update (max 30Hz)
    const now = performance.now();
    if (now - this.lastHoverRaycast < 32) return;
    this.lastHoverRaycast = now;

    if (!this.canInteract) {
      this.hoverGroup.visible = false;
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    const cell = this.screenToBoardCell(e.clientX, e.clientY);
    if (cell && !this.pieceEntries.has(`${cell.x},${cell.y}`)) {
      this.hoveredCell = cell;
      this.hoverGroup.visible = true;
      this.hoverGroup.position.set(cell.x, 0.04, cell.y);
      const isX = this.currentTurn === 'X';
      this.hoverMeshX.visible = isX;
      this.hoverMeshO.visible = !isX;
      const col = isX ? this.currentColors.X : this.currentColors.O;
      this.hoverMat.color.set(col);
      (this.hoverRing.material as THREE.MeshBasicMaterial).color.set(col);
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredCell = null;
      this.hoverGroup.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const wasClick = this.totalDragDist <= 6 && e.button === 0;
    this.isDragging = false;
    this.dragMode = null;

    if (wasClick && this.canInteract && !this.isTitle) {
      const cell = this.screenToBoardCell(e.clientX, e.clientY);
      if (cell) {
        this.callbacks.onCellClick(cell.x, cell.y);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.isTitle) return;
    e.preventDefault();
    if (this.autoFit) {
      this.autoFit = false;
      this.callbacks.onAutoFitBroken();
    }
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    this.camDesiredDistance = THREE.MathUtils.clamp(
      this.camDesiredDistance * factor,
      7.5,
      95,
    );
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerLeave = (): void => {
    this.hoverGroup.visible = false;
    this.hoveredCell = null;
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContextMenu);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.autoFit && !this.isTitle) {
      this.computeAutoFitCamera();
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('contextmenu', this.onContextMenu);

    this.activeTextures?.map.dispose();
    this.activeTextures?.bumpMap.dispose();
    this.shadowTex.dispose();
    this.envTexture?.dispose();

    this.sculptedXGeo.body.dispose();
    this.sculptedXGeo.trim.dispose();
    this.sculptedOGeo.body.dispose();
    this.sculptedOGeo.trim.dispose();
    this.stoneGeo.body.dispose();
    this.stoneGeo.trim.dispose();

    this.clearGroup(this.threatGroup);
    this.clearGroup(this.threatBeamGroup);
    this.clearGroup(this.winBeamGroup);

    this.renderer.dispose();
    if (el.parentElement === this.container) {
      this.container.removeChild(el);
    }
  }
}
