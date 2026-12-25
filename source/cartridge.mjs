// Run with "node source/cartridge.mjs". Dimensions are in millimeters.
import { writeFile } from "node:fs/promises";
import { URL } from "node:url";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const scene = new T.Scene();
const shell = new T.Group();
shell.name = "Cartridge";
scene.add(shell);

function finish(color, roughness = 0.7, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
const plastic = finish(0xa4a4ae);
const groove = finish(0x39383e);
const lip = finish(0x767581);
const port = finish(0x13131c);
const nickel = finish(0x96949a, 0.32, 0.45);
const brass = finish(0xe7ba60, 0.32, 0.28);
const pieces = new Map();

function part(geometry, material) {
  geometry.deleteAttribute("uv");
  if (!pieces.has(material)) pieces.set(material, []);
  pieces.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
}
function box(material, x, y, z, w, h, d) {
  part(new T.BoxGeometry(w, h, d).translate(x, y, z), material);
}

function rounded(x, y, w, h, r) {
  const p = new T.Shape();
  const left = x - w / 2,
    right = x + w / 2,
    top = y + h / 2,
    bottom = y - h / 2;
  p.moveTo(left + r, bottom);
  p.lineTo(right - r, bottom);
  p.quadraticCurveTo(right, bottom, right, bottom + r);
  p.lineTo(right, top - r);
  p.quadraticCurveTo(right, top, right - r, top);
  p.lineTo(left + r, top);
  p.quadraticCurveTo(left, top, left, top - r);
  p.lineTo(left, bottom + r);
  p.quadraticCurveTo(left, bottom, left + r, bottom);
  return p;
}

// The crown and the upper edge of the label follow the same arc.
function arch(half, base, peak, r, notch = 0) {
  const p = new T.Shape();
  const height = peak - (half * half) / 300;
  const foot = half - notch;
  p.moveTo(-foot + r, base);
  p.lineTo(foot - r, base);
  p.quadraticCurveTo(foot, base, foot, base + r);
  if (notch) {
    p.lineTo(foot, base + 10);
    p.lineTo(half, base + 10);
  }
  p.lineTo(half, height - r);
  p.quadraticCurveTo(half, height, half - r, height + (r * half) / 150);
  p.quadraticCurveTo(0, peak + (half - r) ** 2 / 300, -half + r, height + (r * half) / 150);
  p.quadraticCurveTo(-half, height, -half, height - r);
  if (notch) {
    p.lineTo(-half, base + 10);
    p.lineTo(-foot, base + 10);
  }
  p.lineTo(-foot, base + r);
  p.quadraticCurveTo(-foot, base, -foot + r, base);
  return p;
}

function mold(profile, material, z, depth, bevel = 0) {
  const shape = new T.ExtrudeGeometry(profile, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  part(shape.translate(0, 0, z), material);
}

// Two beveled halves, with a real opening in each face for its label.
const front = arch(58.9, -38.9, 38.9, 1.9);
front.holes.push(arch(30.3, -34.3, 36.1, 4.1));
mold(front, plastic, 1.32, 6.58, 1.1);
mold(arch(30.1, -34.1, 35.9, 4), groove, 7.45, 0.38);
mold(arch(59, -39, 39, 2, 8), groove, -0.32, 0.64);
const back = arch(58.9, -38.9, 38.9, 1.9, 8);
back.holes.push(rounded(0, -5.5, 84, 44, 3.8));
for (const x of [-35, 35]) {
  const hole = new T.Path();
  hole.absarc(x, 28.2, 3.95, 0, 2 * Math.PI);
  back.holes.push(hole);
}
mold(back, plastic, -7.9, 6.58, 1.1);
mold(rounded(0, -5.5, 83.9, 43.9, 3.6), groove, -7.86, 0.6);

for (const side of [-1, 1]) {
  const x = side * 35;
  // The parting lines run over the crown, stopping at the screw sockets.
  box(groove, x, -2, 9, 0.68, 73.9, 0.05);
  box(groove, x, 20.5, -9, 0.69, 8.1, 0.05);
  box(groove, x, 32.95, -9, 0.69, 3.9, 0.05);
  box(groove, x, -33.25, -9, 0.69, 11.7, 0.05);
  box(groove, x, 35.89, 0, 0.68, 0.14, 16);
  box(lip, side * 51.8, -31.1, 9, 0.46, 15.8, 0.08);
  box(lip, side * 55.5, -23.25, 9, 7.8, 0.5, 0.08);

  function disc(radius, z, material, n = 24) {
    part(
      new T.CylinderGeometry(radius, radius, 0.35, n).rotateX(Math.PI / 2).translate(x, 28.2, z),
      material,
    );
  }
  disc(4, -5.9, port);
  disc(2.15, -6.23, nickel);
  disc(1.18, -6.45, groove, 6);
  disc(0.6, -6.69, nickel, 6);
}
// Rear stamp, two molded guide notches, and gold connector contacts.
mold(rounded(0, 27.6, 32, 8, 4), lip, -9.12, 0.22);
mold(rounded(0, 27.6, 30.5, 6.5, 3.25), plastic, -9.27, 0.1, 0.12);
for (const x of [-53, 53]) box(lip, x, -35.4, -0.3, 8.5, 8.3, 0.7);
box(port, 0, -40.02, 0, 89, 0.1, 10);
box(groove, 0, -40.12, 0, 83, 0.2, 2.6);
for (let pin = -23; pin <= 23; pin++) box(brass, pin * 1.68, -40.28, 0, 1.15, 0.16, 1.88);

// Batch the rigid parts by finish. The viewer shares the same mesh across all games.
for (const [material, shapes] of pieces) {
  shell.add(new T.Mesh(mergeVertices(mergeGeometries(shapes)), material));
}
function sticker(name, shape, z, reverse) {
  const geo = new T.ShapeGeometry(shape, 16);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = (position.getX(i) - min.x) / (max.x - min.x);
    const v = (position.getY(i) - min.y) / (max.y - min.y);
    uv.setXY(i, u, v);
  }
  const mesh = new T.Mesh(geo, finish(0xffffff, 0.54));
  mesh.name = name;
  mesh.position.z = z;
  if (reverse) mesh.rotation.y = Math.PI;
  shell.add(mesh);
}
sticker("Cover", arch(28.75, -32.75, 34.55, 2.7), 7.87, false);
sticker("Back", rounded(0, -5.5, 81, 41, 2.5), -7.89, true);

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const data = await new GLTFExporter().parseAsync(scene, { binary: true });
await writeFile(new URL("../dist/models/cartridge.glb", import.meta.url), new Uint8Array(data));
