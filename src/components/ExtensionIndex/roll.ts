export const rollDuration = 400;

export function createRollFrame(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  const sheet = document.createElement('canvas').getContext('2d');
  const curl = document.createElement('canvas').getContext('2d');
  if (!ctx || !sheet || !curl) return;

  const scale = Math.min(window.devicePixelRatio, 2);
  const bounds = canvas.getBoundingClientRect();
  const w = canvas.width = Math.round(bounds.width * scale);
  const h = canvas.height = Math.round(bounds.height * scale);
  if (!w || !h) return;
  const zoom = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const width = image.naturalWidth * zoom, height = image.naturalHeight * zoom;
  const drawFlat = (target: CanvasRenderingContext2D) =>
    target.drawImage(image, (w - width) / 2, (h - height) / 2, width, height);

  // Work in coordinates perpendicular and parallel to the diagonal roll.
  const nx = 0.8, ny = 0.6;
  const angle = Math.atan2(nx, -ny);
  const length = sheet.canvas.width = Math.ceil(w * nx + h * ny);
  const span = sheet.canvas.height = Math.ceil(w * ny + h * nx);
  sheet.setTransform(nx, -ny, ny, nx, 0, w * ny);
  sheet.beginPath();
  sheet.rect(0, 0, w, h);
  sheet.clip();
  drawFlat(sheet);

  const maxRadius = Math.min(h * 0.21, length * 0.085, 36 * scale);
  const columns = curl.canvas.width = Math.ceil(maxRadius) * 2;
  curl.canvas.height = span;
  const arcs = Array.from({length: columns}, (_, x) => Math.asin(2 * (x + 0.5) / columns - 1));
  const strip = (x: number, u: number) =>
    curl.drawImage(sheet.canvas, u - 0.5, 0, 1, span, x, 0, 1, span);
  const light = curl.createLinearGradient(0, 0, curl.canvas.width, 0);
  light.addColorStop(0, 'rgba(0,0,0,.62)');
  light.addColorStop(0.24, 'rgba(0,0,0,.12)');
  light.addColorStop(0.58, 'rgba(255,255,255,.18)');
  light.addColorStop(0.78, 'rgba(255,255,255,.55)');
  light.addColorStop(1, 'rgba(0,0,0,.55)');

  return (time: number) => {
    ctx.resetTransform();
    ctx.clearRect(0, 0, w, h);
    if (time <= 0 || time >= 1) {
      canvas.parentElement?.style.removeProperty('--curl-light');
      if (time >= 1) drawFlat(ctx);
      return;
    }
    const progress = time * (1 + time * (1 - time));
    const edge = progress * (length + maxRadius) - maxRadius;
    const radius = maxRadius * Math.sqrt(1 - progress);
    const stop = (distance: number) => (edge + distance * radius) / length * 100 + '%';
    canvas.parentElement?.style.setProperty('--curl-light',
      `linear-gradient(${angle}rad, #000 ${stop(-1)}, #000b ${stop(-0.55)}, #0009 ${stop(0.62)}, #000 ${stop(1)})`);
    ctx.setTransform(nx, ny, -ny, nx, w * ny * ny, -w * nx * ny);
    if (edge > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, edge, span);
      ctx.clip();
      ctx.resetTransform();
      drawFlat(ctx);
      ctx.restore();
    }

    const shadow = ctx.createLinearGradient(edge - radius * 1.5, 0, edge + radius * 1.7, 0);
    shadow.addColorStop(0, 'transparent');
    shadow.addColorStop(0.5, 'rgba(0,0,0,.6)');
    shadow.addColorStop(1, 'transparent');
    ctx.fillStyle = shadow;
    ctx.fillRect(edge - radius * 1.5, 0, radius * 3.2, span);

    // Map each projected column to the arc length on both faces of the cylinder.
    curl.clearRect(0, 0, columns, span);
    for (let x = 0; x < columns; x++) {
      const arc = arcs[x];
      if (arc > 0) strip(x, edge + radius * arc);
      strip(x, edge + radius * (Math.PI - arc));
    }
    curl.globalCompositeOperation = 'source-atop';
    curl.fillStyle = light;
    curl.fillRect(0, 0, columns, span);
    curl.globalCompositeOperation = 'source-over';
    ctx.drawImage(curl.canvas, edge - radius, 0, 2 * radius, span);
  };
}
