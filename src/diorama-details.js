// The "final art" pass of the hero island: everything that does not exist in the blockout and grows in, in a wave that
// starts at the building, when the island comes to life. Repeated props use InstancedMesh (one draw call per kind) and
// instance matrices are only rewritten while the transition runs; per-frame work is limited to a handful of objects.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const GRASS = ["#4fbf86", "#3fa37a", "#62d197", "#2f8a5c"];
const FLOWERS = ["#ff8fc7", "#ffd75a", "#f4f1ff", "#b9a8ff", "#8ff3ff", "#ff9e6b"];
const LEAVES = ["#2f8a5c", "#3ba36c", "#4fbf86"];

/** Deterministic pseudo random (same layout on every visit). */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const backOut = (x) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

function signTexture(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 48;
  const g = canvas.getContext("2d");
  g.fillStyle = "#061015";
  g.fillRect(0, 0, 128, 48);
  g.strokeStyle = "#03d8ff";
  g.lineWidth = 4;
  g.strokeRect(3, 3, 122, 42);
  g.fillStyle = "#9ef0ff";
  g.font = "bold 30px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 64, 26);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Adds the detail layer to `group`. `layout` gives the island's surface height, the building position and the lamp.
 * Returns { apply(clock), animate(time, life), triangles, dispose() }.
 */
export function buildDetails(group, { top, bx, bz, lamp, tier, glowMap }) {
  const rand = rng(406);
  const kinds = [];
  const dummy = new Object3D();
  const tint = new Color();
  const origin = new Vector3(bx, 0, bz);
  const maxDistance = 2.2;

  /** Normalized delay from the distance to the building, so details spread outward like a wave. */
  const waveDelay = (x, z) => Math.min(new Vector3(x, 0, z).distanceTo(origin) / maxDistance, 1);

  /** One InstancedMesh for a kind of prop. Items: { x, y, z, rx, ry, rz, s, sx, sy, sz, color, delay }. */
  const kind = (geometry, items, { color = "#ffffff", emissive, emissiveIntensity = 0, flat = true, transparent = false, opacity = 1 } = {}) => {
    if (!items.length) return null;
    const material = new MeshStandardMaterial({
      color,
      flatShading: flat,
      roughness: 0.8,
      emissive: emissive ?? "#000000",
      emissiveIntensity: 0,
      transparent,
      opacity,
    });
    const mesh = new InstancedMesh(geometry, material, items.length);
    items.forEach((item, i) => {
      item.delay ??= waveDelay(item.x, item.z);
      if (item.color) mesh.setColorAt(i, tint.set(item.color));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = false;
    group.add(mesh);
    const entry = { mesh, items, emissiveIntensity, last: -1 };
    kinds.push(entry);
    return entry;
  };

  // ---- scatter on the island top, away from the building, pond, path and trees -------------------------------
  const trees = [
    [0.78, 0.42],
    [1.06, -0.32],
    [0.18, 0.98],
    [-1.05, 0.55],
    [-1.0, -0.72],
  ];
  const free = (x, z, margin = 0.08) => {
    const r = Math.hypot(x, z);
    if (r > 1.36) return false;
    if (x > bx - 0.47 - margin && x < bx + 0.47 + margin && z > bz - 0.4 - margin && z < bz + 0.42 + margin) return false;
    if (Math.hypot(x - 0.5, z + 0.62) < 0.4 + margin) return false;
    if (Math.hypot(x - 0.75, z + 1.0) < 0.12) return false; // stream
    if (x > bx - 0.05 && x < bx + 0.75 && z > bz + 0.35 && z < bz + 0.95 && Math.abs(z - bz - 0.48 - (x - bx - 0.12) * 0.8) < 0.12) return false;
    return trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > 0.14);
  };
  const scatter = (count, margin, make) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 40) {
      guard += 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 1.36;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (free(x, z, margin)) out.push(make(x, z));
    }
    return out;
  };

  // Grass tufts: three thin blades.
  const blade = (ox, oz, h, lean) => new ConeGeometry(0.018, h, 3).translate(0, h / 2, 0).rotateZ(lean).translate(ox, 0, oz);
  const tuft = mergeGeometries([blade(0, 0, 0.1, 0.1), blade(0.025, 0.01, 0.075, -0.3), blade(-0.02, 0.018, 0.085, 0.35)]);
  kind(
    tuft,
    scatter(tier.grass, 0.02, (x, z) => ({ x, y: top, z, ry: rand() * Math.PI, s: 0.8 + rand() * 0.6, color: pick(rand, GRASS) })),
  );

  // Flowers: stems and heads share the same positions.
  const flowerSpots = scatter(tier.flowers, 0.04, (x, z) => ({ x, z, s: 0.8 + rand() * 0.5, color: pick(rand, FLOWERS) }));
  kind(
    new CylinderGeometry(0.005, 0.006, 0.08, 3).translate(0, 0.04, 0),
    flowerSpots.map((f) => ({ x: f.x, y: top, z: f.z, s: f.s })),
    { color: "#2f8a5c" },
  );
  kind(
    new IcosahedronGeometry(0.024, 0).translate(0, 0.085, 0),
    flowerSpots.map((f) => ({ x: f.x, y: top, z: f.z, s: f.s, color: f.color })),
    { emissive: "#ffffff", emissiveIntensity: 0.12 },
  );

  // Bushes, mostly at the tree bases and along the building.
  const bushSpots = [
    [0.62, 0.55],
    [0.95, 0.32],
    [1.18, -0.18],
    [0.3, 1.05],
    [-0.88, 0.62],
    [-1.14, -0.55],
    [bx - 0.5, bz + 0.3],
    [bx + 0.5, bz - 0.3],
    [bx - 0.48, bz - 0.25],
    [0.85, -0.42],
    [-0.4, 0.95],
    [-0.65, 0.78],
  ];
  kind(
    new IcosahedronGeometry(0.1, 0).scale(1, 0.75, 1).translate(0, 0.05, 0),
    bushSpots.map(([x, z]) => ({ x, y: top, z, ry: rand() * 3, s: 0.7 + rand() * 0.6, color: pick(rand, LEAVES) })),
  );

  // Glowing fantasy mushrooms near the trees.
  const mushSpots = [
    [0.92, 0.58],
    [0.66, 0.3],
    [-0.92, 0.42],
    [-0.86, -0.8],
    [0.32, 0.86],
    [1.18, -0.42],
  ];
  kind(
    new CylinderGeometry(0.012, 0.016, 0.05, 5).translate(0, 0.025, 0),
    mushSpots.map(([x, z]) => ({ x, y: top, z, s: 0.9 + rand() * 0.6 })),
    { color: "#f1e9dc" },
  );
  kind(
    new ConeGeometry(0.04, 0.035, 6).translate(0, 0.065, 0),
    mushSpots.map(([x, z], i) => ({ x, y: top, z, s: 0.9 + rand() * 0.6, color: i % 2 ? "#ff5a8a" : "#b07bff" })),
    { emissive: "#ff4f9a", emissiveIntensity: 0.55 },
  );

  // Wooden fence along the back edge: posts and rails.
  const posts = [];
  const rails = [];
  const fenceR = 1.4;
  for (let i = 0; i <= 8; i += 1) {
    const a = MathUtils.degToRad(150 + i * 13);
    posts.push({ x: Math.cos(a) * fenceR, y: top, z: Math.sin(a) * fenceR });
    if (i > 0) {
      const p = posts[i - 1];
      const q = posts[i];
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      const ry = -Math.atan2(q.z - p.z, q.x - p.x);
      rails.push({ x: (p.x + q.x) / 2, y: top + 0.06, z: (p.z + q.z) / 2, ry, sx: len, sy: 1, sz: 1 });
      rails.push({ x: (p.x + q.x) / 2, y: top + 0.1, z: (p.z + q.z) / 2, ry, sx: len, sy: 1, sz: 1 });
    }
  }
  kind(new BoxGeometry(0.025, 0.13, 0.025).translate(0, 0.065, 0), posts, { color: "#8a5a3c" });
  kind(new BoxGeometry(1, 0.016, 0.012), rails, { color: "#a06c48" });

  // Bench by the pond.
  const bench = mergeGeometries([
    new BoxGeometry(0.22, 0.018, 0.07).translate(0, 0.06, 0),
    new BoxGeometry(0.22, 0.05, 0.012).translate(0, 0.095, -0.032),
    new BoxGeometry(0.014, 0.06, 0.06).translate(-0.09, 0.03, 0),
    new BoxGeometry(0.014, 0.06, 0.06).translate(0.09, 0.03, 0),
  ]);
  kind(bench, [{ x: 0.12, y: top, z: -0.72, ry: 1.2 }], { color: "#a06c48" });

  // ---- the building gets its final art ------------------------------------------------------------------------
  const front = bz + 0.31;
  const side = bx + 0.39;
  const floors = [0.48, 0.78, 1.08].map((y) => top + y);

  const balcony = mergeGeometries(
    floors.slice(0, 2).flatMap((y) => [
      new BoxGeometry(0.24, 0.02, 0.1).translate(bx + 0.18, y - 0.11, front + 0.05),
      new BoxGeometry(0.24, 0.06, 0.008).translate(bx + 0.18, y - 0.07, front + 0.098),
      new BoxGeometry(0.008, 0.06, 0.1).translate(bx + 0.06, y - 0.07, front + 0.05),
      new BoxGeometry(0.008, 0.06, 0.1).translate(bx + 0.3, y - 0.07, front + 0.05),
    ]),
  ).translate(-bx, -top, -front);
  kind(balcony, [{ x: bx, y: top, z: front, delay: 0.05 }], { color: "#e6dccd" });

  kind(
    new BoxGeometry(0.05, 0.08, 0.11).translate(0, 0.04, 0),
    floors.map((y, i) => ({ x: side + 0.03, y: y - 0.17, z: bz + (i % 2 ? -0.15 : 0.15), delay: 0.08 })),
    { color: "#b9c0c9" },
  );

  // Awning over the door and a small "406" sign.
  kind(new BoxGeometry(0.3, 0.02, 0.13).translate(0, 0, 0.065).rotateX(0.18), [{ x: bx, y: top + 0.335, z: front, delay: 0.06 }], {
    color: "#1fb5c9",
    emissive: "#03d8ff",
    emissiveIntensity: 0.25,
  });
  const signMap = signTexture("406");
  const sign = new Mesh(new PlaneGeometry(0.17, 0.064), new MeshBasicMaterial({ map: signMap, transparent: true, opacity: 0 }));
  sign.position.set(bx, top + 0.395, front + 0.004);
  group.add(sign);

  // Ivy climbing the front left corner.
  const ivy = [];
  for (let i = 0; i < 34; i += 1) {
    const h = Math.pow(rand(), 0.8) * 1.05;
    const spread = 0.16 * (1 - h / 1.2);
    ivy.push({
      x: bx - 0.39 + rand() * spread,
      y: top + 0.02 + h,
      z: front + 0.012,
      rz: rand() * 3,
      s: 0.7 + rand() * 0.6,
      color: pick(rand, LEAVES),
      delay: 0.1 + h * 0.2,
    });
    ivy.push({
      x: bx - 0.402,
      y: top + 0.02 + h * 0.9,
      z: front - rand() * spread,
      ry: Math.PI / 2,
      rz: rand() * 3,
      s: 0.7 + rand() * 0.6,
      color: pick(rand, LEAVES),
      delay: 0.1 + h * 0.2,
    });
  }
  kind(new OctahedronGeometry(0.032, 0).scale(1, 0.8, 0.25), ivy);

  // Rooftop: antenna with a blinking light, solar panel and a planter.
  const roofY = top + 1.32;
  kind(new CylinderGeometry(0.006, 0.01, 0.32, 4).translate(0, 0.16, 0), [{ x: bx - 0.27, y: roofY, z: bz + 0.18, delay: 0.12 }], { color: "#a3abb8" });
  const beacon = new Mesh(new OctahedronGeometry(0.018, 0), new MeshBasicMaterial({ color: "#ff4d5e", transparent: true, opacity: 0 }));
  beacon.position.set(bx - 0.27, roofY + 0.33, bz + 0.18);
  group.add(beacon);
  const beaconGlow = new Sprite(new SpriteMaterial({ map: glowMap, color: "#ff4d5e", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  beaconGlow.position.copy(beacon.position);
  beaconGlow.scale.setScalar(0.2);
  group.add(beaconGlow);
  kind(new BoxGeometry(0.26, 0.012, 0.16).rotateX(-0.5).translate(0, 0.06, 0), [{ x: bx + 0.12, y: roofY, z: bz + 0.12, delay: 0.12 }], {
    color: "#23365c",
    emissive: "#2a5bd7",
    emissiveIntensity: 0.25,
  });
  kind(
    mergeGeometries([new BoxGeometry(0.3, 0.05, 0.08).translate(0, 0.025, 0)]),
    [{ x: bx - 0.1, y: roofY, z: bz - 0.24, delay: 0.12 }],
    { color: "#7a5540" },
  );
  kind(
    new IcosahedronGeometry(0.05, 0).translate(0, 0.07, 0),
    [-0.1, 0, 0.1].map((dx) => ({ x: bx - 0.1 + dx, y: roofY, z: bz - 0.24, s: 0.9 + rand() * 0.4, color: pick(rand, LEAVES), delay: 0.14 })),
  );

  // Festoon lights from the street lamp to the building.
  const wireFrom = new Vector3(lamp.x, lamp.y + 0.02, lamp.z);
  const wireTo = new Vector3(side - 0.02, top + 0.98, front - 0.02);
  const wirePoints = [];
  const bulbs = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const p = new Vector3().lerpVectors(wireFrom, wireTo, t);
    p.y -= Math.sin(t * Math.PI) * 0.12;
    wirePoints.push(p);
    if (i % 2 === 1) bulbs.push({ x: p.x, y: p.y - 0.012, z: p.z, color: ["#ffcf5a", "#03d8ff", "#ff8fc7", "#b9a8ff"][(i >> 1) % 4], delay: 0.15 + t * 0.2 });
  }
  const wire = new Line(new BufferGeometry().setFromPoints(wirePoints), new LineBasicMaterial({ color: "#1c222b", transparent: true, opacity: 0 }));
  group.add(wire);
  const bulbKind = kind(new OctahedronGeometry(0.016, 0), bulbs, { emissive: "#ffffff", emissiveIntensity: 1.4 });

  // ---- water: a stream from the pond and a waterfall off the edge ---------------------------------------------
  const theta = Math.atan2(-0.62, 0.5);
  const dir = new Vector3(Math.cos(theta), 0, Math.sin(theta));
  const start = new Vector3(0.5, 0, -0.62).addScaledVector(dir, 0.28);
  const edge = dir.clone().multiplyScalar(1.5);
  const streamLength = start.distanceTo(edge);
  const water = { color: "#3fe0ff", emissive: "#03a9c9", emissiveIntensity: 0.7, transparent: true, opacity: 0.9 };
  kind(
    new BoxGeometry(1, 0.012, 0.1).translate(0.5, 0, 0),
    [{ x: start.x, y: top + 0.006, z: start.z, ry: -theta, sx: streamLength, sy: 1, sz: 1, delay: 0.55 }],
    water,
  );
  const fallHeight = 1.15;
  const fallAt = dir.clone().multiplyScalar(1.53);
  kind(
    new BoxGeometry(0.1, fallHeight, 0.02).translate(0, -fallHeight / 2, 0),
    [{ x: fallAt.x, y: top + 0.01, z: fallAt.z, ry: Math.PI / 2 - theta, delay: 0.62 }],
    { ...water, opacity: 0.75 },
  );
  const dropCount = tier.drops;
  const dropBase = new Float32Array(dropCount * 3);
  for (let i = 0; i < dropCount; i += 1) {
    const spread = (rand() - 0.5) * 0.16;
    dropBase[i * 3] = fallAt.x + dir.x * 0.03 + -dir.z * spread;
    dropBase[i * 3 + 1] = rand();
    dropBase[i * 3 + 2] = fallAt.z + dir.z * 0.03 + dir.x * spread;
  }
  const dropGeometry = new BufferGeometry();
  dropGeometry.setAttribute("position", new BufferAttribute(new Float32Array(dropCount * 3), 3));
  const drops = new Points(
    dropGeometry,
    new PointsMaterial({ map: glowMap, color: "#9ef0ff", size: 0.05, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
  );
  group.add(drops);
  const mist = new Sprite(new SpriteMaterial({ map: glowMap, color: "#7fe9ff", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  mist.position.set(fallAt.x, top - fallHeight - 0.02, fallAt.z);
  mist.scale.set(0.5, 0.3, 1);
  group.add(mist);

  // ---- under the island: hanging roots and violet crystals ----------------------------------------------------
  const roots = [];
  for (let i = 0; i < 16; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.3 + rand() * 0.1;
    roots.push({ x: Math.cos(a) * r, y: top - 0.4, z: Math.sin(a) * r, rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25, s: 0.6 + rand() * 0.8, color: rand() > 0.5 ? "#2f6b4c" : "#5a3d2e", delay: 0.7 + rand() * 0.3 });
  }
  kind(new ConeGeometry(0.018, 0.3, 4).rotateX(Math.PI).translate(0, -0.15, 0), roots);
  // Cone under the island: radius 1.35 at y = top - 0.415, tip at y = top - 1.865. Crystals sit on its surface.
  const coneRadius = (y) => 1.35 * ((y - (top - 1.865)) / 1.45);
  const crystals = [0.4, 2.3, 4.4, 5.5].map((a, i) => ({
    x: Math.cos(a) * (coneRadius(-0.95 - (i % 2) * 0.18) + 0.02),
    y: -0.95 - (i % 2) * 0.18,
    z: Math.sin(a) * (coneRadius(-0.95 - (i % 2) * 0.18) + 0.02),
    rx: Math.sin(a) * 0.5,
    rz: -Math.cos(a) * 0.5,
    s: 0.8 + (i % 3) * 0.25,
    delay: 0.75,
  }));
  kind(new OctahedronGeometry(0.07, 0).scale(1, 2.2, 1).translate(0, -0.12, 0), crystals, {
    color: "#7d6bff",
    emissive: "#5b3dff",
    emissiveIntensity: 0.9,
  });
  const crystalGlow = new Sprite(new SpriteMaterial({ map: glowMap, color: "#8b7bff", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  crystalGlow.position.set(0, -1.15, 0);
  crystalGlow.scale.setScalar(1.6);
  group.add(crystalGlow);

  // ---- sky: soft clouds and a few birds circling --------------------------------------------------------------
  const cloudGeometry = mergeGeometries([
    new IcosahedronGeometry(0.2, 1).translate(0, 0, 0),
    new IcosahedronGeometry(0.15, 1).translate(0.2, -0.03, 0.02),
    new IcosahedronGeometry(0.14, 1).translate(-0.2, -0.04, -0.02),
    new IcosahedronGeometry(0.11, 1).translate(0.06, 0.1, 0.05),
  ]).scale(1, 0.7, 0.8);
  const clouds = kind(
    cloudGeometry,
    [
      { x: 1.55, y: 1.25, z: -0.5, s: 0.9, delay: 0.8 },
      { x: -1.5, y: 1.45, z: 0.3, s: 0.75, delay: 0.85 },
      { x: 0.2, y: 1.55, z: -1.5, s: 1, delay: 0.9 },
    ],
    { color: "#f2f6ff", emissive: "#c9d8ff", emissiveIntensity: 0.25, flat: false, transparent: true, opacity: 0.92 },
  );
  const birdWing = new BufferGeometry();
  birdWing.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, -0.025, 0, 0, 0.025, 0.11, 0.01, 0]), 3));
  birdWing.computeVertexNormals();
  const birdMaterial = new MeshBasicMaterial({ color: "#1d2333", side: DoubleSide, transparent: true, opacity: 0 });
  const birds = [0, 1, 2].map((i) => {
    const bird = new Group();
    const left = new Mesh(birdWing, birdMaterial);
    const right = new Mesh(birdWing, birdMaterial);
    right.scale.x = -1;
    bird.add(left, right);
    bird.userData = { left, right, phase: i * 2.1, radius: 1.45 + i * 0.2, height: 1.3 + i * 0.14 };
    group.add(bird);
    return bird;
  });

  // ---- updates ------------------------------------------------------------------------------------------------
  function apply(clock) {
    for (const entry of kinds) {
      let any = false;
      entry.items.forEach((item, i) => {
        const p = MathUtils.clamp((clock - 0.3 - item.delay * 0.45) / 0.25, 0, 1);
        const k = p <= 0 ? 0 : backOut(p);
        if (k > 0) any = true;
        const s = (item.s ?? 1) * Math.max(k, 0.0001);
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
        dummy.scale.set((item.sx ?? 1) * s, (item.sy ?? 1) * s, (item.sz ?? 1) * s);
        dummy.updateMatrix();
        entry.mesh.setMatrixAt(i, dummy.matrix);
      });
      entry.mesh.instanceMatrix.needsUpdate = true;
      entry.mesh.visible = any;
      entry.mesh.material.emissiveIntensity = entry.emissiveIntensity * MathUtils.clamp((clock - 0.5) / 0.5, 0, 1);
    }
    const late = MathUtils.clamp((clock - 0.55) / 0.45, 0, 1);
    sign.material.opacity = late;
    wire.material.opacity = late;
    birdMaterial.opacity = late;
    drops.material.opacity = late * 0.9;
    mist.material.opacity = late * 0.45;
    crystalGlow.material.opacity = late * 0.35;
    beacon.material.opacity = late;
    birds.forEach((bird) => (bird.visible = late > 0));
  }

  function animate(time, life) {
    if (life <= 0) return;
    birds.forEach((bird) => {
      const { left, right, phase, radius, height } = bird.userData;
      const a = time * 0.45 + phase;
      bird.position.set(Math.cos(a) * radius, height + Math.sin(time * 1.3 + phase) * 0.08, Math.sin(a) * radius);
      bird.rotation.y = -a;
      const flap = Math.sin(time * 9 + phase) * 0.55;
      left.rotation.x = flap;
      right.rotation.x = flap;
    });
    if (clouds) clouds.mesh.rotation.y = time * 0.03;
    const pos = dropGeometry.attributes.position;
    for (let i = 0; i < dropCount; i += 1) {
      const t = (dropBase[i * 3 + 1] + time * 0.55) % 1;
      pos.array[i * 3] = dropBase[i * 3];
      pos.array[i * 3 + 1] = top - t * fallHeight;
      pos.array[i * 3 + 2] = dropBase[i * 3 + 2];
    }
    pos.needsUpdate = true;
    const blink = Math.sin(time * 4) > 0.2 ? 1 : 0.15;
    beaconGlow.material.opacity = life * blink * 0.9;
    beacon.material.opacity = life * (0.4 + blink * 0.6);
    if (bulbKind) bulbKind.mesh.material.emissiveIntensity = bulbKind.emissiveIntensity * life * (0.85 + Math.sin(time * 2.4) * 0.15);
    mist.scale.set(0.5 + Math.sin(time * 2) * 0.04, 0.3, 1);
  }

  const triangles = kinds.reduce((sum, { mesh, items }) => {
    const g = mesh.geometry;
    return sum + ((g.index ? g.index.count : g.attributes.position.count) / 3) * items.length;
  }, 0);

  return {
    apply,
    animate,
    triangles: Math.round(triangles + 2 * 2 * birds.length + 2),
    dispose() {
      signMap.dispose();
      birdWing.dispose();
    },
  };
}
