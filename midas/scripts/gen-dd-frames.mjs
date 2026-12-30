// 대열 전투의 먹선 창틀을 그린다: node scripts/gen-dd-frames.mjs → src/game/battle-dd/frames/*.svg
// 손으로 그은 듯 굵기와 자리가 조금씩 흔들리는 선이다. 난수 씨앗이 정해져 있어 다시 돌려도 같은 그림이 나온다. 바깥 그림은 쓰지 않는다.
import { mkdirSync, writeFileSync } from 'node:fs';

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rnd();
const out = new URL('../src/game/battle-dd/frames/', import.meta.url);
mkdirSync(out, { recursive: true });
const save = (name, w, h, body, extra = '') => writeFileSync(new URL(`${name}.svg`, out), `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${extra}>${body}</svg>\n`);
const pts = (list) => list.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ');

/** 선 하나: 두 끝은 가늘고 가운데는 굵기가 바뀐다. sway = 흔들리는 폭 */
function stroke(x1, y1, x2, y2, w, color, sway = 1) {
  const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(4, Math.round(len / 14));
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const up = [], down = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, half = (w / 2) * (i === 0 || i === n ? 0.25 : R(0.6, 1.15)), off = R(-sway, sway);
    const x = x1 + (x2 - x1) * t + nx * off, y = y1 + (y2 - y1) * t + ny * off;
    up.push([x + nx * half, y + ny * half]);
    down.unshift([x - nx * half, y - ny * half]);
  }
  return `<polygon fill="${color}" points="${pts([...up, ...down])}"/>`;
}
/** 네모: 귀퉁이에서 선이 over만큼 삐져나와 엇갈린다 */
const box = (a, b, w, color, over, sway) => stroke(a - over, a, b + over, a, w, color, sway) + stroke(b, a - over, b, b + over, w, color, sway)
  + stroke(b + over, b, a - over, b, w, color, sway) + stroke(a, b + over, a, a - over, w, color, sway);
const four = (b) => `${b}<g transform="translate(240 0) scale(-1 1)">${b}</g><g transform="translate(0 240) scale(1 -1)">${b}</g><g transform="translate(240 240) scale(-1 -1)">${b}</g>`;

const [INK, BONE, FAINT] = ['#050404', '#b7a78a', '#6f6351'];
// 큰 창 (border-image 60)
seed = 11;
const hatch = [0, 1, 2, 3].map((i) => stroke(18 + i * 9, 50 - i * 9, 68 - i * 9, 18 + i * 2, 3, i % 2 ? FAINT : BONE, 0.6)).join('');
save('pane', 240, 240, box(14, 226, 22, INK, 10, 2) + box(14, 226, 7, BONE, 13, 1.4) + box(27, 213, 2.4, FAINT, 4, 0.8) + four(hatch));
// 단추와 칸 (border-image 40), 고른 것
save('cell', 240, 240, box(14, 226, 24, INK, 6, 2) + box(14, 226, 9, '#8b7c64', 9, 1.6));
save('cell-on', 240, 240, box(14, 226, 28, '#3a0805', 6, 2) + box(14, 226, 13, '#e8503c', 11, 2));
// 장면과 창 사이의 찢긴 가장자리
seed = 5;
const torn = [];
for (let x = 0; x <= 1600; x += R(9, 26)) torn.push([x, R(14, 24) - (rnd() < 0.13 ? R(6, 12) : 0)]);
const ticks = Array.from({ length: 70 }, () => { const x = R(0, 1600); return stroke(x, 24, x + R(6, 14), R(8, 18), 2, '#060505', 0.4); }).join('');
save('edge', 1600, 60, `<polygon fill="#060505" points="0,60 0,18 ${pts(torn)} 1600,18 1600,60"/>${stroke(0, 33, 1600, 33, 6, BONE, 1.5)}${stroke(0, 43, 1600, 43, 2, FAINT, 1)}${ticks}`, ' preserveAspectRatio="none"');
