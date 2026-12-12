import { ThemeId } from '../types';
import { MidiPlaylistPlayer } from './midiPlayer';

/**
 * SpinCade Audio Engine v2 — 16th-note Musical Sequencer with real Swing,
 * distinct genres/instruments per theme, plus custom MP3/OGG override support.
 */

const NOTE_SEMITONES: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1,
  D: 2, 'D#': 3, Eb: 3,
  E: 4,
  F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8,
  A: 9, 'A#': 10, Bb: 10,
  B: 11,
};

function noteToMidi(token: string): number {
  if (!token || token === 'R' || token === '-') return 0;
  const m = token.match(/^([A-G][#b]?)(-?\d)$/);
  if (!m) return 0;
  const semi = NOTE_SEMITONES[m[1]];
  const oct = parseInt(m[2], 10);
  if (semi === undefined || Number.isNaN(oct)) return 0;
  return (oct + 1) * 12 + semi;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface EventNote {
  midi: number; // 0 = rest
  dur: number;  // duration in 16th-note ticks
}

/**
 * Parses compact musical score notation into an exact per-16th-note timeline.
 * Example: "E5:4 B4:2 C5:2 D5:4 C5:2 B4:2 | A4:4 R:2 C5:2"
 */
function parseTrack(score: string): Array<EventNote | null> {
  const out: Array<EventNote | null> = [];
  const tokens = score
    .replace(/\|/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  for (const tok of tokens) {
    const [noteStr, durStr] = tok.split(':');
    const dur = Math.max(1, parseInt(durStr ?? '2', 10) || 2);
    const midi = noteToMidi(noteStr);
    out.push(midi > 0 ? { midi, dur } : null);
    for (let i = 1; i < dur; i++) {
      out.push(null);
    }
  }
  return out;
}

type SynthPatch =
  | 'gb-square'
  | 'nes-pulse'
  | 'fm-lead'
  | 'outrun-brass'
  | 'rock-brass'
  | 'epiano'
  | 'blues-organ'
  | 'rag-bell';

type BassPatch =
  | 'gb-tri'
  | 'outrun-saw16'
  | 'fm-slap'
  | 'stride-bass'
  | 'rock-bass'
  | 'warm-upright';

type DrumKit = 'gb-8bit' | 'synthwave' | 'funk-16bit' | 'march-rock' | 'swing-brush' | 'lounge-lite';

interface SongDef {
  title: string;
  bpm: number;
  swing: number; // 0.0 (straight 16ths) to 0.30 (heavy swing on off-beat 8ths/16ths)
  leadPatch: SynthPatch;
  harmonyPatch: SynthPatch;
  bassPatch: BassPatch;
  drumKit: DrumKit;
  leadGain: number;
  harmonyGain: number;
  bassGain: number;
  drumGain: number;
  delayWet: number;
  delayFeedback: number;
  /** 16-char drum pattern per bar: K=kick, S=snare, H=closed hat, O=open hat, X=kick+hat, B=snare+hat, .=rest */
  drums: string;
  lead: Array<EventNote | null>;
  harmony: Array<EventNote | null>;
  bass: Array<EventNote | null>;
  length: number; // total 16th-note steps
}

function buildSong(cfg: {
  title: string;
  bpm: number;
  swing: number;
  leadPatch: SynthPatch;
  harmonyPatch: SynthPatch;
  bassPatch: BassPatch;
  drumKit: DrumKit;
  leadGain: number;
  harmonyGain: number;
  bassGain: number;
  drumGain: number;
  delayWet: number;
  delayFeedback: number;
  drums: string;
  leadScore: string;
  harmonyScore: string;
  bassScore: string;
}): SongDef {
  const lead = parseTrack(cfg.leadScore);
  const harmony = parseTrack(cfg.harmonyScore);
  const bass = parseTrack(cfg.bassScore);
  const length = Math.max(lead.length, harmony.length, bass.length, 16);
  return {
    title: cfg.title,
    bpm: cfg.bpm,
    swing: cfg.swing,
    leadPatch: cfg.leadPatch,
    harmonyPatch: cfg.harmonyPatch,
    bassPatch: cfg.bassPatch,
    drumKit: cfg.drumKit,
    leadGain: cfg.leadGain,
    harmonyGain: cfg.harmonyGain,
    bassGain: cfg.bassGain,
    drumGain: cfg.drumGain,
    delayWet: cfg.delayWet,
    delayFeedback: cfg.delayFeedback,
    drums: cfg.drums.replace(/\s+/g, ''),
    lead,
    harmony,
    bass,
    length,
  };
}

const SONGS: Record<ThemeId, SongDef> = {
  /* ==========================================================================
   * 1. MAZE NEON 1980 — "Korobeiniki (Tetris Game Boy Type-A)" (Public Domain 1861)
   * Authentic 144 BPM E-minor Russian folk theme (Part A1 + A2 + Part B),
   * Game Boy dual-square harmony + triangle oom-pah bass!
   * ========================================================================== */
  'maze-1980': buildSong({
    title: 'Korobeiniki 8-Bit (Tetris GB)',
    bpm: 144,
    swing: 0,
    leadPatch: 'gb-square',
    harmonyPatch: 'gb-square',
    bassPatch: 'gb-tri',
    drumKit: 'gb-8bit',
    leadGain: 0.25,
    harmonyGain: 0.13,
    bassGain: 0.34,
    drumGain: 0.2,
    delayWet: 0.06,
    delayFeedback: 0.12,
    drums: 'K.H.S.H.K.H.S.HH',
    leadScore: `
      E5:4 B4:2 C5:2 D5:4 C5:2 B4:2 | A4:4 A4:2 C5:2 E5:4 D5:2 C5:2 |
      B4:6 C5:2 D5:4 E5:4 | C5:4 A4:4 A4:8 |
      R:2 D5:4 F5:2 A5:4 G5:2 F5:2 | E5:6 C5:2 E5:4 D5:2 C5:2 |
      B4:4 B4:2 C5:2 D5:4 E5:4 | C5:4 A4:4 A4:8 |

      E5:4 B4:2 C5:2 D5:4 C5:2 B4:2 | A4:4 A4:2 C5:2 E5:4 D5:2 C5:2 |
      B4:6 C5:2 D5:4 E5:4 | C5:4 A4:4 A4:8 |
      R:2 D5:4 F5:2 A5:4 G5:2 F5:2 | E5:6 C5:2 E5:4 D5:2 C5:2 |
      B4:4 B4:2 C5:2 D5:4 E5:4 | C5:4 A4:4 A4:8 |

      E5:8 C5:8 | D5:8 B4:8 | C5:8 A4:8 | G#4:8 B4:4 R:4 |
      E5:8 C5:8 | D5:8 B4:8 | C5:4 E5:4 A5:8 | G#5:12 R:4
    `,
    harmonyScore: `
      B4:4 G#4:2 A4:2 B4:4 A4:2 G#4:2 | E4:4 E4:2 A4:2 C5:4 B4:2 A4:2 |
      G#4:6 A4:2 B4:4 G#4:4 | A4:4 E4:4 E4:8 |
      R:2 A4:4 D5:2 F5:4 E5:2 D5:2 | C5:6 A4:2 C5:4 B4:2 A4:2 |
      G#4:4 G#4:2 A4:2 B4:4 G#4:4 | A4:4 E4:4 E4:8 |

      B4:4 G#4:2 A4:2 B4:4 A4:2 G#4:2 | E4:4 E4:2 A4:2 C5:4 B4:2 A4:2 |
      G#4:6 A4:2 B4:4 G#4:4 | A4:4 E4:4 E4:8 |
      R:2 A4:4 D5:2 F5:4 E5:2 D5:2 | C5:6 A4:2 C5:4 B4:2 A4:2 |
      G#4:4 G#4:2 A4:2 B4:4 G#4:4 | A4:4 E4:4 E4:8 |

      C5:8 A4:8 | B4:8 G#4:8 | A4:8 E4:8 | E4:8 G#4:4 R:4 |
      C5:8 A4:8 | B4:8 G#4:8 | A4:4 C5:4 E5:8 | E5:12 R:4
    `,
    bassScore: `
      E2:2 E3:2 E2:2 E3:2 E2:2 E3:2 E2:2 E3:2 | A2:2 A3:2 A2:2 A3:2 A2:2 A3:2 A2:2 A3:2 |
      G#2:2 G#3:2 G#2:2 G#3:2 E2:2 E3:2 G#2:2 B2:2 | A2:2 E3:2 A2:2 E3:2 A2:2 B2:2 C3:2 R:2 |
      D2:2 D3:2 D2:2 D3:2 D2:2 F3:2 A2:2 D3:2 | C2:2 C3:2 C2:2 C3:2 C2:2 E3:2 G2:2 C3:2 |
      B2:2 E3:2 G#2:2 E3:2 E2:2 E3:2 G#2:2 B2:2 | A2:2 E3:2 A2:2 E3:2 A2:4 R:4 |

      E2:2 E3:2 E2:2 E3:2 E2:2 E3:2 E2:2 E3:2 | A2:2 A3:2 A2:2 A3:2 A2:2 A3:2 A2:2 A3:2 |
      G#2:2 G#3:2 G#2:2 G#3:2 E2:2 E3:2 G#2:2 B2:2 | A2:2 E3:2 A2:2 E3:2 A2:2 B2:2 C3:2 R:2 |
      D2:2 D3:2 D2:2 D3:2 D2:2 F3:2 A2:2 D3:2 | C2:2 C3:2 C2:2 C3:2 C2:2 E3:2 G2:2 C3:2 |
      B2:2 E3:2 G#2:2 E3:2 E2:2 E3:2 G#2:2 B2:2 | A2:2 E3:2 A2:2 E3:2 A2:4 R:4 |

      A2:2 E3:2 A2:2 E3:2 A2:2 E3:2 A2:2 E3:2 | E2:2 B2:2 E2:2 B2:2 G#2:2 B2:2 E3:2 B2:2 |
      A2:2 E3:2 A2:2 E3:2 A2:2 E3:2 C3:2 A2:2 | E2:2 G#2:2 B2:2 E3:2 E2:2 G#2:2 B2:2 R:2 |
      A2:2 E3:2 A2:2 E3:2 A2:2 E3:2 A2:2 E3:2 | E2:2 B2:2 E2:2 B2:2 G#2:2 B2:2 E3:2 B2:2 |
      A2:2 C3:2 E3:2 A3:2 C3:2 E3:2 A3:2 E3:2 | E2:2 G#2:2 B2:2 E3:2 B2:2 G#2:2 E2:4
    `,
  }),

  /* ==========================================================================
   * 2. CYBER NEON — "Sunset Highway '86" (OutRun / Synthwave 16th-note Cruise)
   * 122 BPM straight 16ths, pumping octave saw bass, 4-on-the-floor disco drums,
   * bright California brass lead with snappy 16th syncopations!
   * ========================================================================== */
  'cyber-neon': buildSong({
    title: "Sunset Highway '86 (OutRun Vibe)",
    bpm: 122,
    swing: 0,
    leadPatch: 'outrun-brass',
    harmonyPatch: 'epiano',
    bassPatch: 'outrun-saw16',
    drumKit: 'synthwave',
    leadGain: 0.28,
    harmonyGain: 0.16,
    bassGain: 0.30,
    drumGain: 0.32,
    delayWet: 0.24,
    delayFeedback: 0.24,
    drums: 'X.H.B.H.X.H.B.HO',
    leadScore: `
      A4:2 C5:2 D5:3 F5:3 E5:2 D5:2 C5:2 | D5:6 A4:2 R:2 G4:2 A4:2 C5:2 |
      E5:3 G5:3 F5:2 E5:2 D5:2 C5:2 D5:2 | C5:8 R:2 G4:2 A4:2 C5:2 |
      A5:3 G5:3 F5:2 E5:2 D5:2 F5:2 E5:2 | D5:6 C5:2 A4:4 C5:2 D5:2 |
      E5:4 G5:4 A5:4 G5:2 E5:2 | D5:10 R:2 C5:2 D5:2 |

      F5:4 F5:2 G5:2 A5:4 G5:2 F5:2 | E5:4 G5:4 C6:4 B5:2 G5:2 |
      A5:3 G5:3 E5:2 D5:2 E5:2 G5:2 A5:2 | G5:6 E5:2 D5:4 C5:2 D5:2 |
      F5:4 A5:4 G5:3 F5:3 E5:2 | D5:4 F5:4 E5:3 D5:3 C5:2 |
      D5:4 E5:4 F5:4 G5:4 | A5:10 R:6
    `,
    harmonyScore: `
      F4:8 E4:8 | F4:8 G4:8 | G4:8 F4:8 | E4:12 R:4 |
      F4:8 E4:8 | F4:8 E4:8 | G4:8 A4:8 | F4:12 R:4 |
      A4:8 C5:8 | G4:8 B4:8 | C5:8 G4:8 | B4:8 G4:8 |
      A4:8 G4:8 | F4:8 E4:8 | F4:8 G4:8 | E4:12 R:4
    `,
    bassScore: `
      D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 C2:1 C3:1 |
      Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 C2:1 C3:1 |
      C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 G2:1 G3:1 |
      A2:1 A3:1 A2:1 A3:1 A2:1 A3:1 A2:1 A3:1 G2:1 G3:1 E2:1 E3:1 C2:1 C3:1 A1:1 A2:1 |
      D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 F2:1 F3:1 F2:1 F3:1 E2:1 E3:1 E2:1 E3:1 |
      Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 G2:1 G3:1 G2:1 G3:1 G2:1 G3:1 A2:1 A3:1 |
      C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 A2:1 A3:1 A2:1 A3:1 G2:1 G3:1 E2:1 E3:1 |
      D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 F2:1 F3:1 G2:1 G3:1 A2:1 A3:1 |

      Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 A1:1 A2:1 Bb1:1 Bb2:1 |
      C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 B1:1 B2:1 C2:1 C3:1 |
      A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 C2:1 C3:1 |
      G1:1 G2:1 G1:1 G2:1 G1:1 G2:1 G1:1 G2:1 G1:1 G2:1 A1:1 A2:1 B1:1 B2:1 C2:1 C3:1 |
      Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 Bb1:1 Bb2:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 C2:1 C3:1 |
      D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 D2:1 D3:1 A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 |
      Bb1:1 Bb2:1 Bb1:1 Bb2:1 C2:1 C3:1 C2:1 C3:1 D2:1 D3:1 D2:1 D3:1 E2:1 E3:1 E2:1 E3:1 |
      A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 A1:1 A2:1 A1:2 G1:2 E1:2 A1:2
    `,
  }),

  /* ==========================================================================
   * 3. BUBBLE ARCADE — "Bubble Bounce Rag" (Bubble Bobble / Joyful Swing Ragtime)
   * 138 BPM with 26% SWING! Bouncy stride oom-pah bass in F major,
   * chromatic ragtime flicks, super cheerful and bubbly!
   * ========================================================================== */
  doom: buildSong({
    title: 'Phobos Hangar E1M1 (Thrash FM)',
    bpm: 152,
    swing: 0,
    leadPatch: 'rock-brass',
    harmonyPatch: 'fm-lead',
    bassPatch: 'rock-bass',
    drumKit: 'march-rock',
    leadGain: 0.28,
    harmonyGain: 0.16,
    bassGain: 0.36,
    drumGain: 0.28,
    delayWet: 0.14,
    delayFeedback: 0.2,
    drums: 'KKHSKKHSKKHSKKSO',
    leadScore: `
      E3:1 E3:1 E4:2 E3:1 E3:1 D4:2 E3:1 E3:1 C4:2 E3:1 E3:1 Bb3:2 |
      E3:1 E3:1 B3:2 C4:2 E3:1 E3:1 E4:2 E3:1 E3:1 D4:2 E3:1 E3:1 C4:2 |
      Bb3:4 R:4 E3:1 E3:1 E4:2 E3:1 E3:1 D4:2 |
      E3:1 E3:1 C4:2 E3:1 E3:1 Bb3:2 E3:1 E3:1 B3:2 C4:2 R:2 |

      A3:1 A3:1 A4:2 A3:1 A3:1 G4:2 A3:1 A3:1 F4:2 A3:1 A3:1 Eb4:2 |
      A3:1 A3:1 E4:2 F4:2 E3:1 E3:1 E4:2 E3:1 E3:1 D4:2 E3:1 E3:1 C4:2 |
      Bb3:4 B3:2 C4:2 G3:2 F#3:2 F3:2 E3:2 |
      E3:2 G3:2 Bb3:2 B3:2 E4:4 R:4
    `,
    harmonyScore: `
      E4:4 R:2 D4:2 R:2 C4:2 R:2 Bb3:2 |
      R:2 B3:2 C4:2 R:2 E4:4 D4:2 C4:2 |
      Bb3:4 R:4 E4:4 D4:4 |
      C4:4 Bb3:4 B3:2 C4:2 R:4 |

      A4:4 R:2 G4:2 R:2 F4:2 R:2 Eb4:2 |
      R:2 E4:2 F4:2 R:2 E4:4 D4:2 C4:2 |
      Bb3:4 B3:2 C4:2 G3:4 F3:4 |
      E3:4 G3:4 B3:4 R:4
    `,
    bassScore: `
      E2:1 E2:1 E2:1 E2:1 D2:2 E2:2 C2:2 E2:2 Bb1:4 |
      E2:1 E2:1 B1:2 C2:2 E2:2 E2:2 D2:2 C2:4 |
      Bb1:4 R:4 E2:2 E2:2 D2:4 |
      C2:4 Bb1:4 B1:2 C2:2 E2:4 |

      A1:2 A2:2 G2:2 A1:2 F2:2 A1:2 Eb2:4 |
      A1:2 E2:2 F2:2 E2:2 E2:2 D2:2 C2:4 |
      Bb1:4 B1:2 C2:2 G1:2 F#1:2 F1:2 E1:2 |
      E2:2 G2:2 Bb2:2 B2:2 E2:4 R:4
    `,
  }),

  /* ==========================================================================
   * 4. 8-BIT KINGDOM — "Jumpman Overworld" (Snappy NES C-Major Overworld)
   * 148 BPM, crisp NES pulse staccatos, walking triangle bass, joyful leaps &
   * cheeky ragtime turnarounds!
   * ========================================================================== */
  'kingdom-8bit': buildSong({
    title: 'Jumpman Overworld (NES 8-Bit)',
    bpm: 148,
    swing: 0.08,
    leadPatch: 'nes-pulse',
    harmonyPatch: 'gb-square',
    bassPatch: 'gb-tri',
    drumKit: 'gb-8bit',
    leadGain: 0.24,
    harmonyGain: 0.13,
    bassGain: 0.34,
    drumGain: 0.22,
    delayWet: 0.05,
    delayFeedback: 0.1,
    drums: 'K..HK.S.K.H.S.H.',
    leadScore: `
      E5:2 E5:2 R:2 E5:2 R:2 C5:2 E5:4 | G5:4 R:4 G4:4 R:4 |
      C5:4 R:2 G4:4 R:2 E4:4 | R:2 A4:4 B4:4 Bb4:2 A4:4 |
      G4:3 E5:3 G5:2 A5:4 F5:2 G5:2 | R:2 E5:4 C5:2 D5:2 B4:4 R:2 |
      C5:4 R:2 G4:4 R:2 E4:4 | R:2 A4:4 B4:4 Bb4:2 A4:4 |

      G5:2 F#5:2 F5:2 D#5:4 E5:2 R:2 G#4:2 | A4:2 C5:2 R:2 A4:2 C5:2 D5:4 R:2 |
      G5:2 F#5:2 F5:2 D#5:4 E5:2 R:2 C6:2 | R:2 C6:2 C6:4 R:8 |
      G5:2 F#5:2 F5:2 D#5:4 E5:2 R:2 G#4:2 | A4:2 C5:2 R:2 A4:2 C5:2 D5:4 R:2 |
      Eb5:4 R:2 D5:4 R:2 C5:4 | R:16
    `,
    harmonyScore: `
      C5:2 C5:2 R:2 C5:2 R:2 G4:2 C5:4 | B4:4 R:4 G4:4 R:4 |
      G4:4 R:2 E4:4 R:2 C4:4 | R:2 F4:4 G4:4 F#4:2 F4:4 |
      E4:3 C5:3 E5:2 F5:4 D5:2 E5:2 | R:2 C5:4 A4:2 B4:2 G4:4 R:2 |
      G4:4 R:2 E4:4 R:2 C4:4 | R:2 F4:4 G4:4 F#4:2 F4:4 |

      E5:2 D#5:2 D5:2 B4:4 C5:2 R:2 E4:2 | F4:2 A4:2 R:2 F4:2 A4:2 B4:4 R:2 |
      E5:2 D#5:2 D5:2 B4:4 C5:2 R:2 G5:2 | R:2 G5:2 G5:4 R:8 |
      E5:2 D#5:2 D5:2 B4:4 C5:2 R:2 E4:2 | F4:2 A4:2 R:2 F4:2 A4:2 B4:4 R:2 |
      C5:4 R:2 B4:4 R:2 G4:4 | R:16
    `,
    bassScore: `
      C3:2 C3:2 R:2 C3:2 R:2 G2:2 C3:4 | G2:4 R:4 G1:4 R:4 |
      C2:4 G2:4 E2:4 G2:4 | F2:4 C3:4 F2:4 C3:4 |
      C2:4 G2:4 F2:4 G2:4 | C2:4 A2:4 G2:4 G1:4 |
      C2:4 G2:4 E2:4 G2:4 | F2:4 C3:4 F2:4 G2:4 |

      C2:4 G2:4 C3:4 G2:4 | F2:4 C3:4 F2:4 C3:4 |
      C2:4 G2:4 C3:4 G2:4 | G2:4 D3:4 G2:4 D2:4 |
      C2:4 G2:4 C3:4 G2:4 | F2:4 C3:4 F2:4 C3:4 |
      Ab2:4 G2:4 C2:4 G2:4 | C2:4 G1:4 C2:4 R:4
    `,
  }),

  /* ==========================================================================
   * 5. GREEN HILL SPEED — "Emerald Turbo FM" (16-Bit Mega Drive FM Funk)
   * 136 BPM, 12% groove, slap FM bassline, bright E-major sunlit racing melody!
   * ========================================================================== */
  'green-speed': buildSong({
    title: 'Emerald Turbo FM (16-Bit Funk)',
    bpm: 136,
    swing: 0.12,
    leadPatch: 'fm-lead',
    harmonyPatch: 'epiano',
    bassPatch: 'fm-slap',
    drumKit: 'funk-16bit',
    leadGain: 0.27,
    harmonyGain: 0.15,
    bassGain: 0.34,
    drumGain: 0.30,
    delayWet: 0.16,
    delayFeedback: 0.18,
    drums: 'X.H.B..KX.H.B.HO',
    leadScore: `
      B4:2 E5:2 G#5:2 B5:4 A5:2 G#5:2 F#5:2 | G#5:4 E5:4 B4:4 R:4 |
      C#5:2 E5:2 A5:2 B5:4 A5:2 G#5:2 F#5:2 | G#5:6 F#5:2 E5:4 R:4 |
      B4:2 E5:2 G#5:2 B5:2 C#6:2 B5:2 A5:2 G#5:2 | A5:4 F#5:4 D#5:4 B4:4 |
      C#5:2 D#5:2 E5:2 F#5:2 G#5:2 A5:2 B5:2 G#5:2 | E5:8 R:8 |

      A5:4 A5:2 G#5:2 F#5:2 G#5:2 A5:2 B5:2 | G#5:4 E5:4 C#5:4 E5:4 |
      F#5:2 G#5:2 A5:2 B5:2 A5:2 G#5:2 F#5:2 E5:2 | D#5:6 B4:2 F#5:4 B5:4 |
      C#6:4 B5:2 A5:2 G#5:2 A5:2 B5:2 G#5:2 | A5:4 F#5:4 D#5:2 E5:2 F#5:4 |
      G#5:2 A5:2 B5:2 C#6:2 B5:2 G#5:2 F#5:2 D#5:2 | E5:10 R:6
    `,
    harmonyScore: `
      G#4:8 F#4:8 | G#4:8 E4:8 | A4:8 F#4:8 | G#4:8 E4:8 |
      G#4:8 B4:8 | F#4:8 D#4:8 | A4:8 B4:8 | G#4:12 R:4 |
      C#5:8 A4:8 | B4:8 G#4:8 | A4:8 F#4:8 | F#4:8 D#4:8 |
      A4:8 G#4:8 | F#4:8 D#4:8 | G#4:8 F#4:8 | G#4:12 R:4
    `,
    bassScore: `
      E2:2 R:1 E2:1 E3:2 B2:2 E2:2 G#2:2 B2:2 E3:2 | E2:2 R:1 E2:1 E3:2 B2:2 C#3:2 B2:2 G#2:2 F#2:2 |
      A1:2 R:1 A1:1 A2:2 E2:2 A1:2 C#2:2 E2:2 A2:2 | E2:2 R:1 E2:1 E3:2 B2:2 E2:2 G#2:2 B2:2 E2:2 |
      C#2:2 R:1 C#2:1 C#3:2 G#2:2 C#2:2 E2:2 G#2:2 B2:2 | B1:2 R:1 B1:1 B2:2 F#2:2 B1:2 D#2:2 F#2:2 A2:2 |
      A1:2 B1:2 C#2:2 D#2:2 E2:2 F#2:2 B1:2 D#2:2 | E2:2 B2:2 E3:2 B2:2 E2:4 R:4 |

      A1:2 R:1 A1:1 A2:2 E2:2 A1:2 C#2:2 E2:2 A2:2 | E2:2 R:1 E2:1 E3:2 B2:2 C#2:2 E2:2 G#2:2 C#3:2 |
      F#2:2 R:1 F#2:1 F#3:2 C#3:2 F#2:2 A2:2 C#3:2 F#2:2 | B1:2 R:1 B1:1 B2:2 F#2:2 B1:2 D#2:2 F#2:2 B2:2 |
      A1:2 R:1 A1:1 A2:2 E2:2 E2:2 G#2:2 B2:2 E3:2 | F#2:2 A2:2 C#3:2 A2:2 B1:2 D#2:2 F#2:2 B2:2 |
      A1:2 C#2:2 E2:2 A2:2 B1:2 D#2:2 F#2:2 B2:2 | E2:2 B2:2 E3:2 B2:2 E2:4 R:4
    `,
  }),

  /* ==========================================================================
   * 6. HEAVY SLUGGER — "Steel Battalion" (Metal Slug Rock-March Arcade)
   * 126 BPM, driving D-Dorian military snare march + aggressive rock-brass riff!
   * ========================================================================== */
  'heavy-slugger': buildSong({
    title: 'Steel Battalion (Arcade Rock)',
    bpm: 126,
    swing: 0,
    leadPatch: 'rock-brass',
    harmonyPatch: 'outrun-brass',
    bassPatch: 'rock-bass',
    drumKit: 'march-rock',
    leadGain: 0.28,
    harmonyGain: 0.16,
    bassGain: 0.34,
    drumGain: 0.34,
    delayWet: 0.14,
    delayFeedback: 0.16,
    drums: 'K.S.K.SSK.S.KSSS',
    leadScore: `
      D5:3 D5:1 F5:2 G5:2 A5:4 G5:2 F5:2 | E5:2 D5:2 C5:2 D5:2 A4:4 R:4 |
      D5:3 D5:1 F5:2 G5:2 A5:2 Bb5:2 A5:2 G5:2 | A5:6 E5:2 A5:4 R:4 |
      C6:3 C6:1 Bb5:2 A5:2 G5:4 F5:2 G5:2 | A5:2 G5:2 F5:2 D5:2 F5:4 D5:4 |
      E5:2 F5:2 G5:2 A5:2 Bb5:2 A5:2 G5:2 E5:2 | D5:8 R:8 |

      Bb5:4 Bb5:2 A5:2 G5:4 F5:4 | C6:4 C6:2 Bb5:2 A5:4 G5:4 |
      D6:4 C6:2 Bb5:2 A5:2 G5:2 F5:2 G5:2 | A5:8 E5:4 A5:4 |
      Bb5:3 A5:1 G5:2 F5:2 G5:4 C6:4 | A5:3 G5:1 F5:2 E5:2 D5:4 F5:4 |
      G5:2 A5:2 Bb5:2 G5:2 A5:4 E5:4 | D5:10 R:6
    `,
    harmonyScore: `
      A4:4 D5:4 F5:4 D5:4 | C5:4 A4:4 F4:4 R:4 |
      A4:4 D5:4 F5:4 E5:4 | E5:6 C#5:2 E5:4 R:4 |
      G5:4 F5:4 E5:4 D5:4 | F5:4 D5:4 D5:4 A4:4 |
      C5:4 E5:4 G5:4 C#5:4 | A4:8 R:8 |

      F5:8 D5:8 | G5:8 E5:8 | A5:8 F5:8 | E5:8 C#5:8 |
      F5:8 E5:8 | F5:8 D5:8 | D5:8 C#5:8 | A4:10 R:6
    `,
    bassScore: `
      D2:2 D2:1 D2:1 F2:2 G2:2 A2:2 G2:2 F2:2 E2:2 | C2:2 C2:1 C2:1 E2:2 G2:2 A2:2 G2:2 E2:2 C2:2 |
      D2:2 D2:1 D2:1 F2:2 G2:2 Bb2:2 A2:2 G2:2 F2:2 | A1:2 A1:1 A1:1 C#2:2 E2:2 A2:2 G2:2 E2:2 A1:2 |
      C2:2 C2:1 C2:1 E2:2 G2:2 G2:2 F2:2 E2:2 C2:2 | D2:2 D2:1 D2:1 F2:2 A2:2 D2:2 F2:2 A2:2 D2:2 |
      G1:2 G1:2 A1:2 Bb1:2 A1:2 G1:2 E1:2 A1:2 | D2:2 A2:2 D3:2 A2:2 D2:4 R:4 |

      Bb1:2 Bb1:2 D2:2 F2:2 Bb2:2 F2:2 D2:2 Bb1:2 | C2:2 C2:2 E2:2 G2:2 C3:2 G2:2 E2:2 C2:2 |
      D2:2 D2:2 F2:2 A2:2 D3:2 A2:2 F2:2 D2:2 | A1:2 A1:2 C#2:2 E2:2 A2:2 E2:2 C#2:2 A1:2 |
      Bb1:2 D2:2 F2:2 Bb1:2 C2:2 E2:2 G2:2 C2:2 | D2:2 F2:2 A2:2 F2:2 D2:2 C2:2 Bb1:2 A1:2 |
      G1:2 Bb1:2 D2:2 G2:2 A1:2 C#2:2 E2:2 A2:2 | D2:2 A2:2 D3:2 A2:2 D2:4 R:4
    `,
  }),

  /* ==========================================================================
   * 7. TAITO CLEAN WHITE — "Tokyo Candy Lounge" (Japanese City-Pop / Fusion)
   * 108 BPM, 18% swing, Rhodes electric piano + smooth walking bass + lush maj7/9!
   * ========================================================================== */
  'taito-white': buildSong({
    title: 'Tokyo Candy Lounge (City-Pop)',
    bpm: 108,
    swing: 0.18,
    leadPatch: 'epiano',
    harmonyPatch: 'rag-bell',
    bassPatch: 'warm-upright',
    drumKit: 'lounge-lite',
    leadGain: 0.30,
    harmonyGain: 0.14,
    bassGain: 0.32,
    drumGain: 0.22,
    delayWet: 0.28,
    delayFeedback: 0.24,
    drums: 'K.H.S.H..KH.S.HO',
    leadScore: `
      G5:3 F5:3 D5:2 Bb4:4 D5:2 F5:2 | G5:4 A5:4 F#5:4 D5:4 |
      F5:3 D5:3 C5:2 Bb4:4 C5:2 D5:2 | E5:4 G5:4 C5:4 R:4 |
      G5:2 Ab5:2 G5:2 F5:2 Eb5:4 C5:2 Eb5:2 | F5:3 G5:3 F5:2 D5:4 Bb4:4 |
      Eb5:2 F5:2 G5:2 Bb5:2 A5:2 G5:2 F5:2 D5:2 | Eb5:8 R:8 |

      Ab5:4 G5:2 F5:2 Eb5:4 C5:4 | Bb5:4 Ab5:2 G5:2 F5:4 D5:4 |
      G5:3 F5:3 Eb5:2 D5:4 Bb4:2 D5:2 | F5:4 Eb5:4 C5:4 R:4 |
      Ab5:2 Bb5:2 C6:2 Bb5:2 Ab5:2 G5:2 F5:2 Eb5:2 | G5:4 F5:2 D5:2 Bb4:4 D5:4 |
      F5:2 G5:2 Ab5:2 F5:2 G5:4 D5:4 | Eb5:10 R:6
    `,
    harmonyScore: `
      Bb4:8 D5:8 | C5:8 A4:8 | Bb4:8 G4:8 | Bb4:8 G4:8 |
      C5:8 Ab4:8 | Bb4:8 Ab4:8 | Bb4:8 D5:8 | Bb4:12 R:4 |
      C5:8 Ab4:8 | D5:8 Bb4:8 | Bb4:8 G4:8 | Ab4:8 G4:8 |
      C5:8 Ab4:8 | Bb4:8 F4:8 | C5:8 Bb4:8 | Bb4:12 R:4
    `,
    bassScore: `
      Eb2:4 Bb2:2 G2:2 Eb2:4 G2:4 | D2:4 A2:2 F#2:2 D2:4 F#2:4 |
      G2:4 D3:2 Bb2:2 G2:4 Bb2:4 | C2:4 G2:2 E2:2 C2:4 G2:4 |
      F2:4 C3:2 Ab2:2 F2:4 C3:4 | Bb1:4 F2:2 D2:2 Bb1:4 F2:4 |
      Eb2:4 G2:4 Bb2:4 F2:4 | Eb2:4 Bb2:4 Eb2:4 R:4 |

      Ab1:4 Eb2:2 C2:2 Ab1:4 Eb2:4 | Bb1:4 F2:2 D2:2 Bb1:4 F2:4 |
      G1:4 D2:2 Bb1:2 G1:4 D2:4 | C2:4 G2:2 Eb2:2 C2:4 G2:4 |
      F2:4 C3:2 Ab2:2 F2:4 C3:4 | Bb1:4 F2:2 D2:2 Bb1:4 D2:4 |
      F2:4 Ab2:4 Bb1:4 D2:4 | Eb2:4 Bb2:4 Eb2:4 R:4
    `,
  }),

  /* ==========================================================================
   * 8. CLASSIC WOOD & CRT — "Midnight Cabinet Blues" (Slow 90 BPM Blues-Jazz)
   * 90 BPM, heavy 28% swing, warm organ + upright bass + soulful blue notes (Eb5)!
   * ========================================================================== */
  'classic-crt': buildSong({
    title: 'Midnight Cabinet Blues (90 BPM)',
    bpm: 90,
    swing: 0.28,
    leadPatch: 'blues-organ',
    harmonyPatch: 'epiano',
    bassPatch: 'warm-upright',
    drumKit: 'swing-brush',
    leadGain: 0.27,
    harmonyGain: 0.15,
    bassGain: 0.34,
    drumGain: 0.20,
    delayWet: 0.26,
    delayFeedback: 0.24,
    drums: 'K..H.H..S..H.H.H',
    leadScore: `
      A4:2 C5:2 D5:2 Eb5:2 E5:4 C5:4 | A4:6 G4:2 A4:4 R:4 |
      D5:2 F5:2 G5:2 Ab5:2 A5:4 F5:4 | D5:6 C5:2 D5:4 R:4 |
      E5:2 Eb5:2 D5:2 C5:2 A4:4 G4:4 | E4:4 G4:4 A4:4 C5:4 |
      E5:4 D5:2 C5:2 B4:4 G#4:4 | A4:10 R:6 |

      C5:4 E5:4 G5:4 E5:2 D5:2 | C5:4 A4:4 G4:4 E4:4 |
      F5:4 A5:4 G5:2 F5:2 E5:2 D5:2 | E5:8 B4:4 G#4:4 |
      A5:2 G5:2 E5:2 Eb5:2 D5:2 C5:2 A4:2 G4:2 | A4:4 C5:4 D5:4 Eb5:4 |
      E5:4 C5:2 A4:2 G#4:4 B4:4 | A4:10 R:6
    `,
    harmonyScore: `
      E4:8 G4:8 | E4:8 G4:8 | F4:8 A4:8 | F4:8 A4:8 |
      E4:8 G4:8 | E4:8 G4:8 | G#4:8 B4:8 | E4:12 R:4 |
      E4:8 G4:8 | E4:8 G4:8 | A4:8 F4:8 | G#4:8 E4:8 |
      G4:8 E4:8 | F4:8 A4:8 | G#4:8 E4:8 | E4:12 R:4
    `,
    bassScore: `
      A1:4 C2:4 D2:4 E2:4 | A1:4 G2:4 E2:4 C2:4 |
      D2:4 F2:4 G2:4 A2:4 | D2:4 C2:4 A1:4 G1:4 |
      A1:4 C2:4 D2:4 Eb2:4 | E2:4 D2:4 C2:4 A1:4 |
      F1:4 C2:4 E1:4 B1:4 | A1:4 E2:4 A1:4 R:4 |

      C2:4 E2:4 G2:4 E2:4 | A1:4 C2:4 E2:4 G2:4 |
      F1:4 A1:4 C2:4 D2:4 | E1:4 G#1:4 B1:4 E2:4 |
      A1:4 G2:4 F2:4 E2:4 | D2:4 F2:4 A2:4 F2:4 |
      E1:4 G#1:4 B1:4 E2:4 | A1:4 E2:4 A1:4 R:4
    `,
  }),
};

/** Mapped real MP3 soundtracks (1 unique track per theme) from assets/music/ */
const THEME_AUDIO_TRACKS: Record<ThemeId, string> = {
  'cyber-neon': '/music/nina-williams.mp3',
  'classic-crt': '/music/gargoyles-end.mp3',
  'taito-white': '/music/winning-run.mp3',
  'kingdom-8bit': '/music/mario64-main.mp3',
  'green-speed': '/music/angel-island.mp3',
  'heavy-slugger': '/music/kens-theme.mp3',
  'maze-1980': '/music/gb-tetris-a.mp3',
  doom: '/music/doom-e1m1.mp3',
};

/** Universal soundtrack played while SpinCade Settings is open */
const SETTINGS_AUDIO_TRACK = '/music/motoracer-modern-laps.mp3';

/** Theme-specific MIDI playlists (imported into public/music/midi/<theme>/) */
const DOOM_MIDI_FILES = [
  'Doom (1993) - 01 - Intro.mid',
  "Doom (1993) - 02 - At Doom's Gate (E1M1).mid",
  "Doom (1993) - 03 - The Imp's Song (E1M2).mid",
  'Doom (1993) - 04 - Dark Halls (E1M3).mid',
  'Doom (1993) - 05 - Kitchen Ace (And Taking Names) (E1M4).mid',
  'Doom (1993) - 06 - Suspense (E1M5, E4M4).mid',
  'Doom (1993) - 07 - On the Hunt (E1M6, E3M6).mid',
  'Doom (1993) - 08 - Demons On The Prey (E1M7, E2M5, E3M5, E4M8).mid',
  'Doom (1993) - 09 - Sign Of Evil (E1M8, E3M4, E4M1).mid',
  'Doom (1993) - 10 - Hiding The Secrets (E1M9, E3M9, E4M9).mid',
  'Doom (1993) - 11 - I Sawed The Demons (E2M1).mid',
  "Doom (1993) - 12 - The Demons From Adrian's Pen (E2M2).mid",
  'Doom (1993) - 13 - Intermission from DOOM (E2M3, Intermission music).mid',
  "Doom (1993) - 14 - They're Going To Get You (E2M4, E4M6).mid",
  'Doom (1993) - 15 - Sinister (E2M6, E4M7).mid',
  'Doom (1993) - 16 - Waltz Of The Demons (E2M7, E3M7, E4M5).mid',
  'Doom (1993) - 17 - Nobody Told Me About id (E2M8).mid',
  'Doom (1993) - 18 - Untitled (E2M9).mid',
  'Doom (1993) - 19 - Donna To The Rescue (E3M2, E4M2).mid',
  'Doom (1993) - 20 - Deep Into The Code (E3M3).mid',
  'Doom (1993) - 21 - Facing The Spider (E3M8).mid',
  'Doom (1993) - 22 - The End Of DOOM (Victory Music).mid',
  'Doom (1993) - 23 - Sweet Little Dead Bunny (Endgame Music).mid',
];

const SONIC_MIDI_FILES = [
  '0 Sonic The Hedgehog - Title Screen.MID',
  '1 Sonic The Hedgehog - Zenkusa - Green Hill Zone Seq.MID',
  '2 Sonic The Hedgehog - Bridge Zone.MID',
  '3 Sonic The Hedgehog - Jungle Zone.MID',
  '4 Sonic The Hedgehog - Sonic1 Labyrinth.MID',
  '5 Sonic The Hedgehog - Sonic Scrapbrain.MID',
  '6 Sonic The Hedgehog - Sonic Skybase.MID',
];

const THEME_MIDI_PLAYLISTS: Partial<Record<ThemeId, string[]>> = {
  doom: DOOM_MIDI_FILES.map((name) => `/music/midi/doom/${encodeURIComponent(name)}`),
  'green-speed': SONIC_MIDI_FILES.map((name) => `/music/midi/sonic/${encodeURIComponent(name)}`),
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxEnabled = true;

  // BGM state
  private bgmEnabled = false;
  private bgmVolume = 0.42;
  private bgmTheme: ThemeId = 'cyber-neon';
  private bgmDucked = false;
  private videoDucking = false;
  private bootActive = true;
  private settingsMusicActive = false;
  private bgmStep = 0;
  private bgmTimeout: number | null = null;
  private crossfadeTimer: number | null = null;

  // Custom MP3/OGG HTMLAudio players (strictly managed, single active track at a time)
  private customAudio: HTMLAudioElement | null = null;
  private customAudioActive = false;
  private customAudioUrl: string | null = null;
  private settingsAudio: HTMLAudioElement | null = null;
  private midiPlayer = new MidiPlaylistPlayer();
  private playGen = 0;
  private fadeTimers = new WeakMap<HTMLAudioElement, number>();

  // Auto-ReplayGain loudness normalization (Web Audio GainNode + soft limiter)
  private mediaGains = new WeakMap<HTMLAudioElement, GainNode>();
  private mediaNormalizeCache = new Map<string, number>();
  private mediaNormalizeInFlight = new Set<string>();
  private mediaLimiter: DynamicsCompressorNode | null = null;

  // BGM master bus
  private bgmMasterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(allowResume = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (allowResume && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSfxContext(): AudioContext | null {
    if (this.muted || !this.sfxEnabled) return null;
    return this.ensureContext(true);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private ensureBgmBus(ctx: AudioContext) {
    if (this.bgmMasterGain) return;
    this.bgmMasterGain = ctx.createGain();
    this.bgmMasterGain.gain.setValueAtTime(this.effectiveBgmGain(), ctx.currentTime);
    this.bgmMasterGain.connect(ctx.destination);

    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.setValueAtTime(0.32, ctx.currentTime);
    this.delayFeedbackGain = ctx.createGain();
    this.delayFeedbackGain.gain.setValueAtTime(0.2, ctx.currentTime);
    this.delayWetGain = ctx.createGain();
    this.delayWetGain.gain.setValueAtTime(0.18, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1800, ctx.currentTime);

    this.delayNode.connect(delayFilter);
    delayFilter.connect(this.delayFeedbackGain);
    this.delayFeedbackGain.connect(this.delayNode);
    delayFilter.connect(this.delayWetGain);
    this.delayWetGain.connect(this.bgmMasterGain);
  }

  private effectiveBgmGain(): number {
    if (this.muted || !this.bgmEnabled || this.bgmDucked || this.bootActive) return 0.0001;
    const duckMult = this.videoDucking && !this.settingsMusicActive ? 0.05 : 1;
    return Math.max(0.0001, this.bgmVolume * 0.32 * duckMult);
  }

  private targetAudioVolume(): number {
    if (this.muted || !this.bgmEnabled || this.bgmDucked || this.bootActive) return 0;
    const duckMult = this.videoDucking && !this.settingsMusicActive ? 0.05 : 1;
    return Math.max(0, Math.min(1, this.bgmVolume * duckMult));
  }

  /** Ensure a transparent soft limiter on the Web Audio output so boosted quiet MP3s never clip */
  private ensureMediaLimiter(ctx: AudioContext): DynamicsCompressorNode {
    if (!this.mediaLimiter) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-2.5, ctx.currentTime);
      comp.knee.setValueAtTime(6, ctx.currentTime);
      comp.ratio.setValueAtTime(8, ctx.currentTime);
      comp.attack.setValueAtTime(0.003, ctx.currentTime);
      comp.release.setValueAtTime(0.12, ctx.currentTime);
      comp.connect(ctx.destination);
      this.mediaLimiter = comp;
    }
    return this.mediaLimiter;
  }

  /** Route an HTMLAudioElement through a dedicated GainNode for ReplayGain (>1.0x boost & <1.0x trim) */
  private attachMediaGain(audio: HTMLAudioElement, url: string) {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    if (!this.mediaGains.has(audio)) {
      try {
        const src = ctx.createMediaElementSource(audio);
        const gain = ctx.createGain();
        const norm = this.mediaNormalizeCache.get(url) ?? 1.0;
        gain.gain.setValueAtTime(norm, ctx.currentTime);
        src.connect(gain);
        gain.connect(this.ensureMediaLimiter(ctx));
        this.mediaGains.set(audio, gain);
      } catch {
        // Fallback: keep direct HTMLAudio output if MediaElementSource fails
      }
    }
    this.analyzeTrackLoudness(url);
  }

  /** Measure active RMS loudness (ignoring silence) and compute ReplayGain multiplier */
  private analyzeTrackLoudness(url: string) {
    if (this.mediaNormalizeCache.has(url) || this.mediaNormalizeInFlight.has(url)) return;
    const ctx = this.ensureContext(false);
    if (!ctx || typeof fetch === 'undefined') return;
    this.mediaNormalizeInFlight.add(url);

    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject()))
      .then((buf) => ctx.decodeAudioData(buf))
      .then((audioBuf) => {
        // Compute gated RMS across channels (stride=8 for fast <40ms analysis)
        const channels = audioBuf.numberOfChannels;
        let sumSq = 0;
        let activeSamples = 0;
        const silenceThreshSq = 0.0001; // -40 dBFS gate
        const stride = 8;

        for (let ch = 0; ch < channels; ch++) {
          const data = audioBuf.getChannelData(ch);
          for (let i = 0; i < data.length; i += stride) {
            const s = data[i];
            const sq = s * s;
            if (sq > silenceThreshSq) {
              sumSq += sq;
              activeSamples++;
            }
          }
        }

        const rms = activeSamples > 0 ? Math.sqrt(sumSq / activeSamples) : 0.14;
        const targetRms = 0.145; // Consistent comfortable arcade menu loudness (~ -16.8 dBFS RMS)
        const gainMult = Math.max(0.32, Math.min(2.6, targetRms / Math.max(0.02, rms)));
        this.mediaNormalizeCache.set(url, gainMult);

        // Smoothly apply to whichever active element is playing this URL right now
        const now = ctx.currentTime;
        if (this.customAudio && this.customAudioUrl === url) {
          const g = this.mediaGains.get(this.customAudio);
          if (g) g.gain.setTargetAtTime(gainMult, now, 0.12);
        }
        if (this.settingsAudio && url === SETTINGS_AUDIO_TRACK) {
          const g = this.mediaGains.get(this.settingsAudio);
          if (g) g.gain.setTargetAtTime(gainMult, now, 0.12);
        }
      })
      .catch(() => {
        this.mediaNormalizeCache.set(url, 1.0);
      })
      .finally(() => {
        this.mediaNormalizeInFlight.delete(url);
      });
  }

  private cancelFade(audio: HTMLAudioElement) {
    const id = this.fadeTimers.get(audio);
    if (id !== undefined) {
      window.clearInterval(id);
      this.fadeTimers.delete(audio);
    }
  }

  private fadeAudio(
    audio: HTMLAudioElement,
    toVol: number,
    durationMs: number,
    onDone?: () => void
  ) {
    this.cancelFade(audio);
    const clampedTo = Math.max(0, Math.min(1, toVol));
    const fromVol = audio.volume;
    if (durationMs <= 16 || Math.abs(clampedTo - fromVol) < 0.005) {
      audio.volume = clampedTo;
      onDone?.();
      return;
    }
    const steps = Math.max(4, Math.round(durationMs / 25));
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      const t = Math.min(1, i / steps);
      // Smooth ease-in-out curve
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      audio.volume = Math.max(0, Math.min(1, fromVol + (clampedTo - fromVol) * eased));
      if (i >= steps) {
        this.cancelFade(audio);
        audio.volume = clampedTo;
        onDone?.();
      }
    }, 25);
    this.fadeTimers.set(audio, id);
  }

  private updateBgmGain(rampSec = 0.25, overrideTarget?: number) {
    const activeEl = this.settingsMusicActive ? this.settingsAudio : this.customAudio;
    if (activeEl) {
      const target = overrideTarget !== undefined ? Math.min(1, overrideTarget) : this.targetAudioVolume();
      this.fadeAudio(activeEl, target, Math.round(rampSec * 1000));
    }
    if (!this.ctx || !this.bgmMasterGain) return;
    const now = this.ctx.currentTime;
    const target = overrideTarget ?? this.effectiveBgmGain();
    this.bgmMasterGain.gain.cancelScheduledValues(now);
    this.bgmMasterGain.gain.setValueAtTime(Math.max(0.0001, this.bgmMasterGain.gain.value), now);
    this.bgmMasterGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), now + rampSec);
  }

  private applySongDelay(song: SongDef) {
    if (!this.ctx || !this.delayNode || !this.delayFeedbackGain || !this.delayWetGain) return;
    const now = this.ctx.currentTime;
    const dottedEighth = (60 / song.bpm) * 0.75;
    this.delayNode.delayTime.setTargetAtTime(Math.min(0.85, dottedEighth), now, 0.04);
    this.delayFeedbackGain.gain.setTargetAtTime(song.delayFeedback, now, 0.04);
    this.delayWetGain.gain.setTargetAtTime(song.delayWet, now, 0.04);
  }

  /** Real MP3/OGG loader with strict single-instance generation lock and smooth fade-in */
  private async tryCustomAudio(theme: ThemeId, gen: number, fadeInMs = 800): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const url = THEME_AUDIO_TRACKS[theme] ?? `/music/${theme}.mp3`;
    if (!url) return false;
    if (
      gen !== this.playGen ||
      this.bgmTheme !== theme ||
      !this.bgmEnabled ||
      this.muted ||
      this.bootActive ||
      this.settingsMusicActive
    ) {
      return false;
    }

    // If the exact same track is already loaded (e.g. paused during Settings), resume from exact timestamp!
    if (this.customAudio && this.customAudioUrl === url) {
      this.customAudioActive = true;
      this.stopSynthTimer();
      if (!this.bgmDucked) {
        if (this.customAudio.paused) {
          this.customAudio.volume = 0;
          try {
            await this.customAudio.play();
          } catch {
            return false;
          }
        }
        if (gen === this.playGen && !this.settingsMusicActive && !this.bootActive) {
          this.fadeAudio(this.customAudio, this.targetAudioVolume(), fadeInMs);
        }
      }
      return true;
    }

    // Stop any previous track BEFORE creating the new Audio instance
    this.stopCustomAudioInternal();
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    this.attachMediaGain(audio, url);

    // Register immediately so any concurrent call will pause/destroy THIS instance
    this.customAudio = audio;
    this.customAudioUrl = url;
    this.customAudioActive = true;
    this.stopSynthTimer();

    try {
      await audio.play();
      if (
        gen !== this.playGen ||
        this.customAudio !== audio ||
        !this.bgmEnabled ||
        this.muted ||
        this.bootActive ||
        this.settingsMusicActive
      ) {
        audio.pause();
        audio.currentTime = 0;
        audio.src = '';
        return true;
      }
      this.fadeAudio(audio, this.targetAudioVolume(), fadeInMs);
      return true;
    } catch (err) {
      const isAutoplayBlocked =
        (err instanceof DOMException || err instanceof Error) && err.name === 'NotAllowedError';
      if (this.customAudio === audio) {
        this.stopCustomAudioInternal();
      }
      // Se il browser ha bloccato solo l'autoplay pre-interazione, NON fare fallback sul synth FM:
      // unlockAudio() farà partire subito l'MP3 reale al primo click o tasto premuto.
      return isAutoplayBlocked;
    }
  }

  private stopCustomAudioInternal() {
    if (this.customAudio) {
      this.cancelFade(this.customAudio);
      this.customAudio.pause();
      this.customAudio.currentTime = 0;
      this.customAudio.src = '';
      this.customAudio = null;
    }
    this.customAudioUrl = null;
    this.customAudioActive = false;
  }

  private stopSettingsAudio() {
    if (this.settingsAudio) {
      const el = this.settingsAudio;
      this.settingsAudio = null;
      this.fadeAudio(el, 0, 220, () => {
        el.pause();
        el.currentTime = 0;
        el.src = '';
      });
    }
  }

  private stopCustomAudio() {
    this.playGen++;
    this.stopCustomAudioInternal();
  }

  private stopSynthTimer() {
    if (this.bgmTimeout !== null) {
      window.clearTimeout(this.bgmTimeout);
      this.bgmTimeout = null;
    }
  }

  /** Synthesize distinct lead/harmony instruments */
  private playSynthNote(
    ctx: AudioContext,
    patch: SynthPatch,
    midi: number,
    durSec: number,
    peakGain: number,
    now: number,
    sendDelay = true
  ) {
    if (!this.bgmMasterGain) return;
    const freq = midiToHz(midi);
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    let osc1Type: OscillatorType = 'square';
    let osc2Type: OscillatorType | null = null;
    let detune = 0;
    let osc2Ratio = 1;
    let cutoffStart = 2800;
    let cutoffEnd = 1600;
    let attack = 0.008;
    let gate = 0.85;

    switch (patch) {
      case 'gb-square':
        osc1Type = 'square';
        cutoffStart = 3200;
        cutoffEnd = 2400;
        attack = 0.005;
        gate = 0.82;
        break;
      case 'nes-pulse':
        osc1Type = 'square';
        osc2Type = 'triangle';
        detune = 3;
        cutoffStart = 3400;
        cutoffEnd = 2100;
        attack = 0.004;
        gate = 0.72;
        break;
      case 'fm-lead':
        osc1Type = 'sawtooth';
        osc2Type = 'sine';
        osc2Ratio = 2; // bright FM 2nd harmonic
        detune = 4;
        cutoffStart = 3800;
        cutoffEnd = 1700;
        attack = 0.006;
        gate = 0.84;
        break;
      case 'outrun-brass':
        osc1Type = 'sawtooth';
        osc2Type = 'sawtooth';
        detune = 9;
        cutoffStart = 3400;
        cutoffEnd = 1400;
        attack = 0.015;
        gate = 0.88;
        break;
      case 'rock-brass':
        osc1Type = 'sawtooth';
        osc2Type = 'square';
        detune = 6;
        cutoffStart = 2900;
        cutoffEnd = 1350;
        attack = 0.01;
        gate = 0.82;
        break;
      case 'epiano':
        osc1Type = 'sine';
        osc2Type = 'triangle';
        osc2Ratio = 2;
        cutoffStart = 2400;
        cutoffEnd = 900;
        attack = 0.006;
        gate = 0.94;
        break;
      case 'blues-organ':
        osc1Type = 'triangle';
        osc2Type = 'sine';
        osc2Ratio = 2;
        detune = 5;
        cutoffStart = 1900;
        cutoffEnd = 1100;
        attack = 0.02;
        gate = 0.92;
        break;
      case 'rag-bell':
        osc1Type = 'triangle';
        osc2Type = 'square';
        osc2Ratio = 2;
        cutoffStart = 3400;
        cutoffEnd = 1500;
        attack = 0.004;
        gate = 0.74;
        break;
    }

    const noteDur = Math.max(0.045, durSec * gate);
    filter.frequency.setValueAtTime(cutoffStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, cutoffEnd), now + noteDur);

    out.gain.setValueAtTime(0.0008, now);
    out.gain.linearRampToValueAtTime(peakGain, now + attack);
    out.gain.setValueAtTime(peakGain * 0.78, now + Math.min(noteDur * 0.65, attack + 0.08));
    out.gain.exponentialRampToValueAtTime(0.0008, now + noteDur);

    filter.connect(out);
    out.connect(this.bgmMasterGain);
    if (sendDelay && this.delayNode) {
      out.connect(this.delayNode);
    }

    const osc1 = ctx.createOscillator();
    osc1.type = osc1Type;
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(filter);
    osc1.start(now);
    osc1.stop(now + noteDur + 0.025);

    if (osc2Type) {
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = osc2Type;
      osc2.frequency.setValueAtTime(freq * osc2Ratio, now);
      osc2.detune.setValueAtTime(detune, now);
      g2.gain.setValueAtTime(osc2Ratio === 2 ? 0.28 : 0.65, now);
      osc2.connect(g2);
      g2.connect(filter);
      osc2.start(now);
      osc2.stop(now + noteDur + 0.025);
    }
  }

  /** Synthesize distinct bass instruments */
  private playBassNote(
    ctx: AudioContext,
    patch: BassPatch,
    midi: number,
    durSec: number,
    peakGain: number,
    now: number
  ) {
    if (!this.bgmMasterGain) return;
    const freq = midiToHz(midi);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = 'lowpass';

    let gate = 0.85;
    switch (patch) {
      case 'gb-tri':
        osc.type = 'triangle';
        filter.frequency.setValueAtTime(850, now);
        gate = 0.82;
        break;
      case 'outrun-saw16':
        osc.type = 'sawtooth';
        filter.frequency.setValueAtTime(1100, now);
        filter.frequency.exponentialRampToValueAtTime(340, now + durSec * 0.8);
        gate = 0.78;
        break;
      case 'fm-slap':
        osc.type = 'sawtooth';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(360, now + Math.min(0.12, durSec));
        gate = 0.74;
        break;
      case 'stride-bass':
        osc.type = 'triangle';
        filter.frequency.setValueAtTime(720, now);
        gate = 0.7;
        break;
      case 'rock-bass':
        osc.type = 'sawtooth';
        filter.frequency.setValueAtTime(920, now);
        filter.frequency.exponentialRampToValueAtTime(420, now + durSec * 0.85);
        gate = 0.84;
        break;
      case 'warm-upright':
        osc.type = 'triangle';
        filter.frequency.setValueAtTime(580, now);
        gate = 0.88;
        break;
    }

    const noteDur = Math.max(0.05, durSec * gate);
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + noteDur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmMasterGain);
    osc.start(now);
    osc.stop(now + noteDur + 0.02);
  }

  /** Crisp, light synthesized drums per kit */
  private triggerDrum(ctx: AudioContext, kit: DrumKit, code: string, drumGain: number, now: number) {
    if (!this.bgmMasterGain || code === '.') return;

    const doKick = code === 'K' || code === 'X';
    const doSnare = code === 'S' || code === 'B';
    const doHat = code === 'H' || code === 'X' || code === 'B';
    const doOpenHat = code === 'O';

    if (doKick) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const startHz = kit === 'synthwave' || kit === 'march-rock' ? 145 : 120;
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.095);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(drumGain * 0.85, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(g);
      g.connect(this.bgmMasterGain);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    if (doSnare) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(kit === 'gb-8bit' ? 2400 : 1750, now);
      bp.Q.setValueAtTime(0.9, now);
      const g = ctx.createGain();
      const dur = kit === 'swing-brush' ? 0.09 : 0.11;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(drumGain * (kit === 'swing-brush' ? 0.35 : 0.55), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.bgmMasterGain);
      src.start(now);
      src.stop(now + dur + 0.01);
    }

    if (doHat || doOpenHat) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, now);
      const g = ctx.createGain();
      const dur = doOpenHat ? 0.095 : 0.028;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(drumGain * (doOpenHat ? 0.28 : 0.18), now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.bgmMasterGain);
      src.start(now);
      src.stop(now + dur + 0.01);
    }
  }

  /** Step forward by one 16th-note with real swing timing */
  private scheduleNextStep() {
    if (!this.bgmEnabled || this.muted || this.bgmDucked || this.customAudioActive) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const song = SONGS[this.bgmTheme] ?? SONGS['cyber-neon'];
    this.ensureBgmBus(this.ctx);

    const step = this.bgmStep % song.length;
    this.bgmStep = (this.bgmStep + 1) % song.length;

    const base16Sec = 60 / song.bpm / 4;
    const now = this.ctx.currentTime + 0.012;

    const leadEv = song.lead[step % song.lead.length];
    if (leadEv) {
      this.playSynthNote(this.ctx, song.leadPatch, leadEv.midi, leadEv.dur * base16Sec, song.leadGain, now, true);
    }

    const harmEv = song.harmony[step % song.harmony.length];
    if (harmEv) {
      this.playSynthNote(this.ctx, song.harmonyPatch, harmEv.midi, harmEv.dur * base16Sec, song.harmonyGain, now, false);
    }

    const bassEv = song.bass[step % song.bass.length];
    if (bassEv) {
      this.playBassNote(this.ctx, song.bassPatch, bassEv.midi, bassEv.dur * base16Sec, song.bassGain, now);
    }

    const drumChar = song.drums[step % song.drums.length] ?? '.';
    this.triggerDrum(this.ctx, song.drumKit, drumChar, song.drumGain, now);

    // Apply real swing on 8th-note pairs (even 8th longer, odd 8th shorter)
    const isEvenPair = Math.floor(step / 2) % 2 === 0;
    const swingFactor = song.swing > 0 ? (isEvenPair ? 1 + song.swing : 1 - song.swing) : 1;
    const nextMs = Math.max(28, Math.round(base16Sec * 1000 * swingFactor));

    this.bgmTimeout = window.setTimeout(() => {
      this.scheduleNextStep();
    }, nextMs);
  }

  private restartBgmLoop(fadeInMs = 800) {
    const gen = ++this.playGen;
    this.stopSynthTimer();
    if (!this.bgmEnabled || this.muted || this.bootActive || this.bgmDucked) {
      this.stopCustomAudioInternal();
      this.stopSettingsAudio();
      this.midiPlayer.stop();
      return;
    }

    if (this.settingsMusicActive) {
      this.midiPlayer.pause();
      this.startSettingsTrack(gen, fadeInMs);
      return;
    }

    const theme = this.bgmTheme;

    // 1. Theme MIDI Playlist (e.g., DOOM 23-track sequential playlist via OPL3/GM Web Audio player)
    const midiPlaylist = THEME_MIDI_PLAYLISTS[theme];
    if (midiPlaylist && midiPlaylist.length > 0) {
      this.stopCustomAudioInternal();
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.ensureBgmBus(ctx);
        this.updateBgmGain(fadeInMs / 1000);
        if (this.bgmMasterGain) {
          void this.midiPlayer.startPlaylist(ctx, this.bgmMasterGain, midiPlaylist);
          return;
        }
      }
    } else {
      this.midiPlayer.stop();
    }

    // 2. Mapped MP3 track; only fall back to built-in FM synth if MP3 fails to load
    this.tryCustomAudio(theme, gen, fadeInMs).then((usedCustom) => {
      if (usedCustom || gen !== this.playGen) return;
      if (!this.bgmEnabled || this.muted || this.bootActive || this.settingsMusicActive || this.bgmTimeout !== null) return;
      if (!this.ctx) return;
      const song = SONGS[this.bgmTheme] ?? SONGS['cyber-neon'];
      this.ensureBgmBus(this.ctx);
      this.applySongDelay(song);
      this.scheduleNextStep();
    });
  }

  private async startSettingsTrack(gen: number, fadeInMs = 650) {
    if (typeof window === 'undefined') return;
    if (gen !== this.playGen || !this.settingsMusicActive || !this.bgmEnabled || this.muted || this.bootActive) return;

    if (this.settingsAudio) {
      if (this.settingsAudio.paused) {
        this.settingsAudio.volume = 0;
        this.settingsAudio.play().catch(() => {});
      }
      this.fadeAudio(this.settingsAudio, this.targetAudioVolume(), fadeInMs);
      return;
    }

    const audio = new Audio(SETTINGS_AUDIO_TRACK);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    this.attachMediaGain(audio, SETTINGS_AUDIO_TRACK);
    this.settingsAudio = audio;
    try {
      await audio.play();
      if (gen !== this.playGen || this.settingsAudio !== audio || !this.settingsMusicActive || !this.bgmEnabled || this.muted) {
        audio.pause();
        audio.currentTime = 0;
        audio.src = '';
        return;
      }
      this.fadeAudio(audio, this.targetAudioVolume(), fadeInMs);
    } catch {
      if (this.settingsAudio === audio) {
        this.settingsAudio = null;
      }
    }
  }

  /** Suppress BGM during boot animations; fade in smoothly right after boot finishes */
  public setBootActive(active: boolean) {
    if (this.bootActive === active) return;
    this.bootActive = active;
    if (active) {
      this.playGen++;
      this.stopSynthTimer();
      this.stopCustomAudioInternal();
      this.stopSettingsAudio();
      this.midiPlayer.stop();
    } else if (this.bgmEnabled && !this.muted && !this.bgmDucked) {
      this.ensureContext(true);
      this.restartBgmLoop(1400); // Smooth 1.4s fade-in after boot finishes
    }
  }

  /** Pause frontend track & play Motoracer_Modern_Laps in SpinCade Settings; resume exact position on close */
  public setSettingsMusicActive(active: boolean) {
    if (this.settingsMusicActive === active) return;
    this.settingsMusicActive = active;

    if (!this.bgmEnabled || this.muted || this.bootActive) {
      if (!active) this.stopSettingsAudio();
      return;
    }

    const gen = ++this.playGen;
    this.stopSynthTimer();

    if (active) {
      // Pause frontend track (MP3 or MIDI) preserving exact timestamp
      this.midiPlayer.pause();
      if (this.customAudio) {
        const prev = this.customAudio;
        this.fadeAudio(prev, 0, 220, () => {
          if (this.settingsMusicActive) {
            prev.pause();
          }
        });
      }
      this.startSettingsTrack(gen, 650);
    } else {
      // Fade out & stop Settings track, then resume frontend track from exact paused timestamp
      this.stopSettingsAudio();
      if (THEME_MIDI_PLAYLISTS[this.bgmTheme]?.length) {
        const ctx = this.ensureContext(true);
        if (ctx) {
          this.ensureBgmBus(ctx);
          this.updateBgmGain(0.5);
          if (this.bgmMasterGain) {
            if (this.midiPlayer.isActive()) {
              this.midiPlayer.resume(ctx, this.bgmMasterGain);
            } else {
              void this.midiPlayer.startPlaylist(ctx, this.bgmMasterGain, THEME_MIDI_PLAYLISTS[this.bgmTheme]!);
            }
          }
        }
      } else {
        this.tryCustomAudio(this.bgmTheme, gen, 750);
      }
    }
  }

  public unlockAudio() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.ensureBgmBus(ctx);
    this.updateBgmGain(0.25);
    if (this.bootActive) return;
    if (this.bgmEnabled && !this.muted && !this.bgmDucked) {
      if (this.settingsMusicActive && (!this.settingsAudio || this.settingsAudio.paused)) {
        this.restartBgmLoop(700);
      } else if (
        !this.settingsMusicActive &&
        !this.midiPlayer.isActive() &&
        (!this.customAudio || this.customAudio.paused) &&
        this.bgmTimeout === null
      ) {
        this.restartBgmLoop(1200);
      }
    }
  }

  public setMuted(muted: boolean) {
    if (this.muted === muted) return;
    this.muted = muted;
    this.updateBgmGain(0.15);
    if (muted) {
      this.stopSynthTimer();
      this.stopCustomAudio();
      this.stopSettingsAudio();
      this.midiPlayer.stop();
    } else if (this.bgmEnabled && !this.bootActive) {
      this.ensureContext(true);
      this.restartBgmLoop(600);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public setBgmEnabled(enabled: boolean) {
    const isCurrentlyRunning =
      this.bgmTimeout !== null ||
      this.midiPlayer.isActive() ||
      (this.customAudio !== null && !this.customAudio.paused) ||
      (this.settingsAudio !== null && !this.settingsAudio.paused);
    if (this.bgmEnabled === enabled && (enabled ? isCurrentlyRunning || this.bootActive : !isCurrentlyRunning)) {
      return;
    }
    this.bgmEnabled = enabled;
    if (enabled && !this.muted && !this.bootActive) {
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.ensureBgmBus(ctx);
        this.updateBgmGain(0.25);
        this.restartBgmLoop(900);
      }
    } else if (!enabled) {
      this.updateBgmGain(0.18);
      this.stopSynthTimer();
      this.stopCustomAudio();
      this.stopSettingsAudio();
      this.midiPlayer.stop();
    }
  }

  public setBgmVolume(volume01: number) {
    this.bgmVolume = Math.max(0, Math.min(1, volume01));
    this.updateBgmGain(0.12);
  }

  public setBgmTheme(theme: ThemeId) {
    if (this.bgmTheme === theme) return;
    if (this.crossfadeTimer !== null) {
      window.clearTimeout(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }

    // If inside Settings, just update target theme (new track will start when Settings closes)
    if (this.settingsMusicActive) {
      this.bgmTheme = theme;
      this.bgmStep = 0;
      this.stopCustomAudioInternal();
      this.midiPlayer.stop();
      return;
    }

    const wasPlaying = this.bgmEnabled && !this.muted && !this.bgmDucked && !this.bootActive;
    if (!wasPlaying) {
      this.bgmTheme = theme;
      this.bgmStep = 0;
      return;
    }

    this.updateBgmGain(0.18, 0.0001);
    this.stopSynthTimer();
    this.midiPlayer.stop();

    this.crossfadeTimer = window.setTimeout(() => {
      this.crossfadeTimer = null;
      this.bgmTheme = theme;
      this.bgmStep = 0;
      this.stopCustomAudioInternal();
      if (this.ctx) {
        const nextSong = SONGS[theme] ?? SONGS['cyber-neon'];
        this.ensureBgmBus(this.ctx);
        this.applySongDelay(nextSong);
      }
      this.restartBgmLoop(650);
    }, 180);
  }

  public setBgmDucked(ducked: boolean) {
    if (this.bgmDucked === ducked) return;
    this.bgmDucked = ducked;
    this.updateBgmGain(ducked ? 0.3 : 0.45);
    if (ducked) {
      this.stopSynthTimer();
    } else if (this.bgmEnabled && !this.muted && !this.customAudioActive) {
      this.restartBgmLoop();
    }
  }

  /** Smoothly duck BGM to 5% (~260ms) during MP4 video previews, and restore to 100% (~420ms) when stopped. */
  public setVideoDucking(active: boolean): void {
    if (this.videoDucking === active) return;
    this.videoDucking = active;
    this.updateBgmGain(active ? 0.26 : 0.42);
  }

  public fadeOutBgm(duration = 0.25) {
    // Accept either seconds (0.35) or milliseconds (450) safely
    const sec = duration > 10 ? duration / 1000 : duration;
    const ms = Math.min(350, Math.max(80, Math.round(sec * 1000)));
    this.bgmDucked = true;
    this.stopSynthTimer();
    this.stopSettingsAudio();
    this.midiPlayer.pause();
    if (this.customAudio) {
      const el = this.customAudio;
      this.fadeAudio(el, 0, ms, () => {
        if (this.bgmDucked) {
          el.pause();
        }
      });
    }
    this.updateBgmGain(sec);
  }

  public fadeInBgm(duration = 0.6) {
    const sec = duration > 10 ? duration / 1000 : duration;
    const ms = Math.min(1200, Math.max(250, Math.round(sec * 1000)));
    this.bgmDucked = false;
    if (this.bgmEnabled && !this.muted && !this.bootActive) {
      if (this.midiPlayer.isActive() && THEME_MIDI_PLAYLISTS[this.bgmTheme]?.length) {
        const ctx = this.ensureContext(true);
        if (ctx) {
          this.ensureBgmBus(ctx);
          if (this.bgmMasterGain) this.midiPlayer.resume(ctx, this.bgmMasterGain);
        }
      } else if (this.customAudio && this.customAudioActive) {
        if (this.customAudio.paused) {
          this.customAudio.volume = 0;
          this.customAudio.play().catch(() => {});
        }
        this.fadeAudio(this.customAudio, this.targetAudioVolume(), ms);
      } else if (this.bgmTimeout === null) {
        this.restartBgmLoop(ms);
      }
    }
    this.updateBgmGain(sec);
  }

  /* ===================== UI & ARCADE SFX ===================== */

  public playSelect() {
    this.playConfirm();
  }

  public playCarouselMove() {
    this.playCarouselSwipe();
  }

  public playMotorRotate(durationSec = 1.7) {
    this.playMotorRamp(durationSec);
  }

  public playSpinnerTick(velocity = 1) {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 680 + Math.min(velocity * 110, 620);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.022);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  }

  public playCarouselSwipe() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playConfirm() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.035);
      gain.gain.setValueAtTime(0.08, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.18);
    });
  }

  public playBack() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 293.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.07, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.13);
    });
  }

  public playMotorRamp(durationSec = 1.7) {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(280, now + durationSec * 0.45);
    osc.frequency.linearRampToValueAtTime(280, now + durationSec * 0.65);
    osc.frequency.linearRampToValueAtTime(105, now + durationSec);
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.linearRampToValueAtTime(140, now + durationSec * 0.5);
    sub.frequency.linearRampToValueAtTime(52, now + durationSec);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(460, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.25);
    gain.gain.setValueAtTime(0.055, now + durationSec - 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    sub.start(now);
    osc.stop(now + durationSec + 0.05);
    sub.stop(now + durationSec + 0.05);
  }

  public playMotorLock() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.09, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.24);
    });
  }

  public playCrtIgnition() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1800, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.26);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(90, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.2);
    thumpGain.gain.setValueAtTime(0.15, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.24);
  }

  public playThemeSwitch() {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.028);
      gain.gain.setValueAtTime(0.05, now + i * 0.028);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.028 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.028);
      osc.stop(now + i * 0.028 + 0.15);
    });
  }

  public playBootChime() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const trigger = () => {
      if (this.muted || !this.sfxEnabled || ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.04;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.35);
      master.gain.setValueAtTime(0.22, now + 1.45);
      master.gain.exponentialRampToValueAtTime(0.0008, now + 2.95);
      master.connect(ctx.destination);

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(340, now);
      padFilter.frequency.exponentialRampToValueAtTime(2600, now + 0.95);
      padFilter.frequency.exponentialRampToValueAtTime(920, now + 2.8);
      padFilter.Q.setValueAtTime(1.8, now);
      padFilter.connect(master);

      [130.81, 196.0, 246.94, 293.66, 329.63].forEach((freq, idx) => {
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        oscA.type = idx === 0 ? 'triangle' : 'sawtooth';
        oscB.type = 'sine';
        oscA.frequency.setValueAtTime(freq, now);
        oscB.frequency.setValueAtTime(freq * 1.004, now);
        voiceGain.gain.setValueAtTime(0.001, now);
        voiceGain.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.12, now + 0.28 + idx * 0.05);
        voiceGain.gain.exponentialRampToValueAtTime(0.001, now + 2.85);
        oscA.connect(voiceGain);
        oscB.connect(voiceGain);
        voiceGain.connect(padFilter);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 2.95);
        oscB.stop(now + 2.95);
      });

      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
        const start = now + 0.22 + i * 0.095;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.frequency.setValueAtTime(freq * 2, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.11, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, start + 1.15);
        osc.connect(g);
        overtone.connect(g);
        g.connect(master);
        osc.start(start);
        overtone.start(start);
        osc.stop(start + 1.2);
        overtone.stop(start + 1.2);
      });
    };

    if (ctx.state === 'running') {
      trigger();
    } else {
      ctx.resume().then(() => { if (ctx.state === 'running') trigger(); }).catch(() => {});
    }
  }

  public playBootReveal() {
    if (this.muted || !this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [392.0, 587.33, 783.99, 1174.66].forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }
}

export const soundEngine = new SoundEngine();
