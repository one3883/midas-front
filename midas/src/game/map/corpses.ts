// 시체: 사람이 죽으면 그 자리에 쓰러진 채 남는다.
//
// 누가 치우나 (죽는 순간 정한다: plan)
//   - 식구가 있으면 식구가 와서 분지 서쪽 무덤 자리까지 끌고 가 묻는다 (bury)
//   - 연고가 없으면 하루를 기다렸다가 경비병이 와서 보온석 창고 지하 소각로까지 옮겨 태운다 (burn). 창고 굴뚝에서 연기가 오른다
//   - 귀금속(금·은 …) 갑옷을 두른 뒤틀린 자의 몸은 쓰러뜨린 사람이 두고 가면 연방 것이 된다. 이튿날 아침 연방 관리가 서쪽 길로 와서 수레째 실어 간다 (collect)
//     장부에 오른 뒤에는 식구도 묻지 못하고 주인공도 들지 못한다. 쓰러뜨린 자리에서 가져가는 것은 죄가 아니다 (60번, village/bodySpoils.ts)
//   - 황무지(x < 8)에서 죽었거나, 뒤틀린 자의 몸을 식구가 거두지 않으면 아무도 오지 않는다 (none)
//     뒤틀린 자의 갑옷은 재질이라 썩지도 타지도 않는다. 속의 몸만 썩는다
// 치우러 올 수 없는 때
//   - 밤(20시~6시)에는 아무도 나서지 않는다
//   - 시체 곁(6칸)에 뒤틀린 자나 사나운 적이 있으면 아무도 다가가지 못한다
// 아무도 치우지 않으면 썩는다: 하루 부풂 → 사흘 썩음 → 여드레 뼈. 썩는 냄새는 밤에 들개를 부른다
// 주인공도 시체 곁에서 [말 걸기]로 시신을 들어 서쪽 무덤 터에 묻거나 보온석 창고 지하 소각로에서 태울 수 있다
//
// NPC가 실제로 걸어가 끌고 가는 걸음은 units/npcAI.ts corpseDuty가 한다.

import { J } from '../core/korean';
import { R, chance } from '../core/random';
import { G } from '../core/state';
import { isPrecious } from '../rules/materials';
import { inDungeon } from './secretWall';
import { dayOf, hourOf } from '../core/time';
import type { Corpse, Foe, Npc } from '../core/types';
import { carriedBody, layBody } from '../player/bodyCarry';
import { P, pMonster } from '../player/player';
import { spendStamina } from '../player/stamina';
import { armWorkExtra } from '../player/limbLoss';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { canSee } from '../units/awareness';
import { lostParts } from '../units/body';
import { dress, family, mk, removeNpc, who } from '../units/people';
import { addBond } from '../units/relations';
import { noteMinorCrime } from '../village/federation';
import { noteRecent } from '../village/recent';
import { awareOf } from '../village/awareness';
import { emitWitnessedRumor, rumor, rumorOf } from '../village/rumor';
import { takePocketCash } from '../village/storage';
import { EXIT_W, H, I, VISIT, W, crematorium, crematoriumSpot, crematoriumYard, graveCenter, inWalls } from './map';
import { cheb } from './path';
import { addDecal, digGrave, graveSoil, graveSpot } from './traces';

export const PLAYER_CARRIER = -1;

/** 연고 없는 시신을 경비병이 태우러 오기까지 (분) */
const UNCLAIMED_WAIT = 1440;
/** 썩는 단계가 바뀌는 때 (죽은 뒤 며칠): 부풂, 썩음, 뼈 */
const ROT_DAYS = [1, 3, 8];

let nextCorpseId = 1;

// ───────── 생기기 ─────────

/** 식구 가운데 시신을 거둘 수 있는 어른 */
const kin = (c: Corpse) =>
  c.home && !c.home.visitor
    ? family(c.home).filter((n) => !n.outsider && !n.fugitive && (n.jailedUntil ?? 0) <= G.mins && lostParts(n.body).length < 2)
    : [];

/**
 * 식구가 거두지 않는 시신을 누가 치우나. 사람은 경비병이 소각로에서 태운다(핵심 규칙 60번).
 * 뒤틀린 자의 재질 갑옷은 타지 않으므로, 성벽 안에서 죽었으면 경비병이 무덤 터에 갑옷째 묻는다.
 * 성 밖(황무지·외곽 지대)에서 죽은 뒤틀린 자는 아무도 찾으러 가지 않는다.
 * 예전에는 성 안의 뒤틀린 자 시신도 'none'이라 광장 곁에 열흘 넘게 남았고, 곁을 지나는 사람마다 괴로움이 쌓여(npcAI.ts 'corpse')
 * 여관에서 줄줄이 무너지는 연쇄가 났다(시드 413·415).
 */
function unclaimedPlan(c: Pick<Corpse, 'kind' | 'x' | 'y'>): Corpse['plan'] {
  if (c.x < 8) return 'none';
  if (c.kind === 'person') return 'burn';
  return inWalls(c.x, c.y) ? 'guardBury' : 'none';
}

/** 시체를 만든다. 누가 어떻게 치울지(plan)는 여기서 정한다 */
function addCorpse(c: Omit<Corpse, 'id' | 'plan' | 'claimAt'>, twistedKinChance = 0.5): Corpse {
  nextCorpseId = Math.max(nextCorpseId, ...G.corpses.map((o) => o.id + 1));
  const full: Corpse = { ...c, id: nextCorpseId++, plan: 'none', claimAt: 0 };
  const hasKin = kin(full).length > 0;
  if (full.kind === 'twisted' && isPrecious(full.mat)) full.plan = 'collect'; // 걸어다니던 금광은 연방이 거둔다. 황무지에 있어도 찾아간다
  else if (full.x < 8) full.plan = 'none'; // 황무지까지 시신을 찾으러 가는 사람은 없다
  else if (full.kind === 'twisted') full.plan = hasKin && chance(twistedKinChance) ? 'bury' : unclaimedPlan(full);
  else full.plan = hasKin ? 'bury' : 'burn';
  // 식구는 소식을 듣고 몇 시간 안에 온다. 연고가 없으면 하루를 기다려 본다
  // 연방 관리는 이튿날 아침 8시에 서쪽 길로 온다
  full.claimAt = full.plan === 'collect' ? (dayOf() + 1) * 1440 + 8 * 60 : G.mins + (full.plan === 'burn' ? UNCLAIMED_WAIT : full.plan === 'guardBury' ? 0 : 120 + R(240));
  G.corpses.push(full);
  return full;
}

/** NPC가 죽은 자리에 시체를 남긴다 (units/people.ts npcDie) */
export function dropCorpse(n: Npc, cause: string) {
  addCorpse({
    x: n.x,
    y: n.y,
    name: n.name,
    job: n.job,
    cause,
    at: G.mins,
    kind: 'person',
    home: n.home ?? null,
    known: n.met,
    look: { id: n.id, job: n.job, age: n.age, skin: n.skin, hair: n.hair, cloth: n.cloth },
    purse: takePocketCash(n),
  });
}

/** 귀금속 몸을 두고 갔다: 연방 관리가 온다는 말이 돈다. 누가 가져간 몸에는 관리가 오지 않으므로 두고 간 뒤에 부른다 (village/bodySpoils.ts) */
export function tellCollect(c: Corpse) {
  if (c.plan === 'collect') rumor(`${c.name}의 몸은 ${c.mat} 갑옷째 연방 것이 된대. 내일 아침 관리가 온다나.`);
}

/** 마을 사람 출신 뒤틀린 자의 몸. 갑옷째 그 자리에 남는다 (village/bodySpoils.ts) */
export function dropTwistedCorpse(f: Foe): Corpse | undefined {
  if (!f.origin) return undefined;
  return addCorpse(
    {
      x: f.x,
      y: f.y,
      name: f.origin,
      job: '뒤틀린 자',
      cause: '뒤틀린 채',
      at: G.mins,
      kind: 'twisted',
      home: f.originHome ?? null,
      known: true,
      look: { id: -1, job: '뒤틀린 자', age: 0 },
      mat: f.mat,
      color: f.color,
      purse: 0,
    },
    f.classmate ? 0.8 : 0.5,
  );
}

// ───────── 상태 ─────────

/** 죽은 지 며칠 */
const ageDays = (c: Corpse) => (G.mins - c.at) / 1440;

/** 썩은 정도 0~3 (뒤틀린 자의 갑옷은 겉이 변하지 않는다) */
export const rotOf = (c: Corpse) => {
  const d = ageDays(c);
  return d < ROT_DAYS[0] ? 0 : d < ROT_DAYS[1] ? 1 : d < ROT_DAYS[2] ? 2 : 3;
};

export const corpseAt = (x: number, y: number) => G.corpses.find((c) => c.x === x && c.y === y);
export const corpseById = (id: number | undefined) => G.corpses.find((c) => c.id === id);
const npcById = (id: number | undefined) => G.npcs.find((n) => n.id === id);

/** 부르는 이름 (말을 건 적이 없어도 이름) */
export const corpseName = (c: Corpse) => (c.kind === 'twisted' ? `${J(c.name, '이었던', '였던')} 것` : c.name);

/** 썩는 냄새가 나는 시체가 분지 안에 있나 (밤에 들개를 부른다: world.ts, units/foes.ts) */
export const rottingCorpse = () => G.corpses.find((c) => rotOf(c) >= 1 && rotOf(c) < 3 && c.carrier === undefined);

/** 지금 이 시체 곁이 무서워서 아무도 다가가지 못하나 */
const guarded = (c: Corpse) => inDungeon(c.x, c.y) || G.foes.some((f) => !f.follow && !f.settled && !f.aquatic && (f.kind === 'tw' || f.aggr || f.provoked) && cheb(f, c) <= 6);

function describe(c: Corpse): string {
  const d = Math.floor(ageDays(c));
  const when = d === 0 ? '오늘' : `${d}일 전`;
  if (c.kind === 'twisted') {
    const inside = ['', ' 갑옷 틈에서 단내가 난다.', ' 갑옷 틈으로 파리가 드나든다.', ' 갑옷 속이 비어 간다. 껍데기만 남았다.'][rotOf(c)];
    return `${corpseName(c)}. ${c.mat} 갑옷은 썩지도 타지도 않는다. 가슴께가 벌어져 있다. ${when} 죽었다.${inside}`;
  }
  const look = ['아직 살갗에 핏기가 남았다.', '몸이 부풀었다. 단내가 난다.', '살이 무너져 내린다. 냄새가 숨을 막는다.', '뼈만 남았다. 옷이 흙빛이 되었다.'][rotOf(c)];
  const dog = c.gnawed ? ' 들개 이빨 자국이 있다.' : '';
  const pouch = c.searched ? ' 이미 품을 뒤진 흔적이 있다.' : c.purse > 0 ? ' 품속에 동전이 만져진다.' : ' 품은 비어 있는 듯하다.';
  return `${corpseName(c)}의 시신 (${c.job}). ${c.cause} 숨이 멎었다. ${when} 일이다. ${look}${dog}${pouch}`;
}

// ───────── 매 턴 (world.ts) ─────────

export function corpseTurn(t: number) {
  if (!G.corpses.length) return;
  const h = hourOf();
  for (const c of G.corpses) {
    if (c.carrier === PLAYER_CARRIER && P.carryCorpse !== c.id) {
      c.carrier = undefined;
      c.dest = undefined;
    }
    // 맡은 사람이 사라졌으면(죽음·떠남) 그 자리에 둔다
    if (c.handler !== undefined && !npcById(c.handler)) {
      c.handler = undefined;
      c.carrier = undefined;
      c.dest = undefined;
    }
    // 식구가 다 사라졌으면 경비병이 태운다
    if (c.plan === 'bury' && c.handler === undefined && c.carrier === undefined && !kin(c).length) {
      c.plan = unclaimedPlan(c);
      c.claimAt = Math.max(c.claimAt, c.at + UNCLAIMED_WAIT);
    }
    // 옛 저장: 성 안의 뒤틀린 자 시신이 'none'으로 남아 있으면 경비병이 묻는다
    if (c.plan === 'none' && c.kind === 'twisted' && unclaimedPlan(c) === 'guardBury') c.plan = 'guardBury';
    // 치우러 갈 사람을 정한다 (낮, 곁이 안전할 때)
    if (t % 10 === 0 && c.handler === undefined && c.carrier === undefined && c.plan !== 'none' && G.mins >= c.claimAt && h >= 6 && h < 20 && !guarded(c)) assign(c);
  }
  // 썩는 냄새: 주인공이 곁(2칸)에 오면 하루 한 번
  const today = dayOf();
  for (const c of G.corpses) {
    if (cheb(c, P) > 2 || c.smeltDay === today || c.carrier !== undefined) continue;
    if (c.home !== P.home && !awareOf(c.x, c.y, 'sight')) continue;
    c.smeltDay = today;
    const r = rotOf(c);
    if (r === 0) log(`${corpseName(c)}의 시신이 쓰러져 있다. ${c.cause} 숨이 멎었다.`);
    else if (r < 3) log(`썩는 냄새가 코를 찌른다. ${corpseName(c)}의 시신이다. 아무도 거두지 않았다.`);
  }
}

/** 이 시체를 맡을 사람을 고른다: 식구 가운데 가장 가까운 어른, 또는 근무 중이 아닌 아무 경비병 */
function assign(c: Corpse) {
  if (c.plan === 'collect') {
    sendOfficer(c);
    return;
  }
  const busy = (n: Npc) => n.corpse !== undefined || n.inspectCorpse !== undefined || n.follow || n.chaseP || n.watch || n.plead || n.alarm || n.transforming || n.key === 'fight';
  const pool = (c.plan === 'bury' ? kin(c) : G.npcs.filter((n) => n.job === '경비병')).filter((n) => !busy(n)); // 'burn'·'guardBury'는 경비병
  const n = pool.sort((a, b) => cheb(a, c) - cheb(b, c))[0];
  if (!n) return;
  n.corpse = c.id;
  n.path = [];
  n.key = 'corpse';
  c.handler = n.id;
  n.label = c.plan === 'bury' ? `${corpseName(c)}의 시신을 거두러 간다` : c.plan === 'guardBury' ? `${J(corpseName(c), '을', '를')} 묻으러 간다` : '연고 없는 시신을 태우러 간다';
  if (c.plan === 'bury' && c.known && (c.home === P.home || awareOf(n.x, n.y, 'sight'))) log(`${J(who(n), '이', '가')} 굳은 얼굴로 ${corpseName(c)} 쪽으로 걸어간다.`);
}

const isGuard = (n: Npc) => n.job === '경비병' || n.job === '경비대장';
const canActGuard = (n: Npc) =>
  isGuard(n) &&
  n.body.몸통.hp > 6 &&
  n.body.머리.hp > 2 &&
  lostParts(n.body).length < 2 &&
  !n.leaving &&
  !n.leavingWest &&
  (n.jailedUntil ?? 0) <= G.mins;
const busyGuard = (n: Npc) =>
  !!n.haul || !!n.bodies?.length || // 굳은 몸을 들고 있다 (village/bodyHaul.ts)
  n.corpse !== undefined ||
  n.inspectCorpse !== undefined ||
  n.follow ||
  n.chaseP ||
  n.watch ||
  n.plead ||
  n.alarm ||
  n.transforming ||
  n.key === 'fight' ||
  n.arrest;

/** 지금 시신 신고를 받고 출동할 수 있는 경비병·경비대장 목록 */
export const callableGuards = (): Npc[] => G.npcs.filter(canActGuard);

/** 일반 주민이 시신을 발견해 경비병(또는 초소)에 알렸을 때 출동시킨다 */
export function reportCorpse(c: Corpse, by: Npc, directGuard?: Npc) {
  const firstReport = c.reportedAt === undefined;
  c.reportedAt = G.mins;
  if (c.carrier !== undefined || c.handler !== undefined) {
    if (c.home === P.home || by.home === P.home || awareOf(by.x, by.y, 'sight')) log(`${J(who(by), '이', '가')} ${directGuard ? `${who(directGuard)}에게` : '초소에'} 시신 발견을 알렸다.`);
    return;
  }
  const resp =
    directGuard && canActGuard(directGuard) && !busyGuard(directGuard)
      ? directGuard
      : callableGuards()
          .filter((g) => !busyGuard(g))
          .sort(
            (a, b) =>
              (a.job === '경비병' ? 0 : 1) - (b.job === '경비병' ? 0 : 1) ||
              (a.key === 'sleep' ? 1 : 0) - (b.key === 'sleep' ? 1 : 0) ||
              cheb(a, c) - cheb(b, c),
          )[0];
  by.speech = { kind: 'alarm', text: '저쪽에 시체가 있어요!', until: G.mins + 60 };
  const awareness = awareOf(by.x, by.y, 'sound');
  const witnessed = c.home === P.home || by.home === P.home || awareness === 'seen';
  if (witnessed) {
    log(`${J(who(by), '이', '가')} ${directGuard ? `${who(directGuard)}에게` : '초소에'} ${corpseName(c)}의 시신을 발견했다고 알렸다.`);
  } else if (awareness === 'heard') {
    log('멀리서 경비병을 부르는 고함이 들린다.');
  }
  if (firstReport && !witnessed) {
    emitWitnessedRumor({
      x: by.x, y: by.y, topic: 'other', seedIds: [by.id],
      t: `${corpseName(c)}의 시신을 발견해 경비병에게 알렸대.`,
    });
  }
  if (!resp) return;
  resp.speech = { kind: 'alarm', text: '알았다. 즉시 가 보지.', until: G.mins + 60 };
  if (c.plan === 'bury' && !kin(c).length) {
    c.plan = unclaimedPlan(c);
  }
  if ((c.plan === 'burn' || c.plan === 'guardBury') && c.x >= 8 && !guarded(c)) {
    c.claimAt = Math.min(c.claimAt, G.mins);
    resp.inspectCorpse = undefined;
    resp.corpse = c.id;
    resp.path = [];
    resp.key = 'corpse';
    c.handler = resp.id;
    resp.label = '신고를 받고 시신을 거두러 간다';
    return;
  }
  if (c.plan === 'bury') c.claimAt = Math.min(c.claimAt, G.mins + 15);
  resp.inspectCorpse = c.id;
  resp.path = [];
  resp.key = 'corpse';
  resp.label = '신고를 받고 시신 현장을 확인하러 간다';
}

/** 연방 관리가 서쪽 길로 와서 귀금속 갑옷을 두른 몸을 거두러 간다 */
function sendOfficer(c: Corpse) {
  const n = mk('연방 관리', VISIT, 60 + R(200), { outsider: true, mat: '잿가루' });
  [n.x, n.y] = EXIT_W;
  dress(n);
  n.corpse = c.id;
  n.path = [];
  n.key = 'corpse';
  c.handler = n.id;
  n.label = `연방 몫이 된 ${J(corpseName(c), '을', '를')} 거두러 간다`;
  if (c.home === P.home || awareOf(c.x, c.y, 'sight')) {
    log(`서쪽 길로 빈 수레를 끄는 연방 관리가 들어온다. ${c.mat} 갑옷을 두른 ${J(corpseName(c), '을', '를')} 거두러 왔다.`);
  } else log('서쪽 길로 빈 수레를 끄는 연방 관리가 들어온다.');
}

// ───────── 맡은 사람이 시체 곁에 닿았을 때 (npcAI.ts corpseDuty) ─────────

/** 식구나 경비병이 시신을 붙잡는다. 이제 무덤 자리나 창고 지하 소각로까지 옮긴다 */
export function startCarry(c: Corpse, n: Npc) {
  c.carrier = n.id;
  const taken = new Set(G.corpses.filter((o) => o.dest).map((o) => I(o.dest![0], o.dest![1])));
  c.dest = c.plan === 'collect' ? [EXIT_W[0], EXIT_W[1]] : c.plan === 'burn' ? crematoriumSpot() : graveSpot((i) => taken.has(i));
  n.label =
    c.plan === 'collect'
      ? `${J(corpseName(c), '을', '를')} 수레에 싣고 간다`
      : c.plan === 'burn'
        ? '연고 없는 시신을 보온석 창고 지하 소각로로 옮긴다'
        : c.plan === 'guardBury'
          ? `${J(corpseName(c), '을', '를')} 무덤 터로 끌고 간다`
          : `${corpseName(c)}의 시신을 끌고 간다`;
  const witnessed = c.home === P.home || n.home === P.home || awareOf(n.x, n.y, 'sight');
  if (c.plan === 'collect') {
    if (witnessed) log(`연방 관리가 ${J(corpseName(c), '을', '를')} 수레에 싣는다. 장부에 무게를 적는다. ${c.home && family(c.home).length ? '식구들은 문간에 서서 보기만 한다.' : ''}`);
    for (const m of c.home ? family(c.home) : []) m.scaredUntil = G.mins + 1440;
    return;
  }
  if (c.plan === 'burn') {
    if (witnessed) log(`${J(who(n), '이', '가')} 연고 없는 시신을 보온석 창고 지하 소각로로 옮기기 시작한다.`);
    return;
  }
  if (witnessed) log(c.kind === 'twisted' ? `${J(who(n), '이', '가')} 갑옷째 굳은 몸을 밧줄로 묶어 끌기 시작한다. 쇳소리 같은 것이 땅을 긁는다.` : `${J(who(n), '이', '가')} ${corpseName(c)}의 겨드랑이를 끼고 끌기 시작한다.`);
}

/** 무덤 자리(연방 관리는 서쪽 길 끝)에 닿았다: 묻는다. 연방 관리는 실어 간다 */
export function buryCorpse(c: Corpse, by: Npc | null) {
  if (c.plan === 'collect' && by) {
    removeCorpse(c);
    removeNpc(by);
    if (c.home === P.home || awareOf(by.x, by.y, 'sight')) {
      log(`연방 관리의 수레가 서쪽 길 너머로 사라진다. ${J(c.name, '은', '는')} 무덤도 없이 연방 장부에 한 줄로 남는다.`);
    }
    rumor(`${c.name}네는 무덤도 못 만들었대. ${c.mat} 갑옷은 연방 거라고 관리가 실어 갔어.`);
    noteRecent({ kind: 'goldCorpse', who: c.name });
    return;
  }
  noteRecent({ kind: 'burial', who: c.name });
  digGrave(c.kind === 'twisted' ? `${c.name} (뒤틀린 채)` : `${c.job} ${c.name}`, c.dest ?? graveSpot());
  removeCorpse(c);
  if (by) {
    by.corpse = undefined;
    by.key = null;
    by.wait = 20;
    const witnessed = c.home === P.home || by.home === P.home || awareOf(...(c.dest ?? [by.x, by.y]), 'sight');
    if (witnessed) log(`${J(who(by), '이', '가')} ${J(corpseName(c), '을', '를')} 마법사의 흙에 묻었다. 분지 서쪽에 무덤이 하나 늘었다.`);
    if (c.plan === 'guardBury') rumor(`경비병이 ${J(corpseName(c), '을', '를')} 갑옷째 무덤 터에 묻었대.`);
    else if (c.kind === 'twisted') rumor(`${c.name}네 식구가 그걸 묻어 줬대. 갑옷째로.`);
    else if (!witnessed) rumor(`${corpseName(c)}의 시신을 분지 서쪽에 묻었대.`);
  }
}

/** 경비병이나 주인공이 창고 지하 소각로에서 시신을 태운다 */
export function burnCorpse(c: Corpse, by: Npc | null, atCrematorium = true) {
  const [ax, ay] = atCrematorium ? crematoriumYard : [c.x, c.y];
  addDecal(ax, ay, 'ash', 1440 * 4);
  if (atCrematorium) G.crematorUntil = Math.max(G.crematorUntil ?? -1, G.mins + (by ? 60 : 90));
  removeCorpse(c);
  if (by) {
    by.corpse = undefined;
    by.key = null;
    by.wait = 30;
    if (c.home === P.home || by.home === P.home || awareOf(ax, ay, 'sight')) {
      log(`${J(who(by), '이', '가')} 시신을 소각로에 넣고 불을 붙인다. 굴뚝에서 검은 연기가 오른다.`);
    } else {
      rumor(atCrematorium ? '연고 없는 시신을 보온석 창고 지하 소각로에서 태웠대.' : '경비병이 시신을 그 자리에서 태웠대.');
    }
  }
}

function removeCorpse(c: Corpse) {
  G.corpses = G.corpses.filter((o) => o !== c);
  if (P.carryCorpse === c.id) P.carryCorpse = undefined;
  const n = npcById(c.handler);
  if (n && n.corpse === c.id) {
    n.corpse = undefined;
    n.key = null;
  }
  for (const o of G.npcs) {
    if (o.alarm === 'corpse' && o.alarmCorpse === c.id) {
      o.alarm = null;
      o.alarmCorpse = undefined;
      if (o.key === 'alarm') o.key = null;
      o.path = [];
    }
    if (o.inspectCorpse === c.id) {
      o.inspectCorpse = undefined;
      if (o.key === 'corpse') o.key = null;
      o.path = [];
    }
  }
}

// ───────── 주인공이 시체 들기 · 묻기 · 소각로에서 태우기 ─────────

export const carriedCorpse = (): Corpse | undefined => (P.carryCorpse !== undefined ? corpseById(P.carryCorpse) : undefined);

export const nearCrematorium = (): boolean => cheb({ x: crematorium[0], y: crematorium[1] }, P) <= 1;

/** 주인공이 지금 서 있는 곳이나 바로 앞이 서쪽 무덤 구역의 빈 흙이면 그 좌표를 돌려준다 */
export function burialSpotForP(): [number, number] | null {
  const fx = P.x + (P.facing?.[0] ?? 0);
  const fy = P.y + (P.facing?.[1] ?? 0);
  const cands: [number, number][] = [
    [fx, fy],
    [P.x, P.y],
  ];
  for (const [x, y] of cands) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    if (Math.hypot(x - graveCenter[0], y - graveCenter[1]) > 8) continue;
    const i = I(x, y);
    if (graveSoil(i)) return [x, y];
  }
  return null;
}

export function syncCarriedCorpse() {
  if (P.carryCorpse === undefined) return;
  const c = corpseById(P.carryCorpse);
  if (!c || c.carrier !== PLAYER_CARRIER) {
    P.carryCorpse = undefined;
    return;
  }
  c.x = P.x;
  c.y = P.y;
}

/** 들고 있던 것을 내려놓는다. 굳은 몸도 함께 (player/bodyCarry.ts) */
export function dropCarriedCorpse(quiet = false): boolean {
  if (layBody(quiet)) return true;
  const c = carriedCorpse();
  if (!c) {
    P.carryCorpse = undefined;
    return false;
  }
  c.carrier = undefined;
  c.handler = undefined;
  c.dest = undefined;
  c.x = P.x;
  c.y = P.y;
  P.carryCorpse = undefined;
  if (!quiet) log(`${J(corpseName(c), '을', '를')} 바닥에 내려놓았다.`);
  return true;
}

export function pickUpCorpse(c: Corpse): boolean {
  if (pMonster()) {
    log('뒤틀린 손으로는 무엇도 거둘 수 없다.');
    return false;
  }
  if (P.carryCorpse !== undefined) {
    log('이미 다른 시신을 들고 있다.');
    return false;
  }
  if (carriedBody()) {
    log('이미 무언가를 지고 있다.');
    return false;
  }
  if (c.plan === 'collect') {
    log(`${c.mat} 갑옷은 연방 몫으로 장부에 올랐다. 이제는 가져갈 수 없다.`);
    return false;
  }
  if (c.carrier !== undefined) {
    log('이미 누군가 옮기고 있다.');
    return false;
  }
  if (c.handler !== undefined) {
    const h = npcById(c.handler);
    if (h && h.corpse === c.id) {
      h.corpse = undefined;
      h.key = null;
      h.path = [];
    }
    c.handler = undefined;
    c.dest = undefined;
  }
  c.carrier = PLAYER_CARRIER;
  P.carryCorpse = c.id;
  c.x = P.x;
  c.y = P.y;
  log(
    c.kind === 'twisted'
      ? `${J(corpseName(c), '을', '를')} 밧줄로 묶어 등에 짊어졌다. 서쪽 무덤 터에 묻어 줄 수 있다.`
      : `${J(corpseName(c), '을', '를')} 들어 올렸다. 서쪽 무덤 터에 묻거나 보온석 창고 지하 소각로에서 태울 수 있다.`,
  );
  return true;
}

export function buryCarriedCorpse(act: (n: number) => void): boolean {
  const c = carriedCorpse();
  if (!c) return false;
  const spot = burialSpotForP();
  if (!spot) {
    log('여기는 땅을 팔 수 없다. 남문 밖 서쪽 무덤 터의 빈 흙으로 옮겨야 한다.');
    return false;
  }
  if (!spendStamina(c.kind === 'twisted' ? 8 : 5, '시신을 묻는 일')) return false;
  c.dest = spot;
  P.carryCorpse = undefined;
  buryCorpse(c, null);
  log(
    c.kind === 'twisted'
      ? `${J(corpseName(c), '을', '를')} 분지 서쪽 마법사의 흙에 갑옷째 묻었다.`
      : `${J(corpseName(c), '을', '를')} 분지 서쪽 마법사의 흙에 묻었다.`,
  );
  for (const m of c.home ? family(c.home) : []) addBond(m, 15);
  if (c.home && family(c.home).length) rumorOf('playerBuried', { who: c.name }, P.fugitive ? ' 팔에 뭘 단 그 애였다나.' : '');
  const dig = c.kind === 'twisted' ? 60 : 45;
  act(dig + armWorkExtra(P, '땅 파기', dig)); // 한 팔로 삽질하면 3배 (player/limbLoss.ts)
  return true;
}

export function burnCarriedCorpse(act: (n: number) => void): boolean {
  const c = carriedCorpse();
  if (!c) return false;
  if (!nearCrematorium()) {
    log('시신은 보온석 창고 지하 소각로에서만 태울 수 있다.');
    return false;
  }
  if (c.kind === 'twisted') {
    log('뒤틀린 자의 재질 갑옷은 불에 타지 않는다. 서쪽 무덤 터에 묻어야 한다.');
    return false;
  }
  if (!spendStamina(2, '시신을 소각로에 태우는 일')) return false;
  const kinLeft = kin(c).length > 0;
  P.carryCorpse = undefined;
  burnCorpse(c, null, true);
  log(`소각로에 ${J(corpseName(c), '을', '를')} 넣고 불을 붙였다. 굴뚝에서 연기가 오른다.`);
  if (kinLeft) {
    for (const m of family(c.home!)) addBond(m, -15);
    rumorOf('corpseBurned', { who: c.name });
  }
  act(30 + armWorkExtra(P, '시신 태우기', 30));
  return true;
}

/** 시신을 들고 있을 때 하단 버튼(E)에 띄울 이름 */
export function corpseActionLabel(): string | null {
  const c = carriedCorpse();
  if (!c) return null;
  if (nearCrematorium() && c.kind === 'person') return '소각로에 태우기';
  if (burialSpotForP()) return '여기에 묻기';
  return '시신 내려놓기';
}

/** 시신을 들고 있을 때 하단 버튼(E)을 누르면 실행할 행동 */
export function corpseAction(act: (n: number) => void) {
  const c = carriedCorpse();
  if (!c) return;
  if (nearCrematorium() && c.kind === 'person') burnCarriedCorpse(act);
  else if (burialSpotForP()) buryCarriedCorpse(act);
  else dropCarriedCorpse();
}

/** 시신을 들고 있을 때 [말 걸기] 또는 소각로 클릭으로 여는 메뉴 */
export function carriedCorpseMenu(act: (n: number) => void) {
  const c = carriedCorpse();
  if (!c) return;
  const opts = [];
  if (nearCrematorium()) {
    opts.push({
      label: c.kind === 'twisted' ? '소각로에 태운다 (재질 갑옷은 타지 않는다)' : '소각로에 태운다 (기력 2, 한 시간)',
      disabled: c.kind === 'twisted',
      fn: () => burnCarriedCorpse(act),
    });
  }
  if (burialSpotForP()) {
    opts.push({
      label: c.kind === 'twisted' ? '여기에 갑옷째 묻는다 (기력 8, 두 시간)' : '여기에 묻는다 (기력 5, 한 시간 반)',
      fn: () => buryCarriedCorpse(act),
    });
  }
  opts.push({ label: '바닥에 내려놓는다', fn: () => dropCarriedCorpse() });
  opts.push({ label: '계속 들고 간다', fn: () => {} });
  const hint = nearCrematorium()
    ? '보온석 창고 지하 소각로 앞이다.'
    : burialSpotForP()
      ? '남문 밖 서쪽 무덤 터다. 여기에 땅을 파고 묻을 수 있다.'
      : '남문 밖 서쪽 무덤 터에서 묻거나, 보온석 창고 지하 소각로에서 태울 수 있다.';
  choose(`${corpseName(c)}의 시신을 들고 있다. ${hint}`, opts, '나레이션');
}

// ───────── 주인공이 시체 곁에서 (player/actions.ts talk) ─────────

/** 주인공 곁(1칸)의 시체. 끌려가는 중인 것은 빼고, 바라보는 칸이 먼저 */
export function corpseNearP(): Corpse | undefined {
  const near = G.corpses.filter((c) => cheb(c, P) <= 1 && c.carrier === undefined);
  const fx = P.x + (P.facing?.[0] ?? 0);
  const fy = P.y + (P.facing?.[1] ?? 0);
  return near.find((c) => c.x === fx && c.y === fy) ?? near[0];
}

/** 누가 보고 있나 (뒤지는 것을 들키면 소문이 난다) */
const watcher = () => G.npcs.find((n) => cheb(n, P) <= 6 && canSee(n, P));

/** act = 세계를 n턴 흘리는 함수 (player/actions.ts act. 이 파일이 actions를 import하면 모듈 순환이 생겨 넘겨받는다) */
export function corpseMenu(c: Corpse, act: (n: number) => void) {
  if (pMonster()) {
    log('뒤틀린 손으로는 무엇도 거둘 수 없다.');
    return;
  }
  if (P.carryCorpse !== undefined) {
    carriedCorpseMenu(act);
    return;
  }
  if (c.plan === 'collect') {
    // 쓰러뜨린 사람이 두고 간 귀금속 몸은 연방 것이다
    choose(`${describe(c)} ${c.mat} 갑옷은 연방 몫으로 장부에 올랐다. 묻어 줄 수도, 조각 하나 뗄 수도 없다.${c.handler !== undefined ? ' 연방 관리가 수레를 끌고 오고 있다.' : ' 내일 아침 연방 관리가 거두러 온다.'}`, [{ label: '물러선다', fn: () => {} }], '나레이션');
    return;
  }
  const opts = [];
  const kinLeft = kin(c).length > 0;
  opts.push({
    label: c.kind === 'twisted' ? '갑옷째 등에 짊어진다' : '시신을 든다',
    fn: () => pickUpCorpse(c),
  });
  if (c.kind === 'person' && !c.searched) opts.push({ label: '품을 뒤진다', fn: () => playerSearch(c, kinLeft, act) });
  opts.push({ label: '그만둔다', fn: () => {} });
  const who2 = c.handler !== undefined ? ` ${J(who(npcById(c.handler)!), '이', '가')} 거두러 오고 있다.` : c.plan === 'none' ? ' 아무도 거두러 오지 않을 것이다.' : '';
  choose(describe(c) + who2, opts, '나레이션');
}

function playerSearch(c: Corpse, kinLeft: boolean, act: (n: number) => void) {
  c.searched = true;
  if (c.purse > 0) {
    G.money += c.purse;
    log(`품에서 ${c.purse}닢이 나왔다.`);
  } else log('품에는 아무것도 없다.');
  const w = watcher();
  if (w) {
    log(`${J(who(w), '이', '가')} 너를 보고 있었다.`);
    if (c.known) rumorOf('playerLooted', { player: P.name, who: c.name });
    else rumor(`${J(P.name, '이', '가')} 죽은 사람의 품을 뒤지더래.`);
    noteMinorCrime(undefined, 15);
    if (kinLeft) for (const m of family(c.home!)) addBond(m, -20);
  }
  act(2);
}

// ───────── 들개 (units/foes.ts) ─────────

/** 들개가 썩는 시체 곁에 닿으면 뜯는다 */
export function dogAtCorpse(f: Foe): boolean {
  const c = G.corpses.find((o) => cheb(o, f) <= 1 && rotOf(o) >= 1 && rotOf(o) < 3 && o.carrier === undefined);
  if (!c) return false;
  if (!c.gnawed && awareOf(c.x, c.y, 'sight')) log(`들개가 ${corpseName(c)}의 시신에 머리를 박는다.`);
  c.gnawed = true;
  if (chance(0.1)) addDecal(c.x, c.y, 'blood', 1440);
  return true;
}
