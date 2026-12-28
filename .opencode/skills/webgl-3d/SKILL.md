---
name: WebGL & 3D for the Web
description: Build 3D and shader-driven website moments with Three.js, React Three Fiber (R3F), OGL, Curtains or PixiJS — shader hero backgrounds, aurora/gradient planes, particle fields, scroll-linked 3D scenes, orbiting or floating product renders, GLTF models with environment lighting, interactive tilt cards, hover image distortion, and exploded 3D views. Use when the user asks for WebGL, Three.js, React Three Fiber, shaders, 3D website, 3D product, particle background, or GPU effects.
triggers: [webgl, three.js, 3d website, shader, react three fiber, r3f, 3d product, particle background, gpu effects, ogl, three js]
license: MIT
metadata:
  tags: [frontend, webgl, threejs, react-three-fiber, shaders, 3d]
---

# WebGL & 3D for the Web

3D earns its ~150KB+ of JavaScript when it delivers something CSS cannot: a real product object, a shader atmosphere, 3D spatial storytelling, or tactile image distortion. One well-lit, well-timed 3D moment beats five mediocre ones. If a CSS gradient, SVG animation, or a pre-rendered video/image can do the job, use that instead.

## Tool selection

| Need | Pick | Why |
|---|---|---|
| Full control, any stack | **Three.js** (ES modules) | Largest ecosystem, GLTF, shaders, postprocessing |
| React app with 3D | **React Three Fiber** + `@react-three/drei` | Declarative scene graph, hooks, drei helpers (`Environment`, `useGLTF`, `ScrollControls`, `Float`, `MeshTransmissionMaterial`) |
| Tiny full-screen shader (no scene graph) | **OGL** (~25KB) or raw WebGL | Gradient planes, image distortion, simple particles |
| Image/video hover distortion on DOM | **Curtains.js** / PixiJS / OGL plane synced to element rects | Keeps DOM layout/accessibility, GPU effects on media |
| 2D sprites/particles/effects | **PixiJS** or Canvas 2D | Not 3D; smaller learning curve |
| Scroll choreography of DOM + 3D | GSAP ScrollTrigger driving uniforms/progress, or drei `ScrollControls` | Pin + scrub camera/parts over scroll |
| Rich 3D scenes with physics/VR | `@react-three/rapier`, `@react-three/xr` | Add only if needed |

Performance rule of thumb: a single shader plane or ≤ 50k particles is fine on phones; GLTF scenes with PBR + HDR environment need real optimization and a fallback.

## Three.js starter (vanilla, Vite or CDN modules)

```js
import * as THREE from 'three';

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 0, 6);

// Lighting: environment gives PBR materials something to reflect
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 5); scene.add(key);

const loader = new THREE.GLTFLoader(); // from 'three/addons/loaders/GLTFLoader.js'
// loader.load('/models/product.glb', (gltf) => { scene.add(gltf.scene); ... });

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

// Pause when offscreen or tab hidden; cap delta to avoid jumps after tab switch
let visible = true; const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (!visible || document.hidden) return;
  const t = clock.getElapsedTime();
  // update scene with t / delta
  renderer.render(scene, camera);
});
```

Prefer explicit `setAnimationLoop` (needed for WebXR, easy to stop) over rAF; stop it when the canvas is offscreen and off reduced-motion. More setup, materials, lighting and R3F patterns: [`references/webgl-recipes.md`](references/webgl-recipes.md).

## Recipes at a glance

### 1. Shader hero (gradient / aurora / grain) — full-screen triangle
A single plane (or full-screen triangle) with a fragment shader is the cheapest way to get an animated aurora/gradient/flowing-noise hero that runs at 60fps and works on mobile.

```js
// PlaneGeometry(2, 2) + OrthographicCamera(-1, 1, 1, -1, 0, 1)
const material = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse; varying vec2 vUv;
    // 2D simplex/value noise — use a compact hash+noise (see references/webgl-recipes.md#noise)
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.03 + 11.7; a *= 0.5; } return v; }
    void main(){
      vec2 uv = vUv; float aspect = uRes.x / uRes.y;
      vec2 p = vec2(uv.x * aspect, uv.y);
      float t = uTime * 0.06;
      float n1 = fbm(p * 1.6 + vec2(t, -t * 0.6) + uMouse * 0.35);
      float n2 = fbm(p * 2.1 + vec2(-t * 0.8, t * 0.5) + 4.2);
      vec3 col = mix(vec3(0.035, 0.045, 0.12), vec3(0.32, 0.18, 0.72), smoothstep(0.25, 0.85, n1 + n2 * 0.5));
      col = mix(col, vec3(0.1, 0.75, 0.78), smoothstep(0.55, 0.95, n2 - n1 * 0.3) * 0.75);
      col += vec3(0.9, 0.35, 0.7) * pow(smoothstep(0.6, 1.0, n1 * n2 * 1.8), 3.0) * 0.5;
      // vignette + grain
      float v = smoothstep(1.25, 0.35, length(uv - 0.5));
      col *= mix(0.55, 1.0, v);
      col += (hash(uv * uRes + fract(uTime) * 100.0) - 0.5) * 0.035;
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthWrite: false, depthTest: false,
});
```
- Keep a CSS gradient behind the canvas as the no-WebGL/reduced-motion fallback and while loading.
- Pause `uTime` advance on reduced motion (render one frame) and when offscreen/tab hidden.
- Grain + subtle motion makes even simple gradients feel premium; avoid rainbow colors — use 2–3 harmonious hues from the theme.
- DOM content on top needs a scrim or careful contrast (hero text over live shader).

### 2. Particle field (points)
- BufferGeometry with N positions + random attributes (size, phase, speed). `PointsMaterial` for simple dots (cheap) or `ShaderMaterial` for soft circles with twinkle/fog.
- Keep N ≤ 10k desktop, ≤ 3k mobile. Animate in the vertex shader using `uTime` (no CPU loop): `pos.y += sin(uTime + phase) * amp`. For mouse interaction, pass `uMouse` and displace points near it or parallax the whole field.
- Use `sizeAttenuation: true`, additive blending on dark themes; soft circle via `gl_PointCoord` distance in the fragment shader; discard outside radius instead of relying on alpha test.
- For connected "constellation" lines, cap particles low (≤ 150) — O(n²) pair checks are expensive.

### 3. Scroll-linked 3D
- **GSAP ScrollTrigger + Three.js:** create a ScrollTrigger with `scrub: true` whose `onUpdate(self)` writes `progress` to a variable; the render loop damps toward it (`current += (target - current) * 0.08` or `maath.damp`) and maps progress to camera position, model rotation, explode amount or shader uniform. Or animate a proxy `{ p: 0 }` with `onUpdate` updating a uniform. Keep all scroll → 3D state in plain variables; never call React `setState` per frame.
- **R3F + drei `ScrollControls` / `useScroll`:** `ScrollControls pages={4}` wraps `<Scroll html>` for DOM content or use `<Scroll>` + `useScroll()` inside a `useFrame` for 3D objects. Pin the canvas container in a sticky section and drive progress from page scroll (Lenis + ScrollTrigger works too — call `ScrollTrigger.update` as in `scroll-motion`).
- Pin canvas sections with `height: 300–400vh` wrapper + sticky 100svh canvas; avoid creating/destroying WebGL contexts per section (browsers cap ~16 contexts) — reuse one full-screen canvas where possible or destroy properly (`renderer.dispose()`, `forceContextLoss()`).
- Camera moves: dolly in (`camera.position.z`), orbit via small angle (`sin(progress * PI)`), target lookAt; map phases with `THREE.MathUtils.smoothstep(progress, a, b)`.

### 4. Product / GLTF model with studio lighting
```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // or new RGBELoader().load('/studio.hdr') + pmrem.fromEquirectangular()
scene.environment = env;
scene.environmentIntensity = 1.1;
const gltf = await new GLTFLoader().loadAsync('/models/shoe.glb');
const model = gltf.scene;
// normalize size + center
const box = new THREE.Box3().setFromObject(model);
const size = box.getSize(new THREE.Vector3()); const center = box.getCenter(new THREE.Vector3());
model.position.sub(center); // center at origin
const s = 2.2 / Math.max(size.x, size.y, size.z); model.scale.setScalar(s);
scene.add(model);
```
- Compress assets: Draco or Meshopt (`DRACOLoader`/`MeshoptDecoder`), KTX2/Basis textures (`KTX2Loader`), target < 2–4MB hero model and < 30k–60k tris mobile. gltf-transform CLI for compression + texture resize.
- Materials: for glass/holographic product use `MeshPhysicalMaterial` (`transmission`, `thickness`, `ior`, `roughness`, `clearcoat`) or drei `MeshTransmissionMaterial` — expensive; limit to one hero object. Chrome look = `metalness: 1, roughness: 0.05–0.2` + HDR environment (no lights needed for reflections).
- Shadows: contact shadow via baked texture or drei `<ContactShadows>` is cheaper than real-time shadow maps on large scenes. If using shadow maps: one shadow-casting light, 1024 map, tight frustum.
- Fallback: render a poster (screenshot) and use `<picture>`/`<img>` behind the canvas; swap in the canvas only when WebGL is available, motion is allowed, and the device passes a capability check (`renderer.capabilities`, mobile UA, `navigator.deviceMemory`).

### 5. Tilt / 3D cards & image distortion
- CSS 3D tilt (`site-interactions`) is enough for cards. Use WebGL for image hover distortion (RGB-shift, ripple, fish-eye, pixel stretch) via OGL/Curtains/Pixi or a Three plane synced to the element rect:
  ```js
  // Keep DOM <img> for layout/SEO/a11y (opacity: 0 while WebGL active) and overlay a WebGL plane at its rect
  const { left, top, width, height } = img.getBoundingClientRect();
  // uniforms: uMouse (0..1 in plane), uHover (damped 0..1), uTex
  ```
  Fragment distortion: offset `uv` by `(uMouse - 0.5) * uHover * 0.08 * falloff`, sample R/G/B at tiny offsets for hover chromatic aberration. Damp `uHover` in the render loop, reset on `pointerleave`.
- For image trails/galleries with 10+ images, use Curtains or a batched shader; per-image WebGL contexts are too heavy.

### 6. Exploded view & scroll-linked GLTF
See `explode-effects` (`references/recipes.md#5-exploding-a-gltf-model-threejs`): traverse meshes, store origin + direction, update positions from scroll progress. In R3F, do the same in `useMemo` + `useFrame` with refs; optionally highlight hovered parts via raycasting (`onPointerOver`).

### 7. Post-processing (use sparingly)
- Three: `EffectComposer` + `RenderPass` + `UnrealBloomPass` (glow) + `ShaderPass` (film grain/vignette) + `OutputPass`. Bloom is expensive on mobile — keep strength modest and disable on low-power devices.
- Prefer baking grain/vignette in CSS overlay or in your own final shader pass; each full-screen pass costs fill rate.
- R3F: `@react-three/postprocessing` (`<EffectComposer>`, `<Bloom>`, `<Noise>`, `<Vignette>`).

## R3F quick pattern

```tsx
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, ContactShadows, useGLTF } from '@react-three/drei';
import { useRef } from 'react';

function Product(props) {
  const { scene } = useGLTF('/models/product.glb');
  const ref = useRef();
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.25;
    // damp toward pointer: ref.current.rotation.x = MathUtils.damp(ref.current.rotation.x, state.pointer.y * 0.15, 4, delta);
  });
  return <primitive ref={ref} object={scene} {...props} />;
}

export default function Hero() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 5], fov: 35 }} gl={{ antialias: true, alpha: true }}>
      <Environment preset="studio" />
      <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.8}>
        <Product />
      </Float>
      <ContactShadows position={[0, -1.1, 0]} opacity={0.45} scale={8} blur={2.4} far={2} />
      {/* <OrbitControls enablePan={false} enableZoom={false} /> if interactive */}
    </Canvas>
  );
}
```
- `useGLTF.preload('/models/product.glb')`; wrap canvas in `<Suspense fallback={<Poster/>}>`; gate on `prefers-reduced-motion` (render static frame) and pause rendering offscreen (`frameloop="demand"` or `<AdaptiveDpr>` + visibility).
- Keep `Canvas` in a fixed-height/ratio wrapper (`aspect-ratio` or `h-[60svh]`) to avoid layout jump. `dpr={[1, 2]}` caps mobile GPU load. `gl={{ powerPreference: 'high-performance' }}`.
- R3F state: never call `setState` inside `useFrame`; mutate refs/uniforms. Use `zustand` or context for scene state only.
- drei helpers worth knowing: `Environment`, `Lightformer`, `ContactShadows`, `Float`, `PresentationControls`, `OrbitControls`, `ScrollControls`, `Html`, `Image` (transparent WebGL image with hover distortion!), `MeshTransmissionMaterial`, `Sparkles`, `Cloud`.

## Performance, fallback & accessibility checklist

- [ ] **Poster/fallback first:** CSS gradient, `<img>` or `<video>` poster visible before/without WebGL (SSR-safe); canvas fades in over it when the first frame renders. Check `WebGLRenderingContext` availability in try/catch.
- [ ] **Reduced motion:** render one static frame (or skip WebGL) when `prefers-reduced-motion: reduce`. Content and call-to-action remain fully usable.
- [ ] **DPR capped** at 2 (`Math.min(devicePixelRatio, 2)`); lower on mobile if needed. Resize via `ResizeObserver`, not window resize only.
- [ ] **Pause** rendering when the canvas is offscreen (`IntersectionObserver`) or `document.hidden`; stop the loop on unmount/navigation and dispose geometries/materials/textures/render targets.
- [ ] **Assets:** compressed GLTF (Draco/Meshopt), KTX2 textures, ≤ 2–4MB hero model, lazy dynamic import of three/R3F after first paint or on intersection; never block LCP on the 3D bundle.
- [ ] **One WebGL context per page** where possible; on navigation dispose (`renderer.dispose(); renderer.forceContextLoss?.()`); browsers cap active contexts (~8–16) and evict the oldest.
- [ ] **Mobile test:** check real device or throttled CPU; if fps drops below ~40, reduce particle count, skip postprocessing, lower DPR to 1–1.5, or replace with poster.
- [ ] **Accessible DOM:** canvas is decorative (`aria-hidden="true"` or `role="img"` + `aria-label` if it conveys info); equivalent info in HTML; interactive 3D has keyboard/DOM controls or is non-essential; no flashing > 3Hz; pointer interactions not required.
- [ ] **No layout shift:** canvas container has fixed height/aspect-ratio until ready.
- [ ] **Bundle:** import only what you use from `three` (tree-shaking works with ESM); check bundle analyzer; three core is ~150KB gzipped, R3F+drei adds more.

## Related skills

- `scroll-motion` — ScrollTrigger + Lenis, pinning, scroll progress driving 3D.
- `explode-effects` — exploded GLTF models and shatter shaders.
- `site-interactions` — CSS tilt cards, cursor, hover states.
- `site-themes` — Cyberpunk/Web3/Aurora palettes that suit shader work.
- `frontend-design` — performance budget and launch gates.
