// 광장의 점술사 (2026-12-28): 외지인으로 정거장 숙소에 묵으며, 낮에는 천막 앞에서 구슬을 들여다본다.
// 자고 먹는 돈은 무역주 상인과 같은 외지인 규칙을 쓴다 (lodging.ts·dishes.ts). 사람은 units/people.ts addFortuneTeller가 만든다.
//
// 귀띔: 주인공이 아직 모르는 요즘 마을 일 하나를, 무슨 일인지와 어느 쪽 일인지만 흐릿하게 말한다. 누구네 일인지는 말하지 않는다.
// 그래서 들은 일로 치지 않고(playerHeard를 건드리지 않는다), 그쪽 사람에게 물어야 진짜 이야기를 듣는다.
// 재질이 '미래가 보이는 수정'이고, 두 눈을 바꿔 본다 (people.ts TELLER_MAT). 보이는 앞날은 주인공이 머지않아 듣게 될 소식이라, 이미 난 일 가운데 아직 모르는 것에서 고른다.
// 앞으로 벌어질 일을 미리 정하거나 맞히지 않는다.
// 상태를 바꾸지 않고 난수도 쓰지 않는다. 같은 날에는 같은 말을 한다.

import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChronicleEntry, Npc } from '../core/types';
import { B, outsideOf } from '../map/map';
import { TELLER_SPOT } from '../map/townProps';
import { P } from '../player/player';
import { privateParticipant } from './secrets';

/** 이만큼 지난 일까지 구슬에 비친다 */
const OMEN_DAYS = 3;
/** 광장 한가운데에서 이보다 가까우면 방향 대신 광장 둘레라고 한다 (칸) */
const NEAR = 16;

export type OmenKind = 'blood' | 'loss' | 'want' | 'mend' | 'other';
const OMEN_OF: Record<string, OmenKind> = {
  death: 'blood', brawl: 'blood', injury: 'blood', twist: 'blood',
  theftLoss: 'loss', breakup: 'loss', feud: 'loss',
  hunger: 'want', noStone: 'want',
  aid: 'mend', repay: 'mend', apology: 'mend',
};
/** {dir} = 어느 쪽 (북쪽·남쪽·동쪽·서쪽·광장 둘레) */
const LINES: Record<OmenKind | 'none', string> = {
  blood: '{dir}에 붉은 그림자가 비친다.',
  loss: '{dir}에 빈손 하나가 비친다.',
  want: '{dir}에 불 꺼진 화로가 비친다.',
  mend: '{dir}에 마주 잡은 손이 비친다.',
  other: '{dir}에 뿌연 안개가 끼어 있다. 무언가 다가온다.',
  none: '오늘은 구슬 속이 맑다. 비치는 것이 없다.',
};

/** 점술사가 제자리에서 구슬을 보고 있나 */
export const tellerReady = (n: Npc) => n.job === '점술사' && n.key === 'fortune' && !n.path.length && n.x === TELLER_SPOT[0] && n.y === TELLER_SPOT[1];
/** 탁자 너머로 말이 닿나: 탁자 바로 앞 세 칸 */
export const tellerReach = (n: Npc, p: { x: number; y: number }) => tellerReady(n) && p.y === n.y + 2 && Math.abs(p.x - n.x) <= 1;

function wayTo(e: ChronicleEntry): string {
  const [x, y] = outsideOf(B[e.houses[0]]), dx = x - TELLER_SPOT[0], dy = y - TELLER_SPOT[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= NEAR) return '광장 둘레';
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? '서쪽' : '동쪽') : dy < 0 ? '북쪽' : '남쪽';
}

/** 구슬에 비칠 만한 일: 주인공이 모르고, 제 집 일이 아니고, 비밀에 얽힌 사람이 없는 것 */
function visible(e: ChronicleEntry): boolean {
  const home = B[e.houses[0]];
  return !e.playerHeard && !e.playerWitnessed && e.kind !== 'scar' && !!home && !home.visitor && home !== P.home && !e.who.some(privateParticipant);
}

/** 오늘의 귀띔 한 줄 */
export function omenLine(d = dayOf()): string {
  const seen = G.chronicle.filter((e) => d - e.day <= OMEN_DAYS && visible(e));
  if (!seen.length) return LINES.none;
  const e = seen[Math.floor(hash01(d, 146, 118) * seen.length)];
  return LINES[OMEN_OF[e.kind] ?? 'other'].replace('{dir}', wayTo(e));
}
