// Synthesized sound effects via the Web Audio API -- no binary audio assets,
// consistent with this project having no art/asset pipeline at all. Every
// sound is a short oscillator/noise burst shaped by a gain envelope.

let ctx: AudioContext | null = null;
let muted = false;

// Browsers require a user gesture before audio can play; call this from the
// first click in the app (the join form submit in main.ts).
export function unlockAudio(): void {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

function envelope(gain: GainNode, now: number, peak: number, attack: number, release: number): void {
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, now + attack + release);
}

function tone(freqFrom: number, freqTo: number, type: OscillatorType, duration: number, peak = 0.2): void {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + duration);
  envelope(gain, now, peak, Math.min(0.02, duration * 0.2), duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

// short filtered burst of white noise -- used for hit/miss "thuds"
function noiseBurst(duration: number, peak: number, filterFreq: number): void {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  const bufferSize = Math.ceil(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  envelope(gain, now, peak, 0.005, duration);

  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
  source.stop(now + duration + 0.05);
}

export function playCastSuccess(): void {
  tone(440, 660, "triangle", 0.16, 0.16);
}

export function playCastFailure(): void {
  tone(260, 120, "square", 0.22, 0.12);
}

export function playProjectile(): void {
  tone(900, 300, "sawtooth", 0.18, 0.1);
}

export function playImpact(hit: boolean): void {
  if (hit) noiseBurst(0.15, 0.25, 1400);
  else tone(300, 260, "sine", 0.12, 0.06);
}

export function playGameOver(won: boolean): void {
  if (won) {
    tone(440, 440, "triangle", 0.12, 0.2);
    setTimeout(() => tone(660, 660, "triangle", 0.18, 0.2), 130);
  } else {
    tone(300, 140, "sawtooth", 0.4, 0.15);
  }
}
