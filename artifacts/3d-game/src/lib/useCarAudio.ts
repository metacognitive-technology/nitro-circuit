import { useRef } from "react";

export function useCarAudio() {
  const ctxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const osc2Ref = useRef<OscillatorNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const noiseSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const noiseGainRef = useRef<GainNode | null>(null);
  const startedRef = useRef(false);

  function getCtx(): AudioContext {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    if (ctxRef.current.state === "suspended") {
      ctxRef.current.resume();
    }
    return ctxRef.current;
  }

  function start() {
    if (startedRef.current) return;
    startedRef.current = true;

    const ctx = getCtx();

    // ── Master gain ───────────────────────────────────────────────
    masterGainRef.current = ctx.createGain();
    masterGainRef.current.gain.value = 0.12;
    masterGainRef.current.connect(ctx.destination);

    // ── Soft distortion / waveshaper for that engine "growl" ──────
    const shaper = ctx.createWaveShaper();
    const N = 256;
    const curve = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (i * 2) / N - 1;
      curve[i] = (Math.PI + 80) * x / (Math.PI + 80 * Math.abs(x));
    }
    shaper.curve = curve;
    shaper.connect(masterGainRef.current);

    // ── Engine oscillator 1 – base rumble (sawtooth) ───────────────
    oscRef.current = ctx.createOscillator();
    oscRef.current.type = "sawtooth";
    oscRef.current.frequency.value = 75;

    // ── Engine oscillator 2 – 2nd harmonic (square) ───────────────
    osc2Ref.current = ctx.createOscillator();
    osc2Ref.current.type = "square";
    osc2Ref.current.frequency.value = 150;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.35;

    oscRef.current.connect(engGain);
    osc2Ref.current.connect(engGain);
    engGain.connect(shaper);

    oscRef.current.start();
    osc2Ref.current.start();

    // ── White noise source for tire screech ───────────────────────
    const bufLen = ctx.sampleRate * 2; // 2-second looping buffer
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

    noiseSourceRef.current = ctx.createBufferSource();
    noiseSourceRef.current.buffer = buf;
    noiseSourceRef.current.loop = true;

    // Bandpass filter centred at 1.2 kHz makes it sound like rubber
    const bpf = ctx.createBiquadFilter();
    bpf.type = "bandpass";
    bpf.frequency.value = 1200;
    bpf.Q.value = 0.8;

    noiseGainRef.current = ctx.createGain();
    noiseGainRef.current.gain.value = 0;

    noiseSourceRef.current.connect(bpf);
    bpf.connect(noiseGainRef.current);
    noiseGainRef.current.connect(ctx.destination);

    noiseSourceRef.current.start();
  }

  function update(speed: number, maxSpeed: number, braking: boolean, boosting: boolean) {
    const ctx = ctxRef.current;
    if (!ctx || !oscRef.current || !osc2Ref.current) return;
    const t = ctx.currentTime;
    const frac = Math.min(speed / maxSpeed, 1);

    // Engine pitch: 70 Hz idle → 220 Hz at max speed; boost adds +40 Hz
    const baseFreq = 70 + frac * 150 + (boosting ? 40 : 0);
    oscRef.current.frequency.setTargetAtTime(baseFreq, t, 0.08);
    osc2Ref.current.frequency.setTargetAtTime(baseFreq * 2.03, t, 0.08);

    // Engine volume – louder under load
    const vol = 0.08 + frac * 0.22 + (boosting ? 0.06 : 0);
    masterGainRef.current?.gain.setTargetAtTime(vol, t, 0.08);

    // Tire screech – only when braking hard at speed
    const scrVol = braking && speed > maxSpeed * 0.25
      ? Math.min(((speed / maxSpeed) - 0.25) / 0.75, 1) * 0.45
      : 0;
    noiseGainRef.current?.gain.setTargetAtTime(scrVol, t, 0.05);
  }

  function stop() {
    try {
      oscRef.current?.stop();
      osc2Ref.current?.stop();
      noiseSourceRef.current?.stop();
      ctxRef.current?.close();
    } catch (_) { /* already stopped */ }
    ctxRef.current = null;
    startedRef.current = false;
  }

  return { start, update, stop };
}
