import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function texture(draw: (g: CanvasRenderingContext2D) => void, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function chipFace(base: string) {
  return texture((g) => {
    g.translate(256, 256);
    const ring = (r: number, width: number, color: string) => {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    };
    g.fillStyle = base;
    g.fillRect(-256, -256, 512, 512);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = '#fff6dc';
      g.fillRect(-42, -256, 84, 69);
      g.fillStyle = '#18100c';
      g.fillRect(-24, -256, 10, 62);
      g.fillRect(14, -256, 10, 62);
      g.rotate(Math.PI / 4);
    }
    ring(242, 4, '#faf0d3');
    ring(182, 6, '#dcb25e');
    ring(133, 86, '#151a1b');
    g.setLineDash([18, 15]);
    ring(160, 8, '#ffe1a4');
    g.setLineDash([]);
    ring(123, 7, '#e5bb72');
    ring(57, 112, base);
    g.fillStyle = '#fff7d5';
    g.font = 'bold 172px serif';
    g.fillText('♠', 0, 10);
  });
}
function face(suit: string) {
  return texture((g) => {
    g.fillStyle = '#fff4dd';
    g.fillRect(0, 0, 512, 736);
    g.strokeStyle = '#c49850';
    g.lineWidth = 4;
    g.strokeRect(20, 20, 472, 696);
    g.fillStyle = suit === '♥' ? '#d91c29' : '#15151b';
    g.font = 'bold 324px serif';
    g.fillText(suit, 256, 382);
    for (let i = 0; i < 2; i++) {
      g.font = 'bold 108px serif';
      g.fillText('A', 76, 91);
      g.font = '76px serif';
      g.fillText(suit, 75, 174);
      g.translate(512, 736);
      g.rotate(Math.PI);
    }
  }, 736);
}

function animate(canvas: HTMLCanvasElement, gold: boolean) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) {
    canvas.hidden = true;
    return;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(48, 1, 0.1, 50);
  camera.position.z = 10;
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  resize.observe(canvas);
  const light = new THREE.DirectionalLight(0xffeed8, 2.35);
  light.position.set(-3, 6, 6);
  const rim = new THREE.DirectionalLight(0xffb14b, 3);
  rim.position.set(6, -4, -3);
  scene.add(light, rim, new THREE.HemisphereLight(0xfff7ee, 0xb8947b, 1.56));
  const disk = new THREE.CylinderGeometry(1, 1, 0.22, 64);
  const shape = new THREE.Shape();
  shape.moveTo(-0.82, -1.38);
  shape.lineTo(0.82, -1.38);
  shape.quadraticCurveTo(0.96, -1.38, 0.96, -1.24);
  shape.lineTo(0.96, 1.24);
  shape.quadraticCurveTo(0.96, 1.38, 0.82, 1.38);
  shape.lineTo(-0.82, 1.38);
  shape.quadraticCurveTo(-0.96, 1.38, -0.96, 1.24);
  shape.lineTo(-0.96, -1.24);
  shape.quadraticCurveTo(-0.96, -1.38, -0.82, -1.38);
  const card = new THREE.ShapeGeometry(shape);
  const uv = card.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.92 + 0.5, uv.getY(i) / 2.76 + 0.5);
  const materials: THREE.MeshStandardMaterial[] = [];
  function material(map: THREE.CanvasTexture, metalness = 0.1) {
    const m = new THREE.MeshStandardMaterial({
      map,
      metalness,
      roughness: 0.39,
      side: THREE.DoubleSide,
    });
    materials.push(m);
    return m;
  }
  const chips = ['#cc1426', '#d38d21', '#142c33'].map((base) => {
    const top = material(chipFace(base), 0.23);
    const edge = material(
      texture((g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 512, 64);
        for (let i = 0; i < 8; i++) {
          const x = i * 64;
          g.fillStyle = '#fff8d8';
          g.fillRect(x, 0, 13, 64);
          g.fillRect(x + 51, 0, 13, 64);
          g.fillStyle = '#33201b';
          g.fillRect(x + 4, 0, 3, 64);
          g.fillRect(x + 57, 0, 3, 64);
        }
      }, 64),
      0.32,
    );
    return [edge, top, top];
  });
  const cards = [material(face('♠')), material(face('♥'))];
  const items = Array.from({ length: 18 }, (_, i) => {
    const isCard = i < 2;
    const mesh = isCard ? new THREE.Mesh(card, cards[i]) : new THREE.Mesh(disk, chips[gold ? 1 : i % 3]);
    scene.add(mesh);
    return { mesh, isCard, dir: i % 2 === 0 ? -1 : 1, n: Math.floor(i / 2) };
  });
  const particles = new THREE.BufferGeometry();
  const positions = new Float32Array(360 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (Math.random() - 0.5) * 36;
    positions[i + 1] = (Math.random() - 0.5) * 16;
    positions[i + 2] = -Math.random() * 6;
  }
  particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const spark = new THREE.PointsMaterial({
    color: gold ? 0xffdf80 : 0xff9f54,
    size: 0.038,
    transparent: true,
    opacity: 0.7,
  });
  const dust = new THREE.Points(particles, spark);
  scene.add(dust);
  const start = performance.now();
  renderer.setAnimationLoop((now) => {
    const t = Math.max(0, (now - start) / 1000);
    const burst = 1 - Math.exp(-t * 6);
    dust.rotation.z = t * 0.055;
    dust.position.y = Math.sin(t * 0.65) * 1.7;
    for (const { mesh, isCard, dir, n } of items) {
      const tiny = camera.aspect < 1;
      const phase = n * 1.63 + dir;
      const w = 4.45 * camera.aspect;
      const size = tiny ? 0.5 : 1;
      const z = isCard ? 0 : Math.sin(phase) * 1.4;
      const base = isCard ? 0.745 : n < 4 ? 0.81 + (n % 2) * 0.14 : 0.52 + (n % 4) * 0.15;
      const x = dir * (base + 0.037 * Math.sin(t * 1.5 + phase)) * w * burst * (1 - z * 0.1);
      const y = isCard
        ? dir * 0.8 + 0.36 * Math.cos(t * 1.3)
        : n === 1
          ? 2.83
          : n === 2
            ? -2.74
            : n === 3
              ? dir * 0.63
              : ((t * (0.67 + n * 0.053) + n * 3.3 + dir * 2) % 11) - 5.5;
      const scale = isCard ? 1.04 : n < 3 ? 0.77 : n === 3 ? 0.52 : 0.2 + (n % 4) * 0.063;
      mesh.scale.setScalar(scale * size * burst);
      mesh.position.set(x, y * burst + 0.23 * Math.sin(t * 2 + phase), z);
      if (isCard)
        mesh.rotation.set(
          0.18 * Math.cos(t * 1.8),
          dir * (0.44 * Math.sin(t * 1.4) + 4 * (1 - burst)),
          dir * (0.32 + 0.17 * Math.cos(t)),
        );
      else
        mesh.rotation.set(
          1.22 + 0.62 * Math.sin(t * 2.6 + n) + 5 * (1 - burst),
          phase + t * 1.8,
          t * 0.77 + phase,
        );
    }
    renderer.render(scene, camera);
  });
  return () => {
    resize.disconnect();
    renderer.setAnimationLoop(null);
    for (const material of materials) {
      material.map?.dispose();
      material.dispose();
    }
    card.dispose();
    disk.dispose();
    particles.dispose();
    spark.dispose();
    renderer.dispose();
  };
}

export default function Casino({ gold }: { gold: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ref.current!.hidden = true;
      return;
    }
    const canvas = ref.current!;
    try {
      return animate(canvas, gold);
    } catch {
      canvas.hidden = true;
    }
  }, [gold]);
  return <canvas className="show-casino" ref={ref} aria-hidden="true" />;
}
