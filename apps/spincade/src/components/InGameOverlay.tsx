import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Disc,
  Gamepad2,
  HardDrive,
  Loader2,
  Lock,
} from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { GameEntry, Orientation, RetroArchLaunchState, VideoShaderId } from '../types';

interface InGameOverlayProps {
  game: GameEntry;
  effectiveCore: string;
  videoShader: VideoShaderId;
  integerScaling: boolean;
  orientation: Orientation;
  smartStay: boolean;
  launchState?: RetroArchLaunchState | null;
  onExit: () => void;
}

/**
 * Interactive In-Game Arcade Preview Canvas:
 * - Arkanoid: real playable paddle via Mouse Wheel (Spinner) or Left/Right arrows!
 * - Shmup TATE: playable starship shooting neon beams with arrow keys!
 * - Tempest / Others: dynamic 60fps retro vector/pixel attract demo!
 */
export const InGameOverlay: React.FC<InGameOverlayProps> = ({
  game,
  effectiveCore,
  videoShader,
  integerScaling,
  orientation,
  smartStay,
  launchState,
  onExit,
}) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const inputRef = useRef({ left: false, right: false, up: false, down: false, paddleX: 0.5 });
  const isRealRom = Boolean(game.playable);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') inputRef.current.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w') inputRef.current.up = true;
      if (e.key === 'ArrowDown') inputRef.current.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') inputRef.current.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w') inputRef.current.up = false;
      if (e.key === 'ArrowDown') inputRef.current.down = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      inputRef.current.paddleX = Math.max(
        0.1,
        Math.min(0.9, inputRef.current.paddleX + e.deltaY * 0.0009)
      );
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  useEffect(() => {
    if (isRealRom) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = orientation === 'portrait' ? 480 : 800;
    const h = orientation === 'portrait' ? 800 : 480;
    canvas.width = w;
    canvas.height = h;

    const [p1, p2, p3] = game.palette;
    let raf = 0;
    let t = 0;

    // Arkanoid state
    let ballX = w * 0.5;
    let ballY = h * 0.65;
    let ballVx = 3.6;
    let ballVy = -4.2;
    const bricks: { x: number; y: number; bw: number; bh: number; alive: boolean; color: string }[] = [];
    const cols = orientation === 'portrait' ? 7 : 10;
    const rows = 5;
    const pad = 16;
    const bw = (w - pad * 2 - (cols - 1) * 6) / cols;
    const bh = 16;
    const rowColors = [p1, p2, p3, '#facc15', '#38bdf8'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: pad + c * (bw + 6),
          y: 78 + r * (bh + 6),
          bw,
          bh,
          alive: true,
          color: rowColors[r % rowColors.length],
        });
      }
    }

    // Starfield for Shmup / General
    const stars = Array.from({ length: 65 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      s: 1 + Math.random() * 2.5,
    }));
    let shipX = w * 0.5;
    let shipY = h * 0.8;
    const bullets: { x: number; y: number; vx: number; vy: number; enemy?: boolean }[] = [];

    const render = () => {
      t += 1;
      ctx.fillStyle = '#050812';
      ctx.fillRect(0, 0, w, h);

      // Move player input
      if (inputRef.current.left) {
        inputRef.current.paddleX = Math.max(0.1, inputRef.current.paddleX - 0.018);
        shipX = Math.max(28, shipX - 5);
      }
      if (inputRef.current.right) {
        inputRef.current.paddleX = Math.min(0.9, inputRef.current.paddleX + 0.018);
        shipX = Math.min(w - 28, shipX + 5);
      }
      if (inputRef.current.up) shipY = Math.max(90, shipY - 4.5);
      if (inputRef.current.down) shipY = Math.min(h - 60, shipY + 4.5);

      // Background starfield
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const st of stars) {
        st.y += st.s * 1.4;
        if (st.y > h) {
          st.y = 0;
          st.x = Math.random() * w;
        }
        ctx.fillRect(st.x, st.y, st.s, st.s);
      }

      if (game.demoType === 'spinner-arkanoid') {
        // Draw bricks
        for (const b of bricks) {
          if (!b.alive) continue;
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x, b.y, b.bw, b.bh);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.strokeRect(b.x, b.y, b.bw, b.bh);
        }

        // Paddle
        const pw = 96;
        const ph = 14;
        const px = inputRef.current.paddleX * w - pw / 2;
        const py = h - 78;
        ctx.fillStyle = p1;
        ctx.shadowColor = p1;
        ctx.shadowBlur = 16;
        ctx.fillRect(px, py, pw, ph);
        ctx.shadowBlur = 0;

        // Ball physics
        ballX += ballVx;
        ballY += ballVy;
        if (ballX < 10 || ballX > w - 10) ballVx *= -1;
        if (ballY < 56) ballVy *= -1;
        if (ballY > h - 20) {
          ballX = w * 0.5;
          ballY = h * 0.6;
          ballVy = -Math.abs(ballVy);
        }
        if (ballY + 7 >= py && ballY - 7 <= py + ph && ballX >= px && ballX <= px + pw && ballVy > 0) {
          ballVy *= -1;
          const hitPos = (ballX - (px + pw / 2)) / (pw / 2);
          ballVx = hitPos * 6.2;
        }

        for (const b of bricks) {
          if (b.alive && ballX >= b.x && ballX <= b.x + b.bw && ballY >= b.y && ballY <= b.y + b.bh) {
            b.alive = false;
            ballVy *= -1;
            setScore((s) => s + 100);
            break;
          }
        }

        ctx.beginPath();
        ctx.arc(ballX, ballY, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (game.demoType === 'spinner-tempest') {
        // Rotating neon Tempest vector web
        const cx = w / 2;
        const cy = h / 2 + 10;
        const spokes = 12;
        const rOuter = Math.min(w, h) * 0.36;
        const rInner = rOuter * 0.28;
        const activeLane = Math.floor(inputRef.current.paddleX * spokes) % spokes;

        for (let i = 0; i < spokes; i++) {
          const a1 = (i / spokes) * Math.PI * 2 + t * 0.004;
          const a2 = ((i + 1) / spokes) * Math.PI * 2 + t * 0.004;
          const isLane = i === activeLane;
          ctx.strokeStyle = isLane ? p2 : p1;
          ctx.lineWidth = isLane ? 3.5 : 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner);
          ctx.lineTo(cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter);
          ctx.lineTo(cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter);
          ctx.lineTo(cx + Math.cos(a2) * rInner, cy + Math.sin(a2) * rInner);
          ctx.stroke();
        }
      } else {
        // Playable Danmaku / Arcade Action Stage
        if (t % 9 === 0) {
          bullets.push({ x: shipX - 8, y: shipY - 14, vx: 0, vy: -10 });
          bullets.push({ x: shipX + 8, y: shipY - 14, vx: 0, vy: -10 });
        }
        if (t % 24 === 0) {
          const bossX = w / 2 + Math.sin(t * 0.03) * (w * 0.25);
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 + t * 0.05;
            bullets.push({
              x: bossX,
              y: 130,
              vx: Math.cos(ang) * 2.6,
              vy: Math.sin(ang) * 2.6 + 1.2,
              enemy: true,
            });
          }
          setScore((s) => s + 25);
        }

        // Boss core
        const bx = w / 2 + Math.sin(t * 0.03) * (w * 0.25);
        ctx.fillStyle = p1;
        ctx.shadowColor = p1;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(bx, 130, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const bl = bullets[i];
          bl.x += bl.vx;
          bl.y += bl.vy;
          if (bl.y < -20 || bl.y > h + 20 || bl.x < -20 || bl.x > w + 20) {
            bullets.splice(i, 1);
            continue;
          }
          ctx.fillStyle = bl.enemy ? p2 : p3;
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, bl.enemy ? 4.5 : 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Player ship
        ctx.fillStyle = p3;
        ctx.beginPath();
        ctx.moveTo(shipX, shipY - 18);
        ctx.lineTo(shipX - 15, shipY + 14);
        ctx.lineTo(shipX, shipY + 6);
        ctx.lineTo(shipX + 15, shipY + 14);
        ctx.closePath();
        ctx.fill();
      }

      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, [game, orientation, isRealRom]);

  const resolvedCore = launchState?.core ?? effectiveCore;
  const isLaunching = isRealRom && (!launchState || launchState.status === 'launching');
  const isLaunched = isRealRom && launchState?.status === 'launched';
  const isError = isRealRom && launchState?.status === 'error';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        background: '#050812',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {!isRealRom && (
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            display: 'block',
            imageRendering: integerScaling ? 'pixelated' : 'auto',
          }}
        />
      )}

      {/* Real ROM RetroArch Launch Backdrop */}
      {isRealRom && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: isError
              ? 'radial-gradient(circle at 50% 42%, rgba(239,68,68,0.22) 0%, #050812 68%)'
              : 'radial-gradient(circle at 50% 42%, rgba(16,245,160,0.18) 0%, rgba(0,245,255,0.08) 38%, #050812 72%)',
          }}
        />
      )}

      {/* Live RetroArch Video Shader Preview Overlay */}
      {videoShader !== 'none' && (
        <div className={`video-shader-overlay shader-${videoShader}`} />
      )}

      {/* Top RetroArch Live HUD */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'linear-gradient(180deg, rgba(4,7,15,0.88), rgba(4,7,15,0))',
        }}
      >
        <div>
          <div className="font-display" style={{ fontSize: 13, fontWeight: 900, color: '#ffffff' }}>
            {game.title}
          </div>
          <div className="font-mono" style={{ fontSize: 9.5, color: '#94a3b8' }}>
            <Cpu size={10} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            RetroArch • {resolvedCore} • {isRealRom ? 'ROM LOCALE' : '60 FPS'} • {t('ingame.shaderLabel')}: {videoShader.toUpperCase()}
          </div>
        </div>

        <div className="font-mono" style={{ textAlign: 'right' }}>
          {isRealRom ? (
            <div style={{ fontSize: 11, fontWeight: 800, color: isError ? '#f87171' : '#34f5b2' }}>
              {isError ? 'LAUNCH FAILED' : isLaunched ? `PID ${launchState?.pid ?? 'LIVE'}` : 'STARTING...'}
            </div>
          ) : (
            <div style={{ fontSize: 13, fontWeight: 800, color: '#facc15' }}>
              1UP {String(score).padStart(6, '0')}
            </div>
          )}
          <div style={{ fontSize: 9, color: '#00f5a0' }}>
            {orientation === 'portrait' ? 'TATE 480×800' : 'LAND 800×480'}
          </div>
        </div>
      </div>

      {/* Real RetroArch Launch Status Stage */}
      {isRealRom && (
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: orientation === 'portrait' ? '16px 20px' : '12px 28px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: orientation === 'portrait' ? 410 : 540,
              borderRadius: 16,
              padding: orientation === 'portrait' ? '22px 18px' : '20px 24px',
              background: 'rgba(9, 14, 28, 0.88)',
              border: `1.5px solid ${
                isError
                  ? 'rgba(248, 113, 113, 0.65)'
                  : isLaunched
                    ? 'rgba(52, 245, 178, 0.72)'
                    : 'rgba(0, 245, 255, 0.55)'
              }`,
              boxShadow: isError
                ? '0 16px 46px rgba(0,0,0,0.6), 0 0 28px rgba(239,68,68,0.22)'
                : '0 16px 46px rgba(0,0,0,0.6), 0 0 32px rgba(16,245,160,0.2)',
              backdropFilter: 'blur(14px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: isError
                  ? 'rgba(239, 68, 68, 0.16)'
                  : isLaunched
                    ? 'rgba(16, 245, 160, 0.16)'
                    : 'rgba(0, 245, 255, 0.14)',
                border: `1px solid ${
                  isError
                    ? 'rgba(248, 113, 113, 0.55)'
                    : isLaunched
                      ? 'rgba(52, 245, 178, 0.65)'
                      : 'rgba(0, 245, 255, 0.55)'
                }`,
                color: isError ? '#f87171' : isLaunched ? '#34f5b2' : '#00f5ff',
              }}
            >
              {isLaunching && (
                <Loader2 size={26} style={{ animation: 'spin 0.9s linear infinite' }} />
              )}
              {isLaunched && <CheckCircle2 size={28} />}
              {isError && <AlertTriangle size={26} />}
            </div>

            <div
              className="font-display"
              style={{
                fontSize: orientation === 'portrait' ? 16 : 18,
                fontWeight: 900,
                letterSpacing: '0.09em',
                color: isError ? '#fca5a5' : isLaunched ? '#34f5b2' : '#ffffff',
              }}
            >
              {isLaunching
                ? 'AVVIO RETROARCH...'
                : isLaunched
                  ? 'RETROARCH AVVIATO'
                  : 'AVVIO RETROARCH NON RIUSCITO'}
            </div>

            <div
              className="font-mono"
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                color: '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <span className="badge-pill" style={{ borderColor: 'rgba(0,245,255,0.45)', color: '#7dd3fc' }}>
                <Cpu size={10} /> {resolvedCore}
              </span>
              {isLaunched && launchState?.pid !== undefined && (
                <span className="badge-pill rom-ready">
                  PID {launchState.pid}
                </span>
              )}
            </div>

            <div
              className="font-mono"
              style={{
                fontSize: 10,
                color: '#94a3b8',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                padding: '4px 9px',
                borderRadius: 7,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
              title={game.romPath || game.romFile}
            >
              <HardDrive size={11} style={{ flexShrink: 0, color: '#34f5b2' }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {game.romPath || game.romFile}
              </span>
            </div>

            {launchState?.message && (
              <div
                style={{
                  fontSize: 11.5,
                  lineHeight: 1.4,
                  color: isError ? '#fecaca' : '#cbd5e1',
                  background: isError ? 'rgba(239,68,68,0.12)' : 'rgba(16,245,160,0.08)',
                  border: `1px solid ${isError ? 'rgba(248,113,113,0.35)' : 'rgba(52,245,178,0.28)'}`,
                  borderRadius: 9,
                  padding: '8px 12px',
                  width: '100%',
                }}
              >
                {launchState.message}
              </div>
            )}

            <button
              type="button"
              onClick={onExit}
              style={{
                marginTop: 4,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '8px 16px',
                borderRadius: 10,
                border: `1px solid ${isError ? 'rgba(248,113,113,0.65)' : 'rgba(52,245,178,0.7)'}`,
                background: isError ? 'rgba(239,68,68,0.2)' : 'rgba(16,245,160,0.16)',
                color: '#ffffff',
                fontFamily: 'Orbitron, sans-serif',
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: '0.07em',
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={13} /> ESC • {t('ingame.backToSpincade')}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Controls + Smart Stay Exit Banner */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          marginTop: 'auto',
          padding: '10px 12px',
          background: 'linear-gradient(0deg, rgba(4,7,15,0.92), rgba(4,7,15,0))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {game.spinner && (
            <span className="badge-pill spinner">
              <Disc size={10} /> {t('ingame.moveSpinner')}
            </span>
          )}
          {game.c64JumpUp && (
            <span className="badge-pill c64">
              <Gamepad2 size={10} /> {t('ingame.c64Active')}
            </span>
          )}
          {!game.spinner && !game.c64JumpUp && (
            <span className="badge-pill">
              {t('ingame.moveShip')}
            </span>
          )}
          {orientation === 'portrait' && smartStay && (
            <span className="badge-pill" style={{ color: '#00f5a0' }}>
              <Lock size={9} /> {t('ingame.smartStayKeep')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onExit}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.35)',
            background: 'rgba(15, 23, 42, 0.85)',
            color: '#ffffff',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 10.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={12} /> {t('ingame.backToSpincade')}
        </button>
      </div>
    </div>
  );
};
