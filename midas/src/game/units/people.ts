// 마을 사람(NPC) 만들기와 공통 도구.

import { J } from '../core/korean';
import { R, pick, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, Npc, Person } from '../core/types';
import { guardH, houses, pillarH } from '../map/map';
import { digGrave } from '../map/traces';
import { log } from '../ui/log';
import { makeBody } from './body';

// ───────── 이름 ─────────
const S1 = '도하미서윤재은태소진린오세무가보해강수온'.split('');
const S2 = '랑결솔빈후담운별슬림겸늘들음아율람설혁돌'.split('');
/** 이미 쓴 이름 (같은 이름이 두 번 나오지 않게) */
export const usedNames = new Set<string>();
export function newName(): string {
  let n: string;
  // 방문객이 두 글자 이름을 모두 사용하면 다음 묶음으로 넘어간다.
  let prefix = '';
  let group = Math.floor(usedNames.size / (S1.length * S2.length));
  while (group > 0) {
    group--;
    prefix = S1[group % S1.length] + prefix;
    group = Math.floor(group / S1.length);
  }
  do {
    n = prefix + pick(S1) + pick(S2);
  } while (usedNames.has(n));
  usedNames.add(n);
  return n;
}

// ───────── 재질 ─────────

/** 어른 NPC가 가질 수 있는 재질 (심판에서 판정받은 것) */
export const MATS = ['화강암', '모래', '진흙', '석회석', '이끼 낀 돌', '기름', '연기', '근육', '뼈', '소금', '잿가루', '점토', '심판관도 몰랐다는 무언가'];

/** 재질별 빛깔 (변환할 때 나는 빛, 뒤틀린 자의 갑옷 색) */
export const MAT_COLOR: Record<string, number[]> = {
  '불': [255, 120, 40], '강철': [180, 200, 220], '전기': [240, 245, 170], '화강암': [180, 175, 170], '모래': [230, 210, 150],
  '진흙': [160, 110, 70], '석회석': [225, 225, 210], '이끼 낀 돌': [120, 170, 110], '기름': [130, 110, 60], '연기': [175, 175, 185],
  '근육': [210, 90, 90], '뼈': [235, 225, 200], '소금': [240, 240, 240], '잿가루': [150, 150, 150], '점토': [200, 140, 100],
  '심판관도 몰랐다는 무언가': [170, 140, 255], '금': [255, 210, 80], '쇠': [170, 120, 90], '제트점토': [120, 200, 255],
};

/** 토석 계열: 손을 굳히면 강꾼이 될 수 있다 */
export const EARTH = ['화강암', '모래', '진흙', '석회석', '이끼 낀 돌', '점토'];
/** 굳힌 몸을 잘라 팔 수 있는 재질 */
export const SELLABLE = ['기름', '소금', '뼈', '근육'];
/** 싸울 줄 아는 직업 */
export const FIGHTERS = ['경비병', '헌터', '상단 호위', '기사', '경비대장'];

// ───────── 사람 만들기 ─────────

/**
 * NPC 하나를 만들어 G.npcs에 넣는다.
 * ※ 씨앗 난수를 쓰는 순서: 이름 → 재질 → 성향 다섯 → 집 안 자리. 순서를 바꾸면 마을이 달라진다.
 */
export function mk(job: string, home: Building, age: number, extra: Partial<Npc> = {}): Npc {
  const n: Npc = {
    id: G.nextId++,
    name: newName(),
    job,
    home,
    age,
    mat: job === '아이' || job === '학생' ? '아직 모름 (심판 전)' : pick(MATS),
    tr: { 세뇌: R(101), 양심: R(101), 생존: R(101), 야망: R(101), 유대: R(101) },
    met: false,
    key: null,
    path: [],
    wait: 0,
    anchor: null,
    glow: false,
    body: makeBody(),
    knots: 0,
    x: 0,
    y: 0,
    ...extra,
  };
  [n.x, n.y] = pick(home.floors);
  G.npcs.push(n);
  return n;
}

/** 어른 나이 22~61 */
const ad = () => 22 + R(40);

/**
 * 게임 시작 때 마을 사람들을 만든다.
 * 집 h1~h10에 누가 사는지가 여기 적혀 있다. h6이 플레이어 집.
 */
export function initPeople() {
  const [h1, h2, h3, h4, h5, h6, h7, h8, h9, h10] = houses;
  mk('농부', h1, ad());
  mk('농부', h1, ad());
  const kidA = mk('학생', h1, 19);
  mk('상인', h2, ad());
  mk('상인', h2, ad());
  const kidC = mk('학생', h2, 19);
  mk('흙꾼', h3, ad());
  mk('농부', h3, ad());
  const kidB = mk('학생', h3, 19);
  mk('경비병', h4, ad(), { shift: 'day' });
  mk('교사', h4, ad());
  mk('헌터', h5, ad()); // 하급 헌터: 사흘 이슬(희귀)은 없다
  const kidD = mk('학생', h5, 19);
  mk('농부', h6, ad());
  mk('농부', h6, ad());
  mk('경비병', h7, ad(), { shift: 'night' });
  G.culprit = mk('보온석 관리인', h7, 30 + R(30)); // 기둥 살해 사건의 진범 (village/mystery.ts)
  mk('상인', h8, ad());
  mk('흙꾼', h9, ad());
  mk('농부', h9, ad());
  mk('헌터', h10, ad(), { item: '바람통 팔찌' });
  // 기둥은 심판 몇 달 전 살해당했다. 세계에서 빼고 분지 서쪽에 묻어 둔다
  G.pillar = mk('기둥', pillarH, 298, { mat: '기름진 흙' });
  removeNpc(G.pillar);
  digGrave(`기둥 ${G.pillar.name}`);
  // 기둥의 집에는 손자(기둥 가문)만 남았다
  G.heir = mk('기둥 가문', pillarH, 74 + R(40));

  // 집집마다 처음 가진 돈
  for (const h of houses) {
    h.money = 6 + R(14);
    h.hunger = 0;
    h.noStone = false;
  }
  h5.money = 10;
  h6.money = 4;
  pillarH.money = 9999;
  pillarH.hunger = 0;

  // 플레이어 식구는 처음부터 아는 사이
  for (const n of family(h6)) {
    n.bond = 40;
    n.met = true;
    n.attitude = '우호';
  }
  G.captain = mk('경비대장', guardH, 46, { mat: '강철 (2단계)' });

  // 같은 반 아이 넷
  G.students = [kidA, kidB, kidC, kidD];
  for (const k of G.students) {
    k.bond = 15;
    k.met = true;
  }
}

// ───────── 공통 도구 ─────────

/** 집 h에 사는 사람들 */
export const family = (h: Building) => G.npcs.filter((n) => n.home === h);

/** 글에 쓸 이름. 이름을 모르면 "이름 모를 농부"처럼 부른다 */
export const who = (n: Person) =>
  n.isPlayer ? '너' : n.met ? n.name : n.job === '기둥' ? '기둥 어르신' : `이름 모를 ${n.job}`;

/** 세계에서 NPC를 뺀다 (떠남, 죽음, 붙잡힘) */
export function removeNpc(n: Npc) {
  G.npcs = G.npcs.filter((x) => x !== n);
  if (G.sel === n) G.sel = null;
}

/**
 * 죽은 자리에 시체를 남기는 함수. map/corpses.ts의 dropCorpse를 main.ts가 끼워 넣는다
 * (이 파일이 corpses.ts를 바로 import하면 corpses → 기력 → 프롤로그 → 이 파일로 모듈이 돌고 돌아 MAT_COLOR를 쓰기 전에 읽게 된다)
 */
export const deathHook: { drop: (n: Npc, cause: string) => void } = { drop: () => {} };

/** NPC가 죽는다. 그 자리에 시체가 남는다. 식구가 묻거나 경비병이 태울 때까지 (map/corpses.ts) */
export function npcDie(n: Npc, cause: string) {
  removeNpc(n);
  deathHook.drop(n, cause);
  G.lastDeadName = n.met ? n.name : `${n.job} ${n.name}`;
  log(`${n.job} ${J(n.name, '이', '가')} ${cause} 숨이 멎었다.`);
  if (n.job === '경비병') G.guardLostDay = dayOf();
}

// ───────── 겉모습 ─────────
const HAIRS = [[46, 32, 22], [24, 20, 18], [110, 58, 32], [70, 48, 30]];
const SKINS = [[232, 196, 160], [214, 170, 128], [186, 140, 100], [150, 108, 76]];

/** 머리색·피부색·(아이는) 옷 색을 정한다. 그림 그릴 때 쓴다 */
export function dress(n: Npc) {
  n.hair =
    n.job === '기둥' ? [236, 236, 228]
    : n.job === '기사' ? [168, 174, 188]
    : n.job === '경비병' || n.job === '경비대장' ? [150, 156, 166]
    : n.age > 360 ? [170, 166, 160] // 아무도 늙지 않는다. 연방이 서기 전 늙은 채 미다스를 받은 옛 세대만 머리가 희다
    : rpick(HAIRS);
  n.skin = rpick(SKINS);
  if (n.job === '아이') n.cloth = rpick([[196, 186, 164], [150, 170, 190], [190, 150, 140], [170, 180, 130]]);
}
