import React, { useEffect, useState } from 'react';
import { GameEntry, SystemEntry } from '../types';

type AssetFallbackStage = 'png' | 'svg' | 'builtin';

/**
 * Faithful SVG hardware illustrations for all 30 systems,
 * with automatic drop-in override if `/assets/systems/{systemId}.png` or `.svg` exists.
 */
export const SystemHardwareArt: React.FC<{
  system: SystemEntry;
  size?: number;
  isCabinetMode?: boolean;
}> = ({
  system,
  size = 110,
  isCabinetMode = false,
}) => {
  const isBuiltinOnly = system.id.startsWith('collection-');
  const [stage, setStage] = useState<AssetFallbackStage>(isBuiltinOnly ? 'builtin' : 'png');

  useEffect(() => {
    setStage(system.id.startsWith('collection-') ? 'builtin' : 'png');
  }, [system.id]);

  if (stage === 'png' || stage === 'svg') {
    const src = `/assets/systems/${system.id}.${stage}`;
    return (
      <img
        src={src}
        alt={system.name}
        width={size}
        height={size}
        style={{ width: size, height: size, objectFit: 'contain', display: 'block' }}
        onError={() => {
          setStage((prev) => (prev === 'png' ? 'svg' : 'builtin'));
        }}
      />
    );
  }

  const c1 = system.accentColor;
  const c2 = system.secondaryColor;

  switch (system.id) {
    /* COLLECTION 1: ★ Preferiti — Neon Star with Orbital Halo & Sparkles */
    case 'collection-favorites':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="col-fav-star" x1="20" y1="14" x2="100" y2="106" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fff7ad" />
              <stop offset="48%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <radialGradient id="col-fav-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={c1} stopOpacity="0.45" />
              <stop offset="100%" stopColor={c2} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="50" fill="url(#col-fav-glow)" />
          <circle cx="60" cy="60" r="44" stroke={c1} strokeOpacity="0.4" strokeWidth="1.6" strokeDasharray="6 5" />
          <ellipse
            cx="60"
            cy="60"
            rx="48"
            ry="20"
            transform="rotate(-24 60 60)"
            stroke={c2}
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <polygon
            points="60,16 71.5,42.5 100,45.5 78.2,64.2 84.8,92.5 60,77.8 35.2,92.5 41.8,64.2 20,45.5 48.5,42.5"
            fill="url(#col-fav-star)"
            stroke="#fffbeb"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="60,30 66.5,46 84,48 70.5,59 74.5,76 60,67 45.5,76 49.5,59 36,48 53.5,46"
            fill="#ffffff"
            fillOpacity="0.22"
          />
          <circle cx="24" cy="28" r="3" fill="#fff7ad" />
          <circle cx="98" cy="30" r="2.2" fill={c1} />
          <circle cx="94" cy="92" r="2.8" fill={c2} />
          <circle cx="26" cy="88" r="2" fill="#fff7ad" />
        </svg>
      );

    /* COLLECTION 2: Giochi Pronti (READY • ROM) — Luminous Arcade ROM Cartridge & Chip */
    case 'collection-playable':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="col-rom-body" x1="18" y1="14" x2="102" y2="106" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </linearGradient>
            <linearGradient id="col-rom-neon" x1="22" y1="22" x2="98" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          {/* Cartridge Shell */}
          <path
            d="M24 18 H88 L98 28 V96 Q98 102 92 102 H28 Q22 102 22 96 V24 Q22 18 24 18 Z"
            fill="url(#col-rom-body)"
            stroke="url(#col-rom-neon)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Top Grip Ribs */}
          <g stroke={c1} strokeOpacity="0.5" strokeWidth="1.6">
            <line x1="30" y1="24" x2="80" y2="24" />
            <line x1="30" y1="29" x2="84" y2="29" />
          </g>
          {/* Glowing Label Window */}
          <rect x="30" y="36" width="60" height="40" rx="5" fill="#041219" stroke={c1} strokeWidth="1.6" />
          {/* Microchip Core Inside Label */}
          <rect x="46" y="45" width="28" height="22" rx="3" fill="#0b1f2a" stroke={c2} strokeWidth="1.8" />
          {/* Play Triangle Inside Chip */}
          <polygon points="56,50 68,56 56,62" fill={c1} />
          {/* Circuit Traces */}
          <g stroke={c1} strokeWidth="1.4" strokeLinecap="round">
            <line x1="36" y1="51" x2="46" y2="51" />
            <line x1="36" y1="61" x2="46" y2="61" />
            <line x1="74" y1="51" x2="84" y2="51" />
            <line x1="74" y1="61" x2="84" y2="61" />
          </g>
          {/* READY LED Pill */}
          <rect x="36" y="82" width="48" height="11" rx="5.5" fill={c1} fillOpacity="0.16" stroke={c1} strokeWidth="1.2" />
          <circle cx="44" cy="87.5" r="2.6" fill={c1} />
          <text x="64" y="90.3" textAnchor="middle" fill={c1} fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.5" letterSpacing="1">
            READY
          </text>
          {/* Bottom Gold Edge Connector Pins */}
          {[34, 42, 50, 58, 66, 74, 82].map((px) => (
            <rect key={px} x={px} y="102" width="4" height="6" rx="1" fill="#facc15" />
          ))}
        </svg>
      );

    /* COLLECTION 1B: 🏆 Top Rated (4–5★) — Glowing Arcade Championship Trophy */
    case 'collection-top-rated':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="col-top-grad" x1="25" y1="14" x2="95" y2="106" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="58" r="46" stroke="url(#col-top-grad)" strokeWidth="2.2" strokeOpacity="0.45" strokeDasharray="10 6" />
          {/* Trophy Handles */}
          <path d="M36 32 H24 C24 50 32 58 42 58" stroke="url(#col-top-grad)" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M84 32 H96 C96 50 88 58 78 58" stroke="url(#col-top-grad)" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          {/* Trophy Cup Body */}
          <path
            d="M36 24 H84 V48 C84 64 73 74 60 74 C47 74 36 64 36 48 Z"
            fill="#140d06"
            stroke="url(#col-top-grad)"
            strokeWidth="3"
          />
          {/* Glowing Star Inside Cup */}
          <polygon
            points="60,34 64,43 74,44 66,50 69,60 60,54 51,60 54,50 46,44 56,43"
            fill="#fde047"
          />
          {/* Stem & Pedestal */}
          <rect x="54" y="74" width="12" height="14" fill="url(#col-top-grad)" />
          <rect x="40" y="88" width="40" height="8" rx="3" fill="#140d06" stroke="url(#col-top-grad)" strokeWidth="2.2" />
          <rect x="32" y="96" width="56" height="8" rx="3" fill="url(#col-top-grad)" />
          {/* Top 4-5★ Badge */}
          <text x="60" y="18" textAnchor="middle" fill="#fde047" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="9.5" letterSpacing="1.5">
            4–5 ★
          </text>
        </svg>
      );

    /* COLLECTION 3: ↻ Verticali (TATE) — Rotating 90° TATE Monitor with Gyro Arrows */
    case 'collection-tate':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="col-tate-grad" x1="20" y1="12" x2="100" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          {/* Outer Gyro Rotation Arcs */}
          <path d="M22 44 A44 44 0 0 1 76 18" stroke={c1} strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="82,19 71,12 73,24" fill={c1} />
          <path d="M98 76 A44 44 0 0 1 44 102" stroke={c2} strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="38,101 49,108 47,96" fill={c2} />
          {/* Ghost Horizontal Reference Frame */}
          <rect
            x="22"
            y="42"
            width="76"
            height="36"
            rx="7"
            stroke="#94a3b8"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          {/* Main Vertical 90° TATE Display */}
          <rect
            x="38"
            y="22"
            width="44"
            height="76"
            rx="8"
            fill="#0b1020"
            stroke="url(#col-tate-grad)"
            strokeWidth="2.6"
          />
          {/* Inner Vertical Screen */}
          <rect x="43" y="28" width="34" height="62" rx="4" fill="#060814" stroke={c1} strokeWidth="1.2" />
          {/* Shmup Ship & Neon Bullet Curtain Inside Screen */}
          <polygon points="60,74 54,84 60,81 66,84" fill={c1} />
          <line x1="60" y1="69" x2="60" y2="56" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="52" cy="40" r="2.6" fill={c2} />
          <circle cx="60" cy="36" r="3" fill={c1} />
          <circle cx="68" cy="40" r="2.6" fill={c2} />
          <circle cx="55" cy="49" r="2" fill="#facc15" />
          <circle cx="65" cy="49" r="2" fill="#facc15" />
          {/* 90° Badge */}
          <text x="60" y="96" textAnchor="middle" fill={c1} fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6">
            90° TATE
          </text>
        </svg>
      );

    /* COLLECTION 4: ⏱️ Ultimi Giocati — Neon Arcade Chronograph Clock */
    case 'collection-recent':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="col-rec-ring" x1="16" y1="16" x2="104" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          {/* Outer Rewind Arc */}
          <path d="M26 36 A44 44 0 1 1 20 68" stroke="url(#col-rec-ring)" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="18,42 29,39 24,29" fill={c1} />
          {/* Clock Dial Body */}
          <circle cx="60" cy="60" r="35" fill="#091122" stroke={c1} strokeWidth="2" />
          <circle cx="60" cy="60" r="29" fill="none" stroke={c2} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 4" />
          {/* 12 Hour Ticks */}
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1="60"
              y1="29"
              x2="60"
              y2={i % 3 === 0 ? '35' : '32.5'}
              stroke={i % 3 === 0 ? c1 : '#64748b'}
              strokeWidth={i % 3 === 0 ? '2.2' : '1.3'}
              strokeLinecap="round"
              transform={`rotate(${i * 30} 60 60)`}
            />
          ))}
          {/* Clock Hands */}
          <line x1="60" y1="60" x2="60" y2="40" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="60" y1="60" x2="76" y2="66" stroke={c1} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="60" cy="60" r="4" fill={c2} stroke="#ffffff" strokeWidth="1.4" />
          {/* Mini Arcade Play Badge Bottom-Right */}
          <circle cx="88" cy="88" r="12" fill="#0b152b" stroke={c1} strokeWidth="2" />
          <polygon points="85,82.5 94,88 85,93.5" fill={c1} />
        </svg>
      );

    /* 1. Classic Upright Arcade Cabinet (Marquee, Curved CRT, Joystick, 6 Buttons, Coin Door) */
    case 'arcade':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-arc-cab" x1="20" y1="10" x2="100" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#26314a" />
              <stop offset="100%" stopColor="#0b0f1c" />
            </linearGradient>
            <linearGradient id="hw-arc-marq" x1="30" y1="16" x2="90" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          {/* Side Cabinet Silhouette */}
          <path
            d="M31 12 H89 L93 28 V60 L102 72 V80 L94 84 V110 H26 V84 L18 80 V72 L27 60 V28 Z"
            fill="url(#hw-arc-cab)"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* T-Molding Accent Trim */}
          <path
            d="M31 12 L27 28 V60 L18 72 V80 L26 84 V110 M89 12 L93 28 V60 L102 72 V80 L94 84 V110"
            stroke={c1}
            strokeWidth="1.6"
            opacity="0.85"
          />
          {/* Illuminated Marquee */}
          <rect x="33" y="15" width="54" height="12" rx="2.5" fill="url(#hw-arc-marq)" />
          <text x="60" y="24" textAnchor="middle" fill="#050814" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="7.5">
            ARCADE
          </text>
          {/* Speaker Grille */}
          <line x1="42" y1="31" x2="78" y2="31" stroke="#64748b" strokeWidth="1.4" strokeDasharray="3 2" />
          {/* Curved CRT Bezel & Screen */}
          <rect x="31" y="35" width="58" height="32" rx="5" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
          <rect x="35" y="38" width="50" height="26" rx="6" fill="#050914" stroke={c1} strokeWidth="1.4" />
          {/* CRT Glass Reflection & Gameplay Star */}
          <path d="M38 42 Q60 39 82 42" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2" strokeLinecap="round" />
          <polygon points="60,44 63,51 70,51 64,55 66,61 60,57 54,61 56,55 50,51 57,51" fill={c2} opacity="0.9" />
          {/* Control Panel Deck */}
          <polygon points="27,68 93,68 100,79 20,79" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          {/* Ball-Top Joystick */}
          <ellipse cx="38" cy="74" rx="5" ry="2.2" fill="#0f172a" />
          <line x1="38" y1="74" x2="38" y2="65" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="38" cy="64" r="4.2" fill={c2} stroke="#fff" strokeWidth="0.8" />
          {/* 6 Arcade Buttons */}
          <circle cx="56" cy="72" r="2.6" fill="#ef4444" />
          <circle cx="64" cy="71" r="2.6" fill="#facc15" />
          <circle cx="72" cy="72" r="2.6" fill="#22c55e" />
          <circle cx="58" cy="76.5" r="2.6" fill="#3b82f6" />
          <circle cx="66" cy="75.5" r="2.6" fill="#f97316" />
          <circle cx="74" cy="76.5" r="2.6" fill="#a855f7" />
          {/* Coin Door */}
          <rect x="44" y="87" width="32" height="19" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1.4" />
          <rect x="49" y="91" width="8" height="6" rx="1" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.7" />
          <rect x="63" y="91" width="8" height="6" rx="1" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.7" />
          <rect x="52" y="100" width="16" height="3" rx="1" fill="#334155" />
        </svg>
      );

    /* 2. SNK Neo Geo AES Console (Glossy Black, Gold Stripe, Thick Cartridge, MAX 330 MEGA) */
    case 'neogeo':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-neo-body" x1="12" y1="30" x2="108" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#26262a" />
              <stop offset="45%" stopColor="#111114" />
              <stop offset="100%" stopColor="#070709" />
            </linearGradient>
            <linearGradient id="hw-neo-gold" x1="16" y1="0" x2="104" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="50%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Thick AES Cartridge Inserted */}
          <rect x="30" y="16" width="60" height="24" rx="3" fill="#18181b" stroke="#52525b" strokeWidth="1.6" />
          <rect x="36" y="20" width="48" height="12" rx="1.5" fill="url(#hw-neo-gold)" opacity="0.9" />
          <text x="60" y="29" textAnchor="middle" fill="#111" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.5">
            SNK • AES
          </text>
          {/* Main Stepped Console Chassis */}
          <path
            d="M14 42 Q14 36 22 36 H98 Q106 36 106 42 L110 84 Q110 92 102 92 H18 Q10 92 10 84 Z"
            fill="url(#hw-neo-body)"
            stroke="#52525b"
            strokeWidth="2"
          />
          {/* Cartridge Slot Well */}
          <rect x="26" y="38" width="68" height="9" rx="2" fill="#050507" stroke="#3f3f46" strokeWidth="1" />
          {/* Iconic Gold Trim Band */}
          <rect x="13" y="54" width="94" height="3.5" fill="url(#hw-neo-gold)" />
          <text x="60" y="69" textAnchor="middle" fill="url(#hw-neo-gold)" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="10.5" letterSpacing="1.2">
            NEO•GEO
          </text>
          <text x="60" y="77" textAnchor="middle" fill="#a1a1aa" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="5.8">
            MAX 330 MEGA • PRO-GEAR SPEC
          </text>
          {/* Front DB15 Controller Ports & Reset */}
          <rect x="20" y="82" width="14" height="6" rx="1.5" fill="#09090b" stroke="#71717a" strokeWidth="1" />
          <rect x="38" y="82" width="14" height="6" rx="1.5" fill="#09090b" stroke="#71717a" strokeWidth="1" />
          <rect x="64" y="83" width="18" height="4" rx="1" fill="#27272a" stroke="#52525b" strokeWidth="0.8" />
          <rect x="88" y="82" width="10" height="5" rx="1.5" fill="#eab308" />
          {/* Power LED */}
          <circle cx="101" cy="46" r="2.2" fill="#ef4444" />
        </svg>
      );

    /* 3. Commodore 64 Breadbin (Iconic Beige/Brown Case, Dark Keyboard, Rainbow Stripe) */
    case 'c64':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-c64-case" x1="12" y1="26" x2="108" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#cfc1a9" />
              <stop offset="65%" stopColor="#b09e82" />
              <stop offset="100%" stopColor="#8c7a60" />
            </linearGradient>
          </defs>
          {/* Breadbin Rounded Sculpted Shell */}
          <rect x="8" y="28" width="104" height="66" rx="11" fill="url(#hw-c64-case)" stroke="#6e5d47" strokeWidth="2.2" />
          {/* Top Vent Grooves */}
          <g stroke="#78664e" strokeWidth="1.2" opacity="0.7">
            <line x1="20" y1="33" x2="100" y2="33" />
            <line x1="20" y1="36" x2="100" y2="36" />
          </g>
          {/* Silver Nameplate Badge with Rainbow Stripes */}
          <rect x="16" y="40" width="52" height="10" rx="2" fill="#d4d4d8" stroke="#52525b" strokeWidth="0.9" />
          <text x="20" y="47.5" fill="#18181b" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.5">
            C= 64
          </text>
          {/* Iconic 5-Color Rainbow Stripes */}
          <rect x="46" y="41.5" width="19" height="1.4" fill="#ef4444" />
          <rect x="46" y="43" width="19" height="1.4" fill="#f97316" />
          <rect x="46" y="44.5" width="19" height="1.4" fill="#facc15" />
          <rect x="46" y="46" width="19" height="1.4" fill="#22c55e" />
          <rect x="46" y="47.5" width="19" height="1.4" fill="#3b82f6" />
          {/* Red Power LED */}
          <circle cx="98" cy="45" r="2.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.8" />
          {/* Keyboard Well */}
          <rect x="13" y="54" width="94" height="35" rx="4" fill="#291f18" stroke="#5c4938" strokeWidth="1.2" />
          {/* Dark Brown QWERTY Keys Grid */}
          {[0, 1, 2, 3].map((row) =>
            Array.from({ length: 11 }).map((_, col) => (
              <rect
                key={`k-${row}-${col}`}
                x={16 + col * 6.8}
                y={57 + row * 6.4}
                width="5.6"
                height="5"
                rx="0.9"
                fill="#4a382b"
                stroke="#1c140e"
                strokeWidth="0.5"
              />
            ))
          )}
          {/* Function Keys Column (F1/F3/F5/F7 — lighter taupe) */}
          {[0, 1, 2, 3].map((row) => (
            <rect
              key={`f-${row}`}
              x="93"
              y={57 + row * 6.4}
              width="11"
              height="5"
              rx="0.9"
              fill="#8a7a68"
              stroke="#1c140e"
              strokeWidth="0.5"
            />
          ))}
          {/* Spacebar */}
          <rect x="30" y="82.8" width="44" height="4.6" rx="1" fill="#4a382b" />
        </svg>
      );

    /* 4. Super Nintendo / Super Famicom (Grey Shell, Rounded Cart Slot, 4-Color Iconic Emblem) */
    case 'snes':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-snes-body" x1="12" y1="22" x2="108" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="60%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          {/* Main Rounded Console Shell */}
          <rect x="12" y="22" width="96" height="76" rx="14" fill="url(#hw-snes-body)" stroke="#64748b" strokeWidth="2.2" />
          {/* Darker Grey Center Deck */}
          <rect x="20" y="26" width="80" height="54" rx="10" fill="#94a3b8" stroke="#64748b" strokeWidth="1.2" />
          {/* Raised Cartridge Slot */}
          <rect x="27" y="31" width="66" height="16" rx="7" fill="#cbd5e1" stroke="#475569" strokeWidth="1.3" />
          <rect x="34" y="36" width="52" height="5" rx="2" fill="#334155" />
          {/* Eject Bar */}
          <rect x="44" y="51" width="32" height="7" rx="3" fill="#64748b" />
          {/* Power & Reset Sliders */}
          <rect x="25" y="62" width="12" height="12" rx="3" fill="#475569" />
          <rect x="83" y="62" width="12" height="12" rx="3" fill="#475569" />
          {/* Iconic 4-Color Super Famicom / PAL SNES Dots */}
          <g transform="translate(52, 65)">
            <circle cx="4" cy="2" r="3.4" fill="#ef4444" />
            <circle cx="12" cy="0" r="3.4" fill="#facc15" />
            <circle cx="5" cy="9" r="3.4" fill="#3b82f6" />
            <circle cx="13" cy="7" r="3.4" fill="#22c55e" />
          </g>
          {/* Front Controller Ports */}
          <rect x="24" y="84" width="28" height="9" rx="4" fill="#334155" />
          <rect x="68" y="84" width="28" height="9" rx="4" fill="#334155" />
          <circle cx="20" cy="88.5" r="2" fill="#ef4444" />
        </svg>
      );

    /* 5. SEGA Mega Drive Model 1 (Black Chassis, Center Circle Ring, Vents, Gold 16-BIT) */
    case 'megadrive':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-md-body" x1="12" y1="22" x2="108" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="50%" stopColor="#141417" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Main Matte Black Chassis */}
          <rect x="10" y="22" width="100" height="76" rx="9" fill="url(#hw-md-body)" stroke="#52525b" strokeWidth="2.2" />
          {/* Top-Right Ventilation Grille */}
          <g stroke="#3f3f46" strokeWidth="2" strokeLinecap="round">
            <line x1="72" y1="28" x2="102" y2="28" />
            <line x1="76" y1="33" x2="102" y2="33" />
            <line x1="80" y1="38" x2="102" y2="38" />
            <line x1="83" y1="43" x2="102" y2="43" />
          </g>
          {/* Iconic Center Circular Raised Ring */}
          <circle cx="56" cy="57" r="27" fill="#18181b" stroke="#52525b" strokeWidth="2.4" />
          <circle cx="56" cy="57" r="22" fill="#0f0f12" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.85" />
          {/* Cartridge Flap inside Circle */}
          <rect x="37" y="45" width="38" height="10" rx="2" fill="#27272a" stroke="#52525b" strokeWidth="1" />
          {/* Iconic Gold 16-BIT Branding */}
          <text
            x="56"
            y="71"
            textAnchor="middle"
            fill="#facc15"
            fontFamily="Orbitron, sans-serif"
            fontWeight="900"
            fontSize="10.5"
            letterSpacing="0.8"
          >
            16-BIT
          </text>
          {/* Left Volume Slider & Power */}
          <rect x="17" y="34" width="6" height="24" rx="2" fill="#09090b" stroke="#52525b" strokeWidth="1" />
          <rect x="17.5" y="42" width="5" height="6" rx="1" fill="#ef4444" />
          <rect x="16" y="72" width="12" height="7" rx="2" fill="#27272a" stroke="#71717a" strokeWidth="1" />
          {/* White Reset Button & Red LED */}
          <circle cx="94" cy="76" r="4.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
          <circle cx="56" cy="88" r="2.2" fill="#ef4444" />
        </svg>
      );

    /* 6. Sony PlayStation 1 (Classic Grey Box, Circular CD Lid, Power/Reset/Open Buttons) */
    case 'psx':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-ps1-body" x1="10" y1="22" x2="110" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#d4d8df" />
              <stop offset="55%" stopColor="#b8bec8" />
              <stop offset="100%" stopColor="#949ca8" />
            </linearGradient>
          </defs>
          {/* Main Classic Light-Grey Chassis */}
          <rect x="10" y="24" width="100" height="72" rx="6" fill="url(#hw-ps1-body)" stroke="#64748b" strokeWidth="2.2" />
          {/* Side Step Lines */}
          <line x1="28" y1="24" x2="28" y2="96" stroke="#858e9c" strokeWidth="1.2" />
          <line x1="92" y1="24" x2="92" y2="96" stroke="#858e9c" strokeWidth="1.2" />
          {/* Circular CD-ROM Lid */}
          <circle cx="60" cy="58" r="26" fill="#c2c8d2" stroke="#64748b" strokeWidth="2" />
          <circle cx="60" cy="58" r="21" fill="none" stroke="#94a3b8" strokeWidth="1" />
          {/* PlayStation Emblem in Lid Center */}
          <text x="60" y="61" textAnchor="middle" fill="#1e293b" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="10">
            PS1
          </text>
          {/* 4-Color Micro Accent Bar */}
          <rect x="46" y="66" width="7" height="2.4" fill="#ef4444" />
          <rect x="53" y="66" width="7" height="2.4" fill="#facc15" />
          <rect x="60" y="66" width="7" height="2.4" fill="#22c55e" />
          <rect x="67" y="66" width="7" height="2.4" fill="#3b82f6" />
          {/* Left Power & Reset Round Buttons */}
          <circle cx="19" cy="68" r="6" fill="#9ca3af" stroke="#475569" strokeWidth="1.2" />
          <circle cx="19" cy="50" r="3.6" fill="#9ca3af" stroke="#475569" strokeWidth="1" />
          <circle cx="19" cy="36" r="2" fill="#22c55e" />
          {/* Right Open Lid Button */}
          <circle cx="101" cy="68" r="6" fill="#9ca3af" stroke="#475569" strokeWidth="1.2" />
          {/* Front Memory Card & Controller Ports */}
          <rect x="33" y="88" width="22" height="5" rx="1" fill="#475569" />
          <rect x="65" y="88" width="22" height="5" rx="1" fill="#475569" />
        </svg>
      );

    /* 7. SEGA Dreamcast (Pearl-White Compact Body, Round Lid, Swirl, Triangle LED, 4 Ports) */
    case 'dreamcast':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-dc-body" x1="14" y1="20" x2="106" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#e8eef5" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          {/* Compact Pearl-White Square Chassis */}
          <rect x="14" y="20" width="92" height="78" rx="10" fill="url(#hw-dc-body)" stroke="#94a3b8" strokeWidth="2.2" />
          {/* Circular GD-ROM Lid */}
          <circle cx="60" cy="54" r="25" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
          {/* Iconic Dreamcast Orange/Blue Swirl */}
          <path
            d="M60 54 C60 50 66 50 66 55 C66 62 54 63 53 54 C52 44 69 41 73 53 C77 66 56 73 47 63 C39 54 46 37 62 36 C73 35 80 45 78 56"
            stroke="#ff5e1a"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          {/* Corner Power & Open Buttons */}
          <circle cx="24" cy="72" r="5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="96" cy="72" r="5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Iconic Orange Triangle Power LED */}
          <polygon points="60,81 56,87 64,87" fill="#ff5e1a" />
          {/* 4 Front Controller Ports */}
          <circle cx="27" cy="91" r="3" fill="#475569" />
          <circle cx="45" cy="91" r="3" fill="#475569" />
          <circle cx="75" cy="91" r="3" fill="#475569" />
          <circle cx="93" cy="91" r="3" fill="#475569" />
        </svg>
      );

    /* 9. SpinCade Settings Platform (Pi 5 Silicon Chip on RetroLab OS, or SpinCade Orbital/Gear Emblem on Desktop/Android) */
    case 'retrolab-settings':
      if (!isCabinetMode) {
        return (
          <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
            <defs>
              <radialGradient id="hw-sc-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={c1} stopOpacity="0.28" />
                <stop offset="65%" stopColor={c2} stopOpacity="0.12" />
                <stop offset="100%" stopColor="#050814" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="hw-sc-ring" x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={c1} />
                <stop offset="100%" stopColor={c2} />
              </linearGradient>
              <linearGradient id="hw-sc-gear" x1="26" y1="26" x2="94" y2="94" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>

            {/* Ambient Halo */}
            <circle cx="60" cy="60" r="54" fill="url(#hw-sc-glow)" />

            {/* Outer Orbital Rotation Arcs */}
            <path
              d="M 22 44 A 41 41 0 0 1 92 34"
              stroke={c1}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <polygon points="95,38 93,29 86,35" fill={c1} />

            <path
              d="M 98 76 A 41 41 0 0 1 28 86"
              stroke={c2}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <polygon points="25,82 27,91 34,85" fill={c2} />

            {/* Subtle Orbital Tick Ring */}
            <circle
              cx="60"
              cy="60"
              r="46"
              stroke="url(#hw-sc-ring)"
              strokeOpacity="0.3"
              strokeWidth="1.2"
              strokeDasharray="3 5"
            />

            {/* Precision 12-Tooth Gear */}
            <g transform="translate(60, 60)">
              {Array.from({ length: 12 }).map((_, i) => (
                <rect
                  key={`sc-tooth-${i}`}
                  x="-3.6"
                  y="-34.5"
                  width="7.2"
                  height="8"
                  rx="1.6"
                  fill="url(#hw-sc-gear)"
                  stroke="#64748b"
                  strokeWidth="1"
                  transform={`rotate(${i * 30})`}
                />
              ))}
            </g>
            <circle cx="60" cy="60" r="29" fill="url(#hw-sc-gear)" stroke="url(#hw-sc-ring)" strokeWidth="2" />
            <circle cx="60" cy="60" r="23" fill="#090e1a" stroke="#334155" strokeWidth="1" />

            {/* Inner SpinCade Gyroscopic Screen Core */}
            <rect
              x="51"
              y="44"
              width="18"
              height="32"
              rx="4"
              fill="none"
              stroke={c2}
              strokeOpacity="0.6"
              strokeWidth="1.4"
              strokeDasharray="3 2.5"
            />
            <rect
              x="44"
              y="51"
              width="32"
              height="18"
              rx="4"
              fill="#0b152e"
              stroke={c1}
              strokeWidth="2"
            />
            <circle cx="60" cy="60" r="5.5" fill="#040712" stroke="url(#hw-sc-ring)" strokeWidth="1.8" />
            <circle cx="60" cy="60" r="2.1" fill="#ffffff" />
          </svg>
        );
      }
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <radialGradient id="hw-rl-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={c1} stopOpacity="0.28" />
              <stop offset="65%" stopColor={c2} stopOpacity="0.12" />
              <stop offset="100%" stopColor="#050814" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hw-rl-ring" x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <linearGradient id="hw-rl-chip" x1="36" y1="36" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27344d" />
              <stop offset="55%" stopColor="#111827" />
              <stop offset="100%" stopColor="#070b14" />
            </linearGradient>
            <linearGradient id="hw-rl-gear" x1="26" y1="26" x2="94" y2="94" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>

          {/* Ambient Cyber Halo */}
          <circle cx="60" cy="60" r="54" fill="url(#hw-rl-glow)" />

          {/* Outer TATE 90° Motorized Rotation Ring (Dual Arcs + Arrowheads) */}
          <path
            d="M 22 44 A 41 41 0 0 1 92 34"
            stroke={c1}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="95,38 93,29 86,35" fill={c1} />

          <path
            d="M 98 76 A 41 41 0 0 1 28 86"
            stroke={c2}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="25,82 27,91 34,85" fill={c2} />

          {/* Subtle Orbital Tick Marks */}
          <circle
            cx="60"
            cy="60"
            r="46"
            stroke="url(#hw-rl-ring)"
            strokeOpacity="0.28"
            strokeWidth="1.2"
            strokeDasharray="3 5"
          />

          {/* Precision Mechanical Gear (12 Teeth) */}
          <g transform="translate(60, 60)">
            {Array.from({ length: 12 }).map((_, i) => (
              <rect
                key={`tooth-${i}`}
                x="-3.6"
                y="-34.5"
                width="7.2"
                height="8"
                rx="1.6"
                fill="url(#hw-rl-gear)"
                stroke="#64748b"
                strokeWidth="1"
                transform={`rotate(${i * 30})`}
              />
            ))}
          </g>
          <circle cx="60" cy="60" r="29" fill="url(#hw-rl-gear)" stroke="url(#hw-rl-ring)" strokeWidth="1.8" />
          <circle cx="60" cy="60" r="24" fill="#090e1a" stroke="#334155" strokeWidth="1" />

          {/* Pi 5 Silicon Chip Gold Pins (Top, Bottom, Left, Right) */}
          <g stroke="#facc15" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
            {[46, 51.5, 57, 62.5, 68, 73.5].map((pos) => (
              <React.Fragment key={`pin-${pos}`}>
                <line x1={pos} y1="37" x2={pos} y2="41" />
                <line x1={pos} y1="79" x2={pos} y2="83" />
                <line x1="37" y1={pos} x2="41" y2={pos} />
                <line x1="79" y1={pos} x2="83" y2={pos} />
              </React.Fragment>
            ))}
          </g>

          {/* Central Pi 5 Processor Package */}
          <rect
            x="41"
            y="41"
            width="38"
            height="38"
            rx="6"
            fill="url(#hw-rl-chip)"
            stroke={c1}
            strokeWidth="1.8"
          />
          {/* Inner Brushed Heatspreader */}
          <rect
            x="45"
            y="45"
            width="30"
            height="30"
            rx="3.5"
            fill="#0f172a"
            stroke="#475569"
            strokeWidth="1"
          />
          {/* Pin-1 Orientation Corner Dot */}
          <circle cx="48.5" cy="48.5" r="1.7" fill={c2} />
          {/* Active Power Telemetry LED */}
          <circle cx="71.5" cy="48.5" r="1.7" fill="#22c55e" />

          {/* Pi 5 / RetroLab OS Silkscreen */}
          <text
            x="60"
            y="61"
            textAnchor="middle"
            fill="#f8fafc"
            fontFamily="Orbitron, sans-serif"
            fontWeight="900"
            fontSize="10"
            letterSpacing="0.6"
          >
            PI 5
          </text>
          <text
            x="60"
            y="70.5"
            textAnchor="middle"
            fill={c1}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
            fontSize="6.2"
            letterSpacing="0.8"
          >
            RLOS
          </text>
        </svg>
      );

    /* 10. Nintendo Entertainment System (NES Front-Loader — 3D Top-Front Perspective, Authentic Layout) */
    case 'nes':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-nes-roof" x1="12" y1="22" x2="108" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f3f4f6" />
              <stop offset="100%" stopColor="#d1d5db" />
            </linearGradient>
            <linearGradient id="hw-nes-front" x1="10" y1="36" x2="110" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e5e7eb" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id="hw-nes-lower" x1="14" y1="68" x2="106" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6b7280" />
              <stop offset="100%" stopColor="#4b5563" />
            </linearGradient>
          </defs>
          {/* Subtle Drop Shadow */}
          <ellipse cx="60" cy="99" rx="48" ry="5" fill="#000000" opacity="0.35" />
          {/* Sloped Top Lid in 3D Perspective */}
          <polygon
            points="16,24 104,24 110,36 10,36"
            fill="url(#hw-nes-roof)"
            stroke="#475569"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Black Vent Band Wrapping Across Top Lid */}
          <polygon points="78,24 94,24 98,36 78,36" fill="#18181b" />
          <g stroke="#3f3f46" strokeWidth="1">
            <line x1="82" y1="25" x2="83.5" y2="35" />
            <line x1="86" y1="25" x2="88" y2="35" />
            <line x1="90" y1="25" x2="92.5" y2="35" />
          </g>
          {/* Lower Dark-Grey Recessed Base */}
          <rect x="14" y="66" width="92" height="29" rx="2" fill="url(#hw-nes-lower)" stroke="#334155" strokeWidth="1.8" />
          {/* Upper Light-Grey Front Fascia */}
          <rect x="10" y="36" width="100" height="32" rx="2" fill="url(#hw-nes-front)" stroke="#475569" strokeWidth="1.8" />
          {/* Iconic Black Vertical Stripe Down Front Fascia */}
          <rect x="78" y="36" width="20" height="32" fill="#18181b" />
          {/* Black Recessed Lower Panel for Controller Ports */}
          <rect x="76" y="68" width="24" height="27" fill="#18181b" />
          {/* Hinged Cartridge Flap with Crisp Bevel */}
          <rect x="15" y="40" width="58" height="24" rx="1.5" fill="#d1d5db" stroke="#64748b" strokeWidth="1.2" />
          <line x1="15" y1="44" x2="73" y2="44" stroke="#f8fafc" strokeWidth="1" opacity="0.7" />
          <line x1="15" y1="61" x2="73" y2="61" stroke="#64748b" strokeWidth="0.9" />
          {/* Classic Red Nintendo Branding */}
          <text x="19" y="52.5" fill="#dc2626" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="7.4" letterSpacing="0.4">
            Nintendo
          </text>
          <text x="19" y="59" fill="#dc2626" fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="4.1">
            ENTERTAINMENT SYSTEM
          </text>
          {/* Red Power LED + Tactile POWER / RESET Buttons */}
          <rect x="19" y="78" width="4.5" height="4.5" rx="0.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.7" />
          <rect x="28" y="75" width="15" height="10" rx="1.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
          <rect x="46" y="75" width="15" height="10" rx="1.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
          <line x1="29.5" y1="76.5" x2="41.5" y2="76.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />
          <line x1="47.5" y1="76.5" x2="59.5" y2="76.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />
          <text x="35.5" y="90.5" textAnchor="middle" fill="#ef4444" fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="4.3">
            POWER
          </text>
          <text x="53.5" y="90.5" textAnchor="middle" fill="#ef4444" fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="4.3">
            RESET
          </text>
          {/* Authentic Side-by-Side 7-Pin Controller Ports (1 & 2) */}
          <g>
            <path d="M78.5 74 H86 L87.5 76 V84 H78.5 Z" fill="#09090b" stroke="#71717a" strokeWidth="0.9" />
            <circle cx="81" cy="77.5" r="0.7" fill="#94a3b8" />
            <circle cx="84.5" cy="77.5" r="0.7" fill="#94a3b8" />
            <circle cx="81" cy="81" r="0.7" fill="#94a3b8" />
            <circle cx="84.5" cy="81" r="0.7" fill="#94a3b8" />
            <text x="83" y="90.5" textAnchor="middle" fill="#e2e8f0" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="4.5">
              1
            </text>
          </g>
          <g>
            <path d="M89.5 74 H97 L98.5 76 V84 H89.5 Z" fill="#09090b" stroke="#71717a" strokeWidth="0.9" />
            <circle cx="92" cy="77.5" r="0.7" fill="#94a3b8" />
            <circle cx="95.5" cy="77.5" r="0.7" fill="#94a3b8" />
            <circle cx="92" cy="81" r="0.7" fill="#94a3b8" />
            <circle cx="95.5" cy="81" r="0.7" fill="#94a3b8" />
            <text x="94" y="90.5" textAnchor="middle" fill="#e2e8f0" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="4.5">
              2
            </text>
          </g>
        </svg>
      );

    /* 11. NEC PC Engine (Ultra-Compact White Square + Inserted HuCard) */
    case 'pcengine':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-pce-body" x1="18" y1="18" x2="102" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          {/* Compact Square Pearl-White Body */}
          <rect x="18" y="16" width="84" height="78" rx="7" fill="url(#hw-pce-body)" stroke="#64748b" strokeWidth="2.2" />
          {/* Top Ribbed Dark-Grey Accent Band */}
          <rect x="22" y="20" width="76" height="14" rx="3" fill="#475569" />
          <g stroke="#94a3b8" strokeWidth="1.2">
            <line x1="28" y1="24" x2="92" y2="24" />
            <line x1="28" y1="27" x2="92" y2="27" />
            <line x1="28" y1="30" x2="92" y2="30" />
          </g>
          {/* Center Branding */}
          <text x="60" y="51" textAnchor="middle" fill="#ea580c" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="10.5" letterSpacing="0.6">
            PC Engine
          </text>
          <text x="60" y="60" textAnchor="middle" fill="#64748b" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="5.5">
            NEC • HUDSON SOFT
          </text>
          {/* Orange Power Slider */}
          <rect x="24" y="69" width="16" height="7" rx="2" fill="#334155" />
          <rect x="25" y="70" width="7" height="5" rx="1.2" fill="#f97316" />
          {/* Front HuCard Slot & Inserted HuCard */}
          <rect x="44" y="83" width="44" height="5" rx="1.5" fill="#1e293b" />
          <rect x="47" y="86" width="38" height="22" rx="2.5" fill="#f8fafc" stroke="#475569" strokeWidth="1.6" />
          <rect x="51" y="90" width="30" height="9" rx="1.2" fill="#f97316" />
          <text x="66" y="96.5" textAnchor="middle" fill="#ffffff" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="5.5">
            HuCARD
          </text>
          {/* Single Controller Port */}
          <circle cx="28" cy="85" r="4" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );

    /* 12. Nintendo Game Boy DMG-01 (Grey Vertical Brick, Olive LCD, Burgundy A/B Buttons) */
    case 'gb':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-gb-shell" x1="28" y1="10" x2="92" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="65%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          {/* Iconic Vertical Brick with Rounded Bottom-Right Corner */}
          <path
            d="M32 10 H88 Q92 10 92 14 V96 Q92 110 78 110 H32 Q28 110 28 106 V14 Q28 10 32 10 Z"
            fill="url(#hw-gb-shell)"
            stroke="#64748b"
            strokeWidth="2.2"
          />
          {/* Top Grooves */}
          <line x1="28" y1="17" x2="92" y2="17" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Dark-Grey Screen Lens Bezel */}
          <rect x="34" y="21" width="52" height="39" rx="4" fill="#475569" stroke="#334155" strokeWidth="1.3" />
          {/* Magenta & Blue Top Lens Stripes */}
          <line x1="38" y1="24.5" x2="82" y2="24.5" stroke="#9f1239" strokeWidth="1.2" />
          <line x1="38" y1="26.5" x2="82" y2="26.5" stroke="#1d4ed8" strokeWidth="1.2" />
          {/* Red Battery LED */}
          <circle cx="38" cy="40" r="1.8" fill="#ef4444" />
          {/* Olive-Green Dot Matrix LCD */}
          <rect x="43" y="29" width="38" height="27" rx="1.5" fill="#8bac0f" stroke="#306230" strokeWidth="1.2" />
          <rect x="49" y="35" width="7" height="7" fill="#0f380f" opacity="0.7" />
          <rect x="57" y="42" width="14" height="6" fill="#0f380f" opacity="0.6" />
          {/* Cross D-Pad */}
          <path d="M40 70 H45 V75 H50 V80 H45 V85 H40 V80 H35 V75 H40 Z" fill="#1e293b" />
          {/* Iconic Diagonal Burgundy A & B Buttons */}
          <circle cx="81" cy="74" r="5" fill="#9f1239" stroke="#4c0519" strokeWidth="1" />
          <circle cx="69" cy="81" r="5" fill="#9f1239" stroke="#4c0519" strokeWidth="1" />
          {/* Angled Select / Start Pills */}
          <rect x="48" y="95" width="9" height="3.2" rx="1.6" fill="#64748b" transform="rotate(-24 52 96)" />
          <rect x="60" y="95" width="9" height="3.2" rx="1.6" fill="#64748b" transform="rotate(-24 64 96)" />
          {/* Diagonal Speaker Grill */}
          <g stroke="#64748b" strokeWidth="1.3" strokeLinecap="round">
            <line x1="77" y1="97" x2="85" y2="103" />
            <line x1="80" y1="94" x2="88" y2="100" />
            <line x1="83" y1="91" x2="89" y2="96" />
          </g>
        </svg>
      );

    /* 13. Game Boy Color (Grape Purple Shell, Black Lens, Color LCD) */
    case 'gbc':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-gbc-shell" x1="30" y1="10" x2="90" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9333ea" />
              <stop offset="60%" stopColor="#7e22ce" />
              <stop offset="100%" stopColor="#581c87" />
            </linearGradient>
          </defs>
          {/* Sleeker Rounded Grape-Purple Body */}
          <rect x="29" y="10" width="62" height="100" rx="10" fill="url(#hw-gbc-shell)" stroke="#c084fc" strokeWidth="2" />
          {/* Black Glossy Screen Lens */}
          <rect x="35" y="18" width="50" height="42" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
          {/* Red Power LED */}
          <circle cx="39" cy="36" r="1.8" fill="#ef4444" />
          {/* Vibrant Color LCD */}
          <rect x="43" y="23" width="36" height="29" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.1" />
          <circle cx="56" cy="37" r="6" fill="#facc15" opacity="0.9" />
          <circle cx="67" cy="39" r="5" fill="#ec4899" opacity="0.85" />
          {/* Colorful COLOR Accent Dots under LCD */}
          <rect x="45" y="54.5" width="5" height="2.2" fill="#ef4444" />
          <rect x="51" y="54.5" width="5" height="2.2" fill="#a855f7" />
          <rect x="57" y="54.5" width="5" height="2.2" fill="#22c55e" />
          <rect x="63" y="54.5" width="5" height="2.2" fill="#facc15" />
          <rect x="69" y="54.5" width="5" height="2.2" fill="#38bdf8" />
          {/* Black Cross D-Pad */}
          <path d="M41 69 H46 V74 H51 V79 H46 V84 H41 V79 H36 V74 H41 Z" fill="#18181b" stroke="#3f3f46" strokeWidth="0.7" />
          {/* Black A & B Buttons */}
          <circle cx="80" cy="73" r="4.8" fill="#18181b" stroke="#52525b" strokeWidth="1" />
          <circle cx="69" cy="80" r="4.8" fill="#18181b" stroke="#52525b" strokeWidth="1" />
          {/* Start / Select */}
          <rect x="49" y="94" width="9" height="3.2" rx="1.6" fill="#18181b" />
          <rect x="62" y="94" width="9" height="3.2" rx="1.6" fill="#18181b" />
          {/* Dot Speaker Matrix */}
          <g fill="#3b0764">
            <circle cx="77" cy="95" r="1.1" />
            <circle cx="81" cy="95" r="1.1" />
            <circle cx="79" cy="99" r="1.1" />
            <circle cx="83" cy="99" r="1.1" />
          </g>
        </svg>
      );

    /* 14. Game Boy Advance (Horizontal Indigo Shell, Grey L/R Triggers, 3:2 Widescreen) */
    case 'gba':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-gba-shell" x1="8" y1="30" x2="112" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="55%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#312e81" />
            </linearGradient>
          </defs>
          {/* Grey L & R Shoulder Triggers */}
          <path d="M14 34 Q22 25 36 27 L34 34 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
          <path d="M106 34 Q98 25 84 27 L86 34 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
          {/* Ergonomic Wide Indigo Body */}
          <path
            d="M22 31 H98 Q112 31 112 58 Q112 88 94 90 L76 86 H44 L26 90 Q8 88 8 58 Q8 31 22 31 Z"
            fill="url(#hw-gba-shell)"
            stroke="#a5b4fc"
            strokeWidth="2"
          />
          {/* Black Widescreen Lens */}
          <rect x="31" y="35" width="58" height="44" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
          {/* 3:2 Widescreen Backlit LCD */}
          <rect x="36" y="40" width="48" height="32" rx="2" fill="#0ea5e9" stroke="#38bdf8" strokeWidth="1.1" />
          <path d="M36 62 L52 50 L66 58 L84 44 V72 H36 Z" fill="#1e1b4b" opacity="0.65" />
          <text x="60" y="77" textAnchor="middle" fill="#cbd5e1" fontFamily="Orbitron, sans-serif" fontWeight="800" fontSize="4.6">
            GAME BOY ADVANCE
          </text>
          {/* Light-Grey D-Pad Left */}
          <path d="M18 46 H22 V50 H26 V54 H22 V58 H18 V54 H14 V50 H18 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
          {/* Light-Grey A & B Buttons Right */}
          <circle cx="102" cy="50" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
          <circle cx="94" cy="57" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
          {/* Green Power LED */}
          <circle cx="96" cy="40" r="2" fill="#22c55e" />
          {/* Start / Select Left Lower */}
          <circle cx="23" cy="68" r="2.2" fill="#94a3b8" />
          <circle cx="23" cy="75" r="2.2" fill="#94a3b8" />
        </svg>
      );

    /* 15. SEGA Master System Model 1 (Iconic 1986 Black Wedge, Crisp Red Accent, White Tech Grid & Sega Card) */
    case 'mastersystem':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-sms-top" x1="12" y1="22" x2="108" y2="72" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="60%" stopColor="#141418" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id="hw-sms-front" x1="8" y1="72" x2="112" y2="95" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id="hw-sms-red" x1="78" y1="26" x2="108" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
          </defs>
          {/* Ground Shadow */}
          <ellipse cx="60" cy="99" rx="50" ry="5" fill="#000000" opacity="0.38" />
          {/* Main Sleek Horizontal Black Wedge Deck */}
          <polygon
            points="16,26 104,26 112,72 8,72"
            fill="url(#hw-sms-top)"
            stroke="#52525b"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Iconic Glossy Red Right Control Wedge */}
          <polygon points="82,26 104,26 112,72 88,72" fill="url(#hw-sms-red)" />
          {/* Crisp White Diagonal Accent Line Separating Black & Red */}
          <line x1="82" y1="26" x2="88" y2="72" stroke="#f8fafc" strokeWidth="1.4" />
          {/* Top-Left Cartridge Slot Flap */}
          <polygon points="20,31 74,31 76,43 17,43" fill="#09090b" stroke="#52525b" strokeWidth="1.1" />
          <line x1="22" y1="37" x2="72" y2="37" stroke="#27272a" strokeWidth="1.4" />
          {/* Iconic White Technical Grid Graphic Panel */}
          <polygon points="16,47 78,47 81,67 13,67" fill="#0f1117" stroke="#e2e8f0" strokeWidth="1" />
          <g stroke="#cbd5e1" strokeWidth="0.65" opacity="0.65">
            <line x1="28" y1="47" x2="26" y2="67" />
            <line x1="40" y1="47" x2="39" y2="67" />
            <line x1="52" y1="47" x2="52" y2="67" />
            <line x1="64" y1="47" x2="65" y2="67" />
            <line x1="15" y1="53.5" x2="79" y2="53.5" />
            <line x1="14" y1="60.5" x2="80" y2="60.5" />
          </g>
          {/* Red Power Base Branding Inside Grid */}
          <text x="19" y="58.5" fill="#ef4444" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.4" letterSpacing="0.5">
            MASTER SYSTEM
          </text>
          <text x="20" y="64.5" fill="#f8fafc" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="4.1" letterSpacing="0.8">
            POWER BASE • SEGA
          </text>
          {/* Power / Reset / Pause Tactile Buttons on Right Red Panel */}
          <rect x="88" y="34" width="12" height="7" rx="1.2" fill="#18181b" stroke="#f8fafc" strokeWidth="0.8" />
          <rect x="90" y="45" width="12" height="7" rx="1.2" fill="#18181b" stroke="#f8fafc" strokeWidth="0.8" />
          <rect x="92" y="56" width="12" height="7" rx="1.2" fill="#2563eb" stroke="#f8fafc" strokeWidth="0.8" />
          <circle cx="85" cy="37.5" r="1.8" fill="#22c55e" />
          {/* Front Vertical Bezel with Controller Ports & SEGA CARD Slot */}
          <rect x="8" y="72" width="104" height="22" rx="2" fill="url(#hw-sms-front)" stroke="#52525b" strokeWidth="1.8" />
          {/* Thin Crimson Trim Line Across Front */}
          <line x1="9" y1="74.5" x2="111" y2="74.5" stroke="#dc2626" strokeWidth="1.4" />
          {/* Two 9-Pin Controller Ports Left */}
          <rect x="16" y="79" width="15" height="9" rx="1.5" fill="#020617" stroke="#71717a" strokeWidth="1" />
          <rect x="36" y="79" width="15" height="9" rx="1.5" fill="#020617" stroke="#71717a" strokeWidth="1" />
          <text x="23.5" y="85.2" textAnchor="middle" fill="#94a3b8" fontFamily="JetBrains Mono, monospace" fontSize="4.8">
            1
          </text>
          <text x="43.5" y="85.2" textAnchor="middle" fill="#94a3b8" fontFamily="JetBrains Mono, monospace" fontSize="4.8">
            2
          </text>
          {/* Iconic SEGA CARD Front Slot Right */}
          <rect x="64" y="79.5" width="38" height="6" rx="1" fill="#020617" stroke="#dc2626" strokeWidth="1" />
          <line x1="67" y1="82.5" x2="99" y2="82.5" stroke="#3f3f46" strokeWidth="1.4" />
          <text x="83" y="91.2" textAnchor="middle" fill="#e2e8f0" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="4.2" letterSpacing="0.8">
            SEGA CARD
          </text>
        </svg>
      );

    /* 16. SEGA Game Gear (Wide Ergonomic Charcoal Handheld, RGB 3-Stripe Logo, Blue Start) */
    case 'gamegear':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-gg-body" x1="8" y1="28" x2="112" y2="94" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="55%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Rounded Ergonomic Handheld Shell */}
          <rect x="8" y="28" width="104" height="64" rx="22" fill="url(#hw-gg-body)" stroke="#64748b" strokeWidth="2.2" />
          {/* Recessed Central Dark-Grey Screen Oval/Box */}
          <rect x="33" y="34" width="54" height="46" rx="6" fill="#090d16" stroke="#475569" strokeWidth="1.4" />
          {/* Backlit Color LCD */}
          <rect x="39" y="39" width="42" height="33" rx="2" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.2" />
          <circle cx="60" cy="55" r="9" fill="#facc15" opacity="0.85" />
          {/* Iconic Red/Green/Blue 3-Stripe Game Gear Emblem */}
          <rect x="49" y="75" width="6" height="2.4" rx="1" fill="#ef4444" transform="skewX(-20)" />
          <rect x="57" y="75" width="6" height="2.4" rx="1" fill="#22c55e" transform="skewX(-20)" />
          <rect x="65" y="75" width="6" height="2.4" rx="1" fill="#3b82f6" transform="skewX(-20)" />
          {/* Circular D-Pad Left */}
          <circle cx="21" cy="61" r="8.5" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
          <path d="M19.5 55 H22.5 V59.5 H27 V62.5 H22.5 V67 H19.5 V62.5 H15 V59.5 H19.5 Z" fill="#475569" />
          {/* Iconic Blue Start Button & Twin Action Buttons Right */}
          <rect x="93" y="43" width="11" height="5" rx="2.5" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.8" />
          <circle cx="94" cy="67" r="4.6" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
          <circle cx="104" cy="60" r="4.6" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
          {/* Red Power LED */}
          <circle cx="21" cy="43" r="2" fill="#ef4444" />
        </svg>
      );

    /* 17. SEGA 32X ("Mushroom" Booster Dome Mounted on Mega Drive Base) */
    case 'sega32x':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-32x-dome" x1="20" y1="14" x2="100" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3f3f46" />
              <stop offset="50%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Lower Mega Drive Base Silhouette */}
          <rect x="10" y="64" width="100" height="36" rx="8" fill="#141417" stroke="#52525b" strokeWidth="2" />
          <circle cx="60" cy="82" r="13" fill="#09090b" stroke="#3f3f46" strokeWidth="1.5" />
          <circle cx="22" cy="82" r="2.2" fill="#ef4444" />
          {/* 32X Stem Connector */}
          <rect x="36" y="54" width="48" height="16" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
          {/* Iconic Curved "Mushroom" 32X Top Booster Dome */}
          <path
            d="M16 48 Q16 18 60 18 Q104 18 104 48 Q104 60 90 60 H30 Q16 60 16 48 Z"
            fill="url(#hw-32x-dome)"
            stroke="#71717a"
            strokeWidth="2.2"
          />
          {/* Top Cartridge Slot Flap */}
          <rect x="35" y="25" width="50" height="9" rx="3" fill="#09090b" stroke="#52525b" strokeWidth="1.2" />
          {/* Bold Iconic Yellow/Red 32X Badge */}
          <text x="60" y="50" textAnchor="middle" fill="#facc15" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="15" letterSpacing="1.5">
            32X
          </text>
          <line x1="34" y1="54" x2="86" y2="54" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    /* 18. SEGA Mega-CD Model 2 (Mega Drive + Side Circular CD-ROM Deck Combo) */
    case 'segacd':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-mcd-body" x1="8" y1="24" x2="112" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="60%" stopColor="#141417" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Unified Wide Mega-CD 2 Tray Base */}
          <rect x="8" y="28" width="104" height="66" rx="8" fill="url(#hw-mcd-body)" stroke="#52525b" strokeWidth="2.2" />
          {/* Left Docked Mega Drive Section */}
          <rect x="13" y="34" width="46" height="52" rx="5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.4" />
          <circle cx="36" cy="58" r="14" fill="#09090b" stroke="#06b6d4" strokeWidth="1.4" />
          <rect x="26" y="53" width="20" height="6" rx="1.5" fill="#27272a" />
          {/* Right Circular Pop-Top CD-ROM Deck */}
          <circle cx="85" cy="58" r="22" fill="#18181b" stroke="#06b6d4" strokeWidth="2" />
          <circle cx="85" cy="58" r="15" fill="#09090b" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 3" />
          <circle cx="85" cy="58" r="4" fill="#e2e8f0" />
          {/* Access & Ready LEDs */}
          <circle cx="66" cy="84" r="2.3" fill="#22c55e" />
          <circle cx="74" cy="84" r="2.3" fill="#ef4444" />
          {/* Branding */}
          <text x="95" y="87" textAnchor="end" fill="#06b6d4" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.5">
            MEGA-CD
          </text>
        </svg>
      );

    /* 19. SEGA Saturn (Sculpted Matte-Black Body, Angled Side Vents, Oval Lid & Saturn Ring) */
    case 'saturn':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-sat-body" x1="10" y1="22" x2="110" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="55%" stopColor="#141417" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Main Sculpted Saturn Chassis */}
          <rect x="10" y="24" width="100" height="72" rx="10" fill="url(#hw-sat-body)" stroke="#52525b" strokeWidth="2.2" />
          {/* Raised Center Deck Lines */}
          <path d="M26 24 L22 96 M94 24 L98 96" stroke="#3f3f46" strokeWidth="1.4" />
          {/* Left & Right Angled Ventilation Slits */}
          <g stroke="#52525b" strokeWidth="1.5" strokeLinecap="round">
            <line x1="14" y1="36" x2="21" y2="36" />
            <line x1="14" y1="41" x2="21" y2="41" />
            <line x1="14" y1="46" x2="21" y2="46" />
            <line x1="99" y1="36" x2="106" y2="36" />
            <line x1="99" y1="41" x2="106" y2="41" />
            <line x1="99" y1="46" x2="106" y2="46" />
          </g>
          {/* Top RAM Cartridge Slot */}
          <rect x="44" y="27" width="32" height="5" rx="1.5" fill="#09090b" stroke="#52525b" strokeWidth="1" />
          {/* Circular CD Lid */}
          <circle cx="60" cy="59" r="23" fill="#18181b" stroke="#3b82f6" strokeWidth="1.8" />
          {/* Metallic Saturn Planet + Ring Emblem */}
          <circle cx="60" cy="59" r="8" fill="#3b82f6" opacity="0.85" />
          <ellipse cx="60" cy="59" rx="16" ry="5" stroke="#facc15" strokeWidth="2.2" transform="rotate(-18 60 59)" />
          {/* Oval Power & Reset Buttons */}
          <ellipse cx="20" cy="76" rx="5" ry="3.2" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
          <ellipse cx="100" cy="76" rx="5" ry="3.2" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
          <circle cx="20" cy="86" r="2" fill="#22c55e" />
          <circle cx="100" cy="86" r="2" fill="#facc15" />
        </svg>
      );

    /* 20. Nintendo 64 (Curved Charcoal Console + Iconic 3-Prong Trident Controller & 4-Color N) */
    case 'n64':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-n64-body" x1="12" y1="16" x2="108" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="55%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Sculpted N64 Console Top Silhouette */}
          <path
            d="M18 32 Q18 20 34 20 H86 Q102 20 102 32 L106 58 Q106 66 94 66 H26 Q14 66 14 58 Z"
            fill="url(#hw-n64-body)"
            stroke="#64748b"
            strokeWidth="2"
          />
          {/* Cartridge Slot & Expansion Pak */}
          <rect x="38" y="25" width="44" height="10" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
          {/* Iconic 4-Color N64 Emblem */}
          <g transform="translate(52, 40)">
            <rect x="0" y="0" width="5" height="15" rx="1" fill="#22c55e" />
            <rect x="11" y="0" width="5" height="15" rx="1" fill="#3b82f6" />
            <polygon points="3,0 13,15 10,15 0,0" fill="#ef4444" />
            <rect x="5" y="12" width="6" height="3" fill="#facc15" />
          </g>
          {/* Power & Reset Switches */}
          <rect x="23" y="42" width="9" height="8" rx="2" fill="#475569" />
          <rect x="88" y="42" width="9" height="8" rx="2" fill="#475569" />
          <circle cx="36" cy="57" r="2" fill="#ef4444" />
          {/* Iconic 3-Prong Trident Controller Front */}
          <path
            d="M24 72 Q24 62 42 62 H78 Q96 62 96 72 L94 98 Q94 106 87 106 Q80 106 79 96 L76 84 H68 L66 102 Q66 109 60 109 Q54 109 54 102 L52 84 H44 L41 96 Q40 106 33 106 Q26 106 26 98 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.8"
          />
          {/* Controller Analog Stick, D-Pad & Colored A/B/C Buttons */}
          <circle cx="60" cy="83" r="4.5" fill="#475569" stroke="#1e293b" strokeWidth="1" />
          <path d="M35 71 H38 V74 H41 V77 H38 V80 H35 V77 H32 V74 H35 Z" fill="#475569" />
          <circle cx="60" cy="70" r="3" fill="#ef4444" />
          <circle cx="77" cy="79" r="3.2" fill="#2563eb" />
          <circle cx="72" cy="74" r="3" fill="#22c55e" />
          <circle cx="84" cy="72" r="2.2" fill="#facc15" />
          <circle cx="88" cy="76" r="2.2" fill="#facc15" />
        </svg>
      );
    /* 21. Nintendo DS (Open Clamshell Dual-Screen Handheld) */
    case 'nds':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-nds-shell" x1="18" y1="8" x2="102" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="55%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          {/* Upper Clamshell Lid */}
          <rect x="20" y="8" width="80" height="47" rx="8" fill="url(#hw-nds-shell)" stroke="#64748b" strokeWidth="2" />
          {/* Top Backlit LCD */}
          <rect x="35" y="13" width="50" height="37" rx="2.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.4" />
          <rect x="39" y="17" width="42" height="29" rx="1.5" fill="#0c4a6e" />
          <circle cx="60" cy="31" r="7" fill="#38bdf8" opacity="0.65" />
          {/* Top Stereo Speaker Dots */}
          <g fill="#475569">
            <circle cx="27" cy="27" r="1.4" />
            <circle cx="27" cy="32" r="1.4" />
            <circle cx="27" cy="37" r="1.4" />
            <circle cx="93" cy="27" r="1.4" />
            <circle cx="93" cy="32" r="1.4" />
            <circle cx="93" cy="37" r="1.4" />
          </g>
          {/* Center Cylindrical Hinge */}
          <rect x="18" y="54" width="84" height="9" rx="4.5" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
          <circle cx="92" cy="58.5" r="1.8" fill="#22c55e" />
          {/* Lower Clamshell Base */}
          <rect x="20" y="62" width="80" height="49" rx="8" fill="url(#hw-nds-shell)" stroke="#64748b" strokeWidth="2" />
          {/* Lower Touch LCD */}
          <rect x="35" y="67" width="50" height="37" rx="2.5" fill="#0f172a" stroke="#f43f5e" strokeWidth="1.4" />
          <rect x="39" y="71" width="42" height="29" rx="1.5" fill="#1e293b" />
          <line x1="45" y1="86" x2="75" y2="86" stroke="#f43f5e" strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Left Cross D-Pad */}
          <path d="M26 76 H29 V79 H32 V82 H29 V85 H26 V82 H23 V79 H26 Z" fill="#334155" />
          {/* Right Diamond A/B/X/Y Buttons */}
          <circle cx="92" cy="75" r="2.4" fill="#334155" />
          <circle cx="92" cy="85" r="2.4" fill="#334155" />
          <circle cx="87.5" cy="80" r="2.4" fill="#334155" />
          <circle cx="96.5" cy="80" r="2.4" fill="#334155" />
          {/* Start / Select */}
          <circle cx="91" cy="96" r="1.6" fill="#475569" />
          <circle cx="91" cy="102" r="1.6" fill="#475569" />
        </svg>
      );

    /* 22. Sony PlayStation Portable (Piano-Black Widescreen PSP-1000 with Silver Trim) */
    case 'psp':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-psp-body" x1="6" y1="32" x2="114" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="50%" stopColor="#09090b" />
              <stop offset="100%" stopColor="#18181b" />
            </linearGradient>
          </defs>
          {/* Sleek Rounded Piano-Black Chassis */}
          <rect x="6" y="33" width="108" height="54" rx="24" fill="url(#hw-psp-body)" stroke="#cbd5e1" strokeWidth="2.2" />
          {/* Huge 16:9 Glossy Widescreen Display */}
          <rect x="30" y="38" width="60" height="36" rx="3" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.5" />
          {/* XMB Wave Glow inside Screen */}
          <path d="M31 61 Q48 48 62 58 T89 52" stroke="#38bdf8" strokeWidth="2" fill="none" opacity="0.85" />
          <path d="M31 66 Q50 56 66 64 T89 59" stroke="#818cf8" strokeWidth="1.5" fill="none" opacity="0.7" />
          {/* Left Transparent D-Pad & Analog Nub */}
          <path d="M16.5 46 H19.5 V49 H22.5 V52 H19.5 V55 H16.5 V52 H13.5 V49 H16.5 Z" fill="#94a3b8" />
          <circle cx="19" cy="67" r="4.2" fill="#3f3f46" stroke="#94a3b8" strokeWidth="1" />
          {/* Right PlayStation Action Buttons */}
          <circle cx="101" cy="46" r="2.7" fill="#22c55e" />
          <circle cx="106.5" cy="51.5" r="2.7" fill="#ef4444" />
          <circle cx="101" cy="57" r="2.7" fill="#3b82f6" />
          <circle cx="95.5" cy="51.5" r="2.7" fill="#ec4899" />
          {/* Power LED */}
          <circle cx="106" cy="69" r="1.8" fill="#22c55e" />
          {/* Bottom Function Bar */}
          <rect x="34" y="78" width="52" height="5" rx="2.5" fill="#1e293b" stroke="#52525b" strokeWidth="0.9" />
          <text x="60" y="82" textAnchor="middle" fill="#e2e8f0" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="4.6" letterSpacing="1.2">
            PSP
          </text>
        </svg>
      );

    /* 23. Daphne Laserdisc (Gleaming Golden/Iridescent 12" Laserdisc + Red Laser Pickup Beam) */
    case 'daphne':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-ld-disc" x1="14" y1="14" x2="106" y2="106" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="32%" stopColor="#f59e0b" />
              <stop offset="64%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
          </defs>
          {/* Outer 12-Inch Laserdisc Platter */}
          <circle cx="60" cy="58" r="44" fill="url(#hw-ld-disc)" stroke="#fef08a" strokeWidth="2.2" />
          {/* Concentric Optical Data Grooves */}
          <circle cx="60" cy="58" r="36" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="60" cy="58" r="28" fill="none" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" />
          {/* Specular Rainbow Prism Wedge */}
          <path d="M60 58 L32 24 A44 44 0 0 1 64 14 Z" fill="#ffffff" opacity="0.28" />
          <path d="M60 58 L88 92 A44 44 0 0 1 56 102 Z" fill="#ffffff" opacity="0.22" />
          {/* Center Label Hub & Spindle Hole */}
          <circle cx="60" cy="58" r="16" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
          <circle cx="60" cy="58" r="5" fill="#1e293b" stroke="#fde047" strokeWidth="1.4" />
          {/* Red Laser Optical Pickup Arm & Glowing Beam */}
          <path d="M98 20 L76 42" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="76" cy="42" r="4.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />
          <rect x="92" y="13" width="14" height="12" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.4" />
          {/* Bottom Badge */}
          <rect x="26" y="96" width="68" height="14" rx="4" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.4" />
          <text x="60" y="105.5" textAnchor="middle" fill="#fde047" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="6.8" letterSpacing="1">
            LASERDISC
          </text>
        </svg>
      );

    /* 24. SNK Neo Geo Pocket (Brushed Anthracite Handheld + Iconic Clicky Microswitch Stick) */
    case 'ngp':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-ngp-body" x1="10" y1="28" x2="110" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
          </defs>
          {/* Compact Rounded Handheld Shell */}
          <rect x="8" y="28" width="104" height="64" rx="18" fill="url(#hw-ngp-body)" stroke="#475569" strokeWidth="2.2" />
          {/* Dark Screen Lens */}
          <rect x="34" y="34" width="52" height="46" rx="5" fill="#1e293b" stroke="#334155" strokeWidth="1.3" />
          {/* Crisp Monochrome LCD */}
          <rect x="39" y="39" width="42" height="34" rx="2" fill="#9ca3af" stroke="#475569" strokeWidth="1.2" />
          <text x="60" y="59" textAnchor="middle" fill="#111827" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="8">
            NGP
          </text>
          {/* Iconic 8-Way Clicky Microswitch Thumbstick Left */}
          <circle cx="21" cy="60" r="9.5" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
          <circle cx="21" cy="60" r="5.5" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.2" />
          {/* A & B Buttons Right */}
          <circle cx="94" cy="65" r="4.8" fill="#1e293b" stroke="#0f172a" strokeWidth="1.1" />
          <circle cx="104" cy="57" r="4.8" fill="#1e293b" stroke="#0f172a" strokeWidth="1.1" />
          {/* Option & Power Buttons */}
          <rect x="94" y="42" width="10" height="4" rx="2" fill="#475569" />
          <circle cx="21" cy="43" r="2.2" fill="#ef4444" />
        </svg>
      );

    /* 25. SNK Neo Geo Pocket Color (Ocean Blue Shell + Clicky Microswitch Stick + Color LCD) */
    case 'ngpc':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-ngpc-body" x1="10" y1="28" x2="110" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#0369a1" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
          </defs>
          {/* Sleek Ocean-Blue Shell */}
          <rect x="8" y="28" width="104" height="64" rx="18" fill="url(#hw-ngpc-body)" stroke="#38bdf8" strokeWidth="2.2" />
          {/* Black Lens Frame */}
          <rect x="34" y="34" width="52" height="46" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.3" />
          {/* Vibrant Color LCD */}
          <rect x="39" y="39" width="42" height="33" rx="2" fill="#1e293b" stroke="#facc15" strokeWidth="1.2" />
          <circle cx="53" cy="55" r="6" fill="#ef4444" />
          <circle cx="66" cy="55" r="6" fill="#38bdf8" />
          <text x="60" y="77.5" textAnchor="middle" fill="#facc15" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="4.6">
            NEO GEO POCKET COLOR
          </text>
          {/* Iconic Clicky Microswitch Thumbstick Left */}
          <circle cx="21" cy="60" r="9.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.3" />
          <circle cx="21" cy="60" r="5.5" fill="#1e293b" stroke="#facc15" strokeWidth="1.3" />
          {/* Colored A & B Buttons Right */}
          <circle cx="94" cy="65" r="4.8" fill="#facc15" stroke="#854d0e" strokeWidth="1.1" />
          <circle cx="104" cy="57" r="4.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.1" />
          <rect x="94" y="42" width="10" height="4" rx="2" fill="#cbd5e1" />
          <circle cx="21" cy="43" r="2.2" fill="#22c55e" />
        </svg>
      );

    /* 26. Atari Lynx (Wide Charcoal Handheld with Iconic Dual Reversible A/B Pairs) */
    case 'lynx':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-lynx-body" x1="6" y1="30" x2="114" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3f3f46" />
              <stop offset="55%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Wide Sculpted Lynx Chassis */}
          <rect x="6" y="30" width="108" height="60" rx="14" fill="url(#hw-lynx-body)" stroke="#71717a" strokeWidth="2.2" />
          {/* Recessed Central Color Screen */}
          <rect x="34" y="36" width="52" height="40" rx="4" fill="#090d16" stroke="#f97316" strokeWidth="1.5" />
          <rect x="38" y="40" width="44" height="32" rx="2" fill="#1e1b4b" />
          <polygon points="46,66 60,46 74,66" fill="#f97316" opacity="0.85" />
          {/* Iconic Orange LYNX Branding */}
          <text x="60" y="85" textAnchor="middle" fill="#f97316" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="7.2" letterSpacing="1.6">
            LYNX
          </text>
          {/* Left Octagonal D-Pad */}
          <path d="M18 51 H22 V55 H26 V59 H22 V63 H18 V59 H14 V55 H18 Z" fill="#a1a1aa" />
          {/* Iconic Dual Reversible A/B Button Pairs (Top & Bottom Right for Ambidextrous/TATE) */}
          <circle cx="95" cy="44" r="3.8" fill="#f97316" />
          <circle cx="104" cy="49" r="3.8" fill="#f97316" />
          <circle cx="95" cy="70" r="3.8" fill="#38bdf8" />
          <circle cx="104" cy="75" r="3.8" fill="#38bdf8" />
          {/* Opt 1 / Pause / Opt 2 Micro Strip */}
          <rect x="39" y="78" width="6" height="2.4" rx="1" fill="#71717a" />
          <rect x="75" y="78" width="6" height="2.4" rx="1" fill="#71717a" />
        </svg>
      );

    /* 27. Atari 2600 "Woody" (Walnut Woodgrain Front Panel, Ribbed Black Top, 6 Silver Toggle Switches) */
    case 'atari2600':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-2600-wood" x1="12" y1="68" x2="108" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="45%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          {/* Main Ribbed Black Top Shell */}
          <path d="M14 26 H106 L112 72 H8 Z" fill="#18181b" stroke="#52525b" strokeWidth="2" strokeLinejoin="round" />
          {/* Iconic Black Ventilation Louvers */}
          <g stroke="#3f3f46" strokeWidth="1.8">
            <line x1="20" y1="33" x2="100" y2="33" />
            <line x1="19" y1="39" x2="101" y2="39" />
            <line x1="18" y1="45" x2="102" y2="45" />
          </g>
          {/* Center Cartridge Slot */}
          <rect x="40" y="49" width="40" height="10" rx="2" fill="#09090b" stroke="#71717a" strokeWidth="1.3" />
          {/* 6 Iconic Silver Metallic Toggle Switches */}
          {[22, 31, 40, 80, 89, 98].map((sx) => (
            <g key={`sw-${sx}`}>
              <rect x={sx - 2} y="60" width="4" height="9" rx="1" fill="#e2e8f0" stroke="#475569" strokeWidth="0.7" />
              <circle cx={sx} cy="62" r="1.4" fill="#94a3b8" />
            </g>
          ))}
          {/* Legendary Walnut Woodgrain Front Fascia */}
          <rect x="8" y="72" width="104" height="24" rx="3" fill="url(#hw-2600-wood)" stroke="#d97706" strokeWidth="1.8" />
          {/* Subtle Woodgrain Texture Lines */}
          <g stroke="#b45309" strokeWidth="1" opacity="0.55">
            <line x1="12" y1="78" x2="108" y2="78" />
            <line x1="12" y1="84" x2="108" y2="84" />
            <line x1="12" y1="90" x2="108" y2="90" />
          </g>
          <text x="60" y="87" textAnchor="middle" fill="#fde68a" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="8.5" letterSpacing="1.2">
            ATARI 2600
          </text>
        </svg>
      );

    /* 28. Commodore Amiga 500 (Cream-White Wedge Keyboard Computer + Red Checkmark + Floppy Slot) */
    case 'amiga':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-a500-case" x1="8" y1="24" x2="112" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          {/* Iconic Cream-White Wedge Chassis */}
          <rect x="6" y="26" width="108" height="68" rx="6" fill="url(#hw-a500-case)" stroke="#64748b" strokeWidth="2.2" />
          {/* Slanted Top Cooling Vents */}
          <g stroke="#94a3b8" strokeWidth="1.3">
            {[20, 26, 32, 38, 44, 50, 56, 62, 68, 74, 80, 86, 92].map((vx) => (
              <line key={`av-${vx}`} x1={vx} y1="30" x2={vx + 4} y2="38" />
            ))}
          </g>
          {/* Iconic A500 Badge + Red/Orange Amiga Checkmark */}
          <text x="14" y="47" fill="#1e293b" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="7.2">
            AMIGA 500
          </text>
          <path d="M72 42 L76 47 L85 37" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Power & Floppy Drive LEDs */}
          <rect x="94" y="42" width="6" height="3" rx="1" fill="#ef4444" />
          <rect x="102" y="42" width="6" height="3" rx="1" fill="#22c55e" />
          {/* Keyboard Well */}
          <rect x="10" y="52" width="100" height="36" rx="3" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
          {/* QWERTY + Numpad Key Grid */}
          {[0, 1, 2, 3].map((row) =>
            Array.from({ length: 13 }).map((_, col) => (
              <rect
                key={`ak-${row}-${col}`}
                x={13 + col * 7.2}
                y={55 + row * 6.5}
                width="6"
                height="5.2"
                rx="0.8"
                fill={col === 0 || col >= 11 ? '#94a3b8' : '#f8fafc'}
                stroke="#64748b"
                strokeWidth="0.5"
              />
            ))
          )}
          {/* Spacebar */}
          <rect x="28" y="81.5" width="44" height="4.8" rx="1" fill="#f8fafc" stroke="#64748b" strokeWidth="0.6" />
          {/* Right-Side 3.5" Floppy Drive Slot Indicator */}
          <rect x="112" y="62" width="4" height="22" rx="1" fill="#334155" />
        </svg>
      );

    /* 29. MSX / MSX2 Home Computer (Matte Black & Crimson Japanese Computer + Dual ROM Cart Slots) */
    case 'msx':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-msx-case" x1="8" y1="24" x2="112" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="60%" stopColor="#141417" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
          </defs>
          {/* Sleek Angular Matte-Black Chassis */}
          <rect x="8" y="26" width="104" height="68" rx="6" fill="url(#hw-msx-case)" stroke="#52525b" strokeWidth="2.2" />
          {/* Bold Crimson Red Accent Stripe */}
          <rect x="8" y="45" width="104" height="3.5" fill="#dc2626" />
          {/* Dual Top ROM Cartridge Slots */}
          <rect x="16" y="31" width="32" height="10" rx="2" fill="#09090b" stroke="#71717a" strokeWidth="1.1" />
          <rect x="52" y="31" width="22" height="10" rx="2" fill="#09090b" stroke="#71717a" strokeWidth="1.1" />
          {/* Crisp MSX2 Logo */}
          <text x="104" y="40" textAnchor="end" fill="#f8fafc" fontFamily="Orbitron, sans-serif" fontWeight="900" fontSize="9.5" letterSpacing="0.8">
            MSX<tspan fill="#ef4444">2</tspan>
          </text>
          {/* Keyboard Well */}
          <rect x="12" y="53" width="96" height="36" rx="3" fill="#09090b" stroke="#3f3f46" strokeWidth="1" />
          {/* Dark Keys + Iconic Blue/Red Cursor Cluster */}
          {[0, 1, 2, 3].map((row) =>
            Array.from({ length: 11 }).map((_, col) => (
              <rect
                key={`mk-${row}-${col}`}
                x={15 + col * 6.8}
                y={56 + row * 6.5}
                width="5.6"
                height="5"
                rx="0.8"
                fill={col === 0 ? '#3f3f46' : '#27272a'}
                stroke="#52525b"
                strokeWidth="0.45"
              />
            ))
          )}
          {/* Distinct Blue Cursor Pad Right */}
          <rect x="92" y="65" width="13" height="13" rx="2" fill="#0284c7" stroke="#38bdf8" strokeWidth="0.9" />
          <rect x="28" y="82.5" width="42" height="4.5" rx="1" fill="#27272a" />
        </svg>
      );

    /* 30. ScummVM (Retro Adventure CRT + Iconic Green/Orange ScummVM 'S' + Pixel Cursor) */
    case 'scummvm':
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-scumm-bg" x1="16" y1="16" x2="104" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Classic Retro Adventure CRT Monitor Frame */}
          <rect x="14" y="14" width="92" height="74" rx="10" fill="url(#hw-scumm-bg)" stroke="#94a3b8" strokeWidth="2.2" />
          {/* Monitor Stand */}
          <path d="M44 88 H76 L82 102 H38 Z" fill="#334155" stroke="#64748b" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Adventure Screen Viewport */}
          <rect x="21" y="21" width="78" height="48" rx="4" fill="#052e16" stroke="#22c55e" strokeWidth="1.6" />
          {/* Iconic Green & Orange ScummVM 'S' Emblem */}
          <text
            x="60"
            y="53"
            textAnchor="middle"
            fill="#f59e0b"
            stroke="#22c55e"
            strokeWidth="1.5"
            fontFamily="Orbitron, sans-serif"
            fontWeight="900"
            fontSize="30"
          >
            S
          </text>
          {/* Classic LucasArts Verb Bar UI below Screen */}
          <rect x="21" y="72" width="78" height="10" rx="2" fill="#090d16" stroke="#334155" strokeWidth="1" />
          <text x="60" y="79" textAnchor="middle" fill="#22c55e" fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="5.4">
            LOOK AT • PICK UP • USE
          </text>
          {/* Crisp Pixel Point-and-Click Mouse Cursor */}
          <polygon points="82,48 82,63 86.5,59 90,65 92.5,63.5 89,57.5 94.5,57.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
        </svg>
      );

    /* 8. Bandai WonderSwan (Compact Dual-D-Pad Horizontal/Vertical Rotatable Handheld) */
    case 'wonderswan':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
          <defs>
            <linearGradient id="hw-ws-body" x1="12" y1="30" x2="108" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="60%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
          </defs>
          {/* Sleek Handheld Shell */}
          <rect x="8" y="30" width="104" height="60" rx="14" fill="url(#hw-ws-body)" stroke={c1} strokeWidth="2.2" />
          {/* Recessed LCD Screen Bezel */}
          <rect x="33" y="36" width="54" height="44" rx="5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />
          {/* Reflective LCD Display */}
          <rect x="37" y="40" width="46" height="36" rx="2.5" fill="#0d2622" stroke={c2} strokeWidth="1.2" />
          {/* TATE Rotation Icon inside Screen */}
          <path d="M52 58 A8 8 0 1 1 60 66" stroke={c1} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <polygon points="60,69 56,63 64,63" fill={c1} />
          {/* Left Dual X/Y Directional Clusters (for Horizontal & Vertical TATE play!) */}
          <g fill="#cbd5e1">
            {/* Upper Y-Pad */}
            <circle cx="20" cy="44" r="2.3" />
            <circle cx="20" cy="52" r="2.3" />
            <circle cx="16" cy="48" r="2.3" />
            <circle cx="24" cy="48" r="2.3" />
            {/* Lower X-Pad */}
            <circle cx="20" cy="66" r="2.5" fill={c1} />
            <circle cx="20" cy="74" r="2.5" fill={c1} />
            <circle cx="16" cy="70" r="2.5" fill={c1} />
            <circle cx="24" cy="70" r="2.5" fill={c1} />
          </g>
          {/* Right A / B Action Buttons */}
          <circle cx="101" cy="62" r="4.5" fill={c1} />
          <circle cx="94" cy="71" r="4.5" fill={c2} />
          {/* Bottom Start / Sound / Power Micro Buttons */}
          <rect x="44" y="83" width="8" height="3" rx="1.5" fill="#64748b" />
          <rect x="56" y="83" width="8" height="3" rx="1.5" fill="#64748b" />
          <rect x="68" y="83" width="8" height="3" rx="1.5" fill="#ef4444" />
        </svg>
      );
  }
};

/** Procedural Bespoke Game Boxart / Marquee SVG (zero external images!) */
export const GameCoverArt: React.FC<{
  game: GameEntry;
  compact?: boolean;
}> = ({ game, compact = false }) => {
  const [p1, p2, p3] = game.palette;
  const gradId = `cov-${game.id}`;

  return (
    <svg
      viewBox="0 0 320 190"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p1} stopOpacity="0.92" />
          <stop offset="55%" stopColor="#090d1a" stopOpacity="0.96" />
          <stop offset="100%" stopColor={p2} stopOpacity="0.88" />
        </linearGradient>
        <radialGradient id={`${gradId}-glow`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={p3} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="190" fill={`url(#${gradId})`} />
      <rect width="320" height="190" fill={`url(#${gradId}-glow)`} />

      {/* Perspective Retro Grid */}
      <g opacity="0.22" stroke={p3} strokeWidth="1">
        <line x1="0" y1="130" x2="320" y2="130" />
        <line x1="0" y1="150" x2="320" y2="150" />
        <line x1="0" y1="172" x2="320" y2="172" />
        <line x1="160" y1="115" x2="20" y2="190" />
        <line x1="160" y1="115" x2="110" y2="190" />
        <line x1="160" y1="115" x2="210" y2="190" />
        <line x1="160" y1="115" x2="300" y2="190" />
      </g>

      {/* Genre-Specific Procedural Hero Graphic */}
      {game.demoType === 'shmup-tate' && (
        <g>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 160 + Math.cos(rad) * 58;
            const cy = 62 + Math.sin(rad) * 38;
            return <circle key={deg} cx={cx} cy={cy} r="4" fill={p1} stroke="#fff" strokeWidth="1.2" />;
          })}
          <polygon points="160,118 144,158 160,148 176,158" fill={p3} stroke="#fff" strokeWidth="1.5" />
          <line x1="160" y1="114" x2="160" y2="28" stroke={p3} strokeWidth="3" strokeDasharray="8 6" opacity="0.8" />
        </g>
      )}

      {game.demoType === 'spinner-arkanoid' && (
        <g>
          {[0, 1, 2, 3, 4, 5].map((col) => (
            <React.Fragment key={col}>
              <rect x={42 + col * 40} y="26" width="34" height="12" rx="2" fill={p1} />
              <rect x={42 + col * 40} y="43" width="34" height="12" rx="2" fill={p2} />
              <rect x={42 + col * 40} y="60" width="34" height="12" rx="2" fill={p3} />
            </React.Fragment>
          ))}
          <circle cx="192" cy="108" r="6" fill="#ffffff" />
          <rect x="116" y="148" width="88" height="13" rx="6.5" fill={p1} stroke="#fff" strokeWidth="1.8" />
        </g>
      )}

      {game.demoType === 'spinner-tempest' && (
        <g stroke={p1} strokeWidth="2" fill="none">
          <polygon points="160,26 240,56 226,144 94,144 80,56" />
          <polygon points="160,64 196,78 190,116 130,116 124,78" stroke={p2} />
          <line x1="160" y1="26" x2="160" y2="64" />
          <line x1="240" y1="56" x2="196" y2="78" />
          <line x1="226" y1="144" x2="190" y2="116" />
          <line x1="94" y1="144" x2="130" y2="116" />
          <line x1="80" y1="56" x2="124" y2="78" />
          <polygon points="160,136 144,152 176,152" fill={p2} stroke="#fff" />
        </g>
      )}

      {game.demoType === 'maze-tate' && (
        <g>
          <rect x="52" y="24" width="216" height="140" rx="12" fill="none" stroke="#2563eb" strokeWidth="5" />
          <path d="M90 60 H140 M180 60 H230 M90 124 H230" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
          <circle cx="112" cy="92" r="18" fill="#facc15" />
          <polygon points="112,92 134,80 134,104" fill="#090d1a" />
          {[150, 174, 198, 222].map((x) => (
            <circle key={x} cx={x} cy="92" r="4" fill="#fde68a" />
          ))}
        </g>
      )}

      {(game.demoType === 'platformer-c64' || game.demoType === 'run-n-gun') && (
        <g>
          <rect x="30" y="138" width="260" height="16" rx="4" fill={p1} opacity="0.85" />
          <rect x="92" y="96" width="84" height="12" rx="3" fill={p2} />
          <rect x="196" y="68" width="76" height="12" rx="3" fill={p3} />
          <circle cx="134" cy="76" r="14" fill={p3} stroke="#fff" strokeWidth="2" />
          <circle cx="234" cy="48" r="9" fill={p2} />
        </g>
      )}

      {(game.demoType === 'fighter' || game.demoType === 'racer' || game.demoType === 'rpg' || game.demoType === 'puzzle-tate') && (
        <g>
          <circle cx="110" cy="86" r="34" fill={p1} opacity="0.55" />
          <circle cx="210" cy="86" r="34" fill={p2} opacity="0.55" />
          <path d="M50 135 L160 40 L270 135 Z" fill="none" stroke={p3} strokeWidth="2.5" opacity="0.7" />
        </g>
      )}

      {!compact && (
        <>
          <rect x="0" y="132" width="320" height="58" fill="rgba(4,7,15,0.78)" />
          <text
            x="16"
            y="158"
            fill="#ffffff"
            fontFamily="Orbitron, sans-serif"
            fontWeight="800"
            fontSize="16"
          >
            {game.title.length > 24 ? `${game.title.slice(0, 23)}…` : game.title}
          </text>
          <text
            x="16"
            y="177"
            fill={p3}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
            fontSize="10.5"
          >
            {game.developer.toUpperCase()} • {game.year}
          </text>
        </>
      )}
    </svg>
  );
};
