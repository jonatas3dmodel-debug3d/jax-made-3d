// Interactive viewer for one sculpted creature (GLB, Draco geometry + WebP textures).
// Loaded only when the visitor asks for it, so the model costs nothing to anyone who doesn't open it.

import {
  ACESFilmicToneMapping,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Sphere,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_SIZE = 2; // longest side of the model after fitting, in scene units
const FOV = 32;
const FRAME_FILL = 0.9; // fraction of the bounding sphere kept in view at the start (the long model never fills it)
const MIN_ZOOM = 0.45; // closest zoom, relative to the start distance
const MAX_ZOOM = 1.8; // farthest zoom, relative to the start distance
const START_YAW = 0.62; // radians from the model's +Z (where the head points) toward +X
const START_HEIGHT = 0.36; // camera height as a fraction of the distance
const AUTO_ROTATE_SPEED = 0.9;
const ENV_INTENSITY = 0.42;

function shadowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(0,0,0,0.75)");
  g.addColorStop(0.55, "rgba(0,0,0,0.3)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Mounts the viewer on `canvas` and starts loading `url`.
 * Callbacks: onProgress(0..1), onReady({ triangles }), onError(error).
 * Returns { dispose }.
 */
export function mountCreature(canvas, { url, decoderPath, sizeHint = 0, reducedMotion = false, onProgress, onReady, onError }) {
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const renderer = new WebGLRenderer({ canvas, antialias: !weak, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, weak ? 1.25 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envMap = pmrem.fromScene(room, 0.04).texture;
  room.dispose?.();
  scene.environment = envMap;
  scene.environmentIntensity = ENV_INTENSITY;

  scene.add(new HemisphereLight(new Color("#b9e8ff"), new Color("#2a2140"), 0.55));
  const key = new DirectionalLight(new Color("#ffe6cc"), 2.2);
  key.position.set(3, 4, 3.5);
  const rim = new DirectionalLight(new Color("#7fd8ff"), 2.4);
  rim.position.set(-3.5, 2.5, -3);
  const fill = new DirectionalLight(new Color("#a99dff"), 0.7);
  fill.position.set(-3, 0.6, 2.5);
  scene.add(key, rim, fill);

  const shadowMap = shadowTexture();
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.85 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  scene.add(shadow);

  const camera = new PerspectiveCamera(FOV, 1, 0.05, 50);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.52; // a little below the horizon, never under the floor
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
  const stopAutoRotate = () => {
    controls.autoRotate = false;
  };
  controls.addEventListener("start", stopAutoRotate);

  let model = null;
  let disposed = false;
  let visible = true;
  let running = false;

  const render = () => renderer.render(scene, camera);
  const frame = () => {
    controls.update();
    render();
  };
  const sync = () => {
    const want = visible && !document.hidden && !disposed;
    if (want === running) return;
    running = want;
    renderer.setAnimationLoop(want ? frame : null);
  };
  // With reduced motion there is no auto-rotation: render only when the controls move.
  if (reducedMotion) controls.addEventListener("change", render);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!reducedMotion) sync();
  });
  io.observe(canvas);
  const onVisibility = () => !reducedMotion && sync();
  document.addEventListener("visibilitychange", onVisibility);

  const draco = new DRACOLoader();
  draco.setDecoderPath(decoderPath);
  draco.setDecoderConfig({ type: "wasm" });
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    url,
    (gltf) => {
      if (disposed) return disposeObject(gltf.scene);
      model = gltf.scene;
      // Fit: longest side = MODEL_SIZE, feet on y = 0, centered on x/z.
      const box = new Box3().setFromObject(model);
      const size = box.getSize(new Vector3());
      const scale = MODEL_SIZE / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(scale);
      box.setFromObject(model);
      const center = box.getCenter(new Vector3());
      model.position.set(-center.x, -box.min.y, -center.z);
      box.setFromObject(model);
      const fitted = box.getSize(new Vector3());
      shadow.scale.set(fitted.x * 1.6, fitted.z * 1.15, 1);
      shadow.position.y = 0.002;
      scene.add(model);

      let triangles = 0;
      model.traverse((object) => {
        if (!object.isMesh) return;
        const geometry = object.geometry;
        triangles += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
      });

      const target = new Vector3(0, fitted.y * 0.45, 0);
      controls.target.copy(target);
      resize();
      // Distance that keeps the bounding sphere in view for this frame's aspect (narrowest of the two FOVs).
      const radius = box.getBoundingSphere(new Sphere()).radius * FRAME_FILL;
      const vHalf = MathUtils.degToRad(FOV / 2);
      const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
      const distance = radius / Math.sin(Math.min(vHalf, hHalf));
      controls.minDistance = distance * MIN_ZOOM;
      controls.maxDistance = distance * MAX_ZOOM;
      camera.position.set(Math.sin(START_YAW), START_HEIGHT, Math.cos(START_YAW)).normalize().multiplyScalar(distance).add(target);
      controls.update();
      if (!reducedMotion) sync();
      else render();
      onReady?.({ triangles: Math.round(triangles) });
    },
    (event) => {
      const total = event.total || sizeHint;
      if (total) onProgress?.(Math.min(event.loaded / total, 1));
    },
    (error) => {
      if (!disposed) onError?.(error);
    },
  );

  function disposeObject(root) {
    root.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
        material.dispose();
      }
    });
  }

  return {
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      controls.removeEventListener("start", stopAutoRotate);
      controls.removeEventListener("change", render);
      controls.dispose();
      if (model) disposeObject(model);
      shadow.geometry.dispose();
      shadow.material.dispose();
      shadowMap.dispose();
      envMap.dispose();
      pmrem.dispose();
      draco.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
