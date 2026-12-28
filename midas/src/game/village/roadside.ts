// 길 위 외지인(행상인·다친 사냥꾼/여행자), 야간 비밀 목격, 뒤틀린 식구 배식 연출(방식 A), 외곽 흔적 단서.
// - 마을 주민 워프 금지: 외지인만 외곽 길목에 스폰하고, 마을 주민 사건은 실제 이동 경로가 시야와 겹칠 때만 발동.
// - 모든 플레이어 조우는 !P.gone 가드로 시뮬레이션 해시를 보존하며, 뒤틀린 식구 배식은 P.gone 포함 결정론적으로 진행.

import { shownPlace } from '../rules/shownNames';
import { PLAYER_ID } from '../units/thoughts';
import { J } from '../core/korean';
import { R, chance, pick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Npc, Pos, VillageSecret } from '../core/types';
import { CB } from '../combat/combat';
import {
  canTriggerRoadEncounter,
  findAheadCoverSpot,
  isOutskirtSpot,
  markRoadEncounter,
  roadsideCombatHooks,
} from '../combat/encounters';
import { B, EXIT_W, I, VISIT, bankT, bidA, clinicH, epass, forestT, guardH, houses, indoor, innH, wasteT } from '../map/map';
import { hideSpot } from '../map/cellars';
import { cheb, clearLine } from '../map/path';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { spendStamina } from '../player/stamina';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { openWholesaleStore } from '../ui/storePanel';
import { dress, mk, who } from '../units/people';
import { addBond } from '../units/relations';
import { addChronicle, findRecentDispute, findTheftCause } from './chronicle';
import { awareOf } from './awareness';
import { clearTheft } from './economy';
import { addHouseLog, addNpcLog, addStock, ensureHouseFields } from './farmEconomy';
import { GOODS } from './goods';
import { emitWitnessedRumor, rumor } from './rumor';
import {
  activeSecrets,
  addSecretClue,
  ensureTwistedFeedPos,
  ensureTwistedKinLife,
  hiddenFoeOfSecret,
  secretHouseLabel,
  secretResolutionHook,
} from './secrets';

const FIRST_AID_FOODS = ['bread', 'stew', 'milk', 'egg', 'meat'] as const;

export const roadsideUiHooks: { stopWalk?: () => void } = {};

// ───────── ① 길 위 외지인 (행상인 수레 · 다친 사냥꾼/여행자) ─────────

function findOuterVisitorSpot(role: 'peddler' | 'wounded'): Pos | null {
  if (isOutskirtSpot(P.x, P.y)) {
    const ahead = findAheadCoverSpot(8, 12);
    if (ahead) return ahead;
  }
  if (role === 'peddler') {
    for (let dx = 10; dx <= 20; dx++) {
      const tx = EXIT_W[0] + dx;
      const ty = EXIT_W[1];
      if (epass(tx, ty) && !G.foes.some((f) => f.x === tx && f.y === ty) && !G.npcs.some((n) => n.x === tx && n.y === ty)) {
        return [tx, ty];
      }
    }
    const bankPool = bankT.filter(
      ([x, y]) => epass(x, y) && houses.every((h) => Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) >= 12),
    );
    if (bankPool.length) return pick(bankPool);
  }
  const wildPool = [...forestT, ...wasteT].filter(
    ([x, y]) =>
      epass(x, y) &&
      houses.every((h) => Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) >= 12) &&
      !G.foes.some((f) => f.x === x && f.y === y) &&
      !G.npcs.some((n) => n.x === x && n.y === y),
  );
  return wildPool.length ? pick(wildPool) : findAheadCoverSpot(6, 14);
}

/** 하루 1회 아침 판정(35% · 하루 최대 1팀 · 전체 24시간 쿨타임 & 연속 중복 금지) */
export function maybeMorningRoadVisitor(d = dayOf()): boolean {
  if (P.gone || G.dead || CB) return false;
  if (G.lastRoadVisitorDay === d) return false;
  G.lastRoadVisitorDay = d;
  if (!canTriggerRoadEncounter()) return false;
  if (G.npcs.some((n) => !!n.roadRole)) return false;
  if (!chance(0.35)) return false;
  return spawnRoadVisitor(false, true);
}

/** 서쪽 큰길·강변길 또는 숲·황무지 외곽에 임시 외지인 방문객을 배치한다 (해 질 녘 퇴장) */
export function spawnRoadVisitor(nearMist: boolean, skipRules = false): boolean {
  if (P.gone || G.npcs.some((n) => !!n.roadRole)) return false;
  const d = dayOf();
  if (!skipRules) {
    if (!canTriggerRoadEncounter()) return false;
    if (G.lastRoadVisitorDay === d) return false;
  }

  const prev = G.lastRoadEncounterKind;
  const isRoadSide = nearMist || Math.abs(P.y - EXIT_W[1]) <= 14 || P.x <= 28;
  const role: 'peddler' | 'wounded' =
    prev === 'peddler' ? 'wounded' : prev === 'wounded' ? 'peddler' : isRoadSide && chance(0.55) ? 'peddler' : 'wounded';
  const spot = findOuterVisitorSpot(role);
  if (!spot) return false;

  const departAt = Math.max(G.mins + 180, d * 1440 + 19 * 60);
  markRoadEncounter(role);
  G.lastRoadVisitorDay = d;

  if (role === 'peddler') {
    const ped = mk('외지 행상인', VISIT, 32 + R(18), {
      outsider: true,
      departAt,
      roadRole: 'peddler',
      key: 'peddle',
      label: '부러진 수레 바퀴를 붙들고 곤란해한다',
    });
    ped.x = spot[0];
    ped.y = spot[1];
    dress(ped);
    if (awareOf(ped.x, ped.y, 'sight')) {
      log('서쪽 길목에 짐수레 한 채가 기울어져 서 있다. 외지 행상인이 바퀴를 살피며 한숨을 쉰다.');
    } else rumor('바깥 길에서 행상인의 수레가 기울어져 멈췄대.');
    return true;
  }

  const job = chance(0.6) ? '다친 사냥꾼' : '다친 여행자';
  const hurt = mk(job, VISIT, 24 + R(20), {
    outsider: true,
    departAt,
    roadRole: 'wounded',
    hurtRoad: true,
    key: 'roadHurt',
    label: '다리를 붙들고 길가에 주저앉아 있다',
  });
  hurt.body.왼다리.hp = Math.max(2, hurt.body.왼다리.hp - 4);
  hurt.x = spot[0];
  hurt.y = spot[1];
  dress(hurt);
  const awareness = awareOf(hurt.x, hurt.y, 'sound');
  if (awareness === 'seen') log(`외곽 숲 가장자리 바위 곁에 ${J(job, '이', '가')} 다리를 붙들고 주저앉아 신음하고 있다.`);
  else {
    if (awareness === 'heard') log('멀리서 길가 바위 쪽 신음이 들린다.');
    rumor(`바깥 길가 바위 곁에 ${J(job, '이', '가')} 주저앉아 있대.`);
  }
  return true;
}

function grantRoadCrisisOrHuntClue(): string {
  if (G.crisis?.kind === 'bandit') return '“서쪽 황무지 바위 틈에서 횃불 숨긴 도적패가 오가는 걸 봤소. 조심하시오.”';
  if (G.crisis?.kind === 'bear') return '“숲 북쪽 덤불 아래 큰 곰 발자국이 어지럽게 찍혀 있더군. 먹이를 노리고 내려온 모양이오.”';
  if (G.crisis?.kind === 'drought') return '“바깥 밭은 흙이 바싹 말라 장터 곡식값이 뛰고 있다더군. 우물물을 아껴 쓰시오.”';
  return '“서쪽 숲 외곽에 붉은 여우와 묵직한 사냥감 발자국이 남았소. 아침나절에 돌아보면 수확이 있을 거요.”';
}

/** 부축이나 응급처치를 완료하고 보상·인연·단서를 준다 */
export function finishWoundedEscort(n: Npc, byEscort: boolean) {
  if (n.roadSolved) return;
  n.roadSolved = true;
  n.hurtRoad = false;
  n.follow = false;
  n.roadAid = false;
  n.key = 'rest';
  n.label = '치료를 받고 숨을 고른다';
  n.departAt = G.mins + 180;

  const pay = byEscort ? 35 : 20;
  G.money += pay;
  addBond(n, byEscort ? 25 : 15);
  for (const h of G.npcs) {
    if (h.job === '숲 사냥꾼' || h.job === '헌터') addBond(h, byEscort ? 12 : 6);
    if (byEscort && (h.job === '의원' || h.job === '여관 주인')) addBond(h, 8);
  }
  const clue = grantRoadCrisisOrHuntClue();
  const place = byEscort ? '의원·여관 곁까지' : '길가에서';
  log(`${J(n.name, '을', '를')} ${place} 돌봐 주었다. 고맙다며 사례금 ${pay}닢과 바깥 소식을 건넸다.`);
  log(`${n.name}: ${clue}`);
  addChronicle({
    kind: 'aid',
    tpl: 'roadAid',
    roles: { actor: PLAYER_ID, target: n.id },
    vars: { job: n.job },
    text: `${P.name}이(가) 길 밖에서 다친 ${n.job} ${J(n.name, '을', '를')} 도와주었다.`,
    who: [n.id],
  });
  choose(`${n.name}: “정말 살았소. 이건 적은 사례(${pay}닢)요. ${clue.slice(1, -1)}”`, [{ label: '몸조심하라고 인사한다', fn: () => {} }], n);
}

/** 외지인 방문객([말 걸기] 전용 메뉴) */
export function openRoadVisitorMenu(n: Npc): boolean {
  if (!n.roadRole) return false;
  n.met = true;

  if (n.roadRole === 'peddler') {
    if (!n.roadSolved) {
      choose(
        `${n.name}: “아이고, 바퀴 축이 엇나가 옴짝달싹 못 하는 중이오. 일손 좀 보태주면 가진 씨앗과 물건을 30% 도매 값으로 내놓으리다.”`,
        [
          {
            label: '기력 10을 써서 수레 바퀴를 고쳐 준다',
            disabled: P.stamina < 10,
            fn: () => {
              if (!spendStamina(10, '수레 바퀴 수리')) return;
              n.roadSolved = true;
              n.key = 'cvt';
              n.label = '수리한 수레 옆에서 도매 물건을 펼쳐 둔다';
              addBond(n, 20);
              log(`${n.name}의 수레 바퀴를 바로 끼워 주었다. 행상인이 반색하며 도매 상자를 연다.`);
              choose(
                `${n.name}: “고맙소! 약속대로 30% 깎은 도매 장부를 열지. 철 지난 희귀 씨앗 묶음도 안에 넣어 두었소.”`,
                [
                  {
                    label: '도매 상점 창 열기 (30% 할인 · 희귀 씨앗)',
                    fn: () => openWholesaleStore(n, '시세보다 30% 싸게 떼어 가시오! 철 지난 씨앗 묶음도 있소.', 0.7),
                  },
                  { label: '나중에 산다', fn: () => {} },
                ],
                n,
              );
            },
          },
          { label: '그냥 지나친다', fn: () => {} },
        ],
        n,
      );
      return true;
    }

    openWholesaleStore(n, '아까 고마웠소. 시세보다 30% 싸게 떼어 가시오!', 0.7);
    return true;
  }

  // role === 'wounded'
  if (n.roadSolved) {
    choose(`${n.name}: “숨이 한결 트였소. 해 저물면 천천히 발길을 돌릴 참이오.”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n);
    return true;
  }

  const foodId = FIRST_AID_FOODS.find((id) => countItem(P.inv, id) > 0);
  const foodName = foodId ? ITEM_NAMES[foodId] ?? GOODS[foodId]?.name ?? foodId : '';
  choose(
    n.roadAid
      ? `${n.name}: “조금만 더 가면 마을 의원이나 여관이 보일 거요… 곁을 놓치지 말아 주시오.”`
      : `${n.name}: “으윽… 다리를 삐어 걷기가 어렵소. 빵이나 약초 찜질이 있거나, 마을 의원·여관까지만 부축해 주겠소?”`,
    [
      foodId
        ? {
            label: `${foodName} 1개를 건네 약초 찜질로 응급처치한다 (+20닢 · 단서)`,
            fn: () => {
              if (!removeItem(P.inv, foodId, 1)) return;
              finishWoundedEscort(n, false);
            },
          }
        : {
            label: '기력 5를 써서 풀을 뜯어 응급처치한다 (+20닢 · 단서)',
            disabled: P.stamina < 5,
            fn: () => {
              if (!spendStamina(5, '약초 응급처치')) return;
              finishWoundedEscort(n, false);
            },
          },
      ...(!n.roadAid
        ? [
            {
              label: '부축해서 마을 의원·여관까지 데려다준다 (+35닢 · 헌터 인연)',
              fn: () => {
                n.follow = true;
                n.roadAid = true;
                n.key = 'roadAid';
                n.label = '부축을 받으며 마을 의원·여관 쪽으로 걷는다';
                n.departAt = Math.max(n.departAt ?? 0, G.mins + 360);
                log(`${J(n.name, '을', '를')} 부축해 앞세웠다. 마을 의원이나 중앙 여관 근처로 데려가자.`);
              },
            },
          ]
        : []),
      { label: '조금 뒤 다시 살핀다', fn: () => {} },
    ],
    n,
  );
  return true;
}

// ───────── ② 야간 도둑·앙갚음 목격 & ③ 뒤틀린 식구 배식 & 물리적 흔적 ─────────

/** 실제 배회 중인 밤 도둑(n.theft) · 야간 앙갚음(n.confront.why === 'revenge')과 시야 7칸 이내 조우 시 목격 선택 */
export function stepNightWitness(): boolean {
  if (P.gone || CB || G.paused || G.dead || pMonster()) return false;
  const h = hourOf();
  if (h >= 4 && h < 22) return false;
  if (indoor(P.x, P.y)) return false;

  const d = dayOf();
  const seenNpc = G.npcs.find((n) => {
    if (n.witnessCooldownDay === d || indoor(n.x, n.y)) return false;
    const isStealing = !!n.theft;
    const isRevengeWalk = n.confront?.why === 'revenge' && n.key === 'confront';
    if (!isStealing && !isRevengeWalk) return false;
    if (cheb(P, n) > 7) return false;
    return clearLine(P.x, P.y, n.x, n.y);
  });
  if (!seenNpc) return false;

  seenNpc.witnessCooldownDay = d;
  roadsideUiHooks.stopWalk?.();

  const isTheft = !!seenNpc.theft;
  const targetB: Building | undefined = isTheft ? B[seenNpc.theft!.victimIdx] : undefined;
  const what = isTheft
    ? `${targetB ? (shownPlace(targetB.householdLabel ?? targetB.name)) : '남의 집'} 쪽에서 수상한 보따리를 짊어진 채`
    : '어두운 골목을 서두르며 날 선 기세로';

  const secret = activeSecrets().find((s) => s.culpritId === seenNpc.id);

  choose(
    `밤안개 사이로 ${J(who(seenNpc), '이', '가')} ${what} 걸어가는 모습을 바로 앞에서 목격했다!`,
    [
      {
        label: '모른 척 숨어 지나간다',
        fn: () => {
          addBond(seenNpc, 2);
          log(`어둠 속으로 몸을 숨겨 ${J(who(seenNpc), '을', '를')} 모른 척 지나쳤다.`);
        },
      },
      {
        label: '다가가 추궁하고 입막음 거래를 제안한다',
        fn: () => {
          seenNpc.met = true;
          if (secret) addSecretClue(secret, 'witness');
          const hush = Math.min(25, Math.max(8, seenNpc.home?.money ?? 10));
          const avail = Math.min(hush, seenNpc.home?.money ?? 0);
          if (seenNpc.home && avail > 0) seenNpc.home.money -= avail;
          G.money += avail || 8;
          if (isTheft) clearTheft(seenNpc, false);
          else seenNpc.confront = undefined;
          seenNpc.key = null;
          seenNpc.path = [];
          addBond(seenNpc, -18);
          addNpcLog(seenNpc, `한밤중 행각을 ${P.name}에게 들켜 입막음 값 ${avail || 8}닢을 쥐여 주었다`);
          log(`${who(seenNpc)}: “쉿… 제발 눈감아 줘. 여기 ${avail || 8}닢을 챙길 테니 못 본 셈 쳐.”`);
        },
      },
      {
        label: '경비대에 알린다 (+현상금 · 구금)',
        fn: () => {
          seenNpc.met = true;
          const captainAlive = G.npcs.some((g) => g.job === '경비대장' || g.job === '경비병');
          const reward = isTheft ? 20 : 15;
          if (captainAlive) G.money += reward;
          const targetId = seenNpc.confront?.targetId;
          if (isTheft) {
            clearTheft(seenNpc, true);
            seenNpc.jailedUntil = G.mins + 1440;
          } else {
            seenNpc.confront = undefined;
          }
          seenNpc.key = null;
          seenNpc.path = [];
          addBond(seenNpc, -35);
          for (const g of G.npcs) if (g.job === '경비대장' || g.job === '경비병') addBond(g, 6);
          const homeIdx = B.indexOf(seenNpc.home);
          const cause = isTheft
            ? findTheftCause(homeIdx)
            : targetId === undefined ? undefined : findRecentDispute(['feud', 'brawl'], seenNpc, targetId);
          addChronicle({
            kind: isTheft ? 'theftCaught' : 'revengeStopped',
            tpl: isTheft ? 'theftCaught' : 'revengeStopped',
            roles: { actor: PLAYER_ID, target: seenNpc.id },
            text: `${P.name}이(가) 한밤중 ${isTheft ? '도둑질하던' : '앙갚음에 나서던'} ${J(seenNpc.name, '을', '를')} 경비대에 넘겼다.`,
            who: [seenNpc.id],
            causeId: cause?.id,
          });
          rumor(`${seenNpc.name}이(가) 어젯밤 어둠 속에서 수상한 짓을 하다 ${P.name}한테 딱 걸렸대.`);
          log(`경비대에 사실을 알려 ${J(seenNpc.name, '을', '를')} 막았다.${captainAlive ? ` 포상금 ${reward}닢을 받았다.` : ''}`);
        },
      },
    ],
    seenNpc,
  );
  return true;
}

/** 뒤틀린 식구 배식 도착 처리(방식 A: 실제 걸어와 옛 이름을 부르면 어둠 속에서 잠깐 나와 고기를 먹고 다시 숨음) */
export function resolveTwistedFeedArrival(n: Npc, s: VillageSecret, pos: [number, number]) {
  const d = dayOf();
  s.lastFeedDay = d;
  const h = B[s.houseIdx];
  if (!h) return;
  ensureHouseFields(h);
  const goods = h.goods!;
  const foodId = (goods.meat ?? 0) > 0 ? 'meat' : (goods.stew ?? 0) > 0 ? 'stew' : (goods.bread ?? 0) > 0 ? 'bread' : null;
  if (foodId) addStock(goods, foodId, -1);
  s.fedMeat += 1;
  s.starveNights = 0;
  addHouseLog(h, `새벽녘 바깥 은신처에서 ${s.hiddenName ?? '숨겨둔 식구'}에게 고기 보자기를 건넸다`);

  const f = hiddenFoeOfSecret(s);
  if (f) {
    ensureTwistedKinLife(s, f);
    f.x = pos[0];
    f.y = pos[1];
    f.hidden = false;
    f.aggr = false;
    f.provoked = false;
    f.calmUntil = G.mins + 30;
    f.feedingSecretId = s.id;
    f.feedRevealUntil = G.mins + 8;
  }

  // 다른 깨어 있는 주민이 목격하면 여관 소문으로 번짐 (플레이어 유무와 무관하게 시뮬레이션 일치)
  const watcher = G.npcs.find(
    (o) =>
      o !== n &&
      o.home !== h &&
      !o.outsider &&
      o.key !== 'sleep' &&
      !o.jailedUntil &&
      cheb(o, n) <= 8 &&
      clearLine(o.x, o.y, n.x, n.y),
  );
  if (watcher) {
    addSecretClue(s, 'inn');
    const hn = secretHouseLabel(h);
    const line = `새벽에 ${hn}의 ${J(n.name, '이', '가')} 바깥 헛간 쪽에서 뒤틀린 것과 속삭이며 고기를 넘기는 걸 봤대!`;
    const feed = emitWitnessedRumor({
      x: watcher.x,
      y: watcher.y,
      topic: 'twistedKin',
      actorId: s.culpritId,
      houseIdx: s.houseIdx,
      secretId: s.id,
      seedIds: [watcher.id],
      t: line,
    });
    const keepers = new Set([s.culpritId, n.id, ...G.npcs.filter((o) => o.home === h).map((o) => o.id)]);
    feed.heardBy = feed.heardBy.filter((id) => !keepers.has(id));
    rumor(line);
  }

  // 플레이어가 시야 7칸 안에서 직접 목격하면 즉시 비밀 처리 메뉴로 연결
  if (!P.gone && !CB && !G.paused && !pMonster() && cheb(P, n) <= 7 &&
      clearLine(P.x, P.y, n.x, n.y) && awareOf(pos[0], pos[1], 'sight')) {
    roadsideUiHooks.stopWalk?.();
    addSecretClue(s, 'witness');
    const hn = secretHouseLabel(h);
    const kinName = s.hiddenName ?? '식구';
    const intro =
      `어둠 속에서 ${J(who(n), '이', '가')} 낮은 목소리로 “${kinName}…” 하고 부르자, 헛간 그림자 사이로 ${J(kinName, '이었던', '였던')} 것이 기어 나와 고기를 받아먹고 다시 스며들었다.\n` +
      `(${hn}의 비밀 현장을 두 눈으로 목격했다!)`;
    log(intro);
    if (secretResolutionHook.open) {
      secretResolutionHook.open(n, s, intro);
    } else {
      say(n, `“…제발 목소리를 낮춰 줘.”`);
    }
  }
}

/** 배식이 끝난 뒤 뒤틀린 식구를 은신처로 다시 숨기고, 부축 중인 외지인 도착을 정산한다 */
export function stepRoadsideWorldEffects() {
  // 1) 배식 잠깐 등장 종료 후 다시 은신처로 숨김 (경비·사냥꾼 낮 사살 방지)
  for (const f of G.foes) {
    if (f.feedingSecretId !== undefined && f.feedRevealUntil !== undefined && G.mins >= f.feedRevealUntil) {
      f.hidden = true;
      f.feedingSecretId = undefined;
      f.feedRevealUntil = undefined;
      f.aggr = false;
      if (f.originHome?.floors.length) {
        const safe = hideSpot(f.originHome);
        f.x = safe[0];
        f.y = safe[1];
      }
    }
  }

  // 2) 다친 외지인 부축 호송 도착 완료 체크
  if (!P.gone && !CB && !G.paused) {
    for (const n of G.npcs) {
      if (n.roadRole !== 'wounded' || !n.roadAid || n.roadSolved) continue;
      const bid = indoor(n.x, n.y) ? bidA[I(n.x, n.y)] : -1;
      const reachedClinic = bid === B.indexOf(clinicH) || cheb(n, { x: clinicH.door[0], y: clinicH.door[1] }) <= 2;
      const reachedInn = bid === B.indexOf(innH) || cheb(n, { x: innH.door[0], y: innH.door[1] }) <= 2;
      if (reachedClinic || reachedInn) {
        finishWoundedEscort(n, true);
        break;
      }
    }
  }
}

/** 외곽 헛간·숲 가장자리에서 마주친 비밀 주민이 없을 때 피 묻은 고기 보자기/발자국 흔적 단서를 발견한다 */
export function tryDiscoverRoadTrace(): boolean {
  if (P.gone || !isOutskirtSpot(P.x, P.y)) return false;
  if (!canTriggerRoadEncounter() || G.lastRoadEncounterKind === 'trace') return false;

  const hiddenKin = activeSecrets().filter((s) => s.kind === 'twistedKin' && !s.traceHint);
  if (hiddenKin.length) {
    const nearSecret =
      hiddenKin.find((s) => {
        const pos = ensureTwistedFeedPos(s);
        return pos && cheb(P, { x: pos[0], y: pos[1] }) <= 7;
      }) ?? pick(hiddenKin);
    nearSecret.traceHint = true;
    markRoadEncounter('trace');
    G.lastRoadTraceMins = G.mins;
    const h = B[nearSecret.houseIdx];
    const hn = secretHouseLabel(h);
    log(`풀숲 바위 틈에서 핏물이 배어 나온 고기 보자기와 ${hn} 쪽으로 이어진 젖은 발자국을 발견했다!`);
    log(`(낮에 ${hn} 식구와 단둘이 있을 때 말을 걸어 추궁해 볼 수 있다)`);
    return true;
  }

  // 활성 뒤틀린 식구가 없으면 현재 위기/야생 흔적 단서 제공
  if (G.crisis) {
    markRoadEncounter('trace');
    G.lastRoadTraceMins = G.mins;
    log(
      G.crisis.kind === 'bandit'
        ? '수풀 사이에 급히 묶은 화살 깃털과 찢긴 곡식 자루 조각이 떨어져 있다. 도적들이 근처 길목을 맴도는 듯하다.'
        : G.crisis.kind === 'bear'
          ? '나무 껍질이 어른 키만큼 긁혀 있고 짐승의 굵은 발자국이 숲에서 가축 우리 쪽으로 이어져 있다.'
          : '메마른 흙바닥에 쩍쩍 갈라진 틈이 가득하다. 물이 급한 농가가 많은 모양이다.',
    );
    return true;
  }
  return false;
}

/** initVillage 및 save 로드 시 훅 연결 */
export function wireRoadsideHooks(stopWalk?: () => void) {
  if (stopWalk) {
    roadsideCombatHooks.stopWalk = stopWalk;
    roadsideUiHooks.stopWalk = stopWalk;
  }
  roadsideCombatHooks.tryRoadTrace = tryDiscoverRoadTrace;
}

/** 남아 있는 외지인 중 의원·여관 호송 목적지 힌트 칸 */
export function guardOrClinicHintPos(): Pos {
  return clinicH?.door ?? guardH?.door ?? [P.x, P.y];
}
