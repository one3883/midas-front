// 4번: 마을 내 비밀 은닉(뒤틀린 식구 은닉·야간 도둑·밀수)과 중앙 여관 소문 수사 루프.
// - 비밀 생성: twistNpc(의리>=60 && 연방신뢰<50 가구는 식구 은닉) / 야간 미발각 도둑 / 상단 다음날 밀수꾼
// - 단서 단계: 'inn' (중앙 여관 소문 유출 또는 엿듣기) -> 'witness' (혐의 가구 추궁·현장 확인)
// - 3가지 결말: 협박 갈취(extorted) / 고기·돌값 은폐 조력(covered -> smuggleFavor) / 경비대장 고발(reported -> 포상금·체포/토벌)

import { PLAYER_ID } from '../units/thoughts';
import { J } from '../core/korean';
import { chance, hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Foe, Npc, Plan, SecretClue, SecretKind, VillageSecret } from '../core/types';
import { B, epass, forestT, hideout, houses, innH, lordH, generalStore } from '../map/map';
import { cellarHome } from '../map/cellars';
import { clearLine } from '../map/path';
import { P } from '../player/player';
import { log } from '../ui/log';
import { addTrauma, family } from '../units/people';
import { addBond } from '../units/relations';
import { addHouseLog, addNpcLog, addStock, ensureHouseFields } from './farmEconomy';
import { addChronicle } from './chronicle';
import { rumor } from './rumor';

const MAX_ACTIVE_SECRETS = 3;

export const secretResolutionHook: { open?: (n: Npc, s: VillageSecret, intro?: string) => void } = {};

/** twistedKin 뒤틀린 식구가 밤에 배식을 받으러 나오는 외곽 폐헛간·숲 가장자리 지정 칸 */
export function ensureTwistedFeedPos(s: VillageSecret): [number, number] | undefined {
  if (s.kind !== 'twistedKin') return undefined;
  if (s.feedPos && epass(s.feedPos[0], s.feedPos[1])) return s.feedPos;
  const baseH = B[s.houseIdx];
  const outer = forestT.filter(
    ([x, y]) =>
      epass(x, y) &&
      houses.every((h) => h === hideout || Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) >= 13),
  );
  const nearHideout: [number, number][] = [];
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const tx = hideout.door[0] + dx;
      const ty = hideout.door[1] + dy;
      if (epass(tx, ty)) nearHideout.push([tx, ty]);
    }
  }
  const pool = nearHideout.length ? [...nearHideout, ...outer] : outer.length ? outer : forestT;
  if (!pool.length) {
    if (baseH) s.feedPos = [baseH.door[0], baseH.door[1] + 2];
    return s.feedPos;
  }
  const idx = Math.floor(hash01(s.id, s.houseIdx, 71) * pool.length);
  const picked = pool[idx] ?? pool[0]!;
  s.feedPos = [picked[0], picked[1]];
  return s.feedPos;
}

/** 뒤틀린 식구의 Foe.life가 비어 있으면 식구 이름·가문 기록으로 채워 넣는다 */
export function ensureTwistedKinLife(s: VillageSecret, f: Foe) {
  if (f.life) return;
  const h = B[s.houseIdx];
  const nm = s.hiddenName ?? f.origin ?? '식구';
  f.life = {
    originId: f.origin ? -Math.abs(s.id * 100 + 1) : -s.id,
    humanName: nm,
    gender: 'M',
    humanJob: h ? `${secretHouseLabel(h)} 식구` : '마을 사람',
    homeName: secretHouseLabel(h),
    portraitSeed: Math.floor(hash01(s.id, s.culpritId, 37) * 900000),
    backstory: `${secretHouseLabel(h)} 식구들이 밤몰래 먹이를 대어 주며 숨겨 온 ${nm}.`,
    ties: [],
    events: [{ day: s.day, text: `몸 바꾸기 실수로 뒤틀린 뒤 ${secretHouseLabel(h)} 식구들이 외곽 은신처에 숨겼다.`, tag: 'twist' }],
    romance: { stage: '없음', score: 0 },
  };
}

/** 사흘에 한 번 새벽 00:00~02:00에 당사자가 외곽 은신처로 고기를 들고 배식하러 간다 */
export function twistedFeedPlanFor(n: Npc, h = hourOf(), d = dayOf()): Plan | null {
  if (h < 0 || h >= 2) return null;
  const s = G.secrets.find((sec) => sec.status === 'hidden' && sec.kind === 'twistedKin' && sec.culpritId === n.id);
  if (!s) return null;
  const dueByCycle = s.lastFeedDay === undefined ? d > s.day && (d - s.day) % 3 === 0 : s.lastFeedDay === d || d - s.lastFeedDay >= 3;
  if (!dueByCycle) return null;
  const house = B[s.houseIdx];
  if (!house) return null;
  ensureHouseFields(house);
  const goods = house.goods!;
  const hasFood = (goods.meat ?? 0) > 0 || (goods.stew ?? 0) > 0 || (goods.bread ?? 0) > 0;
  if (!hasFood && s.lastFeedDay !== d) return null;
  ensureTwistedFeedPos(s);
  return { key: 'feedKin', label: '새벽길에 몰래 고기를 싸 들고 바깥 헛간으로 향한다', zone: 'feedSpot' };
}

export function feedSpotFor(n: Npc): [number, number] | undefined {
  const s = G.secrets.find((sec) => sec.status === 'hidden' && sec.kind === 'twistedKin' && sec.culpritId === n.id);
  return s ? ensureTwistedFeedPos(s) : undefined;
}

export function secretHouseLabel(h: Building | undefined): string {
  if (!h) return '어느 집';
  return h.householdLabel ?? h.name;
}

export function activeSecrets(): VillageSecret[] {
  return G.secrets.filter((s) => s.status === 'hidden');
}

/** 카드의 사연이나 찾아가는 행동에서 이름·가구를 드러내면 안 되는 사람. */
export function privateParticipant(id: number): boolean {
  if (G.mysteryEnd !== 'told' && G.mystery?.culpritId === id) return true;
  const resident = G.npcs.find((n) => n.id === id);
  return G.secrets.some((secret) => secret.status !== 'reported' && (
    secret.culpritId === id ||
    (secret.kind === 'twistedKin' && resident !== undefined && B[secret.houseIdx] === resident.home)
  ));
}

export function secretForHouse(h: Building | undefined): VillageSecret | undefined {
  if (!h) return undefined;
  const idx = B.indexOf(h);
  return G.secrets.find((s) => s.status === 'hidden' && s.houseIdx === idx);
}

export function addSecretClue(s: VillageSecret, clue: SecretClue) {
  if (!s.clues.includes(clue)) s.clues.push(clue);
}

const addClue = addSecretClue;

export function createSecret(params: {
  kind: SecretKind;
  house: Building;
  culprit: Npc;
  hiddenFoe?: Foe;
  hiddenName?: string;
  lootWhat?: string;
}): VillageSecret | null {
  const { kind, house, culprit, hiddenFoe, hiddenName, lootWhat } = params;
  const idx = B.indexOf(house);
  if (idx < 0 || activeSecrets().length >= MAX_ACTIVE_SECRETS) return null;
  if (secretForHouse(house)) return null;

  const s: VillageSecret = {
    id: G.nextSecretId++,
    kind,
    houseIdx: idx,
    culpritId: culprit.id,
    culpritName: culprit.name,
    hiddenName: hiddenName ?? hiddenFoe?.origin,
    lootWhat,
    day: dayOf(),
    clues: [],
    status: 'hidden',
    fedMeat: 0,
    starveNights: 0,
  };
  G.secrets.push(s);
  if (kind === 'twistedKin') ensureTwistedFeedPos(s);
  return s;
}

/** 비밀의 hiddenFoe 조회 (origin+originHome 매칭) */
export function hiddenFoeOfSecret(s: VillageSecret): Foe | undefined {
  if (s.kind !== 'twistedKin' || !s.hiddenName) return undefined;
  const h = B[s.houseIdx];
  return G.foes.find(
    (f) => f.kind === 'tw' && f.origin === s.hiddenName && (!h || f.originHome === h),
  );
}

/** 주인공이 지하실에 내려가 숨긴 식구를 두 눈으로 보면 목격 단서가 된다 (매 턴, world.ts) */
export function noticeCellarKin() {
  const h = cellarHome(P);
  if (!h || P.gone) return;
  for (const s of activeSecrets()) {
    const f = B[s.houseIdx] === h ? hiddenFoeOfSecret(s) : undefined;
    if (!f || cellarHome(f) !== h || s.clues.includes('witness') || !clearLine(P.x, P.y, f.x, f.y)) continue;
    addClue(s, 'witness');
    log(`${secretHouseLabel(h)} 지하실 구석에 ${J(s.hiddenName ?? '식구', '이', '가')} 웅크리고 있다. 온몸이 갑옷으로 덮였다. 이 집은 그것을 숨기고 있었다.`);
  }
}

/** 밤 23:30 은닉 유지: 뒤틀린 식구를 숨긴 집은 밤마다 몰래 고기·식량을 먹인다 */
export function stepSecretsNight(d: number) {
  for (const s of activeSecrets()) {
    const h = B[s.houseIdx];
    if (!h) continue;
    ensureHouseFields(h);
    if (s.kind !== 'twistedKin') continue;

    const f = hiddenFoeOfSecret(s);
    if (!f) {
      s.status = 'reported';
      continue;
    }
    ensureTwistedFeedPos(s);
    ensureTwistedKinLife(s, f);
    // 다음 날 새벽(00:00~02:00)이 사흘 주기 외곽 배식일이면 자정 직전 집 안 급식은 미루어 새벽 동선과 겹치지 않게 한다
    const nextDay = d + 1;
    const nextFeedDue =
      s.lastFeedDay === undefined ? (nextDay - s.day) % 3 === 0 : nextDay - s.lastFeedDay >= 3;
    if (nextFeedDue && ((h.goods?.meat ?? 0) > 0 || (h.goods?.stew ?? 0) > 0 || (h.goods?.bread ?? 0) > 0)) {
      continue;
    }

    const goods = h.goods!;
    if ((goods.meat ?? 0) > 0) {
      addStock(goods, 'meat', -1);
      s.fedMeat += 1;
      s.starveNights = 0;
      f.aggr = false;
      addHouseLog(h, `한밤중 창고 안쪽(${s.hiddenName ?? '숨겨둔 식구'})에게 몰래 고기 1덩이를 먹였다`);
    } else if ((goods.stew ?? 0) > 0 || (goods.bread ?? 0) > 0) {
      const subId = (goods.stew ?? 0) > 0 ? 'stew' : 'bread';
      addStock(goods, subId, -1);
      s.fedMeat += 1;
      s.starveNights = 0;
      f.aggr = false;
      addHouseLog(h, `고기가 떨어져 숨겨둔 ${s.hiddenName ?? '식구'}에게 ${subId === 'stew' ? '스튜' : '빵'}을 몰래 내밀었다`);
    } else {
      s.starveNights += 1;
      addHouseLog(h, `${s.hiddenName ?? '숨겨둔 식구'}에게 먹일 고기가 동나 밤새 문 긁는 소리가 커졌다`);
      if (s.starveNights >= 2) {
        f.hidden = false;
        f.settled = false;
        f.aggr = true;
        f.x = h.door[0];
        f.y = h.door[1] + 1;
        s.status = 'reported';
        log(`${secretHouseLabel(h)}에서 굶주린 ${J(s.hiddenName ?? '뒤틀린 식구', '이', '가')} 헛간 문을 부수고 뛰쳐나왔다!`);
        rumor(`${secretHouseLabel(h)} 집에서 밤새 갇혀 있던 뒤틀린 자가 뛰쳐나왔대! 그동안 식구를 숨기고 있었다나 봐.`);
        for (const mem of family(h)) addTrauma(mem, 20);
      } else if (d > s.day) {
        addClue(s, 'inn');
        rumor(`${secretHouseLabel(h)} 집 헛간에서 밤마다 쇠 긁는 소리가 새어 나온다는 말이 ${innH.name}에 돌기 시작했다.`);
      }
    }
  }
}

/** 상단 다음날 08:00: 야망>=65 && 연방신뢰<45 어른이 있는 집에서 비밀 밀수 루프 발생 */
export function maybeStartSmuggleSecret(d: number) {
  if (d - G.lastCaravan > 1 || d - G.lastCaravan < 0) return;
  if (activeSecrets().length >= MAX_ACTIVE_SECRETS) return;
  const candidates = houses.filter((h) => {
    if (h === innH || h === lordH || h === generalStore || h.visitor || secretForHouse(h)) return false;
    return family(h).some(
      (n) => n.job !== '아이' && n.job !== '학생' && !n.fugitive && !n.jailedUntil && n.tr.야망 >= 65 && n.tr.연방신뢰 < 45,
    );
  });
  if (!candidates.length || !chance(0.55)) return;
  const h = rpick(candidates);
  const culprit = family(h).find((n) => n.job !== '아이' && n.tr.야망 >= 65 && n.tr.연방신뢰 < 45);
  if (!culprit) return;
  createSecret({ kind: 'smuggle', house: h, culprit });
}

/** 저녁 중앙 여관(innH)에 모인 손님이 낮의 수상한 목격담을 소문으로 흘린다 */
export function maybeLeakSecretAtTavern(patron: Npc, force = false): VillageSecret | null {
  const candidates = activeSecrets().filter((s) => B[s.houseIdx] !== patron.home);
  if (!candidates.length) return null;
  const fresh = candidates.filter((s) => !s.clues.includes('inn'));
  const target = fresh.length ? fresh[0]! : candidates[0]!;
  if (!force && target.clues.includes('inn')) return null;
  if (!force && !chance(0.45)) return null;

  addClue(target, 'inn');
  const h = B[target.houseIdx];
  const hn = secretHouseLabel(h);
  const text =
    target.kind === 'twistedKin'
      ? `${innH.name} 술자리에서 수군거림이 돈다. "${hn}에서 밤마다 날고기 굽는 냄새랑 쇠 긁는 소리가 새어 나온대. 식구 한 사람이 코빼기도 안 보인다더라."`
      : target.kind === 'theftRing'
        ? `${innH.name} 난롯가에서 손님들이 쑥덕인다. "${hn} 헛간에 밤새 남의 집 곡식이 쌓이는 걸 본 사람이 있대."`
        : `${innH.name} 구석 탁자에서 귓속말이 오간다. "${hn} 쪽으로 밤마다 상단 장부에 없는 밀수 상자가 들어간다더라."`;
  rumor(text);
  addNpcLog(patron, `${innH.name}에서 ${hn}의 수상한 소문을 입에 올렸다`);
  return target;
}

/** 플레이어가 중앙 여관에서 소문을 엿들어 단서('inn')를 확보한다 */
export function eavesdropInnRumors(): { secret: VillageSecret | null; text: string } {
  const list = activeSecrets();
  if (!list.length) {
    return {
      secret: null,
      text: `${innH.name} 테이블마다 소소한 살림 이야기뿐, 딱히 수상한 밀담은 들리지 않는다.`,
    };
  }
  const s = list.find((item) => !item.clues.includes('inn')) ?? list[0]!;
  addClue(s, 'inn');
  const hn = secretHouseLabel(B[s.houseIdx]);
  if (s.kind === 'twistedKin') {
    return {
      secret: s,
      text: `“쉿, 말 조심해… ${hn}에서 식구 한 명이 뒤틀린 걸 쉬쉬하고 집 안에 숨겼대. 밤마다 헛간에 날고기를 몰래 밀어 넣는 걸 앞집이 봤다더군.”`,
    };
  }
  if (s.kind === 'theftRing') {
    return {
      secret: s,
      text: `“요즘 밤마다 없어지는 곡식 말이야… ${hn}의 ${J(s.culpritName, '이', '가')} 새벽녘에 곡식 자루를 끌고 담을 넘더라는 소문이 파다해.”`,
    };
  }
  return {
    secret: s,
    text: `“${hn} 뒤뜰 헛간 봤어? ${s.culpritName} 쪽으로 연방 세관 눈을 피한 상단 밀수품과 금수품이 밤마다 모인다더라.”`,
  };
}

/** 혐의 집 앞에서 추궁·수색해 목격 단서('witness')를 확보한다 */
export function inspectSecretAtHouse(s: VillageSecret): string {
  addClue(s, 'witness');
  const hn = secretHouseLabel(B[s.houseIdx]);
  if (s.kind === 'twistedKin') {
    return `${hn} 헛간 틈새로 날고기 조각과 쇠붙이 긁힌 자국이 선명하다. 안에 숨겨둔 ${J(s.hiddenName ?? '식구', '이', '가')} 낮게 숨을 고르고 있다.`;
  }
  if (s.kind === 'theftRing') {
    if (s.lootWhat) {
      return `${hn} 창고 구석에 남의 집에서 빼돌린 ${J(s.lootWhat, '이', '가')} 천으로 덮여 숨겨져 있다.`;
    }
    return `${hn} 창고 구석에 남의 집 낙인이 찍힌 곡식 자루와 훔친 잔돈 꾸러미가 천으로 덮여 있다.`;
  }
  return `${hn} 헛간 널빤지 아래에 봉인 도장이 뜯긴 밀수 상자와 상단 쪽지가 숨겨져 있다.`;
}

/** 결말 1: 약점을 잡아 돈을 뜯어낸다 */
export function extortSecret(s: VillageSecret): { gain: number; houseName: string } {
  const h = B[s.houseIdx];
  const hn = secretHouseLabel(h);
  const avail = h?.money ?? 0;
  const gain = Math.min(40, Math.max(15, Math.floor(avail * 0.5) || 18));
  if (h) h.money = Math.max(0, h.money - Math.min(avail, gain));
  G.money += gain;
  s.status = 'extorted';
  if (h) {
    for (const m of family(h)) {
      addBond(m, -35);
      addTrauma(m, 20);
    }
    addHouseLog(h, `비밀이 탄로나 입막음 값으로 ${gain}닢을 빼앗겼다`);
  }
  log(`${hn}의 약점을 쥐고 입을 다무는 대가로 ${gain}닢을 뜯어냈다.`);
  rumor(`${hn} 식구들 안색이 잿빛이 됐대. 누가 약점을 잡아 돈을 뜯었다나 봐.`);
  return { gain, houseName: hn };
}

/** 결말 2: 고기나 돌값(5닢)을 보태 은폐를 돕고 교단·밀수 루트를 연다 */
export function coverSecretWithAid(s: VillageSecret, payment: 'meat' | 'silver' | 'free'): { houseName: string; meatGiven: boolean } {
  const h = B[s.houseIdx];
  const hn = secretHouseLabel(h);
  const f = hiddenFoeOfSecret(s);
  s.status = 'covered';
  G.smuggleFavor += 1;
  if (payment === 'meat') {
    s.fedMeat += 1;
    if (h) {
      ensureHouseFields(h);
      addStock(h.goods!, 'meat', 1);
    }
  } else if (payment === 'silver') {
    G.money = Math.max(0, G.money - 5);
    if (h) h.money += 5;
  }
  if (f) f.aggr = false;
  if (h) {
    for (const m of family(h)) {
      addBond(m, 25);
      addTrauma(m, -10);
    }
    addHouseLog(h, `플레이어가 비밀을 덮어주고 ${payment === 'meat' ? '고기를' : '도움을'} 건네 깊은 빚을 졌다`);
  }
  log(`${hn}의 비밀을 덮어주며 손을 잡았다. 이제 뒤틀린 뒷거래·밀수 상단 경로(은밀 특혜 ${G.smuggleFavor}회)를 탈 수 있다.`);
  rumor(`${hn} 쪽 일이 슬그머니 잠잠해졌대. 뒤에서 손을 써 준 사람이 있다나 봐.`);
  return { houseName: hn, meatGiven: payment === 'meat' };
}

/** 결말 3: 경비대장에게 고발해 포상을 받고 사건을 폭로·수감한다 */
export function reportSecretToCaptain(s: VillageSecret): { reward: number; houseName: string } {
  const h = B[s.houseIdx];
  const hn = secretHouseLabel(h);
  const reward = s.kind === 'twistedKin' ? 45 : 30;
  G.money += reward;
  s.status = 'reported';
  addChronicle({
    kind: 'report',
    tpl: 'report',
    roles: { actor: PLAYER_ID }, // 주인공이 알린 일이다 (연대기 창에 늘 보인다)
    vars: { house: hn, what: s.kind === 'twistedKin' ? '뒤틀린 식구를 숨긴' : s.kind === 'theftRing' ? '도둑질' : '밀수' },
    text: `${hn}의 ${s.kind === 'twistedKin' ? '뒤틀린 식구를 숨긴' : s.kind === 'theftRing' ? '도둑질' : '밀수'} 일이 경비 초소에 알려졌다.`,
    who: s.culpritId !== undefined ? [s.culpritId] : [],
    houses: [s.houseIdx],
  });
  const f = hiddenFoeOfSecret(s);
  if (f) {
    f.hidden = false;
    f.settled = false;
    f.hunted = true;
    f.aggr = true;
    if (h) {
      f.x = h.door[0];
      f.y = h.door[1] + 1;
    }
  } else {
    const culprit = G.npcs.find((n) => n.id === s.culpritId);
    if (culprit) {
      culprit.jailedUntil = G.mins + 1440 * 2;
      addNpcLog(culprit, '비밀 범행이 경비대장에게 고발되어 이틀간 구금되었다');
    }
  }
  if (h) {
    for (const m of family(h)) {
      addBond(m, -40);
      addTrauma(m, 25);
    }
    addHouseLog(h, `비밀 은닉이 경비대장에게 고발되어 집안이 발칵 뒤집혔다`);
  }
  log(`경비대장에게 ${hn}의 비밀을 고발해 포상금 ${reward}닢을 받았다. 경비대가 즉시 출동한다.`);
  rumor(`${hn}의 비밀이 경비대장 귀에 들어가서 온 동네가 뒤집혔대! 고발한 사람에게 포상금이 떨어졌다나 봐.`);
  return { reward, houseName: hn };
}
