import { useEffect, useRef } from 'react';
import { createSpray, type Spray } from './spray';

type Effect = 'bubble' | 'burst' | 'final' | 'three' | 'champ' | 'duel' | 'ko';
type Context = CanvasRenderingContext2D;
const circle = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

function sparkle(g: Context, x: number, y: number, r: number) {
  g.beginPath();
  g.moveTo(x - r, y);
  g.quadraticCurveTo(x, y, x, y - r * 1.3);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r * 1.3);
  g.quadraticCurveTo(x, y, x - r, y);
  g.fill();
}

// Bake the thin film and softbox reflections once. Only the position, tilt
// and slight surface oscillation of each bubble change between frames.
function film(size: number) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  const g = image.getContext('2d')!;
  g.translate(size / 2, size / 2);
  g.scale(size * 0.48, size * 0.48);
  const shell = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [pos, tone] of [
    [0, '#051b4200'],
    [0.65, '#3942be12'],
    [0.83, '#5ac7ff24'],
    [0.93, '#b391fe55'],
    [0.97, '#70eafc99'],
    [0.992, '#f5fcffee'],
    [1, '#bbd7ff44'],
  ] as const)
    shell.addColorStop(pos, tone);
  g.fillStyle = shell;
  g.beginPath();
  g.arc(0, 0, 1, 0, circle);
  g.fill();
  g.lineCap = 'round';
  const arc = (r: number, a: number, b: number, width: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, r, a, b);
    g.stroke();
  };
  // Different thickness around the rim gives a broken spectrum of reflected light.
  g.globalCompositeOperation = 'lighter';
  for (const [a, b, color] of [
    [0.12, 1.43, '#ff3e96'],
    [1.24, 2.41, '#ff9933'],
    [2.25, 3.24, '#247cfa'],
    [3.38, 4.75, '#26c7e4'],
    [4.8, 5.95, '#9224ff'],
  ] as const) {
    for (let i = 0; i < 24; i++) {
      g.globalAlpha = 0.048;
      arc(0.975 - i * 0.006, a + i * 0.018, b - i * 0.018, 0.054, color);
    }
    g.globalAlpha = 0.6;
    arc(0.972, a, b, 0.012, color);
  }
  g.globalAlpha = 1;
  arc(0.902, 3.64, 4.13, 0.05, '#bdeaff99');
  arc(0.89, 3.76, 4.05, 0.024, '#ffffff');
  arc(0.89, 4.21, 4.29, 0.044, '#ffffffdd');
  arc(0.956, 5.47, 5.9, 0.022, '#ffe7ffca');
  arc(0.931, 0.6, 1.16, 0.032, '#ffc3e87f');
  arc(0.86, 1.54, 2.26, 0.018, '#fff8d35f');
  arc(0.96, 2.55, 2.81, 0.025, '#c4e9ffad');
  g.fillStyle = '#fff';
  sparkle(g, -0.685, -0.67, 0.068);
  return image;
}

const foil = ['#ffe9a0', '#ffc655', '#f4a426', '#fff8dc', '#77e2c3', '#2ad8a1', '#fff2a8'];
function createShow(kind: Effect) {
  const burst = kind === 'burst';
  const soap = kind === 'bubble' || burst;
  const glitter = kind === 'final' || kind === 'three' || kind === 'champ' || burst;
  const filmLarge = soap ? film(960) : null;
  const filmSmall = soap ? film(224) : null;
  const random = Math.random;
  const bubbles = Array.from({ length: 48 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * (0.19 + random() * 0.36),
    y: random() * 1.3,
    r: i < 8 ? 0.065 + random() * 0.065 : 0.009 + random() ** 2 * 0.04,
    phase: random() * circle,
    speed: 0.055 + random() * 0.11,
  }));
  const total = kind === 'three' ? 110 : kind === 'final' ? 310 : 235;
  const confetti = glitter
    ? Array.from({ length: total }, (_, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const cannon = i < total * 0.58;
        return {
          cannon,
          side,
          x: cannon ? 0.5 - side * 0.53 : random(),
          y: cannon ? 0.87 : -0.06 - random() * 0.28,
          vx: cannon ? side * (0.22 + random() * 0.86) : side * 0.09 * random(),
          vy: cannon ? -(0.85 + random() * 1.48) : random() * 0.24,
          at:
            (burst ? 0.44 : 0.12) +
            (cannon ? random() * 0.27 : random() * (kind === 'final' ? 6.8 : 3.8)),
          size: 0.006 + random() * 0.012,
          spin: 4 + random() * 8,
          phase: random() * circle,
          color: foil[i % foil.length],
        };
      })
    : [];
  const sparks = Array.from({ length: 132 }, (_, i) => ({
    angle: random() * circle,
    speed: 0.25 + random() * 0.7,
    phase: random() * circle,
    x: random(),
    y: random(),
    size: 0.0015 + random() * 0.005,
    duration: 0.55 + random() * 0.65,
    color: kind === 'ko' ? (i % 2 ? '#ff7034' : '#ffd187') : i % 2 ? '#a2faff' : '#ffe096',
  }));
  return (g: Context, t: number, w: number, h: number) => {
    const u = Math.min(w, h);
    const cx = w / 2,
      cy = h * 0.465;
    const pop = t - 0.44;
    if (soap && filmLarge && filmSmall) {
      for (const b of bubbles) {
        const x = cx + w * b.x + u * 0.038 * Math.sin(b.phase + t * 1.4);
        const y = h * (1.17 - ((b.y + t * b.speed) % 1.35));
        const radius = u * b.r;
        g.globalAlpha = (0.44 + 0.3 * Math.sin(t + b.phase)) * (burst ? clamp(1 - pop * 1.4) : 1);
        g.drawImage(filmSmall, x - radius, y - radius, radius * 2, radius * 2);
      }
      if (!burst || pop < 0) {
        const radius =
          u *
          0.413 *
          (1 + 0.013 * Math.sin(t * 3)) *
          (burst ? 0.28 + 1.14 * (t / 0.44) ** 2 : 1 - Math.exp(-t * 9));
        g.save();
        g.translate(cx, cy);
        g.rotate(0.045 * Math.sin(t * 1.8));
        g.scale(1 + 0.019 * Math.sin(t * 4), 1 - 0.019 * Math.sin(t * 4));
        g.globalAlpha = 1;
        g.drawImage(filmLarge, -radius, -radius, radius * 2, radius * 2);
        g.restore();
      } else if (pop < 0.68) {
        g.globalAlpha = (1 - pop / 0.68) ** 2;
        g.lineWidth = u * 0.014;
        g.strokeStyle = '#b5fbff';
        g.beginPath();
        g.arc(cx, cy, u * (0.55 + pop * 0.85), 0, circle);
        g.stroke();
      }
    }
    if (glitter) {
      for (const f of confetti) {
        const age = t - f.at;
        if (age < 0 || age > 5.6) continue;
        const a = f.phase + age * f.spin;
        const drag = 1 - Math.exp(-1.17 * age);
        const x = w * (f.x + f.vx * drag * 0.8) + u * 0.026 * Math.sin(a * 0.57);
        // Initial ballistic impulse decays due to drag. Flutter around a
        // terminal falling speed once the confetti has lost that momentum.
        const y = h * (f.y + ((f.vy - 0.44) * drag) / 1.17 + 0.44 * age) + u * 0.017 * Math.sin(a);
        if (y < -0.09 * u || y > h + 0.09 * u || x < -0.09 * u || x > w + 0.09 * u) continue;
        const l = u * f.size;
        g.save();
        g.globalAlpha = (0.66 + 0.32 * Math.cos(a)) * (Math.abs(x - cx) < w * 0.24 ? 0.4 : 1);
        g.translate(x, y);
        g.rotate(a * 0.47 * f.side);
        g.fillStyle = f.color;
        g.scale(Math.cos(a), 1);
        g.fillRect(-l * 0.33, -l, l * 0.66, l * 2);
        g.fillStyle = '#ffffff99';
        g.fillRect(-l * 0.33, -l, l * 0.66, l * 0.42);
        g.restore();
      }
    }
    for (const [i, p] of sparks.entries()) {
      if (i % 3 === 0) {
        g.globalAlpha = 0.52 * Math.max(0, Math.sin(t * 2.7 + p.phase)) ** 4;
        g.fillStyle = glitter ? '#fff6b6' : p.color;
        sparkle(g, w * p.x, h * ((p.y + 1 - t * 0.04) % 1), p.size * u * 1.6);
        continue;
      }
      if (!burst && kind !== 'ko' && kind !== 'duel') continue;
      const age = pop - (kind === 'duel' ? 0.47 : 0);
      if (age < 0 || age > p.duration) continue;
      const d = (burst ? 0.42 : 0.09) + p.speed * age;
      const ax = Math.cos(p.angle),
        ay = Math.sin(p.angle);
      const x = cx + ax * d * u,
        y = cy + u * (ay * d + 0.21 * age * age);
      g.globalAlpha = 1 - age / p.duration;
      g.strokeStyle = p.color;
      g.lineWidth = u * p.size;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + ax * u * p.speed * 0.066, y + ay * u * p.speed * 0.066);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
}

function drawShow(canvas: HTMLCanvasElement, kind: Effect | Spray, tier: number) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const draw =
    kind === 'bubble' ||
    kind === 'burst' ||
    kind === 'final' ||
    kind === 'three' ||
    kind === 'champ' ||
    kind === 'duel' ||
    kind === 'ko'
      ? createShow(kind)
      : createSpray(kind, tier);
  let w = 0,
    h = 0,
    id = 0,
    last = -100;
  function resize() {
    const scale = Math.min(
      devicePixelRatio,
      1.5,
      1920 / Math.max(1, canvas.clientWidth),
      1200 / Math.max(1, canvas.clientHeight),
    );
    w = canvas.width = Math.round(canvas.clientWidth * scale);
    h = canvas.height = Math.round(canvas.clientHeight * scale);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  const start = performance.now();
  function tick(now: number) {
    if (!g) return;
    const t = (now - start) / 1000;
    if (now - last >= 1000 / 60 - 1 && w && h) {
      g.clearRect(0, 0, w, h);
      draw(g, Math.max(0, t), w, h);
      last = now;
    }
    id = requestAnimationFrame(tick);
  }
  id = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(id);
    ro.disconnect();
  };
}

export function StageFX({ kind, tier = 0 }: { kind: Effect | Spray; tier?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let stop: (() => void) | undefined;
    const update = () => {
      stop?.();
      stop = reduce.matches ? undefined : drawShow(canvas.current!, kind, tier);
    };
    update();
    reduce.addEventListener('change', update);
    return () => {
      stop?.();
      reduce.removeEventListener('change', update);
    };
  }, [kind, tier]);
  return <canvas className="stage-fx" data-fx={kind} aria-hidden="true" ref={canvas} />;
}
