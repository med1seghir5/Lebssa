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
  ribbonGeometry,
  sampleSurface,
  superellipse,
  surfaceFrame,
  boxOnSurface,
} from "./surface";
import {
  createFabricMaterial,
  createLiningMaterial,
  createMetalMaterial,
  createPrintMaterial,
  createRibMaterial,
} from "./fabric";
import { getPrintTexture, printInkFor } from "./prints";
import type { GarmentGeometryMap, GarmentMaterialMap, ProceduralGarmentDef } from "./types";

/**
 * Casquette à visière plate (couronne à six panneaux, bouton sommité,
 * fermeture arrière, écusson brodé) dans l'esprit du concept Hellstar.
 * Base à y = 0 (sous la visière), couronne jusqu'à ~0,28 m, visière vers +z.
 */

export const CAP_BLACK: RecolorPalette = {
  shadow: "#040405",
  mid: "#151517",
  highlight: "#3a3a42",
};

const CROWN = { yBottom: 0.05, yTop: 0.25, rx: 0.235, rz: 0.255, cz: -0.02, exponent: 2.2 } as const;

function crownFactor(v: number): number {
  return Math.max(0.04, Math.pow(Math.cos(clamp01(v) * Math.PI * 0.5), 0.62));
}

function crownPoint(v: number, phi: number, target: THREE.Vector3): void {
  const y = lerp(CROWN.yBottom, CROWN.yTop, v);
  const factor = crownFactor(v);
  // Coutures des six panneaux (creux légers tous les 60°).
  const seam = Math.pow(Math.abs(Math.cos(phi * 3)), 50);
  const grow = 1 - 0.014 * seam;
  const rx = CROWN.rx * factor * grow;
  const rz = CROWN.rz * factor * grow;
  const [x, z] = superellipse(phi, rx, rz, CROWN.exponent);
  target.set(x, y, z + CROWN.cz);
}

/** Visière plate : forme extrudée puis cintrée vers le bas. */
function buildBrim(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.215, 0.06);
  shape.quadraticCurveTo(-0.262, 0.22, -0.2, 0.38);
  shape.quadraticCurveTo(-0.12, 0.49, 0, 0.49);
  shape.quadraticCurveTo(0.12, 0.49, 0.2, 0.38);
  shape.quadraticCurveTo(0.262, 0.22, 0.215, 0.06);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 14,
    steps: 1,
  });

  // Repère de la forme (x, z) → monde (x, y, z), épaisseur vers le bas.
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0.088, 0);

  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const zr = clamp01((z - 0.06) / 0.43);
    const drop = 0.062 * zr * zr + 0.02 * Math.pow(Math.abs(x) / 0.215, 2) * zr;
    position.setY(i, y - drop);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildCapGeometry(): GarmentGeometryMap {
  const fabric: THREE.BufferGeometry[] = [];
  const rib: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const print: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];

  const crown = buildSurface({
    uSegments: 120,
    vSegments: 32,
    uvScale: [3, 1.4],
    point: (u, v, target) => crownPoint(v, u * TAU, target),
  });
  orientOutward(crown, (p) => new THREE.Vector3(p.x, 0, p.z - CROWN.cz));
  fabric.push(crown);
  lining.push(liningDisc(0.2, 0.215, 0, 0.062, CROWN.cz, false));

  // Bouton sommité.
  const button = new THREE.SphereGeometry(0.024, 16, 12);
  button.scale(1, 0.55, 1);
  button.translate(0, CROWN.yTop + 0.004, CROWN.cz);
  rib.push(button);

  fabric.push(buildBrim());

  // Sangle de fermeture arrière + boucle.
  const strapSamples = sampleSurface(
    crownPoint,
    CROWN.yBottom,
    CROWN.yTop,
    (t) => ({ y: 0.09, phi: Math.PI + (t - 0.5) * 0.62 }),
    16,
  );
  rib.push(ribbonGeometry(strapSamples, 0.036, 0.005));
  const buckle = surfaceFrame(crownPoint, CROWN.yBottom, CROWN.yTop, 0.09, Math.PI);
  metal.push(boxOnSurface(buckle, 0.052, 0.03, 0.008, 0.006));

  // Écusson brodé sur le panneau frontal.
  print.push(
    buildSurfacePatch(crownPoint, CROWN.yBottom, CROWN.yTop, {
      angleRange: [-0.44, 0.44],
      yRange: [0.1, 0.225],
      roundness: 3.6,
      rings: 4,
      segments: 44,
      lift: () => 0.004,
    }),
  );

  return { fabric, rib, lining, print, metal };
}

let geometryCache: GarmentGeometryMap | null = null;

export const capGarment: ProceduralGarmentDef = {
  defaultPalette: CAP_BLACK,
  build: () => {
    geometryCache ??= buildCapGeometry();
    return geometryCache;
  },
  materials: (palette: RecolorPalette, paletteKey: string): GarmentMaterialMap => {
    const ink = printInkFor(palette);
    return {
      fabric: createFabricMaterial(palette, paletteKey, {
        roughness: 0.84,
        sheen: 0.2,
        sheenRoughness: 0.8,
        clearcoat: 0,
        bumpScale: 0.09,
        envMapIntensity: 0.6,
      }),
      rib: createRibMaterial(palette, paletteKey, { roughness: 0.94 }),
      lining: createLiningMaterial(),
      print: createPrintMaterial(getPrintTexture("capFront", ink), ink.ink),
      metal: createMetalMaterial("#c9ccd2"),
    };
  },
};
