import townUrl from '../../../art/audio/sunlit-town-square.mp3';
import threatUrl from '../../../art/audio/main-theme-loop.mp3';
import battleUrl from '../../../art/audio/main-theme-battle-loop.mp3';

// 음원 끝에는 곡 앞쪽의 맞는 박자를 겹쳐 두었다. 겹친 부분 다음부터 반복한다.
const TRACKS = {
  town: { url: townUrl, loopStart: 6.82 },
  battle: { url: battleUrl, loopStart: 3.66 },
  threat: { url: threatUrl, loopStart: 6.10 },
};
export type MusicTrack = keyof typeof TRACKS;
const FADE_SECONDS = 0.25;

/** 첫 실제 입력부터 배경음악을 재생하고 상황이 바뀌면 곡을 교체한다. */
export function setupBackgroundMusic(currentTrack: () => MusicTrack, volume = 0.44) {
  let context: AudioContext | undefined;
  let active: { track: MusicTrack; source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let timer: number | undefined;
  let disposed = false;
  const buffers: Partial<Record<MusicTrack, AudioBuffer>> = {};
  const inputs = ['pointerup', 'click', 'keydown'] as const;

  function sync() {
    if (!context || context.state !== 'running' || disposed) return;
    const requested = currentTrack();
    const track = buffers[requested] ? requested : 'town';
    const buffer = buffers[track];
    if (!buffer || active?.track === track) return;

    const at = context.currentTime;
    const fadedAt = at + FADE_SECONDS;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, fadedAt);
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

  async function start() {
    if (disposed || timer !== undefined || !window.AudioContext) return;
    try {
      const ctx = context ??= new AudioContext();
      await ctx.resume();
      if (disposed || timer !== undefined || ctx.state !== 'running') return;
      removeInputs();
      for (const track of Object.keys(TRACKS) as MusicTrack[]) {
        void load(ctx, track).catch((error: unknown) => {
          if (!disposed) console.warn('[midas music]', error);
        });
      }
      timer = window.setInterval(sync, 150);
    } catch {
      // 브라우저가 아직 소리를 허용하지 않으면 다음 실제 입력을 기다린다.
    }
  }

  for (const event of inputs) window.addEventListener(event, start, true);

  return () => {
    disposed = true;
    removeInputs();
    window.clearInterval(timer);
    if (context) void context.close().catch(() => {});
  };
}
