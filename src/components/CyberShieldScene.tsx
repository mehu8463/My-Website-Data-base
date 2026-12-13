import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Layers, RotateCcw, ShieldCheck, Zap } from 'lucide-react';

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

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Heroic sculpted Aegis shield silhouette with crowned crest, swept upper shoulders,
 * sharp side notches, and tapered armored keel.
 */
function createHeroicShieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 1.24 * scale);
  s.lineTo(0.28 * scale, 1.04 * scale);
  s.bezierCurveTo(0.62 * scale, 1.02 * scale, 0.96 * scale, 0.86 * scale, 1.04 * scale, 0.56 * scale);
  s.lineTo(0.94 * scale, 0.36 * scale);
  s.lineTo(1.01 * scale, 0.04 * scale);
  s.bezierCurveTo(0.95 * scale, -0.44 * scale, 0.62 * scale, -0.84 * scale, 0, -1.24 * scale);
  s.bezierCurveTo(-0.62 * scale, -0.84 * scale, -0.95 * scale, -0.44 * scale, -1.01 * scale, 0.04 * scale);
  s.lineTo(-0.94 * scale, 0.36 * scale);
  s.lineTo(-1.04 * scale, 0.56 * scale);
  s.bezierCurveTo(-0.96 * scale, 0.86 * scale, -0.62 * scale, 1.02 * scale, -0.28 * scale, 1.04 * scale);
  s.closePath();
  return s;
}

function createHeroicHollowFrame(outerScale: number, innerScale: number): THREE.Shape {
  const outer = createHeroicShieldShape(outerScale);
  const hole = new THREE.Path();
  hole.moveTo(0, 1.24 * innerScale);
  hole.lineTo(-0.28 * innerScale, 1.04 * innerScale);
  hole.bezierCurveTo(
    -0.62 * innerScale,
    1.02 * innerScale,
    -0.96 * innerScale,
    0.86 * innerScale,
    -1.04 * innerScale,
    0.56 * innerScale
  );
  hole.lineTo(-0.94 * innerScale, 0.36 * innerScale);
  hole.lineTo(-1.01 * innerScale, 0.04 * innerScale);
  hole.bezierCurveTo(
    -0.95 * innerScale,
    -0.44 * innerScale,
    -0.62 * innerScale,
    -0.84 * innerScale,
    0,
    -1.24 * innerScale
  );
  hole.bezierCurveTo(
    0.62 * innerScale,
    -0.84 * innerScale,
    0.95 * innerScale,
    -0.44 * innerScale,
    1.01 * innerScale,
    0.04 * innerScale
  );
  hole.lineTo(0.94 * innerScale, 0.36 * innerScale);
  hole.lineTo(1.04 * innerScale, 0.56 * innerScale);
  hole.bezierCurveTo(
    0.96 * innerScale,
    0.86 * innerScale,
    0.62 * innerScale,
    1.02 * innerScale,
    0.28 * innerScale,
    1.04 * innerScale
  );
  hole.closePath();
  outer.holes.push(hole);
  return outer;
}

function createWingFinShape(side: 1 | -1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.42);
  s.lineTo(0.46 * side, 0.64);
  s.lineTo(0.36 * side, 0.28);
  s.lineTo(0.56 * side, 0.12);
  s.lineTo(0.28 * side, -0.32);
  s.lineTo(0, -0.18);
  s.closePath();
  return s;
}

function createHexEnergyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 220, 20, 256, 256, 260);
    grad.addColorStop(0, '#093828');
    grad.addColorStop(0.55, '#041b1a');
    grad.addColorStop(1, '#030c12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(0, 255, 136, 0.28)';
    ctx.lineWidth = 1.6;
    const r = 24;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 20; row += 1) {
      for (let col = -1; col < 20; col += 1) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const ang = (Math.PI / 3) * i;
          const px = cx + r * Math.cos(ang);
          const py = cy + r * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Center telemetry crosshairs
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 235, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 235, 168, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawMonitorHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  pulseBoost: number
) {
  ctx.fillStyle = '#04090e';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 16; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0, 255, 136, 0.18)';
  ctx.fillRect(14, 12, w - 28, 22);
  ctx.fillStyle = '#00ff88';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ANONYMOUS X :: AEGIS SHIELD v5.0', 22, 27);

  const lines = [
    '> SHIELD ARMOR TITANIUM [LOCKED]',
    '> AES-256-GCM KEYRING   [ACTIVE]',
    '> QUANTUM CORE MATRIX   [SYNCED]',
    '> ZERO-TRUST GATEWAY    [ONLINE]',
    '> TEAM CYBER DEFENSE    [READY]',
  ];
  ctx.font = '11px monospace';
  lines.forEach((txt, i) => {
    const active = Math.floor(elapsed * 2) % lines.length === i;
    ctx.fillStyle = active || pulseBoost > 0.2 ? '#00ff88' : '#67e8f9';
    ctx.fillText(txt, 18, 56 + i * 20);
  });

  ctx.strokeStyle = pulseBoost > 0.2 ? '#00ff88' : '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 16; x <= w - 16; x += 6) {
    const wave = Math.sin(x * 0.08 + elapsed * 5.2) * (10 + pulseBoost * 12);
    const y = h - 32 + wave;
    if (x === 16) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawShieldBrandPlate(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);

  // Dark metallic angled nameplate fill
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#040b11');
  bg.addColorStop(0.5, '#0b1e29');
  bg.addColorStop(1, '#040b11');
  ctx.fillStyle = bg;
  ctx.fillRect(4, 4, w - 8, h - 8);

  // Top & bottom glowing dual-tone trim
  const trimGrad = ctx.createLinearGradient(0, 0, w, 0);
  trimGrad.addColorStop(0, '#22d3ee');
  trimGrad.addColorStop(0.5, '#00ff88');
  trimGrad.addColorStop(1, '#22d3ee');
  ctx.strokeStyle = trimGrad;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Sharp tactical corner brackets
  ctx.strokeStyle = '#00ff88';
  ctx.lineWidth = 5;
  const b = 26;
  const corners = [
    [16, 16 + b, 16, 16, 16 + b, 16],
    [w - 16 - b, 16, w - 16, 16, w - 16, 16 + b],
    [16, h - 16 - b, 16, h - 16, 16 + b, h - 16],
    [w - 16 - b, h - 16, w - 16, h - 16, w - 16, h - 16 - b],
  ];
  corners.forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  });

  // High-contrast "ANONYMOUS X" display title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 58px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.shadowColor = 'rgba(0, 255, 136, 0.95)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#00ff88';
  ctx.fillText('ANONYMOUS X', w / 2, h / 2 - 12);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('ANONYMOUS X', w / 2, h / 2 - 14);

  // Sub-banner team badge
  ctx.font = '700 15px monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('CYBER DEFENSE AEGIS SHIELD', w / 2, h - 26);
}

const _satDummy = new THREE.Object3D();
const _keyDummy = new THREE.Object3D();

export interface CyberShieldSceneProps {
  lang?: 'en' | 'bn';
}

export const CyberShieldScene: React.FC<CyberShieldSceneProps> = ({ lang = 'en' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const explodedRef = useRef<boolean>(false);
  const pulseBoostRef = useRef<number>(0);
  const targetRotRef = useRef<{ x: number; y: number }>({ x: 0.1, y: -0.22 });

  const [fallbackActive, setFallbackActive] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);

  useEffect(() => {
    explodedRef.current = exploded;
  }, [exploded]);

  const triggerDefensePulse = () => {
    pulseBoostRef.current = 1;
    setPulseActive(true);
    window.setTimeout(() => setPulseActive(false), 950);
  };

  const handleResetView = () => {
    setExploded(false);
    targetRotRef.current = { x: 0.1, y: -0.22 };
    triggerDefensePulse();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isWebGLSupported()) {
      setFallbackActive(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 280);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07090b, 0.03);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 7.25);

    // Three-point cyber lighting
    const hemiLight = new THREE.HemisphereLight(0x67e8f9, 0x05080c, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.25);
    keyLight.position.set(4.5, 6.5, 5.8);
    scene.add(keyLight);

    const emeraldRim = new THREE.PointLight(0x00ff88, 9.0, 20);
    emeraldRim.position.set(-2.9, 2.0, 3.2);
    scene.add(emeraldRim);

    const cyanRim = new THREE.PointLight(0x22d3ee, 6.5, 20);
    cyanRim.position.set(3.2, -1.0, 2.8);
    scene.add(cyanRim);

    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, -0.04, 0);
    scene.add(rootGroup);

    // Contact glow shadow disc
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 160;
    shadowCanvas.height = 160;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(80, 80, 8, 80, 80, 76);
      grad.addColorStop(0, 'rgba(0, 255, 136, 0.36)');
      grad.addColorStop(0.5, 'rgba(34, 211, 238, 0.14)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 160, 160);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const groundDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.9, 5.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.set(0, -1.7, 0);
    rootGroup.add(groundDisc);

    // -------------------------------------------------------------------------
    // PART A: 3D CYBER COMPUTER WORKSTATION
    // -------------------------------------------------------------------------
    const computerGroup = new THREE.Group();
    computerGroup.position.set(0, -1.36, -0.2);
    rootGroup.add(computerGroup);

    const deckMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b131b,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.95,
    });
    const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 1.78), deckMat);
    baseDeck.position.set(0, 0.07, 0.1);
    computerGroup.add(baseDeck);

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.95,
      metalness: 0.65,
      roughness: 0.2,
    });
    const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.028, 1.82), trimMat);
    frontStrip.position.set(0, 0.035, 0.1);
    computerGroup.add(frontStrip);

    const keyRows = 4;
    const keyCols = 11;
    const keysInstanced = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.03, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0x0e1d26,
        emissive: 0x00ff88,
        emissiveIntensity: 0.36,
        metalness: 0.55,
        roughness: 0.35,
      }),
      keyRows * keyCols
    );
    let keyIdx = 0;
    for (let r = 0; r < keyRows; r += 1) {
      for (let c = 0; c < keyCols; c += 1) {
        _keyDummy.position.set(-1.0 + c * 0.2, 0.155, -0.35 + r * 0.18);
        _keyDummy.scale.setScalar(1);
        _keyDummy.updateMatrix();
        keysInstanced.setMatrixAt(keyIdx, _keyDummy.matrix);
        keyIdx += 1;
      }
    }
    keysInstanced.instanceMatrix.needsUpdate = true;
    computerGroup.add(keysInstanced);

    const padMat = new THREE.MeshStandardMaterial({
      color: 0x042419,
      emissive: 0x00ff88,
      emissiveIntensity: 0.68,
      metalness: 0.5,
      roughness: 0.2,
    });
    const emitterPad = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.025, 0.46), padMat);
    emitterPad.position.set(0, 0.15, 0.58);
    computerGroup.add(emitterPad);

    const screenGroup = new THREE.Group();
    screenGroup.position.set(0, 0.16, -0.74);
    screenGroup.rotation.x = -0.16;
    computerGroup.add(screenGroup);

    const monitorBezel = new THREE.Mesh(new THREE.BoxGeometry(2.76, 1.56, 0.09), deckMat);
    monitorBezel.position.set(0, 0.78, 0);
    screenGroup.add(monitorBezel);

    const hudCanvas = document.createElement('canvas');
    hudCanvas.width = 360;
    hudCanvas.height = 200;
    const hudCtx = hudCanvas.getContext('2d');
    if (hudCtx) drawMonitorHud(hudCtx, 360, 200, 0, 0);
    const hudTexture = new THREE.CanvasTexture(hudCanvas);
    hudTexture.colorSpace = THREE.SRGBColorSpace;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.56, 1.38),
      new THREE.MeshBasicMaterial({ map: hudTexture })
    );
    screenMesh.position.set(0, 0.78, 0.048);
    screenGroup.add(screenMesh);

    const projBeamMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const projBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 0.46, 1.75, 24, 1, true), projBeamMat);
    projBeam.position.set(0, -0.34, 0.45);
    rootGroup.add(projBeam);

    // -------------------------------------------------------------------------
    // PART B: ORBITAL HOLO RINGS & 36 DATA PACKETS
    // -------------------------------------------------------------------------
    const orbitRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.36, 0.015, 12, 96),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.95,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    orbitRing1.position.set(0, 0.28, 0.26);
    orbitRing1.rotation.x = Math.PI / 2.52;
    orbitRing1.rotation.y = 0.26;
    rootGroup.add(orbitRing1);

    const orbitRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.012, 12, 96),
      new THREE.MeshStandardMaterial({
        color: 0x00ff88,
        emissive: 0x00ff88,
        emissiveIntensity: 0.85,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    orbitRing2.position.set(0, 0.28, 0.26);
    orbitRing2.rotation.x = -Math.PI / 2.8;
    orbitRing2.rotation.y = -0.36;
    rootGroup.add(orbitRing2);

    const satCount = 36;
    const satMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.038, 0),
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.4,
        metalness: 0.65,
        roughness: 0.18,
      }),
      satCount
    );
    satMesh.frustumCulled = false;
    orbitRing1.add(satMesh);

    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockwaveRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), shockwaveMat);
    shockwaveRing.position.set(0, 0.44, 1.18);
    rootGroup.add(shockwaveRing);

    // -------------------------------------------------------------------------
    // PART C: UPGRADED HEROIC WINGED AEGIS SHIELD WITH "ANONYMOUS X" CREST
    // -------------------------------------------------------------------------
    const shieldAssembly = new THREE.Group();
    shieldAssembly.position.set(0, 0.46, 0.82);
    shieldAssembly.scale.setScalar(0.9);
    rootGroup.add(shieldAssembly);

    // 1. Sculpted Obsidian Titanium Main Hull
    const outerHullGeo = new THREE.ExtrudeGeometry(createHeroicShieldShape(1.06), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.048,
      bevelSize: 0.036,
      bevelSegments: 4,
    });
    outerHullGeo.center();
    const outerHullMesh = new THREE.Mesh(
      outerHullGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x081018,
        metalness: 0.95,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    shieldAssembly.add(outerHullMesh);

    // 2. Sculpted Dual Cyber Wing Fins (Left & Right flanking armor wings)
    const wingGroup = new THREE.Group();
    wingGroup.position.z = 0.02;
    shieldAssembly.add(wingGroup);

    const wingMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e1a24,
      emissive: 0x042f2e,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 0.95,
    });
    const wingGeoRight = new THREE.ExtrudeGeometry(createWingFinShape(1), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    wingGeoRight.translate(0, 0, -0.025);
    const wingGeoLeft = new THREE.ExtrudeGeometry(createWingFinShape(-1), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    wingGeoLeft.translate(0, 0, -0.025);

    const wingRight = new THREE.Mesh(wingGeoRight, wingMat);
    wingRight.position.set(0.84, 0.2, -0.03);
    wingRight.rotation.y = -0.22;
    wingGroup.add(wingRight);

    const wingLeft = new THREE.Mesh(wingGeoLeft, wingMat);
    wingLeft.position.set(-0.84, 0.2, -0.03);
    wingLeft.rotation.y = 0.22;
    wingGroup.add(wingLeft);

    // 3. Outer Glowing Emerald Conduit Frame + Inner Cyan Ridge
    const conduitGeo = new THREE.ExtrudeGeometry(createHeroicHollowFrame(0.98, 0.87), {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    conduitGeo.center();
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 1.0,
      metalness: 0.72,
      roughness: 0.16,
    });
    const conduitFrame = new THREE.Mesh(conduitGeo, conduitMat);
    conduitFrame.position.z = 0.11;
    shieldAssembly.add(conduitFrame);

    const innerConduitGeo = new THREE.ExtrudeGeometry(createHeroicHollowFrame(0.84, 0.78), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    innerConduitGeo.center();
    const innerConduitMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.05,
      metalness: 0.8,
      roughness: 0.18,
    });
    const innerConduitFrame = new THREE.Mesh(innerConduitGeo, innerConduitMat);
    innerConduitFrame.position.z = 0.125;
    shieldAssembly.add(innerConduitFrame);

    // 4. Illuminated Hex-Matrix Energy Backing Plate
    const hexTexture = createHexEnergyTexture();
    const plateGeo = new THREE.ExtrudeGeometry(createHeroicShieldShape(0.76), {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    plateGeo.center();
    const plateMat = new THREE.MeshStandardMaterial({
      map: hexTexture,
      emissiveMap: hexTexture,
      emissive: 0x00ff88,
      emissiveIntensity: 0.55,
      metalness: 0.48,
      roughness: 0.28,
    });
    const energyPlate = new THREE.Mesh(plateGeo, plateMat);
    energyPlate.position.z = 0.085;
    shieldAssembly.add(energyPlate);

    // 5. Apex Crown Crest Gem at top point of shield
    const crownCrestMat = new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.15,
      metalness: 0.5,
      roughness: 0.1,
      clearcoat: 1.0,
    });
    const crownCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crownCrestMat);
    crownCrest.scale.set(0.72, 1.45, 0.55);
    crownCrest.position.set(0, 1.1, 0.18);
    shieldAssembly.add(crownCrest);

    // 6. 8 Articulated Radial Armor Blades
    const bladesGroup = new THREE.Group();
    bladesGroup.position.set(0, 0.24, 0.15);
    shieldAssembly.add(bladesGroup);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0.15);
    bladeShape.lineTo(0.085, 0.05);
    bladeShape.lineTo(0.06, -0.14);
    bladeShape.lineTo(-0.06, -0.14);
    bladeShape.lineTo(-0.085, 0.05);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    bladeGeo.center();
    const bladeMat = new THREE.MeshPhysicalMaterial({
      color: 0x13222e,
      emissive: 0x065f46,
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.95,
    });

    const blades: { mesh: THREE.Mesh; angle: number }[] = [];
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const mesh = new THREE.Mesh(bladeGeo, bladeMat);
      mesh.rotation.z = angle;
      mesh.position.set(Math.sin(-angle) * 0.44, Math.cos(-angle) * 0.44, 0);
      bladesGroup.add(mesh);
      blades.push({ mesh, angle });
    }

    // 7. Triple Counter-Rotating Cryptographic Iris Rings
    const irisGroup = new THREE.Group();
    irisGroup.position.set(0, 0.26, 0.21);
    shieldAssembly.add(irisGroup);

    const arcMat1 = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 1.25,
      metalness: 0.72,
      roughness: 0.18,
    });
    const irisArc1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 10, 48, Math.PI * 1.45), arcMat1);
    irisGroup.add(irisArc1);

    const arcMat2 = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.1,
      metalness: 0.8,
      roughness: 0.2,
    });
    const irisArc2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 10, 44, Math.PI * 1.25), arcMat2);
    irisArc2.rotation.z = Math.PI;
    irisGroup.add(irisArc2);

    const irisArc3 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.011, 8, 36, Math.PI * 1.15), arcMat1);
    irisArc3.rotation.z = Math.PI * 0.5;
    irisGroup.add(irisArc3);

    // 8. Faceted Quantum Diamond Heart + Micro Gimbal Rings
    const coreAssembly = new THREE.Group();
    coreAssembly.position.set(0, 0.26, 0.27);
    shieldAssembly.add(coreAssembly);

    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0x00ff88,
      emissive: 0x10b981,
      emissiveIntensity: 1.05,
      metalness: 0.35,
      roughness: 0.1,
      clearcoat: 1.0,
    });
    const quantumHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), heartMat);
    quantumHeart.scale.set(0.88, 1.42, 0.88);
    coreAssembly.add(quantumHeart);

    const microGyro1 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.009, 8, 36), arcMat2);
    microGyro1.rotation.x = Math.PI / 3;
    coreAssembly.add(microGyro1);

    const microGyro2 = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.008, 8, 36), arcMat1);
    microGyro2.rotation.y = Math.PI / 3;
    coreAssembly.add(microGyro2);

    // 9. Prominent Illuminated "ANONYMOUS X" 3D Nameplate Banner across Shield Front
    const brandCanvas = document.createElement('canvas');
    brandCanvas.width = 640;
    brandCanvas.height = 160;
    const brandCtx = brandCanvas.getContext('2d');
    if (brandCtx) drawShieldBrandPlate(brandCtx, 640, 160);
    const brandTexture = new THREE.CanvasTexture(brandCanvas);
    brandTexture.colorSpace = THREE.SRGBColorSpace;
    brandTexture.anisotropy = 4;

    const brandPlateGroup = new THREE.Group();
    brandPlateGroup.position.set(0, -0.34, 0.31);
    shieldAssembly.add(brandPlateGroup);

    const brandBackingMat = new THREE.MeshPhysicalMaterial({
      color: 0x061018,
      emissive: 0x00ff88,
      emissiveIntensity: 0.18,
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 0.95,
    });
    const brandBacking = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.38, 0.044), brandBackingMat);
    brandPlateGroup.add(brandBacking);

    // Glowing side chevrons on nameplate
    const plateSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.055), conduitMat);
    plateSideL.position.set(-0.77, 0, 0);
    brandPlateGroup.add(plateSideL);

    const plateSideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.055), conduitMat);
    plateSideR.position.set(0.77, 0, 0);
    brandPlateGroup.add(plateSideR);

    const brandFaceMat = new THREE.MeshBasicMaterial({
      map: brandTexture,
      transparent: true,
    });
    const brandFace = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.34), brandFaceMat);
    brandFace.position.z = 0.026;
    brandPlateGroup.add(brandFace);

    // Holo laser scanbeam across Shield
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    });
    const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.045), scanBeamMat);
    scanBeam.position.set(0, 0, 0.34);
    shieldAssembly.add(scanBeam);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Drag-to-orbit + tap-to-pulse
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = () => {
      if (dragging && movedDist < 6) {
        triggerDefensePulse();
      }
      dragging = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedDist += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        targetRotRef.current.y += dx * 0.011;
        targetRotRef.current.x = THREE.MathUtils.clamp(
          targetRotRef.current.x + dy * 0.009,
          -0.65,
          0.65
        );
        return;
      }
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotRef.current.y = -0.22 + nx * 0.38;
      targetRotRef.current.x = 0.1 + ny * 0.16;
    };

    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    container.addEventListener('pointermove', onPointerMove, { passive: true });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let frameId = 0;
    let disposed = false;
    let lastHudDraw = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function renderFrame() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (pulseBoostRef.current > 0) {
        pulseBoostRef.current = Math.max(0, pulseBoostRef.current - delta * 1.15);
      }
      const boost = pulseBoostRef.current;

      if (hudCtx && !prefersReducedMotion && elapsed - lastHudDraw > 0.08) {
        lastHudDraw = elapsed;
        drawMonitorHud(hudCtx, 360, 200, elapsed, boost);
        hudTexture.needsUpdate = true;
      }

      if (!prefersReducedMotion) {
        const speedMul = 1 + boost * 4.0;
        orbitRing1.rotation.z += delta * 0.36 * speedMul;
        orbitRing2.rotation.z -= delta * 0.25 * speedMul;

        shieldAssembly.position.y = 0.46 + Math.sin(elapsed * 1.8) * 0.06;
        shieldAssembly.rotation.z = Math.sin(elapsed * 0.9) * 0.025;

        const wingSpread = Math.sin(elapsed * 2.1) * 0.04 + boost * 0.12;
        wingRight.position.x = 0.84 + wingSpread;
        wingLeft.position.x = -0.84 - wingSpread;
        wingRight.rotation.y = -0.22 - wingSpread * 0.8;
        wingLeft.rotation.y = 0.22 + wingSpread * 0.8;

        crownCrest.rotation.y += delta * 1.6 * speedMul;
        irisArc1.rotation.z += delta * 0.92 * speedMul;
        irisArc2.rotation.z -= delta * 1.32 * speedMul;
        irisArc3.rotation.z += delta * 1.75 * speedMul;

        quantumHeart.rotation.y += delta * 1.55 * speedMul;
        quantumHeart.rotation.x = Math.sin(elapsed * 1.4) * 0.2;
        microGyro1.rotation.y += delta * 1.95 * speedMul;
        microGyro1.rotation.z += delta * 0.85;
        microGyro2.rotation.x -= delta * 2.15 * speedMul;

        scanBeam.position.y = Math.sin(elapsed * 1.6) * 0.9;
        scanBeamMat.opacity = 0.18 + Math.abs(Math.cos(elapsed * 1.6)) * 0.24 + boost * 0.32;

        blades.forEach(({ mesh, angle }, idx) => {
          const wave = Math.sin(elapsed * 2.5 - idx * 0.75) * 0.036 + boost * 0.16;
          const radius = 0.44 + wave;
          mesh.position.set(Math.sin(-angle) * radius, Math.cos(-angle) * radius, wave * 0.4);
          mesh.rotation.x = wave * 0.9;
        });

        conduitMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 2.4) * 0.28 + boost * 1.4;
        innerConduitMat.emissiveIntensity = 0.95 + Math.cos(elapsed * 2.1) * 0.25 + boost * 1.3;
        heartMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 3.1) * 0.3 + boost * 1.6;
        plateMat.emissiveIntensity = 0.45 + Math.sin(elapsed * 2.0) * 0.14 + boost * 0.65;
        brandBackingMat.emissiveIntensity = 0.18 + Math.sin(elapsed * 2.4) * 0.08 + boost * 0.55;
        projBeamMat.opacity = 0.1 + Math.sin(elapsed * 2.6) * 0.035 + boost * 0.2;
        padMat.emissiveIntensity = 0.6 + Math.sin(elapsed * 2.8) * 0.2 + boost * 1.15;
      }

      if (boost > 0.01) {
        const progress = 1 - boost;
        const scale = 0.65 + progress * 2.25;
        shockwaveRing.scale.set(scale, scale, 1);
        shockwaveMat.opacity = boost * 0.78;
      } else {
        shockwaveMat.opacity = 0;
      }

      // Explode layers cleanly separating Computer + Shield Hull + Wings + Blades + Core + Nameplate
      const explodeFactor = explodedRef.current ? 1 : 0;
      computerGroup.position.z = THREE.MathUtils.damp(
        computerGroup.position.z,
        -0.2 - explodeFactor * 0.65,
        5,
        delta
      );
      shieldAssembly.position.z = THREE.MathUtils.damp(
        shieldAssembly.position.z,
        0.82 + explodeFactor * 0.48,
        5,
        delta
      );
      wingGroup.position.z = THREE.MathUtils.damp(wingGroup.position.z, 0.02 + explodeFactor * 0.16, 5, delta);
      conduitFrame.position.z = THREE.MathUtils.damp(
        conduitFrame.position.z,
        0.11 + explodeFactor * 0.26,
        5,
        delta
      );
      innerConduitFrame.position.z = THREE.MathUtils.damp(
        innerConduitFrame.position.z,
        0.125 + explodeFactor * 0.36,
        5,
        delta
      );
      bladesGroup.position.z = THREE.MathUtils.damp(bladesGroup.position.z, 0.15 + explodeFactor * 0.54, 5, delta);
      irisGroup.position.z = THREE.MathUtils.damp(irisGroup.position.z, 0.21 + explodeFactor * 0.8, 5, delta);
      coreAssembly.position.z = THREE.MathUtils.damp(coreAssembly.position.z, 0.27 + explodeFactor * 1.06, 5, delta);
      brandPlateGroup.position.z = THREE.MathUtils.damp(
        brandPlateGroup.position.z,
        0.31 + explodeFactor * 1.32,
        5,
        delta
      );

      for (let i = 0; i < satCount; i += 1) {
        const angle = (i / satCount) * Math.PI * 2 + elapsed * (0.26 + boost * 0.4);
        _satDummy.position.set(Math.cos(angle) * 2.36, Math.sin(angle) * 2.36, 0);
        _satDummy.rotation.set(elapsed + i, elapsed * 0.9, 0);
        _satDummy.scale.setScalar(i % 2 === 0 ? 1.1 : 0.72);
        _satDummy.updateMatrix();
        satMesh.setMatrixAt(i, _satDummy.matrix);
      }
      satMesh.instanceMatrix.needsUpdate = true;

      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetRotRef.current.y, 4.5, delta);
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetRotRef.current.x, 4.5, delta);

      renderer.render(scene, camera);

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(renderFrame);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (prefersReducedMotion) {
        renderer.render(scene, camera);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      hudTexture.dispose();
      hexTexture.dispose();
      brandTexture.dispose();
      shadowTex.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallbackActive) {
    return (
      <div className="relative w-full h-[340px] sm:h-[400px] lg:h-[480px] flex items-center justify-center rounded-2xl cyber-surface overflow-hidden">
        <div className="relative flex flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="w-28 h-28 rounded-full border border-[#00ff88]/50 bg-[#00ff88]/10 flex items-center justify-center shadow-[0_0_50px_rgba(0,255,136,0.22)]">
            <ShieldCheck className="w-14 h-14 text-[#00ff88]" />
          </div>
          <span className="px-5 py-1.5 rounded-lg bg-[#071117] border border-[#00ff88]/70 font-display font-bold text-base tracking-widest text-[#00ff88]">
            ANONYMOUS X
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-zinc-100">
              {lang === 'bn' ? 'উইংড সাইবার এআই শিল্ড কোর' : 'Winged Aegis Cyber Shield Core'}
            </p>
            <p className="text-xs text-zinc-400">
              {lang === 'bn' ? 'জিরো-ট্রাস্ট সুরক্ষা সক্রিয় রয়েছে' : 'Zero-trust defense active'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] lg:h-[500px] flex items-center justify-center select-none overflow-hidden rounded-2xl">
      <div
        aria-hidden="true"
        className="absolute inset-6 rounded-full bg-[radial-gradient(circle_at_center,rgba(0,255,136,0.2)_0%,rgba(34,211,238,0.11)_46%,transparent_72%)] pointer-events-none"
      />
      <div
        ref={mountRef}
        aria-label={
          lang === 'bn'
            ? 'ইন্টারেক্টিভ ৩ডি সাইবার কম্পিউটার ও ANONYMOUS X শিল্ড — ঘোরাতে ড্র্যাগ করুন'
            : 'Interactive 3D Cyber Computer and ANONYMOUS X Shield — drag to orbit or click to pulse'
        }
        className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Collapsible Bottom 3D Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setControlsOpen((o) => !o)}
          className="px-3 py-1 rounded-lg bg-[#0b1016]/95 border border-white/15 text-[11px] font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
        >
          {controlsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>
            {controlsOpen
              ? lang === 'bn' ? 'কন্ট্রোল লুকান' : 'Hide 3D Controls'
              : lang === 'bn' ? '৩ডি কন্ট্রোল' : '3D Controls'}
          </span>
        </button>

        {controlsOpen && (
          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-[#0b1016]/95 border border-white/15 shadow-xl">
            <button
              type="button"
              onClick={triggerDefensePulse}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                pulseActive
                  ? 'bg-[#22d3ee] text-black'
                  : 'bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 text-[#22d3ee] border border-[#22d3ee]/30'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পালস শিল্ড' : 'Pulse Shield'}</span>
            </button>
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                exploded
                  ? 'bg-[#00ff88] text-black'
                  : 'bg-white/10 hover:bg-white/15 text-zinc-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {exploded
                  ? lang === 'bn' ? 'একত্র করুন' : 'Assemble'
                  : lang === 'bn' ? 'লেয়ার দেখুন' : 'Explode'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
