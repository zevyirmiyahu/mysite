import * as T from "./vendor/three-gltf.js";

// The original GLB contains the meshes and materials. Lights and the two
// soft glows were part of the viewer, so we restore them separately.
function lightCave(scene) {
  const key = new T.DirectionalLight(0xffeada, 2.18);
  key.position.set(5, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.02;
  key.shadow.bias = -0.00044;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 9, bottom: -7, near: 0.3, far: 36 });
  key.shadow.camera.updateProjectionMatrix();
  const rim = new T.DirectionalLight(0x98baff, 2.7);
  rim.position.set(-6, 5, -9);
  scene.add(key, rim, new T.HemisphereLight(0xffebff, 0xeb9efe, 1.62));

  function light(x, y, z, color, power, reach) {
    const lamp = new T.PointLight(color, power, reach);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    return lamp;
  }
  light(-0.65, 2.4, 1.7, 0xffa140, 9, 5.4);
  light(1.72, 2.23, 0.84, 0xffbc61, 7, 4.4);
  light(0.61, 2.03, -2.31, 0x32d9ff, 11, 5.8);

  const surface = document.createElement("canvas");
  surface.width = surface.height = 96;
  const ctx = surface.getContext("2d");
  const halo = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  halo.addColorStop(0, "white");
  halo.addColorStop(0.14, "#fff9");
  halo.addColorStop(0.42, "#fff3");
  halo.addColorStop(1, "#fff0");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 96, 96);
  const map = new T.CanvasTexture(surface);
  function glow(x, y, z, size, color, opacity) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
  }
  glow(0.61, 1.87, -2.46, 3.1, 0x31c2ff, 0.39);
  glow(0.77, 0.43, 1.99, 1.91, 0x32e4ff, 0.33);
  return light(0, 2.4, 3.9, 0xffe3af, 0, 6);
}

// The exporter grouped the 20 droplets in a single mesh at time zero.
// Offset each droplet as a unit, relative to that saved pose.
function animateSpray(scene) {
  const positions = scene.getObjectByName("Spray").children[0].geometry.attributes.position;
  const original = positions.array.slice();
  const count = 20;
  const stride = positions.count / count;
  return (time) => {
    for (let i = 0; i < count; i++) {
      const dy = 0.069 * (Math.sin(time * 5 + 3.3 * i) - Math.sin(3.3 * i));
      for (let j = i * stride; j < (i + 1) * stride; j++) {
        positions.setY(j, original[j * 3 + 1] + dy);
      }
    }
    positions.needsUpdate = true;
  };
}

function caveCamera(scene, canvas) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  const center = new T.Vector3(0, 3, 0);
  const vertices = [];
  const point = new T.Vector3();
  scene.updateMatrixWorld();
  scene.getObjectByName("Diorama").traverse((mesh) => {
    if (!mesh.isMesh || mesh.material.transparent) return;
    mesh.castShadow = mesh.receiveShadow = true;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).sub(center);
      vertices.push(point.x, point.y, point.z);
    }
  });

  // Fit the projected silhouette, keeping the mountain and base in frame
  // from every angle without zooming out to include an empty bounding box.
  function fit(yaw, pitch, zoom) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw);
    const u = Math.cos(pitch),
      v = Math.sin(pitch);
    camera.position
      .set(b * u, v, a * u)
      .multiplyScalar(48)
      .add(center);
    camera.lookAt(center);
    let left = Infinity,
      right = -Infinity,
      top = -Infinity,
      bottom = Infinity;
    for (let i = 0; i < vertices.length; i += 3) {
      const x = vertices[i],
        y = vertices[i + 1],
        z = vertices[i + 2];
      const px = a * x - b * z;
      const py = u * y - v * (b * x + a * z);
      left = Math.min(left, px);
      right = Math.max(right, px);
      bottom = Math.min(bottom, py);
      top = Math.max(top, py);
    }
    const ratio = canvas.width / canvas.height;
    const h = Math.max((right - left) / ratio, top - bottom) / (2 * 0.935 * zoom);
    const midX = (right + left) / 2,
      midY = (top + bottom) / 2;
    camera.left = midX - h * ratio;
    camera.right = midX + h * ratio;
    camera.top = midY + h;
    camera.bottom = midY - h;
    camera.updateProjectionMatrix();
  }
  return { camera, fit };
}

export async function mountCave(frame, animateVisible) {
  const canvas = frame.querySelector("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return; // The still of the same model stays visible.
  const { scene } = await new T.GLTFLoader().loadAsync(
    new URL("./models/cave.glb", import.meta.url).href,
  );
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const lamp = lightCave(scene);
  const spray = animateSpray(scene);
  const { camera, fit } = caveCamera(scene, canvas);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const zoomIn = frame.querySelector(".zoom-in");
  const zoomOut = frame.querySelector(".zoom-out");
  const expand = frame.querySelector(".expand");
  const container = frame.parentElement;
  const dialog = document.querySelector("#cave-view");
  const initial = { yaw: 0.26, pitch: 0.245, zoom: 1 };
  let { yaw, pitch, zoom } = initial;
  let drag,
    phase = 0,
    time = 0;

  function draw() {
    renderer.render(scene, camera);
  }
  function positionCamera() {
    // Start at the original right-hand view. Ease 30° left and back,
    // keeping the user's manual rotation separate from the sweep.
    const offset = (Math.PI / 12) * (Math.cos(phase) - 1);
    fit(yaw + offset, pitch, zoom);
  }
  function update() {
    pitch = Math.max(0.04, Math.min(1.36, pitch));
    zoom = Math.max(0.7, Math.min(2.5, zoom));
    zoomOut.disabled = zoom <= 0.7;
    zoomIn.disabled = zoom >= 2.5;
    positionCamera();
    draw();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    update();
  }
  function reset() {
    ({ yaw, pitch, zoom } = initial);
    phase = 0;
    lamp.intensity = 0;
    update();
  }
  frame.addEventListener("orient", reset);
  zoomIn.onclick = () => {
    zoom *= 1.2;
    update();
  };
  zoomOut.onclick = () => {
    zoom /= 1.2;
    update();
  };
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? 0.48 : 0.16;
    switch (e.key) {
      case "ArrowLeft":
        yaw -= step;
        break;
      case "ArrowRight":
        yaw += step;
        break;
      case "ArrowUp":
        pitch += step;
        break;
      case "ArrowDown":
        pitch -= step;
        break;
      case "=":
      case "+":
        zoom *= 1.2;
        break;
      case "-":
        zoom /= 1.2;
        break;
      case "Home":
        e.preventDefault();
        reset();
        return;
      default:
        return;
    }
    e.preventDefault();
    update();
  };
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.classList.add("held");
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return;
    const { clientWidth: w, clientHeight: h } = canvas;
    lamp.position.set(((2 * e.offsetX) / w - 1) * 5, 2.4 - ((2 * e.offsetY) / h - 1) * 4, 3.9);
    lamp.intensity = 9;
    if (drag) {
      yaw = drag.yaw - ((e.clientX - drag.x) * 5.1) / w;
      pitch = drag.pitch + ((e.clientY - drag.y) * 2) / h;
      update();
    } else if (motion.matches) draw();
  };
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    canvas.classList.remove("held");
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;
  canvas.onpointerleave = () => {
    lamp.intensity = 0;
    if (motion.matches) draw();
  };
  expand.onclick = () => {
    container.style.minHeight = container.offsetHeight + "px";
    dialog.append(frame);
    dialog.showModal();
    canvas.focus({ preventScroll: true });
    resize();
  };
  dialog.onclose = () => {
    container.append(frame);
    container.style.minHeight = "";
    expand.focus({ preventScroll: true });
    resize();
  };
  canvas.addEventListener("webglcontextlost", () => {
    frame.classList.remove("ready");
    if (dialog.open) dialog.close();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.shadowMap.needsUpdate = true;
    resize();
    frame.classList.add("ready");
  });
  new ResizeObserver(resize).observe(canvas);
  resize();
  frame.classList.add("ready");
  animateVisible(canvas, context, 30, (seconds) => {
    time += seconds;
    spray(time);
    if (!drag) {
      phase += (Math.PI * seconds) / 10;
      positionCamera();
    }
    draw();
  });
}
