import * as T from "./vendor/three-gltf.js";

async function texture(src, w, h, paint) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  paint(ctx, image);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = "srgb";
  map.anisotropy = 4;
  return map;
}

// Frame the title and artwork from each original game menu, excluding its controls.
const covers = [
  (ctx, image) => {
    ctx.drawImage(image, 17, 42, 493, 411, 0, 30, 512, 481);
    ctx.drawImage(image, 17, 42, 493, 1, 0, 0, 512, 30);
  },
  (ctx, image) => {
    ctx.drawImage(image, 716, 32, 642, 285, 0, 0, 512, 207);
    ctx.drawImage(image, 176, 301, 791, 463, 0, 207, 512, 304);
  },
  (ctx, image) => {
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, 512, 192);
    ctx.drawImage(image, 10, 40, 545, 150, 12, 34, 488, 134);
    ctx.drawImage(image, 162, 302, 735, 459, 0, 192, 512, 319);
  },
];

function coverTexture(src, index) {
  return texture(src, 512, 600, (ctx, image) => {
    covers[index](ctx, image);
    ctx.fillStyle = "#17181b";
    ctx.fillRect(0, 511, 512, 89);
    ctx.fillStyle = "#fcfcf8";
    ctx.font = "bold 31px Arial, sans-serif";
    ctx.fillText("ZEV YIRMIYAHU", 24, 566);
    ctx.fillStyle = "#f1ff00";
    ctx.transform(1, 0, -0.5, 1, 0, 0);
    for (let i = 0; i < 3; i++) ctx.fillRect(665 + i * 35, 536, 24, 38);
  });
}

function backTexture() {
  return texture("art/java.svg", 800, 404, (ctx, image) => {
    ctx.fillStyle = "#f1efea";
    ctx.fillRect(0, 0, 800, 404);
    ctx.drawImage(image, 230, 32, 340, 340);
    ctx.fillStyle = "#b1b0af";
    for (const x of [38, 624]) {
      for (let j = 0; j < 6; j++) ctx.fillRect(x, 155 + 18 * j, 138, 5);
    }
  });
}

function lights(scene) {
  const key = new T.DirectionalLight(0xfff6ed, 1.4);
  key.position.set(-4, 6, 6);
  const rim = new T.DirectionalLight(0xc1d4ff, 2.32);
  rim.position.set(3, 4, -4);
  scene.add(key, rim, new T.HemisphereLight(0xfafaff, 0xb1b1c9, 1.44));
}

// The page keeps input and rotation running while the detailed meshes load.
export async function createCartridgeView(canvas, context, buttons) {
  const [{ scene }, back, ...labels] = await Promise.all([
    new T.GLTFLoader().loadAsync(new URL("./models/cartridge.glb", import.meta.url).href),
    backTexture(),
    ...buttons.map((button, i) => coverTexture(button.dataset.cover, i)),
  ]);
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const camera = new T.OrthographicCamera(-225, 225, 58, -58, 1, 650);
  camera.position.z = 320;
  lights(scene);
  const template = scene.getObjectByName("Cartridge");
  scene.remove(template);
  template.getObjectByName("Back").material.map = back;

  // Each copy has its own front label and pivot, but shares the shell and back.
  const models = labels.map((label, i) => {
    const model = template.clone();
    const cover = model.getObjectByName("Cover");
    cover.material = cover.material.clone();
    cover.material.map = label;
    model.position.x = (i - 1) * 150;
    const lamp = new T.PointLight(0xfff8f1, 12500, 185);
    lamp.position.set(model.position.x - 40, 63, 94);
    scene.add(model, lamp);
    return model;
  });

  function resize() {
    const width = canvas.clientWidth;
    if (!width || context.isContextLost()) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2700 / width));
    renderer.setSize(width, canvas.clientHeight, false);
    renderer.render(scene, camera);
  }

  new ResizeObserver(resize).observe(canvas);
  return (items) => {
    for (const [i, item] of items.entries()) {
      const model = models[i];
      model.rotation.set(item.tilt, item.yaw, 0);
      model.scale.setScalar(item.scale);
      model.position.y = 3.4 * item.lift;
      model.position.z = 20 * item.lift;
    }
    renderer.render(scene, camera);
  };
}
