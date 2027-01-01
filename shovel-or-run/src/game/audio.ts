/**
 * Procedural WebAudio sound effects for "Shovel or Run!".
 * No audio assets: every crunch, chime and chomp is synthesized on the fly.
 * All calls are safe no-ops when audio is unavailable, muted, or locked.
 */

type ToneOpts = {
    type?: OscillatorType;
    gain?: number;
    delay?: number;
    to?: number;
    attack?: number;
};

type NoiseOpts = {
    gain?: number;
    delay?: number;
    filter?: BiquadFilterType;
    freq?: number;
    to?: number;
    q?: number;
    attack?: number;
};

class SfxEngine {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private noiseBuf: AudioBuffer | null = null;
    private lastCrunch = 0;
    muted = false;

    /** Create/resume the audio context. Call from a user gesture. */
    unlock(): void {
        try {
            if (!this.ctx) {
                const AC: typeof AudioContext | undefined =
                    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
                if (!AC) return;
                this.ctx = new AC();
                this.master = this.ctx.createGain();
                this.master.gain.value = this.muted ? 0 : 0.55;
                this.master.connect(this.ctx.destination);
                const len = Math.floor(this.ctx.sampleRate * 1.0);
                const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                const d = buf.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
                this.noiseBuf = buf;
            }
            if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
        } catch {
            /* audio unavailable */
        }
    }

    setMuted(m: boolean): void {
        this.muted = m;
        try {
            if (this.master && this.ctx) {
                this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02);
            }
        } catch {
            /* ignore */
        }
    }

    private tone(freq: number, dur: number, o: ToneOpts = {}): void {
        const ctx = this.ctx;
        const master = this.master;
        if (!ctx || !master || this.muted || ctx.state !== 'running') return;
        try {
            const t0 = ctx.currentTime + (o.delay ?? 0);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = o.type ?? 'sine';
            osc.frequency.setValueAtTime(Math.max(20, freq), t0);
            if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
            const gain = o.gain ?? 0.15;
            const att = o.attack ?? 0.008;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain, t0 + att);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g);
            g.connect(master);
            osc.start(t0);
            osc.stop(t0 + dur + 0.03);
        } catch {
            /* ignore */
        }
    }

    private noise(dur: number, o: NoiseOpts = {}): void {
        const ctx = this.ctx;
        const master = this.master;
        if (!ctx || !master || this.muted || ctx.state !== 'running' || !this.noiseBuf) return;
        try {
            const t0 = ctx.currentTime + (o.delay ?? 0);
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            src.loop = true;
            const filt = ctx.createBiquadFilter();
            filt.type = o.filter ?? 'bandpass';
            filt.frequency.setValueAtTime(Math.max(40, o.freq ?? 1000), t0);
            if (o.to !== undefined) filt.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
            filt.Q.value = o.q ?? 0.8;
            const g = ctx.createGain();
            const gain = o.gain ?? 0.2;
            const att = o.attack ?? 0.006;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain, t0 + att);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(filt);
            filt.connect(g);
            g.connect(master);
            src.start(t0, Math.random() * 0.5);
            src.stop(t0 + dur + 0.03);
        } catch {
            /* ignore */
        }
    }

    /* ----------------------------- SFX ----------------------------- */

    click(): void {
        this.tone(620, 0.06, { type: 'triangle', gain: 0.1, to: 840 });
    }

    /** Soft snow crunch on each shovel swing; pitch rises a little with combo. */
    crunch(combo = 0): void {
        if (!this.ctx) return;
        const now = performance.now();
        if (now - this.lastCrunch < 55) return;
        this.lastCrunch = now;
        this.noise(0.085, { filter: 'bandpass', freq: 950 + Math.min(combo, 14) * 85, q: 0.9, gain: 0.2 });
        this.noise(0.05, { filter: 'highpass', freq: 2600, gain: 0.07, delay: 0.015 });
        this.tone(135, 0.07, { type: 'sine', gain: 0.1, to: 65 });
    }

    /** Extra bright tick when a snow cell pops clean. */
    pop(combo = 0): void {
        this.tone(360 + Math.min(combo, 12) * 28, 0.05, { type: 'triangle', gain: 0.05, to: 520 });
    }

    comboUp(n: number): void {
        const f = 520 + Math.min(n, 12) * 44;
        this.tone(f, 0.1, { type: 'triangle', gain: 0.09, to: f * 1.3 });
    }

    pickup(): void {
        this.tone(880, 0.09, { type: 'triangle', gain: 0.13, to: 1320 });
        this.tone(1320, 0.14, { type: 'sine', gain: 0.11, delay: 0.07 });
    }

    newItem(): void {
        [784, 988, 1175, 1568].forEach((f, i) => {
            this.tone(f, 0.22, { type: 'triangle', gain: 0.12, delay: i * 0.075 });
            this.tone(f * 2, 0.14, { type: 'sine', gain: 0.05, delay: i * 0.075 });
        });
    }

    drivewayDone(): void {
        [659, 880, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', gain: 0.13, delay: i * 0.075 }));
        this.noise(0.22, { filter: 'highpass', freq: 5200, gain: 0.05, delay: 0.02 });
    }

    wake(): void {
        this.tone(170, 0.32, { type: 'sawtooth', gain: 0.16, to: 70 });
        this.noise(0.3, { filter: 'lowpass', freq: 520, to: 180, gain: 0.18 });
    }

    chomp(): void {
        this.tone(120, 0.13, { type: 'square', gain: 0.16, to: 48 });
        this.noise(0.13, { filter: 'lowpass', freq: 1100, to: 300, gain: 0.26 });
    }

    bonk(): void {
        this.tone(560, 0.13, { type: 'square', gain: 0.12, to: 170 });
        this.tone(840, 0.09, { type: 'triangle', gain: 0.1 });
        this.noise(0.12, { filter: 'bandpass', freq: 2200, gain: 0.14 });
    }

    /** A whole house waking up: long, low and wrong. */
    roar(): void {
        this.tone(95, 1.0, { type: 'sawtooth', gain: 0.24, to: 38, attack: 0.12 });
        this.tone(143, 0.9, { type: 'square', gain: 0.1, to: 52, attack: 0.15 });
        this.noise(1.0, { filter: 'lowpass', freq: 700, to: 120, gain: 0.3, attack: 0.1 });
    }

    /** A goblin having a great time. */
    giggle(): void {
        [740, 880, 740, 990, 830].forEach((f, i) => this.tone(f, 0.07, { type: 'square', gain: 0.07, delay: i * 0.085, to: f * 1.25 }));
    }

    stomp(): void {
        this.tone(88, 0.18, { type: 'sine', gain: 0.3, to: 36 });
        this.noise(0.14, { filter: 'lowpass', freq: 420, to: 140, gain: 0.2 });
    }

    sinkhole(): void {
        this.tone(760, 0.5, { type: 'sine', gain: 0.15, to: 85 });
        this.noise(0.42, { filter: 'bandpass', freq: 1500, to: 260, gain: 0.16 });
    }

    popOut(): void {
        this.tone(220, 0.16, { type: 'sine', gain: 0.13, to: 520 });
    }

    portal(): void {
        this.tone(280, 0.36, { type: 'sine', gain: 0.11, to: 1500 });
        this.tone(420, 0.36, { type: 'triangle', gain: 0.07, to: 1900, delay: 0.03 });
        this.noise(0.34, { filter: 'highpass', freq: 600, to: 4200, gain: 0.07 });
    }

    /** Soft powdery thump when a rolling snowball (or anything soggy) hits you. */
    snowHit(): void {
        this.tone(150, 0.16, { type: 'sine', gain: 0.18, to: 62 });
        this.noise(0.2, { filter: 'lowpass', freq: 900, to: 240, gain: 0.24 });
        this.noise(0.08, { filter: 'highpass', freq: 2400, gain: 0.08, delay: 0.02 });
    }

    honk(): void {
        this.tone(330, 0.16, { type: 'sawtooth', gain: 0.1 });
        this.tone(262, 0.22, { type: 'sawtooth', gain: 0.1, delay: 0.14 });
    }

    complete(): void {
        const notes = [523, 659, 784, 1047, 1319, 1568];
        notes.forEach((f, i) => {
            this.tone(f, 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.105 });
            this.tone(f / 2, 0.3, { type: 'sine', gain: 0.07, delay: i * 0.105 });
        });
        this.noise(0.5, { filter: 'highpass', freq: 6000, gain: 0.05, delay: 0.2 });
    }

    fail(): void {
        [392, 330, 262].forEach((f, i) => this.tone(f, 0.32, { type: 'triangle', gain: 0.13, delay: i * 0.16, to: f * 0.9 }));
    }

    upgrade(): void {
        [660, 880, 1100].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', gain: 0.12, delay: i * 0.07 }));
    }

    tick(): void {
        this.tone(1060, 0.045, { type: 'square', gain: 0.05 });
    }
}

export const sfx = new SfxEngine();
