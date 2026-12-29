// 재질마다 몸으로 무엇을 할 수 있는지. 설명만 있고 싸움이나 돈 규칙은 두지 않는다.
// 글은 data/lore/materials.json에 있다. 재질을 더하려면 거기 한 줄, 그림은 art/materials/<art>.webp.

import book from '../../../data/lore/materials.json';

export interface MaterialLore {
  art: string; // 그림 파일 이름
  borrowed?: true; // 제 그림이 없어 비슷한 재질의 그림을 빌려 쓴다
  kind: string; // 계열
  line: string; // 한 줄
  trained?: string; // 2단계를 익힌 사람의 한 줄 (없으면 line)
  cost?: string; // 대가·약점
  light?: number[]; // 몸을 바꿀 때 나는 빛 (없으면 units/people.ts MAT_COLOR)
  more?: string[][]; // [제목, 글] 자세한 설명
}
const LORE = book as Readonly<Record<string, MaterialLore>>;

/** 계열마다 연방이 보는 눈 (docs/worldbuilding.md 2장 재질 계열) */
const KIND_VIEW: Readonly<Record<string, string>> = {
  '귀금속·보석': '몸 자체가 재산이다. 금광인으로 등록되어 연방의 보호를 받는다.',
  전쟁: '기사 후보로 꼽힌다.',
  '광물·토석': '아무도 관심을 두지 않는다. 심판이 끝나면 평범한 시민으로 알아서 산다.',
  '유체·기체': '쓰임새에 따라 대우가 갈린다.',
  생체: '흔하고 종류가 많다. 쓰임새에 따라 대우가 갈린다.',
};

/** 재질 이름에서 뒤의 괄호(단계·등록 표시)를 뗀다: '전기 (2단계)' → '전기' */
export const plainMat = (mat: string) => mat.replace(/ \(.*$/, '');

const PRECIOUS = new Set(['금', '은', '백금', '보석', '루비', '진주']);
/** 귀금속 재질인가 (연방이 금광인으로 등록해 거두는 재질). 이름을 통째로 견준다: '소금'은 귀금속이 아니다 */
export const isPrecious = (mat: string | undefined): boolean => !!mat && PRECIOUS.has(plainMat(mat));

const untried = (mat: string | null | undefined) => !mat || mat.startsWith('아직');
export const materialLore = (mat: string | null | undefined): MaterialLore | undefined => (untried(mat) ? undefined : LORE[plainMat(mat!)]);

/** 이 재질로 할 수 있는 일. 아직 심판을 받지 않았거나 무엇인지 모르는 재질도 그렇게 적는다 */
export function materialPower(mat: string | null | undefined): string {
  if (untried(mat)) return '아직 몸을 바꿔 본 적이 없다';
  const lore = materialLore(mat);
  return (mat!.includes('2단계') ? lore?.trained : undefined) ?? lore?.line ?? '바뀌기는 하는데 무엇인지 아무도 모른다';
}

/** [재질] 탭의 글. 자세한 설명이 없는 재질은 계열과 사회의 평가만 적는다 */
export function materialLines(mat: string | null | undefined): string[] {
  const lore = materialLore(mat);
  const out = [`${materialPower(mat)}.`];
  if (!lore) return out;
  if (lore.cost) out.push(`[대가·약점] ${lore.cost}.`);
  out.push(`[계열] ${lore.kind}`);
  const more = lore.more ?? [];
  for (const [head, body] of more) out.push(`[${head}] ${body}`);
  if (!more.length) out.push(`[사회의 평가] ${KIND_VIEW[lore.kind]}`);
  return out;
}
