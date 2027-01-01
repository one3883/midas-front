// 인물 기록 · 사연 · 양면 사건 · 주민 간 연애 · 뒤틀림 이력 관리.
//
// 원칙:
// 1) 새 게임마다 주민의 이름·성별·직업·가구·성향에 맞는 완성 문장 사연과 양면 사건을 붙인다.
// 2) 사람이 뒤틀리면(economy.ts, classmate.ts) 인간 시절 기록을 Foe.life로 그대로 옮긴다.
// 3) 황무지에서 처음 만나는 뒤틀린 자(foes.ts)도 스폰 시점에 과거 사연과 행적을 부여한다.
// 4) 기록 창 열람은 메타 정보 조회이므로 n.met·P.notes·이름 부르기 사건을 건드리지 않는다.

import { fill, J } from '../core/korean';
import { R, chance, pick } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf, hourOf, seasonOf } from '../core/time';
import type { Building, Foe, Gender, LifeRecord, LifeTie, Npc, NpcRel, RomanceStage } from '../core/types';
import { B, bidA, houses, I, innH, lordH, marketT, millH, tile, W } from '../map/map';
import { cheb } from '../map/path';
import { WELL } from '../map/tiles';
import { CROPS } from '../map/crops';
import { P, PROLOGUE_NAME } from '../player/player';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { FREE_SOCIAL_KEYS, extendChat, faceToward, inChat, startChat } from '../units/chat';
import { acrossTable } from '../units/seats';
import { isDowned } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { copingOf, traumaBand } from '../units/coping';
import { FEMALE_NAMES, MALE_NAMES, family, inferGender, newName } from '../units/people';
import { isPartyMember } from './questParty';
import { addHouseLog, dailyMealsOf, ensureHouseFields, pantryMealsOf } from './farmEconomy';
import { addChronicle, findHouseChronicle, findPersonalCause, findRecentChronicle, hungerCause } from './chronicle';
import { addLifeMoment } from './playerLife';
import { awareOf } from './awareness';
import { addThought, gratitudeObserver, PLAYER_ID, thoughtsAbout, THOUGHT_VALUES } from '../units/thoughts';
import { overhearRumor, spreadRumorOnMeet } from './rumor';
import { chatterSummary, pickChatter, type ChatterTopic } from './chatter';
import { villageTopics } from './recent';
import { hasRemorseSince, rememberDebt, remorseStrength } from './debtMemory';
import { privateParticipant } from './secrets';
import { reopenOldWound } from './oldWounds';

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

/** 비대칭 관계 객체 보장 (targetId -1은 플레이어) */
export function ensureNpcRel(owner: Npc, targetId: number, targetName: string): NpcRel | null {
  if (!owner.life || targetId === owner.id) return null;
  owner.life.rels ??= {};
  let rel = owner.life.rels[targetId];
  if (!rel) {
    rel = { targetId, name: targetName, score: 0, memories: [] };
    owner.life.rels[targetId] = rel;
  }
  return rel;
}

export function getNpcRelScore(owner: Npc, targetId: number): number {
  return owner.life?.rels?.[targetId]?.score ?? 0;
}

export function hasNpcTieOrFriend(owner: Npc, targetId: number): boolean {
  if (getNpcRelScore(owner, targetId) >= 25) return true;
  return !!owner.life?.ties.some((t) => t.targetId === targetId);
}

/** 두 주민 사이 실제 도움·양면 사건을 각자의 기록과 관계에 남긴다 */
export function recordMutualAction(
  a: Npc,
  b: Npc,
  opts: {
    aText: string;
    bText: string;
    tag: string;
    deltaA?: number;
    deltaB?: number;
    helpedB?: boolean;
    tieKind?: LifeTie['kind'];
  },
) {
  ensureLifeRecords();
  const ra = ensureNpcRel(a, b.id, b.name);
  const rb = ensureNpcRel(b, a.id, a.name);
  const d = dayOf();
  if (ra) {
    ra.score = Math.max(-50, Math.min(100, ra.score + (opts.deltaA ?? 0)));
    ra.lastDay = d;
    ra.lastMins = G.mins;
    if (!ra.memories.includes(opts.aText)) ra.memories.push(opts.aText);
  }
  if (rb) {
    rb.score = Math.max(-50, Math.min(100, rb.score + (opts.deltaB ?? 0)));
    rb.lastDay = d;
    rb.lastMins = G.mins;
    if (opts.helpedB) rb.helped = true;
    if (!rb.memories.includes(opts.bText)) rb.memories.push(opts.bText);
  }
  if (opts.tieKind) {
    addLifeTie(a.life, { targetId: b.id, name: b.name, kind: opts.tieKind, note: b.job });
    addLifeTie(b.life, { targetId: a.id, name: a.name, kind: opts.tieKind, note: a.job });
  }
  addLifeEvent(a, opts.aText, opts.tag, d);
  addLifeEvent(b, opts.bText, opts.tag, d);
}

// ───────── 직업별 사연 템플릿 ({name}, {home} 치환) ─────────

const JOB_STORIES: Record<string, string[]> = {
  '모험가': ['{name}은(는) 의뢰 종이를 떼어 성 밖으로 나가고, 받은 품삯으로 산다.'],
  '농부': [
    '{name}은(는) {home}의 밭고랑을 쥐고 평생을 버텨 왔다. 마법사가 살았을 때는 흙이 마르지 않았지만, 이제는 손톱 밑에 남은 흙마저 아껴 쓴다.',
    '{name}은(는) 새벽 우물물 길어 나르는 소리로 하루를 연다. 풍년에도 큰소리 한 번 못 내고 곳간 자루만 헤아리는 버릇이 배었다.',
  ],
  '농사 품꾼': [
    '{name}은(는) 제 밭 한 평 없이 남의 밭 품일을 돌며 산다. 해가 지고 품삯 몇 닢을 손에 쥐어야 그제야 숨을 고른다.',
  ],
  '흙꾼': [
    '{name}은(는) 내려온 마법사의 집 앞마당에서 기름진 흙을 퍼 나르던 일꾼이었다. 마법사가 칼에 찔린 뒤부터는 버려진 밭 가장자리를 긁어 근근이 버틴다.',
    '몇 달 전까지 {name}의 수레에는 늘 검은 기름진 흙이 차 있었다. 요즘은 빈 수레를 닦는 날이 더 많다.',
  ],
  '방앗간 주인': [
    '{name}은(는) 물레바퀴가 돌아가는 소리를 들으며 자랐다. 마을 곡식이 전부 제 맷돌을 지나가니 누구 집 사정이 기울었는지 가루 양만 봐도 안다.',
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
    '{name}은(는) 장터 좌판에서 곡식과 가죽·방한복을 흥정한다. 흉년이 들수록 값을 따지는 손님들의 눈빛을 피하지 않는다.',
  ],
  '잡화점 주인': [
    '{name}은(는) 낮 시간대 잡화점 계산대를 지키며 무역주 상단에서 들여온 씨앗과 생활 물자를 정리한다.',
  ],
  '잡화점 안주인': [
    '{name}은(는) 동이 트자마자 잡화점 문을 열고 새벽 손님들을 맞는다. 흙꾼들과 일찍 나선 농부들이 첫 손님이다.',
  ],
  '잡화점 아들': [
    '{name}은(는) 해가 진 뒤 밤 교대 시간에 등잔불을 켜고 잡화점 계산대를 지킨다.',
  ],
  '운반꾼': [
    '{name}은(는) 두꺼운 장갑을 끼고 무거운 짐수레를 민다. 엠버리 큰길의 돌부리 위치를 눈을 감고도 욀 만큼 하루 종일 길 위에 있다.',
  ],
  '보온석 관리인': [
    '{name}은(는) 여름내 보온석에 볕을 먹여 겨울밤 집집마다 돌을 돌린다. 몇 해 전 마차 사고로 딸을 잃은 뒤부터 말수가 거의 사라졌다.',
  ],
  '대장장이': [
    '{name}은(는) 닳아빠진 괭이와 경비대의 이 빠진 칼날을 두드리며 살아왔다. 불꽃이 튀는 모루 앞에서는 아무 생각도 하지 않는다.',
  ],
  '목수 겸 수레공': [
    '{name}은(는) 대농 집 바퀴와 낡은 문짝을 고치며 손마디가 굵어졌다. 마법사 사후 빈집이 늘어갈수록 고칠 문짝보다 닫힌 문이 많아졌다.',
  ],
  '의수상점 안주인': ['{name}은(는) 의수상점의 장부를 맡는다. 손님의 남은 팔 길이를 끈으로 재면서 어쩌다 잃었는지는 묻지 않는다.'],
  '의수 장인 제자': ['{name}은(는) 의수 장인 밑에서 쇠 마디 깎는 법을 배운다. 아직 온전한 손 하나를 완성해 본 적은 없다.'],
  '목수집 안주인': ['{name}은(는) 목수네 주문을 도맡아 받는다. 판자의 결만 보고도 쓸 나무와 땔감으로 보낼 나무를 가른다.'],
  '목수 제자': ['{name}은(는) 목수 밑에서 대패질을 배운다. 언젠가 제 손으로 수레 한 대를 짜고 싶어 하지만 아직 바퀴에는 손을 못 댄다.'],
  '재봉사': [
    '{name}은(는) 거친 삼베와 양털을 기워 작업복과 겨울 방한복을 짓는다. 바늘에 찔린 손끝마다 오래된 굳은살이 박여 있다.',
  ],
  '숲 사냥꾼': [
    '{name}은(는) 동트기 전 활을 메고 숲 가장자리를 돈다. 황무지 괴물들은 헌터에게 맡기고, 당장 식탁에 올릴 짐승 흔적만 쫓는다.',
  ],
  '의원': [
    '{name}은(는) 다친 경비병과 밭일하다 쓰러진 품꾼을 꿰매며 버틴다.',
  ],
  '헌터': [
    '{name}은(는) 밤마다 서쪽 황무지의 번쩍이는 빛을 쫓는다. 뒤틀린 자의 굳은 몸을 끌고 오는 일만이 이 마을에서 한 번에 큰돈을 만지는 길이다.',
  ],
  '영주': [
    '{name}은(는) 연방이 등잔주에 내려보낸 노검사다. 마법사를 잃고 서서히 메말라 가는 주를 세금과 칼끝으로 간신히 붙들고 있다.',
  ],
  '학자': ['[임시] {name}은(는) 얼마 전 마을에 들어와 빈집을 샀다. 낮에는 성 밖 길가에서 풀을 살피고, 밤에는 책 보따리를 뒤적인다.'],
  '당주': ['[임시] {name}은(는) 마법사 저택의 주인이다. 재작년에 심판을 받았다고 한다. 저택 밖으로는 좀처럼 나오지 않는다.'],
  '영주의 딸': ['[임시] {name}은(는) 영주의 딸이다. 아침 일찍 회관을 나와 어두워진 뒤에야 들어간다.'],
  '세금 실무자': [
    '{name}은(는) 영주 곁에서 집집마다의 밭과 식구 수를 장부에 적는다. 굶는 집을 보면 붓끝이 망설여지지만, 경비대 봉급 날짜는 기다려 주지 않는다.',
  ],
  '교사': [
    '{name}은(는) 무상 학교에서 2단계를 가르친다. 심판 날이면 늘 뒷줄 끝까지 남는 학생들을 지켜본다.',
  ],
  '경비대장': [
    '{name}은(는) 중앙주가 임명한 경비대장이다. 주가 뽑은 병사들과 거리를 둔 채 도둑과 금광인 도주, 마법사 사건 장부를 혼자 쥔다.',
  ],
  '경비병': [
    '{name}은(는) 하루 종일 성문과 들판 경계를 순찰한다. 밤만 되면 서쪽 황무지 쪽에서 들려오는 들개 울음소리에 칼자루를 고쳐 쥔다.',
  ],
  '학생': [
    '{name}은(는) 오전엔 무상 학교 책상에 앉고 오후엔 집안일을 거든다. 곧 다가올 열아홉 살 가을 머리카락 심판이 모든 것을 갈라놓을 거라 믿는다.',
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
    aText: (a, b) => `열흘 남짓 전 비 오는 날, ${J(a.name, '은', '는')} 진흙길에서 미끄러진 짐수레 밑에 발이 낄 뻔했다. 그때 ${J(b.name, '이', '가')} 짐 자루를 버리고 먼저 손을 잡아 끌어냈다.`,
    bText: (a, b) => `열흘 남짓 전 빗길에서 짐수레가 기울었을 때, ${J(b.name, '은', '는')} 젖은 밀 포대 대신 ${a.name}의 소매를 먼저 붙잡았다. 짐은 망가졌지만 사람은 다치지 않았다.`,
    aEvent: (_a, b) => `진흙길 수레 사고에서 ${b.name}에게 구조되었다.`,
    bEvent: (a) => `수레 사고 때 짐을 포기하고 ${J(a.name, '을', '를')} 구했다.`,
  },
  {
    tag: 'winter_stone',
    dayOffset: -20,
    tieKind: '원수',
    aText: (a, b) => `지난겨울 한파가 들이닥쳤을 때 ${J(a.name, '은', '는')} 외상으로 보온석을 빌리려다 ${b.name}에게 문전박대를 당했다. 그날 밤 집 식구들이 이불을 껴안고 밤을 샜다.`,
    bText: (a, b) => `지난겨울 보온석이 바닥날 즈음, ${J(b.name, '은', '는')} 사정하는 ${J(a.name, '을', '를')} 매몰차게 돌려세웠다. 장부가 맞지 않으면 자기 집까지 굶는다는 걸 알았기 때문이다.`,
    aEvent: (_a, b) => `지난겨울 ${b.name}에게 보온석 외상을 거절당해 밤새 떨었다.`,
    bEvent: (a) => `${a.name}의 보온석 외상 부탁을 끝내 거절했다.`,
  },
  {
    tag: 'forest_hound',
    dayOffset: -8,
    tieKind: '친구',
    aText: (a, b) => `서쪽 숲 가장자리에서 굶주린 들개 무리를 만났을 때, ${J(a.name, '이', '가')} 돌팔매로 주의를 끌어 ${J(b.name, '이', '가')} 빠져나갈 틈을 벌었다.`,
    bText: (a, b) => `숲길에서 들개 떼에 쫓겼던 날, ${J(b.name, '은', '는')} 끝까지 뒤처지지 않게 부축해 준 ${a.name}의 얼굴을 잊지 못한다.`,
    aEvent: (_a, b) => `서쪽 숲에서 들개 무리를 쫓아내며 ${J(b.name, '을', '를')} 지켰다.`,
    bEvent: (a) => `들개 떼에게 포위됐을 때 ${a.name}의 도움으로 빠져나왔다.`,
  },
  {
    tag: 'lost_purse',
    dayOffset: -5,
    tieKind: '친구',
    aText: (a, b) => `장터 혼잡 속에서 잃어버렸던 돈주머니를 ${J(b.name, '이', '가')} 말없이 돌려주었다. ${J(a.name, '은', '는')} 그날 이후 ${J(b.name, '을', '를')} 가장 믿을 만한 이웃으로 여긴다.`,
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
  if (n.name === IRON_KNIGHT || (n.job === '교사' && !n.filled && n.home.name === '철의 기사 집')) {
    return `${J(n.name, '은', '는')} 한쪽 다리를 잃고 중앙주 기사단에서 물러난 전직 교사다. 지금은 엠버리 무상 학교에서 2단계를 가르친다.`;
  }
  if (n === G.students[0]) {
    return `${J(n.name, '은', '는')} 늘 교실 앞줄에서 주인공 곁을 지키던 같은 반 친구다. 겉으로는 흔한 흙 재질처럼 보이지만 손끝에 숨은 비밀이 있다.`;
  }
  if (n.job === '보온석 관리인') {
    return `${J(n.name, '은', '는')} 여름내 보온석에 볕을 먹여 겨울밤 집마다 돌리는 관리인이다. 몇 해 전 마차 사고로 어린 딸을 잃은 뒤, 내려온 마법사의 집 앞을 지날 때마다 발걸음이 느려진다.`;
  }
  if (isPlayerHost) {
    const pName = P?.name ?? PROLOGUE_NAME;
    return `${J(n.name, '은', '는')} 부모와 떨어져 지내는 ${pName}에게 작은 잠자리와 저녁밥을 내주며 밭일을 함께 맡기고 있다. 넉넉지 않은 살림에도 일손 하나가 귀한 집이다.`;
  }
  const pool = JOB_STORIES[n.job] ?? JOB_STORIES['농부'];
  let base = fillTokens(pool[(n.portraitSeed ?? n.id) % pool.length], n);
  if (n.job === '의원') {
    base +=
      n.tr.인정 >= 65
        ? ' 약값이 없는 집에는 외상 장부 한 줄만 적고 먼저 붕대를 감아 주곤 한다.'
        : ' 약재 값이 모자라면 냉정히 문을 닫아걸고 정가만 받는다.';
  }
  if (n.name === '브루노' && n.job === '운반꾼') base += ' 500닢을 들여 2단계를 배웠지만 그다지 쓸모 있지는 않았다.';
  const mates = family(n.home).filter((m) => m !== n);
  const younger = mates.find((m) => m.job === '학생' || m.age < n.age - 3);
  const isOfficial = ['영주', '세금 실무자', '교사', '경비대장'].includes(n.job) || n.home === lordH;
  const affluent = n.home.tier === '상' || n.home.tier === '최상';
  const kinNote =
    !isOfficial && !affluent && younger
      ? ` 한집에 사는 ${J(younger.name, '이', '가')} 굶지 않도록 늘 살핀다.`
      : !isOfficial && affluent && younger
        ? ' 곳간이 넉넉한 편이라 식구들이 굶을 걱정은 덜하다.'
        : '';
  const traitNote =
    n.tr.의리 >= 75
      ? ' 맺은 인연 앞에서는 손해를 따지지 않고 끝까지 편을 든다.'
      : n.tr.인정 >= 75
        ? ' 낯선 이라도 곤란한 처지를 보면 그냥 지나치지 못한다.'
        : n.tr.자기보호 >= 75
          ? ' 무슨 일이 있어도 자기 몸과 생계 위험부터 먼저 계산한다.'
          : n.tr.사교성 >= 75
            ? ' 틈만 나면 장터와 여관 앞을 오가며 사람들과 안면을 튼다.'
            : n.tr.야망 >= 75
              ? ' 언젠가 등잔주를 벗어나 더 큰 주에서 자리를 잡으려 한다.'
              : '';
  return base + kinNote + traitNote;
}

function householdTie(n: Npc, mate: Npc): { tie: LifeTie; rel: NpcRel } {
  const daughter = n.job === '영주의 딸' || mate.job === '영주의 딸'; // 셀린은 회관에서 일하지 않는다
  const father = daughter && (n.job === '영주' || mate.job === '영주');
  const officialMate = !father && n.home === lordH && mate.job !== '학생' && n.job !== '학생';
  const master = n.job === '당주' || mate.job === '당주'; // 저택의 주인이지 레이프네 식구가 아니다
  const tieKind = officialMate || master ? ('동료' as const) : ('가족' as const);
  const roleNote = officialMate || father || master
    ? mate.job
    : mate.age < n.age - 3 || mate.job === '학생'
      ? `동생 · ${mate.job}`
      : mate.job;
  const mem = officialMate && !daughter
    ? `관저에서 ${J(mate.job, '으로', '로')} 함께 일한다.`
    : `한집에서 ${J(mate.job, '으로', '로')} 함께 산다.`;
  return {
    tie: { targetId: mate.id, name: mate.name, kind: tieKind, note: roleNote },
    rel: { targetId: mate.id, name: mate.name, score: 35, memories: [mem] },
  };
}

function startingLife(n: Npc, isHost: boolean, ties: LifeTie[], rels: Record<number, NpcRel>, startDay: number): LifeRecord {
  return {
    originId: n.id,
    humanName: n.name,
    gender: n.gender ?? inferGender(n.name, n.id),
    humanJob: n.job,
    homeName: n.home.householdLabel ?? n.home.name,
    portraitSeed: n.portraitSeed ?? n.id * 7919,
    backstory: buildNpcIntro(n, isHost),
    ties,
    rels,
    events: [{ day: Math.max(0, startDay - 2), text: `${n.home.householdLabel ?? n.home.name}에서 ${J(n.job, '으로', '로')} 하루를 시작했다.` }],
    romance: { stage: '없음', score: 0 },
  };
}

/** 새 식구의 내력을 만들고, 기존 내력을 보존하며 서로에게 가족 인연을 남긴다. */
export function addHouseholdMembers(members: readonly Npc[]) {
  const added = new Set(members);
  const startDay = dayOf();
  for (const n of members) n.life = startingLife(n, false, [], {}, startDay);
  for (const n of family(members[0].home)) {
    if (!n.life) continue;
    for (const mate of members) {
      if (mate === n) continue;
      const { tie, rel } = householdTie(n, mate);
      addLifeTie(n.life, tie);
      (n.life.rels ??= {})[mate.id] = rel;
    }
    if (!added.has(n)) {
      for (const mate of members) {
        const { tie, rel } = householdTie(mate, n);
        addLifeTie(mate.life, tie);
        mate.life!.rels![n.id] = rel;
      }
    }
  }
}

/** initPeople() 직후 호출해 모든 주민의 초기 사연·가족 인연·양면 사건을 만든다 */
export function initLifeStories() {
  const playerHome = P?.home ?? houses[5];
  const startDay = dayOf();

  for (const n of G.npcs) {
    const isHost = n.home === playerHome && n.job !== '학생';
    const ties: LifeTie[] = [];
    const rels: Record<number, NpcRel> = {};
    for (const mate of family(n.home)) {
      if (mate === n || n.loner || mate.loner) continue; // 같은 숙소에 묵을 뿐 식구가 아니다
      const { tie, rel } = householdTie(n, mate);
      ties.push(tie);
      rels[mate.id] = rel;
    }
    n.life = startingLife(n, isHost, ties, rels, startDay);
  }

  // 서로 다른 가구 성인 짝에게 같은 사건의 양면 사연을 배정한다 (최대 4쌍)
  const pool = G.npcs.filter(
    (n) =>
      n.job !== '학생' &&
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
      const initRel = ps.tieKind === '원수' ? -25 : 30;
      const ra = ensureNpcRel(a, b.id, b.name);
      const rb = ensureNpcRel(b, a.id, a.name);
      if (ra) {
        ra.score = initRel;
        ra.memories.push(ps.aEvent(a, b));
      }
      if (rb) {
        rb.score = initRel;
        rb.memories.push(ps.bEvent(a, b));
      }
    }
  }
}

/** 불러오기·신규 방문객 등 life/rels가 비어 있는 NPC·적을 보완한다 */
export function ensureLifeRecords() {
  for (const n of G.npcs) {
    if (!n.life) {
      const gender = n.gender ?? inferGender(n.name, n.id);
      const rels: Record<number, NpcRel> = {};
      for (const m of family(n.home)) {
        if (m === n) continue;
        rels[m.id] = { targetId: m.id, name: m.name, score: 35, memories: [`한집에서 ${J(m.job, '으로', '로')} 함께 산다.`] };
      }
      n.life = {
        originId: n.id,
        humanName: n.name,
        gender,
        humanJob: n.job,
        homeName: n.home?.householdLabel ?? n.home?.name ?? '엠버리',
        portraitSeed: n.portraitSeed ?? n.id * 7919,
        backstory: buildNpcIntro(n, false),
        ties: family(n.home)
          .filter((m) => m !== n)
          .map((m) => ({ targetId: m.id, name: m.name, kind: '가족' as const, note: m.job })),
        rels,
        events: [{ day: dayOf(), text: `${J(n.job, '으로', '로')} 엠버리에서 살아가고 있다.` }],
        romance: { stage: '없음', score: 0 },
      };
    } else if (!n.life.rels) {
      n.life.rels = {};
      for (const t of n.life.ties) {
        n.life.rels[t.targetId] = {
          targetId: t.targetId,
          name: t.name,
          score: t.kind === '연인' ? 70 : t.kind === '원수' ? -25 : 30,
          memories: [],
        };
      }
    }
  }
  for (const f of G.foes) {
    if (!f.life && !f.forestKing && (f.kind === 'tw' || f.kind === 'bandit' || f.kind === 'wandbandit')) {
      if (f.kind === 'tw') attachWildTwistedLife(f);
      else attachBanditLife(f);
    }
  }
}

// ───────── 주민 간 일상 만남 · 우정 · 도움 · 연애 ─────────

/** 쉬는 중인가: 쉬는 일과(FREE_SOCIAL_KEYS)이거나 여관 모임(tavern) */
const restingForChat = (n: Npc) => FREE_SOCIAL_KEYS.has(n.key ?? '') || n.key === 'tavern';

const workingInField = (n: Npc) => n.key === 'f1' || n.key === 'f2';

/** 평소 만남에서는 마주 보고 선다. 밭일 중인 사람이 있으면 서로 돌아보고 가던 길을 잇는다. */
export function meetChat(a: Npc, b: Npc) {
  if (workingInField(a) || workingInField(b)) {
    faceToward(a, b);
    faceToward(b, a);
    return;
  }
  startChat(a, b);
}
const SOCIAL_COOLDOWN_MINS = 180;

export function placeLabelNear(x: number, y: number): string {
  const nearBuilding = (b: Building) =>
    cheb({ x, y }, { x: b.door[0], y: b.door[1] }) <= 4 || b.floors.some(([fx, fy]) => fx === x && fy === y);
  if (innH.floors.some(([fx, fy]) => fx === x && fy === y)) return '여관 안';
  if (nearBuilding(innH)) return '여관 앞';
  if (nearBuilding(millH)) return '방앗간 앞';
  if (marketT.some(([mx, my]) => Math.max(Math.abs(mx - x), Math.abs(my - y)) <= 2)) return '장터 좌판 앞';
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < tile.length / W && tile[ny * W + nx] === WELL) return '우물가';
    }
  }
  return '마을 길목';
}

/** 지금 이 사람(주민 id 또는 주인공 PLAYER_ID)을 피해 비켜 서 있는 중인가 (village/socialDrama.ts maybeAvoid) */
export function avoidingNow(n: Npc, otherId: number): boolean {
  return n.dramaState?.kind === 'avoid' && n.dramaState.otherId === otherId && n.dramaState.until > G.mins;
}

export function canSocializeNow(n: Npc): boolean {
  if (!n.life || n.outsider || n.fugitive || n.jailedUntil || n.transforming) return false;
  if (isDowned(n.body)) return false; // 쓰러진 사람은 일과 이름(여관 모임 등)이 남아 있어도 어울리지 못한다
  if (n.job === '현자') return false;
  if (['sleep', 'hurt', 'fight', 'flee', 'flee2'].includes(n.key ?? '')) return false;
  return true;
}

const SKY: Record<string, string> = {
  맑음: '하늘이 맑네.',
  비: '비가 오네.',
  폭풍: '비바람이 거세네.',
  바람: '바람이 세군.',
  눈: '눈이 내리네.',
};
const chatterRoom = (n: { x: number; y: number }) => Math.max(-1, bidA[I(n.x, n.y)]);

/** 만남 결과는 이미 정해졌다. 말풍선과 플레이어가 목격한 기록만 붙인다. */
function showEncounter(a: Npc, b: Npc, place: string, outcome?: ChatterTopic, item?: string) {
  const room = chatterRoom(a);
  if (room !== chatterRoom(b)) return;
  const now = G.mins;
  const day = dayOf();
  const busy = (n: Npc) => n.speech && n.speech.until > now;
  const witnessed = !P.gone && room === chatterRoom(P) && (seen(a.x, a.y) || seen(b.x, b.y));
  const logEncounter = witnessed && (outcome !== undefined || now - G.lastChatterLogMins >= 60);
  const canSpeak = !busy(a) && !busy(b);
  if (!canSpeak && !logEncounter) return;

  const topics: ChatterTopic[] = outcome ? [outcome] : ['weather', 'work'];
  let news: string | undefined;
  if (!outcome) {
    if ((a.trauma ?? 0) >= 35) topics.push('mood');
    const recent = villageTopics(a).flatMap(({ lines, who }) => lines.map((line) => fill(line, { player: P.name, who })));
    news = recent[Math.floor(lot01(a.id, b.id, now + 2) * recent.length)];
    if (news) topics.push('news');
  }
  const saidA = a.chatterToday?.day === day ? a.chatterToday.lines : [];
  const saidB = b.chatterToday?.day === day ? b.chatterToday.lines : [];
  const vars = { a: a.name, b: b.name, place, item, news, season: seasonOf(day), sky: SKY[G.weather] };
  const pair = pickChatter(topics, a.id, b.id, now, vars, saidA, saidB);
  if (pair && canSpeak) {
    // 첫 말이 닫히는 턴부터 답을 보여 바로 옆 두 말풍선이 겹치지 않게 한다.
    // 둘 다 쉬는 중이면 답이 30분(총 40분), 한쪽이라도 일하는 중이면 답이 10분(총 20분) 남는다.
    const replyAt = now + 10;
    const replyMins = restingForChat(a) && restingForChat(b) ? 30 : 10;
    const endAt = replyAt + replyMins;
    const kind = outcome ? 'event' : 'chatter';
    const inPassing = workingInField(a) || workingInField(b) || undefined;
    a.speech = { kind, text: pair.a, at: now, until: replyAt, inPassing, topic: pair.topic };
    b.speech = { kind, text: pair.b, at: replyAt, until: endAt, inPassing, topic: pair.topic };
    a.chatterToday = { day, lines: [...saidA, pair.a] };
    b.chatterToday = { day, lines: [...saidB, pair.b] };
    extendChat(a, b, endAt);
  }
  const topic = outcome ?? pair?.topic;
  if (!logEncounter || !topic) return;
  if (!outcome) G.lastChatterLogMins = now;
  log(`${place}에서 ${fill(chatterSummary[topic], vars)}`, 'chatter');
}

/** 곳간이나 돈에 들어간 도움은 식구가 함께 받는다. 치료받은 사람의 기억은 가장 강하다. */
export function recordHouseholdHelp(home: Building, giverId: number, causeId: number, strength = THOUGHT_VALUES.helped[0], patient?: Npc) {
  const day = dayOf();
  const source = giverId === PLAYER_ID ? 'playerAid' : patient ? 'clinicAid' :
    strength === THOUGHT_VALUES.helped[0] ? 'neighborAid' : 'repayment';
  for (const n of family(home)) {
    if (n.id === giverId) continue;
    rememberDebt(n, giverId, 'helped', day, causeId, patient && n !== patient ? 20 : strength, source);
  }
}

function recordNeighborAid(a: Npc, b: Npc, item: string, causeId?: number) {
  const event = addChronicle({
    kind: 'aid', tpl: 'neighborAid', roles: { actor: a.id, target: b.id }, vars: { item }, text: `${a.name} 집에서 살림이 기운 ${b.name}네에 ${item} 한 몫을 보탰다.`,
    who: [a.id, b.id], houses: [B.indexOf(a.home), B.indexOf(b.home)], causeId,
    witnessed: !P.gone && awareOf(a.x, a.y, 'sight') === 'seen',
  });
  recordHouseholdHelp(b.home, a.id, event.id);
}

/** 청하러 온 이웃을 빈손으로 보낸 일을 인생 연대기에 남긴다. 그 청을 부른 굶주림·체납에서 뒤에 이어진 일이 아래에 붙는다 */
export function rememberPleaTurnedAway(n: Npc, text: string) {
  const cause = hungerCause(n.home) ?? findHouseChronicle(B.indexOf(n.home), 'noStone');
  addLifeMoment({ kind: 'refuse', text, causeId: cause?.id, since: G.nextChronicleId });
}

/** 주인공이 줄 수 있는데 거절했다. 이웃이 거절했을 때(refuseNeighbor)와 같은 크기의 서운함이 남는다 */
export function refuseByPlayer(n: Npc) {
  const day = dayOf();
  recordPlayerBond(n, `곤란한 날 ${P.name}에게 사정해 보았으나 거절당했다.`);
  rememberPleaTurnedAway(n, `도움을 청한 ${J(n.name, '을', '를')} 돌려보냈다.`);
  if (privateParticipant(n.id)) return;
  const [strength, days] = THOUGHT_VALUES.refused;
  n.thoughts = addThought(n.thoughts ?? [], { targetId: PLAYER_ID, kind: 'refused', strength, day, expires: day + days });
  reopenOldWound(n, { targetId: PLAYER_ID, kind: 'refused', day });
}

/**
 * 찾아와 청한 이웃 b에게 a가 물건이나 돈을 내주었다 (village/plea.ts. 물건은 부르는 쪽이 옮긴다).
 * 같은 두 집 사이의 도움이 5일 안에 이미 기록에 올랐으면 새 줄도 새 고마움도 만들지 않는다: 밤마다 청해도 기록이 덮이지 않는다
 */
export function giveToNeighbor(a: Npc, b: Npc, place: string, item: string, causeId?: number) {
  recordMutualAction(a, b, {
    aText: `${place}에서 사정이 딱해 보이는 ${b.name}에게 ${J(item, '을', '를')} 조금 나눠 주었다.`,
    bText: `형편이 막혔던 날 ${place}에서 ${a.name}에게 ${J(item, '을', '를')} 도움받았다.`,
    tag: 'help', deltaA: 4, deltaB: 10, helpedB: true,
  });
  const from = B.indexOf(a.home);
  const to = B.indexOf(b.home);
  if (findRecentChronicle(['aid'], (e) => e.houses[0] === from && e.houses[1] === to, 5)) return;
  recordNeighborAid(a, b, item, causeId);
}

export const REFUSAL_RELATION_LOSS = 4;
export const ROMANCE_COMMITMENT = 60;

/**
 * 어려운 날 b의 청을 a가 물리쳤다. 약한 원한으로 남는다: 혼자로는 앙갚음 문턱(-22)에 못 미치고, 다른 일과 겹칠 때 무게가 된다.
 * 연대기 줄이 없는 일이라 원인(causeId)은 두지 않는다. 가까운 사이면 물리친 쪽도 뉘우칠 수 있다. 난수를 쓰지 않는다
 */
export function refuseNeighbor(a: Npc, b: Npc, place: string, day: number) {
  recordMutualAction(a, b, {
    aText: `${place}에서 ${J(b.name, '이', '가')} 도움을 청했지만 자기 집 사정상 거절했다.`,
    bText: `곤란한 날 ${place}에서 ${a.name}에게 사정해 보았으나 냉정히 거절당했다.`,
    tag: 'refusal', deltaA: 0, deltaB: -REFUSAL_RELATION_LOSS,
  });
  if (privateParticipant(a.id) || privateParticipant(b.id)) return;
  const [refused, days] = THOUGHT_VALUES.refused;
  b.thoughts = addThought(b.thoughts ?? [], { targetId: a.id, kind: 'refused', strength: refused, day, expires: day + days });
  reopenOldWound(b, { targetId: a.id, kind: 'refused', day }); // 예전에 당한 일이 기록에 있으면 함께 되살아난다
  if (!hasNpcTieOrFriend(a, b.id) || hasRemorseSince(a, b.id, b.home.hungerSince ?? day)) return;
  const strength = remorseStrength(a, b, day);
  if (strength) rememberDebt(a, b.id, 'remorse', day, hungerCause(b.home)?.id, strength, 'refusal');
}

export function maybeHelpInEncounter(a: Npc, b: Npc, place: string): boolean {
  if (a.home === b.home || !a.home || !b.home) return false;
  const needHelp = b.home.hunger >= 1 || !!b.home.noStone;
  if (!needHelp) return false;
  const day = dayOf();
  const receivers = family(b.home);
  if (family(a.home).some((member) => member.repayHistory?.some((entry) => entry.day === day &&
      receivers.some((resident) => resident.id === entry.targetId)))) return false;
  ensureHouseFields(a.home);
  ensureHouseFields(b.home);
  if (a.life?.events.some((e) => e.day === dayOf() && e.tag === 'help')) return false;
  if (a.life?.events.some((e) => e.day === dayOf() && e.tag === 'refusal' && e.text.includes(b.name))) return false;

  const relation = getNpcRelScore(a, b.id);
  const friend = relation >= 25 || hasNpcTieOrFriend(a, b.id);
  const { owe, sum } = thoughtsAbout(a.thoughts ?? [], b.id, day);
  const reduction = owe > 0 && !privateParticipant(a.id) && !privateParticipant(b.id)
    ? Math.max(0, Math.min(15, Math.floor((owe + sum) / 3))) : 0;
  const gratefulFriend = !friend && relation >= 25 - reduction;
  const grain = Object.entries(a.home.pantry ?? {}).find(([id, q]) => q > 0 && CROPS[id]);
  const spareFood = pantryMealsOf(a.home) > dailyMealsOf(a.home) * 1.5;

  // 1) 오랜 친구·동료: 인정이 낮아도 의리가 높고 식량/돈이 남으면(또는 의리 극대) 내어준다
  if ((friend || gratefulFriend) && a.tr.의리 >= 60 && (a.home.hunger === 0 || a.tr.의리 >= 75)) {
    if (grain && (spareFood || a.tr.의리 >= 75)) {
      const [cid] = grain;
      const cName = CROPS[cid].name;
      a.home.pantry![cid]--;
      if (a.home.pantry![cid] <= 0) delete a.home.pantry![cid];
      b.home.pantry![cid] = (b.home.pantry![cid] ?? 0) + 1;
      addHouseLog(a.home, `${a.name}: ${b.name}에게 ${cName} 1자루 건넴`);
      addHouseLog(b.home, `${a.name}에게서 ${cName} 1자루를 받아 급한 끼니를 이었다`);
      const aMsg =
        a.tr.인정 < 50
          ? `${place}에서 굶주린 옛 친구 ${J(b.name, '을', '를')} 지나칠 수 없어 마지막 ${cName} 자루를 선뜻 내주었다.`
          : `${place}에서 친구 ${b.name}의 집 사정을 듣고 ${cName} 한 자루를 나눠 주었다.`;
      const bMsg = `궁하던 날 ${place}에서 ${J(a.name, '이', '가')} 제 집 ${cName} 자루를 내주어 버틸 수 있었다.`;
      recordMutualAction(a, b, { aText: aMsg, bText: bMsg, tag: 'help', deltaA: 8, deltaB: 16, helpedB: true, tieKind: '친구' });
      recordNeighborAid(a, b, cName);
      if (gratefulFriend) gratitudeObserver.record?.('aid');
      showEncounter(a, b, place, 'food', cName);
      return true;
    }
    if (a.home.money >= 6) {
      a.home.money -= 4;
      b.home.money += 4;
      const aMsg = `${place}에서 곤란해하는 친구 ${b.name}에게 4닢을 내어주며 체면을 세워 주었다.`;
      const bMsg = `형편이 막혔던 날 ${place}에서 ${a.name}에게 4닢을 도움받았다.`;
      recordMutualAction(a, b, { aText: aMsg, bText: bMsg, tag: 'help', deltaA: 8, deltaB: 16, helpedB: true, tieKind: '친구' });
      recordNeighborAid(a, b, '4닢');
      if (gratefulFriend) gratitudeObserver.record?.('aid');
      showEncounter(a, b, place, 'money');
      return true;
    }
  }

  if (friend && b.home.hunger > 0) {
    // 굶는 친구를 돕지 못한 뉘우침. 원인은 그 집의 굶주림 기록이고, 연대기 줄을 새로 만들지 않는다.
    // 같은 굶주림 동안 몇 번 마주쳐도 한 번만 남긴다.
    const strength = hasRemorseSince(a, b.id, b.home.hungerSince ?? day) ? 0 : remorseStrength(a, b, day);
    if (strength) rememberDebt(a, b.id, 'remorse', day, hungerCause(b.home)?.id, strength, 'refusal');
  }

  // 2) 낯선 사람: 인정이 높고 자기 집 여유가 있어야 돕고, 인정이 낮으면 거절한다
  if (!friend) {
    if (a.tr.인정 >= 70 && a.tr.자기보호 < 70 && spareFood && a.home.money >= 8 && grain) {
      const [cid] = grain;
      const cName = CROPS[cid].name;
      a.home.pantry![cid]--;
      if (a.home.pantry![cid] <= 0) delete a.home.pantry![cid];
      b.home.pantry![cid] = (b.home.pantry![cid] ?? 0) + 1;
      recordMutualAction(a, b, {
        aText: `${place}에서 사정이 딱해 보이는 ${b.name}에게 ${J(cName, '을', '를')} 조금 나눠 주었다.`,
        bText: `모르는 사이였던 ${J(a.name, '이', '가')} ${place}에서 ${J(cName, '을', '를')} 나눠 주어 살았다.`,
        tag: 'help',
        deltaA: 6,
        deltaB: 14,
        helpedB: true,
      });
      recordNeighborAid(a, b, cName);
      showEncounter(a, b, place, 'food', cName);
      return true;
    }
    if (a.tr.인정 < 65) {
      recordMutualAction(a, b, {
        aText: `${place}에서 낯선 ${J(b.name, '이', '가')} 곡식을 청했지만 자기 집 사정상 거절했다.`,
        bText: `곤란한 날 ${place}에서 ${a.name}에게 사정해 보았으나 냉정히 거절당했다.`,
        tag: 'refusal',
        deltaA: 0,
        deltaB: -4,
      });
      // 굶던 날 거절당한 일은 약한 원한으로 남는다. 혼자로는 앙갚음 문턱(-22)에 못 미치고, 다른 일과 겹칠 때 무게가 된다.
      // 연대기 줄이 없는 일이라 원인(causeId)은 두지 않는다. 난수를 쓰지 않는다
      const [refused, days] = THOUGHT_VALUES.refused;
      if (!privateParticipant(a.id) && !privateParticipant(b.id)) {
        b.thoughts = addThought(b.thoughts ?? [], { targetId: a.id, kind: 'refused', strength: refused, day, expires: day + days });
        reopenOldWound(b, { targetId: a.id, kind: 'refused', day }); // 예전에 당한 일이 기록에 있으면 함께 되살아난다
      }
      showEncounter(b, a, place, 'refusal');
      return true;
    }
  }
  return false;
}

/**
 * 매 20분(t % 20 === 0) 실제로 가까이 서 있고 여유가 있는 주민 쌍을 찾아 교류·우정·도움·연애를 쌓는다.
 * - 한 슬롯당 한 사람 1회만 처리해 중복 기록을 막고, 쌍별 3시간 쿨다운을 둬 가만히 서 있어도 무한 누적되지 않게 한다.
 */
export function stepNpcSocial(t: number) {
  if (t % 20 !== 0 || t < 6 * 60 || t > 22 * 60) return;
  ensureLifeRecords();
  const h = hourOf();
  const d = dayOf();
  const pool = G.npcs.filter(canSocializeNow);
  if (pool.length < 2) return;

  const handled = new Set<number>();
  for (let i = 0; i < pool.length; i++) {
    const a = pool[i];
    if (handled.has(a.id) || !a.life || inChat(a)) continue; // 이미 다른 사람과 이야기하는 중이면 새 만남을 만들지 않는다

    // 2칸 이내의 인접 상대 중 쿨다운이 지난 1명 찾기
    const partner = pool.find((b, j) => {
      if (j <= i || handled.has(b.id) || !b.life || inChat(b)) return false;
      if (cheb(a, b) > 2 && !acrossTable(a, b)) return false; // 탁자를 사이에 두고 마주 앉은 사람과도 이야기한다
      const bothWorking = !FREE_SOCIAL_KEYS.has(a.key ?? '') && !FREE_SOCIAL_KEYS.has(b.key ?? '');
      if (bothWorking && !(h >= 11 && h < 14) && h < 17) return false;
      const prevMins = a.life!.rels?.[b.id]?.lastMins ?? -9999;
      return G.mins - prevMins >= SOCIAL_COOLDOWN_MINS;
    });
    if (!partner || !partner.life) continue;
    if (
      (a.lastConflictDay === d && a.dramaState?.otherId === partner.id) ||
      (partner.lastConflictDay === d && partner.dramaState?.otherId === a.id) ||
      avoidingNow(a, partner.id) || avoidingNow(partner, a.id) // 방금 서로 비켜 간 사이는 잡담하지 않는다 (socialDrama.ts maybeAvoid)
    ) {
      continue;
    }

    const known = getNpcRelScore(a, partner.id) >= 15 || getNpcRelScore(partner, a.id) >= 15;
    const initiateChance = known
      ? 0.55
      : 0.14 + Math.max(a.tr.사교성, partner.tr.사교성) / 145;
    if (!chance(initiateChance)) continue;
    // 일하러 가야 할 사람(Npc.overdue)과는 새 이야기를 시작하지 않는다. 확률을 굴린 뒤에 걸러 굴리는 횟수는 그대로 둔다(결정성)
    if (a.overdue || partner.overdue) continue;

    handled.add(a.id);
    handled.add(partner.id);
    meetChat(a, partner);
    const place = placeLabelNear(a.x, a.y);

    // 곤란한 집 도움/거절 사건 우선 판정 (양방향 순서대로 확인)
    const helped = maybeHelpInEncounter(a, partner, place) || maybeHelpInEncounter(partner, a, place);
    if (helped) continue;

    const ra = ensureNpcRel(a, partner.id, partner.name);
    const rb = ensureNpcRel(partner, a.id, a.name);
    if (!ra || !rb) continue;

    ra.lastDay = d;
    ra.lastMins = G.mins;
    rb.lastDay = d;
    rb.lastMins = G.mins;

    // 화로 버티는 사람(트라우마 50 이상)은 만남이 반쯤은 말다툼으로 끝난다 (units/coping.ts)
    const sharp = [a, partner].find((x) => copingOf(x) === '분노' && traumaBand(x) >= 1);
    if (sharp && chance(0.5)) {
      const other = sharp === a ? partner : a;
      recordMutualAction(sharp, other, {
        aText: `${place}에서 ${other.name}에게 괜히 날을 세웠다.`,
        bText: `${place}에서 ${J(sharp.name, '이', '가')} 이유 없이 쏘아붙였다. 요즘 사람이 달라졌다.`,
        tag: 'quarrel',
        deltaA: -3,
        deltaB: -6,
      });
      showEncounter(sharp, other, place, 'quarrel');
      continue;
    }

    ra.score = Math.min(100, ra.score + 4 + Math.round(partner.tr.사교성 / 35));
    rb.score = Math.min(100, rb.score + 4 + Math.round(a.tr.사교성 / 35));
    const passed = spreadRumorOnMeet(a, partner, d);
    if (passed) {
      // 방금 들은 사람은 heardBy 맨 끝, 건넨 사람은 toldBy에 있다. 곁에 있던 주인공도 엿듣는다
      const listenerId = passed.heardBy[passed.heardBy.length - 1];
      const [speaker, listener] = listenerId === partner.id ? [a, partner] : [partner, a];
      overhearRumor(passed, speaker, listener);
    }

    // 친구 형성 전환점 (최초 25 이상 도달, 다른 집)
    if (a.home !== partner.home && ra.score >= 25 && rb.score >= 25 && !a.life.ties.some((x) => x.targetId === partner.id)) {
      addLifeTie(a.life, { targetId: partner.id, name: partner.name, kind: '친구', note: partner.job });
      addLifeTie(partner.life, { targetId: a.id, name: a.name, kind: '친구', note: a.job });
      addLifeEvent(a, `${place}에서 ${partner.name}와 자주 마주치며 이야기를 나눈 끝에 가까운 친구가 되었다.`, 'friendship', d);
      addLifeEvent(partner, `${place}에서 ${a.name}와 자주 이야기를 나누며 믿을 만한 친구가 되었다.`, 'friendship', d);
      showEncounter(a, partner, place, 'friendship');
      continue;
    }

    // 성인·다른 집·미혼 쌍의 연애 발전 (일부 쌍만 연애로, 나머지는 친구로 남는다)
    const adults =
      !['학생', '영주', '현자', '당주', '학자'].includes(a.job) &&
      !['학생', '영주', '현자', '당주', '학자'].includes(partner.job) &&
      a.home !== partner.home;
    if (!adults) {
      showEncounter(a, partner, place);
      continue;
    }

    if (
      a.life.romance.partnerId === partner.id &&
      partner.life.romance.partnerId === a.id &&
      a.life.romance.stage === '호감'
    ) {
      a.life.romance.score += 18;
      partner.life.romance.score += 18;
      if (a.life.romance.score >= ROMANCE_COMMITMENT) {
        a.life.romance.stage = '연인';
        partner.life.romance.stage = '연인';
        addLifeTie(a.life, { targetId: partner.id, name: partner.name, kind: '연인', note: partner.job });
        addLifeTie(partner.life, { targetId: a.id, name: a.name, kind: '연인', note: a.job });
        addLifeEvent(a, `${place}에서 ${partner.name}와 마음을 확인하고 연인이 되었다.`, 'romance', d);
        addLifeEvent(partner, `${place}에서 ${a.name}와 마음을 확인하고 연인이 되었다.`, 'romance', d);
      }
      showEncounter(a, partner, place, a.life.romance.stage === '연인' ? 'romance' : 'affection');
      continue;
    }

    if (
      !isPartyMember(a) &&
      !isPartyMember(partner) &&
      a.life.romance.partnerId === undefined &&
      partner.life.romance.partnerId === undefined &&
      ra.score >= 45 &&
      rb.score >= 45 &&
      chance(a.gender !== partner.gender ? 0.25 : 0.06)
    ) {
      a.life.romance = { partnerId: partner.id, partnerName: partner.name, stage: '호감', score: 30 };
      partner.life.romance = { partnerId: a.id, partnerName: a.name, stage: '호감', score: 30 };
      addLifeEvent(a, `${place}에서 ${partner.name}와 나란히 이야기를 나누다 문득 마음이 끌렸다.`, 'romance', d);
      addLifeEvent(partner, `${place}에서 ${a.name}와 오래 웃고 이야기하며 마음이 기울었다.`, 'romance', d);
      showEncounter(a, partner, place, 'affection');
    } else {
      showEncounter(a, partner, place);
    }
  }
}

/** 플레이어와의 관계 변화를 인물 기록에 반영한다 */
export function recordPlayerBond(n: Npc, text: string, romanceStage?: RomanceStage, helped = false) {
  ensureLifeRecords();
  addLifeEvent(n, text, helped ? 'player_help' : 'player');
  if (n.life) {
    const rel = ensureNpcRel(n, -1, P.name);
    if (rel) {
      rel.score = Math.max(-50, Math.min(100, n.bond ?? rel.score));
      rel.lastDay = dayOf();
      rel.lastMins = G.mins;
      if (helped) rel.helped = true;
      if (!rel.memories.includes(text)) rel.memories.push(text);
    }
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
export function transferLifeToTwisted(npc: Npc, foe: Foe, causeText: string, witnessed?: boolean) {
  ensureLifeRecords();
  const life = npc.life!;
  life.events.push({ day: dayOf(), text: causeText, tag: 'twist' });
  const homeIdx = B.indexOf(npc.home);
  const causeId = findPersonalCause(npc.id, homeIdx)?.id;
  const entry = addChronicle({ kind: 'twist', tpl: 'twist', roles: { actor: npc.id }, vars: { cause: causeText, actor: npc.name }, text: `${J(npc.name, '이', '가')} 뒤틀렸다. ${causeText}`, who: [npc.id], houses: [homeIdx], causeId, witnessed });
  const copiedRels: Record<number, NpcRel> | undefined = life.rels
    ? Object.fromEntries(Object.entries(life.rels).map(([k, v]) => [k, { ...v, memories: [...v.memories] }]))
    : undefined;
  foe.life = {
    ...life,
    ties: life.ties.map((t) => ({ ...t })),
    rels: copiedRels,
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
  return entry;
}

const WILD_JOBS = ['무역주 상단 짐꾼', '잿빛 하류 약초꾼', '떠돌이 대장장이', '길 잃은 순찰병', '등잔주 옛 소농', '무역로 마부'];
const WILD_HOMES = ['무역주 변두리', '잿빛 하류', '서쪽 경계 초막', '등잔주 남쪽 촌락'];
const WILD_STORIES = [
  '{name}은(는) 병든 누이를 먹여 살리려 몰래 팔을 바꿔 내다 팔려 했다. 신경이 끊어지는 고통 끝에 빛과 함께 이성을 잃었다.',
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
        : `${J(name, '은', '는')} 굶주림 끝에 칼과 돌팔매를 들고 엠버리 서쪽 길목 바위 뒤에 숨어들었다.`,
    ties: [],
    events: [{ day: dayOf(), text: '상단 짐수레를 노리고 서쪽 길목에 매복했다.' }],
    romance: { stage: '없음', score: 0 },
  };
  foe.tr ??= {
    연방신뢰: 5 + R(25),
    인정: 15 + R(45),
    자기보호: 45 + R(45),
    야망: 50 + R(45),
    의리: 20 + R(50),
    사교성: 20 + R(45),
  };
  foe.wounds = [];
}

/** 전투가 시작될 때 참가한 적들의 기록에 현재 조우 사실을 남긴다 */
export function recordCombatEncounter(foes: Foe[]) {
  ensureLifeRecords();
  for (const f of foes) {
    if (!f.life) continue;
    const where = f.x < 8 ? '서쪽 황무지' : '엠버리 들판';
    addLifeEvent(f, `${where}에서 ${P.name} 일행과 마주쳤다.`, 'encounter');
  }
}
