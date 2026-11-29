import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  buildColumnPositions,
  buildDomePositions,
  buildPavilionPositions,
} from '../lib/particleShapes';

interface ParticleField3DProps {
  clarity: number; // 0 to 1 from receiver lock
  isLocked: boolean;
  isSecretChannel: boolean;
  reduceMotion: boolean;
  pulseSignal: number;
  shapeOverride: number | null; // null = follow scroll (0..1), otherwise 0, 0.5, 1
}

const VERTEX_PALETTE = [
  new THREE.Color('#d9b892'),
  new THREE.Color('#c47a52'),
  new THREE.Color('#e8cfae'),
  new THREE.Color('#a86848'),
  new THREE.Color('#f4ece2'),
  new THREE.Color('#c99a6e'),
];

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 position2;
  attribute vec3 position3;
  attribute float opacity;
  attribute float scale;

  uniform float uOpacity;
  uniform float uProgress;
  uniform float uIntro;
  uniform float uTime;
  uniform float uPulse;
  uniform vec2 uCursor;

  varying float vOpacity;
  varying float vScale;
  varying vec3 vPos;
  varying vec3 vColor;
  varying float vVawe;

  void main() {
    float progress = clamp(uProgress, 0.0, 1.0) * 1.999;
    float f = fract(progress);

    vec3 posA = mix(position, position2, step(1.0, progress));
    vec3 posB = mix(position2, position3, step(1.0, progress));
    vec3 mixed = mix(posA, posB, smoothstep(0.01, 0.99, f));

    float vawe = sin(smoothstep(0.1, 0.95, f) * 3.14159265);
    vawe = vawe * vawe * vawe;

    vec3 pos = mixed * (1.0 + vawe * 4.5 + uPulse * 0.45);
    vec4 world = modelMatrix * vec4(pos, 1.0);
    world.xyz += normalize(normal + vec3(0.0001)) * (vawe * 5.8 + uPulse * 1.6) * scale;

    float sf = scale * 2.0 - 1.0;
    float off = scale * 10.0;
    float intensity = (0.05 + vawe * 0.2) * sf;
    world.x += sin(uTime * scale + off) * intensity;
    world.y += cos(uTime * scale + off) * intensity;

    vec2 diff = world.xy - uCursor;
    float near = 1.0 - smoothstep(0.0, 4.0, length(diff));
    world.xyz += normalize(vec3(diff, 1.0)) * near * (0.55 + vawe);

    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;

    float size = clamp(5.5 * scale, 1.8, 5.5);
    gl_PointSize = 1.38 * (size + (sin(uTime * 5.0 + off) * 0.5 + 0.5) * 1.7 * sf - 1.4 * vawe * sf) + near * 11.0;

    vOpacity = opacity;
    vScale = scale;
    vPos = world.xyz;
    vColor = color;
    vVawe = vawe;
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntro;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uClarity;
  uniform float uSecret;
  uniform vec3 uColorA;
  uniform vec3 uColorD;
  uniform vec3 uCream;

  varying float vOpacity;
  varying float vScale;
  varying vec3 vPos;
  varying vec3 vColor;
  varying float vVawe;

  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 perm(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float noise3D(vec3 p) {
    vec3 a = floor(p);
    vec3 d = p - a;
    d = d * d * (3.0 - 2.0 * d);
    vec4 b = a.xxyy + vec4(0.0, 1.0, 0.0, 1.0);
    vec4 k1 = perm(b.xyxy);
    vec4 k2 = perm(k1.xyxy + b.zzww);
    vec4 c = k2 + a.zzzz;
    vec4 k3 = perm(c);
    vec4 k4 = perm(c + 1.0);
    vec4 o1 = fract(k3 * (1.0 / 41.0));
    vec4 o2 = fract(k4 * (1.0 / 41.0));
    vec4 o3 = o2 * d.z + o1 * (1.0 - d.z);
    vec2 o4 = o3.yw * d.x + o3.xz * (1.0 - d.x);
    return o4.y * d.y + o4.x * (1.0 - d.y);
  }

  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    float strength = smoothstep(0.7, 0.8, 1.0 - 2.0 * dist);
    if (strength <= 0.001) discard;

    float pct = noise3D((vPos + uTime * 0.5) * 0.5) * 2.0 - 0.5;
    vec3 baseCol = mix(uColorD, uColorA, pct);
    vec3 lockTint = mix(baseCol, uCream, uClarity * 0.42);
    vec3 finalCol = mix(lockTint, vec3(0.88, 0.48, 0.32), uSecret * 0.55);

    vec3 rgb = strength * finalCol;
    float a = vScale * vOpacity * uIntro;
    a *= (1.0 - smoothstep(1.0, -3.0, vPos.z) * 0.8) * (1.0 - vVawe * 0.3);
    a *= uOpacity;

    gl_FragColor = vec4(rgb, a);
  }
`;

const GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uSize: { value: 300 },
    uDpr: { value: 1 },
    uIntro: { value: 0 },
    uTime: { value: 0 },
    uBg: { value: new THREE.Color('#120f0b') },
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
    uniform vec2 uResolution;
    uniform float uSize;
    uniform float uDpr;
    uniform float uIntro;
    uniform float uTime;
    uniform vec3 uBg;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);
      vec2 st = gl_FragCoord.xy / uResolution;
      float aspect = uResolution.y / max(1.0, uResolution.x);
      st.y *= aspect;

      vec2 ipos = floor(st * uSize);
      float dotVal = 1.0 - smoothstep(0.1, 0.3, length(ipos + 0.5 - st * uSize));
      float dpr2 = max(1.0, uDpr * uDpr);
      dotVal = (dotVal / dpr2) * rand(ipos + fract(uTime * 0.17));

      float tcp = max(scene.r, scene.g);
      vec2 center = vec2(0.5, 0.5 * aspect);
      float radialFade = max(0.0, 1.0 - length(center - st) * 1.1);
      vec3 darkGrain = uBg + vec3(dotVal * 0.14 * radialFade * uIntro);

      vec3 outCol = mix(uBg + scene.rgb, darkGrain, 1.0 - smoothstep(0.0, 0.2, tcp));
      gl_FragColor = vec4(outCol, 1.0);
    }
  `,
};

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

function getGrainSize(width: number): number {
  if (width < 540) return 40;
  if (width < 768) return 80;
  if (width < 1020) return 120;
  if (width < 1400) return 200;
  return 300;
}

export const ParticleField3D: React.FC<ParticleField3DProps> = ({
  clarity,
  isLocked,
  isSecretChannel,
  reduceMotion,
  pulseSignal,
  shapeOverride,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    clarity,
    isLocked,
    isSecretChannel,
    reduceMotion,
    shapeOverride,
    pulseTarget: 0,
  });

  useEffect(() => {
    stateRef.current.clarity = clarity;
    stateRef.current.isLocked = isLocked;
    stateRef.current.isSecretChannel = isSecretChannel;
    stateRef.current.reduceMotion = reduceMotion;
    stateRef.current.shapeOverride = shapeOverride;
  }, [clarity, isLocked, isSecretChannel, reduceMotion, shapeOverride]);

  useEffect(() => {
    if (pulseSignal > 0) {
      stateRef.current.pulseTarget = 1;
    }
  }, [pulseSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = window.innerWidth <= 768;
    const count = isMobile ? 25000 : 60000;
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && dpr < 2,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(new THREE.Color('#120f0b'), 1);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      200
    );
    camera.position.set(0, 0, stateRef.current.reduceMotion ? 12 : 42);

    const geometry = new THREE.BufferGeometry();
    const pos1 = buildPavilionPositions(count);
    const pos2 = buildDomePositions(count);
    const pos3 = buildColumnPositions(count);

    const normals = new Float32Array(count * 3);
    const opacities = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const scales = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      normals[i * 3] = Math.sin(phi) * Math.cos(theta);
      normals[i * 3 + 1] = Math.sin(phi) * Math.sin(theta);
      normals[i * 3 + 2] = Math.cos(phi);

      opacities[i] = 1;
      scales[i] = Math.random();

      const c = VERTEX_PALETTE[i % VERTEX_PALETTE.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
    geometry.setAttribute('position2', new THREE.BufferAttribute(pos2, 3));
    geometry.setAttribute('position3', new THREE.BufferAttribute(pos3, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('scale', new THREE.BufferAttribute(scales, 1));

    const sharedUniforms = {
      uOpacity: { value: isMobile ? 0.38 : 0.88 },
      uProgress: { value: 0 },
      uIntro: { value: stateRef.current.reduceMotion ? 1 : 0 },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uClarity: { value: 0 },
      uSecret: { value: 0 },
      uCursor: { value: new THREE.Vector2(-10, -10) },
      uColorA: { value: new THREE.Color('#d9b892') },
      uColorD: { value: new THREE.Color('#c47a52') },
      uCream: { value: new THREE.Color('#f4ece2') },
    };

    const material = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });

    const cloud = new THREE.Points(geometry, material);
    scene.add(cloud);

    // 700 Background drifting dust particles in 20-unit cube
    const dustCount = 700;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const dustNorm = new Float32Array(dustCount * 3);
    const dustOp = new Float32Array(dustCount);
    const dustCol = new Float32Array(dustCount * 3);
    const dustScale = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const x = (Math.random() - 0.5) * 20;
      const y = (Math.random() - 0.5) * 20;
      const z = (Math.random() - 0.5) * 20;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = z;

      dustNorm[i * 3] = Math.random() * 2 - 1;
      dustNorm[i * 3 + 1] = Math.random() * 2 - 1;
      dustNorm[i * 3 + 2] = Math.random() * 2 - 1;

      dustOp[i] = 0.55;
      dustScale[i] = Math.random() * 2;
      const c = VERTEX_PALETTE[i % VERTEX_PALETTE.length];
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }

    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('position2', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('position3', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('normal', new THREE.BufferAttribute(dustNorm, 3));
    dustGeo.setAttribute('opacity', new THREE.BufferAttribute(dustOp, 1));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    dustGeo.setAttribute('scale', new THREE.BufferAttribute(dustScale, 1));

    const dustUniforms = {
      ...sharedUniforms,
      uProgress: { value: 0 },
      uOpacity: { value: 0.35 },
    };
    const dustMat = new THREE.ShaderMaterial({
      uniforms: dustUniforms,
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Desktop cursor glow sprite (256px soft sand/cream radial disc)
    let glowSprite: THREE.Sprite | null = null;
    let glowTex: THREE.CanvasTexture | null = null;
    if (!isMobile) {
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 256;
      glowCanvas.height = 256;
      const gCtx = glowCanvas.getContext('2d');
      if (gCtx) {
        const grad = gCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
        grad.addColorStop(0, 'rgba(244, 236, 226, 1)');
        grad.addColorStop(0.35, 'rgba(217, 184, 146, 0.4)');
        grad.addColorStop(1, 'rgba(18, 15, 11, 0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 256, 256);
      }
      glowTex = new THREE.CanvasTexture(glowCanvas);
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      glowSprite = new THREE.Sprite(spriteMat);
      glowSprite.scale.set(2.4, 2.4, 1);
      glowSprite.position.set(0, 0, 1);
      scene.add(glowSprite);
    }

    let composer: EffectComposer | null = null;
    let grainPass: ShaderPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(dpr);
      composer.setSize(window.innerWidth, window.innerHeight);
      composer.addPass(new RenderPass(scene, camera));
      grainPass = new ShaderPass(GRAIN_SHADER);
      grainPass.uniforms.uResolution.value.set(
        window.innerWidth * dpr,
        window.innerHeight * dpr
      );
      grainPass.uniforms.uSize.value = getGrainSize(window.innerWidth);
      grainPass.uniforms.uDpr.value = dpr;
      composer.addPass(grainPass);
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-0.85, -0.45);
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1);
    const hitPoint = new THREE.Vector3();
    let overInteractive = false;

    const onMouseMove = (e: MouseEvent) => {
      pointerNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerNdc.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      const target = (e.target as HTMLElement | null)?.closest?.('[data-cursor]');
      overInteractive = Boolean(target);
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, textarea, label')) return;
      stateRef.current.pulseTarget = 1;
    };

    const onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer && grainPass) {
        composer.setSize(w, h);
        grainPass.uniforms.uResolution.value.set(w * dpr, h * dpr);
        grainPass.uniforms.uSize.value = getGrainSize(w);
      }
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
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('resize', onResize);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentProgress = 0;
    let currentCamZ = stateRef.current.reduceMotion ? 12 : 42;
    let glowScale = 1;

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
      if (contextLost) {
        frameId = window.requestAnimationFrame(tick);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const {
        clarity: cVal,
        isSecretChannel: sec,
        reduceMotion: rm,
        shapeOverride: override,
      } = stateRef.current;

      if (!rm) {
        elapsed += dt;
      }

      sharedUniforms.uIntro.value +=
        (1 - sharedUniforms.uIntro.value) * (rm ? 1 : 1 - Math.exp(-2.8 * dt));
      currentCamZ += (12 - currentCamZ) * (rm ? 1 : 1 - Math.exp(-2.8 * dt));

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollRatio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const desiredProgress = override !== null ? override : scrollRatio;
      currentProgress += (desiredProgress - currentProgress) * (rm ? 1 : 1 - Math.exp(-5.5 * dt));

      sharedUniforms.uProgress.value = currentProgress;
      sharedUniforms.uTime.value = elapsed;
      sharedUniforms.uClarity.value += (cVal - sharedUniforms.uClarity.value) * 0.12;
      sharedUniforms.uSecret.value += ((sec ? 1 : 0) - sharedUniforms.uSecret.value) * 0.12;

      if (stateRef.current.pulseTarget > 0.001) {
        sharedUniforms.uPulse.value +=
          (stateRef.current.pulseTarget - sharedUniforms.uPulse.value) * 0.25;
        stateRef.current.pulseTarget *= 0.88;
      } else {
        sharedUniforms.uPulse.value *= 0.88;
      }

      // Position stops designed so sculptures frame cleanly above hero / above receiver / right of guestbook
      const mobileMul = window.innerWidth <= 768 ? 0.55 : 1;
      const p = currentProgress * 2;
      let targetX = 0;
      let targetY = 0;
      if (p <= 1) {
        const t = p * p * (3 - 2 * p);
        targetX = 0;
        targetY = THREE.MathUtils.lerp(2.15, 1.15, t) * mobileMul;
      } else {
        const t = (p - 1) * (p - 1) * (3 - 2 * (p - 1));
        targetX = THREE.MathUtils.lerp(0, 4.3, t) * mobileMul;
        targetY = THREE.MathUtils.lerp(1.15, 0.15, t) * mobileMul;
      }
      cloud.position.set(targetX, targetY, 0);

      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const fitScale = Math.min(0.76, aspect / 1.4, window.innerHeight / 860);
      const safeScale = Math.max(0.45, fitScale);
      cloud.scale.set(safeScale, safeScale, safeScale);

      if (!rm) {
        cloud.rotation.y = Math.sin(elapsed * 0.5) * 0.15;
        cloud.rotation.z = Math.sin(-elapsed * 0.5) * 0.15;
      } else {
        cloud.rotation.set(0, 0, 0);
      }

      dustPoints.rotation.x = scrollRatio * Math.PI * 2;
      dustPoints.rotation.y = scrollRatio * Math.PI * 2;

      const camTargetX = rm ? 0 : pointerNdc.x * 3.0;
      const camTargetY = rm ? 0 : pointerNdc.y * 2.2;
      camera.position.x += (camTargetX - camera.position.x) * (1 - Math.exp(-4 * dt));
      camera.position.y += (camTargetY - camera.position.y) * (1 - Math.exp(-4 * dt));
      camera.position.z = currentCamZ;
      camera.lookAt(0, 0, 0);

      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(hitPlane, hitPoint)) {
        const cursorLerp = 1 - Math.exp(-6 * dt);
        sharedUniforms.uCursor.value.x += (hitPoint.x - sharedUniforms.uCursor.value.x) * cursorLerp;
        sharedUniforms.uCursor.value.y += (hitPoint.y - sharedUniforms.uCursor.value.y) * cursorLerp;

        if (glowSprite) {
          const glowPosLerp = 1 - Math.exp(-6 * dt);
          glowSprite.position.x += (hitPoint.x - glowSprite.position.x) * glowPosLerp;
          glowSprite.position.y += (hitPoint.y - glowSprite.position.y) * glowPosLerp;
          const targetGlow = overInteractive || rm ? 0 : 1;
          glowScale += (targetGlow - glowScale) * (1 - Math.exp(-10 * dt));
          glowSprite.scale.set(2.4 * glowScale, 2.4 * glowScale, 1);
        }
      }

      if (composer && grainPass) {
        grainPass.uniforms.uIntro.value = sharedUniforms.uIntro.value;
        grainPass.uniforms.uTime.value = elapsed;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      geometry.dispose();
      material.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      glowTex?.dispose();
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
};
