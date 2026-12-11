import musicUrl from '../../../art/audio/sunlit-town-square.mp3';

/** 브라우저의 첫 실제 입력에서 마을 배경음악을 시작한다. */
export function setupBackgroundMusic() {
  let music: HTMLAudioElement | undefined;
  let starting = false;
  const inputs = ['pointerup', 'click', 'keydown'] as const;

  function start() {
    if (starting) return;
    if (!music) {
      music = new Audio(musicUrl);
      music.loop = true;
      music.volume = 0.55;
    }
    starting = true;
    void music.play().then(() => {
      for (const event of inputs) window.removeEventListener(event, start, true);
    }, () => {
      // 아직 소리를 허용하지 않은 브라우저에서는 다음 입력 때 다시 시도한다.
      starting = false;
    });
  }

  for (const event of inputs) window.addEventListener(event, start, true);
}
