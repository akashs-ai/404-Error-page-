import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ScrollCameraState } from '../hooks/useScrollCameraProgress';
import {
  buildCameraPath07Glb,
  CAMERA_PATH_07_DURATION,
  CAMERA_PATH_07_START_Z,
  CAMERA_PATH_07_TRAVEL_Z,
  canyonCurveX,
  canyonPathY,
} from '../lib/cameraPath07';

export interface NightValleyHandle {
  startHoverTransition: () => void;
  stopHoverTransition: () => void;
}

interface NightValley3DProps {
  scrollStateRef?: React.RefObject<ScrollCameraState>;
  hoveringCta?: boolean;
  audioEnabled: boolean;
  reduceMotion: boolean;
  onLoaded?: () => void;
  onIntroDone?: () => void;
}

// Pre-allocated math helpers for zero GC inside the render loop
const _tiltEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tiltQuat = new THREE.Quaternion();
const _fallbackLookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number): number {
  return (
    valueNoise2D(x, y) * 0.58 +
    valueNoise2D(x * 2.17 + 7.1, y * 2.17 - 3.4) * 0.28 +
    valueNoise2D(x * 4.31 - 2.3, y * 4.31 + 9.2) * 0.14
  );
}

// 2x2 Lush Botanical Flower Spray Atlas
function createFlowerAtlas(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);

    const drawBlossom = (cx: number, cy: number, petals: number, r: number, rotOffset = 0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotOffset);

      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      aura.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
      aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((i / petals) * Math.PI * 2);
        const grad = ctx.createRadialGradient(0, -r * 0.46, 1, 0, -r * 0.46, r * 0.58);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.7, 'rgba(242, 242, 242, 0.88)');
        grad.addColorStop(1, 'rgba(220, 220, 220, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.48, r * 0.3, r * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(70, 45, 30, 0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.2);
      core.addColorStop(0, '#fffdf2');
      core.addColorStop(0.65, 'rgba(255, 232, 160, 0.95)');
      core.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    // Cell (0,0): Lush spray of 5 poppy blossoms
    drawBlossom(90, 96, 5, 44, 0.2);
    drawBlossom(162, 82, 5, 38, 0.8);
    drawBlossom(128, 146, 5, 48, 0.4);
    drawBlossom(74, 168, 4, 34, 1.1);
    drawBlossom(174, 162, 5, 36, 0.1);

    // Cell (1,0): Dense daisy/aster cluster
    drawBlossom(346, 108, 7, 46, 0.1);
    drawBlossom(422, 100, 7, 38, 0.5);
    drawBlossom(384, 162, 7, 48, 0.3);
    drawBlossom(336, 176, 6, 32, 0.9);
    drawBlossom(434, 168, 6, 32, 0.2);

    // Cell (0,1): Wildflower umbel cloud
    drawBlossom(128, 332, 5, 36, 0.0);
    drawBlossom(84, 358, 5, 34, 0.6);
    drawBlossom(172, 358, 5, 34, 1.2);
    drawBlossom(104, 408, 5, 38, 0.3);
    drawBlossom(156, 412, 5, 36, 0.9);
    drawBlossom(64, 412, 4, 26, 0.4);
    drawBlossom(192, 404, 4, 26, 0.8);

    // Cell (1,1): Full poppy / rose crown
    drawBlossom(384, 384, 6, 84, 0.25);
    drawBlossom(334, 344, 5, 36, 0.6);
    drawBlossom(436, 350, 5, 34, 1.0);
    drawBlossom(346, 434, 5, 32, 0.1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// 2x2 Lush Botanical Fern & Foliage Atlas
function createLeafAtlas(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);

    const drawLeaflet = (
      x: number,
      y: number,
      angle: number,
      len: number,
      width: number,
      alpha = 0.92
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, 0, -len);
      grad.addColorStop(0, `rgba(195, 225, 180, ${alpha * 0.65})`);
      grad.addColorStop(0.5, `rgba(235, 250, 225, ${alpha})`);
      grad.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(width, -len * 0.46, 0, -len);
      ctx.quadraticCurveTo(-width, -len * 0.46, 0, 0);
      ctx.fill();
      ctx.restore();
    };

    const drawFern = (cx: number, cy: number, tilt: number, scale: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);
      for (let i = 0; i < 7; i++) {
        const y = -i * 22 - 14;
        const s = 1 - i * 0.1;
        drawLeaflet(0, y, -0.95, 68 * s, 14 * s, 0.92);
        drawLeaflet(0, y, 0.95, 68 * s, 14 * s, 0.92);
      }
      drawLeaflet(0, -165, 0, 44, 11, 0.95);
      ctx.restore();
    };

    drawFern(128, 228, -0.45, 0.95);
    drawFern(128, 228, 0.45, 0.95);
    drawFern(128, 228, 0.0, 1.08);

    ctx.save();
    ctx.translate(384, 228);
    for (let i = -3; i <= 3; i++) {
      drawLeaflet(i * 5, -6, i * 0.34, 155 - Math.abs(i) * 14, 28, 0.92);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(128, 492);
    for (let i = -4; i <= 4; i++) {
      drawLeaflet(i * 8, 0, i * 0.2, 185 - Math.abs(i) * 14, 16, 0.88);
    }
    ctx.restore();

    drawFern(360, 488, -0.3, 1.05);
    drawFern(412, 488, 0.38, 0.95);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftCircleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.45)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VALLEY_SPRITE_VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aKind;    // 0 = flower, 1 = leaf
  attribute float aTile;    // 0..3 atlas tile
  attribute float aBaseX;   // offset from canyon center
  attribute float aHeight;  // height offset above terrain
  attribute float aRim;     // 0 = valley slope, 1 = upper-edge bokeh framing arch

  uniform float uTime;
  uniform float uTravel;
  uniform float uHover;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform vec2 uMouse;

  varying float vAlpha;
  varying float vGlow;
  varying float vBokeh;
  varying float vTile;
  varying vec3 vTint;

  float canyonCurveX(float z) {
    float theta = (z / 192.0) * 6.28318530718;
    return sin(theta * 2.0) * 3.8 + cos(theta) * 1.9;
  }

  float canyonTerrainY(float spreadX, float z) {
    float ax = abs(spreadX);
    float trough = max(0.0, ax - 1.35);
    float wall = pow(trough / 7.2, 1.24) * 8.2;
    float theta = (z / 192.0) * 6.28318530718;
    float hills = sin(spreadX * 0.22 + theta * 4.0) * 0.95 + cos(theta * 5.0 - spreadX * 0.13) * 0.85;
    return wall + hills - 3.35;
  }

  void main() {
    float span = 64.0;
    float camZ = -uTravel;
    float worldZ = camZ + 4.5 - mod(position.z + uTravel, span);

    float pathX = canyonCurveX(worldZ);
    float worldX = pathX + aBaseX;
    float worldY = canyonTerrainY(aBaseX, worldZ) + aHeight;

    if (aRim > 0.5) {
      float sideSign = sign(aBaseX);
      worldX = pathX + sideSign * (4.6 + abs(aBaseX) * 0.45);
      worldY = -0.85 + aHeight * 4.0 + pow(max(0.0, abs(aBaseX) - 3.6) / 9.5, 1.18) * 3.8;
    }

    vec3 pos = vec3(worldX, worldY, worldZ);

    float sway = sin(uTime * 1.2 + aPhase) * 0.24;
    pos.x += sway;
    pos.y += cos(uTime * 0.95 + aPhase * 1.3) * 0.09;

    float disperseAmt = uHover * (1.0 - aKind * 0.3);
    pos.y += disperseAmt * (2.4 + sin(aPhase * 3.0) * 1.7);
    pos.x += disperseAmt * cos(aPhase * 5.0) * 2.7;
    pos.z += disperseAmt * sin(aPhase * 7.0) * 1.9;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float rawDist = -mvPos.z;
    float dist = max(0.9, rawDist);

    vec4 clipPos = projectionMatrix * mvPos;
    vec2 ndc = clipPos.xy / max(0.001, clipPos.w);
    vec2 diff = ndc - uMouse;
    float mouseDist = length(diff);
    float push = 1.0 - smoothstep(0.0, 0.36, mouseDist);

    vec2 pushDir = mouseDist > 0.001 ? normalize(diff) : vec2(0.0, 1.0);
    clipPos.xy += pushDir * push * 0.13 * clipPos.w;

    float nearBloom = mix(0.58, 1.85, smoothstep(46.0, 5.5, dist));
    float leafDepth = mix(1.05, 2.15, smoothstep(52.0, 5.5, dist));
    float growth = mix(nearBloom, leafDepth, aKind) * (0.66 + 0.34 * uIntro);

    float foreBokeh = 1.0 - smoothstep(1.2, 9.2, dist);
    float hoverBoost = 1.0 + uHover * 0.42;
    float baseSize = aScale * growth * hoverBoost * (1.0 + push * 0.42 + foreBokeh * 0.9);

    gl_Position = clipPos;
    gl_PointSize = clamp((baseSize * 385.0 * uPixelRatio) / dist, 3.0, 225.0);

    float farFade = 1.0 - smoothstep(42.0, 62.0, rawDist);
    float nearFade = smoothstep(0.35, 1.8, rawDist);

    vAlpha = farFade * nearFade * (0.94 + push * 0.06) * uIntro;
    vGlow = push + uHover * 0.48;
    vBokeh = max(foreBokeh, uHover * 0.65);
    vTile = aTile;
    vTint = color;
  }
`;

const VALLEY_SPRITE_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;

  varying float vAlpha;
  varying float vGlow;
  varying float vBokeh;
  varying float vTile;
  varying vec3 vTint;

  void main() {
    vec2 cell = vec2(mod(vTile, 2.0), floor(vTile * 0.5));
    vec2 uv = (gl_PointCoord + cell) * 0.5;

    vec4 tex = texture2D(uMap, uv);

    float radial = length(gl_PointCoord - 0.5);
    float bokehMask = smoothstep(0.5, 0.08, radial);
    float alpha = mix(tex.a, max(tex.a * 0.65, bokehMask * tex.a * 1.3), vBokeh) * vAlpha;
    alpha *= mix(1.0, 0.78, vBokeh);
    if (alpha < 0.015) discard;

    vec3 col = tex.rgb * vTint * (1.0 + vGlow * 0.5);
    gl_FragColor = vec4(col, alpha);
  }
`;

const VIGNETTE_RGB_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVelocity: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVelocity;
    uniform float uTime;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      float split = (0.0026 + uVelocity * 0.006) * dist;
      float r = texture2D(tDiffuse, vUv + center * split).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - center * split).b;

      vec3 col = vec3(r, g, b);

      float grain = (rand(vUv * 512.0 + fract(uTime)) - 0.5) * 0.032;
      col += grain;

      float vigStart = max(0.38, 0.64 - uVelocity * 0.16);
      float vig = 1.0 - smoothstep(vigStart, 1.05, dist);
      col *= mix(0.68, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

class ValleyAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private enabled = false;

  public setEnabled(next: boolean): void {
    if (next === this.enabled) return;
    if (next) {
      this.start();
    } else {
      this.stop();
    }
  }

  public setMuffled(muffled: boolean): void {
    if (!this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime(muffled ? 260 : 2100, now, 0.25);
  }

  private start(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 2100;
      this.filter.Q.value = 0.7;

      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const freqs = [73.42, 110.0, 164.81, 185.0];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.filter) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.value = idx === 0 ? 0.14 : 0.055;
        osc.connect(g);
        g.connect(this.filter);
        osc.start();
      });

      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        prev = (prev + 0.02 * w) / 1.02;
        data[i] = prev * 0.35;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 420;
      bp.Q.value = 0.8;
      const ng = this.ctx.createGain();
      ng.gain.value = 0.18;
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.filter);
      noise.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.35);
    }
  }

  private stop(): void {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

export const NightValley3D = React.forwardRef<NightValleyHandle, NightValley3DProps>(
  (
    {
      scrollStateRef,
      hoveringCta = false,
      audioEnabled,
      reduceMotion,
      onLoaded,
      onIntroDone,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const audioRef = useRef<ValleyAmbientAudio | null>(null);
    const onLoadedRef = useRef(onLoaded);
    const onIntroDoneRef = useRef(onIntroDone);
    const externalScrollRef = useRef(scrollStateRef);
    const stateRef = useRef({ hoverActive: hoveringCta, reduceMotion });

    useEffect(() => {
      onLoadedRef.current = onLoaded;
    }, [onLoaded]);

    useEffect(() => {
      onIntroDoneRef.current = onIntroDone;
    }, [onIntroDone]);

    useEffect(() => {
      externalScrollRef.current = scrollStateRef;
    }, [scrollStateRef]);

    useEffect(() => {
      stateRef.current.hoverActive = hoveringCta;
      stateRef.current.reduceMotion = reduceMotion;
      audioRef.current?.setMuffled(hoveringCta);
    }, [hoveringCta, reduceMotion]);

    useImperativeHandle(
      ref,
      () => ({
        startHoverTransition: () => {
          stateRef.current.hoverActive = true;
          audioRef.current?.setMuffled(true);
        },
        stopHoverTransition: () => {
          stateRef.current.hoverActive = false;
          audioRef.current?.setMuffled(false);
        },
      }),
      []
    );

    useEffect(() => {
      if (!audioRef.current) {
        audioRef.current = new ValleyAmbientAudio();
      }
      audioRef.current.setEnabled(audioEnabled);
    }, [audioEnabled]);

    useEffect(() => {
      if (!audioRef.current) {
        audioRef.current = new ValleyAmbientAudio();
      }
      return () => {
        audioRef.current?.dispose();
        audioRef.current = null;
      };
    }, []);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      let disposed = false;
      const isSoftwareGl = detectSoftwareWebGL();
      const isMobile = window.innerWidth <= 820;
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && dpr < 2,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.setPixelRatio(dpr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setClearColor(new THREE.Color('#040604'), 1);

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      container.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#040604');
      scene.fog = new THREE.FogExp2('#040604', 0.0155);

      const camera = new THREE.PerspectiveCamera(
        62,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.1,
        140
      );

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const flowerAtlas = createFlowerAtlas(maxAnisotropy);
      const leafAtlas = createLeafAtlas(maxAnisotropy);
      const dustTex = createSoftCircleTexture();

      const flowerCount = isMobile ? 6200 : 14000;
      const leafCount = isMobile ? 5800 : 12500;
      const spanZ = 64;

      const speciesPalette = [
        new THREE.Color('#ff6a2e'),
        new THREE.Color('#ffcf36'),
        new THREE.Color('#ff548e'),
        new THREE.Color('#9582ff'),
        new THREE.Color('#fff5e0'),
      ];
      const leafPalette = [
        new THREE.Color('#1d4b1f'),
        new THREE.Color('#2d6a29'),
        new THREE.Color('#428833'),
        new THREE.Color('#5ca342'),
      ];

      const createBotanicalLayer = (
        count: number,
        kind: number,
        texture: THREE.CanvasTexture
      ) => {
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const scales = new Float32Array(count);
        const phases = new Float32Array(count);
        const kinds = new Float32Array(count);
        const tiles = new Float32Array(count);
        const baseXs = new Float32Array(count);
        const heights = new Float32Array(count);
        const rims = new Float32Array(count);

        for (let i = 0; i < count; i++) {
          const zSeed = Math.random() * spanZ;
          const side = Math.random() < 0.5 ? -1 : 1;
          const isRim = Math.random() < 0.16;
          const spreadT = Math.pow(Math.random(), 0.78);
          const baseX = side * (isRim ? 4.0 + Math.random() * 14.0 : 0.75 + spreadT * 21.0);

          positions[i * 3] = baseX;
          positions[i * 3 + 1] = 0;
          positions[i * 3 + 2] = zSeed;

          baseXs[i] = baseX;
          rims[i] = isRim ? 1 : 0;
          heights[i] =
            kind === 0
              ? 0.65 + Math.random() * 0.95
              : Math.random() * 0.85 - 0.1;

          if (kind === 0) {
            const warp = fbm2D(baseX * 0.11 + 1.3, zSeed * 0.11 - 4.2) * 3.2;
            const n = fbm2D(baseX * 0.18 + warp, zSeed * 0.18 - warp * 0.6);
            const stretched = Math.max(
              0,
              Math.min(0.999, (n - 0.37) / 0.26 + (Math.random() - 0.5) * 0.18)
            );
            const speciesIdx = Math.floor(stretched * speciesPalette.length);
            const baseCol = speciesPalette[speciesIdx];
            const shade = 0.88 + Math.random() * 0.3;
            colors[i * 3] = Math.min(1, baseCol.r * shade);
            colors[i * 3 + 1] = Math.min(1, baseCol.g * shade);
            colors[i * 3 + 2] = Math.min(1, baseCol.b * shade);
            scales[i] = isRim ? 1.2 + Math.random() * 1.1 : 1.0 + Math.random() * 1.2;
          } else {
            const baseLeaf = leafPalette[i % leafPalette.length];
            const shade = 0.85 + Math.random() * 0.42;
            colors[i * 3] = Math.min(1, baseLeaf.r * shade);
            colors[i * 3 + 1] = Math.min(1, baseLeaf.g * shade);
            colors[i * 3 + 2] = Math.min(1, baseLeaf.b * shade);
            scales[i] = isRim ? 1.85 + Math.random() * 1.4 : 1.65 + Math.random() * 1.55;
          }

          phases[i] = Math.random() * Math.PI * 2;
          kinds[i] = kind;
          tiles[i] = Math.floor(Math.random() * 4);
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
        geo.setAttribute('aTile', new THREE.BufferAttribute(tiles, 1));
        geo.setAttribute('aBaseX', new THREE.BufferAttribute(baseXs, 1));
        geo.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1));
        geo.setAttribute('aRim', new THREE.BufferAttribute(rims, 1));

        const uniforms = {
          uMap: { value: texture },
          uTime: { value: 0 },
          uTravel: { value: -CAMERA_PATH_07_START_Z },
          uHover: { value: 0 },
          uIntro: { value: stateRef.current.reduceMotion ? 1 : 0 },
          uPixelRatio: { value: dpr },
          uMouse: { value: new THREE.Vector2(9, 9) },
        };

        const mat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VALLEY_SPRITE_VERTEX,
          fragmentShader: VALLEY_SPRITE_FRAGMENT,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
        });

        const points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        scene.add(points);
        return { geo, mat, uniforms };
      };

      const leavesLayer = createBotanicalLayer(leafCount, 1, leafAtlas);
      const flowersLayer = createBotanicalLayer(flowerCount, 0, flowerAtlas);

      const dustCount = isMobile ? 280 : 600;
      const dustGeo = new THREE.BufferGeometry();
      const dustPos = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 30;
        dustPos[i * 3 + 1] = Math.random() * 8 - 3.5;
        dustPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
      }
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: '#f5efe2',
        map: dustTex,
        size: 0.22,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      dustPoints.frustumCulled = false;
      scene.add(dustPoints);

      let composer: EffectComposer | null = null;
      let vignettePass: ShaderPass | null = null;
      if (!isSoftwareGl) {
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(dpr);
        composer.setSize(window.innerWidth, window.innerHeight);
        composer.addPass(new RenderPass(scene, camera));

        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(window.innerWidth, window.innerHeight),
          0.54,
          0.65,
          0.5
        );
        composer.addPass(bloomPass);

        vignettePass = new ShaderPass(VIGNETTE_RGB_SHADER);
        composer.addPass(vignettePass);
      }

      // Baked camera-path07.glb AnimationMixer state
      let gltfRoot: THREE.Group | null = null;
      let pathRig: THREE.Object3D | null = null;
      let pathMixer: THREE.AnimationMixer | null = null;
      let pathDuration = CAMERA_PATH_07_DURATION;

      const gltfLoader = new GLTFLoader();
      void buildCameraPath07Glb()
        .then((glbBuffer) => {
          if (disposed) return;
          gltfLoader.parse(
            glbBuffer,
            '',
            (gltf) => {
              if (disposed) return;
              gltfRoot = gltf.scene;
              pathRig =
                gltf.cameras[0] ||
                gltf.scene.getObjectByName('CameraPath07') ||
                gltf.scene.children[0] ||
                null;
              const clip = gltf.animations[0];
              if (pathRig && clip) {
                pathDuration = clip.duration || CAMERA_PATH_07_DURATION;
                pathMixer = new THREE.AnimationMixer(gltf.scene);
                const action = pathMixer.clipAction(clip);
                action.play();
                pathMixer.setTime(0);
              }
            },
            () => {
              // Analytic fallback stays active if GLB parsing is unavailable
            }
          );
        })
        .catch(() => {
          // Analytic fallback stays active if GLB export is unavailable
        });

      const readScrollProgress = () => {
        const ext = externalScrollRef.current?.current;
        if (ext) return ext.progress;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        return Math.min(1, Math.max(0, window.scrollY / maxScroll));
      };

      const pointerNdc = new THREE.Vector2(0, 0);
      let dampedScrollProgress = readScrollProgress();
      let prevDampedProgress = dampedScrollProgress;
      let scrollVelocity = 0;
      let hoverMix = 0;
      let introProgress = stateRef.current.reduceMotion ? 1 : 0;

      const onMouseMove = (e: MouseEvent) => {
        pointerNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        pointerNdc.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      };

      const onResize = () => {
        const w = window.innerWidth;
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer?.setSize(w, h);
      };

      let contextLost = false;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const onContextRestored = () => {
        contextLost = false;
      };

      window.addEventListener('mousemove', onMouseMove, { passive: true });
      window.addEventListener('resize', onResize);
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      let frameId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      let notifiedLoad = false;
      let notifiedIntro = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;
        if (contextLost) {
          frameId = window.requestAnimationFrame(tick);
          return;
        }

        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const { hoverActive, reduceMotion: rm } = stateRef.current;

        const targetHover = hoverActive ? 1 : 0;
        hoverMix = THREE.MathUtils.damp(hoverMix, targetHover, 3.4, dt);

        // Strictly scrollY-driven progression along camera-path07.glb
        const targetProgress = readScrollProgress();
        const flightDamp = (1 - hoverMix * 0.94) * 7.5;
        dampedScrollProgress = rm
          ? targetProgress
          : THREE.MathUtils.damp(dampedScrollProgress, targetProgress, flightDamp, dt);

        const progressDelta = (dampedScrollProgress - prevDampedProgress) / Math.max(0.001, dt);
        prevDampedProgress = dampedScrollProgress;

        const extScroll = externalScrollRef.current?.current;
        if (extScroll) {
          extScroll.impulse *= 0.88;
        }
        scrollVelocity = THREE.MathUtils.damp(
          scrollVelocity,
          Math.abs(progressDelta) * 0.45 + Math.abs(extScroll?.impulse ?? 0) * 0.35,
          10,
          dt
        );

        if (!rm) {
          elapsed += dt;
          introProgress = Math.min(1, introProgress + dt * 2.4);
        } else {
          introProgress = 1;
        }

        const easedIntro = 1 - Math.pow(1 - introProgress, 3);
        const tiltX = rm ? 0 : pointerNdc.x * 1.1;
        const tiltY = rm ? 0 : pointerNdc.y * 0.65;
        const introOffsetY = (1 - easedIntro) * 0.9;

        let camX = 0;
        let camZ = CAMERA_PATH_07_START_Z;

        if (pathMixer && pathRig) {
          pathMixer.setTime(
            Math.min(0.9999, Math.max(0, dampedScrollProgress)) * pathDuration
          );
          pathRig.updateMatrixWorld();

          camX = pathRig.position.x;
          camZ = pathRig.position.z;

          camera.position.set(
            camX + tiltX * 0.25,
            pathRig.position.y + tiltY * 0.16 + introOffsetY,
            camZ
          );

          _tiltEuler.set(tiltY * 0.045, -tiltX * 0.055, 0);
          _tiltQuat.setFromEuler(_tiltEuler);
          camera.quaternion.copy(pathRig.quaternion).multiply(_tiltQuat);
        } else {
          camZ = CAMERA_PATH_07_START_Z - dampedScrollProgress * CAMERA_PATH_07_TRAVEL_Z;
          camX = canyonCurveX(camZ);
          const camY = canyonPathY(camZ);
          const lookZ = camZ - 16;
          _fallbackLookTarget.set(canyonCurveX(lookZ) + tiltX, canyonPathY(lookZ) - 0.35 + tiltY, lookZ);

          camera.position.set(camX + tiltX * 0.25, camY + tiltY * 0.16 + introOffsetY, camZ);
          camera.lookAt(_fallbackLookTarget);
        }

        const travel = -camZ;
        dustPoints.position.set(camX, 0, camZ - 26);

        flowersLayer.uniforms.uTime.value = elapsed;
        flowersLayer.uniforms.uTravel.value = travel;
        flowersLayer.uniforms.uHover.value = hoverMix;
        flowersLayer.uniforms.uIntro.value = easedIntro;
        flowersLayer.uniforms.uMouse.value.lerp(pointerNdc, 1 - Math.exp(-8 * dt));

        leavesLayer.uniforms.uTime.value = elapsed;
        leavesLayer.uniforms.uTravel.value = travel;
        leavesLayer.uniforms.uHover.value = hoverMix;
        leavesLayer.uniforms.uIntro.value = easedIntro;
        leavesLayer.uniforms.uMouse.value.copy(flowersLayer.uniforms.uMouse.value);

        if (composer && vignettePass) {
          vignettePass.uniforms.uTime.value = elapsed;
          vignettePass.uniforms.uVelocity.value = Math.min(1, scrollVelocity * 1.4);
          composer.render();
        } else {
          renderer.render(scene, camera);
        }

        if (!notifiedLoad) {
          notifiedLoad = true;
          onLoadedRef.current?.();
        }
        if (!notifiedIntro && introProgress >= 0.72) {
          notifiedIntro = true;
          onIntroDoneRef.current?.();
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('resize', onResize);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);

        pathMixer?.stopAllAction();
        if (gltfRoot) {
          gltfRoot.traverse((obj) => {
            if ((obj as THREE.Mesh).geometry) {
              (obj as THREE.Mesh).geometry.dispose();
            }
          });
        }

        flowersLayer.geo.dispose();
        flowersLayer.mat.dispose();
        leavesLayer.geo.dispose();
        leavesLayer.mat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        flowerAtlas.dispose();
        leafAtlas.dispose();
        dustTex.dispose();
        composer?.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
      };
    }, []);

    return (
      <div
        ref={mountRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
      />
    );
  }
);

NightValley3D.displayName = 'NightValley3D';
