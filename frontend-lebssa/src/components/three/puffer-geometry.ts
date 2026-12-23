import * as THREE from "three";
import {
  TAU,
  baffle,
  boxOnSurface,
  buildSurface,
  clamp01,
  lerp,
  orientOutward,
  ribbonGeometry,
  sampleSurface,
  smoothstep,
  superellipse,
  surfaceFrame,
} from "./procedural/surface";

/**
 * Géométrie procédurale de la doudoune matelassée (modèle `puffer`) :
 * torse, manches et capuche en boudins horizontaux, bandes côtelées,
 * fermeture zippée, poches, cordons et écusson de manche.
 *
 * Repère : base du vêtement à y = 0, hauteur 137 cm (mêmes dimensions que
 * l'ancienne veste GLB), face avant vers +z. Aucun fichier externe.
 */

/* ------------------------------------------------------------------ */
/* Torse                                                               */
/* ------------------------------------------------------------------ */

const TORSO = {
  yBottom: 0.075,
  yTop: 0.94,
  rx: 0.276,
  rz: 0.182,
  exponent: 2.55,
  channels: 6,
  ampX: 0.04,
  ampZ: 0.07,
} as const;

function torsoProfile(v: number): { x: number; z: number } {
  const hem = lerp(0.87, 1, smoothstep(0, 0.1, v));
  const chest = 1 + 0.03 * Math.sin(Math.PI * clamp01(v));
  // Épaules larges et cassées tardivement (gabarit boxy de doudoune).
  const shoulderX = smoothstep(0.9, 1, v);
  const shoulderZ = smoothstep(0.9, 1, v);
  return {
    x: hem * chest * (1 - 0.42 * Math.pow(shoulderX, 1.5)),
    z: hem * chest * (1 - 0.36 * Math.pow(shoulderZ, 1.5)),
  };
}

function torsoPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(TORSO.yBottom, TORSO.yTop, v);
  const profile = torsoProfile(v);
  const puff = baffle(v, TORSO.channels, 0.62);
  // Relief des poches, de part et d'autre de la fermeture, sur le bas avant.
  const pocket =
    0.024 *
    Math.exp(-Math.pow((y - 0.305) / 0.105, 2)) *
    Math.exp(-Math.pow((Math.abs(phi) - 0.6) / 0.22, 2));
  const rx = TORSO.rx * profile.x * (1 + TORSO.ampX * puff + pocket);
  const rz = TORSO.rz * profile.z * (1 + TORSO.ampZ * puff + pocket);
  const [x, z] = superellipse(phi, rx, rz, TORSO.exponent);
  target.set(x, y, z);
}

/* ------------------------------------------------------------------ */
/* Bandes côtelées (bas de veste et poignets)                          */
/* ------------------------------------------------------------------ */

const HEM = {
  yBottom: 0,
  yTop: 0.108,
  rxBottom: 0.226,
  rxTop: 0.246,
  rzBottom: 0.146,
  rzTop: 0.16,
  ribs: 56,
} as const;

function hemPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(HEM.yBottom, HEM.yTop, v);
  const tuck = smoothstep(0, 0.18, v);
  const roll = 1 + 0.025 * Math.sin(Math.PI * v);
  const rib = 1 + 0.03 * Math.pow(0.5 + 0.5 * Math.cos(phi * HEM.ribs), 1.4);
  const rx = lerp(HEM.rxBottom, HEM.rxTop, tuck) * rib * roll;
  const rz = lerp(HEM.rzBottom, HEM.rzTop, tuck) * rib * roll;
  const [x, z] = superellipse(phi, rx, rz, 2.35);
  target.set(x, y, z);
}

/* ------------------------------------------------------------------ */
/* Manches                                                             */
/* ------------------------------------------------------------------ */

const SLEEVE = {
  yBottom: 0.158,
  yTop: 0.885,
  xBottom: 0.335,
  xTop: 0.278,
  rBottom: 0.086,
  rMid: 0.098,
  rTop: 0.096,
  channels: 5,
  amp: 0.065,
} as const;

function sleeveCenterX(side: number, v: number): number {
  return side * lerp(SLEEVE.xBottom, SLEEVE.xTop, v);
}

function sleeveRadius(v: number): number {
  const base = lerp(SLEEVE.rBottom, SLEEVE.rMid, smoothstep(0, 0.5, v));
  const full = lerp(base, SLEEVE.rTop, smoothstep(0.5, 1, v));
  const puff = baffle(v, SLEEVE.channels, 0.66);
  const capT = clamp01((v - 0.82) / 0.18);
  const cap = Math.max(0.06, Math.sqrt(Math.max(0, 1 - capT * capT)));
  const tuck = lerp(0.86, 1, smoothstep(0, 0.03, v));
  return full * (1 + SLEEVE.amp * puff) * cap * tuck;
}

function sleevePoint(side: number, v: number, theta: number, target: THREE.Vector3): void {
  const y = lerp(SLEEVE.yBottom, SLEEVE.yTop, v);
  const r = sleeveRadius(v);
  const cx = sleeveCenterX(side, v);
  target.set(cx + Math.cos(theta) * r, y, Math.sin(theta) * r);
}

const CUFF = {
  yBottom: 0.022,
  yTop: 0.168,
  xBottom: 0.346,
  xTop: 0.336,
  rBottom: 0.06,
  rTop: 0.066,
  ribs: 40,
} as const;

function cuffPoint(side: number, v: number, theta: number, target: THREE.Vector3): void {
  const y = lerp(CUFF.yBottom, CUFF.yTop, v);
  const cx = side * lerp(CUFF.xBottom, CUFF.xTop, v);
  const roll = 1 + 0.16 * smoothstep(0.82, 1, v);
  const taper = lerp(0.94, 1, smoothstep(0, 0.2, v));
  const rib = 1 + 0.028 * Math.pow(0.5 + 0.5 * Math.cos(theta * CUFF.ribs), 1.3);
  const r = lerp(CUFF.rBottom, CUFF.rTop, v) * taper * rib * roll;
  target.set(cx + Math.cos(theta) * r, y, Math.sin(theta) * r);
}

/* ------------------------------------------------------------------ */
/* Col                                                                 */
/* ------------------------------------------------------------------ */

const COLLAR = {
  yBottom: 0.875,
  yTop: 1.03,
  rx: 0.162,
  rz: 0.136,
  exponent: 2.3,
  channels: 2,
  ampX: 0.035,
  ampZ: 0.06,
} as const;

function collarPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(COLLAR.yBottom, COLLAR.yTop, v);
  const taper = 1 - 0.09 * smoothstep(0.25, 1, v);
  const puff = baffle(v, COLLAR.channels, 0.6);
  const rx = COLLAR.rx * taper * (1 + COLLAR.ampX * puff);
  const rz = COLLAR.rz * taper * (1 + COLLAR.ampZ * puff);
  const [x, z] = superellipse(phi, rx, rz, COLLAR.exponent);
  target.set(x, y, z);
}

/* ------------------------------------------------------------------ */
/* Capuche                                                             */
/* ------------------------------------------------------------------ */

const HOOD = {
  cy: 1.15,
  cz: -0.105,
  rx: 0.178,
  ry: 0.2,
  rz: 0.185,
  channels: 3.1,
  amp: 0.085,
} as const;

/** Calotte arrière matelassée : sphère déformée dont on retire l'avant. */
function buildHoodDome(): THREE.BufferGeometry {
  const sphere = new THREE.SphereGeometry(1, 64, 40);
  const position = sphere.getAttribute("position") as THREE.BufferAttribute;
  const unitZ = new Float32Array(position.count);
  const p = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const h = (p.y + 1) / 2;
    const puff = baffle(h, HOOD.channels, 0.6);
    const backAngle = Math.atan2(p.x, -p.z);
    const seam = Math.exp(-Math.pow(backAngle / 0.11, 2));
    const grow = 1 + HOOD.amp * puff - 0.06 * seam;
    unitZ[i] = p.z;
    position.setXYZ(i, p.x * HOOD.rx * grow, HOOD.cy + p.y * HOOD.ry, HOOD.cz + p.z * HOOD.rz * grow);
  }

  // Ouvre l'avant : les faces tournées vers +z sont retirées (le bord est
  // masqué par le bourrelet d'ouverture et la doublure).
  const source = sphere.getIndex();
  const kept: number[] = [];
  if (source) {
    for (let i = 0; i < source.count; i += 3) {
      const a = source.getX(i);
      const b = source.getX(i + 1);
      const c = source.getX(i + 2);
      const za = unitZ[a] ?? 0;
      const zb = unitZ[b] ?? 0;
      const zc = unitZ[c] ?? 0;
      if ((za + zb + zc) / 3 <= 0.5) {
        kept.push(a, b, c);
      }
    }
  }
  sphere.setIndex(kept);
  sphere.computeVertexNormals();
  return sphere;
}

const RING = {
  cx: 0,
  cy: 1.15,
  cz: 0.018,
  ax: 0.152,
  ay: 0.176,
  tube: 0.043,
  tilt: 0.11,
} as const;

/** Bourrelet matelassé qui borde l'ouverture du visage. */
function hoodRingPoint(u: number, v: number, target: THREE.Vector3): void {
  const psi = u * TAU;
  const phi = v * TAU;
  const ex = RING.ax * Math.sin(psi);
  const ey = RING.ay * Math.cos(psi);

  let nx = Math.sin(psi) / RING.ax;
  let ny = Math.cos(psi) / RING.ay;
  const len = Math.hypot(nx, ny) || 1;
  nx /= len;
  ny /= len;

  const top = Math.max(0, Math.cos(psi));
  const centred = Math.atan2(Math.sin(psi), Math.cos(psi));
  const seam = Math.exp(-Math.pow(centred / 0.16, 2));
  const r = RING.tube * (1 + 0.2 * top) * (1 - 0.14 * seam);

  const cosT = Math.cos(RING.tilt);
  const sinT = Math.sin(RING.tilt);
  const lx = ex + r * nx * Math.cos(phi);
  const ly = ey + r * ny * Math.cos(phi);
  const lz = r * Math.sin(phi);
  target.set(RING.cx + lx, RING.cy + ly * cosT + lz * sinT, RING.cz - ly * sinT + lz * cosT);
}

/* ------------------------------------------------------------------ */
/* Rubans (fermeture, poches)                                          */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Cordons et embouts                                                  */
/* ------------------------------------------------------------------ */

function buildCord(side: number): { cord: THREE.BufferGeometry; aglet: THREE.BufferGeometry } {
  const start = surfaceFrame(collarPoint, COLLAR.yBottom, COLLAR.yTop, 1.0, side * 0.58);
  const p0 = start.position.clone().addScaledVector(start.normal, 0.012);
  const points = [
    p0,
    new THREE.Vector3(side * 0.094, 0.94, 0.172),
    new THREE.Vector3(side * 0.1, 0.86, 0.2),
    new THREE.Vector3(side * 0.105, 0.76, 0.214),
    new THREE.Vector3(side * 0.108, 0.69, 0.216),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  const cord = new THREE.TubeGeometry(curve, 32, 0.007, 8, false);

  const end = points[points.length - 1] ?? new THREE.Vector3();
  const before = points[points.length - 2] ?? end;
  const direction = new THREE.Vector3().subVectors(end, before).normalize();
  const aglet = new THREE.CylinderGeometry(0.011, 0.0095, 0.05, 12);
  const axis = new THREE.Vector3(0, 1, 0);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(axis, direction);
  const centre = end.clone().addScaledVector(direction, 0.025);
  aglet.applyMatrix4(new THREE.Matrix4().compose(centre, quaternion, new THREE.Vector3(1, 1, 1)));
  return { cord, aglet };
}

/* ------------------------------------------------------------------ */
/* Écusson rond de la manche gauche (côté +x)                          */
/* ------------------------------------------------------------------ */

function sleeveSurfaceAt(y: number): { cx: number; r: number } {
  const v = clamp01((y - SLEEVE.yBottom) / (SLEEVE.yTop - SLEEVE.yBottom));
  return { cx: sleeveCenterX(1, v), r: sleeveRadius(v) };
}

/** Patche courbe (disque ou anneau) plaquée sur le cylindre de la manche. */
function sleevePatch(
  surfaceR: number,
  lift: number,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  segments = 44,
  rings = 3,
): THREE.BufferGeometry {
  const radius = surfaceR + lift;
  // Écusson décalé vers l'avant-EXTÉRIEUR de la manche (lisible de face et de profil).
  const bias = 0.2;
  const rows = rings + 1;
  const cols = segments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);

  for (let i = 0; i < rows; i += 1) {
    const rr = lerp(rInner, rOuter, i / rings);
    for (let j = 0; j < cols; j += 1) {
      const a = (j / segments) * TAU;
      const arc = Math.cos(a) * rr;
      const b = Math.sin(a) * rr;
      const angle = arc / surfaceR + bias;
      const k = (i * cols + j) * 3;
      positions[k] = cx + radius * Math.cos(angle);
      positions[k + 1] = cy + b;
      positions[k + 2] = radius * Math.sin(angle);
      const t = (i * cols + j) * 2;
      uvs[t] = (arc + rOuter) / (2 * rOuter);
      uvs[t + 1] = (b + rOuter) / (2 * rOuter);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  orientOutward(geometry, (p) => new THREE.Vector3(p.x - cx, 0, p.z));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Assemblage                                                          */
/* ------------------------------------------------------------------ */

export interface PufferGeometrySet {
  fabric: THREE.BufferGeometry[];
  rib: THREE.BufferGeometry[];
  lining: THREE.BufferGeometry[];
  zip: THREE.BufferGeometry[];
  cord: THREE.BufferGeometry[];
  aglet: THREE.BufferGeometry[];
  patchWhite: THREE.BufferGeometry[];
  patchRed: THREE.BufferGeometry[];
}

export function buildPufferJacketGeometry(): PufferGeometrySet {
  const fabric: THREE.BufferGeometry[] = [];
  const rib: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const zip: THREE.BufferGeometry[] = [];
  const cord: THREE.BufferGeometry[] = [];
  const aglet: THREE.BufferGeometry[] = [];
  const patchWhite: THREE.BufferGeometry[] = [];
  const patchRed: THREE.BufferGeometry[] = [];

  // Torse matelassé : couture verticale cachée sous la fermeture (u = 0).
  const torso = buildSurface({
    uSegments: 96,
    vSegments: 96,
    uvScale: [3, 4.5],
    point: (u, v, target) => torsoPoint(v, u * TAU, target),
  });
  orientOutward(torso, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(torso);

  // Bande côtelée du bas + fond de fermeture sombre.
  const hem = buildSurface({
    uSegments: 192,
    vSegments: 6,
    uvScale: [8, 0.8],
    point: (u, v, target) => hemPoint(v, u * TAU, target),
  });
  orientOutward(hem, (p) => new THREE.Vector3(p.x, 0, p.z));
  rib.push(hem);

  // Fond sombre du bas de veste (disque dans le plan XZ : mise à l'échelle avant rotation).
  const hemCap = new THREE.CircleGeometry(1, 40);
  hemCap.scale(0.222, 0.14, 1);
  hemCap.rotateX(Math.PI / 2);
  hemCap.translate(0, 0.004, 0);
  lining.push(hemCap);

  // Manches, poignets côtelés.
  for (const side of [1, -1] as const) {
    const sleeve = buildSurface({
      uSegments: 56,
      vSegments: 60,
      uvScale: [2, 2.6],
      point: (u, v, target) => sleevePoint(side, v, u * TAU, target),
    });
    orientOutward(sleeve, (p) => new THREE.Vector3(p.x - side * 0.3, 0, p.z));
    fabric.push(sleeve);

    const cuff = buildSurface({
      uSegments: 128,
      vSegments: 6,
      uvScale: [5, 0.7],
      point: (u, v, target) => cuffPoint(side, v, u * TAU, target),
    });
    orientOutward(cuff, (p) => new THREE.Vector3(p.x - side * 0.34, 0, p.z));
    rib.push(cuff);
  }

  // Col montant.
  const collar = buildSurface({
    uSegments: 64,
    vSegments: 20,
    uvScale: [1.6, 0.8],
    point: (u, v, target) => collarPoint(v, u * TAU, target),
  });
  orientOutward(collar, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(collar);

  const collarCap = new THREE.CircleGeometry(1, 32);
  collarCap.scale(0.145, 0.115, 1);
  collarCap.rotateX(-Math.PI / 2);
  collarCap.translate(0, 1.026, 0);
  lining.push(collarCap);

  // Capuche : calotte matelassée, bourrelet d'ouverture, doublure sombre.
  const hoodDome = buildHoodDome();
  orientOutward(hoodDome, (p) => new THREE.Vector3(p.x, p.y - HOOD.cy, p.z - HOOD.cz));
  fabric.push(hoodDome);

  const ring = buildSurface({
    uSegments: 120,
    vSegments: 20,
    uvScale: [3, 1],
    point: (u, v, target) => hoodRingPoint(u, v, target),
  });
  orientOutward(ring, (p) => new THREE.Vector3(p.x, p.y - RING.cy, p.z - RING.cz));
  fabric.push(ring);

  const hoodLining = new THREE.SphereGeometry(1, 32, 24);
  hoodLining.scale(0.136, 0.166, 0.14);
  hoodLining.translate(0, 1.15, -0.05);
  lining.push(hoodLining);

  // Fermeture à glissière : torse puis col.
  const zipperTorso = ribbonGeometry(
    sampleSurface(torsoPoint, TORSO.yBottom, TORSO.yTop, (t) => ({ y: lerp(0.1, 0.875, t), phi: 0 }), 72),
    0.02,
    0.004,
  );
  zip.push(zipperTorso);

  const zipperCollar = ribbonGeometry(
    sampleSurface(collarPoint, COLLAR.yBottom, COLLAR.yTop, (t) => ({ y: lerp(0.88, 1.016, t), phi: 0 }), 24),
    0.02,
    0.004,
  );
  zip.push(zipperCollar);

  // Curseur et languette en bas de la fermeture.
  zip.push(boxOnSurface(surfaceFrame(torsoPoint, TORSO.yBottom, TORSO.yTop, 0.142, 0), 0.026, 0.024, 0.012, 0.006));
  zip.push(boxOnSurface(surfaceFrame(torsoPoint, TORSO.yBottom, TORSO.yTop, 0.1, 0), 0.018, 0.052, 0.005, 0.006, -0.018));

  // Deux fermetures de poches, légèrement inclinées.
  for (const side of [1, -1] as const) {
    const pocketPath = (t: number) => ({ y: lerp(0.24, 0.46, t), phi: side * lerp(0.62, 0.5, t) });
    zip.push(
      ribbonGeometry(sampleSurface(torsoPoint, TORSO.yBottom, TORSO.yTop, pocketPath, 28), 0.017, 0.003),
    );
    zip.push(
      boxOnSurface(
        surfaceFrame(torsoPoint, TORSO.yBottom, TORSO.yTop, 0.468, side * 0.497),
        0.01,
        0.026,
        0.005,
        0.005,
        0.006,
      ),
    );
  }

  // Cordons de capuche et embouts cuivrés.
  for (const side of [1, -1] as const) {
    const built = buildCord(side);
    cord.push(built.cord);
    aglet.push(built.aglet);
  }

  // Écusson rond sur la manche gauche (côté +x, vu à droite de face).
  const patchY = 0.667;
  const sleeve = sleeveSurfaceAt(patchY);
  patchWhite.push(sleevePatch(sleeve.r, 0.003, sleeve.cx, patchY, 0.0005, 0.036));
  patchRed.push(sleevePatch(sleeve.r, 0.0045, sleeve.cx, patchY, 0.021, 0.03));
  patchRed.push(sleevePatch(sleeve.r, 0.0045, sleeve.cx, patchY, 0.0005, 0.011));

  return { fabric, rib, lining, zip, cord, aglet, patchWhite, patchRed };
}
