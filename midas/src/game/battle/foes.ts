// 대치 전투의 적. 이름·부위·능력치·행동·문장을 적마다 두고, 일반 뒤틀린 자는 재질과 부위로 만든다.
// 전투 중 바뀌는 값(부위 체력·허기·지침)은 엔진(KingState)이 가진다.
//
// - 숲의 왕: 바위산 꼭대기의 뒤틀린 자. 느리고 단단하다. 날뛸수록 허기가 쌓여 지치고, 지치면 먹이로 달랜다
// - 곰: 숲과 산자락의 짐승. 앞발과 이빨, 멀면 들이받는다. 짐승이라 허기가 쌓여 지치고 먹이로 달랜다. 몸통 절반 아래에서 성난다
// - 도적: 길목의 사람. 칼과 돌팔매. 날래서 처음부터 한 라운드에 두 번 움직이지만 몸은 약하다.
//   지치지 않고 먹이로 달래지 못한다. 몸통이 절반 아래면 말을 걸어 항복을 받는다
// - 지팡이 도적: 도적 무리의 우두머리. 날래서 늘 두 번 움직이고, 훔친 번개 지팡이(세 번뿐)를 떨어져서 쏘고, 붙으면 물러서며 단검. 번개가 다하면 단검과 발 걸기
// - 독사: 작고 날래서 잘 피하고 한 라운드에 두 번 움직인다. 독니에 물리면 독이 남는다(천으로 짜낸다). 독니를 부수면 물지 못한다
// - 들개: 무리로 다니는 작은 짐승. 몸이 약하고 날래다. 붙으면 물고, 뒤 칸에서도 뛰어들어 문다. 굶주려 먹이로 달래고, 다치면 달아난다
// - 큰사슴: 먼저 덤비지 않는 짐승. 뿔(물러서면 헛친다)과 앞발. 독사와 함께, 다치면 달아난다(뒷다리·꼬리를 부수면 못 달아난다)
//
// 예고 읽기 자동 플레이 승률(1000판, 남자 주인공): 숲의 왕 61% · 곰 84% · 도적 92% · 지팡이 도적 87% · 독사 74%(달아남 26%) · 큰사슴 77%(달아남 23%). 아무렇게나 누르면 이기는 판은 모두 15% 아래
import type { ArmKey } from './gear';
import { fighterFor } from './fighters';
import type { Dist, HeroActId, KingMove, PartKey } from './engine';

export type FoeId = 'forestKing' | 'bear' | 'bandit' | 'wandBandit' | 'snake' | 'moose' | 'dog' | 'shark' | 'kraken' | 'tentacle' | 'frogfolk' | 'sixleg' | 'fox' | 'twisted' | 'person';

export interface PersonFoeOptions {
  /** 싸움꾼 직업 키 (fighters.ts) */
  fighter: string;
  /** 화면 이름 */
  name: string;
  /** 이름 밑줄 (직업 · 사람) */
  sub: string;
  /** 세계 몸에서 가져온 부위 체력 */
  body?: Partial<Record<PartKey, { hp: number; max: number }>>;
  /** 직업 기술에 더한 기술 (바람통 팔찌 등) */
  extraSkills?: HeroActId[];
  /** 소지품 수 (바람통 팔찌 등) */
  items?: Partial<{ bracelet: number }>;
  /** 굳은 팔 (강꾼 돌손) */
  stoneArms?: ArmKey[];
}

export interface TwistedOptions {
  material?: string;
  part?: string;
  named?: boolean;
  hpRatio?: number;
}

type TwistedShot = { name: string; effect?: 'cold' | 'poison' | 'push' };

export interface FoeTexts {
  win: string;
  subdued: string;
  /** 지쳤을 때 먹이를 던져 싸움을 거둠 */
  calmFeed: string;
  /** 말을 걸어 싸움을 거둠 (도적 항복) */
  calmTalk: string;
  fled: string;
  /** 도망칠 때 (주인공이 …) */
  fleeRun: string;
  /** 도망에 실패했을 때 */
  fleeFail: string;
  /** 주인공이 쓰러질 때 시야가 …번진다 */
  loseSight: string;
  phase2: string;
  /** 휘청여 한 차례 쉼 */
  stunned: string;
  approach: string;
  /** 다가서기 예고 (자세) */
  approachTell: string;
  rest: string;
  /** 지쳤을 때 말을 걸면 */
  talkTired: string;
  /** 말이 닿지 않을 때 */
  talkNo: string;
  /** 주인공 공격이 빗나갈 때 스치는 겉 (돌결·털가죽·옷자락) */
  surface: string;
  /** 부위를 부쉈을 때 */
  broke: Record<PartKey, string>;
  /** 물러서기 (생략하면 도적 문장) */
  backoff?: string;
  /** 크게 다쳐 달아날 때 (짐승) */
  runOff?: string;
  /** 같은 행동을 다른 짐승이 쓸 때의 동작 문장 (없으면 그 행동의 기본 문장) */
  acts?: Partial<Record<KingMove, string>>;
  /** 같은 행동의 예고 자세 (없으면 기본) */
  tells?: Partial<Record<KingMove, string>>;
  /** 큰 한 방(내려찍기·물어뜯기)의 빗나감·틈 문장 */
  openings?: Partial<Record<KingMove, { whiff: string; gap: string }>>;
}

export interface FoeProfile {
  id: FoeId;
  name: string;
  /** 판 아래 이름 밑줄 (재질·종류) */
  sub: string;
  stats: { speed: number; acc: number; dodge: number; crit: number; dmg?: number };
  parts: Record<PartKey, [name: string, max: number, armor: number]>;
  /** 허기가 쌓여 지치고, 지치면 먹이로 달랠 수 있다 */
  hungry: boolean;
  /** 몸통 절반 아래에서 성나 한 라운드에 두 번 움직인다 */
  phase2: boolean;
  /** 날래서 처음부터 한 라운드에 두 번 움직인다 */
  quick?: boolean;
  /** 항복 설득과 거래가 가능한 사람 */
  surrenders: boolean;
  /** 위협을 받는 야생동물의 덩치 */
  scare?: 'large' | 'small';
  /** 번개 지팡이에 든 번개 (지팡이 도적) */
  charges?: number;
  twisted?: { family: 'hard' | 'soft' | 'ranged'; source: PartKey; shot?: TwistedShot; named: boolean };
  person?: { fighter: string; skills: readonly HeroActId[]; bracelets: number; wands: number; nails: number; stoneArms: ArmKey[] };
  /**
   * 적 부위-기술 표 (docs/combat.md 8장 결정 2): 이 적이 그 기술을 쓰려면 여기 적은 부위가 모두 성해야 한다.
   * 적지 않은 기술은 engine.ts KING_MOVES의 needs(그 가운데 하나라도 성하면 쓴다)를 따른다.
   * 예: 곰 할퀴기는 두 앞발을 번갈아 휘두르므로 앞발 하나만 꺾여도 못 한다
   */
  needs?: Partial<Record<KingMove, readonly PartKey[]>>;
  /** 머리를 부숴도 막히는 기술이 없는 적: 대신 머리가 부서지면 어지러워 명중 -10 */
  dizzyHead?: boolean;
  /** 지금 고를 수 있는 행동과 가중치 (party: 서 있는 우리 편 수) */
  options: (dist: Dist, ok: (m: KingMove) => boolean, hurt: boolean, last: KingMove | null, party?: number) => [KingMove, number][];
  texts: FoeTexts;
}

const FIRST_FOES: Record<'forestKing' | 'bear' | 'bandit', FoeProfile> = {
  forestKing: {
    id: 'forestKing',
    name: '숲의 왕',
    sub: '이끼 낀 돌 · 뒤틀린 자',
    stats: { speed: 2, acc: 76, dodge: 5, crit: 6, dmg: 1 },
    parts: { head: ['나무 관', 10, 1], torso: ['몸통', 27, 2], larm: ['왼팔', 15, 1], rarm: ['오른팔', 13, 1], legs: ['다리', 14, 2] },
    hungry: true,
    phase2: true,
    surrenders: false,
    needs: { thrash: ['larm', 'rarm'] },
    // 이 순서와 가중치는 예전 planKing 그대로다 (기록 지문이 같아야 한다). 우리 편이 셋 이상일 때만 무리 대응을 섞는다
    options: (dist, ok, hurt, last, party = 1) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('smash')) o.push(['smash', party >= 3 ? 2 : 5]);
        if (ok('sweep')) o.push(['sweep', 3]);
        if (ok('quake')) o.push(['quake', 3]);
        if (party >= 3 && ok('thrash')) o.push(['thrash', 2]);
      } else {
        if (ok('roots')) o.push(['roots', 4]);
        if (ok('quake')) o.push(['quake', 3]);
        if (party >= 3 && dist === 1 && ok('thrash')) o.push(['thrash', 1]);
        o.push(['approach', ok('quake') ? 2 : 3]);
      }
      if (ok('moss') && hurt && last !== 'moss') o.push(['moss', 2]);
      return o;
    },
    texts: {
      win: '숲의 왕의 몸통이 갈라진다. 이끼빛이 한 번 번쩍이고 꺼진다.',
      subdued: '숲의 왕이 무릎을 꿇고 앞으로 쓰러진다. 돌 틈으로 숨만 오간다.',
      calmFeed: '숲의 왕이 고기를 끌어안고 주저앉는다. 먹는 동안 이쪽을 보지 않는다. 바위 그늘로 물러난다.',
      calmTalk: '',
      fled: '바위산 계단을 굴러 내려왔다. 위에서 돌 부딪는 소리가 멎는다.',
      fleeRun: '계단 쪽으로 뛴다.',
      fleeFail: '발이 미끄러져 계단 앞에서 멈췄다.',
      loseSight: '이끼빛으로',
      phase2: '숲의 왕이 성났다 — 두 번 움직이고, 읽히지 않는다',
      stunned: '숲의 왕이 휘청이며 자세를 다시 잡는다.',
      approach: '숲의 왕이 무겁게 한 걸음 내딛는다. 바닥이 울린다.',
      approachTell: '무겁게 한 걸음 내딛는다',
      rest: '숲의 왕이 숨을 몰아쉰다. 덤비지 않는다.',
      talkTired: '숲의 왕이 숨을 고르며 고개를 든다. 덤비지 않는다.',
      talkNo: '말은 닿지 않는다. 돌 사이로 바람 소리만 난다.',
      surface: '돌결',
      broke: {
        head: '나무 관이 꺾였다 — 이끼가 더 덮이지 않는다',
        torso: '',
        larm: '왼팔이 부서졌다 — 휩쓸기·뿌리 당기기 못 함',
        rarm: '오른팔이 부서졌다 — 내려찍기를 못 한다',
        legs: '다리가 부서졌다 — 땅울림을 못 하고 느려진다',
      },
    },
  },
  bear: {
    id: 'bear',
    name: '곰',
    sub: '갈색 곰 · 짐승',
    stats: { speed: 5, acc: 80, dodge: 6, crit: 10, dmg: 1 },
    parts: { head: ['머리', 12, 0], torso: ['몸통', 29, 1], larm: ['왼 앞발', 12, 1], rarm: ['오른 앞발', 12, 1], legs: ['뒷다리', 14, 1] },
    hungry: true,
    phase2: true,
    surrenders: false,
    needs: { claw: ['larm', 'rarm'], thrash: ['larm', 'rarm'] },
    scare: 'large',
    options: (dist, ok, _hurt, last, party = 1) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('claw')) o.push(['claw', 4]);
        if (ok('bite')) o.push(['bite', 3]);
        if (party >= 3 && ok('thrash')) o.push(['thrash', party >= 4 ? 5 : 5]);
      } else {
        if (ok('charge')) o.push(['charge', 4]);
        if (party >= 3 && dist === 1 && ok('thrash')) o.push(['thrash', party >= 4 ? 3 : 2]);
        o.push(['approach', ok('charge') ? 2 : 4]);
      }
      if (last !== 'roar') o.push(['roar', 2]);
      return o;
    },
    texts: {
      win: '곰이 옆으로 무너진다. 거친 숨이 몇 번 오가다 멎는다.',
      subdued: '곰이 앞발을 꺾고 엎드린다. 숨은 붙어 있다.',
      calmFeed: '곰이 먹이를 물고 돌아선다. 덤불 속으로 어슬렁어슬렁 사라진다.',
      calmTalk: '',
      fled: '덤불 사이로 굴러 달아났다. 곰은 더 쫓아오지 않는다.',
      fleeRun: '등을 돌려 덤불 쪽으로 뛴다.',
      fleeFail: '덤불에 발이 걸려 멈췄다.',
      loseSight: '붉게',
      phase2: '곰이 성났다 — 두 번 움직인다',
      stunned: '곰이 머리를 흔들며 자세를 다시 잡는다.',
      approach: '곰이 낮게 으르렁거리며 다가온다.',
      approachTell: '고개를 낮추고 냄새를 맡는다',
      rest: '곰이 혀를 빼물고 헐떡인다. 덤비지 않는다.',
      talkTired: '곰이 귀를 세우고 이쪽을 본다. 덤비지 않는다.',
      talkNo: '곰은 으르렁거릴 뿐이다.',
      surface: '털가죽',
      broke: {
        head: '머리를 크게 맞았다 — 물어뜯지 못한다',
        torso: '',
        larm: '왼 앞발이 꺾였다',
        rarm: '오른 앞발이 꺾였다',
        legs: '뒷다리가 꺾였다 — 들이받지 못하고 느려진다',
      },
      tells: { thrash: '[임시] 뒷발로 일어서서 양 앞발을 크게 벌린다' },
      acts: { thrash: '[임시] 곰이 양 앞발을 마구 휘두르며 사방을 후려친다.' },
    },
  },
  bandit: {
    id: 'bandit',
    name: '도적',
    sub: '길목의 도적 · 사람',
    stats: { speed: 6, acc: 88, dodge: 17, crit: 18, dmg: 0 },
    parts: { head: ['머리', 8, 0], torso: ['몸통', 16, 0], larm: ['왼팔', 7, 0], rarm: ['오른팔', 18, 0], legs: ['다리', 9, 0] },
    hungry: false,
    phase2: false,
    quick: true,
    surrenders: true,
    needs: { sever: ['rarm'], flurry: ['rarm'] },
    dizzyHead: true,
    options: (dist, ok, hurt, last, party = 1) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('cut')) o.push(['cut', party >= 4 ? 1 : 5]);
        if (ok('chop')) o.push(['chop', party >= 4 ? 7 : party >= 3 ? 3 : 1]);
        if (ok('feint')) o.push(['feint', party >= 3 ? 1 : 2]);
        if (last !== null && last !== 'sever' && ok('sever')) o.push(['sever', party >= 4 ? 2 : 1]);
        if (party >= 2 && ok('flurry')) o.push(['flurry', party >= 4 ? 12 : party >= 3 ? 11 : 4]);
        if (hurt && ok('backoff')) o.push(['backoff', 1]);
      } else {
        if (ok('sling')) o.push(['sling', 1]);
        o.push(['approach', 2]);
        o.push(['rest', 2]);
      }
      return o;
    },
    texts: {
      win: '도적이 칼을 놓치고 쓰러진다. 다시 일어나지 않는다.',
      subdued: '도적이 무릎을 꿇는다. 칼을 멀리 걷어찬다.',
      calmFeed: '',
      calmTalk: '도적이 칼을 내려놓고 뒷걸음질한다. 길 밖으로 달아난다.',
      fled: '길을 벗어나 달아났다. 등 뒤에서 욕설이 멀어진다.',
      fleeRun: '등을 돌려 뛴다.',
      fleeFail: '도적이 앞을 막아선다. 달아나지 못했다.',
      loseSight: '어둡게',
      phase2: '',
      stunned: '도적이 비틀거리며 칼을 다시 쥔다.',
      approach: '도적이 칼끝을 겨눈 채 다가온다.',
      approachTell: '칼끝을 겨누고 발을 옮긴다',
      rest: '도적이 숨을 고른다.',
      talkTired: '',
      talkNo: '도적이 코웃음 친다. 아직 해볼 만하다는 얼굴이다.',
      surface: '옷자락',
      broke: {
        head: '도적이 머리를 맞고 휘청인다',
        torso: '',
        larm: '도적의 왼팔이 늘어졌다 — 돌팔매를 못 쓴다',
        rarm: '도적의 오른팔이 늘어졌다 — 칼을 못 쓴다',
        legs: '도적의 다리가 꺾였다 — 발을 걸지도 물러서지도 못한다',
      },
    },
  },
};

// ───────── 지팡이 도적·독사·큰사슴 (마을의 지도 적을 넘겨 받는다: combat/duel.ts duelFoeId) ─────────
const MORE_FOES: Record<'wandBandit' | 'snake' | 'moose' | 'dog', FoeProfile> = {
  wandBandit: {
    id: 'wandBandit',
    name: '지팡이 도적',
    sub: '번개 지팡이 · 도적 우두머리',
    stats: { speed: 6, acc: 85, dodge: 16, crit: 10, dmg: 1 },
    parts: { head: ['머리', 9, 0], torso: ['몸통', 23, 1], larm: ['왼팔', 9, 0], rarm: ['지팡이 든 팔', 9, 0], legs: ['다리', 10, 0] },
    hungry: false,
    phase2: false,
    quick: true,
    surrenders: true,
    needs: { stab: ['larm'], sever: ['larm'], flurry: ['larm'] }, // 오른손은 지팡이를 쥐어 단검은 왼손이다
    dizzyHead: true,
    charges: 3,
    options: (dist, ok, hurt, last, party = 1) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        // 붙으면 물러서서 쏠 틈을 만든다. 번개가 다하면 단검과 발 걸기
        if (ok('bolt')) o.push(['bolt', 2]);
        if (ok('backoff')) o.push(['backoff', ok('bolt') ? 3 : hurt ? 1 : 0]);
        if (ok('stab')) o.push(['stab', ok('bolt') ? 2 : 4]);
        if (last !== null && last !== 'sever' && ok('sever')) o.push(['sever', 1]);
        if (party >= 2 && ok('flurry')) o.push(['flurry', party >= 4 ? 3 : party >= 3 ? 2 : 1]);
        if (!ok('bolt') && ok('feint')) o.push(['feint', 2]);
      } else {
        if (ok('bolt')) o.push(['bolt', 3]);
        if (party >= 3 && dist === 1 && ok('flurry')) o.push(['flurry', party >= 4 ? 3 : 2]);
        if (dist === 1 || !ok('bolt')) o.push(['approach', ok('bolt') ? 3 : 2]);
        if (dist === 2 && !ok('bolt')) o.push(['rest', 2]);
      }
      return o.filter(([, w]) => w > 0);
    },
    texts: {
      win: '지팡이 도적이 무릎을 꿇고 쓰러진다. 지팡이가 손에서 굴러 나온다.',
      subdued: '지팡이 도적이 쓰러진다. 지팡이를 발로 밟아 둔다.',
      calmFeed: '',
      calmTalk: '지팡이 도적이 지팡이를 내던지지 않고 품에 안은 채 뒷걸음질한다. 길 밖으로 달아난다.',
      fled: '길을 벗어나 달아났다. 등 뒤로 번개 한 줄기가 빗나간다.',
      fleeRun: '등을 돌려 뛴다.',
      fleeFail: '발밑에 번개가 꽂힌다. 달아나지 못했다.',
      loseSight: '하얗게',
      phase2: '',
      stunned: '지팡이 도적이 비틀거리며 지팡이를 다시 쥔다.',
      approach: '지팡이 도적이 단검을 뽑아 들고 다가온다.',
      approachTell: '단검을 뽑아 든다',
      rest: '지팡이 도적이 숨을 고른다.',
      talkTired: '',
      talkNo: '지팡이 도적이 지팡이를 고쳐 쥔다. 들을 생각이 없다.',
      surface: '외투 자락',
      broke: {
        head: '지팡이 도적이 머리를 맞고 휘청인다',
        torso: '',
        larm: '지팡이 도적의 왼팔이 늘어졌다',
        rarm: '지팡이 든 팔이 늘어졌다 — 번개를 못 쏜다',
        legs: '지팡이 도적의 다리가 꺾였다 — 물러서지 못한다',
      },
      backoff: '지팡이 도적이 한 걸음 물러서며 지팡이를 든다.',
      tells: { sever: '[임시] 왼손 단검을 비스듬히 세워 팔다리를 노린다', flurry: '[임시] 왼손 단검을 낮게 쥐고 사방의 틈을 살핀다' },
      acts: { sever: '[임시] 지팡이 도적이 왼손 단검으로 팔다리를 그어 내린다.', flurry: '[임시] 지팡이 도적이 틈으로 파고들어 단검을 연달아 휘두른다.' },
    },
  },
  snake: {
    id: 'snake',
    name: '독사',
    sub: '풀숲의 독사 · 짐승',
    stats: { speed: 8, acc: 82, dodge: 26, crit: 10, dmg: 0 },
    parts: { head: ['머리', 7, 0], torso: ['몸통', 18, 0], larm: ['목', 8, 0], rarm: ['독니', 7, 0], legs: ['꼬리', 10, 0] },
    hungry: false,
    phase2: false,
    quick: true,
    surrenders: false,
    needs: { fangs: ['rarm', 'larm'] }, // 목이 꺾이면 머리를 치켜들어 물지 못한다
    dizzyHead: true,
    scare: 'small',
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('fangs')) o.push(['fangs', 3]);
        if (ok('coil')) o.push(['coil', 2]);
      } else {
        // 멀리(dist === 2) 물러나면 풀숲에 똬리를 틀어 쫓아오지 않는다(혼자 도망칠 틈)
        if (dist === 1) o.push(['approach', 2]);
        o.push(['slither', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 2]);
      if (!o.length) o.push(['slither', 1]);
      return o;
    },
    texts: {
      win: '독사의 머리가 땅에 떨어진다. 몸통이 한동안 꿈틀거리다 멎는다.',
      subdued: '독사가 축 늘어진다. 숨은 붙어 있다.',
      calmFeed: '',
      calmTalk: '',
      fled: '풀숲을 벗어났다. 독사는 쫓아오지 않는다.',
      fleeRun: '뒷걸음질로 풀숲을 빠져나간다.',
      fleeFail: '풀에 발이 감겨 멈췄다.',
      loseSight: '초록빛으로',
      phase2: '',
      stunned: '독사가 머리를 흔들며 다시 고개를 든다.',
      approach: '독사가 풀 사이로 소리 없이 기어 온다.',
      approachTell: '몸을 낮추고 풀을 헤친다',
      rest: '독사가 혀를 날름거린다.',
      talkTired: '',
      talkNo: '독사는 쉿 소리만 낸다.',
      surface: '비늘',
      broke: {
        head: '독사가 머리를 맞고 늘어진다',
        torso: '',
        larm: '독사의 목이 꺾였다',
        rarm: '독니가 부러졌다 — 물지 못한다',
        legs: '꼬리가 짓이겨졌다 — 휘감지도 달아나지도 못한다',
      },
      runOff: '독사가 풀숲으로 미끄러져 사라진다.',
    },
  },
  moose: {
    id: 'moose',
    name: '큰사슴',
    sub: '숲의 큰사슴 · 짐승',
    stats: { speed: 5, acc: 80, dodge: 12, crit: 10, dmg: 1 },
    parts: { head: ['뿔', 13, 1], torso: ['몸통', 34, 1], larm: ['왼 앞다리', 13, 0], rarm: ['오른 앞다리', 13, 0], legs: ['뒷다리', 18, 0] },
    hungry: false,
    phase2: false,
    surrenders: false,
    needs: { kick: ['larm', 'rarm'] },
    scare: 'large',
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('antler')) o.push(['antler', 3]);
        if (ok('kick')) o.push(['kick', 3]);
      } else {
        if (ok('charge')) o.push(['charge', 3]);
        o.push(['approach', ok('charge') ? 2 : 4]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 1]);
      return o;
    },
    texts: {
      win: '큰사슴이 앞무릎을 꺾고 쓰러진다. 김이 나는 숨이 몇 번 오가다 멎는다.',
      subdued: '큰사슴이 옆으로 누워 일어나지 못한다. 숨은 붙어 있다.',
      calmFeed: '',
      calmTalk: '',
      fled: '나무 뒤로 달아났다. 큰사슴은 더 쫓아오지 않는다.',
      fleeRun: '나무 사이로 뛴다.',
      fleeFail: '뿌리에 발이 걸려 멈췄다.',
      loseSight: '붉게',
      phase2: '',
      stunned: '큰사슴이 머리를 흔들며 뿔을 다시 세운다.',
      approach: '큰사슴이 콧김을 뿜으며 다가온다.',
      approachTell: '앞발로 땅을 긁는다',
      rest: '큰사슴이 콧김을 뿜는다.',
      talkTired: '',
      talkNo: '큰사슴은 귀만 쫑긋거린다.',
      surface: '털가죽',
      broke: {
        head: '뿔이 부러졌다 — 뿔로 들이받지 못한다',
        torso: '',
        larm: '왼 앞다리가 꺾였다',
        rarm: '오른 앞다리가 꺾였다',
        legs: '뒷다리가 꺾였다 — 들이받지도 달아나지도 못한다',
      },
      runOff: '큰사슴이 몸을 돌려 덤불을 뚫고 달아난다. 발굽 소리가 멀어진다.',
    },
  },
  dog: {
    id: 'dog',
    name: '들개',
    sub: '황무지 들개 · 짐승',
    stats: { speed: 8, acc: 78, dodge: 20, crit: 10 },
    parts: { head: ['머리', 8, 0], torso: ['몸통', 14, 0], larm: ['왼 앞다리', 7, 0], rarm: ['오른 앞다리', 7, 0], legs: ['뒷다리', 8, 0] },
    hungry: true,
    phase2: false,
    surrenders: false,
    needs: { dogLunge: ['legs', 'larm', 'rarm'] }, // 뒷다리로 박차고 앞다리로 덮친다
    scare: 'small',
    options: (dist, ok, hurt, last) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('dogBite')) o.push(['dogBite', 3]);
        if (ok('dogLunge') && last !== 'dogLunge') o.push(['dogLunge', 3]);
      } else {
        // 뒤 칸에서도 앞사람 틈으로 뛰어든다
        if (ok('dogLunge')) o.push(['dogLunge', dist === 1 ? 3 : 2]);
        o.push(['approach', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 1]);
      return o;
    },
    texts: {
      win: '들개가 바닥에 쓰러진다. 벌어진 이빨 사이로 숨이 멎는다.',
      subdued: '들개가 다리를 접고 엎드린다. 숨은 붙어 있다.',
      calmFeed: '들개가 먹이를 낚아채 입에 문다. 몇 걸음 물러나다 덤불로 사라진다.',
      calmTalk: '',
      fled: '덤불 너머로 몸을 뺐다. 들개는 더 쫓아오지 않는다.',
      fleeRun: '등을 돌려 덤불 사이로 뛴다.',
      fleeFail: '들개가 앞길을 가로막는다. 달아나지 못했다.',
      loseSight: '붉게',
      phase2: '',
      stunned: '들개가 고개를 흔들며 낮게 엎드려 자세를 잡는다.',
      approach: '들개가 낮게 으르렁거리며 한 걸음씩 파고든다.',
      approachTell: '낮게 엎드려 거리를 잰다',
      rest: '들개가 혀를 빼물고 거칠게 헐떡인다. 덤비지 않는다.',
      talkTired: '들개가 귀를 젖힌 채 이쪽 눈치를 본다. 덤비지 않는다.',
      talkNo: '들개는 이빨만 드러낼 뿐이다.',
      surface: '털가죽',
      broke: {
        head: '머리를 크게 맞았다 — 물지 못한다',
        torso: '',
        larm: '왼 앞다리가 꺾였다',
        rarm: '오른 앞다리가 꺾였다',
        legs: '뒷다리가 꺾였다 — 뛰어들지도 달아나지도 못한다',
      },
      runOff: '들개가 꼬리를 말고 덤불 사이로 내뺀다.',
    },
  },
};


/** 영주 성 해자·요정의 심연 호수 생물 (units/lakeLife.ts, 알둥지 출신이 야생이 된 것). 주인공이 헤엄쳐 들어가야 싸움이 난다.
 *  행동은 땅짐승의 것을 그대로 쓰고 동작·예고 문장만 바꾼다(acts·tells·openings) */
const WATER_FOES: Record<'shark' | 'kraken' | 'tentacle' | 'frogfolk', FoeProfile> = {
  shark: {
    id: 'shark',
    name: '상어',
    sub: '물속 상어 · 짐승',
    stats: { speed: 7, acc: 87, dodge: 22, crit: 12, dmg: 2 },
    parts: { head: ['머리', 11, 1], torso: ['몸통', 28, 2], larm: ['왼 지느러미', 9, 0], rarm: ['오른 지느러미', 9, 0], legs: ['꼬리', 12, 0] },
    hungry: true,
    phase2: false,
    surrenders: false,
    needs: { dogLunge: ['legs', 'larm', 'rarm'] }, // 꼬리로 박차고 지느러미로 방향을 튼다
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('dogBite')) o.push(['dogBite', 4]);
        if (ok('bite')) o.push(['bite', 2]);
      } else {
        if (ok('dogLunge')) o.push(['dogLunge', 3]);
        o.push(['approach', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 1]);
      return o;
    },
    texts: {
      win: '상어가 배를 뒤집고 물 위로 떠오른다. 지느러미가 멎는다.',
      subdued: '상어가 힘없이 물 위에 떠 있다. 아가미만 느리게 벌어진다.',
      calmFeed: '상어가 던진 먹이를 낚아채고 깊은 물로 가라앉는다.',
      calmTalk: '',
      fled: '물가로 헤엄쳐 빠져나왔다. 상어는 얕은 물까지 따라오지 않는다.',
      fleeRun: '물가 쪽으로 팔을 저어 헤엄친다.',
      fleeFail: '상어가 물길을 가로막는다. 빠져나가지 못했다.',
      loseSight: '붉게',
      phase2: '',
      stunned: '상어가 몸을 크게 틀어 다시 자세를 잡는다.',
      approach: '상어가 등지느러미만 내놓고 원을 좁히며 다가온다.',
      approachTell: '물속에서 원을 좁힌다',
      rest: '상어가 물속에서 느리게 맴돈다.',
      talkTired: '',
      talkNo: '상어는 물살만 가를 뿐 들은 척도 않는다.',
      surface: '거친 비늘 가죽',
      broke: {
        head: '상어가 머리를 맞고 휘청인다 — 물지 못한다',
        torso: '',
        larm: '왼 지느러미가 찢어졌다',
        rarm: '오른 지느러미가 찢어졌다',
        legs: '꼬리가 꺾였다 — 뛰어들지도 달아나지도 못한다',
      },
      runOff: '상어가 몸을 돌려 어두운 물 밑으로 사라진다.',
      acts: { dogBite: '상어가 파고들어 물어뜯는다.', dogLunge: '상어가 물살을 가르며 뛰어들어 문다.', bite: '상어가 아가리를 크게 벌려 물어뜯는다.' },
      tells: { dogBite: '아가리를 벌린다', dogLunge: '꼬리로 물을 크게 친다', bite: '몸을 비틀며 이빨을 드러낸다', runoff: '깊은 물 쪽을 향한다' },
      openings: { bite: { whiff: '이빨이 빈 물만 문다.', gap: '상어가 앞으로 쏠렸다 — 지금이 틈이다.' } },
    },
  },
  kraken: {
    id: 'kraken',
    name: '큰문어',
    sub: '물속 큰문어 · 짐승',
    stats: { speed: 4, acc: 77, dodge: 10, crit: 12, dmg: 1 },
    parts: { head: ['머리', 13, 1], torso: ['몸통', 31, 2], larm: ['왼쪽 다리들', 13, 1], rarm: ['오른쪽 다리들', 12, 1], legs: ['빨판 다리', 15, 1] },
    hungry: false,
    phase2: true,
    surrenders: false,
    needs: { thrash: ['larm', 'rarm'] },
    dizzyHead: true,
    options: (dist, ok, _hurt, _last, party = 1) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('smash')) o.push(['smash', 2]);
        if (ok('sweep')) o.push(['sweep', 3]);
        if (ok('coil')) o.push(['coil', 3]);
        if (party >= 3 && ok('thrash')) o.push(['thrash', 1]);
      } else {
        if (party >= 3 && dist === 1 && ok('thrash')) o.push(['thrash', 1]);
        o.push(['approach', 1]);
      }
      if (!o.length) o.push(['approach', 1]);
      return o;
    },
    texts: {
      win: '큰문어의 다리들이 힘을 잃고 물 밑으로 가라앉는다.',
      subdued: '큰문어가 다리를 오그리고 꼼짝하지 않는다. 숨만 붙어 있다.',
      calmFeed: '',
      calmTalk: '',
      fled: '물가로 헤엄쳐 빠져나왔다. 큰문어는 물 밖으로 나오지 못한다.',
      fleeRun: '다리 사이를 빠져 물가로 헤엄친다.',
      fleeFail: '굵은 다리 하나가 발목을 낚아챈다. 빠져나가지 못했다.',
      loseSight: '검게',
      phase2: '큰문어가 먹물을 뿜으며 다리를 모두 펼친다.',
      stunned: '큰문어가 다리를 오므렸다가 다시 펼친다.',
      approach: '큰문어가 다리를 뻗으며 물속으로 다가온다.',
      approachTell: '다리들이 물속에서 꿈틀거린다',
      rest: '큰문어가 숨을 몰아쉬듯 몸통을 부풀렸다 줄인다.',
      talkTired: '',
      talkNo: '큰문어는 커다란 눈만 끔벅인다.',
      surface: '미끈한 살갗',
      broke: {
        head: '큰문어가 머리를 맞고 늘어진다',
        torso: '',
        larm: '왼쪽 다리들이 짓이겨졌다 — 휩쓸지 못한다',
        rarm: '오른쪽 다리들이 짓이겨졌다 — 내려찍지 못한다',
        legs: '빨판 다리가 끊어졌다 — 휘감지 못한다',
      },
      acts: { smash: '큰문어가 굵은 다리로 물 위를 내려찍는다.', sweep: '큰문어의 다리들이 물속을 크게 휩쓴다.', coil: '큰문어의 다리가 몸을 휘감는다.', thrash: '[임시] 큰문어가 다리들을 사방으로 마구 휘두르며 몰아친다.' },
      tells: { smash: '굵은 다리 하나를 높이 든다', sweep: '다리들을 옆으로 넓게 편다', coil: '빨판 다리가 물 밑을 더듬는다', thrash: '[임시] 굵은 다리들을 사방으로 크게 펼친다' },
      openings: { smash: { whiff: '다리가 빈 물만 크게 친다.', gap: '다리가 물속에 박혔다 — 지금이 틈이다.' } },
    },
  },
  tentacle: {
    id: 'tentacle',
    name: '큰문어 다리',
    sub: '큰문어의 다리 · 짐승',
    stats: { speed: 6, acc: 88, dodge: 16, crit: 14, dmg: 3 },
    parts: { head: ['다리 끝', 9, 0], torso: ['다리', 44, 2], larm: ['왼쪽 빨판', 10, 0], rarm: ['오른쪽 빨판', 10, 0], legs: ['밑동', 11, 0] },
    hungry: false,
    phase2: false,
    surrenders: false,
    needs: { coil: ['legs', 'rarm'] }, // 밑동으로 휘감고 오른쪽 빨판으로 붙든다
    dizzyHead: true,
    options: (dist, ok) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('coil')) o.push(['coil', 2]);
        if (ok('sweep')) o.push(['sweep', 4]);
      } else o.push(['approach', 2]);
      if (!o.length) o.push(['approach', 1]);
      return o;
    },
    texts: {
      win: '큰문어 다리가 축 늘어져 물 밑으로 가라앉는다.',
      subdued: '큰문어 다리가 힘없이 늘어진다.',
      calmFeed: '',
      calmTalk: '',
      fled: '물가로 헤엄쳐 빠져나왔다.',
      fleeRun: '물가 쪽으로 헤엄친다.',
      fleeFail: '다리가 발목을 감아 끌어당긴다. 빠져나가지 못했다.',
      loseSight: '검게',
      phase2: '',
      stunned: '큰문어 다리가 움찔하며 오그라든다.',
      approach: '큰문어 다리가 물속에서 뻗어 온다.',
      approachTell: '물 밑에서 꿈틀거린다',
      rest: '큰문어 다리가 느리게 흔들린다.',
      talkTired: '',
      talkNo: '',
      surface: '미끈한 살갗',
      broke: {
        head: '다리 끝이 짓이겨졌다',
        torso: '',
        larm: '왼쪽 빨판이 뜯겨 나갔다',
        rarm: '오른쪽 빨판이 뜯겨 나갔다',
        legs: '밑동이 꺾였다 — 휘감지 못한다',
      },
      acts: { coil: '큰문어 다리가 몸을 휘감는다.', sweep: '큰문어 다리가 물속을 휩쓴다.' },
      tells: { coil: '다리 끝이 이쪽으로 휘어진다', sweep: '다리를 옆으로 젖힌다' },
    },
  },
  frogfolk: {
    id: 'frogfolk',
    name: '개구리 짐승',
    sub: '물속 개구리 짐승 · 짐승',
    stats: { speed: 7, acc: 88, dodge: 24, crit: 10, dmg: 2 },
    parts: { head: ['머리', 9, 0], torso: ['몸통', 26, 1], larm: ['왼 앞다리', 8, 0], rarm: ['오른 앞다리', 8, 0], legs: ['뒷다리', 11, 0] },
    hungry: true,
    phase2: false,
    surrenders: false,
    needs: { kick: ['larm', 'rarm'] },
    scare: 'small',
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('kick')) o.push(['kick', 3]);
        if (ok('dogBite')) o.push(['dogBite', 3]);
      } else {
        if (ok('dogLunge')) o.push(['dogLunge', 3]);
        o.push(['approach', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 1]);
      return o;
    },
    texts: {
      win: '개구리 짐승이 배를 드러내고 물 위에 뜬다.',
      subdued: '개구리 짐승이 다리를 벌린 채 떠 있다. 숨은 붙어 있다.',
      calmFeed: '개구리 짐승이 먹이를 삼키고 물풀 사이로 사라진다.',
      calmTalk: '',
      fled: '물가로 헤엄쳐 빠져나왔다. 개구리 짐승은 더 쫓아오지 않는다.',
      fleeRun: '물가 쪽으로 헤엄친다.',
      fleeFail: '개구리 짐승이 앞을 가로막는다. 빠져나가지 못했다.',
      loseSight: '푸르게',
      phase2: '',
      stunned: '개구리 짐승이 눈을 끔벅이며 다시 웅크린다.',
      approach: '개구리 짐승이 물을 차며 다가온다.',
      approachTell: '물 위에 눈만 내놓는다',
      rest: '개구리 짐승이 목주머니를 부풀렸다 가라앉힌다.',
      talkTired: '',
      talkNo: '개구리 짐승은 낮게 울기만 한다.',
      surface: '미끈한 살갗',
      broke: {
        head: '개구리 짐승이 머리를 맞고 늘어진다 — 물지 못한다',
        torso: '',
        larm: '왼 앞다리가 꺾였다',
        rarm: '오른 앞다리가 꺾였다',
        legs: '뒷다리가 꺾였다 — 뛰어들지도 달아나지도 못한다',
      },
      runOff: '개구리 짐승이 물 밑으로 잠겨 사라진다.',
      acts: { kick: '개구리 짐승이 뒷다리로 걷어찬다.', dogBite: '개구리 짐승이 넓은 입으로 문다.', dogLunge: '개구리 짐승이 물 위로 튀어 올라 덮친다.' },
      tells: { kick: '뒷다리를 접는다', dogBite: '입을 크게 벌린다', dogLunge: '물속에서 몸을 웅크린다', runoff: '물풀 쪽을 힐끔 본다' },
    },
  },
};


/** 들짐승 (units/foes.ts): 여섯다리 짐승(알둥지 현자가 빚다 버린 짐승, 무리 지어 다닌다)·여우. 땅짐승 행동을 쓰고 문장만 바꾼다 */
const WILD_FOES: Record<'sixleg' | 'fox', FoeProfile> = {
  sixleg: {
    id: 'sixleg',
    name: '여섯다리 짐승',
    sub: '버려진 여섯다리 짐승 · 짐승',
    stats: { speed: 5, acc: 84, dodge: 12, crit: 10, dmg: 1 },
    parts: { head: ['머리', 9, 1], torso: ['등딱지', 27, 2], larm: ['왼쪽 다리들', 9, 1], rarm: ['오른쪽 다리들', 9, 1], legs: ['뒷다리', 11, 1] },
    hungry: true,
    phase2: false,
    surrenders: false,
    needs: { claw: ['larm', 'rarm'] },
    scare: 'large',
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('claw')) o.push(['claw', 4]);
        if (ok('dogBite')) o.push(['dogBite', 2]);
      } else {
        if (ok('charge')) o.push(['charge', 3]);
        o.push(['approach', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 1]);
      return o;
    },
    texts: {
      win: '여섯다리 짐승이 다리를 하나씩 꺾으며 주저앉는다. 숨이 멎는다.',
      subdued: '여섯다리 짐승이 등딱지를 웅크린 채 꼼짝하지 않는다. 숨은 붙어 있다.',
      calmFeed: '여섯다리 짐승이 먹이를 물고 무리 쪽으로 물러난다.',
      calmTalk: '',
      fled: '덤불 너머로 몸을 뺐다. 여섯다리 짐승은 더 쫓아오지 않는다.',
      fleeRun: '등을 돌려 뛴다.',
      fleeFail: '여섯다리 짐승이 옆으로 돌아 앞을 막는다. 달아나지 못했다.',
      loseSight: '누렇게',
      phase2: '',
      stunned: '여섯다리 짐승이 휘청이다가 다리를 다시 버틴다.',
      approach: '여섯다리 짐승이 다리 여섯 개를 번갈아 놀리며 다가온다.',
      approachTell: '등딱지를 낮추고 다리를 모은다',
      rest: '여섯다리 짐승이 턱을 딱딱 부딪친다.',
      talkTired: '',
      talkNo: '여섯다리 짐승은 턱만 딱딱 부딪친다.',
      surface: '단단한 등딱지',
      broke: {
        head: '여섯다리 짐승이 머리를 맞고 휘청인다 — 물지 못한다',
        torso: '',
        larm: '왼쪽 다리들이 꺾였다 — 할퀴지 못한다',
        rarm: '오른쪽 다리들이 꺾였다',
        legs: '뒷다리가 꺾였다 — 들이받지도 달아나지도 못한다',
      },
      runOff: '여섯다리 짐승이 몸을 돌려 덤불 속으로 사라진다.',
      acts: { claw: '여섯다리 짐승이 앞다리 둘로 할퀸다.', dogBite: '여섯다리 짐승이 넓은 턱으로 문다.', charge: '여섯다리 짐승이 등딱지를 앞세워 들이받는다.' },
      tells: { claw: '앞다리 한 쌍을 든다', dogBite: '턱을 크게 벌린다', charge: '뒷다리 넷에 힘을 모은다', runoff: '덤불 쪽을 힐끔 본다' },
    },
  },
  fox: {
    id: 'fox',
    name: '여우',
    sub: '덤불의 여우 · 짐승',
    stats: { speed: 9, acc: 86, dodge: 30, crit: 10, dmg: 1 },
    parts: { head: ['머리', 5, 0], torso: ['몸통', 11, 0], larm: ['왼 앞다리', 4, 0], rarm: ['오른 앞다리', 4, 0], legs: ['뒷다리', 6, 0] },
    hungry: true,
    phase2: false,
    quick: true,
    surrenders: false,
    needs: { dogLunge: ['legs', 'larm', 'rarm'] },
    scare: 'small',
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('dogBite')) o.push(['dogBite', 4]);
      } else {
        if (ok('dogLunge')) o.push(['dogLunge', 3]);
        o.push(['approach', 2]);
      }
      if (hurt && ok('runoff')) o.push(['runoff', 3]);
      return o;
    },
    texts: {
      win: '여우가 옆으로 쓰러진다. 붉은 꼬리가 몇 번 떨리다 멎는다.',
      subdued: '여우가 몸을 말고 엎드린다. 숨은 붙어 있다.',
      calmFeed: '여우가 먹이를 물고 덤불로 사라진다.',
      calmTalk: '',
      fled: '몸을 뺐다. 여우는 더 쫓아오지 않는다.',
      fleeRun: '등을 돌려 물러난다.',
      fleeFail: '여우가 발목을 노리고 따라붙는다. 달아나지 못했다.',
      loseSight: '붉게',
      phase2: '',
      stunned: '여우가 고개를 흔들며 다시 몸을 낮춘다.',
      approach: '여우가 덤불을 따라 옆걸음으로 다가온다.',
      approachTell: '귀를 세우고 몸을 낮춘다',
      rest: '여우가 혀를 내밀고 헐떡인다.',
      talkTired: '',
      talkNo: '여우는 귀만 쫑긋거린다.',
      surface: '붉은 털',
      broke: {
        head: '여우가 머리를 맞고 휘청인다 — 물지 못한다',
        torso: '',
        larm: '왼 앞다리가 꺾였다',
        rarm: '오른 앞다리가 꺾였다',
        legs: '뒷다리가 꺾였다 — 뛰어들지도 달아나지도 못한다',
      },
      runOff: '여우가 꼬리를 세우고 덤불 사이로 내뺀다.',
      acts: { dogBite: '여우가 날쌔게 파고들어 문다.', dogLunge: '여우가 펄쩍 뛰어올라 덮친다.' },
      tells: { dogBite: '이빨을 드러낸다', dogLunge: '뒷다리를 웅크린다', runoff: '덤불 쪽을 힐끔 본다' },
    },
  },
};

export const FOES: Record<Exclude<FoeId, 'twisted' | 'person'>, FoeProfile> = { ...FIRST_FOES, ...MORE_FOES, ...WATER_FOES, ...WILD_FOES };

const HARD = new Set([
  '화강암', '석회석', '강철', '쇠', '금', '은', '백금', '뼈', '금강석', '보석', '흑요석', '고무', '자석쇠',
  '거울돌', '방벽 유리', '미끄럼돌', '끈끈이 고무', '용수철 쇠', '끓는 용암석', '녹이는 수정', '녹이는 수정 (산)',
  '독가시 뼈', '언 쇠', '소금 결정 칼돌', '가시 나무', '톱니뼈',
]);
const SOFT = new Set(['모래', '진흙', '점토', '소금', '기름', '연기', '근육', '잿가루', '이끼 낀 돌', '제트점토', '물']);
const SHOTS = new Map<string, TwistedShot>([
  ['불', { name: '불씨 쏘기' }],
  ['전기', { name: '전기 쏘기' }],
  ['냉기', { name: '서리 조각 쏘기', effect: 'cold' }],
  ['얼음', { name: '얼음 조각 쏘기', effect: 'cold' }],
  ['돌풍', { name: '돌풍 뿜기', effect: 'push' }],
  ['독', { name: '독 뿜기', effect: 'poison' }],
  ['꽃잎 쇠', { name: '갑옷 조각 쏘기' }],
]);

export const supportedTwistedMaterial = (mat: string | undefined) =>
  !!mat && (HARD.has(mat) || SOFT.has(mat) || SHOTS.has(mat));

const TWISTED_PARTS = new Map<string, PartKey>([
  ['머리', 'head'], ['등', 'torso'], ['갈비', 'torso'], ['몸통', 'torso'],
  ['팔', 'rarm'], ['오른팔', 'rarm'], ['왼팔', 'larm'], ['다리', 'legs'], ['왼다리', 'legs'], ['오른다리', 'legs'],
]);

export function twistedFoe(mat = '화강암', part?: string, named = false): FoeProfile {
  const shot = SHOTS.get(mat);
  const hard = HARD.has(mat);
  const family = shot ? 'ranged' : hard ? 'hard' : 'soft';
  const source = TWISTED_PARTS.get(part ?? '') ?? (shot ? 'larm' : 'rarm');
  const parts: FoeProfile['parts'] = {
    head: ['머리', 13, hard ? 1 : 0],
    torso: ['몸통', hard ? 46 : shot ? 31 : 26, hard ? 4 : shot ? 1 : 0],
    larm: ['왼팔', 13, hard ? 1 : 0],
    rarm: ['오른팔', 13, hard ? 1 : 0],
    legs: ['다리', 15, hard ? 1 : 0],
  };
  if (part && TWISTED_PARTS.has(part)) {
    if (source !== 'torso') parts[source][0] = `${mat} ${parts[source][0]}`;
    parts[source][1] += 3;
    if (hard && source !== 'torso') parts[source][2]++;
  }
  return {
    id: 'twisted', name: '뒤틀린 자', sub: `${mat} · 뒤틀린 자`,
    stats: hard ? { speed: 2, acc: 86, dodge: 5, crit: 11, dmg: 2 }
      : shot ? { speed: 5, acc: 78, dodge: 12, crit: 10, dmg: 0 } : { speed: 6, acc: 78, dodge: 10, crit: 10, dmg: 0 },
    parts, hungry: true, phase2: true, surrenders: false,
    twisted: { family, source, shot, named },
    // 팔에서 뒤틀렸으면 후려치기는 반대쪽 팔로 한다 (시작 부위 팔은 갑옷 내리치기·쏘기를 맡는다).
    // 다른 곳에서 뒤틀렸으면 기본(두 팔 가운데 하나)을 따른다
    needs: source === 'larm' ? { twSwipe: ['rarm'] } : source === 'rarm' ? { twSwipe: ['larm'] } : undefined,
    dizzyHead: source !== 'head',
    options: (dist, ok) => {
      const moves: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('twSwipe')) moves.push(['twSwipe', shot ? 6 : 4]);
        if (hard && ok('twSmash')) moves.push(['twSmash', 5]);
        if (shot && ok('backoff')) moves.push(['backoff', 3]);
      } else {
        if (shot && ok('twShot')) moves.push(['twShot', 6]);
        if (!hard && !shot && ok('charge')) moves.push(['charge', 3]);
        moves.push(['approach', shot && ok('twShot') ? 1 : 2]);
      }
      return moves;
    },
    texts: {
      win: '뒤틀린 자의 몸통이 갈라진다. 거친 숨이 멎는다.',
      subdued: '뒤틀린 자가 바닥에 쓰러진다. 갑옷 아래로 숨이 오간다.',
      calmFeed: '뒤틀린 자가 먹이를 움켜쥔다. 더 다가오지 않는다.',
      calmTalk: '뒤틀린 자가 건넨 먹이를 받아 삼키고 발길을 돌린다.',
      fled: '길을 벗어나 달아났다. 뒤틀린 자는 쫓아오지 않는다.',
      fleeRun: '뒤틀린 자를 피해 뛴다.',
      fleeFail: '뒤틀린 자가 앞을 가로막는다.',
      loseSight: '어둡게',
      phase2: '뒤틀린 자가 성났다 — 두 번 움직인다',
      stunned: '뒤틀린 자가 휘청이며 몸을 바로 세운다.',
      approach: '뒤틀린 자가 한 걸음 다가온다.',
      approachTell: '몸을 앞으로 기울인다',
      rest: '뒤틀린 자가 어깨를 들썩이며 숨을 몰아쉰다.',
      talkTired: '',
      talkNo: '말은 닿지 않는다.',
      surface: '갑옷 표면',
      backoff: '뒤틀린 자가 한 걸음 뒤로 물러난다.',
      broke: {
        head: '머리가 부서졌다', torso: '', larm: '왼팔이 꺾였다',
        rarm: '오른팔이 꺾였다', legs: '다리가 부서졌다 — 느려진다',
      },
    },
  };
}

const PERSON_PART_NAMES: Record<PartKey, string> = { head: '머리', torso: '몸통', larm: '왼팔', rarm: '오른팔', legs: '다리' };

export function personFoe(opts?: PersonFoeOptions): FoeProfile {
  const f = fighterFor(opts?.fighter);
  const skills = opts?.extraSkills?.length
    ? [...f.skills, ...opts.extraSkills.filter((id) => !f.skills.includes(id))]
    : f.skills;
  const parts = {} as FoeProfile['parts'];
  for (const k of ['head', 'torso', 'larm', 'rarm', 'legs'] as const) {
    const [max, armor] = f.parts[k];
    parts[k] = [PERSON_PART_NAMES[k], max, armor];
  }
  const hasRanged = skills.some((id) => id === 'bow' || id === 'wand' || id === 'frost' || id === 'spear' || id === 'bracelet');
  return {
    id: 'person',
    name: opts?.name ?? f.name,
    sub: opts?.sub ?? `${f.name} · 사람`,
    stats: { speed: f.speed, acc: f.acc, dodge: f.dodge, crit: f.crit },
    parts,
    hungry: false,
    phase2: false,
    surrenders: true,
    dizzyHead: true,
    person: {
      fighter: opts?.fighter ?? 'guard',
      skills,
      bracelets: opts?.items?.bracelet ?? f.items.bracelet,
      wands: f.items.wand,
      nails: f.items.nails,
      stoneArms: [...(opts?.stoneArms ?? [])],
    },
    options: (dist, ok, hurt, last) => {
      const moves: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('pSlash')) moves.push(['pSlash', 4]);
        if (ok('pSpear')) moves.push(['pSpear', 4]);
        if (ok('pCleave')) moves.push(['pCleave', 2]);
        if (ok('pThrust')) moves.push(['pThrust', 2]);
        if (last !== null && last !== 'sever' && ok('sever')) moves.push(['sever', 1]);
        if (ok('pStone')) moves.push(['pStone', 4]);
        if (ok('pBracelet')) moves.push(['pBracelet', 2]);
        if (ok('pWand')) moves.push(['pWand', 2]);
        if (ok('pFrost')) moves.push(['pFrost', 2]);
        if (hurt && hasRanged && ok('backoff')) moves.push(['backoff', 2]);
        if (!moves.length && ok('pBite')) moves.push(['pBite', 2]);
      } else {
        if (ok('pBow')) moves.push(['pBow', 4]);
        if (ok('pWand')) moves.push(['pWand', 4]);
        if (ok('pFrost')) moves.push(['pFrost', 4]);
        if (dist === 1 && ok('pSpear')) moves.push(['pSpear', 4]);
        if (dist <= 1 && ok('pBracelet')) moves.push(['pBracelet', 3]);
        if (ok('pLunge')) moves.push(['pLunge', 3]);
        moves.push(['approach', moves.length ? 1 : 4]);
      }
      return moves;
    },
    texts: {
      win: '상대가 쓰러지며 숨이 멎는다.',
      subdued: '상대가 무릎을 꺾고 바닥에 주저앉는다.',
      calmFeed: '',
      calmTalk: '상대가 손에 쥔 것을 거두고 물러난다.',
      fled: '몸을 빼 골목 밖으로 달아났다. 더는 쫓아오지 않는다.',
      fleeRun: '뒤로 물러나 달아날 틈을 본다.',
      fleeFail: '앞을 가로막아 도망치지 못했다.',
      loseSight: '어둡게',
      phase2: '',
      stunned: '상대가 비틀거리며 자세를 고쳐 잡는다.',
      approach: '상대가 한 걸음 가까이 다가선다.',
      approachTell: '발을 옮겨 거리를 좁힌다',
      rest: '상대가 거친 숨을 고른다.',
      talkTired: '',
      talkNo: '상대는 말을 들을 기색이 없다.',
      surface: '옷자락',
      backoff: '상대가 한 걸음 뒤로 물러선다.',
      broke: {
        head: '머리를 크게 맞았다',
        torso: '',
        larm: '왼팔이 축 늘어졌다',
        rarm: '오른팔이 축 늘어졌다',
        legs: '다리가 꺾여 버티지 못한다',
      },
    },
  };
}

export function foeFor(id: string | undefined, twisted?: TwistedOptions, person?: PersonFoeOptions): FoeProfile {
  if (id === 'person' || person) return personFoe(person);
  if (id === 'twisted') return twistedFoe(twisted?.material, twisted?.part, twisted?.named);
  return id && Object.hasOwn(FOES, id) ? FOES[id as keyof typeof FOES] : FOES.forestKing;
}
