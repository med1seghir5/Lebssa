import * as THREE from "three";

/**
 * Briques de base des vêtements 3D procéduraux : maillage paramétrique,
 * profils superelliptiques, rubans, patchs posés sur une surface et
 * orientement des normales. Aucune dépendance React ni DOM.
 */

export const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Utilitaires mathématiques                                           */
/* ------------------------------------------------------------------ */

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function fract(x: number): number {
  return x - Math.floor(x);
}

/** Profil d'un boudin matelassé : 0 sur la couture, 1 au centre du canal. */
export function baffle(t: number, channels: number, sharpness: number): number {
  return Math.pow(Math.sin(Math.PI * fract(t * channels)), sharpness);
}

/** Point d'une superellipse (section carrée adoucie typique d'une doudoune). */
export function superellipse(angle: number, rx: number, rz: number, exponent: number): [number, number] {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const e = 2 / exponent;
  return [rx * Math.sign(s) * Math.pow(Math.abs(s), e), rz * Math.sign(c) * Math.pow(Math.abs(c), e)];
}

/* ------------------------------------------------------------------ */
/* Maillage paramétrique                                               */
/* ------------------------------------------------------------------ */

export interface SurfaceSpec {
  uSegments: number;
  vSegments: number;
  uvScale?: [number, number];
  /** u et v sont périodiques : la dernière ligne / colonne referme la surface. */
  point: (u: number, v: number, target: THREE.Vector3) => void;
}

export function buildSurface({ uSegments, vSegments, uvScale = [1, 1], point }: SurfaceSpec): THREE.BufferGeometry {
  const cols = uSegments + 1;
  const rows = vSegments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const p = new THREE.Vector3();

  for (let i = 0; i < rows; i += 1) {
    const v = i / vSegments;
    for (let j = 0; j < cols; j += 1) {
      const u = j / uSegments;
      point(u, v, p);
      const k = (i * cols + j) * 3;
      positions[k] = p.x;
      positions[k + 1] = p.y;
      positions[k + 2] = p.z;
      const t = (i * cols + j) * 2;
      uvs[t] = u * uvScale[0];
      uvs[t + 1] = v * uvScale[1];
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < vSegments; i += 1) {
    for (let j = 0; j < uSegments; j += 1) {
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
  return geometry;
}

/** Retourne le maillage si ses normales pointent vers l'intérieur. */
export function orientOutward(
  geometry: THREE.BufferGeometry,
  reference: THREE.Vector3 | ((p: THREE.Vector3) => THREE.Vector3),
): void {
  const normals = geometry.getAttribute("normal");
  const positions = geometry.getAttribute("position");
  if (!normals || !positions) {
    return;
  }

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const ref = new THREE.Vector3();
  const step = Math.max(1, Math.floor(positions.count / 240));
  let score = 0;

  for (let i = 0; i < positions.count; i += step) {
    p.fromBufferAttribute(positions, i);
    n.fromBufferAttribute(normals, i);
    if (typeof reference === "function") {
      ref.copy(reference(p));
    } else {
      ref.copy(reference);
    }
    score += n.dot(ref);
  }

  if (score >= 0) {
    return;
  }

  const source = geometry.getIndex();
  if (!source) {
    return;
  }
  const flipped = new Uint32Array(source.count);
  for (let i = 0; i < source.count; i += 3) {
    flipped[i] = source.getX(i);
    flipped[i + 1] = source.getX(i + 2);
    flipped[i + 2] = source.getX(i + 1);
  }
  geometry.setIndex(new THREE.BufferAttribute(flipped, 1));
  geometry.computeVertexNormals();
}

export interface SurfaceSample {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

/** Point + normale extérieure d'une surface paramétrée (y → v, angle → φ). */
export function surfaceFrame(
  pointFn: (v: number, angle: number, target: THREE.Vector3) => void,
  yBottom: number,
  yTop: number,
  y: number,
  phi: number,
): SurfaceSample {
  const v = clamp01((y - yBottom) / (yTop - yBottom));
  const epsAngle = 0.004;
  const epsV = 0.0025;
  const p = new THREE.Vector3();
  const before = new THREE.Vector3();
  const after = new THREE.Vector3();
  const down = new THREE.Vector3();
  const up = new THREE.Vector3();

  pointFn(v, phi, p);
  pointFn(v, phi - epsAngle, before);
  pointFn(v, phi + epsAngle, after);
  pointFn(Math.max(0, v - epsV), phi, down);
  pointFn(Math.min(1, v + epsV), phi, up);

  // Convention : φ croît de la face avant (+z) vers +x et v vers le haut ;
  // ∂P/∂φ × ∂P/∂v pointe donc toujours vers l'extérieur, même pour une surface
  // décentrée (jambe de short, manche).
  const normal = new THREE.Vector3()
    .crossVectors(after.sub(before), up.sub(down))
    .normalize();
  return { position: p, normal };
}

/* ------------------------------------------------------------------ */
/* Rubans (fermeture, poches, cordons)                                 */
/* ------------------------------------------------------------------ */

export function ribbonGeometry(samples: SurfaceSample[], width: number, lift: number): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array(n * 2 * 3);
  const normals = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const half = width / 2;

  for (let i = 0; i < n; i += 1) {
    const sample = samples[i];
    if (!sample) {
      continue;
    }
    const before = samples[Math.max(0, i - 1)] ?? sample;
    const after = samples[Math.min(n - 1, i + 1)] ?? sample;
    tangent.subVectors(after.position, before.position);
    if (tangent.lengthSq() < 1e-12) {
      tangent.set(0, 1, 0);
    }
    tangent.normalize();
    side.crossVectors(sample.normal, tangent).normalize();

    for (let s = 0; s < 2; s += 1) {
      const sign = s === 0 ? 1 : -1;
      const k = (i * 2 + s) * 3;
      positions[k] = sample.position.x + sample.normal.x * lift + side.x * half * sign;
      positions[k + 1] = sample.position.y + sample.normal.y * lift + side.y * half * sign;
      positions[k + 2] = sample.position.z + sample.normal.z * lift + side.z * half * sign;
      normals[k] = sample.normal.x;
      normals[k + 1] = sample.normal.y;
      normals[k + 2] = sample.normal.z;
      const t = (i * 2 + s) * 2;
      uvs[t] = s;
      uvs[t + 1] = i / Math.max(1, n - 1);
    }

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function sampleSurface(
  pointFn: (v: number, angle: number, target: THREE.Vector3) => void,
  yBottom: number,
  yTop: number,
  path: (t: number) => { y: number; phi: number },
  count: number,
): SurfaceSample[] {
  const samples: SurfaceSample[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : i / (count - 1);
    const { y, phi } = path(t);
    samples.push(surfaceFrame(pointFn, yBottom, yTop, y, phi));
  }
  return samples;
}

/** Petit parallélépipède posé dans le repère local d'un point de surface. */
export function boxOnSurface(sample: SurfaceSample, w: number, h: number, d: number, lift: number, dy = 0): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(0, dy, lift + d / 2);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    sample.normal.clone().normalize(),
  );
  const matrix = new THREE.Matrix4().compose(sample.position, quaternion, new THREE.Vector3(1, 1, 1));
  geometry.applyMatrix4(matrix);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Patch posé sur une surface (imprimé, poche, écusson)                */
/* ------------------------------------------------------------------ */

export interface SurfacePatchSpec {
  /** Bornes du patch en angle (radians) et en y (mètres). */
  angleRange: [number, number];
  yRange: [number, number];
  /** Forme du contour : 2 = ellipse, 3-4 = rectangle arrondi. */
  roundness?: number;
  /** Rétrécissement du haut (0 = rectangle, 0.3 = trapèze des poches). */
  taper?: number;
  /** Décalage le long de la normale, fonction de ρ ∈ [0, 1] (0 = centre). */
  lift: (rho: number) => number;
  rings?: number;
  segments?: number;
}

function patchFrame(
  pointFn: (v: number, angle: number, target: THREE.Vector3) => void,
  yBottom: number,
  yTop: number,
  y: number,
  angle: number,
): SurfaceSample {
  return surfaceFrame(pointFn, yBottom, yTop, y, angle);
}

/**
 * Construit un patch (imprimé sérigraphié, poche, écusson) épousant une surface
 * paramétrée `pointFn(v, angle)` définie entre `yBottom` et `yTop`.
 * UV : u de gauche à droite, v de bas en haut — prêt pour une texture canvas.
 */
export function buildSurfacePatch(
  pointFn: (v: number, angle: number, target: THREE.Vector3) => void,
  yBottom: number,
  yTop: number,
  spec: SurfacePatchSpec,
): THREE.BufferGeometry {
  const { angleRange, yRange, roundness = 2.4, taper = 0, lift, rings = 6, segments = 56 } = spec;
  const cols = segments + 1;
  const rows = rings + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const exponent = 2 / roundness;
  const p = new THREE.Vector3();

  for (let i = 0; i < rows; i += 1) {
    const rho = lerp(0.0015, 1, i / rings);
    for (let j = 0; j < cols; j += 1) {
      const theta = (j / segments) * TAU;
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      const px = Math.sign(s) * Math.pow(Math.abs(s), exponent) * rho;
      const py = Math.sign(c) * Math.pow(Math.abs(c), exponent) * rho;
      // Trapèze : le haut (py → 1) est rétréci de `taper`.
      const widthFactor = 1 - taper * ((py + 1) / 2);
      const angle = lerp(angleRange[0], angleRange[1], (px * widthFactor + 1) / 2);
      const y = lerp(yRange[0], yRange[1], (py + 1) / 2);
      const sample = patchFrame(pointFn, yBottom, yTop, y, angle);
      const offset = lift(rho);
      p.copy(sample.position).addScaledVector(sample.normal, offset);
      const k = (i * cols + j) * 3;
      positions[k] = p.x;
      positions[k + 1] = p.y;
      positions[k + 2] = p.z;
      const t = (i * cols + j) * 2;
      uvs[t] = (px + 1) / 2;
      uvs[t + 1] = (py + 1) / 2;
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

  // Orientation : la normale du centre du patch sert de référence extérieure.
  const centreY = (yRange[0] + yRange[1]) / 2;
  const centreAngle = (angleRange[0] + angleRange[1]) / 2;
  const centreSample = patchFrame(pointFn, yBottom, yTop, centreY, centreAngle);
  orientOutward(geometry, centreSample.normal);
  return geometry;
}

/** Disque/ellipse fermant une ouverture (fond de manche, intérieur de col). */
export function liningDisc(rx: number, rz: number, x: number, y: number, z: number, up = true): THREE.BufferGeometry {
  const geometry = new THREE.CircleGeometry(1, 32);
  geometry.scale(rx, rz, 1);
  geometry.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
  geometry.translate(x, y, z);
  return geometry;
}
