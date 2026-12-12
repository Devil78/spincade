import React, { useEffect, useRef } from 'react';
import type { ThemeId } from '../types';

interface ThemeBackgroundCanvasProps {
  theme: ThemeId;
  paused?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  colorIdx: number;
  extra: number;
}

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const ThemeBackgroundCanvas: React.FC<ThemeBackgroundCanvasProps> = ({
  theme,
  paused = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 800;
    let height = 480;
    let dpr = 1;

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      width = Math.max(320, w);
      height = Math.max(240, h);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    // Pre-generate deterministic particle pools for zero GC per frame
    const rand = createSeededRandom(theme.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const particles: Particle[] = Array.from({ length: 56 }, (_, i) => ({
      x: rand(),
      y: rand(),
      vx: (rand() - 0.5) * 0.04,
      vy: 0.015 + rand() * 0.055,
      size: 0.35 + rand() * 1.15,
      phase: rand() * Math.PI * 2,
      speed: 0.5 + rand() * 1.6,
      colorIdx: i % 4,
      extra: rand(),
    }));

    // 3D wireframe vertices for classic-crt vector polyhedron (octahedron + cube hybrid)
    const octaVerts: [number, number, number][] = [
      [0, 1, 0],
      [0, -1, 0],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    const octaEdges: [number, number][] = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    // -----------------------------------------------------------------------
    // 1. CYBER NEON — Outrun 3D Synthwave Grid, Segmented Sun & Wireframe Peaks
    // -----------------------------------------------------------------------
    const drawCyberNeon = (t: number) => {
      const horizonY = height * 0.56;
      const cx = width * 0.5;

      // Subtle starfield in upper sky
      for (let i = 0; i < 38; i++) {
        const p = particles[i];
        const sx = ((p.x + t * 0.003 * p.speed) % 1) * width;
        const sy = p.y * horizonY * 0.92;
        const twinkle = 0.25 + 0.55 * Math.sin(t * 2.2 * p.speed + p.phase);
        ctx.fillStyle = p.colorIdx === 0 ? `rgba(0, 245, 255, ${twinkle * 0.7})` : `rgba(241, 245, 249, ${twinkle * 0.55})`;
        ctx.fillRect(sx, sy, p.size * 1.6, p.size * 1.6);
      }

      // Glowing segmented synthwave sun
      const sunR = Math.min(width, height) * 0.19;
      const sunY = horizonY - sunR * 0.38;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();

      const sunGrad = ctx.createLinearGradient(cx, sunY - sunR, cx, sunY + sunR);
      sunGrad.addColorStop(0, 'rgba(255, 209, 102, 0.42)');
      sunGrad.addColorStop(0.45, 'rgba(255, 0, 170, 0.36)');
      sunGrad.addColorStop(1, 'rgba(168, 85, 247, 0.28)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);

      // Animated horizontal synthwave sun cutouts
      ctx.globalCompositeOperation = 'destination-out';
      for (let s = 0; s < 6; s++) {
        const frac = (s + ((t * 0.35) % 1)) / 6;
        const sliceY = sunY + frac * sunR * 1.05;
        const sliceH = 1.5 + frac * 6.5;
        ctx.fillStyle = 'rgba(0,0,0,0.95)';
        ctx.fillRect(cx - sunR - 2, sliceY, sunR * 2 + 4, sliceH);
      }
      ctx.restore();

      // Sun outer halo
      const halo = ctx.createRadialGradient(cx, sunY, sunR * 0.4, cx, sunY, sunR * 2.1);
      halo.addColorStop(0, 'rgba(255, 0, 170, 0.16)');
      halo.addColorStop(0.6, 'rgba(0, 245, 255, 0.06)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(cx - sunR * 2.2, sunY - sunR * 2.2, sunR * 4.4, sunR * 4.4);

      // Scrolling wireframe mountains along horizon
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      const segments = 26;
      const scroll = t * 0.55;
      for (let i = 0; i <= segments; i++) {
        const x = (i / segments) * width;
        const edgeBoost = Math.pow(Math.abs(i / segments - 0.5) * 2, 1.45);
        const ridge =
          (Math.sin(i * 0.85 + scroll) * 0.5 + 0.5) * 32 +
          (Math.sin(i * 1.9 - scroll * 0.6) * 0.5 + 0.5) * 18;
        const y = horizonY - ridge * (0.28 + edgeBoost * 0.95);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 15, 32, 0.65)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 0, 170, 0.35)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // 3D Perspective Rushing Grid Floor
      const floorH = height - horizonY;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, width, floorH);
      ctx.clip();

      // Horizon neon glow line
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 0.5);
      ctx.lineTo(width, horizonY + 0.5);
      ctx.stroke();

      // Horizontal perspective lines rushing toward viewer
      const rows = 14;
      const speedZ = (t * 0.85) % 1;
      for (let r = 0; r < rows; r++) {
        const z = (r + speedZ) / rows;
        const y = horizonY + Math.pow(z, 2.15) * floorH;
        const alpha = 0.06 + z * 0.32;
        ctx.strokeStyle = `rgba(0, 245, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.8 + z * 1.0;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Radiating vertical perspective lines
      const cols = 16;
      for (let c = -cols; c <= cols; c++) {
        const topX = cx + c * (width * 0.045);
        const botX = cx + c * (width * 0.165);
        const distFade = Math.max(0.08, 0.3 - Math.abs(c) * 0.015);
        ctx.strokeStyle =
          c % 2 === 0
            ? `rgba(0, 245, 255, ${distFade.toFixed(3)})`
            : `rgba(255, 0, 170, ${(distFade * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(botX, height);
        ctx.stroke();
      }
      ctx.restore();
    };

    // -----------------------------------------------------------------------
    // 2. CLASSIC CRT — Warm Amber Oscilloscope Waves & Rotating Vector Polyhedra
    // -----------------------------------------------------------------------
    const drawClassicCrt = (t: number) => {
      const cy = height * 0.52;

      // Subtle oscilloscope graticule
      ctx.strokeStyle = 'rgba(255, 176, 0, 0.065)';
      ctx.lineWidth = 1;
      const step = 44;
      for (let x = (width % step) / 2; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = (height % step) / 2; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Two harmonically morphing amber CRT oscilloscope traces
      for (let w = 0; w < 2; w++) {
        ctx.beginPath();
        const amp = height * (w === 0 ? 0.11 : 0.065);
        const freq = w === 0 ? 0.012 : 0.021;
        const phase = t * (w === 0 ? 1.35 : -0.95);
        for (let x = 0; x <= width; x += 6) {
          const env = Math.sin((x / width) * Math.PI);
          const y =
            cy +
            Math.sin(x * freq + phase) * amp * env +
            Math.cos(x * freq * 2.1 - phase * 1.3) * (amp * 0.35) * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = w === 0 ? 'rgba(255, 176, 0, 0.28)' : 'rgba(255, 94, 0, 0.2)';
        ctx.lineWidth = w === 0 ? 2.1 : 1.4;
        ctx.stroke();
      }

      // Rotating 3D vector wireframe crystals (Asteroids / Battlezone homage)
      const shapes = [
        { x: width * 0.16, y: height * 0.32, r: Math.min(width, height) * 0.11, sp: 0.55 },
        { x: width * 0.84, y: height * 0.68, r: Math.min(width, height) * 0.13, sp: -0.42 },
      ];
      for (const sh of shapes) {
        const ax = t * sh.sp;
        const ay = t * sh.sp * 0.72;
        const cosX = Math.cos(ax);
        const sinX = Math.sin(ax);
        const cosY = Math.cos(ay);
        const sinY = Math.sin(ay);
        const proj = octaVerts.map(([vx, vy, vz]) => {
          const x1 = vx * cosY - vz * sinY;
          const z1 = vx * sinY + vz * cosY;
          const y2 = vy * cosX - z1 * sinX;
          const z2 = vy * sinX + z1 * cosX;
          const persp = 2.6 / (2.6 - z2 * 0.55);
          return [sh.x + x1 * sh.r * persp, sh.y + y2 * sh.r * persp] as [number, number];
        });
        ctx.strokeStyle = 'rgba(255, 176, 0, 0.24)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (const [a, b] of octaEdges) {
          ctx.moveTo(proj[a][0], proj[a][1]);
          ctx.lineTo(proj[b][0], proj[b][1]);
        }
        ctx.stroke();
      }

      // Floating warm phosphor motes
      for (let i = 0; i < 24; i++) {
        const p = particles[i];
        const px = ((p.x + Math.sin(t * 0.4 + p.phase) * 0.03 + 1) % 1) * width;
        const py = ((p.y - t * 0.015 * p.speed + 10) % 1) * height;
        ctx.fillStyle = `rgba(255, 213, 107, ${(0.14 + 0.16 * Math.sin(t * 2 + p.phase)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rolling CRT vertical sync phosphor bar
      const barY = ((t * 0.14) % 1.3 - 0.15) * height;
      const barGrad = ctx.createLinearGradient(0, barY - 45, 0, barY + 45);
      barGrad.addColorStop(0, 'rgba(255, 176, 0, 0)');
      barGrad.addColorStop(0.5, 'rgba(255, 196, 60, 0.09)');
      barGrad.addColorStop(1, 'rgba(255, 176, 0, 0)');
      ctx.fillStyle = barGrad;
      ctx.fillRect(0, barY - 45, width, 90);
    };

    // -----------------------------------------------------------------------
    // 3. TAITO WHITE — Japanese Candy Cab (Egret II) Kinetic Geometry & Ribbons
    // -----------------------------------------------------------------------
    const drawTaitoWhite = (t: number) => {
      // Sleek diagonal Egret II Red & Cobalt Blue speed ribbons
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(-0.48);
      const span = Math.hypot(width, height) * 1.25;
      const ribbonOffset = ((t * 36) % 260) - 130;
      for (let y = -span * 0.6; y < span * 0.6; y += 260) {
        const ry = y + ribbonOffset;
        ctx.fillStyle = 'rgba(230, 0, 35, 0.055)';
        ctx.fillRect(-span, ry, span * 2, 18);
        ctx.fillStyle = 'rgba(0, 102, 255, 0.055)';
        ctx.fillRect(-span, ry + 26, span * 2, 10);
      }
      ctx.restore();

      // Rotating precision Japanese arcade gyro rings
      const rings = [
        { x: width * 0.18, y: height * 0.28, r: Math.min(width, height) * 0.17, color: 'rgba(230, 0, 35, 0.16)', sp: 0.32 },
        { x: width * 0.82, y: height * 0.72, r: Math.min(width, height) * 0.21, color: 'rgba(0, 102, 255, 0.15)', sp: -0.25 },
      ];
      for (const rg of rings) {
        ctx.save();
        ctx.translate(rg.x, rg.y);
        ctx.rotate(t * rg.sp);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([28, 14, 6, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, rg.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(-t * rg.sp * 1.7);
        ctx.setLineDash([12, 20]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, rg.r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Floating minimal technical '+' crosshairs & accent dots
      for (let i = 0; i < 18; i++) {
        const p = particles[i];
        const px = ((p.x + t * 0.012 * p.speed) % 1) * width;
        const py = ((p.y + Math.sin(t * 0.7 + p.phase) * 0.025 + 1) % 1) * height;
        const sz = 4 + p.size * 3;
        ctx.strokeStyle = p.colorIdx % 2 === 0 ? 'rgba(230, 0, 35, 0.2)' : 'rgba(0, 102, 255, 0.2)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - sz, py);
        ctx.lineTo(px + sz, py);
        ctx.moveTo(px, py - sz);
        ctx.lineTo(px, py + sz);
        ctx.stroke();
      }
    };

    // -----------------------------------------------------------------------
    // 4. 8-BIT KINGDOM — Parallax Pixel Clouds, Hills, Spinning Coins & '?' Blocks
    // -----------------------------------------------------------------------
    const drawKingdom8Bit = (t: number) => {
      const groundY = height * 0.85;

      // Pixel-art parallax distant hills
      const drawHillLayer = (speed: number, hillW: number, hillH: number, color: string) => {
        const off = (t * speed) % hillW;
        ctx.fillStyle = color;
        for (let x = -off - hillW; x < width + hillW; x += hillW) {
          ctx.beginPath();
          ctx.moveTo(x, groundY);
          ctx.quadraticCurveTo(x + hillW * 0.5, groundY - hillH, x + hillW, groundY);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawHillLayer(14, 240, height * 0.22, 'rgba(18, 86, 178, 0.34)');
      drawHillLayer(26, 170, height * 0.13, 'rgba(34, 158, 72, 0.24)');

      // Scrolling pixel ground bricks strip at very bottom
      const brickW = 28;
      const brickOff = (t * 36) % brickW;
      ctx.fillStyle = 'rgba(155, 58, 22, 0.28)';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.14)';
      ctx.lineWidth = 1;
      for (let row = 0; row < 4; row++) {
        const ry = groundY + row * 16;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(width, ry);
        ctx.stroke();
        const rowShift = (row % 2) * (brickW / 2);
        for (let x = -brickOff - brickW + rowShift; x < width + brickW; x += brickW) {
          ctx.beginPath();
          ctx.moveTo(x, ry);
          ctx.lineTo(x, ry + 16);
          ctx.stroke();
        }
      }

      // Fluffy 8-bit stepped pixel clouds drifting in 2 parallax layers
      for (let i = 0; i < 8; i++) {
        const p = particles[i];
        const layerSpeed = i < 4 ? 14 : 26;
        const cw = i < 4 ? 76 : 52;
        const ch = i < 4 ? 22 : 16;
        const cx = width + cw - (((p.x * (width + cw * 2) + t * layerSpeed) % (width + cw * 2)));
        const cy = height * (0.1 + p.y * 0.34);
        ctx.fillStyle = i < 4 ? 'rgba(255, 255, 255, 0.17)' : 'rgba(255, 255, 255, 0.11)';
        ctx.fillRect(Math.round(cx), Math.round(cy), cw, ch);
        ctx.fillRect(Math.round(cx + cw * 0.18), Math.round(cy - ch * 0.55), cw * 0.62, ch * 0.6);
        ctx.fillRect(Math.round(cx + cw * 0.34), Math.round(cy - ch * 0.85), cw * 0.3, ch * 0.4);
      }

      // Spinning pixel golden coins & floating '?' blocks
      for (let i = 8; i < 20; i++) {
        const p = particles[i];
        const x = ((p.x - t * 0.018 * p.speed + 10) % 1) * width;
        const y = height * (0.2 + p.y * 0.52) + Math.sin(t * 2.4 + p.phase) * 7;
        const spinW = Math.max(2, Math.abs(Math.cos(t * 3.4 + p.phase)) * 11);
        const h = 15;
        ctx.fillStyle = 'rgba(255, 215, 0, 0.34)';
        ctx.fillRect(x - spinW / 2, y - h / 2, spinW, h);
        ctx.fillStyle = 'rgba(255, 248, 180, 0.42)';
        ctx.fillRect(x - spinW * 0.25, y - h * 0.32, Math.max(1.5, spinW * 0.4), h * 0.64);
      }
    };

    // -----------------------------------------------------------------------
    // 5. GREEN HILL SPEED — Spinning Golden Rings, Speed Streaks & Emerald Hills
    // -----------------------------------------------------------------------
    const drawGreenSpeed = (t: number) => {
      // Hyper-speed horizontal cyan/electric streaks
      for (let i = 0; i < 20; i++) {
        const p = particles[i];
        const len = 55 + p.size * 110;
        const sx = width + len - (((p.x * (width + len * 2) + t * (180 + p.speed * 170)) % (width + len * 2)));
        const sy = p.y * height * 0.78;
        const grad = ctx.createLinearGradient(sx, sy, sx + len, sy);
        grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
        grad.addColorStop(0.5, 'rgba(0, 229, 255, 0.18)');
        grad.addColorStop(1, 'rgba(255, 214, 10, 0.06)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len, sy);
        ctx.stroke();
      }

      // Scrolling Emerald Checkerboard Ground Wave at bottom
      const baseY = height * 0.82;
      const tile = 26;
      const scrollX = (t * 85) % (tile * 2);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 18) {
        const waveY = baseY + Math.sin((x + t * 85) * 0.012) * 14;
        ctx.lineTo(x, waveY);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.clip();

      for (let row = 0; row < 5; row++) {
        for (let col = -2; col < Math.ceil(width / tile) + 3; col++) {
          const even = (row + col) % 2 === 0;
          ctx.fillStyle = even ? 'rgba(22, 224, 116, 0.16)' : 'rgba(138, 86, 36, 0.14)';
          ctx.fillRect(col * tile - scrollX, baseY - 18 + row * tile, tile, tile);
        }
      }
      ctx.restore();

      // Iconic 3D Spinning Golden Rings
      for (let i = 20; i < 34; i++) {
        const p = particles[i];
        const rx = width + 40 - (((p.x * (width + 80) + t * (45 + p.speed * 30)) % (width + 80)));
        const ry = height * (0.14 + p.y * 0.58) + Math.sin(t * 2.2 + p.phase) * 10;
        const rad = 10 + p.size * 7;
        const spin = Math.max(0.18, Math.abs(Math.cos(t * 3.1 + p.phase)));
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(spin, 1);
        ctx.strokeStyle = 'rgba(255, 214, 10, 0.44)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 190, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.78, -0.8, 0.6);
        ctx.stroke();
        ctx.restore();
      }
    };

    // -----------------------------------------------------------------------
    // 6. WORLD WARRIOR '91 — Sunset Dojo Arena, VS Diagonal Beams, Ki Aura & Embers
    // -----------------------------------------------------------------------
    const drawHeavySlugger = (t: number) => {
      const cx = width * 0.5;
      const horizonY = height * 0.72;
      const sunR = Math.min(width, height) * 0.23;
      const sunY = horizonY - sunR * 0.35;

      // Dramatic VS-stage diagonal energy light shafts sweeping across the sky
      ctx.save();
      ctx.translate(cx, sunY);
      for (let i = 0; i < 6; i++) {
        const angle = -0.9 + i * 0.36 + Math.sin(t * 0.45 + i * 1.1) * 0.1;
        ctx.save();
        ctx.rotate(angle);
        const beamGrad = ctx.createLinearGradient(0, -height, 0, height);
        beamGrad.addColorStop(0, 'rgba(255, 158, 0, 0)');
        beamGrad.addColorStop(0.45, i % 2 === 0 ? 'rgba(255, 158, 0, 0.06)' : 'rgba(255, 59, 31, 0.055)');
        beamGrad.addColorStop(1, 'rgba(255, 59, 31, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-26, -height * 1.1, 52, height * 2.2);
        ctx.restore();
      }
      ctx.restore();

      // Fiery Sunset Sun + outer crimson-gold halo
      const halo = ctx.createRadialGradient(cx, sunY, sunR * 0.35, cx, sunY, sunR * 2.4);
      halo.addColorStop(0, 'rgba(255, 158, 0, 0.26)');
      halo.addColorStop(0.45, 'rgba(255, 59, 31, 0.12)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(cx - sunR * 2.5, sunY - sunR * 2.5, sunR * 5, sunR * 5);

      const sunGrad = ctx.createLinearGradient(cx, sunY - sunR, cx, sunY + sunR);
      sunGrad.addColorStop(0, 'rgba(255, 224, 102, 0.45)');
      sunGrad.addColorStop(0.55, 'rgba(255, 122, 0, 0.36)');
      sunGrad.addColorStop(1, 'rgba(255, 42, 24, 0.28)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Expanding Ki / Fighting-Spirit energy aura rings pulsing from the sun
      for (let r = 0; r < 3; r++) {
        const prog = (t * 0.28 + r / 3) % 1;
        const ringR = sunR * (0.95 + prog * 1.65);
        const alpha = (1 - prog) * 0.22;
        ctx.strokeStyle = r % 2 === 0 ? `rgba(255, 209, 102, ${alpha.toFixed(3)})` : `rgba(255, 78, 36, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.2 * (1 - prog * 0.6);
        ctx.beginPath();
        ctx.arc(cx, sunY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Fast parallax sunset clouds drifting across the arena sky
      for (let i = 0; i < 6; i++) {
        const p = particles[i];
        const cw = 120 + p.size * 110;
        const ch = 12 + p.size * 10;
        const cxCloud = width + cw - (((p.x * (width + cw * 2) + t * (24 + p.speed * 22)) % (width + cw * 2)));
        const cyCloud = height * (0.12 + p.y * 0.42);
        const cGrad = ctx.createLinearGradient(cxCloud, cyCloud, cxCloud + cw, cyCloud);
        cGrad.addColorStop(0, 'rgba(255, 158, 0, 0)');
        cGrad.addColorStop(0.5, 'rgba(255, 110, 48, 0.14)');
        cGrad.addColorStop(1, 'rgba(255, 158, 0, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.roundRect(cxCloud, cyCloud, cw, ch, ch / 2);
        ctx.fill();
      }

      // Suzaku Dojo Rooftop Silhouette along bottom horizon
      ctx.fillStyle = 'rgba(14, 6, 6, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, horizonY + 26);
      // Left upturned dojo eave
      ctx.quadraticCurveTo(width * 0.14, horizonY + 18, width * 0.24, horizonY - 10);
      ctx.lineTo(width * 0.29, horizonY + 14);
      // Center lower roofline
      ctx.lineTo(width * 0.71, horizonY + 14);
      // Right upturned dojo eave
      ctx.lineTo(width * 0.76, horizonY - 14);
      ctx.quadraticCurveTo(width * 0.86, horizonY + 16, width, horizonY + 24);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      // Subtle fiery rim-light along the dojo eaves
      ctx.strokeStyle = 'rgba(255, 158, 0, 0.26)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 26);
      ctx.quadraticCurveTo(width * 0.14, horizonY + 18, width * 0.24, horizonY - 10);
      ctx.lineTo(width * 0.29, horizonY + 14);
      ctx.lineTo(width * 0.71, horizonY + 14);
      ctx.lineTo(width * 0.76, horizonY - 14);
      ctx.quadraticCurveTo(width * 0.86, horizonY + 16, width, horizonY + 24);
      ctx.stroke();

      // High-energy wind-swept fighting sparks & embers flying diagonally
      for (let i = 6; i < 42; i++) {
        const p = particles[i];
        const speedX = 75 + p.speed * 95;
        const speedY = 26 + p.speed * 34;
        const ex = width + 30 - (((p.x * (width + 60) + t * speedX) % (width + 60)));
        const ey = height + 20 - (((p.y * (height + 40) + t * speedY) % (height + 40)));
        const streakLen = 6 + p.size * 12;
        const flicker = 0.4 + 0.5 * Math.sin(t * 8 + p.phase);
        ctx.strokeStyle =
          p.colorIdx % 2 === 0
            ? `rgba(255, 209, 102, ${(flicker * 0.62).toFixed(3)})`
            : `rgba(255, 72, 24, ${(flicker * 0.58).toFixed(3)})`;
        ctx.lineWidth = 1.2 + p.size * 0.9;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + streakLen, ey + streakLen * 0.34);
        ctx.stroke();
      }
    };

    // -----------------------------------------------------------------------
    // 7. MAZE NEON 1980 — Neon Arcade Corridors, Pellets & Pac/Ghosts Chase
    // -----------------------------------------------------------------------
    const drawMaze1980 = (t: number) => {
      const laneH = Math.max(54, Math.round(height / 7));
      const lanes = [laneH * 1.2, laneH * 3.5, laneH * 5.8];

      // Electric-blue double-line neon maze rails
      ctx.strokeStyle = 'rgba(37, 99, 255, 0.28)';
      ctx.lineWidth = 2;
      for (const ly of lanes) {
        const half = 20;
        ctx.beginPath();
        ctx.moveTo(0, ly - half);
        ctx.lineTo(width, ly - half);
        ctx.moveTo(0, ly + half);
        ctx.lineTo(width, ly + half);
        ctx.stroke();
      }

      // Glowing yellow pellets + pulsing power pellets
      const dotSpacing = 28;
      const ghostColors = [
        'rgba(255, 59, 48, 0.38)',
        'rgba(255, 105, 180, 0.38)',
        'rgba(0, 245, 255, 0.38)',
        'rgba(255, 165, 0, 0.38)',
      ];

      lanes.forEach((ly, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const cycleW = width + 260;
        const headRaw = ((t * (68 + idx * 14) + idx * 290) % cycleW) - 130;
        const pacX = dir === 1 ? headRaw : width - headRaw;

        // Pellets along lane
        for (let x = 14; x < width; x += dotSpacing) {
          const eaten = dir === 1 ? x < pacX && x > pacX - 180 : x > pacX && x < pacX + 180;
          if (eaten) continue;
          const isPower = Math.round(x / dotSpacing) % 9 === 0;
          const pulse = isPower ? 0.55 + 0.45 * Math.sin(t * 6 + idx) : 0.42;
          ctx.fillStyle = `rgba(255, 255, 0, ${(pulse * 0.65).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, ly, isPower ? 4.4 : 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Animated chomping Pac-silhouette
        const mouth = 0.08 + Math.abs(Math.sin(t * 9.5 + idx)) * 0.48;
        ctx.fillStyle = 'rgba(255, 255, 0, 0.44)';
        ctx.beginPath();
        ctx.moveTo(pacX, ly);
        if (dir === 1) {
          ctx.arc(pacX, ly, 11, mouth, Math.PI * 2 - mouth);
        } else {
          ctx.arc(pacX, ly, 11, Math.PI + mouth, Math.PI * 3 - mouth);
        }
        ctx.closePath();
        ctx.fill();

        // Two translucent neon ghosts chasing behind
        for (let g = 0; g < 2; g++) {
          const gx = pacX - dir * (44 + g * 32);
          const gy = ly + Math.sin(t * 6 + g * 2) * 1.5;
          const r = 10;
          ctx.fillStyle = ghostColors[(idx * 2 + g) % ghostColors.length];
          ctx.beginPath();
          ctx.arc(gx, gy - 2, r, Math.PI, 0);
          ctx.lineTo(gx + r, gy + r);
          ctx.lineTo(gx + r * 0.4, gy + r - 3.5);
          ctx.lineTo(gx, gy + r);
          ctx.lineTo(gx - r * 0.4, gy + r - 3.5);
          ctx.lineTo(gx - r, gy + r);
          ctx.closePath();
          ctx.fill();

          // Ghost eyes
          ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.beginPath();
          ctx.arc(gx - 3.5, gy - 2.5, 2.2, 0, Math.PI * 2);
          ctx.arc(gx + 3.5, gy - 2.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(37, 99, 255, 0.85)';
          ctx.beginPath();
          ctx.arc(gx - 3.5 + dir * 1, gy - 2.5, 1.1, 0, Math.PI * 2);
          ctx.arc(gx + 3.5 + dir * 1, gy - 2.5, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    // -----------------------------------------------------------------------
    // -----------------------------------------------------------------------
    // 8. DOOM (1993) — Phobos Mountains, UAC E1M1 Corridor, Nukage & Classic Pixel Hellfire
    // -----------------------------------------------------------------------
    const drawDoom1993 = (t: number) => {
      const cx = width * 0.5;
      const horizonY = height * 0.56;

      // 1. Overcast Phobos crimson sky clouds drifting slowly
      for (let i = 0; i < 7; i++) {
        const p = particles[i];
        const cw = 150 + p.size * 150;
        const ch = 22 + p.size * 20;
        const cxCloud = width + cw - (((p.x * (width + cw * 2) + t * (12 + p.speed * 10)) % (width + cw * 2)));
        const cyCloud = height * (0.04 + p.y * 0.34);
        const cGrad = ctx.createRadialGradient(
          cxCloud + cw * 0.5,
          cyCloud,
          4,
          cxCloud + cw * 0.5,
          cyCloud,
          cw * 0.52
        );
        cGrad.addColorStop(0, 'rgba(185, 28, 28, 0.16)');
        cGrad.addColorStop(0.55, 'rgba(120, 20, 16, 0.08)');
        cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cGrad;
        ctx.fillRect(cxCloud, cyCloud - ch, cw, ch * 2);
      }

      // 2. Jagged Episode 1 Phobos Volcanic Mountains + UAC Hangar Industrial Towers
      ctx.fillStyle = 'rgba(16, 7, 7, 0.78)';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      const peaks = 22;
      for (let i = 0; i <= peaks; i++) {
        const px = (i / peaks) * width;
        const h1 = Math.abs(Math.sin(i * 1.35 + 0.6)) * 52;
        const h2 = Math.abs(Math.cos(i * 2.7)) * 24;
        ctx.lineTo(px, horizonY - 12 - h1 - h2);
      }
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // UAC Hangar Bunker Pillars on Left & Right edges
      const pillarW = Math.max(28, width * 0.045);
      ctx.fillStyle = 'rgba(24, 16, 15, 0.65)';
      ctx.fillRect(0, horizonY - 68, pillarW, 74);
      ctx.fillRect(width - pillarW, horizonY - 76, pillarW, 82);
      // Blinking UAC hazard red beacons atop towers
      const beacon = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.4));
      ctx.fillStyle = `rgba(239, 35, 35, ${beacon.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pillarW * 0.5, horizonY - 72, 3.2, 0, Math.PI * 2);
      ctx.arc(width - pillarW * 0.5, horizonY - 80, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // 3. 2.5D First-Person E1M1 UAC Corridor Floor + Glowing Toxic Nukage River in Center
      const floorH = height - horizonY;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, width, floorH);
      ctx.clip();

      // Glowing green toxic nukage pit running down the center perspective aisle
      const nukageGrad = ctx.createLinearGradient(cx, horizonY, cx, height);
      nukageGrad.addColorStop(0, 'rgba(132, 204, 22, 0.03)');
      nukageGrad.addColorStop(0.55, 'rgba(132, 204, 22, 0.14)');
      nukageGrad.addColorStop(1, 'rgba(101, 163, 13, 0.06)');
      ctx.fillStyle = nukageGrad;
      ctx.beginPath();
      ctx.moveTo(cx - width * 0.035, horizonY);
      ctx.lineTo(cx + width * 0.035, horizonY);
      ctx.lineTo(cx + width * 0.19, height);
      ctx.lineTo(cx - width * 0.19, height);
      ctx.closePath();
      ctx.fill();

      // Perspective metal tech-base floor tiles scrolling toward viewer
      const rows = 10;
      const zOff = (t * 0.62) % 1;
      for (let r = 0; r < rows; r++) {
        const z = (r + zOff) / rows;
        const y = horizonY + Math.pow(z, 2.05) * floorH;
        ctx.strokeStyle = `rgba(239, 35, 35, ${(0.06 + z * 0.18).toFixed(3)})`;
        ctx.lineWidth = 0.8 + z * 1.1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      // Corridor perspective rails
      for (const side of [-1, 1]) {
        for (const mult of [0.035, 0.11, 0.24]) {
          ctx.strokeStyle =
            mult === 0.035 ? 'rgba(132, 204, 22, 0.22)' : 'rgba(239, 35, 35, 0.14)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx + side * width * mult, horizonY);
          ctx.lineTo(cx + side * width * (mult * 5.2), height);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4. Iconic DOOM (1993) Procedural Pixel-Block Hellfire along Bottom Edge
      const pxSize = Math.max(6, Math.round(width / 115));
      const cols = Math.ceil(width / pxSize);
      const maxFireRows = Math.max(7, Math.round((height * 0.22) / pxSize));
      const firePalette = [
        'rgba(127, 29, 29, 0.34)',
        'rgba(185, 28, 28, 0.38)',
        'rgba(220, 38, 38, 0.42)',
        'rgba(234, 88, 12, 0.42)',
        'rgba(245, 158, 11, 0.40)',
        'rgba(253, 224, 71, 0.34)',
      ];
      for (let c = 0; c < cols; c++) {
        // Multi-frequency turbulent wave for authentic flickering DOOM flames
        const flameWave =
          Math.sin(c * 0.34 + t * 5.2) * 0.35 +
          Math.sin(c * 0.82 - t * 8.4) * 0.3 +
          Math.cos(c * 1.47 + t * 11.3) * 0.2 +
          0.55;
        const hRows = Math.max(1, Math.min(maxFireRows, Math.round(flameWave * maxFireRows)));
        for (let r = 0; r < hRows; r++) {
          const heat = 1 - r / Math.max(1, hRows);
          const colorIdx = Math.min(
            firePalette.length - 1,
            Math.max(0, Math.floor(heat * firePalette.length))
          );
          ctx.fillStyle = firePalette[colorIdx];
          ctx.fillRect(c * pxSize, height - (r + 1) * pxSize, pxSize - 1, pxSize - 1);
        }
      }

      // 5. Floating Hellfire Embers & Red Cacodemon-style Plasma Sparks rising
      for (let i = 7; i < 36; i++) {
        const p = particles[i];
        const ex = ((p.x + Math.sin(t * 1.5 + p.phase) * 0.028 + 10) % 1) * width;
        const ey = height - (((p.y * height + t * (34 + p.speed * 42)) % (height + 20)));
        const pulse = 0.4 + 0.5 * Math.sin(t * 7 + p.phase);
        const isNukage = i % 7 === 0;
        ctx.fillStyle = isNukage
          ? `rgba(132, 204, 22, ${(pulse * 0.55).toFixed(3)})`
          : p.colorIdx % 2 === 0
            ? `rgba(245, 158, 11, ${(pulse * 0.65).toFixed(3)})`
            : `rgba(239, 35, 35, ${(pulse * 0.65).toFixed(3)})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), Math.round(2 + p.size * 2.5), Math.round(2 + p.size * 2.5));
      }

      // 6. Subtle UAC Steel HUD Telemetry Corner Stamp (E1M1 • PHOBOS)
      ctx.save();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(239, 35, 35, 0.24)';
      ctx.fillText('UAC // E1M1 HANGAR — PHOBOS', 16, height - 12);
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (!reducedMotion) {
        elapsed += dt;
      }

      ctx.clearRect(0, 0, width, height);

      switch (theme) {
        case 'cyber-neon':
          drawCyberNeon(elapsed);
          break;
        case 'classic-crt':
          drawClassicCrt(elapsed);
          break;
        case 'taito-white':
          drawTaitoWhite(elapsed);
          break;
        case 'kingdom-8bit':
          drawKingdom8Bit(elapsed);
          break;
        case 'green-speed':
          drawGreenSpeed(elapsed);
          break;
        case 'heavy-slugger':
          drawHeavySlugger(elapsed);
          break;
        case 'maze-1980':
          drawMaze1980(elapsed);
          break;
        case 'doom':
          drawDoom1993(elapsed);
          break;
      }

      if (!reducedMotion && !paused) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (!paused) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [theme, paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="spincade-theme-canvas"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    />
  );
};
