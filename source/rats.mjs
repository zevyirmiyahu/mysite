// Run with "node source/rats.mjs" to regenerate the two articulated models.
import { writeFile } from "node:fs/promises";
import { URL } from "node:url";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const scene = new T.Scene();
function paint(color, roughness = 0.87) {
  return new T.MeshStandardMaterial({ color, roughness });
}
const black = paint(0x282938);
const velvet = paint(0x393849);
const white = paint(0xe9e3df);
const pink = paint(0xffa097);
const blush = paint(0xe4727e);
const tailPink = paint(0xee9091);
const eye = paint(0x0c0810, 0.24);
const lid = paint(0x110e18);
const shine = new T.MeshBasicMaterial({ color: 0xfffdf0 });
const whisker = paint(0xe6d3c6);
const ball = new T.SphereGeometry(1, 14, 10);
const bead = new T.SphereGeometry(1, 10, 7);

function joint(parent, name, x, y, z) {
  const part = new T.Group();
  part.position.set(x, y, z);
  part.name = name;
  parent.add(part);
  return part;
}

function mesh(parent, shape, material) {
  const piece = new T.Mesh(shape, material);
  parent.add(piece);
  return piece;
}

function oval(parent, material, x, y, z, w, h, d) {
  const piece = mesh(parent, Math.max(w, h, d) < 0.12 ? bead : ball, material);
  piece.position.set(x, y, z);
  piece.scale.set(w, h, d);
  return piece;
}

// Cross-sections perpendicular to the nose. Each row gives depth, height
// of the center, half width and half height.
function sculpt(parent, material, rings) {
  const points = [],
    faces = [];
  const sides = 16;
  rings.forEach(([z, y, w, h], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides;
      points.push(w * Math.cos(a), y + h * Math.sin(a), z);
      if (!i) continue;
      const p = (i - 1) * sides + j,
        q = (i - 1) * sides + ((j + 1) % sides);
      faces.push(p, q, p + sides, q, q + sides, p + sides);
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

function curve(parent, material, points, base, tip = base) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const segments = (points.length - 1) * 4;
  const shape = new T.TubeGeometry(path, segments, base, 7);
  // Taper each ring toward the end of the path.
  const pos = shape.getAttribute("position");
  const v = new T.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = path.getPointAt(t);
    for (let j = 0; j < 8; j++) {
      const k = i * 8 + j;
      v.fromBufferAttribute(pos, k).lerp(center, t * (1 - tip / base));
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return mesh(parent, shape, material);
}

function face(parent, name, y, z, yaw, tilt) {
  const head = joint(parent, name + "Head", 0, y, z);
  head.rotation.set(-0.12, yaw, tilt);
  sculpt(head, black, [
    [-0.64, 0, 0, 0],
    [-0.55, 0, 0.37, 0.36],
    [-0.35, 0, 0.59, 0.53],
    [-0.12, 0, 0.69, 0.607],
    [0.15, -0.008, 0.7, 0.57],
    [0.36, -0.044, 0.617, 0.493],
    [0.55, -0.09, 0.49, 0.397],
    [0.69, -0.15, 0.38, 0.295],
    [0.86, -0.2, 0.231, 0.192],
    [0.96, -0.19, 0.12, 0.107],
    [1, -0.19, 0, 0],
  ]);
  const muzzle = joint(head, name + "Muzzle", 0, -0.198, 0.91);
  oval(muzzle, blush, 0, 0.025, 0.103, 0.122, 0.084, 0.083);
  oval(muzzle, pink, -0.023, 0.064, 0.16, 0.041, 0.02, 0.023);

  for (const s of [-1, 1]) {
    const side = s === 1 ? "R" : "L";
    // Cupped ear with a dark outer rim and a fold at its base.
    const ear = joint(head, name + "Ear" + side, s * 0.46, 0.32, -0.06);
    ear.rotation.set(-0.2, s * 0.47, -s * 0.49);
    oval(ear, black, 0, 0.164, 0, 0.296, 0.338, 0.116);
    oval(ear, pink, 0, 0.184, 0.046, 0.245, 0.273, 0.102);
    oval(ear, blush, 0, 0.149, 0.083, 0.191, 0.201, 0.079);
    oval(ear, pink, -s * 0.067, 0.053, 0.13, 0.084, 0.093, 0.045);

    const eyes = joint(head, name + "Eye" + side, s * 0.457, 0.051, 0.506);
    eyes.rotation.y = s * 0.67;
    oval(eyes, lid, 0, 0, 0, 0.175, 0.183, 0.071);
    oval(eyes, eye, 0, 0, 0.033, 0.155, 0.163, 0.115);
    oval(eyes, shine, -0.037, 0.066, 0.131, 0.046, 0.047, 0.027);
    oval(eyes, shine, 0.052, -0.031, 0.141, 0.019, 0.019, 0.012);

    oval(muzzle, velvet, s * 0.089, -0.06, -0.059, 0.142, 0.109, 0.129);
    curve(
      muzzle,
      lid,
      [
        [0, -0.047, 0.096],
        [s * 0.044, -0.087, 0.07],
        [s * 0.122, -0.08, 0.06],
      ],
      0.013,
      0.006,
    );
    for (let i = -1; i <= 1; i++) {
      curve(
        muzzle,
        whisker,
        [
          [s * 0.158, -0.033 + i * 0.039, -0.005],
          [s * 0.443, -0.006 + i * 0.098, 0.007],
          [s * (0.78 - Math.abs(i) * 0.078), -0.038 + i * 0.177, -0.092],
        ],
        0.012,
        0.004,
      );
    }
  }
}

function paw(parent, x, y, z, scale, angle) {
  const foot = joint(parent, "", x, y, z);
  foot.scale.setScalar(scale);
  foot.rotation.y = angle;
  oval(foot, pink, 0, 0, 0, 0.152, 0.089, 0.207);
  for (let i = -1; i <= 1; i++) {
    oval(
      foot,
      pink,
      i * 0.088,
      -0.012,
      0.13,
      0.055,
      0.063,
      0.143 - Math.abs(i) * 0.029,
    ).rotation.y = i * 0.12;
  }
}

function seated() {
  const rat = joint(scene, "Black", -1.398, 0, 0);
  rat.rotation.y = 0.54;
  const body = joint(rat, "BlackBody", 0, 0, 0);
  sculpt(body, black, [
    [-0.97, 0.65, 0, 0],
    [-0.85, 0.61, 0.405, 0.424],
    [-0.59, 0.68, 0.631, 0.626],
    [-0.32, 0.764, 0.736, 0.72],
    [0, 0.83, 0.752, 0.789],
    [0.3, 0.865, 0.667, 0.769],
    [0.58, 0.872, 0.53, 0.66],
    [0.742, 0.868, 0.345, 0.437],
    [0.802, 0.91, 0, 0],
  ]);
  for (const s of [-1, 1]) {
    oval(rat, black, 0.48 * s, 0.407, -0.03, 0.372, 0.397, 0.546);
    oval(rat, black, 0.51 * s, 0.165, 0.251, 0.221, 0.135, 0.253);
    paw(rat, 0.53 * s, 0.1, 0.439, 1.18, s * 0.26);
    oval(body, black, 0.431 * s, 0.902, 0.588, 0.178, 0.352, 0.175).rotation.set(
      -0.92,
      0,
      -s * 0.52,
    );
    paw(body, 0.21 * s, 0.756, 0.844, 0.83, -s * 0.93);
  }
  face(body, "Black", 1.631, 0.39, -0.214, 0.058);
  curve(
    scene,
    tailPink,
    [
      [-1.7, 0.285, -0.53],
      [-2.28, 0.121, -0.627],
      [-2.885, 0.084, -0.58],
      [-3.18, 0.066, -0.055],
      [-2.983, 0.047, 0.475],
      [-2.5, 0.043, 0.752],
      [-2.315, 0.031, 1.113],
      [-2.555, 0.026, 1.35],
    ],
    0.098,
    0.016,
  );
}

function exploring() {
  const rat = joint(scene, "Hooded", 1.57, 0, -0.078);
  rat.rotation.y = -0.91;
  const body = joint(rat, "HoodedBody", 0, 0, 0);
  sculpt(body, white, [
    [-1.31, 0.63, 0, 0],
    [-1.208, 0.652, 0.39, 0.392],
    [-0.998, 0.704, 0.607, 0.578],
    [-0.736, 0.729, 0.756, 0.659],
    [-0.36, 0.767, 0.794, 0.701],
    [0, 0.772, 0.734, 0.656],
    [0.286, 0.76, 0.624, 0.592],
    [0.49, 0.742, 0.483, 0.433],
    [0.65, 0.73, 0, 0],
  ]);
  sculpt(body, black, [
    [-0.05, 0.932, 0, 0],
    [0.066, 0.81, 0.693, 0.626],
    [0.22, 0.806, 0.69, 0.607],
    [0.532, 0.813, 0.639, 0.595],
    [0.937, 0.817, 0.505, 0.451],
    [1.164, 0.836, 0, 0],
  ]);
  for (const s of [-1, 1]) {
    oval(rat, white, s * 0.503, 0.426, -0.606, 0.342, 0.413, 0.546);
    paw(rat, 0.551 * s, 0.09, -0.2, 1, s * 0.32);
    oval(rat, black, s * 0.369, 0.374, 0.617, 0.186, 0.34, 0.19).rotation.x = -0.28;
    paw(rat, 0.37 * s, 0.083, 0.802, 0.91, s * 0.19);
  }
  face(body, "Hooded", 1.072, 0.976, 0.502, -0.093);
  curve(
    scene,
    tailPink,
    [
      [2.161, 0.313, -0.67],
      [2.603, 0.134, -0.598],
      [3.059, 0.081, -0.276],
      [3.2, 0.056, 0.225],
      [2.801, 0.047, 0.82],
      [2.311, 0.042, 1.013],
      [1.986, 0.02, 0.92],
    ],
    0.098,
    0.016,
  );
}

seated();
exploring();

// GLTFExporter uses the browser FileReader API to pack the binary buffer.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const data = await new GLTFExporter().parseAsync(scene, { binary: true });
await writeFile(new URL("../dist/models/rats.glb", import.meta.url), new Uint8Array(data));
