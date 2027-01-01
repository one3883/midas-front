// 마을 사람(NPC) 만들기와 공통 도구.

import { relicHook } from '../village/scenes';
import { J } from '../core/korean';
import { R, hash01, pick, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, Gender, GriefCause, Npc, Person } from '../core/types';
import { B, firstOpenFloor, fishHouse, generalStore, addInnLoft, houses, lodgeH, lordH, NEW_HOMES, parentsH, pass, pillarH, prostheticH, VISIT, wizardH } from '../map/map';
import { migrantPurse } from '../rules/lodging';
import { LONER_LODGE_GROUP, LONER_MAT, LONER_NAME } from '../village/loner';
import { PARTY_HOME_NAME, PARTY_LODGE_GROUP, PARTY_NAMES, PARTY_START_PURSE } from '../village/questParty';
import { addChronicle, findPersonalCause } from '../village/chronicle';
import { addLifeMoment } from '../village/playerLife';
import { digGrave } from '../map/traces';
import { log } from '../ui/log';
import { EXTRA_ADULTS, EXTRA_ORDER, HOUSEHOLDS } from '../village/households';
import { initLifeStories, addHouseholdMembers } from '../village/lifeStories';
import { furnishInnLoft, reshapeHomes } from '../village/townRoles';
import { BANDAGE_EXTRA_DAYS, makeBody, markBandage, upgradeBody, type BodyTier } from './body';
import { isCrafted } from './crafted';
import { PLAYER_ID, rememberAlone } from './thoughts';
import { blameForRoad, blameLeader } from '../village/traces';
import { P } from '../player/player';
import { heldRelic } from '../player/relics';
import { RESIDENT_MATS, matLabel, residentMat } from './residentMats';
import { awareOf } from '../village/awareness';

// ───────── 이름 ─────────
export const MALE_NAMES = [
  '가렌', '가브리', '가웨인', '개럿', '개빈', '고드릭', '고드윈', '그랜트', '그레고르', '기데온',
  '길버트', '길리엄', '나단', '네이선', '노아', '닐', '다몬', '다미안', '다린', '달튼',
  '대런', '데릭', '데이먼', '도리안', '도미닉', '드레이크', '디트릭', '라몬', '라일', '라파엘',
  '란셀', '랜던', '랜들', '레나드', '레노', '레오', '레오닉', '레온', '레이', '레이먼',
  '레이프', '로건', '로난', '로데릭', '로렌', '로렌스', '로빈', '로완', '롤란', '루도빅',
  '루디', '루벤', '루이스', '루카', '루카스', '루시안', '루퍼트', '리암', '린든', '마르코',
  '마르쿠스', '마리우스', '마일즈', '마틴', '말콤', '메릭', '모건', '모리스', '모티머', '미카엘',
  '밀로', '바르트', '바스티안', '바이런', '발렌', '발터', '버나드', '베네딕트', '베른', '베일',
  '보두앵', '보리스', '브람', '브랜던', '브렌', '브로디', '브루노', '빅터', '빌렘', '사무엘',
  '사이러스', '사이먼', '세드릭', '세바스', '세베린', '소렌', '솔로몬', '스테판', '시몬', '시릴',
  '아라릭', '아렌', '아르노', '아르덴', '아르투르', '아모스', '아벨', '아론', '아이작', '안톤',
  '알릭', '알빈', '알프레드', '에단', '에드먼드', '에런', '에릭', '에반', '에이든', '오스발트',
  '오스윈', '오스카', '오웬', '올리버', '요한', '이반', '이안', '제라드', '제런', '제롬',
  '제프리', '줄리안', '칼리오', '카엘', '카일', '칼렙', '케인', '코너', '코린', '콘라드',
  '클로드', '테오', '토마스', '토빈', '트리스탄', '패트릭', '페린', '펠릭스', '하란', '휴고',
];
export const FEMALE_NAMES = [
  '가브리엘라', '갈리아', '그레이스', '그레타', '글로리아', '나디아', '나탈리', '노라', '니나', '니콜',
  '다나', '다리아', '도로테아', '델라', '도라', '도로시', '라라', '라니아', '라비나', '라이아',
  '레나', '레베카', '레이나', '레이첼', '레아', '레티시아', '로라', '로레나', '로리', '로사',
  '로잘린', '로즈', '루나', '루시아', '루시', '루이자', '리디아', '리라', '리아', '릴리',
  '릴리안', '마가렛', '마들렌', '마렌', '마르타', '마리', '마리아', '마리안', '마야', '메이',
  '마티나', '멜라니', '멜리사', '모나', '모이라', '미라', '미레나', '미리암', '미아', '밀라',
  '밀리', '발레리', '베라', '베로니카', '베아트리체', '벨라', '보나', '브리아', '브리짓', '비비안',
  '사라', '사비나', '샤를로트', '세라', '세레나', '세린', '세실리아', '셀레나', '셀마', '셀린',
  '소냐', '소피아', '스텔라', '시빌', '실비아', '아그네스', '아델', '아델라', '아드리아', '아라벨',
  '아스트리드', '아리안', '아린', '아멜리아', '아이리스', '알레나', '알리사', '알마', '앨리스', '에바',
  '에블린', '에스더', '에스텔', '에이다', '에밀리', '엘라', '엘레나', '엘로이즈', '엘리나', '엘리사',
  '엘린', '엘사', '오델리아', '오드리', '오필리아', '올리비아', '요안나', '우르술라', '유디트', '이네스',
  '이레네', '이리스', '이사벨', '이솔데', '이브', '제나', '조안나', '조세핀', '줄리아', '줄리엣',
  '카밀라', '카산드라', '카타리나', '칼라', '케이트', '클라라', '클레어', '타린', '타티아나', '테레사',
  '테사', '포샤', '프레야', '프리다', '플로라', '피오나', '한나', '헬레나', '호노라', '힐다',
];
const FIRST_NAMES = [...MALE_NAMES, ...FEMALE_NAMES];
const LAST_NAMES = [
  '밀러', '스미스', '베커', '태너', '쿠퍼', '포터', '피셔', '카터', '테일러', '소이어',
  '애쉬', '우드', '스톤', '힐', '브룩', '리드', '그린', '그레이', '블랙', '화이트',
  '호크', '울프', '크로우', '스펜서',
];
// 토벌대에게 내준 이름(2026-12-28)도 옛 저장의 주민이 쓰고 있을 수 있어 성별은 그대로 알아본다
const MALE_SET = new Set([...MALE_NAMES, '카스퍼']);
const FEMALE_SET = new Set([...FEMALE_NAMES, '다프네', '메이브', '아리아']);

/** 이름 또는 ID로 성별을 판별한다 (이름이 없으면 남성/여성 반반) */
export function inferGender(name?: string, fallbackId = 0): Gender {
  if (name) {
    const first = name.split(' ')[0];
    if (MALE_SET.has(first)) return 'M';
    if (FEMALE_SET.has(first)) return 'F';
  }
  return fallbackId % 2 === 0 ? 'M' : 'F';
}

/** 이미 쓴 이름 (같은 이름이 두 번 나오지 않게) */
export const usedNames = new Set<string>();
/** pool: 남자·여자가 정해진 사람은 MALE_NAMES / FEMALE_NAMES에서 고른다 */
export function newName(pool: string[] = FIRST_NAMES): string {
  // 기본 이름 풀을 먼저 쓰고, 방문객 등으로 모두 소진되면 성씨를 붙여 조합한다.
  const unused = pool.filter((x) => !usedNames.has(x));
  let n: string;
  if (unused.length) {
    n = pick(unused);
  } else {
    let tries = 0;
    do {
      n = `${pick(pool)} ${pick(LAST_NAMES)}`;
      tries++;
    } while (usedNames.has(n) && tries < 64);
    if (usedNames.has(n)) n = `${n} ${usedNames.size}`;
  }
  usedNames.add(n);
  return n;
}

// ───────── 재질 ─────────

/** 어른 NPC가 가질 수 있는 재질 (심판에서 판정받은 것) */
export const MATS = ['화강암', '모래', '진흙', '석회석', '이끼 낀 돌', '기름', '연기', '근육', '뼈', '소금', '잿가루', '점토', '심판관도 몰랐다는 무언가'];

/** 교사의 재질. 교사는 연방이 능력을 따져 임명하므로 2단계까지 익힌 전쟁 재질이다 (사용자 결정 2026-12-27) */
export const TEACHER_MAT = '전기 (2단계)';
/** 철의 기사의 재질. 이름은 본편을 시작할 때 붙으므로(prologue/ch4.ts) 여기서는 사는 집으로 안다 */
export const KNIGHT_MAT = matLabel(RESIDENT_MATS['철의 기사']);
/** 점술사의 재질. 구슬이 아니라 수정으로 바꾼 두 눈으로 앞일을 본다 (사용자 결정 2026-12-28, 글은 data/lore/materials.json) */
export const TELLER_MAT = '미래가 보이는 수정';
/** 토벌대 카스퍼의 재질 (사용자 결정 2026-12-28) */
export const TRICK_MAT = '잔재주를 부리는 가루';
/** 이름을 바꾼 재질: 옛 이름 → 지금 이름 (save.ts가 옛 저장에 쓴다) */
export const RENAMED_MATS: Readonly<Record<string, string>> = { '미래를 보는 눈': TELLER_MAT, '기력': TRICK_MAT, '기력을 품는 밀랍': TRICK_MAT, '끊어지지 않는 실': '뻗어 나가는 강철' };

/** 재질별 빛깔 (변환할 때 나는 빛, 뒤틀린 자의 갑옷 색) */
export const MAT_COLOR: Record<string, number[]> = {
  '불': [255, 120, 40], '강철': [180, 200, 220], '전기': [240, 245, 170], '화강암': [180, 175, 170], '모래': [230, 210, 150],
  '진흙': [160, 110, 70], '석회석': [225, 225, 210], '이끼 낀 돌': [120, 170, 110], '기름': [130, 110, 60], '연기': [175, 175, 185],
  '근육': [210, 90, 90], '뼈': [235, 225, 200], '소금': [240, 240, 240], '잿가루': [150, 150, 150], '점토': [200, 140, 100],
  '심판관도 몰랐다는 무언가': [170, 140, 255], '금': [255, 210, 80], '쇠': [170, 120, 90], '제트점토': [120, 200, 255],
  // 주민 재질표에서 온 재질 (units/residentMats.ts)
  '썩지 않는 나무': [150, 110, 70], '바람을 가두는 수정': [170, 225, 225], '벌레가 꺼리는 연기': [165, 180, 150], '물을 끌어당기는 모래': [190, 190, 160],
  '빛을 모으는 유리': [245, 240, 205], '꺼지지 않는 잿가루': [205, 130, 95], '무게를 바꾸는 돌': [150, 155, 175], '뻗어 나가는 강철': [195, 210, 225],
  '불에 터지는 밀가루': [245, 235, 205], '허기를 달래는 꿀': [240, 185, 70], '열': [235, 130, 100], '짝을 부르는 자석쇠': [150, 120, 140],
  '소리를 가두는 조개껍데기': [240, 205, 195], '식지 않는 쇠': [220, 105, 65], '냄새를 지우는 이끼': [110, 150, 95], '거미줄': [215, 220, 230],
  '단단한 것을 녹이는 식초': [205, 190, 90], '피를 멎게 하는 이끼': [125, 165, 125], '졸음이 오는 가시': [135, 115, 165], '지워지지 않는 먹': [80, 80, 120],
  '불이 붙지 않는 솜': [240, 235, 225], '빛': [255, 250, 205], '물에 뜨는 돌': [185, 205, 215], '폭약': [205, 130, 60],
  '물에 젖지 않는 비늘': [130, 190, 200], '빛을 휘는 유리': [200, 215, 250], '거울 유리': [215, 225, 235], '허물': [225, 210, 185], '냉기': [215, 240, 255], '모양을 기억하는 점토': [205, 155, 125],
  '떨림을 전하는 구리': [205, 125, 80], '참나무': [165, 125, 80], '떨어지지 않는 아교': [200, 165, 105],
};

/** 토석 계열: 손을 굳히면 강꾼이 될 수 있다 */
export const EARTH = ['화강암', '모래', '진흙', '석회석', '이끼 낀 돌', '점토', '무게를 바꾸는 돌'];
/** 굳힌 몸을 잘라 팔 수 있는 재질 */
export const SELLABLE = ['기름', '소금', '뼈', '근육'];
/** 싸울 줄 아는 직업 */
export const FIGHTERS = ['경비병', '헌터', '숲 사냥꾼', '상단 호위', '기사', '경비대장'];

/** 전투 병력 등급: 일반 주민 < 경비·헌터·호위 < 기사·철의 기사·경비대장 */
export function fighterBodyTier(job: string, name?: string): BodyTier {
  if (name === '철의 기사' || job === '기사' || job === '경비대장') return 'elite';
  if (['경비병', '상단 호위', '헌터', '숲 사냥꾼'].includes(job)) return 'guard';
  return 'normal';
}

export function syncFighterBody(n: Npc) {
  upgradeBody(n.body, fighterBodyTier(n.job, n.name));
}

// ───────── 사람 만들기 ─────────

/**
 * NPC 하나를 만들어 G.npcs에 넣는다.
 * ※ 씨앗 난수를 쓰는 순서: 이름 → 재질 → 성향 다섯 → 집 안 자리. 순서를 바꾸면 마을이 달라진다.
 * roll: 나중에 더한 사람이 다른 주민의 난수를 밀지 않게, 씨앗 난수 대신 쓸 주사위 (addFortuneTeller)
 */
export function mk(job: string, home: Building, age: number, extra: Partial<Npc> = {}, roll: (n: number) => number = R): Npc {
  const pick = <T>(a: readonly T[]): T => a[roll(a.length)];
  const gender: Gender = extra.gender ?? (extra.name ? inferGender(extra.name, G.nextId) : roll(2) ? 'M' : 'F');
  const pool = gender === 'M' ? MALE_NAMES : FEMALE_NAMES;
  const n: Npc = {
    id: G.nextId++,
    name: extra.name ?? newName(pool),
    gender,
    portraitSeed: extra.portraitSeed ?? roll(1000000),
    job,
    home,
    age,
    mat: job === '아이' || job === '학생' ? '아직 모름 (심판 전)' : pick(MATS),
    tr: { 연방신뢰: roll(101), 인정: roll(101), 자기보호: roll(101), 야망: roll(101), 의리: roll(101), 사교성: roll(101) },
    met: false,
    key: null,
    path: [],
    wait: 0,
    anchor: null,
    glow: false,
    body: makeBody(fighterBodyTier(job, extra.name)),
    knots: 0,
    x: 0,
    y: 0,
    ...extra,
  };
  const openFloors = home.floors.filter(([x, y]) => pass(x, y));
  [n.x, n.y] = openFloors.length ? pick(openFloors) : firstOpenFloor(home);
  G.npcs.push(n);
  return n;
}

/** 직접 정한 이름을 다른 사람에게 또 주지 않는다 */
export const reserveName = (name: string) => { usedNames.add(name); };

/** 이미 만든 사람의 성별을 정하고 이름도 맞춘다. 세계 난수를 쓰지 않아 뒤에 생기는 일이 달라지지 않는다 */
export function settleGender(n: Npc, gender: Gender) {
  if (n.gender === gender) return;
  const taken = new Set([...G.npcs, ...G.students].map((o) => o.name));
  const free = (gender === 'M' ? MALE_NAMES : FEMALE_NAMES).filter((x) => !taken.has(x));
  n.gender = gender;
  n.name = free[Math.floor(hash01(n.id, 7, 13) * free.length)] ?? n.name;
  usedNames.add(n.name);
}

/** 경비대장 올리버는 마을 사람 편이다 (사용자 결정 2026-12-28, docs/residents.md) */
const CAPTAIN_LOYALTY = 92;
/** 올리버는 금발이다 (2026-12-29 사용자 결정). 자리를 이어받은 다른 대장은 아니다 */
export const OLIVER_HAIR: [number, number, number] = [210, 175, 80];
export const isOliver = (n: Pick<Npc, 'name' | 'job'>) => n.name === '올리버' && n.job === '경비대장';

/** 게임에 아이는 없다 (2026-12-28 사용자 결정). 예전에 아이를 만들던 자리에서 주사위만 굴리고 버린 사람들. dress도 자리를 지켜야 해서 남겨 둔다 */
const unborn: Npc[] = [];
function rollUnborn(home: Building, age: number): Npc[] {
  const n = mk('아이', home, age);
  removeNpc(n);
  unborn.push(n);
  return [];
}
/** 새 판의 머리색·피부색 (initVillage.ts). 버린 사람 몫의 주사위도 제 차례에 굴려, 뒤에 만든 사람의 모습이 바뀌지 않는다 */
export function dressAll() {
  for (const n of [...G.npcs, ...unborn].sort((a, b) => a.id - b.id)) dress(n);
  unborn.length = 0;
}

/** 어른 나이 22~61 */
const ad = () => 22 + R(40);

/**
 * 게임 시작 때 16가구 59명(어른 43명 + 학생 15명 + 주인공 1명)을 만든다.
 * '현자의 집'은 마법사가 살해된 빈집으로 비워 둔다.
 */
export function initPeople() {
  const byName = new Map(houses.map((h) => [h.name, h]));
  const students: Npc[] = [];
  let friendKid: Npc | null = null;
  unborn.length = 0;
  G.captain = null;
  G.culprit = null as unknown as Npc;

  for (const spec of HOUSEHOLDS) {
    const h = byName.get(spec.buildingName);
    if (!h) throw new Error(`가구에 연결할 건물을 찾을 수 없다: ${spec.buildingName}`);
    h.money = spec.initialMoney;
    h.hunger = 0;
    h.noStone = false;
    h.tier = spec.tier;
    h.householdLabel = spec.label;
    h.livestock = { ...spec.livestock };

    for (const a of spec.adults) {
      const age = a.culprit ? 30 + R(30) : a.captain ? 46 : a.job === '영주' ? 370 + R(30) : ad();
      const extra: Partial<Npc> = {};
      if (a.gender) extra.gender = a.gender;
      if (a.shift) extra.shift = a.shift;
      if (a.item) extra.item = a.item;
      if (a.captain) extra.mat = '강철 (2단계)';
      if (a.job === '교사') extra.mat = spec.buildingName === '철의 기사 집' ? KNIGHT_MAT : TEACHER_MAT;
      const n = mk(a.job, h, age, extra);
      if (a.culprit) G.culprit = n;
      if (a.captain) {
        G.captain = n;
        n.tr.의리 = CAPTAIN_LOYALTY; // 뽑은 값을 덮는다. 난수 순서는 그대로다
      }
    }

    if (!spec.playerAsStudent) {
      const kid = mk('학생', h, 19);
      if (!friendKid && spec.buildingName === '농가') friendKid = kid;
      students.push(kid);
    }
  }

  // 마법사는 심판 몇 달 전 살해당했다. 혼자 살던 사람이라 빈집(0명)으로 둔다
  G.pillar = mk('현자', pillarH, 298, { mat: '기름진 흙' });
  removeNpc(G.pillar);
  digGrave(`마법사 ${G.pillar.name}`);
  removeNpc(mk('현자 가문', pillarH, 74 + R(40))); // 없던 사람이다. 뒤에 만드는 주민의 이름과 번호가 바뀌지 않게 부르고 버린다
  pillarH.money = 0;
  pillarH.hunger = 0;
  pillarH.householdLabel = '현자 일가 빈집';

  // 주인공이 얹혀사는 농가 식구 2명은 처음부터 아는 사이
  const playerHome = houses[5];
  for (const n of family(playerHome)) {
    n.bond = 30;
    n.met = true;
    n.attitude = '우호';
  }

  // {친구}가 G.students[0]에 오도록 정렬한다 (방앗간 옆 농가 학생 우선)
  G.students = friendKid ? [friendKid, ...students.filter((s) => s !== friendKid)] : students;
  for (const k of G.students) {
    k.bond = 15;
    k.met = true;
  }
  addShopFamily();
  addFisherFamily();
  addWizardFamily();
  addProstheticMaker();
  addCarpenterFamily();
  reshapeHomes(); // 집마다 하는 일 (village/townRoles.ts)
  markLordHouses();
  addInnLoft();
  furnishInnLoft();
  initLifeStories();
}

/**
 * 새 판: 재질표에 있는 어른의 재질을 표대로 덮어쓴다. 학생은 심판 날 안다 (village/judgment.ts judgeKid).
 * mk가 뽑은 재질을 버리는 것은 씨앗 난수 순서를 지키기 위해서다. 마법사 살해범은 뽑힌 재질도 보고 고르므로
 * (village/mystery.ts initMysteryCase) 그 뒤에 불러야 범인이 전과 같다 (initVillage.ts). 옛 저장에는 부르지 않는다
 */
export function applyResidentMats() {
  for (const n of G.npcs) {
    const spec = n.mat.startsWith('아직') || n.outsider || n.partyRole ? undefined : residentMat(n.name);
    if (spec) n.mat = matLabel(spec);
  }
}

/**
 * 새 판: 식구 없는 빈집은 영주 소유다 (가게로 옮겨 간 네 일가의 옛 집 등). 이주민이 영주에게 값을 치르고 산다
 * (village/lodging.ts buyLordHouse). 주인공 집, 6장에 부모가 옮겨 갈 부모님 집,
 * 내려온 마법사의 집, 외지인 숙소는 빼고, 남은 돈은 0으로 둔다.
 */
export function markLordHouses() {
  const keep = new Set<Building | null>([parentsH, pillarH, lodgeH]);
  for (const h of houses) {
    if (keep.has(h) || h.name === '주인공 집' || h.name === PARTY_HOME_NAME || family(h).length) continue;
    h.lordOwned = true;
    h.householdLabel = '영주 소유 빈집';
    h.money = 0;
  }
}

/** 헛간 자리의 빈집 둘이 생기기 전 저장(번호 자리만 있던 판): 아무도 안 살면 영주 소유 빈집으로 적는다 (save.ts). 이미 적힌 집은 건드리지 않는다 */
export function claimNewHomes() {
  for (const h of NEW_HOMES) {
    if (h.lordOwned || h.householdLabel || h === P.home || family(h).length) continue;
    h.lordOwned = true;
    h.householdLabel = '영주 소유 빈집';
    h.money = 0;
  }
}

/**
 * 수레 공방 옆 잡화점 식구. 셋이 새벽·낮·밤으로 나눠 계산대를 지킨다 (units/schedule.ts shopPlan).
 * 새 판(initPeople)과, 이 식구가 생기기 전에 저장한 판을 불러올 때(save.ts) 부른다.
 */
export function addShopFamily(): Npc[] {
  return [
    mk('잡화점 주인', generalStore, 60 + R(80), { shift: 'day', gender: 'M', name: newName(MALE_NAMES) }),
    mk('잡화점 안주인', generalStore, 60 + R(80), { shift: 'dawn', gender: 'F', name: newName(FEMALE_NAMES) }),
    mk('잡화점 아들', generalStore, 21 + R(6), { shift: 'night', gender: 'M', name: newName(MALE_NAMES) }),
  ];
}

/**
 * 성 안 주인공 집 오른쪽 낚시꾼의 집에 사는 낚시꾼 부부(성 안 호수에서 고기를 잡는다) (기존 16가구 60명과 별도).
 * 새 판(initPeople)과 이 식구가 생기기 전 저장 파일을 불러올 때(save.ts) 부른다.
 */
export function addFisherFamily(): Npc[] {
  if (!fishHouse) return [];
  fishHouse.money = Math.max(fishHouse.money, 45);
  fishHouse.hunger = 0;
  fishHouse.tier = '중';
  fishHouse.householdLabel = '호숫가 낚시꾼의 집';
  return [
    mk('낚시꾼', fishHouse, 34 + R(12), { gender: 'M', name: newName(MALE_NAMES) }),
    mk('낚시꾼', fishHouse, 30 + R(12), { gender: 'F', name: newName(FEMALE_NAMES) }),
  ].concat(rollUnborn(fishHouse, 10 + R(3)));
}

/** 저택 사람의 재질에 단계를 적는다: 마법사는 3단계, 제자는 2단계. 토벌대 메이브도 3단계다(2026-12-28 사용자 결정). 옛 저장에도 쓴다 (save.ts) */
export function raiseMage(n: Npc): Npc {
  if ((n.home === wizardH || n.partyRole === 'blast') && !n.mat.includes('단계)')) {
    if (n.job === '마법사') n.mat += ' (3단계)';
    else if (n.job === '마법사 제자') n.mat += ' (2단계)';
  }
  return n;
}

/**
 * 영주 저택 동쪽 마법사 저택의 마법사 가족 (기존 16가구 60명과 별도).
 * 3단계를 익힌 사람을 마법사라 부른다. 부부는 3단계, 제자는 2단계를 할 줄 알고 3단계를 배우는 중이다(2026-12-28).
 * 세금을 내지 않고 심부름도 품일도 하지 않는 기득권이다. 남편은 전기 재질이라
 * 앞마당 마법진에 번개를 떨어뜨리고(units/lightningMage.ts), 아내는 심판관도 모르는 재질이다.
 * 새 판(initPeople)과 이 식구가 생기기 전 저장 파일을 불러올 때(save.ts) 부른다.
 */
export function addWizardFamily(): Npc[] {
  if (!wizardH) return [];
  wizardH.money = Math.max(wizardH.money, 160);
  wizardH.hunger = 0;
  wizardH.tier = '최상';
  wizardH.householdLabel = '첨탑의 마법사 저택';
  return [
    mk('마법사', wizardH, 90 + R(200), { gender: 'M', name: newName(MALE_NAMES), mat: '전기 (3단계)' }),
    mk('마법사', wizardH, 60 + R(120), { gender: 'F', name: newName(FEMALE_NAMES), mat: '심판관도 몰랐다는 무언가' }),
    mk('마법사 제자', wizardH, 21 + R(4)),
  ].map(raiseMage).concat(rollUnborn(wizardH, 11 + R(3)));
}

/**
 * 광장 의수상점의 세 식구: 수염이 덥수룩한 장인, 가게를 보는 아내, 다 큰 제자. 가게 안쪽 침실에서 먹고 잔다.
 * 장인이 사라지면 제자나 아내가 가게를 잇는다 (village/succession.ts).
 * 새 판(initPeople)과 이 주인이 생기기 전 저장 파일을 불러올 때(save.ts) 부른다.
 */
export function addProstheticMaker(): Npc[] {
  if (!prostheticH) return [];
  prostheticH.money = Math.max(prostheticH.money, 70);
  prostheticH.hunger = 0;
  prostheticH.tier = '중';
  prostheticH.householdLabel = '의수상점';
  return [
    mk('의수 장인', prostheticH, 46 + R(12), { gender: 'M', name: newName(MALE_NAMES) }),
    mk('의수상점 안주인', prostheticH, 40 + R(12), { gender: 'F', name: newName(FEMALE_NAMES) }),
    mk('의수 장인 제자', prostheticH, 21 + R(5)),
  ];
}

/** 광장 남쪽 목수의 집 세 식구: 목수, 살림을 하며 나무를 고르는 아내, 다 큰 제자. 새 판(initPeople)에서 부른다 */
export function addCarpenterFamily(): Npc[] {
  const h = houses.find((b) => b.name === '목수의 집');
  if (!h) return [];
  h.money = Math.max(h.money, 45);
  h.hunger = 0;
  h.tier = '중';
  h.householdLabel = '목수네 집';
  return [
    mk('목수 겸 수레공', h, 34 + R(20), { gender: 'M', name: newName(MALE_NAMES) }),
    mk('목수집 안주인', h, 32 + R(16), { gender: 'F', name: newName(FEMALE_NAMES) }),
    mk('목수 제자', h, 21 + R(5)),
  ];
}

/**
 * 광장의 점술사 (village/fortune.ts). 집 없이 정거장 숙소에 묵는 외지인이다.
 * 새 판에서는 다른 사람을 다 만들고 옷까지 입힌 뒤에(initVillage.ts), 옛 저장에서는 불러올 때(save.ts) 부른다.
 * 이름·성향·머리색까지 모두 해시로 정해, 마을의 씨앗 난수와 사건 난수를 하나도 쓰지 않는다.
 */
export function addFortuneTeller(): Npc {
  let k = 0;
  const roll = (n: number) => Math.floor(hash01(412, ++k, 1228) * n);
  const free = FEMALE_NAMES.filter((x) => !usedNames.has(x));
  const name = free[roll(free.length)] ?? '점술사';
  usedNames.add(name);
  return mk('점술사', VISIT, 60 + roll(200), { gender: 'F', name, mat: TELLER_MAT, outsider: true, hair: HAIRS[roll(HAIRS.length)], skin: SKINS[roll(SKINS.length)] }, roll);
}

/**
 * 여관 의뢰 게시판 토벌대 네 사람 (village/questParty.ts).
 * addFortuneTeller와 같이 다른 사람을 다 만든 뒤 맨 끝에 넣고, 성향·판정은 hash01로만 정해 마을 난수를 밀지 않는다.
 * 폭발은 마법사 저택, 견습은 마을 회관에 살고, 물과 꾀는 정거장 숙소에서 시작해 품삯을 모아 골목 서쪽 집에 든다.
 */
export function addQuestParty(): Npc[] {
  let k = 0;
  const roll = (n: number) => Math.floor(hash01(412, ++k, 1229) * n);
  const specs: readonly { role: 'blast' | 'tank' | 'water' | 'wit'; job: string; home: Building; gender: Gender; mat: string; hair: [number, number, number]; lodger?: boolean }[] = [
    { role: 'blast', job: '마법사', home: wizardH ?? lordH, gender: 'F', mat: '터지는 빛가루 (3단계)', hair: [46, 32, 22] },
    { role: 'tank', job: '기사 견습', home: lordH, gender: 'F', mat: '맞을수록 단단해지는 쇠', hair: [210, 175, 80] },
    { role: 'water', job: '모험가', home: VISIT, gender: 'F', mat: '낫게 하는 물', hair: [90, 170, 230], lodger: true },
    { role: 'wit', job: '모험가', home: VISIT, gender: 'M', mat: TRICK_MAT, hair: [56, 40, 28], lodger: true },
  ];
  return specs.map((s) => {
    const name = PARTY_NAMES[s.role];
    usedNames.add(name);
    const extra: Partial<Npc> = {
      gender: s.gender,
      name,
      mat: s.mat,
      partyRole: s.role,
      hair: s.hair,
      skin: [232, 196, 160],
    };
    if (s.lodger) {
      extra.lodger = true;
      extra.lodgeGroup = PARTY_LODGE_GROUP;
      extra.purse = PARTY_START_PURSE;
    }
    const n = mk(s.job, s.home, 20, extra, roll);
    // 숙소에 묵는 사람의 집은 다른 이주민처럼 VISIT다. 정거장 숙소를 집으로 적으면 save.ts가 옛 판의 경비대장 식구로 안다
    const floors = s.lodger && lodgeH ? lodgeH.floors.filter(([x, y]) => pass(x, y)) : [];
    if (floors.length) [n.x, n.y] = floors[roll(floors.length)];
    return n;
  });
}

/** 새 판 전용. 원래 주민과 살해 사건을 만든 뒤 식구를 더한다. */
export function addResidentAdults(): Building[] {
  const folk = new Map<Building, Npc[]>();
  const specs = houses.flatMap((home) => (EXTRA_ADULTS[home.name] ?? []).map(([name, gender, job]) => ({ home, name, gender, job })));
  for (const { home, name, gender, job } of specs.sort((a, b) => EXTRA_ORDER.indexOf(a.name) - EXTRA_ORDER.indexOf(b.name))) {
    let k = 0;
    const id = G.nextId;
    const roll = (size: number) => Math.floor(hash01(412, id, ++k) * size);
    usedNames.add(name);
    const n = mk(job, home, 22 + roll(40), { name, gender }, roll);
    dress(n, roll);
    folk.set(home, [...(folk.get(home) ?? []), n]);
  }
  for (const members of folk.values()) addHouseholdMembers(members);
  return [...folk.keys()];
}

/** 혼자 다니는 싸움꾼 라그나 (village/loner.ts). 토벌대처럼 맨 끝에 넣고 해시만 쓴다. 지갑은 다른 이주민처럼 시작한다 */
export function addLoner(): Npc {
  let k = 0;
  const roll = (n: number) => Math.floor(hash01(412, ++k, 1230) * n);
  usedNames.add(LONER_NAME);
  const n = mk('모험가', VISIT, 20, {
    gender: 'M', name: LONER_NAME, mat: LONER_MAT, loner: true, outsider: true, lodger: true, lodgeGroup: LONER_LODGE_GROUP,
    purse: migrantPurse(hash01(412, 1, 1230)), hair: [24, 20, 18], skin: [214, 170, 128],
  }, roll);
  const floors = lodgeH ? lodgeH.floors.filter(([x, y]) => pass(x, y)) : [];
  if (floors.length) [n.x, n.y] = floors[roll(floors.length)];
  return n;
}

/** 옛 저장의 토벌대를 지금 이름으로 고친다. 같은 이름을 쓰던 주민에게는 성씨를 붙여 가른다 (2026-12-28 이름 바꿈) */
export function renameQuestParty(): void {
  for (const n of G.npcs) {
    if (!n.partyRole) continue;
    n.name = PARTY_NAMES[n.partyRole];
    usedNames.add(n.name);
    for (const o of G.npcs) {
      if (o.partyRole || o.name !== n.name) continue;
      const free = LAST_NAMES.find((last) => !usedNames.has(`${n.name} ${last}`)) ?? LAST_NAMES[0];
      o.name = `${n.name} ${free}`;
      usedNames.add(o.name);
    }
  }
}

// ───────── 공통 도구 ─────────

/** 집 h에 사는 사람들 */
export const family = (h: Building) => G.npcs.filter((n) => n.home === h);

/** 글에 쓸 이름. 말을 건 적이 없어도 이름으로 부른다(2026-12-17 사용자 결정. 예전에는 "이름 모를 농부") */
export const who = (n: Person) =>
  n.isPlayer ? '너' : n.name;

/** 들고 있던 훔친 물품·돈을 그 자리 땅에 떨어뜨린다 */
export function dropCarryItem(n: Npc) {
  const c = n.carry;
  if (!c) return;
  if (c.cash && c.cash > 0) {
    G.items.push({ x: n.x, y: n.y, kind: 'coin', amt: c.cash });
  } else {
    const id = c.goodId || c.cropId;
    if (id && c.qty > 0) G.items.push({ x: n.x, y: n.y, kind: 'good', id, qty: c.qty });
  }
  n.carry = null;
}

/** 세계에서 NPC를 뺀다 (떠남, 죽음, 붙잡힘) */
export function removeNpc(n: Npc) {
  if (n.carry?.purpose === 'steal') dropCarryItem(n);
  n.carry = null;
  n.theft = null;
  if (n.purse && !n.home.visitor && !n.lodger && !n.loner && !n.scholar && !n.nomad) { // 바라는 것을 이루려고 모으던 돈은 집에 남는다 (village/wants.ts)
    n.home.money += n.purse;
    n.purse = 0;
  }
  G.npcs = G.npcs.filter((x) => x !== n);
  if (G.sel === n) G.sel = null;
  relicHook.onGone?.(n);
}

/**
 * 죽은 자리에 시체를 남기는 함수. map/corpses.ts의 dropCorpse를 main.ts가 끼워 넣는다
 * (이 파일이 corpses.ts를 바로 import하면 corpses → 기력 → 프롤로그 → 이 파일로 모듈이 돌고 돌아 MAT_COLOR를 쓰기 전에 읽게 된다)
 */
export const deathHook: { drop: (n: Npc, cause: string) => void } = { drop: () => {} };
/** 플레이어 살인 목격 판정 훅 (initVillage.ts가 village/federation.ts 함수를 연결) */
export const crimeHook: { onMurder?: (victim: Npc, combatSurvivors: Npc[]) => void } = {};

/**
 * NPC의 트라우마·분노 수치를 delta만큼 바꾼다 (0 ~ 100).
 * cause를 주면 가장 크게 아픈 일(n.grief)로 남긴다: 지금 것보다 크거나, 지금 것이 2주 넘게 지났을 때만 바꾼다.
 * 트라우마가 20 아래로 내려가면 그 일은 잊는다(대사에 더 나오지 않는다).
 * 마음을 달래고 남은 몫은 싸움에서 남은 긴장을 내린다. 그래서 밥·술·위로·잠이 둘을 함께 내리되 같은 몫을 두 번 세지 않는다.
 */
export function addTrauma(n: Npc, delta: number, cause?: GriefCause, name?: string): number {
  const before = n.trauma ?? 0;
  n.trauma = Math.max(0, Math.min(100, before + delta));
  if (before + delta < 0) addTension(n, before + delta);
  if (delta > 0 && cause) {
    const g = n.grief;
    if (!g || delta >= g.weight || dayOf() - g.day > 14) n.grief = { cause, name, day: dayOf(), weight: delta };
  }
  if (n.trauma < 20) delete n.grief;
  return n.trauma;
}

/** 싸움에서 남은 긴장을 바꾼다 (주인공의 긴장처럼 0~200) */
export function addTension(n: Npc, delta: number) {
  const left = Math.max(0, Math.min(200, (n.tension ?? 0) + delta));
  if (left) n.tension = left; else delete n.tension;
}

/** 죽음이 주인공의 인생 연대기에 남는 인연 */
export const CLOSE_BOND = 25;

/**
 * 직접 만든 주민은 죽는 대신 크게 다친다 (2026-12-29 사용자 결정). 쓰러진 자리에서 의원까지 업어 가는 일은 downedHelp.ts 그대로다.
 * onFeet면 의뢰에서 동료와 함께 돌아오는 길이라 쓰러지지 않고 제 발로 걷는다.
 */
function badlyHurt(n: Npc, cause: string, witnessed: boolean, onFeet: boolean) {
  const already = n.body.몸통.hp <= 0 || n.body.머리.hp <= 0;
  if (n.carry?.purpose === 'steal') dropCarryItem(n);
  n.carry = null;
  n.theft = null;
  n.path = [];
  n.key = null;
  n.body.머리.hp = Math.max(1, n.body.머리.hp);
  n.body.몸통.hp = onFeet ? 1 : 0;
  n.injuredUntil = Math.max(n.injuredUntil ?? 0, (dayOf() + 2) * 1440 + 6 * 60); // 몸싸움에서 다친 것과 같은 기한 (village/socialDrama.ts)
  markBandage(n, n.injuredUntil + BANDAGE_EXTRA_DAYS * 1440);
  delete n.injuryTreated;
  if (already) return;
  const text = `${n.job} ${J(n.name, '이', '가')} ${cause} 크게 다쳤다.`;
  if (witnessed) log(text);
  addChronicle({ kind: 'injury', text, who: [n.id], houses: [B.indexOf(n.home)], witnessed: witnessed ? true : undefined });
}

/** 따라나선 동료가 뒤틀리기 직전에 주인공이 죽였다 (combat/rowDuel.ts). 살인으로 치지 않지만, 데려간 탓은 듣는다 */
export const MERCY_CAUSE = '뒤틀리기 전에 네 손에';

/** NPC가 죽는다. 직접 만든 주민은 주인공이 제 손으로 죽인 때가 아니면 크게 다치기만 하고 undefined를 돌려준다. 그 자리에 시체가 남는다. 식구가 묻거나 경비병이 태울 때까지 (map/corpses.ts) */
export function npcDie(n: Npc, cause: string, besidePlayer = false, onFeet = false) {
  const witnessed = besidePlayer || n.home === P.home || cause === '너와 싸우다' || cause === '뒤틀린 것(너)에게 당해' || awareOf(n.x, n.y, 'sight');
  const byPlayer = cause === '너와 싸우다' || cause === '뒤틀린 것(너)에게 당해';
  if (isCrafted(n) && !byPlayer && cause !== MERCY_CAUSE) {
    badlyHurt(n, cause, !!witnessed, onFeet);
    return undefined;
  }
  const ledByPlayer = !!n.follow && !P.gone && !byPlayer;
  removeNpc(n);
  deathHook.drop(n, cause);
  G.lastDeadName = n.name;
  if (witnessed) log(`${n.job} ${J(n.name, '이', '가')} ${cause} 숨이 멎었다.`);
  if (n.job === '경비병') G.guardLostDay = dayOf();
  const homeIdx = B.indexOf(n.home);
  const causeId = findPersonalCause(n.id, homeIdx)?.id;
  const entry = addChronicle({ kind: 'death', tpl: 'death', roles: { actor: n.id }, vars: { job: n.job, cause, actor: n.name }, text: `${n.job} ${J(n.name, '이', '가')} ${cause} 죽었다.`, who: [n.id], houses: [homeIdx], causeId, at: [n], witnessed: witnessed ? true : undefined }); // 이미 지도에서 빠졌으므로 쓰러진 자리를 넘긴다. 위에서 알린 죽음(곁·식구)은 본 것으로 둔다
  mournDeath(n, entry.id);
  if (ledByPlayer) blameLeader(n, PLAYER_ID, entry.id); // 주인공을 따라나섰다가 죽었다
  else if (!byPlayer) blameForRoad(n, entry.id);
  // 이 사람이 빚은 유물을 주인공이 지니고 있으면, 손에 쥔 유물이 무겁게 느껴진다
  const held = heldRelic();
  const relic = held === 'excalibur' || held === 'skyCloak' ? G.craftedRelics[held] : undefined;
  if (relic?.maker === n.name) {
    const weight = `손에 쥔 [${relic.name}]${J(relic.name, '이', '가').slice(relic.name.length)} 문득 무겁다.`;
    log(witnessed ? `${weight} 이것을 빚은 ${J(n.name, '은', '는')} 이제 없다.` : weight);
  }
  return entry;
}

/** 이미 마을에서 빠진 사람을 잃은 슬픔. 보통 죽음과 온몸 바꾸기(village/familyDevotion.ts)가 함께 쓴다 */
export function mournDeath(n: Npc, entryId: number) {
  // 가까운 사람의 죽음은 주인공의 인생에도 남는다. 아직 모르는 죽음이면 알게 될 때까지 보이지 않는다
  if ((n.bond ?? 0) >= CLOSE_BOND || n.home === P.home || n.home === parentsH) addLifeMoment({ kind: 'loss', text: '', ref: entryId });
  for (const m of family(n.home)) addTrauma(m, 35, 'death', n.name);
  for (const other of G.npcs) {
    if (other.home === n.home) continue;
    const closeRel = (n.life?.rels?.[other.id]?.score ?? 0) >= 40 || other.life?.romance.partnerId === n.id;
    if (closeRel) {
      addTrauma(other, 25, 'friendDeath', n.name);
      rememberAlone(other, 'grief', dayOf(), entryId);
    }
  }
  // 식구를 잃은 슬픔: 상대 없는 기억 (감정 넓히기). 트라우마와 함께 남는다
  for (const m of family(n.home)) rememberAlone(m, 'grief', dayOf(), entryId);
}

// ───────── 겉모습 ─────────
/**
 * 늙은 몸인가. 몸은 20세 무렵 멈추므로 오래 살아도 모두 20대로 보인다. 연방 전부터 늙어 있던 옛 세대(주인공 아버지)와
 * 주인공 부모만 예외다 (사용자 결정 2026-12-27). 영주는 제 그림이 따로 있어 여기서 뺀다. 초상화와 전투 그림이 함께 쓴다
 */
export const oldBody = (n: Npc) =>
  n.job !== '영주' && (n.age > 360 || (n.age > 55 && (n.home === parentsH || n.home === houses[5])));

const HAIRS: [number, number, number][] = [[46, 32, 22], [24, 20, 18], [110, 58, 32], [70, 48, 30]];
const SKINS: [number, number, number][] = [[232, 196, 160], [214, 170, 128], [186, 140, 100], [150, 108, 76]];

/** 머리색·피부색·(아이는) 옷 색을 정한다. 그림 그릴 때 쓴다 */
/** 새 판을 짜며 일을 바꾼 사람의 처음 일 (village/townRoles.ts). 머리색을 뽑는 차례가 밀려 다른 사람의 겉모습까지 바뀌지 않게 이 일로 고른다 */
const firstJob = new WeakMap<Npc, string>();
export function rehire(n: Npc, job: string) {
  if (n.job !== job) firstJob.set(n, n.job);
  n.job = job;
  syncFighterBody(n);
}

export function dress(n: Npc, roll?: (size: number) => number) {
  const pickColor = (colors: [number, number, number][]) => roll ? colors[roll(colors.length)] : rpick(colors);
  const job = firstJob.get(n) ?? n.job;
  n.hair =
    isOliver(n) ? [...OLIVER_HAIR]
    : n.job === '현자' ? [236, 236, 228]
    : n.job === '기사' ? [168, 174, 188]
    : job === '경비병' || job === '경비대장' ? [150, 156, 166]
    : n.age > 360 ? [170, 166, 160] // 아무도 늙지 않는다. 연방이 서기 전 늙은 채 미다스를 받은 옛 세대만 머리가 희다
    : pickColor(HAIRS);
  n.skin = pickColor(SKINS);
  if (n.job === '아이') n.cloth = pickColor([[196, 186, 164], [150, 170, 190], [190, 150, 140], [170, 180, 130]]);
}
