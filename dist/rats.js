import * as T from "./vendor/three-gltf.js";

function lightScene(scene) {
  const key = new T.DirectionalLight(0xffebd9, 2.38);
  key.position.set(-3, 5, 4);
  const rim = new T.DirectionalLight(0xb1ceff, 4.1);
  rim.position.set(2, 3, -5);
  scene.add(key, rim, new T.HemisphereLight(0xf7f1ff, 0xffc0ad, 1.62));

  const surface = document.createElement("canvas");
  surface.width = surface.height = 96;
  const ctx = surface.getContext("2d");
  const shadow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  shadow.addColorStop(0, "#000e");
  shadow.addColorStop(0.55, "#0008");
  shadow.addColorStop(1, "#0000");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 96, 96);
  const material = new T.SpriteMaterial({ map: new T.CanvasTexture(surface), depthWrite: false });
  for (const x of [-1.4, 1.52]) {
    const shade = new T.Sprite(material);
    // Keep the camera-facing shadow behind the back paws.
    shade.position.set(x, -0.37, -1.6);
    shade.scale.set(3.65, 0.56, 1);
    scene.add(shade);
  }
}

function animateRat(scene, name, offset) {
  const part = (suffix) => scene.getObjectByName(name + suffix);
  const body = part("Body");
  const head = part("Head");
  const muzzle = part("Muzzle");
  const ears = [part("EarL"), part("EarR")];
  const eyes = [part("EyeL"), part("EyeR")];
  const pose = head.rotation.clone();
  const rest = muzzle.position.y;
  const twist = ears.map((ear) => ear.rotation.z);
  return (time, lookX, lookY) => {
    const t = time + offset;
    const breath = Math.sin(t * 2.7);
    const sniff = Math.sin(t * 24) * Math.pow(Math.max(0, Math.sin(t * 2.3)), 2);
    const twitch = Math.sin(t * 32) * Math.pow(Math.max(0, Math.cos(t * 1.21)), 42);
    const blink = Math.min(1, Math.abs((t % 4.7) - 2.3) * 9);
    body.scale.y = 1 + 0.014 * breath;
    muzzle.position.y = rest + sniff * 0.029;
    head.rotation.set(
      pose.x + Math.sin(t * 1.94) * 0.056 + lookY * 0.2,
      pose.y + Math.sin(t * 1.16) * 0.112 + lookX * 0.32,
      pose.z + Math.sin(t * 1.5) * 0.068 + lookX * 0.12,
    );
    ears.forEach((ear, i) => {
      ear.rotation.z = twist[i] + twitch * (i ? 0.19 : -0.09);
      eyes[i].scale.y = 0.07 + blink * 0.93;
    });
  };
}

function showNames(frame, canvas) {
  const [coffee, poppy] = frame.querySelectorAll(".tip");
  const image = frame.querySelector("img");
  // Use the still's silhouettes so small head movements won't flicker the labels.
  const mask = document.createElement("canvas");
  mask.width = 280;
  mask.height = 120;
  const ctx = mask.getContext("2d");
  let pixels;
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || !image.naturalWidth) return;
    if (!pixels) {
      ctx.drawImage(image, 0, 0, mask.width, mask.height);
      pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
    }
    const x = Math.floor((event.offsetX / canvas.clientWidth) * mask.width);
    const y = Math.floor((event.offsetY / canvas.clientHeight) * mask.height);
    const overRat = pixels[(y * mask.width + x) * 4 + 3] > 224;
    coffee.hidden = !overRat || x >= mask.width / 2;
    poppy.hidden = !overRat || x < mask.width / 2;
  });
  canvas.addEventListener("pointerleave", () => {
    coffee.hidden = poppy.hidden = true;
  });
}

export async function mountRats(frame, animateVisible) {
  const canvas = frame.querySelector("canvas");
  showNames(frame, canvas);
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const { scene } = await new T.GLTFLoader().loadAsync(
    new URL("./models/rats.glb", import.meta.url).href,
  );
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const camera = new T.OrthographicCamera(-3.5, 3.5, 1.5, -1.5, 0.1, 25);
  camera.position.set(0, 3.55, 12);
  camera.lookAt(0, 1.155, 0);
  scene.traverse((node) => {
    if (node.isMesh && node.material.roughness > 0.5) node.material.flatShading = true;
  });
  lightScene(scene);
  const seated = animateRat(scene, "Black", 0);
  const exploring = animateRat(scene, "Hooded", 2.92);
  let time = 0,
    x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;

  function resize() {
    if (!canvas.clientWidth || context.isContextLost()) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.render(scene, camera);
    frame.classList.add("ready");
  }
  canvas.addEventListener("webglcontextlost", () => frame.classList.remove("ready"));
  canvas.addEventListener("webglcontextrestored", resize);
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Let both rats follow a passing pointer, easing back into their idle poses.
  function follow(event) {
    targetX = (event.offsetX / canvas.clientWidth) * 2 - 1;
    targetY = (event.offsetY / canvas.clientHeight) * 2 - 1;
  }
  canvas.addEventListener("pointermove", follow);
  canvas.addEventListener("pointerdown", follow);
  canvas.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
  });
  animateVisible(canvas, context, 30, (seconds) => {
    time += seconds;
    const ease = 1 - Math.exp(-seconds * 6);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    seated(time, x, y);
    exploring(time * 0.87, x, y);
    renderer.render(scene, camera);
  });
}
