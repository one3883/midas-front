// 전투 화면의 글씨: 마을과 같은 갈무리 글꼴 (SIL OFL 1.1).
//
// 갈무리는 점으로 만든 글꼴이라 제 크기의 배수가 아니면 획이 뭉개진다. 무대 높이에 비례하는 글씨 크기를
// 화면의 실제 점(devicePixelRatio)으로 재서, 점이 딱 떨어지는 가장 가까운 크기로 맞춘다.
// battle-dd.css는 크기를 바로 적지 않고 var(--f16)처럼 쓴다 (16 = 무대 높이의 1.6%).
import url11 from 'galmuri/dist/Galmuri11.woff2?url';
import url14 from 'galmuri/dist/Galmuri14.woff2?url';
import url9 from 'galmuri/dist/Galmuri9.woff2?url';

/** 글꼴마다 점이 딱 떨어지는 크기 */
const FACES = [{ name: 'Galmuri9', px: 10, url: url9 }, { name: 'Galmuri11', px: 12, url: url11 }, { name: 'Galmuri14', px: 15, url: url14 }] as const;
/** 무대 높이의 천분율. battle-dd.css가 쓰는 --f<수>는 모두 여기 있어야 한다 */
export const STEPS = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 28, 30, 34, 40, 44, 50, 60, 64, 70, 80, 90];

/** 바라는 크기(실제 점)에 가장 가까운 글꼴과 크기. 커져서 칸을 넘치는 쪽을 더 꺼린다 */
export function snapType(want: number): { name: string; px: number } {
  let best: { name: string; px: number } = FACES[0];
  let cost = Infinity;
  for (const f of FACES) {
    const near = Math.max(1, Math.floor(want / f.px));
    for (const n of [near, near + 1]) {
      const px = f.px * n;
      if (px === 10 && want >= 10) continue; // 10점 한글은 획이 뭉쳐 읽기 어렵다. 더 큰 것이 들어갈 자리면 12점으로 올린다
      const off = Math.log(px / want);
      const c = off > 0 ? off * 1.3 : -off;
      if (c <= cost) { cost = c; best = { name: f.name, px }; } // 같으면 뒤에 있는 더 촘촘한 글꼴
    }
  }
  return best;
}

const loading = new Map<string, Promise<unknown>>();
function load(name: string) {
  const f = FACES.find((x) => x.name === name)!;
  if (!loading.has(name)) {
    const face = new FontFace(name, `url("${f.url}")`);
    document.fonts.add(face);
    // 못 받으면 기기의 글꼴로 보인다. 다음 싸움에서 다시 받는다
    loading.set(name, face.load().catch(() => { document.fonts.delete(face); loading.delete(name); }));
  }
}
/** 첫 싸움에서 글씨가 늦게 뜨지 않게 게임이 열릴 때 받아 둔다 (main.ts) */
export const warmType = () => { for (const f of FACES) load(f.name); };

/** 무대 크기에 맞춰 root에 글씨 크기를 적고, 창 크기가 바뀌면 다시 적는다. 돌려준 함수로 그만둔다 */
export function fitType(root: HTMLElement, stage: HTMLElement): () => void {
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    const set = (key: string, css: number) => {
      const t = snapType(css * dpr);
      load(t.name);
      root.style.setProperty(key, `${t.px / dpr}px ${t.name}, Galmuri11, sans-serif`);
    };
    const high = stage.clientHeight || window.innerHeight;
    for (const n of STEPS) set(`--f${n}`, (high * n) / 1000);
    // 구경 단추와 끝 카드는 무대 밖에 있어 창 너비를 따른다
    const wide = window.innerWidth;
    set('--f-bar', Math.min(22, Math.max(14, wide * 0.013)));
    set('--f-end', Math.min(56, Math.max(22, wide * 0.04)));
  };
  fit();
  const watch = new ResizeObserver(fit);
  watch.observe(stage);
  return () => watch.disconnect();
}
