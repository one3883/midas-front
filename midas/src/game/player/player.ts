// 플레이어(너) 객체와 간단한 질문들.

import { INV_LAYOUT, padHotbar, startingInventory } from './inventory';
import { G } from '../core/state';
import type { Player, PlayerBody } from '../core/types';
import { houses, indoor } from '../map/map';
import { makeBody } from '../units/body';
import { inferGender, newName } from '../units/people';

/** 플레이어. initPlayer()가 만든다 */
export let P: Player;
export const PROLOGUE_NAME = '미카';

/**
 * 지금 쫓겨 달아나는 중인가 (4장 밤 추격, 자유 시작의 금광인 도주).
 * P.fugitive는 신분이라 숨어 지내는 6장('ch6')과 본편('main')에서도 켜진 채다. 그때는 제 집에서 이웃과 섞여 사므로,
 * 이웃이 주인공을 찾아오는 일은 신분이 아니라 이것으로 거른다.
 */
export const onTheRun = () => P.fugitive && P.story !== 'ch6' && P.story !== 'main';

/** 마을 사람들을 다 만든 다음에 부른다 (이름도 씨앗 난수로 뽑기 때문) */
export function initPlayer() {
  const body = makeBody() as PlayerBody;
  body.trans = {}; // 변환으로 굳은 부위 기록
  const home = houses[5]; // h6
  const name = newName();
  P = {
    isPlayer: true,
    body,
    name,
    gender: inferGender(name),
    age: 19,
    home,
    x: 0,
    y: 0,
    mat: null,
    matKind: null,
    stage: 1,
    skill: 0,
    exp: { level: 0, have: 0 },
    skillTier: 0,
    form: 'human',
    pilgrim: false,
    nameless: false,
    gone: false,
    registered: false,
    fugitive: false,
    doll: 0,
    bracelet: 0,
    hair: 0,
    hairCD: -99,
    title: '',
    hiddenMat: null,
    revealed: false,
    bondTalk: {},
    hunger: 0,
    full: 80,
    ateDay: -1,
    breakfastDay: -1,
    dinnerDay: -1,
    stress: 0,
    affl: null,
    offenses: 0,
    jailedUntil: 0,
    murders: 0,
    hiddenMurders: 0,
    bounty: 0,
    wantedLevel: 0,
    seenTwisted: false,
    envAcc: 0,
    squatLog: -1,
    inv: padHotbar(startingInventory()),
    invLayout: INV_LAYOUT,
    startTools: true,
    knownRecipes: [],
    hand: 0,
    arm: null,
    facing: [0, 1],
    canWater: 0,
    stamina: 100,
    maxStamina: 100,
    excalibur: 0,
    skyCloak: 0,
    skeletonKey: 0,
    endlessCan: 0,
    soap: 0,
    rubberBand: 0,
    limbs: [],
    fishSkill: 0,
    matParts: [],
  };
  [P.x, P.y] = home.beds![1];
}

/** 지금 뒤틀린 모습인가 */
export const pMonster = () => P.form === 'twisted';

/** 바깥에 있는 사람들 (적이 노릴 수 있는 대상) */
export const humans = () => [...G.npcs, ...(P.gone ? [] : [P])].filter((h) => !indoor(h.x, h.y));

/** 글에 쓸 플레이어 이름 */
export const pname = () => (P.nameless ? '이름 없는 것' : P.name);

/** 바라보는 바로 앞 칸에 선 유닛 (list 가운데서). 말 걸기·공격이 이 상대부터 고르고, 화면엔 흰 테두리 (render.ts) */
export function facingUnit<T extends { x: number; y: number }>(list: T[]): T | undefined {
  const x = P.x + P.facing[0];
  const y = P.y + P.facing[1];
  return list.find((u) => u.x === x && u.y === y);
}
