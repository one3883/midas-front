// 가게 드나들기: 영업시간 팻말 읽기, 연 가게에서 손님 맞기, 닫힌 문 앞에서 돌아서기.
// 시간 계산은 rules/shops.ts, 남의 집 무단 침입은 village/federation.ts가 맡는다.
// 가게에 들어오면 여기서 먼저 보고, 가게 손님이면 침입으로 치지 않는다.

import { rpick } from '../core/random';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Building, Npc } from '../core/types';
import { B, I, bidA, generalStore } from '../map/map';
import { shopShut, shutNote } from './shopClosure';
import { hoursText, isOpenAt, shopNamed, shopOf, type Shop } from '../rules/shops';
import type { Signpost } from '../rules/wayfinding';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { openStore } from '../ui/storePanel';
import { who } from '../units/people';

/** 문 곁 영업시간 팻말 앞에서 [말 걸기] */
export function readHoursSign(s: Signpost) {
  const shop = shopNamed(s.name.replace(/ 영업시간$/, ''));
  if (!shop) {
    say('영업시간 팻말', '글자가 지워져 읽을 수 없다.');
    return;
  }
  const b = B.find((k) => k.name === shop.name);
  const now = !isOpenAt(shop, hourOf()) ? '지금은 문을 닫은 시간이다.' : b && shopShut(b) ? shutNote(b) : '지금은 문을 열어 둘 시간이다.';
  say('영업시간 팻말', `「${shop.name}」\n${hoursText(shop)}.${shop.note ? `\n${shop.note}` : ''}\n\n${now}`);
}

// 같은 말을 걸음마다 되풀이하지 않게, 마지막으로 알린 가게와 시각을 기억한다 (화면 표시용이라 저장하지 않는다)
let lockedNotice = { shop: '', at: -999 };
let visit = { id: -1, seen: -999 };

/** 닫힌 가게 문으로 걸어 들어가려 했다 (player/actions.ts move) */
export function shopLockedNotice(s: Shop) {
  if (lockedNotice.shop === s.name && G.mins - lockedNotice.at < 30) return;
  lockedNotice = { shop: s.name, at: G.mins };
  // 영업시간인데 잠겼으면 일손이 없어 닫은 날이다 (village/shopClosure.ts)
  const b = B.find((k) => k.name === s.name);
  if (isOpenAt(s, hourOf()) && b && shopShut(b)) {
    log(`${s.name} 문이 잠겨 있다. ${shutNote(b)}`);
    return;
  }
  log(`${s.name} 문이 잠겨 있다. 문 곁 팻말: ${hoursText(s)}.`);
}

// ───────── 잡화점 계산대 거래 ─────────
// 계산대에서 교대 중인 식구에게 [말 걸기]하면 열린다 (player/actions.ts talk). 값과 계산은 rules/trade.ts.
// 진열대 창은 스타듀밸리식 목록이다: [사기] 씨앗, [팔기] 가방 물건. 줄을 누르면 하나씩 사고판다.

/**
 * 이 사람에게 말을 걸면 거래 창이 열리나.
 * 잡화점 영업시간(지금은 24시간)이고 잡화점 식구(또는 교대 상인)가 깨어 있으면 누구든(계산대 당번이 아니어도, 가게 밖에서 만나도) 판다.
 * 시작 방식(프롤로그·자유 시작)이나 이야기 진행과 상관없이 같다 (player/actions.ts talk에서 이야기 대화보다 먼저 본다).
 */
export function atCounter(n: Npc) {
  const isStoreStaff = n.home.name === '잡화점' || (n.job === '상인' && !!n.shift);
  if (!isStoreStaff || n.key === 'sleep' || n.fugitive) return false;
  const shop = shopNamed('잡화점');
  // 식구가 모두 다쳐 닫은 날(village/shopClosure.ts)은 길에서 만나도 팔지 않는다
  return !!shop && isOpenAt(shop, hourOf()) && !shopShut(generalStore);
}

/**
 * 계산대 너머로 말이 닿나. 거래할 수 있는 식구에게는 탁자를 사이에 두고 두 칸까지(문으로 들어와 선 칸에서도) 닿는다.
 * 같은 건물 안에 있어야 한다 (벽 너머로는 안 된다).
 */
export const counterReach = (n: Npc, p: { x: number; y: number }) =>
  atCounter(n) && Math.max(Math.abs(n.x - p.x), Math.abs(n.y - p.y)) <= 2 && bidA[I(n.x, n.y)] >= 0 && bidA[I(n.x, n.y)] === bidA[I(p.x, p.y)];

/** 계산대에서 진열대 창을 연다 (ui/storePanel.ts). 창이 떠 있는 동안 세계는 멈춘다 */
export function storeMenu(n: Npc) {
  openStore(n, rpick(['뭘 줄까?', '필요한 거 있어?', '둘러봤으면 말해.']));
}

const WELCOME = ['어서 와. 천천히 둘러봐.', '필요한 게 있으면 말해.', '들어와. 문은 열려 있어.'];

/**
 * 주인공이 가게 안에 있다 (federation.ts 무단 침입 검사에서 부른다). staff = 지금 그 안에 있는 그 집 식구.
 * 'welcome': 연 시간의 손님이다. 침입이 아니다.
 * 'closed': 닫은 뒤에 남아 있다. 깨어 있는 식구가 문밖으로 내보낸다 (벌은 없다).
 * null: 가게가 아니거나 식구가 모두 잔다. 원래 규칙대로 한다.
 */
export function shopVisit(b: Building, staff: Npc[]): 'welcome' | 'closed' | null {
  const shop = shopOf(b);
  if (!shop) return null;
  const fresh = visit.id !== b.id || G.mins - visit.seen > 4; // 방금 들어왔다 (2분 한 턴마다 불린다)
  visit = { id: b.id, seen: G.mins };
  const awake = staff.filter((n) => n.key !== 'sleep');
  if (isOpenAt(shop, hourOf()) && !shopShut(b)) {
    const host = awake.find((n) => n.key === 'shop') ?? awake[0];
    if (fresh && host) log(`${who(host)}: “${rpick(WELCOME)}”`);
    return 'welcome';
  }
  if (!awake.length) return null;
  log(`${who(awake[0])}: “오늘은 닫았어. 내일 오게.” 너는 문밖으로 안내받는다.`);
  return 'closed';
}
