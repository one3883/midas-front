// 오른팔: 잘린 오른팔 자리에 묶인 뒤틀린 친구 (프롤로그 5장).
//
// 오른팔은 따로 움직이는 전투원이 아니라 주인공의 스킬 묶음이다.
//   분사 돌진: 8방향 가운데 한 줄로 최대 10칸 곧게 돌진. 지나간 줄 위의 적 모두에게 중간 피해. 주인공도 끌려간다
//   내려찍기: 2칸 안의 칸 하나를 골라, 그 칸 둘레(3×3) 적 모두에게 큰 피해, 기절
//
// 세계관 규칙
//   - 친구는 뒤틀린 자라 배워서가 아니라 본능으로 세포를 바꾼다. 모으지 않고 바로 나가며, 쓰는 순간 기사처럼 잠깐 하늘빛(제트점토)으로 번쩍인다 (57번)
//     → 모으기(charge)가 없다. 빛은 flashGlow(이펙트 포함)
//   - 세포를 본능으로 바꿔 뿜으므로 닳는 것이 없다. 대가는 굶주림 하나다
//
// 약점
//   - 지시 실패: 친구는 아직 생존 본능뿐이라 쓸 때마다 확률로 말을 안 듣는다. 굶주릴수록 더 안 듣는다
//   - 굶주림: 쓸 때마다 오른다. 60 이상이면 내 차례마다 몸통을 갉아먹고, 100이면 팔이 아예 멈춘다

import { noteLimbLoss } from '../units/limbStory';
import { J } from '../core/korean';
import { eventRandom, chance, rpick } from '../core/random';
import { B, H, I, W, bidA, indoor, insideTownWalls, pass } from '../map/map';
import { D8 } from '../map/path';
import { P, pMonster } from '../player/player';
import { render } from '../render/render';
import type { Attack } from './attacks';
import { CB, type Fighter, blog, fighterAt, flashGlow, hit, opponents } from './combat';
import { trail } from './effects';
import { unitAt } from './grid';
import { log } from '../ui/log';
import { armObey } from '../prologue/ch6';
import { isFoeUnit, type Unit } from '../units/awareness';
import { staminaCap } from '../player/limbLoss';

const DASH_LEN = 10;
/** 내려찍기: 고른 칸에서 이만큼 둘레까지 맞는다 (1 = 3×3) */
export const SLAM_R = 1;
const HUNGER_PER_USE = 12;
const HUNGER_BITE = 60; // 이만큼 굶주리면 차례마다 몸통을 갉아먹는다
const HUNGER_STOP = 100; // 이만큼 굶주리면 팔이 멈춘다
const JET: [number, number, number] = [120, 200, 255]; // 제트점토 변환의 하늘빛

/**
 * 성 안에서는 소매를 내려 오른팔을 감춘다: 푸른 불꽃과 굉음은 숨길 수 없다. 뒤틀린 자와 맞붙을 때만 걷는다 (2026-12-29 사용자 설정).
 * 건물 안 방은 지도 아래쪽에 따로 있으므로 그 건물의 문으로 본다
 */
export function armHidden(foes: Unit[]): boolean {
  const [x, y] = (indoor(P.x, P.y) && B[bidA[I(P.x, P.y)]]?.door) || [P.x, P.y];
  return insideTownWalls(x, y) && !foes.some((f) => isFoeUnit(f) && f.kind === 'tw');
}

/** 오른팔 스킬을 쓸 수 있나 (묶여 있고, 굶주려 멈추지 않았고, 주인공이 사람 모습이고, 감춰야 하는 자리가 아니다) */
export const armReady = () => !!P.arm && P.arm.hunger < HUNGER_STOP && !pMonster() && !(CB && armHidden(opponents(CB.pc).map((f) => f.ref as Unit)));

/** 전투 버튼에 붙는 오른팔 스킬 */
export function armAttacks(): Attack[] {
  if (!armReady()) return [];
  return [
    { n: '분사 돌진', range: DASH_LEN, dmg: [4, 6], acc: 90, arm: 'dash' },
    { n: '내려찍기', range: 2, dmg: [7, 10], acc: 85, stun: 0.5, arm: 'slam' },
  ];
}

/** 이 방향(dx, dy)으로 돌진하면 지나갈 칸들. 벽·물·지도 끝에서 멈춘다 */
export function dashLine(dx: number, dy: number): { x: number; y: number }[] {
  const out = [];
  for (let k = 1; k <= DASH_LEN; k++) {
    const x = P.x + dx * k;
    const y = P.y + dy * k;
    if (x < 0 || y < 0 || x >= W || y >= H || !pass(x, y)) break;
    out.push({ x, y });
  }
  return out;
}

/** 분사 돌진으로 노릴 수 있는 적: 8방향 곧은 줄 위, 10칸 안, 사이에 벽이 없는 적 */
export function dashTargets(): Fighter[] {
  if (!CB) return [];
  const pc = CB.pc;
  const out: Fighter[] = [];
  for (const [dx, dy] of D8) {
    for (const c of dashLine(dx, dy)) {
      const f = fighterAt(c.x, c.y);
      if (f && f.side !== pc.side) out.push(f);
    }
  }
  return out;
}

/** 지시 실패 확률: 기본 15%, 굶주림 100에서 55%. 깨어난 싸움 동안은 엇나가지 않는다 */
const disobeyChance = () => (awake ? 0 : (0.15 + (P.arm?.hunger ?? 0) / 250) * armObey()); // 먹여서 욕구 단계가 오르면 덜 엇나간다 (prologue/ch6.ts)

/**
 * 깨어남 (프롤로그 5장): 주인공이 처음 크게 다친 순간, 묶인 친구가 생존 본능으로 덤벼든다.
 * 둘레 2칸 안 적을 모두 치고 반드시 기절시킨다. 이 싸움이 끝날 때까지 지시를 어기지 않는다.
 * 본능으로 바로 나간다. 모으는 틈 없이 잠깐 번쩍인다(57번)
 */
let awake = false;
export function setArmAwake(on: boolean) {
  awake = on;
}
export function armAwaken() {
  if (!CB || !P.arm) return;
  awake = true;
  const name = P.arm.name;
  flashGlow(CB.pc, JET);
  blog(`무릎이 꺾이는 순간, 오른팔의 ${J(name, '이', '가')} 스스로 솟구친다. 하늘빛이 한 번 번쩍이고 끝난다. 모으는 틈도 없었다.`);
  const blow: Attack = { n: '오른팔의 첫 일격', range: 2, dmg: [5, 7], acc: 1000, stun: 1, arm: 'slam' };
  const near = opponents(CB.pc).filter((o) => Math.max(Math.abs(o.ref.x - P.x), Math.abs(o.ref.y - P.y)) <= 2);
  if (!near.length) blog('곁에는 아무도 없다. 오른팔이 허공을 할퀴고 돌아온다.');
  for (const o of near) hit(CB.pc, blow, o);
  blog(`${J(name, '이', '가')} 네 몸을 지킨다. 이 싸움이 끝날 때까지 오른팔은 네 말을 듣는다.`);
  render();
}

/**
 * 오른팔 스킬 하나를 쓴다 (차례 끝내기는 부르는 쪽에서).
 * at = 겨냥한 칸 (돌진은 그쪽 방향, 내려찍기는 그 칸 둘레)
 */
export function armStrike(a: Attack, at: { x: number; y: number }) {
  if (!CB || !P.arm) return;
  const arm = P.arm;
  arm.hunger = Math.min(HUNGER_STOP, arm.hunger + HUNGER_PER_USE);
  const friend = arm.name;

  if (chance(disobeyChance())) {
    // 말을 듣지 않는다: 셋 중 하나
    const r = eventRandom();
    if (r < 0.4) {
      blog(`오른팔의 ${J(friend, '이', '가')} 꿈틀대기만 한다. 말을 듣지 않는다.`);
    } else if (a.arm === 'dash' || r < 0.7) {
      const [dx, dy] = rpick(D8);
      blog(`오른팔이 제멋대로 분사한다. 엉뚱한 쪽으로 끌려간다.`);
      dash({ ...a, n: '분사 돌진', arm: 'dash' }, dx, dy);
    } else {
      blog(`오른팔이 아무도 없는 땅을 내려찍는다. 흙이 튄다.`);
    }
    hungerNote();
    return;
  }

  if (a.arm === 'dash') dash(a, Math.sign(at.x - P.x), Math.sign(at.y - P.y));
  else {
    flashGlow(CB.pc, JET);
    blog(`오른팔이 하늘빛으로 번쩍이며 솟구쳤다가 내려찍는다.`);
    const struck = opponents(CB.pc).filter((o) => Math.max(Math.abs(o.ref.x - at.x), Math.abs(o.ref.y - at.y)) <= SLAM_R);
    if (!struck.length) blog('아무도 없는 땅이 패인다.');
    for (const o of struck) hit(CB.pc, a, o);
  }
  hungerNote();
}

/** (dx, dy) 쪽으로 돌진: 줄 위의 적을 모두 치고, 마지막 빈 칸에 내려선다 */
function dash(a: Attack, dx: number, dy: number) {
  if (!CB) return;
  const line = dashLine(dx, dy);
  // 본능의 변환: 잠깐 하늘빛으로 번쩍인다 (분사 자체도 제트점토라 하늘빛이다)
  flashGlow(CB.pc, JET);
  blog(`오른팔의 분사구에서 하늘빛이 터진다. 모으는 틈은 없었다.`);
  let land: { x: number; y: number } | null = null;
  const struck: Fighter[] = [];
  for (const c of line) {
    const f = fighterAt(c.x, c.y);
    if (f && f.side !== CB.pc.side) struck.push(f);
    else if (!unitAt(c.x, c.y, P)) land = c; // 아무도 없는 칸에만 내려설 수 있다
  }
  for (const f of struck) if (!f.dead) hit(CB.pc, a, f);
  // 지나간 줄에 하늘빛 꼬리가 잠깐 남는다 (출발 칸 → 내려선 칸, 못 내려서면 분사가 닿은 끝까지)
  const end = land ?? line[line.length - 1];
  if (end) trail({ x: P.x, y: P.y }, end, JET);
  if (land) {
    P.x = land.x;
    P.y = land.y;
    P.facing = [dx, dy];
    blog(`${line.indexOf(land) + 1}칸을 끌려가 내려선다.`);
  } else blog('내려설 자리가 없어 제자리로 튕겨 돌아온다.');
  render();
}

function hungerNote() {
  const h = P.arm?.hunger ?? 0;
  if (h >= HUNGER_STOP) blog('오른팔이 축 늘어진다. 굶주려서 더는 움직이지 않는다.');
  else if (h >= HUNGER_BITE) blog(`오른팔이 허기로 떨린다. (굶주림 ${h})`);
}

/** 내 차례가 올 때: 굶주린 오른팔이 몸통을 갉아먹는다 */
export function armTurnStart() {
  if (!P.arm || P.arm.hunger < HUNGER_BITE) return;
  const torso = P.body['몸통'];
  torso.hp = Math.max(1, torso.hp - 1); // 굶주림만으로는 죽지 않는다
  blog('오른팔이 허기에 살을 파고든다. 몸통 체력 -1.');
}

/** 싸움이 끝난 뒤: 오른팔이 허기로 꿈틀대고 체력을 갉아먹는다 ("먹여야 한다"가 여기서 생긴다) */
export function armAfterCombat() {
  if (!P.arm || P.arm.hunger < 30) return;
  const torso = P.body['몸통'];
  torso.hp = Math.max(1, torso.hp - 2);
  P.stamina = Math.min(P.stamina, staminaCap(P));
  log(`싸움이 끝나자 오른팔의 ${J(P.arm.name, '이', '가')} 허기로 꿈틀댄다. 살을 물어뜯는다. 먹여야 한다.`);
}

/**
 * 오른팔을 자르고 그 자리에 뒤틀린 친구를 묶는다 (5장, 철의 기사의 벌).
 * hunger = 처음 굶주림
 */
export function bindFriend(name: string, hunger = 0) {
  P.body['오른팔'].hp = 0;
  noteLimbLoss(P.body, '오른팔', { how: 'punished', foe: '철의 기사' });
  P.body.trans['오른팔'] = false;
  P.arm = { name, hunger };
}
