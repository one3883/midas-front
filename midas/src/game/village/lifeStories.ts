// 인물 기록 · 사연 · 양면 사건 · 주민 간 연애 · 뒤틀림 이력 관리.
//
// 원칙:
// 1) 새 게임마다 주민의 이름·성별·직업·가구·성향에 맞는 완성 문장 사연과 양면 사건을 붙인다.
// 2) 사람이 뒤틀리면(economy.ts, classmate.ts) 인간 시절 기록을 Foe.life로 그대로 옮긴다.
// 3) 황무지에서 처음 만나는 뒤틀린 자(foes.ts)도 스폰 시점에 과거 사연과 행적을 부여한다.
// 4) 기록 창 열람은 메타 정보 조회이므로 n.met·P.notes·이름 부르기 사건을 건드리지 않는다.

import { J } from '../core/korean';
import { R, chance, pick, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Gender, LifeRecord, LifeTie, Npc, RomanceStage } from '../core/types';
import { houses } from '../map/map';
import { P, PROLOGUE_NAME } from '../player/player';
import { IRON_KNIGHT } from '../units/dialogue';
import { FEMALE_NAMES, MALE_NAMES, family, inferGender, newName } from '../units/people';

const MAX_EVENTS = 24;

/** 날짜순 사건 기록에 한 줄 더한다 (같은 날 같은 문구는 중복하지 않는다) */
export function addLifeEvent(target: { life?: LifeRecord } | null | undefined, text: string, tag?: string, day = dayOf()) {
  if (!target?.life || !text) return;
  const list = target.life.events;
  if (list.some((e) => e.day === day && e.text === text)) return;
  list.push({ day, text, tag });
  if (list.length > MAX_EVENTS) {
    // 첫 2줄(출발 배경)은 남기고 오래된 중간 사건부터 정리한다
    list.splice(2, list.length - MAX_EVENTS);
  }
}

/** 인연 목록에 대상을 추가하거나 종류를 갱신한다 */
export function addLifeTie(life: LifeRecord | undefined, tie: LifeTie) {
  if (!life || tie.targetId === life.originId) return;
  const prev = life.ties.find((t) => t.targetId === tie.targetId);
  if (prev) {
    prev.kind = tie.kind;
    if (tie.note) prev.note = tie.note;
  } else {
    life.ties.push({ ...tie });
  }
}

// ───────── 직업별 사연 템플릿 ({name}, {home} 치환) ─────────

const JOB_STORIES: Record<string, string[]> = {
  '농부': [
    '{name}은(는) {home}의 밭고랑을 쥐고 평생을 버텨 왔다. 기둥이 살았을 때는 흙이 마르지 않았지만, 이제는 손톱 밑에 남은 흙마저 아껴 쓴다.',
    '{name}은(는) 새벽 우물물 길어 나르는 소리로 하루를 연다. 풍년에도 큰소리 한 번 못 내고 곳간 자루만 헤아리는 버릇이 배었다.',
  ],
  '농사 품꾼': [
    '{name}은(는) 제 밭 한 평 없이 남의 밭 품일을 돌며 산다. 해가 지고 품삯 몇 냥을 손에 쥐어야 그제야 숨을 고른다.',
  ],
  '흙꾼': [
    '{name}은(는) 기둥의 집 앞마당에서 기름진 흙을 퍼 나르던 일꾼이었다. 기둥이 칼에 찔린 뒤부터는 버려진 밭 가장자리를 긁어 근근이 버틴다.',
    '몇 달 전까지 {name}의 수레에는 늘 검은 기름진 흙이 차 있었다. 요즘은 빈 수레를 닦는 날이 더 많다.',
  ],
  '방앗간 주인': [
    '{name}은(는) 풍차 날개가 돌아가는 소리를 들으며 자랐다. 마을 곡식이 전부 제 맷돌을 지나가니 누구 집 사정이 기울었는지 가루 양만 봐도 안다.',
  ],
  '방앗간 일꾼': [
    '{name}은(는) 매일 새벽 밀 자루를 메고 방앗간 계단을 오른다. 온몸에 내려앉은 흰 밀가루 때문에 어둠 속에서도 유난히 눈에 띈다.',
  ],
  '여관 주인': [
    '{name}은(는) 무역주 상단과 떠돌이들의 소문을 가장 먼저 듣는다. 여관 손님들이 흘리는 돈보다 술잔 끝에 나오는 속내를 더 잘 기억한다.',
  ],
  '조리사': [
    '{name}은(는) 남은 뼈와 푸성귀까지 끓여 여관 식탁을 채운다. 고기 한 덩이 들어오는 날이면 주방 불을 늦게까지 끄지 않는다.',
  ],
  '제빵사': [
    '{name}은(는) 동트기 전 화덕 앞에 서서 반죽을 굽는다. 첫 빵 냄새가 골목으로 퍼져야 하루 장사가 시작된다고 믿는다.',
  ],
  '상인': [
    '{name}은(는) 장터 좌판과 잡화점 계산대 사이를 오간다. 흉년이 들수록 씨앗 값을 따지는 손님들의 눈빛을 피하지 않는다.',
  ],
  '운반꾼': [
    '{name}은(는) 두꺼운 장갑을 끼고 무거운 짐수레를 민다. 등잔주 큰길의 돌부리 위치를 눈을 감고도 욀 만큼 하루 종일 길 위에 있다.',
  ],
  '보온석 관리인': [
    '{name}은(는) 여름내 보온석에 볕을 먹여 겨울밤 집집마다 돌을 돌린다. 몇 해 전 마차 사고로 딸을 잃은 뒤부터 말수가 거의 사라졌다.',
  ],
  '대장장이': [
    '{name}은(는) 닳아빠진 괭이와 경비대의 이 빠진 칼날을 두드리며 살아왔다. 불꽃이 튀는 모루 앞에서는 아무 생각도 하지 않는다.',
  ],
  '목수 겸 수레공': [
    '{name}은(는) 대농 집 바퀴와 낡은 문짝을 고치며 손마디가 굵어졌다. 기둥 사후 빈집이 늘어갈수록 고칠 문짝보다 닫힌 문이 많아졌다.',
  ],
  '재봉사': [
    '{name}은(는) 거친 삼베와 양털을 기워 작업복과 겨울 방한복을 짓는다. 바늘에 찔린 손끝마다 오래된 굳은살이 박여 있다.',
  ],
  '숲 사냥꾼': [
    '{name}은(는) 동트기 전 활을 메고 숲 가장자리를 돈다. 황무지 괴물들은 헌터에게 맡기고, 당장 식탁에 올릴 짐승 흔적만 쫓는다.',
  ],
  '의원': [
    '{name}은(는) 다친 경비병과 밭일하다 쓰러진 품꾼을 꿰매며 버틴다. 약값이 없는 집에는 외상 장부 한 줄만 적고 돌려보내곤 한다.',
  ],
  '헌터': [
    '{name}은(는) 밤마다 서쪽 황무지의 번쩍이는 빛을 쫓는다. 뒤틀린 자의 갑옷 속에서 핵을 꺼내는 일만이 이 마을에서 한 번에 큰돈을 만지는 길이다.',
  ],
  '영주': [
    '{name}은(는) 연방이 등잔주에 내려보낸 노검사다. 기둥을 잃고 서서히 메말라 가는 주를 세금과 칼끝으로 간신히 붙들고 있다.',
  ],
  '세금 실무자': [
    '{name}은(는) 영주 곁에서 집집마다의 밭과 식구 수를 장부에 적는다. 굶는 집을 보면 붓끝이 망설여지지만, 경비대 봉급 날짜는 기다려 주지 않는다.',
  ],
  '교사': [
    '{name}은(는) 무상 학교에서 열다섯부터 열아홉까지 아이들에게 손끝 감각을 가르친다. 심판 날이면 늘 뒷줄 끝까지 남는 아이들을 지켜본다.',
  ],
  '경비대장': [
    '{name}은(는) 중앙주가 임명한 경비대장이다. 주가 뽑은 병사들과 거리를 둔 채 도둑과 금광인 도주, 기둥 사건 장부를 혼자 쥔다.',
  ],
  '경비병': [
    '{name}은(는) 하루 종일 성문과 들판 경계를 순찰한다. 밤만 되면 서쪽 황무지 쪽에서 들려오는 들개 울음소리에 칼자루를 고쳐 쥔다.',
  ],
  '학생': [
    '{name}은(는) 오전엔 무상 학교 책상에 앉고 오후엔 집안일을 거든다. 곧 다가올 19세 11월 머리카락 심판이 모든 것을 갈라놓을 거라 믿는다.',
  ],
};

// ───────── 같은 사건의 양면 (두 NPC가 서로 다른 시점으로 기억한다) ─────────

interface PairStory {
  tag: string;
  dayOffset: number; // 게임 시작 전 며칠 전 사건이었는지 (음수 = 개막 이전 과거)
  tieKind: LifeTie['kind'];
  aText: (a: Npc, b: Npc) => string;
  bText: (a: Npc, b: Npc) => string;
  aEvent: (a: Npc, b: Npc) => string;
  bEvent: (a: Npc, b: Npc) => string;
}

const PAIR_STORIES: PairStory[] = [
  {
    tag: 'mill_cart',
    dayOffset: -12,
    tieKind: '동료',
    aText: (a, b) => `열흘 남짓 전 비 오는 날, ${a.name}은(는) 진흙길에서 미끄러진 짐수레 밑에 발이 낄 뻔했다. 그때 ${b.name}이(가) 짐 자루를 버리고 먼저 손을 잡아 끌어냈다.`,
    bText: (a, b) => `열흘 남짓 전 빗길에서 짐수레가 기울었을 때, ${b.name}은(는) 젖은 밀 포대 대신 ${a.name}의 소매를 먼저 붙잡았다. 짐은 망가졌지만 사람은 다치지 않았다.`,
    aEvent: (_a, b) => `진흙길 수레 사고에서 ${b.name}에게 구조되었다.`,
    bEvent: (a) => `수레 사고 때 짐을 포기하고 ${a.name}을(를) 구했다.`,
  },
  {
    tag: 'winter_stone',
    dayOffset: -20,
    tieKind: '원수',
    aText: (a, b) => `지난겨울 한파가 들이닥쳤을 때 ${a.name}은(는) 외상으로 보온석을 빌리려다 ${b.name}에게 문전박대를 당했다. 그날 밤 집 식구들이 이불을 껴안고 밤을 샜다.`,
    bText: (a, b) => `지난겨울 보온석이 바닥날 즈음, ${b.name}은(는) 사정하는 ${a.name}을(를) 매몰차게 돌려세웠다. 장부가 맞지 않으면 자기 집까지 굶는다는 걸 알았기 때문이다.`,
    aEvent: (_a, b) => `지난겨울 ${b.name}에게 보온석 외상을 거절당해 밤새 떨었다.`,
    bEvent: (a) => `${a.name}의 보온석 외상 부탁을 끝내 거절했다.`,
  },
  {
    tag: 'forest_hound',
    dayOffset: -8,
    tieKind: '친구',
    aText: (a, b) => `서쪽 숲 가장자리에서 굶주린 들개 무리를 만났을 때, ${a.name}이(가) 돌팔매로 주의를 끌어 ${b.name}이(가) 빠져나갈 틈을 벌었다.`,
    bText: (a, b) => `숲길에서 들개 떼에 쫓겼던 날, ${b.name}은(는) 끝까지 뒤처지지 않게 부축해 준 ${a.name}의 얼굴을 잊지 못한다.`,
    aEvent: (_a, b) => `서쪽 숲에서 들개 무리를 쫓아내며 ${b.name}을(를) 지켰다.`,
    bEvent: (a) => `들개 떼에게 포위됐을 때 ${a.name}의 도움으로 빠져나왔다.`,
  },
  {
    tag: 'lost_purse',
    dayOffset: -5,
    tieKind: '친구',
    aText: (a, b) => `장터 혼잡 속에서 잃어버렸던 돈주머니를 ${b.name}이(가) 말없이 돌려주었다. ${a.name}은(는) 그날 이후 ${b.name}을(를) 가장 믿을 만한 이웃으로 여긴다.`,
    bText: (a) => `길바닥에서 주운 묵직한 돈주머니를 한참 쥐고 고민하다가, 결국 ${a.name}에게 건넸다. 굶주림이 코앞이던 날이라 더 오래 기억에 남았다.`,
    aEvent: (_a, b) => `장터에서 잃어버린 돈주머니를 ${b.name}에게 돌려받았다.`,
    bEvent: (a) => `주운 돈주머니를 주인인 ${a.name}에게 돌려주었다.`,
  },
];

function fillTokens(tpl: string, n: Npc): string {
  const home = n.home.householdLabel ?? n.home.name;
  return tpl
    .replaceAll('{name}은(는)', J(n.name, '은', '는'))
    .replaceAll('{name}이(가)', J(n.name, '이', '가'))
    .replaceAll('{name}', n.name)
    .replaceAll('{home}', home);
}

function buildNpcIntro(n: Npc, isPlayerHost: boolean): string {
  if (n.name === IRON_KNIGHT || (n.job === '교사' && n.home.name === '철의 기사 집')) {
    return `${n.name}은(는) 한쪽 다리를 잃고 중앙주 기사단에서 물러난 전직 교사다. 지금은 등잔주 무상 학교에서 아이들의 첫 변환을 지켜본다.`;
  }
  if (n === G.students[0]) {
    return `${n.name}은(는) 늘 교실 앞줄에서 주인공 곁을 지키던 같은 반 친구다. 겉으로는 흔한 흙 재질처럼 보이지만 손끝에 숨은 비밀이 있다.`;
  }
  if (n === G.culprit) {
    return `${n.name}은(는) 여름내 보온석에 볕을 먹여 겨울밤 집마다 돌리는 관리인이다. 몇 해 전 마차 사고로 어린 딸을 잃은 뒤, 기둥의 집 앞을 지날 때마다 발걸음이 느려진다.`;
  }
  if (isPlayerHost) {
    const pName = P?.name ?? PROLOGUE_NAME;
    return `${n.name}은(는) 부모와 떨어져 지내는 ${pName}에게 작은 잠자리와 저녁밥을 내주며 밭일을 함께 맡기고 있다. 넉넉지 않은 살림에도 일손 하나가 귀한 집이다.`;
  }
  const pool = JOB_STORIES[n.job] ?? JOB_STORIES['농부'];
  const base = fillTokens(pool[(n.portraitSeed ?? n.id) % pool.length], n);
  const traitNote =
    n.tr.양심 >= 75
      ? ' 부당한 일을 보면 입을 다물지 못하는 편이다.'
      : n.tr.유대 >= 75
        ? ' 식구와 이웃 안부를 무엇보다 먼저 챙긴다.'
        : n.tr.생존 >= 75
          ? ' 무슨 일이 있어도 자기 목숨과 살길부터 계산한다.'
          : n.tr.야망 >= 75
            ? ' 언젠가 등잔주를 벗어나 더 큰 주에서 자리를 잡으려 한다.'
            : '';
  return base + traitNote;
}

/** initPeople() 직후 호출해 모든 주민의 초기 사연·가족 인연·양면 사건을 만든다 */
export function initLifeStories() {
  const playerHome = P?.home ?? houses[5];
  const startDay = dayOf();

  for (const n of G.npcs) {
    const isHost = n.home === playerHome && n.job !== '학생' && n.job !== '아이';
    const ties: LifeTie[] = [];
    for (const mate of family(n.home)) {
      if (mate === n) continue;
      ties.push({ targetId: mate.id, name: mate.name, kind: '가족', note: mate.job });
    }
    const backstory = buildNpcIntro(n, isHost);
    n.life = {
      originId: n.id,
      humanName: n.name,
      gender: n.gender ?? inferGender(n.name, n.id),
      humanJob: n.job,
      homeName: n.home.householdLabel ?? n.home.name,
      portraitSeed: n.portraitSeed ?? n.id * 7919,
      backstory,
      ties,
      events: [{ day: Math.max(0, startDay - 2), text: `${n.home.householdLabel ?? n.home.name}에서 ${n.job}(으)로 하루를 시작했다.` }],
      romance: { stage: '없음', score: 0 },
    };
  }

  // 서로 다른 가구 성인 짝에게 같은 사건의 양면 사연을 배정한다 (최대 4쌍)
  const pool = G.npcs.filter(
    (n) =>
      n.job !== '학생' &&
      n.job !== '아이' &&
      n.job !== '영주' &&
      n !== G.culprit &&
      n.name !== IRON_KNIGHT &&
      !n.outsider,
  );
  const used = new Set<number>();
  for (const ps of PAIR_STORIES) {
    const a = pool.find((n) => !used.has(n.id));
    if (!a) break;
    const b = pool.find((n) => !used.has(n.id) && n.home !== a.home);
    if (!b) break;
    used.add(a.id);
    used.add(b.id);
    const evDay = Math.max(0, startDay + ps.dayOffset);
    if (a.life && b.life) {
      a.life.backstory += ` ${ps.aText(a, b)}`;
      b.life.backstory += ` ${ps.bText(a, b)}`;
      a.life.sharedTag = ps.tag;
      a.life.sharedPartner = b.name;
      b.life.sharedTag = ps.tag;
      b.life.sharedPartner = a.name;
      addLifeTie(a.life, { targetId: b.id, name: b.name, kind: ps.tieKind, note: b.job });
      addLifeTie(b.life, { targetId: a.id, name: a.name, kind: ps.tieKind, note: a.job });
      a.life.events.unshift({ day: evDay, text: ps.aEvent(a, b), tag: ps.tag });
      b.life.events.unshift({ day: evDay, text: ps.bEvent(a, b), tag: ps.tag });
    }
  }
}

/** 불러오기·신규 방문객 등 life가 비어 있는 NPC·적을 보완한다 */
export function ensureLifeRecords() {
  for (const n of G.npcs) {
    if (n.life) continue;
    const gender = n.gender ?? inferGender(n.name, n.id);
    n.life = {
      originId: n.id,
      humanName: n.name,
      gender,
      humanJob: n.job,
      homeName: n.home?.householdLabel ?? n.home?.name ?? '등잔주',
      portraitSeed: n.portraitSeed ?? n.id * 7919,
      backstory: buildNpcIntro(n, false),
      ties: family(n.home)
        .filter((m) => m !== n)
        .map((m) => ({ targetId: m.id, name: m.name, kind: '가족' as const, note: m.job })),
      events: [{ day: dayOf(), text: `${n.job}(으)로 등잔주에서 살아가고 있다.` }],
      romance: { stage: '없음', score: 0 },
    };
  }
  for (const f of G.foes) {
    if (!f.life && (f.kind === 'tw' || f.kind === 'bandit' || f.kind === 'wandbandit')) {
      if (f.kind === 'tw') attachWildTwistedLife(f);
      else attachBanditLife(f);
    }
  }
}

// ───────── 주민 간 연애 & 플레이어 연애 ─────────

const ROMANCE_PLACES = ['여관 앞 불빛 아래', '장터 우물가', '남쪽 돌다리 위', '마을 광장 처마 밑'];

/** 매일 저녁(20시) 마을 어른 주민 간 호감·연애가 자연스럽게 자란다 */
export function stepVillageRomance() {
  const adults = G.npcs.filter(
    (n) =>
      !n.outsider &&
      !n.fugitive &&
      n.job !== '학생' &&
      n.job !== '아이' &&
      n.job !== '영주' &&
      n.job !== '기둥' &&
      n.life &&
      n.life.romance.stage !== '연인' &&
      n.life.romance.partnerId !== -1, // 플레이어 연인은 제외
  );
  if (adults.length < 2) return;

  // 아직 짝이 없는 사람 중 호감을 쌓고 있는 짝이 있으면 이어가고, 없으면 새 짝 후보 1쌍을 고른다
  const handled = new Set<number>();
  for (const a of adults) {
    if (handled.has(a.id) || !a.life) continue;
    const pid = a.life.romance.partnerId;
    if (pid !== undefined && pid >= 0) {
      const b = G.npcs.find((x) => x.id === pid);
      if (!b?.life || b.home === a.home || b.life.romance.partnerId === -1) {
        a.life.romance = { stage: '없음', score: 0 };
        continue;
      }
      handled.add(a.id);
      handled.add(b.id);
      if (!chance(0.45 + (a.tr.유대 + b.tr.유대) / 400)) continue;
      a.life.romance.score += 18;
      b.life.romance.score += 18;
      if (a.life.romance.score >= 60) {
        a.life.romance.stage = '연인';
        b.life.romance.stage = '연인';
        addLifeTie(a.life, { targetId: b.id, name: b.name, kind: '연인', note: b.job });
        addLifeTie(b.life, { targetId: a.id, name: a.name, kind: '연인', note: a.job });
        const place = rpick(ROMANCE_PLACES);
        addLifeEvent(a, `${place}에서 ${b.name}와 마음을 확인하고 연인이 되었다.`, 'romance');
        addLifeEvent(b, `${place}에서 ${a.name}와 마음을 확인하고 연인이 되었다.`, 'romance');
      } else {
        addLifeEvent(a, `${b.name}와 저녁 마실을 함께 걸으며 가까운 사이가 되었다.`, 'romance');
        addLifeEvent(b, `${a.name}와 함께 저녁 거리를 걸으며 오래 이야기를 나눴다.`, 'romance');
      }
    }
  }

  // 새로 호감이 생기는 1쌍 (하루 최대 1쌍)
  const singles = adults.filter((n) => !handled.has(n.id) && n.life && n.life.romance.partnerId === undefined);
  if (singles.length >= 2 && chance(0.35)) {
    const a = rpick(singles);
    const others = singles.filter((b) => b.home !== a.home && b.gender !== a.gender);
    const b = others.length ? rpick(others) : singles.find((x) => x.home !== a.home);
    if (b?.life && a.life) {
      a.life.romance = { partnerId: b.id, partnerName: b.name, stage: '호감', score: 25 };
      b.life.romance = { partnerId: a.id, partnerName: a.name, stage: '호감', score: 25 };
      addLifeTie(a.life, { targetId: b.id, name: b.name, kind: '친구', note: '마음이 끌리는 상대' });
      addLifeTie(b.life, { targetId: a.id, name: a.name, kind: '친구', note: '마음이 끌리는 상대' });
      const place = rpick(ROMANCE_PLACES);
      addLifeEvent(a, `${place}에서 ${b.name}의 이야기를 오래 들어 주며 마음이 끌렸다.`, 'romance');
      addLifeEvent(b, `${place}에서 ${a.name}와 웃으며 이야기를 나눴다.`, 'romance');
    }
  }
}

/** 플레이어와의 관계 변화를 인물 기록에 반영한다 */
export function recordPlayerBond(n: Npc, text: string, romanceStage?: RomanceStage) {
  ensureLifeRecords();
  addLifeEvent(n, text, 'player');
  if (n.life) {
    addLifeTie(n.life, { targetId: -1, name: P.name, kind: romanceStage === '연인' ? '연인' : '친구', note: '주인공' });
    if (romanceStage) {
      n.life.romance = {
        partnerId: -1,
        partnerName: P.name,
        stage: romanceStage,
        score: romanceStage === '연인' ? 100 : romanceStage === '호감' ? 50 : 20,
      };
    }
  }
}

// ───────── 뒤틀림 · 황무지 적 사연 연결 ─────────

/** 마을 사람이 뒤틀렸을 때 인간 시절 기록을 Foe로 옮기고 가족·연인에게 흔적을 남긴다 */
export function transferLifeToTwisted(npc: Npc, foe: Foe, causeText: string) {
  ensureLifeRecords();
  const life = npc.life!;
  life.events.push({ day: dayOf(), text: causeText, tag: 'twist' });
  foe.life = {
    ...life,
    ties: life.ties.map((t) => ({ ...t })),
    events: life.events.map((e) => ({ ...e })),
    romance: { ...life.romance },
  };
  foe.wounds = [];

  // 가족·연인·친구의 기록에도 소식이 끊긴 날이 남는다
  for (const m of G.npcs) {
    if (!m.life) continue;
    const tied = m.home === npc.home || m.life.ties.some((t) => t.targetId === npc.id) || m.life.romance.partnerId === npc.id;
    if (tied) {
      const rel = m.life.romance.partnerId === npc.id ? '연인 ' : '';
      addLifeEvent(m, `${rel}${J(npc.name, '이', '가')} 한밤중 집을 나간 뒤 소식이 끊겼다.`, 'missing');
    }
  }
}

const WILD_JOBS = ['무역주 상단 짐꾼', '잿빛 하류 약초꾼', '떠돌이 대장장이', '길 잃은 순찰병', '등잔주 옛 소농', '무역로 마부'];
const WILD_HOMES = ['무역주 변두리', '잿빛 하류', '서쪽 경계 초막', '등잔주 남쪽 촌락'];
const WILD_STORIES = [
  '{name}은(는) 병든 누이를 먹여 살리려 2단계 없이 몰래 팔 변환에 손을 댔다. 신경이 끊어지는 고통 끝에 빛과 함께 이성을 잃었다.',
  '{name}은(는) 도적에게 쫓겨 미다스 강가로 구르다 깨진 구슬 조각이 상처에 스며들었다. 겉은 갑옷으로 굳었지만 돌아갈 길은 잊지 못한 채 서쪽을 헤맨다.',
  '{name}은(는) 굶주림을 못 이겨 쓸모없다고 찍힌 손가락을 스스로 바꾸려다 실수했다. 집 앞 문턱을 넘지 못하고 황무지로 쫓겨났다.',
  '{name}은(는) 상단 호위 계약을 놓친 뒤 혼자 밤길을 걷다 습격을 당해 거부반응으로 뒤틀렸다. 아직도 허리춤에 낡은 집 열쇠를 매달고 있다.',
];

/** 처음 만나는 야생 뒤틀린 자에게도 사람 시절의 이름·성별·초상화·사연·행적을 붙인다 */
export function attachWildTwistedLife(foe: Foe) {
  if (foe.life) return;
  const gender: Gender = R(2) ? 'M' : 'F';
  const name = newName(gender === 'M' ? MALE_NAMES : FEMALE_NAMES);
  const fixedGender = inferGender(name, G.nextId);
  const id = G.nextId++;
  const humanJob = pick(WILD_JOBS);
  const homeName = pick(WILD_HOMES);
  const storyTpl = pick(WILD_STORIES);
  const backstory = storyTpl.replaceAll('{name}은(는)', J(name, '은', '는')).replaceAll('{name}', name);
  const d = dayOf();
  const twistDay = Math.max(0, d - (2 + R(6)));

  const ties: LifeTie[] = [];
  // 가끔 마을 내 25세 이상 주민 한 명과 옛 인연으로 이어 둔다
  const villager = G.npcs.find((n) => n.age >= 25 && !n.outsider && n.job !== '영주' && R(4) === 0);
  if (villager?.life) {
    ties.push({ targetId: villager.id, name: villager.name, kind: '동료', note: '옛 길동무' });
    addLifeTie(villager.life, { targetId: id, name, kind: '동료', note: '서쪽으로 떠난 옛 동료' });
  }

  foe.life = {
    originId: id,
    humanName: name,
    gender: fixedGender,
    humanJob,
    homeName,
    portraitSeed: R(1000000),
    backstory,
    ties,
    events: [
      { day: twistDay, text: `${homeName} 일대에서 상처로 미다스가 스며들어 ${foe.mat ?? '돌'} 재질로 뒤틀렸다.`, tag: 'twist' },
      { day: Math.max(twistDay, d - 1), text: '들개 무리를 피해 서쪽 황무지 바위 그늘로 숨어들었다.' },
    ],
    romance: { stage: '없음', score: 0 },
  };
  foe.wounds = [];
}

/** 도적·지팡이 도적에게도 간단한 사람 기록을 붙인다 */
export function attachBanditLife(foe: Foe) {
  if (foe.life) return;
  const pickGender: Gender = R(2) ? 'M' : 'F';
  const name = newName(pickGender === 'M' ? MALE_NAMES : FEMALE_NAMES);
  const gender = inferGender(name, G.nextId);
  const id = G.nextId++;
  foe.life = {
    originId: id,
    humanName: name,
    gender,
    humanJob: foe.kind === 'wandbandit' ? '유물 도적 두목' : '서쪽 길목 도적',
    homeName: '무역로 변두리',
    portraitSeed: R(1000000),
    backstory:
      foe.kind === 'wandbandit'
        ? `${J(name, '은', '는')} 어디서 훔쳤는지 모를 번개 지팡이를 손에 쥔 뒤부터 무역로 길목에서 상단만 노려 왔다.`
        : `${J(name, '은', '는')} 굶주림 끝에 칼과 돌팔매를 들고 등잔주 서쪽 길목 바위 뒤에 숨어들었다.`,
    ties: [],
    events: [{ day: dayOf(), text: '상단 짐수레를 노리고 서쪽 길목에 매복했다.' }],
    romance: { stage: '없음', score: 0 },
  };
  foe.wounds = [];
}

/** 전투가 시작될 때 참가한 적들의 기록에 현재 조우 사실을 남긴다 */
export function recordCombatEncounter(foes: Foe[]) {
  ensureLifeRecords();
  for (const f of foes) {
    if (!f.life) continue;
    const where = f.x < 8 ? '서쪽 황무지' : '등잔주 들판';
    addLifeEvent(f, `${where}에서 ${P.name} 일행과 마주쳤다.`, 'encounter');
  }
}
