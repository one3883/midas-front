// 시험판의 타격음. 소리 파일 없이 그 자리에서 만든다.
let ctx: AudioContext | null = null;
/** 첫 누름에서 부른다 (브라우저는 누르기 전에 소리를 막는다) */
export function wakeSound() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}
function tone(freq: number, to: number, sec: number, vol: number, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + sec);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + sec);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + sec);
}
function noise(sec: number, vol: number, cut: number) {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * sec), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = buf;
  f.type = 'lowpass';
  f.frequency.value = cut;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination);
  s.start();
}
export const SOUND = {
  hit: () => { noise(0.16, 0.5, 1800); tone(150, 45, 0.2, 0.5); },
  crit: () => { noise(0.35, 0.8, 3200); tone(190, 30, 0.45, 0.8); },
  miss: () => noise(0.18, 0.12, 5000),
  heal: () => tone(420, 840, 0.35, 0.12),
  door: () => { tone(70, 38, 0.9, 0.7); noise(0.6, 0.25, 400); },
  death: () => { tone(110, 28, 1.1, 0.7, 'triangle'); noise(0.5, 0.4, 700); },
  bad: () => tone(233, 110, 0.8, 0.12, 'sawtooth'),
  good: () => tone(330, 660, 0.7, 0.16, 'triangle'),
};
