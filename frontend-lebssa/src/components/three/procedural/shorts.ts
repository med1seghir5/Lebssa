import * as THREE from "three";
import type { RecolorPalette } from "../recolor-texture";
import {
  TAU,
  buildSurface,
  buildSurfacePatch,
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
 * Short ample en jersey (taille élastiquée côtelée, cordon de serrage,
 * deux jambes larges) dans l'esprit du concept Hellstar, imprimés Lebssa.
 * Jambes à y = 0 → ceinture à ~0,86 m, face avant +z.
 */

export const SHORTS_BLACK: RecolorPalette = {
  shadow: "#060607",
  mid: "#19191c",
  highlight: "#40404a",
};

const HIP = { yBottom: 0.42, yTop: 0.74, rx: 0.252, rz: 0.156, exponent: 2.6 } as const;
const LEG = {
  yBottom: 0,
  yTop: 0.5,
  xBottom: 0.146,
  xTop: 0.117,
  rxBottom: 0.132,
  rxTop: 0.124,
  rzBottom: 0.15,
  rzTop: 0.14,
} as const;
const WAIST = {
  yBottom: 0.72,
  yTop: 0.86,
  rxBottom: 0.24,
  rxTop: 0.23,
  rzBottom: 0.154,
  rzTop: 0.146,
  ribs: 56,
} as const;

function hipPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(HIP.yBottom, HIP.yTop, v);
  const taper = lerp(1, 0.94, smoothstep(0, 1, v));
  const fold = 1 + 0.012 * Math.sin(phi * 8 + v * 7);
  const rx = HIP.rx * taper * fold;
  const rz = HIP.rz * taper * fold;
  const [x, z] = superellipse(phi, rx, rz, HIP.exponent);
  target.set(x, y, z);
}

function legPoint(side: number, v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(LEG.yBottom, LEG.yTop, v);
  const cx = side * lerp(LEG.xBottom, LEG.xTop, v);
  const fold = 1 + 0.012 * Math.sin(phi * 6 + v * 9);
  const rx = lerp(LEG.rxBottom, LEG.rxTop, v) * fold;
  const rz = lerp(LEG.rzBottom, LEG.rzTop, v) * fold;
  const [x, z] = superellipse(phi, rx, rz, 2.3);
  target.set(cx + x, y, z);
}

function waistPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(WAIST.yBottom, WAIST.yTop, v);
  const tuck = smoothstep(0, 0.2, v);
  const roll = 1 + 0.018 * Math.sin(Math.PI * v);
  const rib = 1 + 0.026 * Math.pow(0.5 + 0.5 * Math.cos(phi * WAIST.ribs), 1.4);
  const gather = 1 + 0.006 * Math.sin(phi * 19);
  const rx = lerp(WAIST.rxBottom, WAIST.rxTop, tuck) * rib * roll * gather;
  const rz = lerp(WAIST.rzBottom, WAIST.rzTop, tuck) * rib * roll * gather;
  const [x, z] = superellipse(phi, rx, rz, 2.4);
  target.set(x, y, z);
}

function buildShortsGeometry(): GarmentGeometryMap {
  const fabric: THREE.BufferGeometry[] = [];
  const rib: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const printBadge: THREE.BufferGeometry[] = [];
  const printWord: THREE.BufferGeometry[] = [];
  const cord: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];

  const hip = buildSurface({
    uSegments: 88,
    vSegments: 32,
    uvScale: [2.6, 2],
    point: (u, v, target) => hipPoint(v, u * TAU, target),
  });
  orientOutward(hip, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(hip);

  for (const side of [1, -1] as const) {
    const leg = buildSurface({
      uSegments: 72,
      vSegments: 36,
      uvScale: [2.2, 2.4],
      point: (u, v, target) => legPoint(side, v, u * TAU, target),
    });
    orientOutward(leg, (p) => new THREE.Vector3(p.x - side * 0.13, 0, p.z));
    fabric.push(leg);
    lining.push(liningDisc(0.118, 0.132, side * LEG.xBottom, 0.045, 0, false));
  }

  const waist = buildSurface({
    uSegments: 192,
    vSegments: 8,
    uvScale: [8, 0.8],
    point: (u, v, target) => waistPoint(v, u * TAU, target),
  });
  orientOutward(waist, (p) => new THREE.Vector3(p.x, 0, p.z));
  rib.push(waist);
  lining.push(liningDisc(0.2, 0.126, 0, 0.848, 0, true));

  // Écusson sur la jambe gauche (côté -x) : contour rond, plein pot.
  printBadge.push(
    buildSurfacePatch(
      (v, phi, target) => legPoint(-1, v, phi, target),
      LEG.yBottom,
      LEG.yTop,
      {
        angleRange: [-0.95, 0.95],
        yRange: [0.13, 0.34],
        roundness: 3,
        rings: 4,
        segments: 48,
        lift: () => 0.005,
      },
    ),
  );

  // Mot-symbole sur la jambe droite (côté +x).
  printWord.push(
    buildSurfacePatch(
      (v, phi, target) => legPoint(1, v, phi, target),
      LEG.yBottom,
      LEG.yTop,
      {
        angleRange: [-0.9, 0.9],
        yRange: [0.08, 0.34],
        roundness: 3.4,
        rings: 4,
        segments: 48,
        lift: () => 0.005,
      },
    ),
  );

  // Cordon de serrage : deux cordons + embouts.
  for (const side of [1, -1] as const) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.028, 0.735, 0.146),
      new THREE.Vector3(side * 0.036, 0.66, 0.16),
      new THREE.Vector3(side * 0.042, 0.58, 0.15),
      new THREE.Vector3(side * 0.046, 0.52, 0.145),
    ]);
    cord.push(new THREE.TubeGeometry(curve, 24, 0.0075, 8, false));
    const tip = new THREE.CylinderGeometry(0.0105, 0.0095, 0.03, 10);
    tip.translate(side * 0.046, 0.505, 0.145);
    metal.push(tip);
  }

  return { fabric, rib, lining, printBadge, printWord, cord, metal };
}

let geometryCache: GarmentGeometryMap | null = null;

export const shortsGarment: ProceduralGarmentDef = {
  defaultPalette: SHORTS_BLACK,
  build: () => {
    geometryCache ??= buildShortsGeometry();
    return geometryCache;
  },
  materials: (palette: RecolorPalette, paletteKey: string): GarmentMaterialMap => {
    const ink = printInkFor(palette);
    return {
      fabric: createFabricMaterial(palette, paletteKey, {
        roughness: 0.88,
        sheen: 0.16,
        sheenRoughness: 0.8,
        clearcoat: 0,
        bumpScale: 0.08,
        envMapIntensity: 0.55,
      }),
      rib: createRibMaterial(palette, paletteKey, { roughness: 0.95 }),
      lining: createLiningMaterial(),
      printBadge: createPrintMaterial(getPrintTexture("shortsBadge", ink), ink.ink),
      printWord: createPrintMaterial(getPrintTexture("shortsWord", ink), ink.ink),
      cord: new THREE.MeshStandardMaterial({
        color: mixHex(ink.ink, palette.mid, 0.1),
        roughness: 0.9,
        metalness: 0,
      }),
      metal: createMetalMaterial("#c9ccd2"),
    };
  },
};
