"""Synthesize an upbeat winter-synth music bed for the Snow Surprise concept reel.

Usage: python build_audio.py <duration_seconds> <out.wav> [transition_times...]
"""
import sys
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env_ar(t, dur, a=0.02, r=0.08):
    """Simple attack/release envelope over an array of times."""
    e = np.ones_like(t)
    e = np.minimum(e, t / max(a, 1e-4))
    e = np.minimum(e, np.maximum(0.0, (dur - t) / max(r, 1e-4)))
    return np.clip(e, 0.0, 1.0)


def add(buf, start, sig, gain=1.0, pan=0.0):
    """Mix mono `sig` into stereo `buf` at sample `start` with constant-power pan."""
    if start >= buf.shape[1]:
        return
    end = min(buf.shape[1], start + len(sig))
    sig = sig[: end - start]
    if len(sig) == 0:
        return
    th = (pan + 1) * np.pi / 4
    buf[0, start:end] += sig * gain * np.cos(th)
    buf[1, start:end] += sig * gain * np.sin(th)


def bell(freq, dur=1.1, bright=1.0):
    t = np.arange(int(dur * SR)) / SR
    mod = bright * 1.8 * np.exp(-t / 0.16) * np.sin(2 * np.pi * 3.5 * freq * t)
    s = np.sin(2 * np.pi * freq * t + mod) * np.exp(-t / 0.32)
    s += 0.22 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t / 0.18)
    return s * env_ar(t, dur, 0.004, 0.12)


def pluck(freq, dur=0.5):
    t = np.arange(int(dur * SR)) / SR
    s = (
        np.sin(2 * np.pi * freq * t)
        + 0.35 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t / 0.08)
        + 0.14 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t / 0.05)
    ) * np.exp(-t / 0.17)
    return s * env_ar(t, dur, 0.006, 0.06)


def pad_chord(notes, dur):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for i, n in enumerate(notes):
        f = midi(n)
        for det in (-0.16, 0.16):
            ff = f * 2 ** (det / 1200)
            ph = rng.uniform(0, 2 * np.pi)
            for k in range(1, 7):
                s += (1.0 / k**1.9) * np.sin(2 * np.pi * ff * k * t + ph * k)
    s /= max(1, len(notes))
    e = np.minimum(1.0, t / 0.35) * np.minimum(1.0, (dur - t) / 0.5)
    return s * np.clip(e, 0, 1)


def bass(freq, dur=0.42):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t / 0.12)
    s += 0.12 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t / 0.07)
    return s * np.exp(-t / 0.28) * env_ar(t, dur, 0.008, 0.05)


def kick(dur=0.28):
    t = np.arange(int(dur * SR)) / SR
    f = 46 + 95 * np.exp(-t / 0.028)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.1) * env_ar(t, dur, 0.002, 0.05)


def clap(dur=0.22):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # cheap highpass
    x = np.diff(x, prepend=0.0)
    env = (np.exp(-t / 0.045) + 0.5 * np.exp(-((t - 0.012) ** 2) / 2e-5)) * env_ar(t, dur, 0.002, 0.05)
    s = x * env * 0.5 + 0.25 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05)
    return s


def shaker(dur=0.09):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.diff(np.diff(x, prepend=0.0), prepend=0.0)  # crude highpass
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / 0.028)
    return x * env * 0.35


def whoosh(dur=0.55):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # time-varying one-pole lowpass coefficient
    fc = 500 + 4500 * np.sin(np.pi * t / dur) ** 2
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.zeros(n)
    acc = 0.0
    for i in range(n):
        acc = a[i] * acc + (1 - a[i]) * x[i]
        y[i] = acc
    y = y - np.concatenate([[0], y[:-1]]) * a  # rough highpass to remove rumble
    env = np.sin(np.pi * t / dur) ** 2
    return y * env


def reverb_tail(buf, mix=0.16):
    """Cheap stereo reverb: 4 feedback-free comb delays + lowpass."""
    out = buf.copy()
    delays = [(0.0297, 0.5), (0.0371, 0.42), (0.0411, 0.36), (0.0437, 0.3)]
    wet = np.zeros_like(buf)
    for d, g in delays:
        n = int(d * SR)
        for ch in (0, 1):
            y = np.zeros(buf.shape[1])
            # single-tap echoes at increasing delay with decaying gain
            for k in range(1, 6):
                sh = n * k
                if sh >= buf.shape[1]:
                    break
                y[sh:] += buf[ch, :-sh] * (g**k)
            wet[ch] += y
    wet /= len(delays)
    # soften the wet signal with a small moving average
    k = 8
    cs = np.cumsum(np.concatenate([np.zeros((2, k)), wet], axis=1), axis=1)
    wet = (cs[:, k:] - cs[:, :-k]) / k
    return out + mix * wet[:, : buf.shape[1]]


def build(duration, transitions):
    beat = 60.0 / 110.0
    bar = 4 * beat
    n_bars = int(np.ceil(duration / bar))
    total = int(round(duration * SR))
    mix = np.zeros((2, total))

    # D major: I - V - vi - IV
    prog = [
        dict(pad=[50, 54, 57, 62, 66], bass=38, arp=[74, 78, 81, 86, 81, 78, 86, 90], lead=[81, 86, 83, 78]),
        dict(pad=[45, 52, 57, 61, 64], bass=45, arp=[73, 76, 81, 85, 81, 76, 85, 88], lead=[76, 81, 78, 73]),
        dict(pad=[47, 54, 59, 62, 66], bass=35, arp=[71, 74, 78, 83, 78, 74, 83, 86], lead=[78, 83, 81, 74]),
        dict(pad=[43, 50, 55, 59, 62], bass=43, arp=[71, 74, 79, 83, 79, 74, 83, 86], lead=[79, 83, 81, 74]),
    ]

    k = kick()
    cl = clap()
    sh = shaker()
    wh = whoosh()

    for b in range(n_bars):
        t0 = b * bar
        if t0 >= duration:
            break
        ch = prog[b % 4]
        intro = b < 2
        outro = b >= n_bars - 2
        half = b % 2 == 1

        # ---- pad (whole bar) ------------------------------------------------
        pad = pad_chord(ch["pad"], bar + 0.35)
        add(mix, int(t0 * SR), pad, gain=0.075 if not intro else 0.09, pan=-0.12)

        # ---- bass -----------------------------------------------------------
        if not intro:
            if outro:
                add(mix, int(t0 * SR), bass(midi(ch["bass"]), 0.9), gain=0.2, pan=0.0)
            else:
                for off, g in ((0.0, 0.24), (1.5, 0.12), (2.0, 0.2), (3.5, 0.11)):
                    add(mix, int((t0 + off * beat) * SR), bass(midi(ch["bass"] + (12 if off in (1.5, 3.5) else 0))), gain=g)
        else:
            add(mix, int(t0 * SR), bass(midi(ch["bass"] + 12), 0.8), gain=0.1)

        # ---- bell arpeggio (8th notes) --------------------------------------
        for i, n in enumerate(ch["arp"]):
            tt = t0 + i * beat / 2
            g = 0.15 if not intro else 0.13
            if outro:
                g *= 0.85
            if i in (2, 5) and not intro and not outro:
                g *= 0.72
            add(mix, int(tt * SR), bell(midi(n), 0.95, 1.0 if i % 2 == 0 else 0.75),
                gain=g, pan=0.32 if i % 2 == 0 else -0.32)

        # ---- lead motif (every other bar) ----------------------------------
        if not intro and not outro and half:
            for i, n in enumerate(ch["lead"]):
                tt = t0 + (i * 2 + 0.5) * beat
                add(mix, int(tt * SR), pluck(midi(n), 0.6), gain=0.085, pan=0.06)

        # ---- drums -----------------------------------------------------------
        if not intro:
            if outro:
                add(mix, int(t0 * SR), k, gain=0.3)
            else:
                for off, g in ((0.0, 0.36), (1.5, 0.14), (2.0, 0.3), (2.75, 0.12)):
                    add(mix, int((t0 + off * beat) * SR), k, gain=g)
                for off in (1.0, 3.0):
                    add(mix, int((t0 + off * beat) * SR), cl, gain=0.17, pan=0.05)
                for i in range(8):
                    off = i * beat / 2
                    add(mix, int((t0 + off) * SR), sh,
                        gain=0.11 if i % 2 == 0 else 0.17, pan=0.25 if i % 2 == 0 else -0.25)
        else:
            for i in range(4):
                add(mix, int((t0 + i * beat + beat / 2) * SR), sh, gain=0.07, pan=-0.2 if i % 2 else 0.2)

    # ---- transition whooshes + soft bell ping at each slide boundary -------
    for i, tt in enumerate(transitions):
        add(mix, int((tt - 0.12) * SR), wh, gain=0.085, pan=0.35 if i % 2 == 0 else -0.35)
        ping = bell(midi(93 if i % 2 == 0 else 90), 0.7, 0.7)
        add(mix, int((tt + 0.05) * SR), ping, gain=0.055, pan=-0.25 if i % 2 == 0 else 0.25)

    # ---- global fades -------------------------------------------------------
    t = np.arange(total) / SR
    fade = np.minimum(1.0, t / 0.4) * np.minimum(1.0, np.maximum(0.0, (duration - t) / 3.2)) ** 1.3
    mix *= fade

    # gentle glue: soft saturation then peak normalize
    mix = np.tanh(mix * 1.15) / 1.15
    peak = np.max(np.abs(mix))
    mix = mix / max(peak, 1e-9) * 0.89
    return mix


def main():
    duration = float(sys.argv[1])
    out_path = sys.argv[2]
    transitions = [float(x) for x in sys.argv[3:]]
    mix = build(duration, transitions)
    pcm = np.int16(np.clip(mix.T, -1, 1) * 32767)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"audio: {out_path}  {duration:.2f}s  peak={np.max(np.abs(mix)):.3f}  rms={np.sqrt(np.mean(mix**2)):.3f}")


if __name__ == "__main__":
    main()
