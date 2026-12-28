// 그날그날의 판단에 쓰는 값. 같은 판에서는 늘 같고, 새 게임마다 다르다 (2026-12-28 사용자 결정).
//
// 사람(이름·성격·재질·관계)은 어느 판이나 같다. 같은 사람이 같은 날 무엇을 하는지는 판마다 갈린다.
// 여기 쓰는 것   오늘 나갈지, 찾아갈지, 때릴지, 사과할지, 소문을 부풀릴지처럼 날마다 새로 정하는 일
// 쓰지 않는 것   좋아하는 꽃·비밀·겉모습처럼 늘 같아야 하는 것, 대사 고르기, 그림. 이것들은 그대로 random.ts hash01이다
import { hash01 } from './random';
import { G } from './state';

/** 판 번호가 없는 옛 저장에서는 hash01과 같은 값이다 */
export function lot01(a: number, b: number, c: number): number {
  const base = hash01(a, b, c);
  if (G.gameSeed === undefined) return base;
  // hash01은 이어지는 날짜에 규칙적으로 움직인다. 번호를 더하기만 하면 판끼리 같은 무늬가 되므로 한 번 더 섞는다 (murmur3 마무리)
  let h = Math.floor(base * 4294967296) ^ Math.imul(G.gameSeed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
