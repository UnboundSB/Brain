# WebGL / Three.js / R3F recipes

## 0. Capability + reduced-motion gate

```js
export function webglAllowed({ allowReduced = false } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !allowReduced) return false;
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
```
Static 3D (one frame) is fine under reduced motion; just don't loop animation or react to scroll.

## 1. Renderer & full-screen shader plane

```js
import * as THREE from 'three';
const canvas = document.querySelector('#hero-gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) } };
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, /* shaders */ depthTest: false, depthWrite: false }));
scene.add(mesh);
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
}
new ResizeObserver(resize).observe(canvas); resize();
// pointer in 0..1, smoothed
const target = new THREE.Vector2(0.5, 0.5);
addEventListener('pointermove', (e) => { target.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight); }, { passive: true });
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (!visible || document.hidden) return;
  uniforms.uTime.value += Math.min(clock.getDelta(), 0.05); // clamp delta after tab switch
  uniforms.uMouse.value.lerp(target, 0.04);
  renderer.render(scene, camera);
});
```
Set `renderer.outputColorSpace = THREE.SRGBColorSpace` (default in recent Three) when rendering PBR scenes. For full-screen shaders, colors are written directly; tune by eye.

### Noise helpers (GLSL)
```glsl
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = rot * p * 2.0 + 13.7; a *= 0.5; }
  return v;
}
```
- `sin`-based hashes are fine visually but can band on some GPUs; use the `hash21` variant or a texture for critical gradients.
- Use `#define` quality constants or compile-time permutations to lower fbm octaves on mobile.

### Noise-based hero variants
- **Aurora ribbons:** compute `n = fbm(vec2(uv.x * 2.0 + t, uv.y * 3.0))`; color via `smoothstep(0.35, 0.85, n + uv.y * 0.5)` and blend three theme colors; mask to the top 60% for horizon effect.
- **Flowing mesh gradient:** 3–4 moving radial blobs with `smoothstep`; blend colors in linear space; add grain.
- **Liquid chrome:** distort a sampled gradient/env map uv with fbm; add fresnel-like bright edges; use as text backdrop.
- **Dither/grain:** add `(hash21(gl_FragCoord.xy) - 0.5) * 0.04`; works in sRGB output, adjust to taste.

## 2. Particle points with shader twinkle

```js
const N = 1800;
const pos = new Float32Array(N * 3);
const seed = new Float32Array(N);
for (let i = 0; i < N; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 12;
  pos[i * 3 + 1] = (Math.random() - 0.5) * 7;
  pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
  seed[i] = Math.random();
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uSize: { value: 14 * renderer.getPixelRatio() }, uMouse: { value: new THREE.Vector2(0, 0) } },
  vertexShader: /* glsl */`
    uniform float uTime; uniform float uSize; uniform vec2 uMouse; attribute float aSeed; varying float vTw;
    void main() {
      vec3 p = position;
      p.y += sin(uTime * (0.3 + aSeed * 0.5) + aSeed * 40.0) * 0.35;
      p.x += cos(uTime * 0.2 + aSeed * 20.0) * 0.25;
      vec2 d = p.xy - uMouse; float rep = smoothstep(1.6, 0.0, length(d));
      p.xy += normalize(d + 0.0001) * rep * 0.5; // gentle push away from cursor
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * (0.5 + aSeed) / -mv.z;
      vTw = 0.55 + 0.45 * sin(uTime * 1.7 + aSeed * 60.0);
    }`,
  fragmentShader: /* glsl */`
    varying float vTw;
    void main() {
      vec2 c = gl_PointCoord - 0.5; float d = length(c);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(0.75, 0.9, 1.0), a * a * vTw);
    }`,
});
scene.add(new THREE.Points(geo, mat));
```
- Keep particles in camera view (don't simulate millions offscreen). For 50k+ perspective dust, render at half resolution or fake with a parallax CSS layer.
- Mouse world position conversion: unproject pointer via raycaster onto a plane at z=0, or just scale to camera-visible coords for a rough interaction.

## 3. Image hover distortion (Three plane synced to DOM)

```js
// DOM: <div class="gl-media"><img src="..." alt="..."></div>
// CSS: .gl-media { position: relative; overflow: hidden; aspect-ratio: 4/3; } .gl-media img { width: 100%; height: 100%; object-fit: cover; }
// When WebGL is active add .has-gl to container and set img { opacity: 0 } (keeps layout, alt and fallback if init fails).
import * as THREE from 'three';
const container = document.querySelector('.gl-media');
const img = container.querySelector('img');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
container.appendChild(renderer.domElement);
Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1); // y flipped in shader below or camera top/bottom swapped
const tex = await new THREE.TextureLoader().loadAsync(img.currentSrc || img.src);
tex.colorSpace = THREE.SRGBColorSpace;
// cover-fit helper: uv = (uv - 0.5) * scale + 0.5
const imgAspect = tex.image.width / tex.image.height;
const uniforms = {
  uTex: { value: tex }, uTime: { value: 0 }, uHover: { value: 0 }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
  uPlaneAspect: { value: 1 }, uImgAspect: { value: imgAspect },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D uTex; uniform float uTime, uHover, uPlaneAspect, uImgAspect; uniform vec2 uMouse; varying vec2 vUv;
    vec2 coverUv(vec2 uv) {
      vec2 s = uPlaneAspect > uImgAspect ? vec2(1.0, uImgAspect / uPlaneAspect) : vec2(uPlaneAspect / uImgAspect, 1.0);
      return (uv - 0.5) * s + 0.5;
    }
    void main() {
      vec2 uv = vUv;
      vec2 m = vec2(uMouse.x, 1.0 - uMouse.y); // pointer in DOM coords (top-left origin) → GL uv
      vec2 d = uv - m; float dist = length(d);
      float strength = smoothstep(0.75, 0.0, dist) * uHover;
      vec2 dir = normalize(d + 0.0001);
      float wave = sin(dist * 38.0 - uTime * 5.0) * 0.012;
      uv += dir * wave * strength + d * strength * 0.08; // ripple + slight zoom-bulge
      vec2 cuv = coverUv(clamp(uv, 0.001, 0.999));
      float ca = 0.006 * strength;
      float r = texture2D(uTex, coverUv(clamp(uv + dir * ca, 0.001, 0.999))).r;
      float g = texture2D(uTex, cuv).g;
      float b = texture2D(uTex, coverUv(clamp(uv - dir * ca, 0.001, 0.999))).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
scene.add(quad);
function resize() {
  const w = container.clientWidth, h = container.clientHeight;
  renderer.setSize(w, h, false);
  uniforms.uPlaneAspect.value = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(container); resize();
const targetHover = { v: 0 };
container.addEventListener('pointerenter', () => { targetHover.v = 1; });
container.addEventListener('pointerleave', () => { targetHover.v = 0; });
container.addEventListener('pointermove', (e) => {
  const r = container.getBoundingClientRect();
  uniforms.uMouse.value.set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
});
renderer.setAnimationLoop(() => {
  uniforms.uTime.value += 0.016;
  uniforms.uHover.value += (targetHover.v - uniforms.uHover.value) * 0.08;
  renderer.render(scene, camera);
});
```
For a **more performant DOM-synced media layer** (many images), use OGL or Curtains which handle multiple planes in one context. Remember: skip all of this on touch (`pointer: coarse`) and reduced motion, and keep the `<img>` as the real content in DOM.

## 4. Scroll-linked camera / object timeline

```js
let target = 0, current = 0; // target set by ScrollTrigger
gsap.to({ p: 0 }, {
  p: 1, ease: 'none',
  scrollTrigger: { trigger: '.scene', start: 'top top', end: '+=300%', scrub: 1, pin: true, anticipatePin: 1, onUpdate: (self) => { target = self.progress; } },
});
function tick(dt) {
  current += (target - current) * Math.min(1, dt * 6); // frame-rate independent damping
  const p = current;
  camera.position.set(Math.sin(p * Math.PI * 0.8) * 1.2, 0.3 + p * 0.8, 6 - p * 2.6);
  camera.lookAt(0, 0, 0);
  // phases: reveal (0–.3), rotate (0.3–.7), explode/reassemble (0.7–1)
  model.rotation.y = THREE.MathUtils.lerp(-0.8, Math.PI * 0.55, THREE.MathUtils.smoothstep(p, 0.05, 0.7));
  renderer.render(scene, camera);
}
```
- Put the canvas inside a `position: sticky; top: 0; height: 100svh` wrapper inside the tall `.scene` section. Pinning the section with ScrollTrigger while the canvas is inside also works, but the CSS sticky approach is cheaper (no pin-spacer) and avoids transform-ancestor pitfalls.
- In R3F: `const scroll = useScroll(); useFrame((state, delta) => { const p = scroll.offset; camera.position.z = MathUtils.damp(camera.position.z, 6 - p * 2.6, 4, delta); ... })` inside `<ScrollControls pages={4}>`. With page scroll (Lenis/ScrollTrigger), set a shared `progress` ref from ScrollTrigger `onUpdate` and read it in `useFrame`.
- If using Lenis + ScrollTrigger + R3F: `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker.add(t => lenis.raf(t * 1000))`; keep R3F's own loop but read the ScrollTrigger-updated progress ref (don't run two competing scroll readers that fight — ScrollTrigger's update + R3F loop is fine).

## 5. Environment lighting & materials cheat sheet

| Look | Setup |
|---|---|
| Studio product (soft, neutral reflections) | `RoomEnvironment` via `PMREMGenerator.fromScene(env, 0.04)` → `scene.environment`; ACES tone mapping; add 1 directional key + low fill. |
| HDR cinematic | Load `.hdr` with `RGBELoader`, `pmrem.fromEquirectangular(hdr).texture`, `scene.environment = env; scene.background = env` (or blur as background), exposure 0.8–1.2. |
| Chrome / liquid metal | `MeshStandardMaterial({ metalness: 1, roughness: 0.05, envMapIntensity: 1.5 })`; environment needed. |
| Frosted glass | `MeshPhysicalMaterial({ transmission: 1, roughness: 0.15, thickness: 0.6, ior: 1.5, transparent: true })`, set `renderer.transmissionResolutionScale = 0.5` on mobile; or drei `MeshTransmissionMaterial`. |
| Glowing / neon | `MeshStandardMaterial({ emissive, emissiveIntensity })` + optional bloom, or unlit `MeshBasicMaterial`; prefers bloom pass for real glow. |
| Toon / stylized | `MeshToonMaterial` + gradient map (3-step DataTexture) + inverted-hull outline (backface scaled mesh). |
| Wireframe / blueprint | `MeshBasicMaterial({ wireframe: true })` or EdgesGeometry + LineSegments; pair with `site-themes` Blueprint. |
| Glass/holographic card | drei `MeshTransmissionMaterial` or layered transparent plane with fresnel gradient shader; keep it to one hero object. |

Lightformer (drei) example for shaped studio reflections:
```tsx
<Environment resolution={256} frames={1}>
  <Lightformer form="rect" intensity={4} position={[0, 3, 2]} scale={[6, 2, 1]} />
  <Lightformer form="ring" intensity={2} position={[-4, 1, -2]} scale={2} color="#a0c4ff" />
</Environment>
```

## 6. GLTF loading, optimizations, disposal

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const draco = new DRACOLoader(); draco.setDecoderPath('/draco/'); // copy from three/examples/jsm/libs/draco/ or use CDN gstatic
const ktx2 = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer);
const loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/models/hero.glb');
```
- CLI optimization: `npx gltf-transform optimize in.glb out.glb --texture-compress webp --compress draco` (or meshopt for faster decode); resize textures to 1024/2048; merge/instance repeated meshes; strip unneeded animations/cameras.
- Inspect: `gltf.scene.traverse(o => { if (o.isMesh) { console.log(o.name, o.geometry.attributes.position.count, o.material.name); } })`.
- Enable shadows selectively: `renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; light.castShadow = true; mesh.castShadow = mesh.receiveShadow = true;` with tight shadow camera bounds; or use drei `<ContactShadows>`/baked AO.
- Dispose on unmount:
  ```js
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) { for (const k in m) { const v = m[k]; if (v?.isTexture) v.dispose(); } m.dispose(); }
  });
  pmrem.dispose(); env?.dispose(); draco.dispose(); ktx2.dispose();
  renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
  ```
  In R3F, drei hooks auto-dispose on unmount for primitives you create, but **not** for loaded GLTF scenes reused via `useGLTF` cache — don't dispose cached assets manually unless you clear the cache (`useGLTF.clear(url)`).

## 7. R3F scroll + explode sketch

```tsx
import { Canvas, useFrame } from '@react-three/fiber';
import { ScrollControls, useScroll, useGLTF, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';

function Drone() {
  const { scene } = useGLTF('/models/drone.glb');
  const scroll = useScroll();
  const ref = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const center = new THREE.Box3().setFromObject(scene).getCenter(new THREE.Vector3());
    const list: { mesh: THREE.Mesh; origin: THREE.Vector3; dir: THREE.Vector3 }[] = [];
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      const c = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
      list.push({ mesh, origin: mesh.position.clone(), dir: c.sub(center).normalize() });
    });
    return list;
  }, [scene]);
  useFrame(() => {
    const p = THREE.MathUtils.smootherstep(scroll.offset, 0.15, 0.85); // explode after intro
    for (const part of parts) part.mesh.position.copy(part.origin).addScaledVector(part.dir, p * 1.8);
    if (ref.current) ref.current.rotation.y = scroll.offset * 0.8;
  });
  return <group ref={ref}><primitive object={scene} /></group>;
}

export function Scene() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6], fov: 35 }} style={{ position: 'sticky', top: 0, height: '100svh' }}>
      <Environment preset="city" />
      <ScrollControls pages={4} damping={0.25}>
        <Drone />
        {/* <Scroll html> ...DOM overlay... </Scroll> */}
      </ScrollControls>
    </Canvas>
  );
}
```
Note: `ScrollControls` creates its own scroll container inside the canvas; to sync with page scroll/Lenis instead, put the `<Canvas>` in a sticky wrapper and read a progress ref set by ScrollTrigger. Don't mix both approaches.

## 8. Fallback & poster pattern

```html
<div class="hero-3d" data-gl-src="/models/hero.glb">
  <img class="hero-3d__poster" src="/img/hero-poster.avif" alt="Aerodynamic drone with carbon frame" width="1600" height="1000" />
  <canvas class="hero-3d__canvas" aria-hidden="true"></canvas>
</div>
```
```css
.hero-3d { position: relative; aspect-ratio: 16/10; background: radial-gradient(...); overflow: hidden; }
.hero-3d__poster { width: 100%; height: 100%; object-fit: cover; display: block; transition: opacity .6s; }
.hero-3d__canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity .8s; pointer-events: none; }
.hero-3d.is-live .hero-3d__canvas { opacity: 1; }
.hero-3d.is-live .hero-3d__poster { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .hero-3d__canvas { display: none; } .hero-3d__poster { opacity: 1 !important; } }
```
Load the 3D module only when `webglAllowed()`, the container approaches the viewport (`IntersectionObserver`) and the device isn't a low-end phone (optional). On any init error, leave the poster in place. Add `.is-live` after the first rendered frame, not on module load.

## 9. Debug & performance tools

- Spector.js / RenderDoc for draw calls; `renderer.info.render` (calls, triangles, points) logged once after load — target < 100 draw calls, < 300k tris on desktop, < 100k on mobile.
- Chrome DevTools Performance: look for long frames during scroll scrub; reduce fill-rate (DPR, postprocessing, transparent overdraw) first, then geometry.
- `three-mesh-bvh` only if you need raycasting against dense meshes.
- Test with `prefers-reduced-motion` emulation and with WebGL disabled (`about:gpu` / launch flag or block via DevTools) to verify the poster path.
