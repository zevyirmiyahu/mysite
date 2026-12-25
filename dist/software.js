/* Small software rasterizer for browsers without a WebGL context. It uses the
   same triangles, interaction IDs, baked illumination and drink ingredients. */
export function fallback(canvas, meta, data, logo) {
  const ctx = canvas.getContext("2d"),
    count = meta.verts,
    mesh = new Int16Array(data, 262144, count * 8),
    buf = new Uint8Array(data, 262144, count * 16),
    norm = new Int8Array(data, 262144, count * 16);
  const index = new (meta.bytes === 2 ? Uint16Array : Uint32Array)(data, 262144 + count * 16);
  const x = new Float32Array(count),
    y = new Float32Array(count),
    z = new Float32Array(count),
    color = new Float32Array(count * 3),
    uv = new Float32Array(count * 2);
  const mask = document.createElement("canvas"),
    shadow = mask.getContext("2d");
  mask.width = mask.height = 512;
  const shades = new Uint8Array(data, 0, 262144),
    img = shadow.createImageData(512, 512);
  for (let i = 0; i < 262144; i++) img.data.set([48, 31, 23, shades[i] * 0.54], i * 4);
  shadow.putImageData(img, 0, 0);
  let print = null;
  if (logo) {
    const tex = document.createElement("canvas");
    tex.width = tex.height = 256;
    const t = tex.getContext("2d");
    t.fillStyle = "white";
    t.fillRect(0, 0, 256, 256);
    t.drawImage(logo, 0, 0, 256, 256);
    print = t.getImageData(0, 0, 256, 256).data;
  }
  const layer = document.createElement("canvas");
  const pixels = layer.getContext("2d");
  let bitmap, dep, visiblePart;
  return (s) => {
    const { width: w, height: h, angle, elev, scale: k, fill: f } = s;
    if (canvas.width !== w || canvas.height !== h || !bitmap) {
      canvas.width = w;
      canvas.height = h;
      layer.width = w;
      layer.height = h;
      bitmap = ctx.createImageData(w, h);
      dep = new Float32Array(w * h);
      if (s.kind === 1) visiblePart = new Uint8Array(w * h);
    }
    bitmap.data.fill(0);
    dep.fill(-99);
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      ce = Math.cos(elev),
      se = Math.sin(elev),
      ox = w / 2 - k * s.cx,
      oy = h / 2 + k * s.cy * ce;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.transform(k * ca, k * se * sa, k * sa, -k * se * ca, 0, 0);
    ctx.drawImage(mask, -2, -2, 4, 4);
    ctx.restore();
    for (let j = 0; j < count; j++) {
      let a = mesh[j * 8] / 15000,
        b = mesh[j * 8 + 1] / 15000,
        c = mesh[j * 8 + 2] / 15000;
      const i = j * 16,
        m = buf[i + 15] >> 4,
        g = buf[i + 15] & 15;
      const nx = norm[i + 6] / 127,
        ny = norm[i + 7] / 127,
        nz = norm[i + 8] / 127;
      const key = (Math.max(0, -0.366 * nx - 0.448 * ny + 0.815 * nz) * buf[i + 13]) / 255;
      const edge = 1 - Math.abs(nx * sa * ce - ny * ca * ce + nz * se);
      const light =
        m === 2
          ? 1.05
          : m === 13
            ? 0.93 + 0.07 * nz
            : (0.66 + 0.08 * nz + 0.44 * key) * (0.58 + (0.42 * buf[i + 12]) / 255);
      let red = buf[i + 9],
        green = buf[i + 10],
        blue = buf[i + 11];
      if (s.kind === 1 && s.selected === g && g) {
        c += s.lift;
        const rim = 7 + 58 * edge ** 3;
        red = red * 1.1 + rim;
        green = green * 1.1 + rim;
        blue *= 1.1;
      }
      if (s.kind === 0 && s.lamp) {
        const t = Math.max(0, 1 - 3 * Math.hypot(a + 0.52, b + 0.14, c - 0.72));
        red += 56 * t;
        green += 32 * t;
      }
      if (s.kind === 2) {
        const base = s.coffeeBase,
          top = s.coffeeTop;
        if (m === 7) {
          const arc = Math.atan2(a, -b) * Math.hypot(a, b);
          uv[j * 2] = 0.5 + arc / (1.313 * 0.43);
          uv[j * 2 + 1] = 0.5 + (1.563 * 0.43 - c) / (1.313 * 0.43);
        } else if (m === 4 || m === 5 || m === 14 || m === 15) {
          const ht = (c - 0.089) / 1.068;
          const taper = 1 - ((c - 0.089) * (1 - f) * 0.102) / (0.288 + c * 0.102);
          a *= taper;
          b *= taper;
          c = 0.089 + ht * f * 1.068;
          if (m === 4 || m === 5) {
            red = 255 * (base[0] + ht * (top[0] - base[0]));
            green = 255 * (base[1] + ht * (top[1] - base[1]));
            blue = 255 * (base[2] + ht * (top[2] - base[2]));
          }
        } else if (m === 3 || m === 10 || m === 13) {
          a *= 0.737 + 0.263 * f;
          b *= 0.737 + 0.263 * f;
          c = Math.max(0.089, c - (1 - f) * 1.068);
          if (m === 3) {
            red = 171 + 78 * top[0] * f;
            green = 202 + 48 * top[1] * f;
            blue = 208 + 42 * top[2] * f;
          }
        } else if (m === 12 && !s.whip && c > 2.96 * 0.43) {
          c -= 0.82 * (c - 2.96 * 0.43);
        } else if (m === 8 && !s.whip) {
          c -= 0.1 * (c - 0.089);
        }
      }
      x[j] = ox + k * (a * ca + b * sa);
      y[j] = oy - k * ((-a * sa + b * ca) * se + c * ce);
      z[j] = (a * sa - b * ca) * ce + c * se;
      const shine = edge ** 4 * 21;
      color[3 * j] = red * light + shine;
      color[3 * j + 1] = green * light + shine;
      color[3 * j + 2] = blue * light + shine;
    }
    const dst = bitmap.data;
    for (let off = 0; off < meta.count; off += 3) {
      const a = index[off],
        b = index[off + 1],
        c = index[off + 2],
        m = buf[16 * a + 15] >> 4;
      if (s.kind === 2) {
        if (f < 0.024 && (m === 4 || m === 5 || m === 10 || m >= 13)) continue;
        if (!s.whip && (m === 10 || m === 13)) continue;
        if (!s.mocha && (m === 10 || m === 15)) continue;
        if (!s.foam && m === 14) continue;
      }
      const x1 = x[a],
        y1 = y[a],
        dx = x[b] - x1,
        dy = y[b] - y1,
        ex = x[c] - x1,
        ey = y[c] - y1,
        det = dx * ey - dy * ex;
      if (Math.abs(det) < 0.007) continue;
      const left = Math.max(0, Math.ceil(Math.min(x1, x[b], x[c]))),
        right = Math.min(w - 1, Math.floor(Math.max(x1, x[b], x[c])));
      const top = Math.max(0, Math.ceil(Math.min(y1, y[b], y[c]))),
        bottom = Math.min(h - 1, Math.floor(Math.max(y1, y[b], y[c])));
      const glass = off >= meta.opaque,
        alpha = glass
          ? m === 9
            ? 0.5
            : 0.1 +
              0.43 *
                Math.pow(
                  1 -
                    Math.min(
                      1,
                      Math.abs(
                        (norm[16 * a + 6] / 127) * sa * ce -
                          (norm[16 * a + 7] / 127) * ca * ce +
                          (norm[16 * a + 8] / 127) * se,
                      ),
                    ),
                  2,
                )
          : 1;
      for (let v = top; v <= bottom; v++)
        for (let u = left; u <= right; u++) {
          const j = ((u - x1) * ey - (v - y1) * ex) / det,
            l = ((v - y1) * dx - (u - x1) * dy) / det,
            r = 1 - j - l;
          if (j < 0 || l < 0 || r < 0) continue;
          const depth = z[a] * r + z[b] * j + z[c] * l,
            idx = v * w + u;
          if (depth <= dep[idx]) continue;
          if (!glass) dep[idx] = depth;
          if (visiblePart) visiblePart[idx] = buf[16 * a + 15] & 15;
          const at = idx * 4;
          if (m === 7 && print) {
            const xx = Math.floor(256 * (uv[2 * a] * r + uv[2 * b] * j + uv[2 * c] * l)),
              yy = Math.floor(256 * (uv[2 * a + 1] * r + uv[2 * b + 1] * j + uv[2 * c + 1] * l));
            if (xx >= 0 && xx < 256 && yy >= 0 && yy < 256) {
              const pixel = (yy * 256 + xx) * 4;
              dst[at] = print[pixel];
              dst[at + 1] = print[pixel + 1];
              dst[at + 2] = print[pixel + 2];
              dst[at + 3] = 255;
              continue;
            }
          }
          for (let q = 0; q < 3; q++) {
            const value = color[a * 3 + q] * r + color[b * 3 + q] * j + color[c * 3 + q] * l;
            dst[at + q] = glass && dst[at + 3] ? dst[at + q] * (1 - alpha) + value * alpha : value;
          }
          dst[at + 3] = 255 * alpha + dst[at + 3] * (1 - alpha);
        }
    }
    pixels.putImageData(bitmap, 0, 0);
    ctx.drawImage(layer, 0, 0);
    if (visiblePart && s.selected) {
      // Redraw just the visible logo with a soft halo and a tighter outline.
      for (let i = 0; i < visiblePart.length; i++)
        if (visiblePart[i] !== s.selected) dst[4 * i + 3] = 0;
      pixels.putImageData(bitmap, 0, 0);
      ctx.save();
      ctx.shadowColor = "#f1ff00";
      ctx.shadowBlur = h * 0.037;
      ctx.drawImage(layer, 0, 0);
      ctx.shadowBlur = h * 0.008;
      ctx.drawImage(layer, 0, 0);
      ctx.restore();
    }
  };
}
