// 대치 전투의 적 (숲의 왕·곰·도적). 이름·부위·능력치·행동 고르기·문장을 적마다 둔다.
// 전투 중 바뀌는 값(부위 체력·허기·지침)은 엔진(KingState)이 가진다.
//
// - 숲의 왕: 바위산 꼭대기의 뒤틀린 자. 느리고 단단하다. 날뛸수록 허기가 쌓여 지치고, 지치면 먹이로 달랜다
// - 곰: 숲과 산자락의 짐승. 앞발과 이빨, 멀면 들이받는다. 짐승이라 허기가 쌓여 지치고 먹이로 달랜다. 몸통 절반 아래에서 성난다
// - 도적: 길목의 사람. 칼과 돌팔매. 날래서 처음부터 한 라운드에 두 번 움직이지만 몸은 약하다.
//   지치지 않고 먹이로 달래지 못한다. 몸통이 절반 아래면 말을 걸어 항복을 받는다
//
// 예고 읽기 자동 플레이 승률(1000판, 남자 주인공): 숲의 왕 61% · 곰 84% 안팎 · 도적 91% 안팎. 아무렇게나 누르면 모두 10% 아래
import type { Dist, KingMove, PartKey } from './engine';

export type FoeId = 'forestKing' | 'bear' | 'bandit';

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
}

export interface FoeProfile {
  id: FoeId;
  name: string;
  /** 판 아래 이름 밑줄 (재질·종류) */
  sub: string;
  stats: { speed: number; acc: number; dodge: number; crit: number };
  parts: Record<PartKey, [name: string, max: number, armor: number]>;
  /** 허기가 쌓여 지치고, 지치면 먹이로 달랠 수 있다 */
  hungry: boolean;
  /** 몸통 절반 아래에서 성나 한 라운드에 두 번 움직인다 */
  phase2: boolean;
  /** 날래서 처음부터 한 라운드에 두 번 움직인다 */
  quick?: boolean;
  /** 크게 다치면 말을 걸어 항복을 받을 수 있다 (사람) */
  surrenders: boolean;
  /** 지금 고를 수 있는 행동과 가중치 */
  options: (dist: Dist, ok: (m: KingMove) => boolean, hurt: boolean, last: KingMove | null) => [KingMove, number][];
  texts: FoeTexts;
}

export const FOES: Record<FoeId, FoeProfile> = {
  forestKing: {
    id: 'forestKing',
    name: '숲의 왕',
    sub: '이끼 낀 돌 · 뒤틀린 자',
    stats: { speed: 2, acc: 75, dodge: 5, crit: 6 },
    parts: { head: ['나무 관', 8, 1], torso: ['몸통', 20, 2], larm: ['왼팔', 10, 1], rarm: ['오른팔', 8, 1], legs: ['다리', 12, 2] },
    hungry: true,
    phase2: true,
    surrenders: false,
    // 이 순서와 가중치는 예전 planKing 그대로다 (기록 지문이 같아야 한다)
    options: (dist, ok, hurt, last) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('smash')) o.push(['smash', 5]);
        if (ok('sweep')) o.push(['sweep', 3]);
        if (ok('quake')) o.push(['quake', 2]);
      } else {
        if (ok('roots')) o.push(['roots', 4]);
        if (ok('quake')) o.push(['quake', 2]);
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
    stats: { speed: 5, acc: 80, dodge: 6, crit: 8 },
    parts: { head: ['머리', 10, 0], torso: ['몸통', 22, 1], larm: ['왼 앞발', 9, 1], rarm: ['오른 앞발', 9, 1], legs: ['뒷다리', 12, 1] },
    hungry: true,
    phase2: true,
    surrenders: false,
    options: (dist, ok, _hurt, last) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('claw')) o.push(['claw', 4]);
        if (ok('bite')) o.push(['bite', 3]);
      } else {
        if (ok('charge')) o.push(['charge', 4]);
        o.push(['approach', ok('charge') ? 2 : 4]);
      }
      if (last !== 'roar') o.push(['roar', 1]);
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
    },
  },
  bandit: {
    id: 'bandit',
    name: '도적',
    sub: '길목의 도적 · 사람',
    stats: { speed: 6, acc: 76, dodge: 15, crit: 8 },
    parts: { head: ['머리', 7, 0], torso: ['몸통', 16, 0], larm: ['왼팔', 7, 0], rarm: ['오른팔', 7, 0], legs: ['다리', 8, 0] },
    hungry: false,
    phase2: false,
    quick: true,
    surrenders: true,
    options: (dist, ok, hurt) => {
      const o: [KingMove, number][] = [];
      if (dist === 0) {
        if (ok('cut')) o.push(['cut', 4]);
        if (ok('chop')) o.push(['chop', 2]);
        if (ok('feint')) o.push(['feint', 2]);
        if (hurt && ok('backoff')) o.push(['backoff', 2]);
      } else {
        if (ok('sling')) o.push(['sling', 4]);
        o.push(['approach', ok('sling') ? 2 : 4]);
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

export const foeFor = (id: string | undefined): FoeProfile => (id && Object.hasOwn(FOES, id) ? FOES[id as FoeId] : FOES.forestKing);
