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
  createPrintMaterial,
  createRibMaterial,
} from "./fabric";
import { getPrintTexture, printInkFor } from "./prints";
import type { GarmentGeometryMap, GarmentMaterialMap, ProceduralGarmentDef } from "./types";

/**
 * T-shirt boxy oversize (épaules tombantes, manches larges courtes, col côtes)
 * dans l'esprit du concept Hellstar, avec imprimé Lebssa original.
 * Base à y = 0, col à ~1,07 m, face avant +z.
 */

export const TEE_BONE: RecolorPalette = {
  shadow: "#b7b1a2",
  mid: "#e2dccd",
  highlight: "#f6f3ea",
};

const TORSO = { yBottom: 0, yTop: 1.02, rx: 0.31, rz: 0.17, exponent: 2.8 } as const;
const SLEEVE = {
  yBottom: 0.61,
  yTop: 0.945,
  xBottom: 0.405,
  xTop: 0.292,
  rBottom: 0.12,
  rTop: 0.128,
} as const;
const COLLAR = { yBottom: 1.02, yTop: 1.052, rx: 0.128, rz: 0.104 } as const;

function torsoProfile(v: number): { x: number; z: number } {
  const box = 1 + 0.02 * (1 - v);
  const shoulderX = smoothstep(0.88, 1, v);
  const shoulderZ = smoothstep(0.9, 1, v);
  return {
    x: box * (1 - 0.62 * Math.pow(shoulderX, 1.5)),
    z: box * (1 - 0.5 * Math.pow(shoulderZ, 1.5)),
  };
}

function torsoPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(TORSO.yBottom, TORSO.yTop, v);
  const profile = torsoProfile(v);
  const fold = 1 + 0.008 * Math.sin(phi * 7 + v * 10) * smoothstep(0.25, 0, v);
  const rx = TORSO.rx * profile.x * fold;
  const rz = TORSO.rz * profile.z * fold;
  const [x, z] = superellipse(phi, rx, rz, TORSO.exponent);
  target.set(x, y, z);
}

function sleeveCenterX(side: number, v: number): number {
  return side * lerp(SLEEVE.xBottom, SLEEVE.xTop, v);
}

function sleeveRadius(v: number): number {
  const base = lerp(SLEEVE.rBottom, SLEEVE.rTop, smoothstep(0, 0.4, v));
  const capT = clamp01((v - 0.82) / 0.18);
  const cap = Math.max(0.06, Math.sqrt(Math.max(0, 1 - capT * capT)));
  return base * cap;
}

function sleevePoint(side: number, v: number, theta: number, target: THREE.Vector3): void {
  const y = lerp(SLEEVE.yBottom, SLEEVE.yTop, v);
  const r = sleeveRadius(v);
  const cx = sleeveCenterX(side, v);
  target.set(cx + Math.cos(theta) * r, y, Math.sin(theta) * r);
}

function collarPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(COLLAR.yBottom, COLLAR.yTop, v);
  const taper = 1 - 0.1 * smoothstep(0, 1, v);
  const [x, z] = superellipse(phi, COLLAR.rx * taper, COLLAR.rz * taper, 2.2);
  target.set(x, y, z);
}

/** Fond sombre de l'ouverture de manche (perpendiculaire à l'axe de la manche). */
function sleeveOpeningDisc(side: number): THREE.BufferGeometry {
  const geometry = new THREE.CircleGeometry(1, 28);
  geometry.scale(0.12, 0.12, 1);
  const end = new THREE.Vector3(side * SLEEVE.xBottom, SLEEVE.yBottom, 0);
  const top = new THREE.Vector3(side * SLEEVE.xTop, SLEEVE.yTop, 0);
  const axis = new THREE.Vector3().subVectors(end, top).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
  const centre = end.clone().addScaledVector(axis, -0.03);
  geometry.applyMatrix4(new THREE.Matrix4().compose(centre, quaternion, new THREE.Vector3(1, 1, 1)));
  return geometry;
}

function buildTeeGeometry(): GarmentGeometryMap {
  const fabric: THREE.BufferGeometry[] = [];
  const rib: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const print: THREE.BufferGeometry[] = [];

  const torso = buildSurface({
    uSegments: 96,
    vSegments: 56,
    uvScale: [3, 3.6],
    point: (u, v, target) => torsoPoint(v, u * TAU, target),
  });
  orientOutward(torso, (p) => new THREE.Vector3(p.x, 0, p.z));
  fabric.push(torso);
  lining.push(liningDisc(0.3, 0.162, 0, 0.005, 0, false));

  for (const side of [1, -1] as const) {
    const sleeve = buildSurface({
      uSegments: 56,
      vSegments: 44,
      uvScale: [2, 1.4],
      point: (u, v, target) => sleevePoint(side, v, u * TAU, target),
    });
    orientOutward(sleeve, (p) => new THREE.Vector3(p.x - side * 0.36, 0, p.z));
    fabric.push(sleeve);
    lining.push(sleeveOpeningDisc(side));
  }

  const collar = buildSurface({
    uSegments: 64,
    vSegments: 12,
    uvScale: [1.6, 0.5],
    point: (u, v, target) => collarPoint(v, u * TAU, target),
  });
  orientOutward(collar, (p) => new THREE.Vector3(p.x, 0, p.z));
  rib.push(collar);
  lining.push(liningDisc(0.108, 0.086, 0, 1.03, 0, true));

  print.push(
    buildSurfacePatch(torsoPoint, TORSO.yBottom, TORSO.yTop, {
      angleRange: [-0.6, 0.6],
      yRange: [0.4, 0.96],
      roundness: 6,
      rings: 4,
      segments: 56,
      lift: () => 0.005,
    }),
  );

  return { fabric, rib, lining, print };
}

let geometryCache: GarmentGeometryMap | null = null;

export const teeGarment: ProceduralGarmentDef = {
  defaultPalette: TEE_BONE,
  build: () => {
    geometryCache ??= buildTeeGeometry();
    return geometryCache;
  },
  materials: (palette: RecolorPalette, paletteKey: string): GarmentMaterialMap => {
    const ink = printInkFor(palette);
    return {
      fabric: createFabricMaterial(palette, paletteKey, {
        roughness: 0.86,
        sheen: 0.18,
        sheenRoughness: 0.8,
        clearcoat: 0,
        bumpScale: 0.07,
        envMapIntensity: 0.55,
      }),
      rib: createRibMaterial(palette, paletteKey, { roughness: 0.95 }),
      lining: createLiningMaterial(),
      print: createPrintMaterial(getPrintTexture("teeFront", ink), ink.ink),
    };
  },
};
