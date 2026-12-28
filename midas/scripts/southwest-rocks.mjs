// south.mjs가 계절별 바탕을 구울 때만 사용한다. 좌표는 16px 칸, put은 원본 픽셀 단위다.
export function rockPainter({ wall, run, grassy, mk, F, put }) {
  // 같은 높이의 짧은 벽만 잇는다. 계단이나 굴이 닿은 열은 원래 끝 조각을 둔다.
  function ledge(x, y) {
    if (!wall(x, y)) return;
    const { t, b, top, low } = run(x, y);
    if (b !== t + 1 || top <= low) return;
    for (let j = t - 1; j <= b; j++) if (/[sK<>]/.test(mk[j]?.[x])) return;
    return { t, b, top, low };
  }

  function bend(x, y) {
    const cur = ledge(x, y);
    if (!cur) return;
    const { t, b, top, low } = cur;
    const offset = (d) => {
      const next = ledge(x + d, t) ?? ledge(x + d, b) ?? ledge(x + d, t - 1) ?? ledge(x + d, b + 1);
      return next && next.top === top && next.low === low ? next.t - t : 0;
    };
    const left = offset(-1), right = offset(1);
    if (left || right) return { t, b, left, right };
  }

  function slope(x, y) {
    const shape = bend(x, y);
    if (!shape) return false;
    const { t, b, left, right } = shape;
    if (y !== t) return true;
    // 양쪽 경계 높이를 이웃과 반씩 나눠 갖는다. 가파른 곳은 한 픽셀 단위로 잇는다.
    const cap = grassy(x, t - 1) ? 3 : 10, foot = grassy(x, b + 1) ? 6 : 12;
    for (let i = 0; i < 16; i++) {
      const pos = Math.abs(right - left) > 1 ? i + 0.5 : (i | 1);
      const dy = Math.round(8 * left + (right - left) * pos / 2);
      const sx = (19 + (x & 1)) * 16 + i, dx = x * 16 + i;
      // 아래 땅의 풀이 경사 윗면으로 비치지 않게 같은 재질로 받친다.
      for (let j = 0; j < dy; j += 4) put(F, sx, cap * 16, 1, Math.min(4, dy - j), dx, t * 16 + j);
      put(F, sx, cap * 16, 1, 16, dx, t * 16 + dy);
      put(F, sx, foot * 16, 1, 16, dx, b * 16 + dy);
    }
    return true;
  }

  function cave(x, y) {
    // 굴 위에 벽이 없는 낮은 턱에서는 흙 가장자리를 먼저 놓고 그 아래부터 아치를 잇는다.
    const shallow = !wall(x, y - 1);
    const exposed = !wall(x + 2, y);
    for (let i = 0; i < 48; i++) {
      const dx = (x - 1) * 16 + i, dy = (y - 1) * 16;
      const edge = Math.min(i, 47 - i);
      const inset = Math.max(0, 9 - edge) + (i % 5 < 2 ? 1 : 0);
      const sx = 23 * 16 + i;
      // 바깥으로 드러난 오른쪽 모서리와 양쪽 밑돌은 원래 절벽의 윤곽을 살린다.
      if (exposed && i >= 44) continue;
      if (shallow) {
        const cap = grassy(x, y - 1) ? 3 : 10;
        put(F, 19 * 16 + dx % 32, cap * 16, 1, 13, dx, dy);
      }
      const start = shallow ? 12 + Math.floor(inset / 2) : 2 + inset;
      const shift = shallow ? 9 : 0;
      put(F, sx, 16 + start - shift, 1, 32 - start, dx, dy + start);
      const trim = Math.max(0, 7 - edge);
      put(F, sx, 48, 1, 16 - trim, dx, dy + 32);
    }
  }
  function slopedTop(x, y) {
    if (bend(x, y + 1)?.t === y + 1) return true;
    const next = bend(x, y + 2);
    return next && (next.left === -2 || next.right === -2);
  }
  return { slope, cave, slopedTop };
}
