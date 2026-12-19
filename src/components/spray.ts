import noteUrl from '../assets/mesa-note.svg';
import type { Reaction } from '../utils/show';

export type Spray = Reaction | 'rebuy' | 'addon' | 'freeze';
type Context = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const colors = {
  allin: '#ff493c',
  nice: '#ff9524',
  call: '#57ffbb',
  var: '#56ebff',
  slow: '#8bafff',
  bluff: '#bc6aff',
  lucky: '#ffda4a',
  tilt: '#ff4d1c',
  river: '#61edff',
  stamp: '#ff3546',
  laugh: '#ffca27',
  addon: '#ffdb48',
  freeze: '#72ceff',
};

// Rasterize the details just once. The animated canvas only transforms the sprites.
function sprite(paint: (g: Context) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 144;
  const g = sheet.getContext('2d')!;
  g.translate(72, 72);
  paint(g);
  return sheet;
}

function token(g: Context, coin: boolean, accent: string) {
  const gold = g.createLinearGradient(-30, -50, 38, 54);
  gold.addColorStop(0, '#fffbd6');
  gold.addColorStop(0.33, '#ffc533');
  gold.addColorStop(0.52, '#fff090');
  gold.addColorStop(0.87, '#e5870a');
  gold.addColorStop(1, '#fff0a7');
  function ring(radius: number, fill: string | CanvasGradient) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(0, 0, radius, 0, tau);
    g.fill();
  }
  g.translate(0, 5);
  ring(63, coin ? '#a65406' : '#430812');
  g.translate(0, -6);
  ring(63, coin ? gold : '#fff0c9');
  ring(58, coin ? '#c27609' : accent);
  if (!coin) {
    g.setLineDash([19, 19]);
    g.lineWidth = 16;
    g.strokeStyle = '#fffaeb';
    g.beginPath();
    g.arc(0, 0, 48, 0, tau);
    g.stroke();
    ring(38, '#fff6bc');
  }
  ring(coin ? 52 : 34, coin ? gold : '#321628');
  g.fillStyle = coin ? '#a3530d' : '#fff2d4';
  g.textAlign = 'center';
  g.font = 'bold 75px serif';
  g.fillText(coin ? '$' : '♠', 0, 25);
}

function light(g: Context, color: string) {
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, 70);
  glow.addColorStop(0, '#ffffee');
  glow.addColorStop(0.15, color);
  glow.addColorStop(1, color + '00');
  g.fillStyle = glow;
  g.fillRect(-72, -72, 144, 144);
}

function aura(g: Context, kind: Spray, t: number, color: string, tier: number) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = color;
  g.lineCap = 'round';
  if (kind === 'river') {
    for (let i = 0; i < 3; i++) {
      const wave = (t * 0.86 + i / 3) % 1;
      g.globalAlpha = (1 - wave) * 0.8;
      g.lineWidth = 0.5 * (1 - wave);
      g.beginPath();
      g.ellipse(0, 5, 18 + 38 * wave, 5 + 7 * wave, 0, 0, tau);
      g.stroke();
    }
  }
  if (kind === 'var' || kind === 'slow') {
    for (let i = 0; i < 3; i++) {
      const wave = (t * 1.18 + i / 3) % 1;
      g.globalAlpha = 0.68 * (1 - wave);
      g.lineWidth = 0.22 + (1 - wave) * 0.32;
      for (const side of [0, Math.PI]) {
        g.beginPath();
        g.arc(0, 0, 14 + 19 * wave, side - 0.58, side + 0.58);
        g.stroke();
      }
    }
  }
  if (kind === 'var') {
    for (let i = 0; i < 48; i++) {
      g.rotate(tau / 48);
      g.fillStyle = color;
      g.globalAlpha = 0.47 + 0.29 * Math.sin(t * 5 + i);
      g.fillRect(16, 0, i % 4 === 0 ? 2 : 1, 0.28);
    }
  }
  if (kind === 'rebuy' && tier === 4 && t > 0.76) {
    // Two light trails tracing a figure eight, each with a bright leading edge.
    g.scale(clamp((t - 0.76) * 2), clamp((t - 0.76) * 2));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 115; i++) {
        const a = 3.6 * t - i * 0.026;
        const heat = 1 - i / 115;
        g.globalAlpha = heat ** 2;
        g.fillStyle = i < 14 ? '#fff9de' : color;
        g.beginPath();
        g.arc(side * 39 * Math.sin(a), 15 * Math.sin(a * 2), 0.16 + heat * 0.62, 0, tau);
        g.fill();
      }
    }
  }
  g.restore();
}

export function createSpray(kind: Spray, tier: number) {
  const money = kind === 'rebuy';
  const accent = money ? ['#58ffd0', '#d2ff5a', '#ff653f', '#ffd650'][tier - 1] : colors[kind];
  const smoke = kind === 'nice' || kind === 'bluff' || kind === 'tilt';
  const drifting = kind === 'bluff' || kind === 'slow' || kind === 'laugh';
  const coin = kind === 'call' || kind === 'lucky' || money;
  const isChip = kind === 'allin' || kind === 'addon';
  const glow = sprite((g) => light(g, accent));
  const item = sprite((g) => {
    if (drifting) {
      const letter = { slow: 'Z', bluff: '?', laugh: 'K' }[kind];
      g.textAlign = 'center';
      g.font = 'italic bold 112px sans-serif';
      g.fillStyle = accent;
      g.fillText(letter, 0, 43);
      g.fillStyle = '#fffffa';
      g.fillText(letter, 0, 37);
    } else if (isChip || coin) token(g, coin, accent);
  });
  const note = money ? new Image() : null;
  if (note) note.src = noteUrl;
  const rand = Math.random;
  const pieces = Array.from({ length: money ? tier * 13 : drifting ? 12 : 24 }, (_, i) => {
    const rain = money && tier > 1 && i % 3 !== 1;
    const side = i % 2 ? -1 : 1;
    return {
      rain,
      side,
      start:
        (money ? 0.64 : kind === 'lucky' ? 0.77 : 0.14) +
        (rain ? rand() * 2.7 : (Math.floor(i / 2) % 3) * 0.69 + rand() * 0.26),
      x: rain ? side * (0.09 + rand() * 0.4) : 0,
      vx: side * (22 + rand() * 61),
      vy: -(24 + rand() * 48),
      spin: 1.4 + rand() * 4,
      size: 3.2 + rand() * 6,
      phase: rand() * tau,
      bill: money && (tier < 4 || i % 3 !== 0),
    };
  });
  const rays = Array.from({ length: 124 }, (_, i) => ({
    angle: rand() * tau,
    speed: 0.4 + rand(),
    at:
      (money ? 0.66 : kind === 'stamp' ? 0.21 : 0.11) +
      (i < 66 ? rand() * 0.24 : rand() * (money ? 3.7 : 2.65)),
    lifetime: 0.58 + rand() * 0.95,
    radius: rand() * 0.4 + 0.15,
    color: i % 4 ? accent : '#fffce1',
  }));
  return (g: Context, t: number, w: number, h: number) => {
    // Use the same unit and origin as the central artwork, including on portrait TVs.
    const u = Math.min(w * (g.canvas.clientWidth > 780 ? 0.54 : 1), h) / 100;
    g.save();
    g.translate(w * 0.5, h * 0.5 - 12 * u);
    g.scale(u, u);
    aura(g, kind, t, accent, tier);
    g.globalCompositeOperation = 'lighter';
    for (const [i, p] of rays.entries()) {
      const age = t - p.at;
      if (age < 0 || age >= p.lifetime) continue;
      const life = age / p.lifetime;
      const fade = Math.sin(Math.PI * life);
      const ax = Math.cos(p.angle),
        ay = Math.sin(p.angle);
      const distance = 9 + 45 * p.speed * (1 - (1 - life) ** 2);
      let x = ax * distance * 1.27,
        y = ay * distance;
      if (smoke && i % 2) {
        x = ax * (14 + life * 21) + Math.sin(6 * age + p.angle) * 3;
        y = ay * 9 - life * 34;
        const size = (kind === 'nice' ? 17 : 26) * p.speed * (1 - life * 0.7);
        g.globalAlpha = fade * (kind === 'nice' ? 0.56 : 0.25);
        g.drawImage(glow, x - size / 2, y - size / 2, size, size);
      }
      g.globalAlpha = fade * 0.9;
      g.fillStyle = p.color;
      g.strokeStyle = p.color;
      if (kind === 'stamp' && i % 3) {
        // A burst of ink splats that flatten against the screen.
        const travel = 1 - (1 - Math.min(1, life * 3)) ** 3;
        g.globalAlpha = 1 - life * life;
        g.beginPath();
        g.ellipse(
          ax * (12 + 48 * p.speed * travel),
          5 + ay * (7 + 25 * p.speed * travel),
          p.radius * (3 + 12 * (1 - travel)),
          p.radius * 1.65,
          p.angle,
          0,
          tau,
        );
        g.fill();
      } else if (kind === 'river' || (kind === 'laugh' && i % 3 === 0)) {
        x = (i % 2 ? 1 : -1) * (13 + life * (14 + 33 * Math.abs(ax)));
        if (kind === 'laugh') {
          y = -2 - 38 * p.speed * life + 61 * life * life;
          g.fillStyle = '#28cbff';
        } else {
          y = 4 - 99 * p.speed * life * (1 - life);
        }
        g.beginPath();
        g.ellipse(x, y, p.radius * 1.4, p.radius * 2.5, Math.atan2(x, 18 - 36 * life), 0, tau);
        g.fill();
        g.fillStyle = '#fff';
        g.fillRect(x - p.radius, y - p.radius, p.radius, p.radius);
      } else if (kind === 'tilt' && i % 6 === 0) {
        g.save();
        g.translate(x, y);
        g.rotate(p.angle + Math.PI / 2);
        g.scale(p.speed, p.speed);
        g.fillStyle = '#ffaf1d';
        g.beginPath();
        g.moveTo(0, -6);
        g.lineTo(-2.4, 0.8);
        g.lineTo(-0.4, 0.8);
        g.lineTo(0, 6);
        g.lineTo(2.4, -1);
        g.lineTo(0.4, -1);
        g.fill();
        g.restore();
      } else if (money && tier >= 2 && i < 38) {
        // Little curls of torn paper, caught in the first burst of air.
        g.save();
        g.translate(x, y + life * life * 20);
        g.rotate(p.angle + age * 9);
        g.fillStyle = i % 2 ? '#fffad1' : accent;
        g.fillRect(0, 0, p.radius * 6, Math.sin(14 * age) * 1.1);
        g.restore();
      } else if (kind === 'var') {
        g.fillRect(x, y, p.radius * 9, p.radius);
        g.fillRect(x - 0.8, y + 0.9, p.radius, p.radius);
      } else if (kind === 'freeze' || drifting || i % 3 === 0) {
        const s = p.radius * 2;
        g.drawImage(glow, x - 3 * s, y - 3 * s, 6 * s, 6 * s);
        g.fillStyle = '#fffbdc';
        g.fillRect(x - s, y - 0.1, s * 2, 0.2);
        g.fillRect(x - 0.1, y - 1.6 * s, 0.2, 3.2 * s);
      } else {
        const len = (1 - life) ** 3 * p.speed * 10 + 0.5;
        g.lineWidth = p.radius;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + len * ax, y + len * ay);
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'source-over';
    if (coin || drifting || isChip) {
      for (const p of pieces) {
        const age = t - p.start;
        if (age < 0 || age > 3.8) continue;
        const a = p.phase + age * p.spin;
        const drag = 1 - Math.exp(-1.64 * age);
        let x = p.vx * drag,
          y = p.vy * drag + 34 * age * age;
        if (p.rain) {
          x = (p.x * w) / u + 6 * Math.sin(a);
          y = -h / (2 * u) + age * (31 + p.size * 1.85);
        } else if (drifting) {
          x = p.side * (14 + age * p.size * 3.2 + Math.sin(a) * 2);
          y = 2 - 20 * age + Math.cos(a) * 3;
        }
        const size = p.size * (p.bill ? 1.65 : 1);
        if (Math.abs(x) > w / (2 * u) + size || y > h / (2 * u) + size + 12) continue;
        g.save();
        g.globalAlpha = clamp(age * 5) * clamp(drifting ? 1.6 - age : 3.8 - age);
        g.translate(x, y);
        if (drifting) {
          g.rotate(0.28 * Math.sin(a));
        } else {
          g.rotate(p.bill ? 0.85 * Math.sin(a * 0.89) : a * p.side);
          const tilt = Math.cos(a);
          if (p.bill) g.scale(1, tilt);
          else g.scale(0.18 + 0.82 * Math.abs(tilt), 1);
        }
        if (p.bill) {
          if (note?.naturalWidth) g.drawImage(note, -size / 2, -size * 0.225, size, size * 0.45);
        } else g.drawImage(item, -size / 2, -size / 2, size, size);
        g.restore();
      }
    }
    g.restore();
  };
}
