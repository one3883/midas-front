// 효과음. 산 소리 파일 묶음(표 ui/sfxFiles.ts, 묶기 npm run sfx)을 틀고, 묶음을 못 받았으면 그 자리에서 만든 소리로 대신한다. 버튼과 창 소리는 만든 소리가 기계음처럼 들려서, 묶음이 없으면 아예 내지 않는다.
// Node(npm test, simulate.mjs) 환경에서는 아무 동작도 하지 않으며 난수(core/random)를 건드리지 않는다.
import { SFX_FILES, SFX_PACK, type SfxFile, type SfxFileId } from './sfxFiles';

/** 그 자리에서 만드는 소리 (묶음을 못 받았을 때) */
type SynthId =
  | 'coin'
  | 'step'
  | 'hoe'
  | 'water'
  | 'harvest'
  | 'door'
  | 'hit_blunt'
  | 'hit_slash'
  | 'bow'
  | 'hurt'
  | 'transform'
  | 'twist_roar'
  | 'relic_use';
export type SfxId = SynthId | SfxFileId;

/** 묶음이 없을 때 대신 낼 소리. 적지 않은 것은 같은 이름이거나(위 목록) 소리를 내지 않는다 */
const STAND_IN: Partial<Record<SfxId, SynthId>> = {
  step_grass: 'step', step_dirt: 'step', step_stone: 'step', step_wood: 'step', step_water: 'step',
  seed: 'harvest', sickle: 'harvest', cow: 'harvest', sheep: 'harvest', tree_fall: 'harvest', stone_break: 'harvest',
  cast_ice: 'transform', cast_bolt: 'transform', cast_earth: 'transform', cast_burst: 'transform',
  buy: 'coin', blade: 'hit_slash', arm_roar: 'twist_roar',
  chop: 'hit_blunt', mine: 'hit_slash', anvil: 'hit_slash',
  hit_metal: 'hit_slash', hit_claw: 'hit_slash', hit_bite: 'hit_blunt', hit_heavy: 'hit_blunt', block: 'hit_blunt',
  ice: 'hit_slash', bolt: 'hit_slash', poison: 'water', death: 'hurt', dread: 'hurt', bad: 'hurt', heal: 'relic_use', good: 'relic_use',
  giant: 'twist_roar', twisted: 'twist_roar',
};

const MUTE_KEY = 'midas_sfx_mute';
let ac: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
try {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

const lastPlayed: Record<string, number> = {};
/** 같은 소리가 겹치지 않게 두는 틈 (ms). 발소리는 바닥이 달라도 한 박자를 함께 쓴다:
 * 한 칸을 0.17초에 걸으므로 칸마다 내면 1초에 여섯 번 울린다. 두세 칸에 한 번만 내어 걷는 박자로 만든다 */
export const sfxBeat = (id: SfxId): { key: string; gap: number } =>
  id.startsWith('step') ? { key: 'step', gap: 320 } : { key: id, gap: id === 'click' ? 40 : 50 };

export const isSfxMuted = () => muted;

export function toggleSfx(): boolean {
  muted = !muted;
  try {
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch { /* ignore */ }
  if (!muted) playSfx('click');
  return muted;
}

// 브라우저는 사람이 화면을 한 번 누르거나 키를 치기 전에는 소리를 못 내게 막는다.
// 그 전에 AudioContext를 만들면 콘솔에 경고가 줄줄이 쌓이므로, 첫 입력(unlockSfx) 전에는 만들지 않는다.
let unlocked = false;
function userActivated(): boolean {
  if (unlocked) return true;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua?.hasBeenActive === true;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined' || !userActivated()) return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ac) ac = new Ctor();
  if (ac.state !== 'running') void ac.resume().catch(() => {}); // iOS는 전화·앱 전환 뒤 'interrupted'가 된다
  return ac;
}

export function unlockSfx() {
  unlocked = true;
  const ctx = getCtx();
  if (ctx) void loadPack(ctx);
}

const sounds: Partial<Record<SfxId, AudioBuffer[]>> = {};
let packAsked = false;
/** 묶음을 한 번만 받아 푼다. 못 받으면 만든 소리로 남는다 */
async function loadPack(ctx: AudioContext) {
  if (packAsked) return;
  packAsked = true;
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'assets/minifantasy/' + SFX_PACK);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.arrayBuffer();
    const { index, at } = readPack(data);
    for (const [id, parts] of Object.entries(index)) {
      sounds[id as SfxId] = await Promise.all(parts.map(([from, len]) => ctx.decodeAudioData(data.slice(at + from, at + from + len))));
    }
  } catch (error: unknown) {
    console.warn('[midas sfx] 소리 묶음을 받지 못해 만든 소리로 낸다', error);
  }
}
/** 묶음 머리글: 이름마다 [시작, 길이]. 시작은 at부터 센다 (쓰는 곳 scripts/pack-sfx.mjs) */
export function readPack(data: ArrayBuffer): { index: Record<string, [number, number][]>; at: number } {
  const size = new DataView(data).getUint32(0, true);
  if (size > data.byteLength - 4) throw new Error('소리 묶음이 아니다');
  return { index: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as Record<string, [number, number][]>, at: 4 + size };
}

/** 소리가 난 칸 */
export interface SfxSpot { x: number; y: number }
/** 이 안(칸)에서는 제 크기로 들린다 */
const SFX_CLOSE = 3;
/** 그 밖으로 이만큼(칸) 멀어질 때 크기가 절반이 된다. 큰 소리는 표의 far를 쓴다 */
export const SFX_NEAR = 8;
/** 듣는 자리에서 본 소리의 크기(0~1)와 좌우(-1 왼쪽 ~ 1 오른쪽). 한쪽 귀로만 들리지 않게 좌우는 0.7까지만 벌린다 */
export function sfxPlace(ear: SfxSpot, at: SfxSpot, far = SFX_NEAR): { gain: number; pan: number } {
  const dx = at.x - ear.x, d = Math.hypot(dx, at.y - ear.y);
  return { gain: 1 / (1 + Math.max(0, d - SFX_CLOSE) / far), pan: Math.max(-0.7, Math.min(0.7, dx / 16)) };
}
/** 지금 듣는 자리. 게임이 알려 준다 (ui/input.ts). 모르면 모든 소리를 제 크기로 낸다 */
let earAt: (() => SfxSpot) | null = null;
export const setSfxEar = (where: () => SfxSpot) => { earAt = where; };

/** 만든 소리와 파일 소리가 함께 지나는 길: 자리를 알면 크기와 좌우를 건다 */
function outlet(ctx: AudioContext, id: SfxId, at?: SfxSpot): AudioNode {
  if (!at || !earAt) return ctx.destination;
  const far = id in SFX_FILES ? (SFX_FILES[id as SfxFileId] as SfxFile).far : undefined;
  const { gain, pan } = sfxPlace(earAt(), at, far);
  const g = ctx.createGain();
  g.gain.value = gain;
  if (typeof ctx.createStereoPanner !== 'function') g.connect(ctx.destination);
  else {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(ctx.destination);
  }
  return g;
}

/** 파일 소리를 튼다. 아직 없으면 false. 되풀이해도 같게 들리지 않게 여러 벌 가운데 하나를 고르고 높낮이를 조금 흔든다 */
function playFile(ctx: AudioContext, id: SfxId, at?: SfxSpot): boolean {
  const list = sounds[id];
  if (!list?.length || !(id in SFX_FILES)) return false;
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  // 발소리는 쉬지 않고 되풀이되므로 높낮이를 더 흔든다
  src.playbackRate.value = 1 + (Math.random() - 0.5) * (id.startsWith('step') ? 0.2 : 0.1);
  g.gain.value = SFX_FILES[id as SfxFileId].vol;
  src.connect(g).connect(outlet(ctx, id, at));
  src.onended = () => g.disconnect();
  src.start();
  return true;
}

function getNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function tone(
  ctx: AudioContext,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  gainPeak: number,
  delay = 0,
  filterHz?: number,
) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.012, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  if (filterHz) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterHz, t);
    osc.connect(flt);
    flt.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(
  ctx: AudioContext,
  filterType: BiquadFilterType,
  freq0: number,
  freq1: number,
  dur: number,
  gainPeak: number,
  delay = 0,
  q = 1.2,
) {
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const flt = ctx.createBiquadFilter();
  flt.type = filterType;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(Math.max(40, freq0), t);
  if (freq1 !== freq0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.01, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** 게임 효과음 재생. 주인공이 아닌 것이 낸 소리는 난 자리(at)를 주면 멀수록 작게, 그쪽 귀로 들린다 */
export function playSfx(id: SfxId, at?: SfxSpot) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = performance.now();
  const { key, gap } = sfxBeat(id);
  if (now - (lastPlayed[key] ?? -gap) < gap) return;
  lastPlayed[key] = now;
  if (!playFile(ctx, id, at)) synth(ctx, STAND_IN[id] ?? id);
}

/** 그 자리에서 만드는 소리. 표에 없는 이름이면 소리를 내지 않는다 */
function synth(ctx: AudioContext, id: SfxId) {
  const jit = 1 + (Math.random() - 0.5) * 0.08;

  switch (id) {
    case 'coin':
      tone(ctx, 'sine', 988, 988, 0.06, 0.08, 0);
      tone(ctx, 'sine', 1319, 1319, 0.13, 0.09, 0.055);
      break;
    case 'step':
      noise(ctx, 'bandpass', 360 * jit, 240, 0.055, 0.055, 0, 1.5);
      tone(ctx, 'sine', 95 * jit, 52, 0.05, 0.05);
      break;
    case 'hoe':
      noise(ctx, 'bandpass', 780 * jit, 320, 0.08, 0.09, 0, 1.4);
      tone(ctx, 'triangle', 190 * jit, 72, 0.075, 0.08);
      break;
    case 'water':
      noise(ctx, 'bandpass', 1400, 580, 0.15, 0.075, 0, 2.0);
      tone(ctx, 'sine', 520, 840, 0.06, 0.04, 0.03);
      tone(ctx, 'sine', 640, 980, 0.06, 0.035, 0.07);
      break;
    case 'harvest':
      noise(ctx, 'highpass', 1500, 2600, 0.09, 0.06);
      tone(ctx, 'triangle', 430 * jit, 660, 0.09, 0.065, 0.02, 1800);
      break;
    case 'door':
      tone(ctx, 'triangle', 150, 205, 0.08, 0.075, 0, 650);
      tone(ctx, 'triangle', 180, 125, 0.07, 0.06, 0.065, 650);
      tone(ctx, 'square', 780, 620, 0.025, 0.03, 0.1, 1400);
      break;
    case 'hit_blunt':
      tone(ctx, 'sine', 140 * jit, 42, 0.13, 0.14);
      noise(ctx, 'lowpass', 380, 140, 0.11, 0.1);
      break;
    case 'hit_slash':
      noise(ctx, 'highpass', 1700, 820, 0.085, 0.09);
      tone(ctx, 'sawtooth', 720 * jit, 260, 0.08, 0.07, 0, 1900);
      break;
    case 'bow':
      tone(ctx, 'triangle', 295 * jit, 145, 0.11, 0.09);
      noise(ctx, 'bandpass', 2200, 1050, 0.12, 0.07, 0.01, 1.8);
      break;
    case 'hurt':
      tone(ctx, 'sawtooth', 215 * jit, 74, 0.18, 0.11, 0, 720);
      noise(ctx, 'lowpass', 460, 120, 0.14, 0.085);
      break;
    case 'transform': {
      // 전류가 흐르듯 형광 빛이 발현하며 웅웅거리는 화음
      const t = ctx.currentTime;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(112, t);
      o1.frequency.linearRampToValueAtTime(148, t + 0.36);
      o2.frequency.setValueAtTime(224, t);
      o2.frequency.linearRampToValueAtTime(298, t + 0.36);
      lfo.frequency.value = 16;
      lfoG.gain.value = 0.04;
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(480, t);
      flt.frequency.exponentialRampToValueAtTime(1600, t + 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      lfo.connect(lfoG);
      lfoG.connect(g.gain);
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      lfo.start(t);
      o1.start(t);
      o2.start(t);
      lfo.stop(t + 0.4);
      o1.stop(t + 0.4);
      o2.stop(t + 0.4);
      tone(ctx, 'sine', 660, 990, 0.26, 0.035, 0.06);
      break;
    }
    case 'twist_roar':
      tone(ctx, 'sawtooth', 94, 42, 0.46, 0.14, 0, 520);
      tone(ctx, 'sawtooth', 138, 56, 0.42, 0.09, 0.02, 680);
      noise(ctx, 'bandpass', 520, 170, 0.44, 0.11, 0, 1.6);
      break;
    case 'relic_use':
      tone(ctx, 'sine', 523.25, 659.25, 0.18, 0.075, 0);
      tone(ctx, 'triangle', 783.99, 1046.5, 0.24, 0.075, 0.05, 2400);
      tone(ctx, 'sine', 1046.5, 1318.5, 0.26, 0.05, 0.1);
      break;
  }
}
