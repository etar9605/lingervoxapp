"""sound.py SECONDS BORN OUT.wav : wind, a soft chord and bells, all worked out; the bells ring when the star is born."""
import sys, wave, numpy as np
D, B, R = float(sys.argv[1]), float(sys.argv[2]), 48000; n = int(D * R); t = np.arange(n) / R; r = np.random.default_rng(3); out = np.zeros((2, n))
def ease(a, b): x = np.clip((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def band(lo, hi):
    s = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / R); s *= np.exp(-(np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / np.log(hi / lo) * 2) ** 2); x = np.fft.irfft(s, n); return x / np.abs(x).max()
fly = 0.35 + 0.65 * np.exp(-((t - 1.0) / 0.9) ** 2)
for c in (0, 1):
    out[c] += band(200, 900) * 0.20 * fly + band(1500, 5000) * 0.03 * fly
    for k, (f, v) in enumerate([(146.83, 1), (220, .8), (293.66, .6), (369.99, .5), (440, .35), (554.37, .25)]):
        out[c] += v * 0.055 * np.sin(2 * np.pi * f * (1 + (c - .5) * .003) * t + k + .6 * np.sin(2 * np.pi * .23 * t + k)) * ease(0.2 + k * .25, 2.5 + k * .3)
    out[c] += band(3000, 9000) * 0.10 * ease(B - 1.6, B) * (1 - ease(B, B + .25))
def bell(at, f, v, pan):
    x = t - at; on = x > 0; s = sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-np.maximum(x, 0) * d) for m, a, d in [(1, 1, 2.2), (2.01, .5, 3.4), (3.0, .22, 5), (5.4, .12, 9)]) * on * np.clip(x / .004, 0, 1) * v
    for c, g in ((0, 1 - pan), (1, pan)): out[c] += s * g; e = int(.19 * R) + c * 2000; out[c][e:] += s[:-e] * g * .3; out[c][2 * e:] += s[:-2 * e] * g * .12
for i, f in enumerate([587.33, 880, 1108.73, 1479.98, 1760, 2217.46]): bell(B + i * .085, f, .16 * .9 ** i, .3 + .4 * (i % 2))
for i in range(12): bell(1.6 + i * .2 + r.uniform(0, .08), r.choice([1174.66, 1479.98, 1760, 2217.46, 2960]), .022, r.uniform(.1, .9))
bell(B, 146.83, .30, .5); out *= ease(0, .25) * (1 - ease(D - .7, D)); out = np.tanh(out * 1.5); out *= .85 / np.abs(out).max()
with wave.open(sys.argv[3], "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((out.T * 32767).astype("<i2").tobytes())
