const ovLens = (w, h, r, b) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    const ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay), d = r - l - Math.min(Math.max(qx, qy), 0);
    let nx = l ? ax / l : (qx > qy ? 1 : 0), ny = l ? ay / l : (qx > qy ? 0 : 1); nx *= Math.sign(px); ny *= Math.sign(py);
    const k = d < b ? Math.pow(1 - Math.max(d, 0) / b, 2.2) : 0, i = (y * w + x) * 4;
    im.data[i] = 128 - nx * k * 127; im.data[i + 1] = 128 - ny * k * 127; im.data[i + 2] = 128; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
};
const ovChromium = () => typeof navigator !== 'undefined' && !!navigator.userAgentData;
