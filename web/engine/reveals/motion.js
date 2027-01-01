/** Step response of a damped spring, sampled into a CSS linear() curve. */
export function spring(damping, stiffness, samples = 26) {
  const wd = stiffness * Math.sqrt(1 - damping * damping);
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples;
    const v = 1 - Math.exp(-damping * stiffness * t) * (Math.cos(wd * t) + ((damping * stiffness) / wd) * Math.sin(wd * t));
    return Number(v.toFixed(3));
  });
  points[0] = 0;
  points[samples] = 1;
  return `linear(${points.join(',')})`;
}

export const SPRING = spring(0.58, 13);
export const SETTLE = spring(0.86, 9);
export const GLIDE = 'cubic-bezier(.22,1,.36,1)';
