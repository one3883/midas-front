// 길 찾기: 갈림길 팻말 읽기, 광장 안내판, 마을 사람에게 길 묻기.
// 지도와 함께 쓰는 길잡이다. 팻말·안내판·사람 말로 어느 길로 가야 하는지 알려 준다.
// 방향·거리 계산은 rules/wayfinding.ts.

import type { Npc } from '../core/types';
import { houses } from '../map/map';
import { P } from '../player/player';
import { family } from '../units/people';
import {
  LANDMARKS, SIGN_DEST, type Landmark, type Signpost, directionsTo, distanceLevel, readSignpost,
} from '../rules/wayfinding';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { openTownMap } from '../ui/townMap';
import { villageBriefingText } from './briefing';
import { HORSE_PRICE } from './horses';
import { readHoursSign } from './shops';

const SPOKEN = ['바로 저기야', '조금만 가면 돼', '꽤 걸어야 해', '한참 가야 해'];
const OUTSIDERS = ['연방 관리', '무역주 상인'];

/** 팻말이나 안내판 앞에서 [말 걸기] */
export function readSign(s: Signpost) {
  if (s.kind === 'hours') {
    readHoursSign(s); // 가게 영업시간 팻말 (village/shops.ts)
    return;
  }
  if (s.kind === 'stable') {
    say('말 우리 팻말', `「말 팝니다」\n한 마리에 ${HORSE_PRICE}닢. 살 사람은 중앙 여관 주인을 찾으시오.\n(말을 타면 훨씬 빠르게 이동할 수 있음!)`);
    return;
  }
  if (s.kind === 'board') {
    choose('광장 안내판이다. 마을 지도가 그려져 있고, 붉은 점 곁에 “지금 여기”라고 적혀 있다.', [
      { label: '지도를 들여다본다', fn: () => openTownMap({ here: [s.x, s.y] }) },
      { label: '요즘 마을 돌아가는 일을 묻는다', fn: () => say('광장 안내판', villageBriefingText('board')) },
      { label: '그만 본다', fn: () => {} },
    ], '광장 안내판');
    return;
  }
  const lines = readSignpost(s);
  if (!lines.length) {
    say('길 팻말', '글자가 닳아 읽을 수 없다.');
    return;
  }
  say('길 팻말', '갈래마다 칼로 새긴 글자가 있다.\n' + lines.map((l) => `${l.arrow} ${l.dir}: ${l.names.join(', ')}`).join('\n'));
}

/** 물어볼 수 있는 곳: 팻말에 적힌 큰 자리부터, 나머지는 가나다순. 지금 사는 집은 묻지 않는다 */
function askable(): Landmark[] {
  const mine = P.home?.name;
  const big = SIGN_DEST.map((n) => LANDMARKS.find((l) => l.name === n)).filter((l): l is Landmark => !!l);
  const rest = LANDMARKS.filter((l) => !SIGN_DEST.includes(l.name) && l.name !== mine).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return [...big, ...rest];
}
/** 지도 데이터의 '주인공 집'은 플레이어 쪽에선 우리 집, 마을 사람 입에선 너희 집이다 */
const HERO_HOME = '주인공 집';
// 6장부터 부모가 성 안 서쪽 부모님 집으로 옮겨 가면 '주인공 집'에는 주인공만 산다 (prologue/ch6.ts moveParentsOut)
const askLabel = (l: Landmark) => (l.name === HERO_HOME ? (family(houses[5]).length ? '우리 집 (부모님 집)' : '우리 집') : l.name);
const spoken = (l: Landmark) => (l.name === HERO_HOME ? '너희 집' : l.name);

/** 마을 사람에게 길을 묻는다. 인연이 깊을수록 자세히 알려 준다 */
export function askWay(n: Npc) {
  choose('“어디를 찾는데?”', [
    ...askable().map((l) => ({ label: askLabel(l), fn: () => answerWay(n, l) })),
    { label: '됐다', fn: () => {} },
  ], n);
}

function answerWay(n: Npc, dest: Landmark) {
  const line = wayLine(n, dest);
  log(`${n.name}: “${line}”`);
  say(n, `“${line}”`);
}

function wayLine(n: Npc, dest: Landmark): string {
  const bond = n.bond || 0;
  if (n.home?.visitor || OUTSIDERS.includes(n.job)) return '나도 이 마을 사람이 아니라서 잘 몰라.';
  if (bond < 0) return '내가 왜 너한테 길을 알려 줘야 하지.';
  const d = directionsTo([n.x, n.y], dest);
  if (!d) return `${spoken(dest)}? 거기로 가는 길은 없을걸.`;
  if (d.steps < 6) return `${spoken(dest)}? 바로 여기잖아.`;
  const far = SPOKEN[distanceLevel(d.steps)];
  if (bond < 10) return `${spoken(dest)}? ${d.dir}쪽이야. ${far}.`;
  const where = d.district ? `${d.district}에 있어` : `${d.dir}쪽에 있어`;
  if (bond < 30) return `${spoken(dest)}? ${where}. 여기서 ${d.dir}쪽이고, ${far}.`;
  const via = d.via ? `${d.via} 앞을 지나서 ` : '';
  const end = d.beside ? `${d.beside} 곁이야` : '거기 있어';
  return `${spoken(dest)}? 여기서 ${d.firstDir}쪽 길로 나가. ${via}${toward(d.district ?? d.dir + '쪽')} 가면 ${end}. ${far}.`;
}

/** '으로/로': 받침이 없거나 ㄹ 받침이면 '로' */
function toward(w: string): string {
  const c = w.charCodeAt(w.length - 1);
  const batchim = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0;
  return w + (batchim === 0 || batchim === 8 ? '로' : '으로');
}
