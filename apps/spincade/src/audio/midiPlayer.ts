import { Sequencer, WorkletSynthesizer } from 'spessasynth_lib';

const WORKLET_URL = '/audio/spessasynth_processor.min.js';
const SOUNDFONT_URL = '/music/soundfonts/TimGM6mb.sf2';

/**
 * SpinCade Real SoundFont2 (.sf2) MIDI Playlist Player powered by SpessaSynth (AudioWorklet).
 * Plays Standard MIDI Files with authentic General MIDI / GS / XG instruments (TimGM6mb.sf2),
 * full Pitch Bend, CC7/CC11, Pan, Reverb, Chorus & GM Drums, automatically advancing to the
 * next track in the playlist when each track ends.
 */
export class MidiPlaylistPlayer {
  private playlist: string[] = [];
  private trackIndex = 0;

  private midiCache = new Map<string, ArrayBuffer>();
  private sf2Cache: ArrayBuffer | null = null;

  private ctx: AudioContext | null = null;
  private outputNode: AudioNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private workletLoadedCtx: WeakSet<AudioContext> = new WeakSet();
  private synth: WorkletSynthesizer | null = null;
  private sequencer: Sequencer | null = null;
  private initPromise: Promise<boolean> | null = null;

  private playing = false;
  private paused = false;
  private playGen = 0;

  public onTrackChange?: (trackName: string, index: number, total: number) => void;

  public isActive(): boolean {
    return this.playing;
  }

  public getCurrentTrackName(): string {
    const url = this.playlist[this.trackIndex];
    if (!url) return '';
    const base = decodeURIComponent(url.split('/').pop() || '');
    return base.replace(/\.mid$/i, '');
  }

  private async ensureEngine(ctx: AudioContext, outputNode: AudioNode): Promise<boolean> {
    // Re-use initialized engine on the same AudioContext
    if (this.synth && this.sequencer && this.limiter && this.ctx === ctx) {
      if (this.outputNode !== outputNode) {
        try {
          if (this.outputNode) this.limiter.disconnect(this.outputNode);
        } catch {
          // ignore disconnect errors
        }
        this.limiter.connect(outputNode);
        this.outputNode = outputNode;
      }
      return true;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        if (!ctx.audioWorklet) return false;

        if (!this.workletLoadedCtx.has(ctx)) {
          await ctx.audioWorklet.addModule(WORKLET_URL);
          this.workletLoadedCtx.add(ctx);
        }

        if (!this.sf2Cache) {
          const sf2Res = await fetch(SOUNDFONT_URL);
          if (!sf2Res.ok) return false;
          this.sf2Cache = await sf2Res.arrayBuffer();
        }

        // Makeup gain + transparent soft limiter so SoundFont MIDI loudness matches normalized MP3s without clipping
        const boost = ctx.createGain();
        boost.gain.setValueAtTime(4.2, ctx.currentTime);

        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-3.0, ctx.currentTime);
        limiter.knee.setValueAtTime(6, ctx.currentTime);
        limiter.ratio.setValueAtTime(8, ctx.currentTime);
        limiter.attack.setValueAtTime(0.003, ctx.currentTime);
        limiter.release.setValueAtTime(0.12, ctx.currentTime);

        boost.connect(limiter);
        limiter.connect(outputNode);

        const synth = new WorkletSynthesizer(ctx);
        synth.connect(boost);
        await synth.isReady;
        await synth.soundBankManager.addSoundBank(this.sf2Cache.slice(0), 'main');

        const seq = new Sequencer(synth);
        seq.loopCount = 0;
        seq.autoNextSong = false;
        seq.eventHandler.addEvent('songEnded', 'spincade-playlist-next', () => {
          if (!this.playing || this.paused) return;
          const gen = this.playGen;
          this.trackIndex = (this.trackIndex + 1) % Math.max(1, this.playlist.length);
          void this.loadAndPlayCurrent(gen);
        });

        this.ctx = ctx;
        this.outputNode = outputNode;
        this.limiter = limiter;
        this.synth = synth;
        this.sequencer = seq;
        return true;
      } catch (err) {
        console.warn('[SpinCade MIDI] SpessaSynth init failed:', err);
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async startPlaylist(
    ctx: AudioContext,
    outputNode: AudioNode,
    urls: string[],
    startIndex?: number
  ): Promise<boolean> {
    if (!urls.length) return false;

    const gen = ++this.playGen;
    const isDifferentPlaylist =
      this.playlist.length !== urls.length || this.playlist[0] !== urls[0];
    this.playlist = urls;
    if (typeof startIndex === 'number') {
      this.trackIndex = ((startIndex % urls.length) + urls.length) % urls.length;
    } else if (isDifferentPlaylist || this.trackIndex >= urls.length) {
      this.trackIndex = 0;
    }

    this.playing = true;
    this.paused = false;

    const ok = await this.ensureEngine(ctx, outputNode);
    if (!ok || !this.playing || gen !== this.playGen) return false;

    return this.loadAndPlayCurrent(gen);
  }

  public pause(): void {
    if (!this.playing || this.paused) return;
    this.paused = true;
    try {
      this.sequencer?.pause();
      this.synth?.stopAll(false);
    } catch {
      // ignore
    }
  }

  public resume(ctx: AudioContext, outputNode: AudioNode): void {
    if (!this.playing || !this.paused) return;
    this.paused = false;
    void this.ensureEngine(ctx, outputNode).then((ok) => {
      if (!ok || !this.playing || this.paused) return;
      try {
        this.sequencer?.play();
      } catch {
        // ignore
      }
    });
  }

  public stop(): void {
    this.playGen++;
    this.playing = false;
    this.paused = false;
    try {
      this.sequencer?.pause();
      this.synth?.stopAll(true);
    } catch {
      // ignore
    }
  }

  private async loadAndPlayCurrent(gen: number): Promise<boolean> {
    if (!this.playing || this.paused || gen !== this.playGen || !this.sequencer || !this.synth) {
      return false;
    }
    const url = this.playlist[this.trackIndex];
    if (!url) return false;

    let buf = this.midiCache.get(url);
    if (!buf) {
      try {
        const res = await fetch(url);
        if (!res.ok) return false;
        buf = await res.arrayBuffer();
        this.midiCache.set(url, buf);
      } catch {
        return false;
      }
    }

    if (!this.playing || this.paused || gen !== this.playGen || !this.sequencer || !this.synth) {
      return false;
    }

    const fileName = this.getCurrentTrackName();
    this.synth.stopAll(true);
    this.sequencer.loopCount = 0;
    this.sequencer.autoNextSong = false;
    this.sequencer.loadNewSongList([{ binary: buf.slice(0), fileName }]);
    this.sequencer.play();
    this.onTrackChange?.(fileName, this.trackIndex, this.playlist.length);
    return true;
  }
}
