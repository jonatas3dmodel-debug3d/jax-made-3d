// Hero 3D scene: a small low poly floating island that starts as a grey blockout and "comes to life" (color, light,
// fireflies) on click, the portfolio's tagline made interactive. Built in code with three.js and loaded lazily by
// App.jsx, so it never delays the first paint. It renders only while the canvas is on screen and the tab is visible.
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  EdgesGeometry,
  GridHelper,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildDetails } from "./diorama-details.js";

const BLOCKOUT = new Color("#5b6571");
const BLOCKOUT_DARK = new Color("#3c444e");
const EDGE = new Color("#03d8ff");
const TRANSITION_SECONDS = 2.4;
const AUTO_ROTATE = 0.16; // rad/s
const DRAG_SPEED = 0.008;
const CLICK_SLOP = 6; // px a pointer may move and still count as a click

/** Deterministic pseudo random, so the island has the same shape on every visit. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Moves every vertex a little (same offset for vertices that share a position, so faces stay closed). */
function jitter(geometry, amount, seed, { keepY = false } = {}) {
  const rand = rng(seed);
  const pos = geometry.attributes.position;
  const offsets = new Map();
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${pos.getX(i).toFixed(3)}|${pos.getY(i).toFixed(3)}|${pos.getZ(i).toFixed(3)}`;
    if (!offsets.has(key)) offsets.set(key, [(rand() - 0.5) * amount, keepY ? 0 : (rand() - 0.5) * amount, (rand() - 0.5) * amount]);
    const [dx, dy, dz] = offsets.get(key);
    pos.setXYZ(i, pos.getX(i) + dx, pos.getY(i) + dy, pos.getZ(i) + dz);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** Per-face brightness variation (vertex colors), so large flat surfaces read as hand-made low poly. */
function facet(geometry, seed, min = 0.8) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const rand = rng(seed);
  const count = flat.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const v = min + rand() * (1 - min);
    colors.fill(v, i * 3, i * 3 + 9);
  }
  flat.setAttribute("color", new BufferAttribute(colors, 3));
  return flat;
}

const at = (geometry, x, y, z, ry = 0) => {
  if (ry) geometry.rotateY(ry);
  return geometry.translate(x, y, z);
};

function glowTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Device tier: cheaper settings on phones, low core/memory machines and data saver. */
function pickTier() {
  const nav = navigator;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const weak = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 || nav.connection?.saveData;
  if (weak || (coarse && window.innerWidth < 900)) return { dpr: 1.25, antialias: false, fireflies: 26, grass: 60, flowers: 22, drops: 14 };
  return { dpr: 1.75, antialias: true, fireflies: 60, grass: 130, flowers: 44, drops: 26 };
}

/**
 * Builds the island. Every part has its final color and a delay (0..1) for the staggered "come to life" wave.
 * Returns { group, parts, extras } where parts carry their own material so colors can be blended per part.
 */
function buildIsland() {
  const group = new Group();
  const parts = [];
  const add = (source, final, delay, options = {}) => {
    const geometry = options.facet ? facet(source, options.facet) : source;
    const material = new MeshStandardMaterial({ color: BLOCKOUT.clone(), flatShading: true, roughness: 0.85, metalness: 0, vertexColors: Boolean(options.facet) });
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    const edges = new LineSegments(
      new EdgesGeometry(geometry, 28),
      new LineBasicMaterial({ color: EDGE, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    group.add(edges);
    parts.push({
      mesh,
      edges,
      delay,
      blockout: options.dark ? BLOCKOUT_DARK : BLOCKOUT,
      final: new Color(final),
      emissive: options.emissive ? new Color(options.emissive) : null,
      emissiveIntensity: options.emissiveIntensity ?? 1.6,
      pop: options.pop ?? 0.06,
    });
    return mesh;
  };

  const top = 0.14; // island surface height

  // Ground: grass cap, earth band and a rocky cone underneath.
  add(jitter(new CylinderGeometry(1.55, 1.5, 0.12, 9, 1), 0.08, 3, { keepY: true }).translate(0, top - 0.06, 0), "#46ad80", 0, { facet: 3 });
  add(jitter(new CylinderGeometry(1.5, 1.35, 0.3, 9, 1), 0.1, 4).translate(0, top - 0.27, 0), "#8a5f45", 0.05, { dark: true, facet: 4 });
  add(jitter(new ConeGeometry(1.35, 1.45, 9, 2), 0.18, 5).rotateX(Math.PI).translate(0, top - 1.14, 0), "#6d6580", 0.08, { dark: true, facet: 5 });

  // Block 406: the apartment block, its roof, water tank and door.
  const bx = -0.38;
  const bz = -0.2;
  add(at(new BoxGeometry(0.78, 1.25, 0.62), bx, top + 0.625, bz), "#c8b49c", 0.2, { pop: 0.08 });
  add(at(new BoxGeometry(0.86, 0.07, 0.7), bx, top + 1.285, bz), "#3a3f4b", 0.26);
  add(at(new CylinderGeometry(0.09, 0.09, 0.16, 7), bx + 0.2, top + 1.4, bz - 0.12), "#6e7787", 0.3);
  add(at(new BoxGeometry(0.18, 0.3, 0.03), bx, top + 0.15, bz + 0.315), "#4a2f24", 0.3);

  // Windows: three floors, two columns, front and side. Warm light with a few cyan ones.
  const warm = [];
  const cold = [];
  for (let floor = 0; floor < 3; floor += 1) {
    for (let col = 0; col < 2; col += 1) {
      const y = top + 0.48 + floor * 0.3;
      const front = new BoxGeometry(0.15, 0.16, 0.03).translate(bx - 0.18 + col * 0.36, y, bz + 0.315);
      const side = new BoxGeometry(0.03, 0.16, 0.13).translate(bx + 0.395, y, bz - 0.15 + col * 0.3);
      const back = new BoxGeometry(0.15, 0.16, 0.03).translate(bx - 0.18 + col * 0.36, y, bz - 0.315);
      const left = new BoxGeometry(0.03, 0.16, 0.13).translate(bx - 0.395, y, bz - 0.15 + col * 0.3);
      ((floor + col) % 3 === 1 ? cold : warm).push(front);
      (floor === 1 && col === 0 ? cold : warm).push(side);
      ((floor + col) % 2 === 0 ? warm : cold).push(back);
      if (floor > 0 || col > 0) (floor === 2 && col === 1 ? cold : warm).push(left);
    }
  }
  add(mergeGeometries(warm), "#ffd27a", 0.42, { emissive: "#ffb43d", emissiveIntensity: 2.2, pop: 0 });
  add(mergeGeometries(cold), "#9ef0ff", 0.46, { emissive: "#03d8ff", emissiveIntensity: 2.4, pop: 0 });

  // Trees: stacked cones on a trunk. One violet tree for the brand accent.
  const tree = (x, z, scale, color, seed, delay) => {
    const trunk = new CylinderGeometry(0.035 * scale, 0.055 * scale, 0.26 * scale, 5).translate(x, top + 0.13 * scale, z);
    const foliage = mergeGeometries([
      jitter(new ConeGeometry(0.3 * scale, 0.46 * scale, 6), 0.05 * scale, seed).translate(x, top + 0.42 * scale, z),
      jitter(new ConeGeometry(0.22 * scale, 0.38 * scale, 6), 0.04 * scale, seed + 1).translate(x, top + 0.68 * scale, z),
    ]);
    add(trunk, "#5a3d2e", delay, { dark: true });
    add(foliage, color, delay + 0.04, { pop: 0.12, facet: seed });
  };
  tree(0.78, 0.42, 1.1, "#2f8a5c", 11, 0.5);
  tree(1.06, -0.32, 0.85, "#3ba36c", 13, 0.56);
  tree(0.18, 0.98, 0.9, "#8b7bff", 17, 0.62);
  tree(-1.05, 0.55, 0.7, "#2f8a5c", 19, 0.66);
  tree(-1.0, -0.72, 0.95, "#3ba36c", 23, 0.7);

  // Pond, path stones, rocks and a street lamp.
  add(at(new CylinderGeometry(0.34, 0.34, 0.025, 8), 0.5, top + 0.005, -0.62), "#22c7e6", 0.72, { emissive: "#03a9c9", emissiveIntensity: 0.6, pop: 0 });
  const stones = [];
  for (let i = 0; i < 4; i += 1) {
    stones.push(new CylinderGeometry(0.075, 0.08, 0.02, 6).translate(bx + 0.12 + i * 0.16, top + 0.01, bz + 0.48 + i * 0.13));
  }
  add(mergeGeometries(stones), "#9aa0aa", 0.76, { pop: 0 });
  const rocks = [
    [-1.12, -0.15, 0.13, 31],
    [0.05, -1.15, 0.1, 37],
    [1.25, 0.35, 0.09, 41],
  ].map(([x, z, r, seed]) => jitter(new DodecahedronGeometry(r, 0), r * 0.35, seed).translate(x, top + r * 0.5, z));
  add(mergeGeometries(rocks), "#7b8191", 0.8);
  add(at(new CylinderGeometry(0.018, 0.026, 0.62, 5), 0.32, top + 0.31, 0.42), "#2a2f38", 0.82, { dark: true });
  add(at(new OctahedronGeometry(0.06, 0), 0.32, top + 0.66, 0.42), "#ffe39a", 0.86, { emissive: "#ffcf5a", emissiveIntensity: 3, pop: 0.3 });

  const triangles = parts.reduce((sum, part) => {
    const g = part.mesh.geometry;
    return sum + (g.index ? g.index.count : g.attributes.position.count) / 3;
  }, 0);

  return { group, parts, top, bx, bz, lampPosition: new Vector3(0.32, top + 0.66, 0.42), triangles: Math.round(triangles) };
}

/**
 * Mounts the scene on `canvas`. Returns a controller: setLife(bool), toggle(), dispose().
 * Options: reducedMotion, onLife(on, auto) (auto = the intro, not a click), onReady({ triangles }).
 */
export function mountDiorama(canvas, { reducedMotion = false, onLife, onReady } = {}) {
  const tier = pickTier();
  const renderer = new WebGLRenderer({ canvas, antialias: tier.antialias, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 1.55, 7.2);
  camera.lookAt(0, -0.12, 0);

  scene.add(new HemisphereLight("#a9e6ff", "#4a3a66", 1.35));
  const sun = new DirectionalLight("#fff1dd", 2.1);
  sun.position.set(3.5, 5, 2.5);
  scene.add(sun);
  const rim = new DirectionalLight("#8b7bff", 1.4);
  rim.position.set(-4, 2, -4);
  scene.add(rim);

  const pivot = new Group();
  pivot.rotation.set(0.08, -0.6, 0);
  scene.add(pivot);
  const island = buildIsland();
  pivot.add(island.group);

  const glowMap = glowTexture();
  const details = buildDetails(island.group, { top: island.top, bx: island.bx, bz: island.bz, lamp: island.lampPosition, tier, glowMap });

  // Lamp light and glow, both scaled by "life".
  const lamp = new PointLight("#ffcf5a", 0, 2.2, 2);
  lamp.position.copy(island.lampPosition);
  island.group.add(lamp);
  const lampGlow = new Sprite(new SpriteMaterial({ map: glowMap, color: "#ffcf5a", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  lampGlow.position.copy(island.lampPosition);
  lampGlow.scale.setScalar(0.32);
  island.group.add(lampGlow);

  // Fireflies around the island.
  const rand = rng(99);
  const count = tier.fireflies;
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 0.4 + rand() * 1.5;
    base[i * 3] = Math.cos(a) * r;
    base[i * 3 + 1] = 0.25 + rand() * 1.6;
    base[i * 3 + 2] = Math.sin(a) * r;
  }
  const fireflyGeometry = new BufferGeometry();
  fireflyGeometry.setAttribute("position", new BufferAttribute(base.slice(), 3));
  const fireflies = new Points(
    fireflyGeometry,
    new PointsMaterial({ map: glowMap, color: "#ffe7a3", size: 0.09, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
  );
  island.group.add(fireflies);

  // Small rocks orbiting under the island.
  const orbiters = new Group();
  [0, 2.1, 4.2].forEach((angle, i) => {
    const mesh = new Mesh(
      jitter(new IcosahedronGeometry(0.1 + i * 0.03, 0), 0.05, 50 + i),
      new MeshStandardMaterial({ color: "#4b4f5e", flatShading: true, roughness: 0.9 }),
    );
    mesh.position.set(Math.cos(angle) * 1.9, -0.9 - i * 0.2, Math.sin(angle) * 1.9);
    orbiters.add(mesh);
  });
  pivot.add(orbiters);

  // Level editor grid under the island, visible only in blockout.
  const grid = new GridHelper(7, 28, EDGE, EDGE);
  grid.material.transparent = true;
  grid.material.opacity = 0.18;
  grid.material.depthWrite = false;
  grid.position.y = -1.75;
  scene.add(grid);

  // --- state -------------------------------------------------------------------------------------
  let lifeTarget = 0;
  let lifeClock = 0; // 0..1 along the transition
  let disposed = false;
  let visible = true;
  let frame = 0;
  let last = performance.now();
  let elapsed = 0;
  let velocity = 0;
  let dragging = false;
  let touchedByUser = false;
  const pointer = { id: null, x: 0, y: 0, startX: 0, startY: 0 };

  const scratch = new Color();
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

  function applyLife() {
    for (const part of island.parts) {
      const k = ease(MathUtils.clamp((lifeClock - part.delay * 0.45) / 0.55, 0, 1));
      part.mesh.material.color.lerpColors(part.blockout, part.final, k);
      if (part.emissive) {
        part.mesh.material.emissive.copy(scratch.copy(part.emissive));
        part.mesh.material.emissiveIntensity = part.emissiveIntensity * k;
      }
      part.edges.material.opacity = 0.55 * (1 - k);
      part.edges.visible = k < 0.999;
      const pop = 1 + part.pop * Math.sin(k * Math.PI);
      part.mesh.scale.setScalar(pop);
      part.edges.scale.setScalar(pop);
    }
    details.apply(lifeClock);
    const life = ease(lifeClock);
    details.animate(elapsed, life);
    lamp.intensity = 1.5 * life;
    lampGlow.material.opacity = 0.6 * life;
    fireflies.material.opacity = life;
    grid.material.opacity = 0.18 * (1 - life);
    grid.visible = life < 0.999;
    renderer.toneMappingExposure = 0.95 + 0.15 * life;
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.dpr));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow boxes: back the camera off so the whole island stays in frame.
    camera.position.z = w / h < 1 ? 7.2 / Math.max(w / h, 0.62) : 7.2;
    camera.updateProjectionMatrix();
  }

  function render() {
    renderer.render(scene, camera);
  }

  const animating = () => !reducedMotion || dragging || Math.abs(velocity) > 0.0005 || lifeClock !== lifeTarget;

  function tick(now) {
    frame = 0;
    if (disposed || !visible) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;

    if (lifeClock !== lifeTarget) {
      const step = reducedMotion ? 1 : dt / TRANSITION_SECONDS;
      lifeClock = lifeTarget > lifeClock ? Math.min(lifeTarget, lifeClock + step) : Math.max(lifeTarget, lifeClock - step);
      applyLife();
    }

    if (!dragging) {
      pivot.rotation.y += velocity;
      velocity *= 0.94;
      if (!reducedMotion && Math.abs(velocity) < 0.002) pivot.rotation.y += AUTO_ROTATE * dt;
      pivot.rotation.x += (0.08 - pivot.rotation.x) * 0.05;
    }
    if (!reducedMotion) {
      pivot.position.y = Math.sin(elapsed * 0.9) * 0.06;
      orbiters.rotation.y = elapsed * 0.25;
      const pos = fireflyGeometry.attributes.position;
      if (fireflies.material.opacity > 0.01) {
        for (let i = 0; i < count; i += 1) {
          pos.array[i * 3] = base[i * 3] + Math.sin(elapsed * 0.7 + i) * 0.08;
          pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(elapsed * 1.1 + i * 1.7) * 0.1;
          pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(elapsed * 0.6 + i) * 0.08;
        }
        pos.needsUpdate = true;
      }
      lampGlow.scale.setScalar(0.3 + Math.sin(elapsed * 3) * 0.025);
      if (lifeClock > 0) details.animate(elapsed, ease(lifeClock));
    }
    render();
    if (animating()) frame = requestAnimationFrame(tick);
  }

  function wake() {
    if (disposed || !visible || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function setLife(on, { auto = false } = {}) {
    const next = on ? 1 : 0;
    if (next === lifeTarget) return;
    lifeTarget = next;
    onLife?.(Boolean(on), auto);
    wake();
  }

  // --- input: drag to rotate, click (tap) to toggle --------------------------------------------
  const onDown = (event) => {
    if (pointer.id !== null) return;
    pointer.id = event.pointerId;
    pointer.x = pointer.startX = event.clientX;
    pointer.y = pointer.startY = event.clientY;
    dragging = event.pointerType === "mouse"; // touch only rotates once it moves sideways (keeps page scroll)
    touchedByUser = true;
    velocity = 0;
    if (dragging) canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add("is-grabbing");
    wake();
  };
  const onMove = (event) => {
    if (event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!dragging && Math.abs(event.clientX - pointer.startX) > 8 && Math.abs(event.clientX - pointer.startX) > Math.abs(event.clientY - pointer.startY)) {
      dragging = true;
      canvas.setPointerCapture?.(event.pointerId);
    }
    if (!dragging) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    velocity = dx * DRAG_SPEED;
    pivot.rotation.y += velocity;
    pivot.rotation.x = MathUtils.clamp(pivot.rotation.x + dy * DRAG_SPEED * 0.6, -0.35, 0.5);
    wake();
  };
  const onUp = (event) => {
    if (event.pointerId !== pointer.id) return;
    const moved = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    pointer.id = null;
    dragging = false;
    canvas.classList.remove("is-grabbing");
    if (event.type === "pointerup" && moved < CLICK_SLOP) setLife(lifeTarget === 0);
    wake();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  // --- visibility -------------------------------------------------------------------------------
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && document.visibilityState === "visible";
    if (visible) wake();
  });
  io.observe(canvas);
  const onVisibility = () => {
    visible = document.visibilityState === "visible";
    if (visible) wake();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(() => {
    resize();
    render();
  });
  ro.observe(canvas);

  resize();
  applyLife();
  render();
  onReady?.({ blockout: island.triangles, alive: island.triangles + details.triangles });
  wake();

  // First visit: show the blockout for a moment, then bring the island to life on its own.
  const intro = window.setTimeout(() => {
    if (!touchedByUser) setLife(true, { auto: true });
  }, reducedMotion ? 600 : 1500);

  return {
    setLife,
    toggle: () => setLife(lifeTarget === 0),
    get life() {
      return lifeTarget === 1;
    },
    dispose() {
      disposed = true;
      window.clearTimeout(intro);
      if (frame) cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      scene.traverse((object) => {
        object.geometry?.dispose();
        const m = object.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((mat) => mat.dispose());
      });
      glowMap.dispose();
      details.dispose();
      renderer.dispose();
    },
  };
}
