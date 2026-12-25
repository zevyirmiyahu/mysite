// Extra cup parts in the original Blender coordinates. Run with node source/ingredients.mjs.
import { Buffer } from "node:buffer";
import { writeFile } from "node:fs/promises";
import { URL } from "node:url";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const parts = [];
const ice = 3,
  foam = 14,
  chocolate = 15;
function add(geometry, material, color, roughness) {
  geometry.deleteAttribute("uv");
  parts.push({ mesh: mergeVertices(geometry), material, color, roughness });
}

// Fill the opening between the original ice cubes, leaving room for the straw.
for (const [x, y, z, size, turn] of [
  [-0.32, -0.18, 2.71, 0.41, 0.6],
  [0.12, -0.38, 2.67, 0.4, -0.3],
  [0.42, 0.03, 2.68, 0.35, 0.9],
  [-0.27, 0.3, 2.69, 0.4, -0.5],
  [0.17, 0.48, 2.72, 0.36, 0.4],
]) {
  const cube = new RoundedBoxGeometry(size, size, size * 0.9, 1, 0.034);
  cube
    .rotateX(turn * 0.52)
    .rotateY(0.28)
    .rotateZ(turn)
    .translate(x, y, z);
  add(cube, ice, [247, 221, 188], 36);
}

// A rounded collar of cold foam, independent of the optional whipped topping.
const profile = [
  [0.87, 2.31],
  [0.888, 2.32],
  [0.923, 2.69],
  [0.925, 2.75],
  [0.914, 2.78],
  [0.885, 2.795],
  [0.78, 2.802],
  [0.52, 2.795],
  [0, 2.8],
];
const cap = new T.LatheGeometry(
  profile.map(([r, z]) => new T.Vector2(r, z)),
  96,
);
cap.rotateX(Math.PI / 2);
const points = cap.attributes.position;
for (let i = 0; i < points.count; i++) {
  const a = Math.atan2(points.getY(i), points.getX(i));
  if (points.getZ(i) < 2.4)
    points.setZ(i, points.getZ(i) + 0.032 * Math.sin(5 * a) + 0.018 * Math.sin(9 * a));
}
add(cap, foam, [255, 240, 213], 222);

// Wind a thin ribbon of chocolate around the inside wall of the tapered cup.
const path = [];
for (let i = 0; i < 240; i++) {
  const a = (2 * Math.PI * i) / 240;
  const z =
    2.5 +
    0.075 * Math.cos(4 * a) +
    0.06 * Math.sin(7 * a) -
    (0.25 + 0.15 * Math.cos(3 * a)) * Math.pow(0.5 + 0.5 * Math.sin(10 * a), 8);
  const r = 0.664 + (z - 0.235) * 0.102 - 0.006;
  path.push(new T.Vector3(r * Math.cos(a), r * Math.sin(a), z));
}
add(
  new T.TubeGeometry(new T.CatmullRomCurve3(path, true), 360, 8 / 300, 8, true),
  chocolate,
  [91, 38, 22],
  50,
);

// Same 16-byte vertices as pack.py, followed by local 16-bit triangle indices.
const size = parts.reduce((n, p) => n + p.mesh.attributes.position.count, 0);
const vertices = Buffer.alloc(4 + size * 16);
vertices.writeUInt32LE(size);
const indices = [];
let start = 0;
for (const { mesh, material, color, roughness } of parts) {
  const { position, normal } = mesh.attributes;
  for (let j = 0; j < position.count; j++) {
    const offset = 4 + 16 * (start + j);
    for (let k = 0; k < 3; k++) {
      vertices.writeInt16LE(Math.round(position.array[j * 3 + k] * 0.43 * 15000), offset + 2 * k);
      vertices.writeInt8(Math.round(normal.array[j * 3 + k] * 127), offset + 6 + k);
    }
    vertices.set([...color, 255, 255, roughness, (material << 4) | 1], offset + 9);
  }
  for (const index of mesh.index.array) indices.push(index + start);
  start += position.count;
}
const faces = Buffer.alloc(indices.length * 2);
indices.forEach((value, i) => faces.writeUInt16LE(value, 2 * i));
await writeFile(
  new URL("../dist/models/ingredients.dat", import.meta.url),
  gzipSync(Buffer.concat([vertices, faces])),
);
