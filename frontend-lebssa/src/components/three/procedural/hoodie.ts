import * as THREE from "three";
import type { RecolorPalette } from "../recolor-texture";
import {
  TAU,
  buildSurface,
  buildSurfacePatch,
  clamp01,
  lerp,
  liningDisc,
  orientOutward,
  smoothstep,
  superellipse,
} from "./surface";
import {
  createFabricMaterial,
  createLiningMaterial,
  createMetalMaterial,
  createPrintMaterial,
  createRibMaterial,
  mixHex,
} from "./fabric";
import { getPrintTexture, printInkFor } from "./prints";
import type { GarmentGeometryMap, GarmentMaterialMap, ProceduralGarmentDef } from "./types";

/**
 * Hoodie oversize streetwear (inspiré des silhouettes du concept Hellstar :
 * épaules tombantes, capuche ample, poche kangourou, bords côtes) avec nos
 * propres imprimés Lebssa. Base à y = 0, hauteur ~1,51 m, face avant +z.
 */

export const HOODIE_PALETTE: RecolorPalette = {
  shadow: "#060607",
  mid: "#18181b",
  highlight: "#3e3e46",
};

const TORSO = { yBottom: 0.1, yTop: 1.08, rx: 0.325, rz: 0.19, exponent: 2.7 } as const;
const HEM = {
  yBottom: 0,
  yTop: 0.12,
  rxBottom: 0.285,
  rxTop: 0.312,
  rzBottom: 0.165,
  rzTop: 0.18,
  ribs: 56,
} as const;
const SLEEVE = {
  yBottom: 0.21,
  yTop: 0.99,
  xBottom: 0.43,
  xTop: 0.33,
  rBottom: 0.1,
  rMid: 0.12,
  rTop: 0.125,
} as const;
const CUFF = {
  yBottom: 0.03,
  yTop: 0.225,
  xBottom: 0.44,
  xTop: 0.425,
  rBottom: 0.078,
  rTop: 0.09,
  ribs: 40,
} as const;
const COLLAR = { yBottom: 0.98, yTop: 1.12, rx: 0.185, rz: 0.15 } as const;
const HOOD = { cy: 1.25, cz: -0.11, rx: 0.235, ry: 0.235, rz: 0.23 } as const;
const RING = { cx: 0, cy: 1.25, cz: 0.02, ax: 0.2, ay: 0.205, tube: 0.05, tilt: 0.1 } as const;

function torsoProfile(v: number): { x: number; z: number } {
  const hem = lerp(0.88, 1, smoothstep(0, 0.09, v));
  const drape = 1 + 0.018 * Math.sin(Math.PI * clamp01(v * 1.1));
  const shoulderX = smoothstep(0.8, 1, v);
  const shoulderZ = smoothstep(0.82, 1, v);
  return {
    x: hem * drape * (1 - 0.46 * Math.pow(shoulderX, 1.7)),
    z: hem * drape * (1 - 0.34 * Math.pow(shoulderZ, 1.6)),
  };
}

function torsoPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(TORSO.yBottom, TORSO.yTop, v);
  const profile = torsoProfile(v);
  const fold = 1 + 0.012 * Math.sin(phi * 9 + v * 16) * smoothstep(0.35, 0, v);
  const rx = TORSO.rx * profile.x * fold;
  const rz = TORSO.rz * profile.z * fold;
  const [x, z] = superellipse(phi, rx, rz, TORSO.exponent);
  target.set(x, y, z);
}

function hemPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(HEM.yBottom, HEM.yTop, v);
  const tuck = smoothstep(0, 0.2, v);
  const roll = 1 + 0.02 * Math.sin(Math.PI * v);
  const rib = 1 + 0.028 * Math.pow(0.5 + 0.5 * Math.cos(phi * HEM.ribs), 1.4);
  const rx = lerp(HEM.rxBottom, HEM.rxTop, tuck) * rib * roll;
  const rz = lerp(HEM.rzBottom, HEM.rzTop, tuck) * rib * roll;
  const [x, z] = superellipse(phi, rx, rz, 2.5);
  target.set(x, y, z);
}

function sleeveCenterX(side: number, v: number): number {
  return side * lerp(SLEEVE.xBottom, SLEEVE.xTop, v);
}

function sleeveRadius(v: number): number {
  const base = lerp(SLEEVE.rBottom, SLEEVE.rMid, smoothstep(0, 0.5, v));
  const full = lerp(base, SLEEVE.rTop, smoothstep(0.5, 1, v));
  const capT = clamp01((v - 0.8) / 0.2);
  const cap = Math.max(0.06, Math.sqrt(Math.max(0, 1 - capT * capT)));
  const tuck = lerp(0.84, 1, smoothstep(0, 0.035, v));
  const bag = 1 + 0.035 * Math.exp(-Math.pow((v - 0.16) / 0.1, 2));
  return full * cap * tuck * bag;
}

function sleevePoint(side: number, v: number, theta: number, target: THREE.Vector3): void {
  const y = lerp(SLEEVE.yBottom, SLEEVE.yTop, v);
  const r = sleeveRadius(v) * (1 + 0.012 * Math.sin(theta * 5 + v * 12));
  const cx = sleeveCenterX(side, v);
  target.set(cx + Math.cos(theta) * r, y, Math.sin(theta) * r);
}

function cuffPoint(side: number, v: number, theta: number, target: THREE.Vector3): void {
  const y = lerp(CUFF.yBottom, CUFF.yTop, v);
  const cx = side * lerp(CUFF.xBottom, CUFF.xTop, v);
  const roll = 1 + 0.1 * smoothstep(0.8, 1, v);
  const taper = lerp(0.94, 1, smoothstep(0, 0.2, v));
  const rib = 1 + 0.028 * Math.pow(0.5 + 0.5 * Math.cos(theta * CUFF.ribs), 1.3);
  const r = lerp(CUFF.rBottom, CUFF.rTop, v) * taper * rib * roll;
  target.set(cx + Math.cos(theta) * r, y, Math.sin(theta) * r);
}

function collarPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(COLLAR.yBottom, COLLAR.yTop, v);
  const taper = 1 - 0.06 * v;
  const [x, z] = superellipse(phi, COLLAR.rx * taper, COLLAR.rz * taper, 2.4);
  target.set(x, y, z);
}

function buildHoodDome(): THREE.BufferGeometry {
  const sphere = new THREE.SphereGeometry(1, 64, 40);
  const position = sphere.getAttribute("position") as THREE.BufferAttribute;
  const unitZ = new Float32Array(position.count);
  const p = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const backAngle = Math.atan2(p.x, -p.z);
    const seam = Math.exp(-Math.pow(backAngle / 0.12, 2));
    const grow = 1 - 0.02 * seam;
    unitZ[i] = p.z;
    position.setXYZ(i, p.x * HOOD.rx * grow, HOOD.cy + p.y * HOOD.ry, HOOD.cz + p.z * HOOD.rz * grow);
  }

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
      if ((za + zb + zc) / 3 <= 0.48) {
        kept.push(a, b, c);
      }
    }
  }
  sphere.setIndex(kept);
  sphere.computeVertexNormals();
  return sphere;
}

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
  const r = RING.tube * (1 + 0.16 * top) * (1 - 0.12 * seam);

  const cosT = Math.cos(RING.tilt);
  const sinT = Math.sin(RING.tilt);
  const lx = ex + r * nx * Math.cos(phi);
  const ly = ey + r * ny * Math.cos(phi);
  const lz = r * Math.sin(phi);
  target.set(RING.cx + lx, RING.cy + ly * cosT + lz * sinT, RING.cz - ly * sinT + lz * cosT);
}

function buildCord(side: number): { cord: THREE.BufferGeometry; aglet: THREE.BufferGeometry } {
  const points = [
    new THREE.Vector3(side * 0.075, 1.07, 0.14),
    new THREE.Vector3(side * 0.085, 0.97, 0.205),
    new THREE.Vector3(side * 0.092, 0.86, 0.225),
    new THREE.Vector3(side * 0.098, 0.78, 0.225),
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  const cord = new THREE.TubeGeometry(curve, 32, 0.0085, 8, false);

  const end = points[points.length - 1] ?? new THREE.Vector3();
  const before = points[points.length - 2] ?? end;
  const direction = new THREE.Vector3().subVectors(end, before).normalize();
  const aglet = new THREE.CylinderGeometry(0.012, 0.0105, 0.055, 12);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  const centre = end.clone().addScaledVector(direction, 0.028);
  aglet.applyMatrix4(new THREE.Matrix4().compose(centre, quaternion, new THREE.Vector3(1, 1, 1)));
  return { cord, aglet };
}

function buildHoodieGeometry(): GarmentGeometryMap {
  const fabric: THREE.BufferGeometry[] = [];
  const rib: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const print: THREE.BufferGeometry[] = [];
  const cord: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];

  // Torse boxy, couture cachée dans le dos (u = 0.5).
  const torso = buildSurface({
    uSegments: 96,
    vSegments: 60,
    uvScale: [3, 4],
    point: (u, v, target) => torsoPoint(v, u * TAU, target),
  });
  orientOutward(torso, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(torso);

  const hem = buildSurface({
    uSegments: 192,
    vSegments: 8,
    uvScale: [8, 0.8],
    point: (u, v, target) => hemPoint(v, u * TAU, target),
  });
  orientOutward(hem, (p) => new THREE.Vector3(p.x, 0, p.z));
  rib.push(hem);
  lining.push(liningDisc(0.275, 0.158, 0, 0.004, 0, false));

  // Manches tombantes + poignets côtes.
  for (const side of [1, -1] as const) {
    const sleeve = buildSurface({
      uSegments: 56,
      vSegments: 52,
      uvScale: [2, 2.6],
      point: (u, v, target) => sleevePoint(side, v, u * TAU, target),
    });
    orientOutward(sleeve, (p) => new THREE.Vector3(p.x - side * 0.38, 0, p.z));
    fabric.push(sleeve);

    const cuff = buildSurface({
      uSegments: 128,
      vSegments: 8,
      uvScale: [5, 0.7],
      point: (u, v, target) => cuffPoint(side, v, u * TAU, target),
    });
    orientOutward(cuff, (p) => new THREE.Vector3(p.x - side * 0.43, 0, p.z));
    rib.push(cuff);
  }

  // Col court (sous la capuche) + capuche ample + ouverture.
  const collar = buildSurface({
    uSegments: 64,
    vSegments: 16,
    uvScale: [1.6, 0.8],
    point: (u, v, target) => collarPoint(v, u * TAU, target),
  });
  orientOutward(collar, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(collar);
  lining.push(liningDisc(0.17, 0.14, 0, 1.118, 0, true));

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
  hoodLining.scale(0.17, 0.185, 0.17);
  hoodLining.translate(0, 1.238, -0.1);
  lining.push(hoodLining);

  // Poche kangourou bombée sur le bas avant (même tissu que le corps).
  fabric.push(
    buildSurfacePatch(torsoPoint, TORSO.yBottom, TORSO.yTop, {
      angleRange: [-0.66, 0.66],
      yRange: [0.17, 0.47],
      roundness: 3.3,
      taper: 0.26,
      rings: 8,
      segments: 64,
      lift: (rho) => 0.017 * smoothstep(1, 0.86, rho) + 0.004 * (1 - rho * rho),
    }),
  );

  // Imprimé de poitrine (décalque au-dessus de la poche).
  const chestPrint = buildSurfacePatch(torsoPoint, TORSO.yBottom, TORSO.yTop, {
    angleRange: [-0.62, 0.62],
    yRange: [0.53, 0.985],
    roundness: 6,
    rings: 4,
    segments: 56,
    lift: () => 0.006,
  });
  print.push(chestPrint);

  // Cordons de capuche et embouts métal.
  for (const side of [1, -1] as const) {
    const built = buildCord(side);
    cord.push(built.cord);
    metal.push(built.aglet);
  }

  return { fabric, rib, lining, print, cord, metal };
}

let geometryCache: GarmentGeometryMap | null = null;

export const hoodieGarment: ProceduralGarmentDef = {
  defaultPalette: HOODIE_PALETTE,
  build: () => {
    geometryCache ??= buildHoodieGeometry();
    return geometryCache;
  },
  materials: (palette: RecolorPalette, paletteKey: string): GarmentMaterialMap => {
    const ink = printInkFor(palette);
    const printTexture = getPrintTexture("hoodieFront", ink);
    return {
      fabric: createFabricMaterial(palette, paletteKey, {
        roughness: 0.82,
        sheen: 0.22,
        sheenRoughness: 0.75,
        clearcoat: 0,
        bumpScale: 0.09,
        envMapIntensity: 0.6,
      }),
      rib: createRibMaterial(palette, paletteKey, { roughness: 0.96 }),
      lining: createLiningMaterial(),
      print: createPrintMaterial(printTexture, ink.ink),
      cord: new THREE.MeshStandardMaterial({
        color: mixHex(ink.ink, palette.mid, 0.14),
        roughness: 0.9,
        metalness: 0,
      }),
      metal: createMetalMaterial("#c9ccd2"),
    };
  },
};

