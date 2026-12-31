export const refreshTurn = 800;
export const failureDuration = 820;
export const finishDuration = 260;

// Two tangent arcs carry a diagonal stroke from the outside of the ring and back.
export const crossStroke = 'M3.75 12a3.417 3.417 0 0 1 5.833-2.417l4.834 4.834A3.417 3.417 0 0 1 12 20.25';

function ease(time: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function drawStroke(path: SVGPathElement, time: number) {
  // The straight section occupies the middle 30% of the path.
  const from = 35 * ease(time, 30, 200) + 65 * ease(time, 450, 655);
  const to = 65 * ease(time, 0, 205) + 35 * ease(time, 490, 640);
  path.setAttribute('stroke-dashoffset', String(-from));
  path.setAttribute('stroke-dasharray', (to - from) + ' 100');
  path.setAttribute('opacity', String(Math.min(1, (to - from) / 7)));
}

export function drawRefresh(icon: SVGSVGElement, spin: number, elapsed: number, failed: boolean) {
  const ring = icon.querySelector('g')!;
  const circle = ring.querySelector('circle')!;
  const paths = icon.getElementsByTagName('path');
  const launch = ease(spin, 0, 135);
  const closeTime = failed ? 185 : 135;
  const close = ease(elapsed, 0, closeTime);
  const open = failed ? ease(elapsed, 580, failureDuration) : ease(elapsed, closeTime, finishDuration);
  const gap = 37 + 84 * launch;
  const arrow = (1 - launch) * (1 - close) + open;

  // Keep the tail moving clockwise while the leading end catches up.
  const coast = Math.min(elapsed, closeTime);
  const travel = spin ? spin + coast * (1 - coast / (2 * closeTime)) : 0;
  const angle = elapsed < closeTime
    ? 360 * travel / refreshTurn + gap * close
    : -38 * (1 - open);
  ring.setAttribute('transform', 'rotate(' + angle + ' 12 12)');
  const opening = gap * (1 - close) + 37 * open;
  circle.setAttribute('stroke-dashoffset', String(opening));
  circle.setAttribute('transform', 'rotate(' + (opening - 22.5) + ' 12 12)');
  paths[0].setAttribute('transform', 'translate(19.62 8.84) scale(' + arrow + ')');
  drawStroke(paths[1], failed ? elapsed - 55 : 0);
  drawStroke(paths[2], failed ? elapsed - 99 : 0);
  const color = failed ? ease(elapsed, 0, 165) * (1 - ease(elapsed, 555, failureDuration)) : 0;
  icon.parentElement!.style.setProperty('--refresh-error', String(color));
}
