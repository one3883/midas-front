// 마을 곡: Whiteveil Streets (PeriTune). 2026-12-27 사용자가 고른 곡으로 바꿨다. 끝과 처음이 이어지는 반복용 판이라 처음부터 반복한다.
// CC BY 4.0이라 출처를 꼭 보여야 한다: https://peritune.com/blog/2025/11/12/whiteveil_streets/
import townUrl from '../../../art/audio/whiteveil-streets-loop.mp3';
import threatUrl from '../../../art/audio/main-theme-loop.mp3';
import battleUrl from '../../../art/audio/main-theme-battle-loop.mp3';

// 전투 곡 둘은 음원 끝에 곡 앞쪽의 맞는 박자를 겹쳐 두었다. 겹친 부분 다음부터 반복한다.
// volume = 곡마다의 크기 0~1. 마을·위협 곡은 처음(0.44·0.33)보다 30% 낮췄고 전투 곡은 처음 그대로다 (2026-12-31 사용자 결정).
const TRACKS = {
  town: { url: townUrl, loopStart: 0, volume: 0.31 },
  battle: { url: battleUrl, loopStart: 3.66, volume: 0.33 },
  threat: { url: threatUrl, loopStart: 6.10, volume: 0.23 },
};
/** 메뉴에 보이는 마을 곡 출처 (ui/panels.ts drawMenu). 곡을 바꾸면 함께 고친다 */
export const MUSIC_CREDIT = '음악: Whiteveil Streets · PeriTune · CC BY 4.0';
export type MusicTrack = keyof typeof TRACKS;
const FADE_SECONDS = 0.25;

/** 0.1초짜리 무음 WAV (8kHz·8비트·모노). iOS 무음 스위치 우회용 */
function silentWavUrl(): string {
  const samples = 800;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + samples, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, 'data'); view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

let silentSwitchHandled = false;
/**
 * iPhone은 옆면 무음 스위치를 켜 두면 Web Audio 소리를 통째로 끈다(<audio> 태그는 그대로 난다).
 * Safari 17 이상은 audioSession을 '재생'으로 바꾸면 되고, 그 전 판은 무음 <audio>를 함께 틀어 재생 모드로 바꾼다.
 * 사용자 입력 안에서 불러야 한다.
 */
function allowWithSilentSwitch() {
  if (silentSwitchHandled) return;
  silentSwitchHandled = true;
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) {
    try { session.type = 'playback'; } catch { /* 지원하지 않으면 그대로 둔다 */ }
    return;
  }
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!iOS) return;
  const tag = new Audio(silentWavUrl());
  tag.loop = true;
  tag.setAttribute('playsinline', '');
  void tag.play().catch(() => { silentSwitchHandled = false; }); // 막히면 다음 입력 때 다시
}

/** 첫 실제 입력부터 배경음악을 재생하고 상황이 바뀌면 곡을 교체한다. 곡이 null인 동안에는 시작하지 않는다(미리 읽어 두기만 한다). */
export function setupBackgroundMusic(currentTrack: () => MusicTrack | null) {
  let context: AudioContext | undefined;
  let active: { track: MusicTrack; source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let timer: number | undefined;
  let disposed = false;
  const buffers: Partial<Record<MusicTrack, AudioBuffer>> = {};
  // iOS Safari는 touchend를 사용자 입력으로 가장 확실하게 인정한다
  const inputs = ['touchend', 'pointerup', 'click', 'keydown'] as const;

  function sync() {
    if (!context || context.state !== 'running' || disposed) return;
    const requested = currentTrack();
    if (!requested) return;
    const track = buffers[requested] ? requested : 'town';
    const buffer = buffers[track];
    if (!buffer || active?.track === track) return;

    const at = context.currentTime;
    const fadedAt = at + FADE_SECONDS;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(TRACKS[track].volume, fadedAt);
    gain.connect(context.destination);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loopStart = TRACKS[track].loopStart;
    source.loopEnd = buffer.duration;
    source.loop = true;
    source.connect(gain);
    source.onended = () => gain.disconnect();
    source.start(at);
    if (active) {
      const previous = active.gain.gain;
      previous.cancelScheduledValues(at);
      previous.setValueAtTime(previous.value, at);
      previous.linearRampToValueAtTime(0, fadedAt);
      active.source.stop(fadedAt);
    }
    active = { track, source, gain };
  }

  async function load(ctx: AudioContext, track: MusicTrack) {
    const response = await fetch(TRACKS[track].url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    buffers[track] = await ctx.decodeAudioData(await response.arrayBuffer());
    sync();
  }

  function removeInputs() {
    for (const event of inputs) window.removeEventListener(event, start, true);
  }

  /** 지금 곡을 먼저, 나머지는 하나씩 디코딩한다. 휴대폰에서 세 곡을 한꺼번에 풀면 메모리가 모자랄 수 있다 */
  async function loadAll(ctx: AudioContext) {
    const first = currentTrack() ?? 'town';
    const order = [first, ...(Object.keys(TRACKS) as MusicTrack[]).filter((t) => t !== first)];
    for (const track of order) {
      try {
        await load(ctx, track);
      } catch (error: unknown) {
        if (!disposed) console.warn('[midas music]', error);
      }
      if (disposed) return;
    }
  }

  // 입력 때마다 불린다. 휴대폰은 앱을 바꾸거나 전화가 오면 소리를 멈추므로(suspended·interrupted),
  // 처음 한 번만이 아니라 멈춰 있을 때마다 다시 깨운다.
  async function start() {
    if (disposed) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      allowWithSilentSwitch();
      const ctx = context ??= new Ctor();
      if (ctx.state !== 'running') await ctx.resume();
      if (disposed || ctx.state !== 'running' || timer !== undefined) return;
      void loadAll(ctx);
      timer = window.setInterval(sync, 150);
    } catch {
      // 브라우저가 아직 소리를 허용하지 않으면 다음 실제 입력을 기다린다.
    }
  }

  // 다른 앱에 갔다가 돌아오면 바로 다시 깨워 본다 (막히면 다음 입력 때 깨운다)
  const onVisible = () => {
    if (document.visibilityState === 'visible' && context && context.state !== 'running') void start();
  };

  for (const event of inputs) window.addEventListener(event, start, true);
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    disposed = true;
    removeInputs();
    document.removeEventListener('visibilitychange', onVisible);
    window.clearInterval(timer);
    if (context) void context.close().catch(() => {});
  };
}
