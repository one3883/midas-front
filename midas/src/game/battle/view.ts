// 대치 전투 화면 (DOM). 규칙은 engine.ts가 정하고, 여기서는 보여 주고 누른 것을 넘길 뿐이다.
//
// 다키스트 던전식 연출 (장르 방식만 따르고 그림·이름은 우리 것):
// - 인물은 가만히 서 있는 동안 숨을 쉰다: 발을 붙인 채 몸이 천천히 부풀었다 가라앉는다(.bt-body, CSS).
// - 발밑에 체력 줄·긴장 마름모·상태 표시가 붙고, 지금 차례인 쪽 발밑이 밝아진다. 노릴 수 있으면 적 발밑에 붉은 표적.
// - 행동하면 위에 기술 이름 띠가 뜨고, 치는 순간 화면이 당겨지며(배경 어둡게·흐리게) 두 인물이 가운데로 모인다.
// - 고르는 동안 시간은 멈춘다. 행동을 고르면 engine이 다음 내 차례까지 한꺼번에 진행하고,
//   쌓인 사건(BattleEvent)을 여기서 차례로 연출한다: 기술 이름 → 돌진 → 멈칫 → 흔들림 → 피해 숫자 → 큰 알림.
// - 연출 중의 체력·긴장은 사건에 실린 값으로 한 칸씩 바꿔 보여 주고, 연출이 끝나면 실제 상태로 다시 그린다.
// - 기술은 한 번 눌러 고르고, 다시 누르거나 "실행"을 눌러 쓴다. 노리는 부위는 오른쪽 부위 단추로 고른다
//   (고른 기술이 부위를 노리는 공격이면 부위를 누르는 순간 바로 쓴다). 마우스 올리기 정보창은 쓰지 않는다.
// - 적 무리(다키스트 던전식): 맞은편 적이 여럿이면 1번 칸부터 한 칸씩 서고, 적을 한 번 눌러 노릴 적을 고른다.
//   발밑 판마다 체력과 다음 행동 이름이 붙고, 오른쪽 적 판과 위 예고판은 노리는 적을 보여 준다.
//   한 마리가 쓰러지거나 물러나면 흐려져 사라지고 남은 적이 앞으로 당겨 선다.
import { J } from '../core/korean';
import heroIdle from '../../../art/combat/heroine-idle.png';
import heroAttack from '../../../art/combat/heroine-attack.png';
import manIdle from '../../../art/combat/hero/hero-m-01-idle.png';
import manAttack from '../../../art/combat/hero/hero-m-01-attack.png';
import manHit from '../../../art/combat/hero/hero-m-01-hit.png';
import manJetDash from '../../../art/combat/hero/hero-m-01-jetdash.png';
import manJetSlam from '../../../art/combat/hero/hero-m-01-jetslam.png';
import manJetShot from '../../../art/combat/hero/hero-m-01-jetshot.png';
import claraIdle from '../../../art/combat/hero/clara-idle.png';
import claraAttack from '../../../art/combat/hero/clara-attack.png';
import claraPortrait from '../../../art/portraits/src/clara.png';
import classmateAttack from '../../../art/combat/hero/classmate-attack.png';
import classmatePortrait from '../../../art/portraits/src/01.png';
import playerPortrait from '../../../art/portraits/src/player.png';
import kingIdle from '../../../art/combat/forest-king-idle.png';
import kingAttack from '../../../art/combat/forest-king-attack.png';
import { isStrongFoe, TENSE_ENEMY_COUNT } from '../combat/tension';
import { setupBackgroundMusic } from '../ui/music';
import {
  MENU_GROUPS,
  PART_KEYS,
  TIERS,
  act,
  clockText,
  drainEvents,
  fleeChance,
  heroActions,
  hitChance,
  isBigFoe,
  isHeroTurn,
  foeLastResult,
  foeMoveCatalog,
  foePartMoves,
  formatFoeResultLines,
  minHeroRank,
  newBattle,
  setTarget,
  foeRank,
  skyOf,
  type Battle,
  type BattleEvent,
  type BattleOptions,
  type FoeActionResult,
  type HeroActId,
  type MenuGroup,
  type Outcome,
  type Part,
  type PartKey,
  type Side,
  type Tier,
  type Who,
  actor,
  mateOf,
  presentOf,
  memberOf,
  rankOf,
  profileOf,
  favoredBonus,
} from './engine';
import { castById } from './cast';
import { castAttackUrl, castHitUrl, castUrl } from './castArt';
import { FIGHTER_PROFILES, fighterFor } from './fighters';
import { sheetFoeArt, twistedSheetName } from './foeArt';
import { isLeg } from './gear';
import { foeFor, type FoeId, type FoeProfile } from './foes';
import { skillIcon } from './icons';
import { backdropUrl } from './backdrops';
import { twistedArtKey, twistedFoeArt } from './twistedArt';

export interface ViewOptions {
  seed: number;
  stamina: number;
  clock: number;
  weather: 'clear' | 'rain' | 'snow';
  /**
   * 주인공 자리에 세울 사람. 없으면 남자 주인공(봉 + 오른팔 분사), 'heroine'이면 예전 여주인공(칼),
   * 출연진 id(cast.json)면 그 사람. 공격 그림(art/combat/cast-attack)이 있으면 그것으로, 없으면 대기 그림으로 돌진한다
   */
  heroCast?: string;
  /** 2번 칸에 세울 동료 출연진 id (cast.json). 'heroine'이면 예전 여주인공(칼), 'clara'면 클라라, 'classmate'면 클라라의 반 친구 그림. 없으면 혼자 싸운다 */
  allyCast?: string;
  /** 3·4번 칸 동료 출연진 id (cast.json, allyCast가 있을 때만). 시험장 ?more= */
  moreCasts?: string[];
  /** 맞은편 적 (forestKing·bear·bandit·wandBandit·snake·moose·dog·person). world.battle.foe가 있으면 그것을 쓴다 */
  foe?: string;
  /** 맞은편 사람 적의 출연진 id (cast.json). 좌우를 뒤집어 세운다 */
  foeCast?: string;
  /** 1번 적 뒤에 함께 서는 적 (2~4번 칸, 시험장 ?pack=). world.battle.pack이 있으면 그것을 쓴다 */
  pack?: string[];
  /** 뒤 칸 사람 적들의 출연진 id (pack 순서) */
  packCasts?: (string | undefined)[];
  /** 뒤 칸 적 그림 (pack 순서. 비운 자리는 1번 적과 같은 종류면 같은 그림, 아니면 시험장 임시 그림) */
  packArt?: (NonNullable<ViewOptions['foeArt']> | undefined)[];
  twisted?: BattleOptions['twisted'];
  /**
   * 적 그림 (숲의 왕은 정해진 그림을 쓴다). 곰·도적은 아직 큰 그림이 없어 마을에서는 지도 그림을 키워 넘기고(pixel),
   * 시험장에서는 임시 그림을 쓴다. flip이면 좌우를 뒤집는다(오른쪽을 보는 그림)
   */
  foeArt?: { idle: string; attack?: string; hit?: string; pixel?: boolean; flip?: boolean; scale?: number };
  /**
   * 마을에서 넘어온 싸움 (combat/duel.ts). 주면 세계의 몸·물건을 들고 판을 열고,
   * 끝 카드의 단추가 "돌아가기" 하나가 되어 onDone으로 끝난 판을 돌려준다. 음악은 게임 것을 그대로 둔다
   */
  world?: { battle: BattleOptions; onDone: (b: Battle) => void };
  /** 배경 그림 이름 (art/combat/bg/bg-<이름>, 예: plaza). 그림이 없으면 CSS 하늘·산등성이·바위로 그린다 */
  backdrop?: string;
}

export interface BattleHandle {
  /** 화면을 걷고 키 입력·음악을 멈춘다 */
  destroy: () => void;
}

/** 기술 성격 한 글자 (칸 모서리·예고판) */
const TIER_SHORT: Record<Tier, string> = { basic: '기본', status: '상태', heavy: '강타', support: '지원' };
/** 기술 칸에 붙는 노리는 부위 짧은 표기 */
const PART_SHORT: Record<PartKey, string> = { head: '머리', torso: '몸통', larm: '왼팔', rarm: '팔', legs: '다리' };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const FIG = (cls: string, alt: string) => `
      <div class="bt-fig ${cls}">
        <div class="bt-ground"></div>
        <button type="button" class="bt-body" aria-pressed="false"><img alt="${alt}" draggable="false"></button>
        <div class="bt-plate"></div>
        <div class="bt-floats"></div>
      </div>`;

/** 칸 가운데 위치 (화면 너비 %). 주인공 쪽은 가운데에서 왼쪽으로, 적 쪽은 오른쪽으로 1~4번 */
const SLOT_X = { hero: [41, 31, 21, 11], foe: [59, 69, 79, 89] };
const SLOTS = (['hero', 'foe'] as const)
  .flatMap((side) =>
    SLOT_X[side].map((x, i) => `<div class="bt-slot ${side}" data-side="${side}" data-n="${i + 1}" style="left:${x}cqw"><b>${i + 1}번</b></div>`),
  )
  .join('');

const TEMPLATE = `
<div class="bt-stage" data-sky="dusk" data-weather="clear">
  <div class="bt-scene">
    <div class="bt-world">
      <div class="bt-sky"></div><div class="bt-ridge"></div><div class="bt-rock"></div><div class="bt-backdrop"></div>
      <div class="bt-slots">${SLOTS}</div>
      ${FIG('bt-ally', '동료')}
      ${FIG('bt-hero', '주인공')}
      ${FIG('bt-king', '적')}
    </div>
    <div class="bt-weather"></div><div class="bt-vignette"></div><div class="bt-door"></div>
    <div class="bt-top">
      <div class="bt-turns"><span class="bt-round"></span><span class="bt-order"></span></div>
      <div class="bt-light"><i></i><span></span></div>
      <div class="bt-intent"></div>
    </div>
    <div class="bt-banner"></div>
    <div class="bt-calls"></div>
    <div class="bt-line"></div>
  </div>
  <div class="bt-hud">
    <section class="bt-me">
      <div class="bt-party-info" hidden>
        <button type="button" data-member="hero" aria-pressed="false">주인공</button>
        <button type="button" data-member="ally" aria-pressed="false">동료</button>
        <button type="button" data-member="ally2" aria-pressed="false" hidden>동료</button>
        <button type="button" data-member="ally3" aria-pressed="false" hidden>동료</button>
      </div>
      <div class="bt-me-content"></div>
    </section>
    <section class="bt-menu"><div class="bt-tabs" role="tablist"></div><div class="bt-skills"></div><div class="bt-desc"></div></section>
    <section class="bt-foe"></section>
  </div>
  <div class="bt-end" hidden></div>
</div>`;

/** 끝 카드 제목·설명 (적마다). world: 마을에서 넘어온 싸움이면 세계로 돌아가서 일어날 일 */
type FoeOutcome = Exclude<Outcome, 'twist'>;
const OUTCOME: Record<FoeId, { title: Record<FoeOutcome, string>; world: Record<FoeOutcome, string>; arena: Record<FoeOutcome, string> }> = {
  forestKing: {
    title: { win: '숲의 왕을 쓰러뜨렸다', subdued: '숲의 왕을 쓰러뜨렸다 — 숨은 붙어 있다', calm: '숲의 왕이 물러났다', fled: '바위산에서 도망쳤다', lose: '쓰러졌다' },
    world: {
      win: '숲의 왕의 핵을 얻는다. 열흘 뒤 숲의 왕이 바위산에 다시 선다.',
      subdued: '핵은 몸속에 그대로 있다. 숲의 왕은 바위산에 쓰러져 숨만 쉰다.',
      calm: '핵은 얻지 못한다. 대신 아무도 죽지 않았다.',
      fled: '핵은 얻지 못한다. 숲의 왕은 바위산 꼭대기에 그대로 있다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '숲의 왕의 핵을 얻는다.',
      subdued: '핵은 몸속에 그대로 있다. 묶어 둘지, 끝낼지는 다음 이야기다.',
      calm: '핵은 얻지 못한다. 대신 아무도 죽지 않았다.',
      fled: '핵은 얻지 못한다. 숲의 왕은 바위산 꼭대기에 그대로 있다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  bear: {
    title: { win: '곰을 쓰러뜨렸다', subdued: '곰을 쓰러뜨렸다 — 숨은 붙어 있다', calm: '곰이 물러났다', fled: '곰에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '고기와 가죽을 거둔다.',
      subdued: '곰은 쓰러져 숨만 쉰다. 한동안 일어나지 못한다.',
      calm: '곰은 먹이를 물고 숲으로 돌아간다. 아무도 죽지 않았다.',
      fled: '곰은 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '고기와 가죽을 거둔다.',
      subdued: '곰은 쓰러져 숨만 쉰다.',
      calm: '곰은 먹이를 물고 숲으로 돌아간다. 아무도 죽지 않았다.',
      fled: '곰은 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  bandit: {
    title: { win: '도적을 쓰러뜨렸다', subdued: '도적을 제압했다 — 숨은 붙어 있다', calm: '도적이 항복했다', fled: '도적에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '도적이 지닌 돈을 챙긴다.',
      subdued: '쓰러진 도적을 어떻게 할지 고른다.',
      calm: '도적은 칼을 버리고 길 밖으로 달아난다. 아무도 죽지 않았다.',
      fled: '도적은 길목에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '도적이 지닌 돈을 챙긴다.',
      subdued: '돈만 챙길지, 경비 초소에 넘길지, 두고 떠날지는 세계에서 고른다.',
      calm: '도적은 칼을 버리고 길 밖으로 달아난다. 아무도 죽지 않았다.',
      fled: '도적은 길목에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  wandBandit: {
    title: { win: '지팡이 도적을 쓰러뜨렸다', subdued: '지팡이 도적을 제압했다 — 숨은 붙어 있다', calm: '지팡이 도적이 항복했다', fled: '지팡이 도적에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '지닌 돈과, 번개가 남았으면 지팡이를 챙긴다.',
      subdued: '쓰러진 도적을 어떻게 할지 고른다.',
      calm: '지팡이 도적은 길 밖으로 달아난다. 지팡이도 들고 갔다.',
      fled: '지팡이 도적은 길목에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '지닌 돈과, 번개가 남았으면 지팡이를 챙긴다.',
      subdued: '돈과 지팡이만 챙길지, 경비 초소에 넘길지, 두고 떠날지는 세계에서 고른다.',
      calm: '지팡이 도적은 길 밖으로 달아난다. 지팡이도 들고 갔다.',
      fled: '지팡이 도적은 길목에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  snake: {
    title: { win: '독사를 잡았다', subdued: '독사를 쓰러뜨렸다 — 숨은 붙어 있다', calm: '독사가 달아났다', fled: '독사에게서 물러났다', lose: '쓰러졌다' },
    world: {
      win: '독사 껍질을 벗겨 판다.',
      subdued: '독사는 축 늘어져 한동안 움직이지 않는다.',
      calm: '독사는 풀숲으로 사라졌다. 얻은 것은 없다.',
      fled: '독사는 풀숲에 그대로 있다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '독사 껍질을 벗겨 판다.',
      subdued: '독사는 축 늘어져 한동안 움직이지 않는다.',
      calm: '독사는 풀숲으로 사라졌다. 꼬리를 부숴 두면 달아나지 못한다.',
      fled: '독사는 풀숲에 그대로 있다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  moose: {
    title: { win: '큰사슴을 잡았다', subdued: '큰사슴을 쓰러뜨렸다 — 숨은 붙어 있다', calm: '큰사슴이 달아났다', fled: '큰사슴에게서 물러났다', lose: '쓰러졌다' },
    world: {
      win: '고기를 거두고 뿔을 판다.',
      subdued: '큰사슴은 쓰러져 한동안 일어나지 못한다.',
      calm: '큰사슴은 숲 깊이 달아났다. 얻은 것은 없다.',
      fled: '큰사슴은 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '고기를 거두고 뿔을 판다.',
      subdued: '큰사슴은 쓰러져 한동안 일어나지 못한다.',
      calm: '큰사슴은 숲 깊이 달아났다. 뒷다리를 부숴 두면 달아나지 못한다.',
      fled: '큰사슴은 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  dog: {
    title: { win: '들개를 쓰러뜨렸다', subdued: '들개를 쓰러뜨렸다 — 숨은 붙어 있다', calm: '들개가 물러났다', fled: '들개에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '들개에게서 거둘 만한 것은 없다.',
      subdued: '들개는 쓰러져 숨만 쉰다. 한동안 일어나지 못한다.',
      calm: '들개는 물러나 한동안 덤비지 않는다.',
      fled: '들개는 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '들개에게서 거둘 만한 것은 없다.',
      subdued: '들개는 쓰러져 숨만 쉰다.',
      calm: '들개는 물러나 한동안 덤비지 않는다. 뒷다리를 부숴 두면 달아나지 못한다.',
      fled: '들개는 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  shark: {
    title: { win: '상어를 쓰러뜨렸다', subdued: '상어를 제압했다 — 숨은 붙어 있다', calm: '상어가 물러났다', fled: '상어에게서 헤엄쳐 달아났다', lose: '쓰러졌다' },
    world: {
      win: '상어는 물 밑으로 가라앉는다.',
      subdued: '상어는 물 위에 떠 숨만 쉰다.',
      calm: '상어는 깊은 물로 물러난다.',
      fled: '상어는 물속에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '상어는 물 밑으로 가라앉는다.',
      subdued: '상어는 물 위에 떠 숨만 쉰다.',
      calm: '상어는 깊은 물로 물러난다.',
      fled: '상어는 물속에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  kraken: {
    title: { win: '큰문어를 쓰러뜨렸다', subdued: '큰문어를 제압했다 — 숨은 붙어 있다', calm: '큰문어가 물러났다', fled: '큰문어에게서 헤엄쳐 달아났다', lose: '쓰러졌다' },
    world: {
      win: '큰문어는 물 밑으로 가라앉는다.',
      subdued: '큰문어는 물 위에 떠 숨만 쉰다.',
      calm: '큰문어는 깊은 물로 물러난다.',
      fled: '큰문어는 물속에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '큰문어는 물 밑으로 가라앉는다.',
      subdued: '큰문어는 물 위에 떠 숨만 쉰다.',
      calm: '큰문어는 깊은 물로 물러난다.',
      fled: '큰문어는 물속에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  tentacle: {
    title: { win: '큰문어 다리를 쓰러뜨렸다', subdued: '큰문어 다리를 제압했다 — 숨은 붙어 있다', calm: '큰문어 다리가 물러났다', fled: '큰문어 다리에게서 헤엄쳐 달아났다', lose: '쓰러졌다' },
    world: {
      win: '큰문어 다리는 물 밑으로 가라앉는다.',
      subdued: '큰문어 다리는 물 위에 떠 숨만 쉰다.',
      calm: '큰문어 다리는 깊은 물로 물러난다.',
      fled: '큰문어 다리는 물속에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '큰문어 다리는 물 밑으로 가라앉는다.',
      subdued: '큰문어 다리는 물 위에 떠 숨만 쉰다.',
      calm: '큰문어 다리는 깊은 물로 물러난다.',
      fled: '큰문어 다리는 물속에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  frogfolk: {
    title: { win: '개구리 짐승을 쓰러뜨렸다', subdued: '개구리 짐승을 제압했다 — 숨은 붙어 있다', calm: '개구리 짐승이 물러났다', fled: '개구리 짐승에게서 헤엄쳐 달아났다', lose: '쓰러졌다' },
    world: {
      win: '개구리 짐승은 물 밑으로 가라앉는다.',
      subdued: '개구리 짐승은 물 위에 떠 숨만 쉰다.',
      calm: '개구리 짐승은 깊은 물로 물러난다.',
      fled: '개구리 짐승은 물속에 그대로 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '개구리 짐승은 물 밑으로 가라앉는다.',
      subdued: '개구리 짐승은 물 위에 떠 숨만 쉰다.',
      calm: '개구리 짐승은 깊은 물로 물러난다.',
      fled: '개구리 짐승은 물속에 그대로 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  sixleg: {
    title: { win: '여섯다리 짐승을 쓰러뜨렸다', subdued: '여섯다리 짐승을 제압했다 — 숨은 붙어 있다', calm: '여섯다리 짐승이 물러났다', fled: '여섯다리 짐승에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '여섯다리 짐승에게서 거둘 것을 거둔다.',
      subdued: '여섯다리 짐승은 쓰러져 숨만 쉰다. 한동안 일어나지 못한다.',
      calm: '여섯다리 짐승은 물러나 한동안 덤비지 않는다.',
      fled: '여섯다리 짐승은 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '여섯다리 짐승에게서 거둘 것을 거둔다.',
      subdued: '여섯다리 짐승은 쓰러져 숨만 쉰다.',
      calm: '여섯다리 짐승은 물러나 한동안 덤비지 않는다.',
      fled: '여섯다리 짐승은 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  fox: {
    title: { win: '여우를 쓰러뜨렸다', subdued: '여우를 제압했다 — 숨은 붙어 있다', calm: '여우가 물러났다', fled: '여우에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '여우에게서 거둘 것을 거둔다.',
      subdued: '여우는 쓰러져 숨만 쉰다. 한동안 일어나지 못한다.',
      calm: '여우는 물러나 한동안 덤비지 않는다.',
      fled: '여우는 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '여우에게서 거둘 것을 거둔다.',
      subdued: '여우는 쓰러져 숨만 쉰다.',
      calm: '여우는 물러나 한동안 덤비지 않는다.',
      fled: '여우는 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
  twisted: {
    title: { win: '뒤틀린 자를 쓰러뜨렸다', subdued: '뒤틀린 자를 제압했다', calm: '뒤틀린 자가 물러났다', fled: '뒤틀린 자에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '뒤틀린 자의 핵을 거둔다.',
      subdued: '숨은 붙어 있다. 핵은 몸속에 남는다.',
      calm: '먹이를 받은 뒤틀린 자가 물러난다.',
      fled: '뒤틀린 자는 이곳에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '뒤틀린 자의 핵을 거둔다.',
      subdued: '숨은 붙어 있다. 핵은 몸속에 남는다.',
      calm: '먹이를 받은 뒤틀린 자가 물러난다.',
      fled: '뒤틀린 자는 이곳에 남는다.',
      lose: '뒤틀린 자와 싸우다 쓰러졌다.',
    },
  },
  person: {
    title: { win: '상대를 쓰러뜨렸다', subdued: '상대를 제압했다 — 숨은 붙어 있다', calm: '싸움을 멈췄다', fled: '상대에게서 달아났다', lose: '쓰러졌다' },
    world: {
      win: '상대의 숨이 멎었다.',
      subdued: '쓰러진 상대를 어떻게 할지 고른다.',
      calm: '상대가 손에 든 것을 거두고 물러났다.',
      fled: '상대는 그 자리에 남는다.',
      lose: '일어나지 못한다.',
    },
    arena: {
      win: '상대의 숨이 멎었다.',
      subdued: '놓아줄지, 초소에 넘길지, 두고 갈지는 밖에서 정한다.',
      calm: '상대가 손에 든 것을 거두고 물러났다.',
      fled: '상대는 그 자리에 남는다.',
      lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
    },
  },
};

/** 끝 카드 제목·설명 계산 (view.ts showEnd 및 테스트 공용) */
export function battleEndCopy(b: Battle, outcome: Outcome, world: boolean): { title: string; note: string } {
  if (b.survived) {
    return {
      title: '끝까지 버텨 냈다',
      note: '사내들이 숨을 몰아쉬며 멈칫한다.',
    };
  }
  if (b.unbeatable && outcome === 'lose') return { title: '혼자서는 이길 수 없었다', note: '아직 끝나지 않았다.' };
  const deal = outcome === 'calm' ? b.peace : undefined;
  const foe = b.foe;
  const title = outcome === 'twist' ? '몸이 뒤틀렸다' : b.gearEnd === 'dew' ? `${foe.name} 잠재우기에 성공했다` : deal ? {
    surrender: foe.person ? `${J(foe.name, '이', '가')} 무기를 거두었다` : '도적이 항복했다',
    bond: foe.person ? `${J(foe.name, '이', '가')} 호소에 고개를 끄덕였다` : '도적이 호소를 받아들였다',
    silver: '돈을 주고 싸움을 멈췄다',
    food: '음식을 주고 싸움을 멈췄다',
    scare: `${foe.name} 겁주기에 성공했다`,
  }[deal.kind] : OUTCOME[foe.id].title[outcome];
  const note = outcome === 'twist' ? (world ? '돌아가면 뒤틀리는 몸의 고통을 견딜지 고른다.' : '팔을 굳히려다 싸움이 끝났다.')
    : b.gearEnd ? (foe.person ? '쓰러진 상대를 어떻게 할지 고른다.' : foe.surrenders ? '쓰러진 도적을 어떻게 할지 고른다.' : '적은 그 자리에 잠든다.') : deal ? (
      deal.kind === 'silver' ? `${deal.cost}닢을 건넸다.`
        : deal.kind === 'food' ? `${deal.food.name} 한 개를 건넸다.`
        : deal.kind === 'scare' && deal.method === 'bracelet' ? '팔찌 한 개를 썼다. 짐승은 한동안 덤비지 않는다.'
        : deal.kind === 'scare' ? '횃불을 거뒀다. 짐승은 한동안 덤비지 않는다.'
        : foe.person ? '상대가 싸움을 접고 뒤로 물러난다.' : '도적은 길 밖으로 물러난다.'
    ) : OUTCOME[foe.id][world ? 'world' : 'arena'][outcome];
  return { title, note };
}

/** 적의 큰 그림 (art/combat/<적>-idle.png·-attack.png). 넣어 두면 임시 그림 대신 이것을 쓴다 */
const FOE_ART = import.meta.glob('../../../art/combat/{bear,bandit,wandBandit,snake,moose,dog,shark,kraken,tentacle,frogfolk,sixleg,fox,dolphin}-{idle,attack}.png', { eager: true, import: 'default' }) as Record<string, string>;
const foeArtFile = (id: FoeId | 'dolphin', pose: 'idle' | 'attack') => FOE_ART[`../../../art/combat/${id}-${pose}.png`];

/** 아무것도 없는 그림 (곰 그림을 받기 전) */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

export function castFoeArt(castId: string): NonNullable<ViewOptions['foeArt']> {
  const entry = castById(castId);
  return {
    idle: castUrl(castId) ?? BLANK,
    attack: castAttackUrl(castId) ?? undefined,
    hit: castHitUrl(castId) ?? undefined,
    flip: true,
    scale: entry?.scale,
  };
}

/**
 * 큰 그림이 아직 없는 적의 임시 그림. 도적은 출연진 정찰꾼 그림(두건·흉터)을 뒤집어 세우고,
 * 곰은 지도 그림을 받아 키운다(mountBattle에서 받는다). 큰 그림 프롬프트: art/combat/prompts-foes.md
 */
function arenaFoeArt(id: FoeId): NonNullable<ViewOptions['foeArt']> {
  const idle = foeArtFile(id, 'idle');
  if (idle) return { idle, attack: foeArtFile(id, 'attack') };
  if (id === 'bandit') return castFoeArt('scout-m-01');
  if (id === 'wandBandit') return castFoeArt('wandMage-m-01');
  if (id === 'person') return castFoeArt('guard-f-01');
  return { idle: BLANK, pixel: true };
}

/** 큰 그림이 없는 짐승은 지도 그림 시트를 키워 쓴다 (시트 이름·공격 그림·마을 색) */
const SHEET_ART: Partial<Record<FoeId, { name: string; attack: string; tint?: [number, number, number] }>> = {
  bear: { name: 'bear', attack: 'attack', tint: [145, 95, 58] },
  snake: { name: 'snake', attack: 'attack' },
  moose: { name: 'moose', attack: 'walk' },
  dog: { name: 'hyena', attack: 'attack' },
  shark: { name: 'shark', attack: 'attack' },
  kraken: { name: 'kraken', attack: 'attack' },
  tentacle: { name: 'tentacle', attack: 'attack' },
  frogfolk: { name: 'frogfolk', attack: 'attack' },
  sixleg: { name: 'lobster', attack: 'attack', tint: [150, 120, 90] },
  fox: { name: 'fox', attack: 'attack' },
};

function twistedSheet(material: string, family: NonNullable<FoeProfile['twisted']>['family']) {
  const name = twistedSheetName(material);
  const colors = new Map<string, [number, number, number]>([
    ['화강암', [170, 170, 165]], ['진흙', [150, 105, 70]], ['기름', [90, 80, 60]], ['소금', [235, 235, 225]],
    ['뼈', [225, 215, 190]], ['금', [255, 210, 80]], ['불', [255, 120, 40]], ['전기', [240, 245, 170]],
    ['냉기', [155, 216, 255]], ['독', [130, 193, 92]],
  ]);
  const tint: [number, number, number] = colors.get(material) ?? (family === 'hard' ? [185, 180, 175] : family === 'soft' ? [175, 142, 115] : [160, 198, 238]);
  return { name, attack: 'attack', tint };
}

/** 해가 남은 정도 (다키스트 던전의 횃불 자리): 17:00이면 가득, 18:40이면 다 졌다 */
const daylight = (clock: number) => Math.max(0, Math.min(1, (18 * 60 + 40 - clock) / 100));

const sumHp = (parts: Record<PartKey, Part>) => {
  let hp = 0;
  let max = 0;
  for (const k of PART_KEYS) {
    hp += Math.max(0, parts[k].hp);
    max += parts[k].max;
  }
  return { hp, max };
};

export function mountBattle(root: HTMLElement, opts: ViewOptions): BattleHandle {
  root.innerHTML = TEMPLATE;
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
  const stage = q('.bt-stage');
  const backdrop = backdropUrl(opts.backdrop);
  if (backdrop) {
    stage.dataset.backdrop = opts.backdrop;
    q('.bt-backdrop').style.backgroundImage = `url('${backdrop}')`;
  }
  const heroFig = q('.bt-hero');
  const kingFig = q('.bt-king');
  const allyFig = q('.bt-ally');
  // 3·4번 칸 동료 그림: 2번 칸 동료 틀을 그대로 본뜬다 (꾸미기 전에 떠야 2번 칸 설정이 옮지 않는다)
  const moreFigs = [0, 1].map((i) => {
    const f = allyFig.cloneNode(true) as HTMLElement;
    f.dataset.who = i ? 'ally3' : 'ally2';
    f.hidden = true;
    allyFig.after(f);
    return f;
  });
  allyFig.dataset.who = 'ally';
  const twisted = opts.world?.battle.twisted ?? opts.twisted;
  const foeCastEntry = opts.foeCast ? castById(opts.foeCast) : null;
  const arenaPerson = !opts.world?.battle.person && !opts.foe && foeCastEntry
    ? { fighter: foeCastEntry.job, name: fighterFor(foeCastEntry.job).name, sub: `${fighterFor(foeCastEntry.job).name} · 사람` }
    : undefined;
  const foe: FoeProfile = foeFor(opts.world?.battle.foe ?? (arenaPerson ? 'person' : opts.foe), twisted, opts.world?.battle.person ?? arenaPerson);
  // 뒤틀린 자는 재질에 맞는 큰 그림(battle/twistedArt.ts)이 있으면 지도 그림 대신 그것을 쓴다
  const twistedIll = foe.twisted ? twistedFoeArt(twisted?.material, foe.twisted.family) : null;
  let foeArt: NonNullable<ViewOptions['foeArt']> = foe.id === 'forestKing'
    ? { idle: kingIdle, attack: kingAttack }
    : twistedIll ? twistedIll
    : foeCastEntry
      ? castFoeArt(foeCastEntry.id)
      : (foeArtFile(foe.id, 'idle') ? arenaFoeArt(foe.id) : opts.foeArt ?? arenaFoeArt(foe.id));
  let foeIdle = foeArt.idle;
  let foeAttack = foeArt.attack ?? foeArt.idle;
  const foeHit = foeArt.hit;
  kingFig.dataset.foe = foe.id;
  kingFig.classList.toggle('pixel', !!foeArt.pixel);
  kingFig.classList.toggle('flip', !!foeArt.flip);
  if (foeArt.scale) kingFig.style.height = `${74 * foeArt.scale}%`;
  const showFoeArt = () => {
    kingFig.classList.toggle('pixel', !!foeArt.pixel);
    kingFig.classList.toggle('flip', !!foeArt.flip);
    if (b && !busy) kingImg.src = foeIdle;
    // 1번 적과 같은 그림을 쓰는 뒤 칸 적도 (그림 시트가 판을 연 뒤에 도착한다)
    kingFigs.forEach((fig, i) => {
      if (i === 0 || packArts[i]) return;
      fig.classList.toggle('pixel', !!foeArt.pixel);
      fig.classList.toggle('flip', !!foeArt.flip);
      if (!busy || actingSlot !== i) fig.querySelector('img')!.src = foeIdle;
    });
  };
  const foePortrait = (i = b ? b.target : 0) => {
    if (b && b.pack[i].foe.id === 'forestKing') return '<div class="bt-portrait king"></div>';
    const a = artOf(i);
    return `<div class="bt-portrait king other ${a.pixel ? 'pixel' : ''} ${a.flip ? 'flip' : ''}" style="--bt-foe-image:url('${esc(idleOf(i))}')"></div>`;
  };
  // 시험장의 짐승(곰·독사·큰사슴): 지도 그림 시트를 받아 잘라 쓴다 (받기 전에는 빈 그림)
  const sheet = foe.twisted ? twistedSheet(twisted?.material ?? '화강암', foe.twisted.family) : SHEET_ART[foe.id];
  if (sheet && !twistedIll && !opts.foeArt && !foeArtFile(foe.id, 'idle')) {
    const load = (name: string) =>
      new Promise<HTMLImageElement | null>((ok) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => ok(null);
        im.src = `${import.meta.env.BASE_URL}assets/minifantasy/creatures/${sheet.name}_${name}.png`;
      });
    void Promise.all([load('idle'), load(sheet.attack)]).then(([idle, attack]) => {
      const art = idle && sheetFoeArt(idle, attack ?? undefined, sheet.tint, !!foe.twisted);
      if (!art) return;
      foeArt = art;
      foeIdle = art.idle;
      foeAttack = art.attack ?? art.idle;
      showFoeArt();
      if (b) renderFoe();
    });
  }
  const heroImg = heroFig.querySelector('img')!;
  const allyImg = allyFig.querySelector('img')!;
  const kingImg = kingFig.querySelector('img')!;
  stage.dataset.weather = opts.weather;
  const heroine = opts.heroCast === 'heroine';
  const cast = opts.heroCast && !heroine ? castById(opts.heroCast) : null;
  const castSrc = cast ? castUrl(cast.id) : null;
  /** 남자 주인공: 기술마다 그림이 따로 있다 (art/combat/hero/) */
  const man = !heroine && !cast;
  const heroIdleSrc = castSrc ?? (man ? manIdle : heroIdle);
  const heroAttackSrc = (cast && castAttackUrl(cast.id)) || castSrc || (man ? manAttack : heroAttack);
  /** 맞는 순간의 그림. 출연진은 피격 그림이 있을 때만 */
  const heroHitSrc = cast ? castHitUrl(cast.id) : man ? manHit : null;
  const MAN_STRIKE: Partial<Record<HeroActId, string>> = { jetDash: manJetDash, jetSlam: manJetSlam, jetShot: manJetShot };
  const portrait = castSrc
    ? `<div class="bt-portrait hero cast" style="--bt-cast-image:url('${esc(castSrc)}')"></div>`
    : man
      ? `<div class="bt-portrait hero player" style="--bt-cast-image:url('${esc(playerPortrait)}')"></div>`
      : '<div class="bt-portrait hero"></div>';
  // 출연진 그림은 둘레를 잘라 발끝까지 꽉 차므로, 주인공 그림(위아래 여백 4%)과 키를 맞추고 사람마다 키 비율을 곱한다
  if (cast && castSrc) heroFig.style.height = `${73 * (cast.scale ?? 1)}%`;
  // 동료 자리에 예전 여주인공이나 클라라(프롤로그 4장, prologue/ch4.ts scuffle)를 세울 수 있다
  const allyHeroine = opts.allyCast === 'heroine';
  const allyClara = opts.allyCast === 'clara';
  // 클라라의 반 친구: 서 있는 그림은 예전 여주인공 그림이고, 칠 때는 머리카락을 굳혀 찌른다
  const allyClassmate = opts.allyCast === 'classmate';
  // 물속 싸움의 돌고래 (art/combat/dolphin-*.png, 왼쪽을 보는 그림이라 CSS가 뒤집는다)
  const allyDolphin = opts.allyCast === 'dolphin';
  const allyCast = opts.allyCast && !allyHeroine && !allyClara && !allyClassmate && !allyDolphin ? castById(opts.allyCast) : null;
  const allySrc = allyCast ? castUrl(allyCast.id) : allyClara ? claraIdle : allyHeroine || allyClassmate ? heroIdle : allyDolphin ? foeArtFile('dolphin', 'idle') ?? null : null;
  const allyAttackSrc = allyCast ? castAttackUrl(allyCast.id) : allyClara ? claraAttack : allyClassmate ? classmateAttack : allyHeroine ? heroAttack : allyDolphin ? foeArtFile('dolphin', 'attack') ?? null : null;
  const allyHitSrc = allyCast ? castHitUrl(allyCast.id) : null;
  const allyFace = allyClara ? claraPortrait : allyClassmate ? classmatePortrait : null;
  const allyPortrait = allyFace
    ? `<div class="bt-portrait hero player" style="--bt-cast-image:url('${esc(allyFace)}')"></div>`
    : (allyCast || allyDolphin) && allySrc
    ? `<div class="bt-portrait hero cast" style="--bt-cast-image:url('${esc(allySrc)}')"></div>`
    : '<div class="bt-portrait hero"></div>';
  // 동료는 한 칸 뒤라 조금 작게 (원근)
  if (allyCast) allyFig.style.height = `${70 * (allyCast.scale ?? 1)}%`;
  if (allyClara) allyFig.style.height = '68%';
  if (allyDolphin) allyFig.dataset.beast = 'dolphin';
  allyFig.hidden = !allySrc;
  // 3·4번 칸 동료 (출연진 그림만)
  const moreArt = moreFigs.map((fig, i) => {
    const c = opts.allyCast && opts.moreCasts?.[i] ? castById(opts.moreCasts[i]) : null;
    const friend = !!opts.allyCast && opts.moreCasts?.[i] === 'classmate';
    const src = c ? castUrl(c.id) : friend ? heroIdle : null;
    if (c) fig.style.height = `${(i ? 66 : 68) * (c.scale ?? 1)}%`; // 뒤 칸일수록 조금씩 작게 (원근)
    fig.hidden = !src;
    if (c?.job === 'frostMage') fig.dataset.frostCast = c.gender;
    return {
      fig, img: fig.querySelector('img')!, cast: c, src, attack: c ? castAttackUrl(c.id) : friend ? classmateAttack : null, hit: c ? castHitUrl(c.id) : null,
      portrait: src ? `<div class="bt-portrait hero cast" style="--bt-cast-image:url('${esc(src)}')"></div>` : '<div class="bt-portrait hero"></div>',
    };
  });
  /** 동료 그림 묶음 (ally = 2번 칸으로 들어온 동료) */
  const mateArt = (w: Who) => (w === 'ally2' ? moreArt[0] : w === 'ally3' ? moreArt[1] : null);
  const mateFig = (w: Who) => (w === 'ally' ? allyFig : mateArt(w)?.fig ?? allyFig);
  const preload = man ? [manAttack, manHit, manJetDash, manJetSlam, manJetShot] : [heroAttackSrc];
  for (const src of [allyAttackSrc, allyHitSrc, man ? null : heroHitSrc, ...moreArt.flatMap((m) => [m.attack, m.hit])]) if (src) preload.push(src);
  for (const src of [...preload, foeAttack, foeHit]) if (src) new Image().src = src; // 공격·피격 그림을 미리 받아 둔다

  let seed = opts.seed;
  let stamina = opts.stamina;
  let b: Battle;
  let busy = false;
  let sel: HeroActId | null = 'slash';
  /** 지금 열린 기술 칸 (화면 전용 상태, Battle·저장에 넣지 않는다) */
  let tab: MenuGroup = 'attack';
  let inspectedMember: Who | null = null;
  /** 연출 중 지금 움직이는 쪽 (발밑 밝히기) */
  let acting: Side | null = null;
  const frostCharging: Record<Who, boolean> = { hero: false, ally: false, ally2: false, ally3: false };
  const shownNails: Record<Who, number> = { hero: 0, ally: 0, ally2: 0, ally3: 0 };
  /** 분사 비행으로 떠 있는 동안 (연출 기준) */
  const flying: Record<Who, boolean> = { hero: false, ally: false, ally2: false, ally3: false };
  /** 연출 중 보여 줄 오른팔 굶주림. null이면 실제 값 */
  let shownArm: number | null = null;
  /** 이번에 고른 기술 (치는 그림 고르기) */
  let lastSkill: HeroActId | null = null;
  /** 연출 중에 보여 줄 체력·긴장 (사건 값으로 한 칸씩 바꾼다). null이면 실제 상태 */
  let disp: { hero: Record<PartKey, Part>; mates: Partial<Record<Who, Record<PartKey, Part>>>; kings: Record<PartKey, Part>[]; stress: Record<Who, number> } | null = null;
  /** 연출 중 움직이는 적 칸 */
  let actingSlot = 0;
  /** 화면에 확정된 적별 마지막 결과 (연출이 끝나기 전에는 엔진의 lastResult를 미리 보여 주지 않는다) */
  const shownResults: (FoeActionResult | null)[] = [];
  let shownLastSlot: number | null = null;
  /** 지금 행동 연출 중인 적 칸 (연출이 끝나면 결과를 확정해 결과 창에 띄운다) */
  let pendingKingSlot: number | null = null;
  /** 무리에서 눌러 고른 적 칸 (결과 창에서 그 적의 마지막 결과를 보여 준다. 적이 새로 행동하면 null) */
  let pickedResultSlot: number | null = null;
  /** 주인공·동료가 친 적 칸 (움찔하는 그림) */
  let braceSlot = 0;

  // ───────── 적 무리 그림 ─────────

  /** 적 칸마다의 그림 (0 = 1번 적, kingFig) */
  const kingFigs: HTMLElement[] = [kingFig];
  const packArts: (NonNullable<ViewOptions['foeArt']> | null)[] = [null];
  const isPack = () => !!b && b.pack.length > 1;
  /** i번 적 그림: 1번 적과 같은 종류면 같은 그림 */
  const artOf = (i: number): NonNullable<ViewOptions['foeArt']> =>
    (i > 0 && packArts[i]) || foeArt;
  const idleOf = (i: number) => (i > 0 && packArts[i] ? packArts[i]!.idle : foeIdle);
  const attackOf = (i: number) => (i > 0 && packArts[i] ? packArts[i]!.attack ?? packArts[i]!.idle : foeAttack);
  const hitOf = (i: number) => (i > 0 && packArts[i] ? packArts[i]!.hit ?? null : foeHit ?? null);

  function buildPack() {
    for (const fig of kingFigs.splice(1)) fig.remove();
    packArts.splice(1);
    kingFig.hidden = false;
    kingFig.classList.remove('gone');
    kingFig.classList.toggle('pack', isPack());
    if (!isPack()) kingFig.style.left = kingFig.style.zIndex = '';
    kingFig.dataset.pick = '0';
    for (let i = 1; i < b.pack.length; i++) {
      const id = b.pack[i].foe.id;
      const packCastId = opts.packCasts?.[i - 1] ?? (opts.pack?.[i - 1] && castById(opts.pack[i - 1])?.id);
      // 뒤 칸 뒤틀린 자: 1번 적과 다른 그림이 맞는 재질이면 제 큰 그림 (같은 그림이면 1번 적 그림을 같이 쓴다)
      const packMat = opts.world?.battle.pack?.[i - 1]?.twisted?.material;
      const packFamily = b.pack[i].foe.twisted?.family;
      const packTw = id === 'twisted' && !(foe.twisted && twistedIll && twistedArtKey(packMat, packFamily) === twistedArtKey(twisted?.material, foe.twisted.family))
        ? twistedFoeArt(packMat, packFamily) : null;
      // 큰 그림 파일이 있는 짐승은 지도 그림(opts.packArt)보다 그 그림을 먼저 쓴다
      const packFile = id !== foe.id && foeArtFile(id, 'idle') ? arenaFoeArt(id) : null;
      const art = packTw ?? packFile ?? opts.packArt?.[i - 1] ?? (packCastId ? castFoeArt(packCastId) : undefined) ?? (id === foe.id ? null : arenaFoeArt(id));
      packArts.push(art);
      const tmp = document.createElement('div');
      tmp.innerHTML = FIG('bt-king pack', b.pack[i].foe.name);
      const fig = tmp.firstElementChild as HTMLElement;
      fig.dataset.foe = id;
      fig.dataset.pick = String(i);
      const a = artOf(i);
      fig.classList.toggle('pixel', !!a.pixel);
      fig.classList.toggle('flip', !!a.flip);
      if (a.scale) fig.style.height = `${74 * a.scale}%`;
      const img = fig.querySelector('img')!;
      img.src = idleOf(i);
      img.alt = b.pack[i].foe.name;
      kingFig.after(fig);
      kingFigs.push(fig);
      new Image().src = attackOf(i);
      const h = hitOf(i);
      if (h) new Image().src = h;
    }
  }

  function start(newSeed: number) {
    delete heroFig.dataset.hardenArm;
    shownResults.length = 0;
    shownLastSlot = null;
    pendingKingSlot = null;
    pickedResultSlot = null;
    seed = newSeed;
    const arenaPack = opts.pack?.map((id) => {
      const c = castById(id);
      return c ? { foe: 'person', person: { fighter: c.job, name: fighterFor(c.job).name, sub: `${fighterFor(c.job).name} · 사람` } } : { foe: id };
    });
    b = newBattle({
      seed, stamina, clock: opts.clock, fighter: cast?.job ?? (man ? 'protagonist' : undefined), ally: allyCast?.job ?? (allyClassmate ? 'classmate' : allyHeroine || allyClara ? 'hero' : allyDolphin ? 'dolphin' : undefined), foe: foe.id, twisted, person: arenaPerson,
      parley: { money: 40, foods: [{ id: 'bread', name: '빵', count: 2 }] }, scare: { torch: true },
      pack: arenaPack,
      more: opts.moreCasts?.map((id) => castById(id)).filter((c): c is NonNullable<typeof c> => !!c).map((c) => ({ ally: c.job })),
      ...opts.world?.battle,
    });
    buildPack();
    inspectedMember = null;
    q('.bt-party-info').hidden = !b.ally;
    b.more.forEach((m, i) => {
      const btn = q(`[data-member="${i ? 'ally3' : 'ally2'}"]`);
      btn.hidden = false;
      btn.textContent = m.state.name;
    });
    sel = 'slash';
    if (b.fighter !== FIGHTER_PROFILES.hero) pickDefault();
    resetTab();
    acting = null;
    frostCharging.hero = frostCharging.ally = frostCharging.ally2 = frostCharging.ally3 = false;
    flying.hero = flying.ally = flying.ally2 = flying.ally3 = false;
    shownArm = null;
    lastSkill = null;
    heroFig.classList.remove('airborne');
    shownNails.hero = b.hero.nails;
    shownNails.ally = b.ally?.nails ?? 0;
    heroImg.alt = b.hero.name;
    heroFig.classList.remove('frost-charging');
    allyFig.classList.remove('frost-charging', 'down');
    if (cast?.job === 'frostMage') heroFig.dataset.frostCast = cast.gender;
    if (allyCast?.job === 'frostMage') allyFig.dataset.frostCast = allyCast.gender;
    if (allySrc && b.ally) {
      allyImg.src = allySrc;
      allyImg.alt = b.ally.name;
    }
    b.more.forEach((m, i) => {
      const a = moreArt[i];
      a.fig.classList.remove('frost-charging', 'down');
      shownNails[i ? 'ally3' : 'ally2'] = m.state.nails;
      if (a.src) {
        a.img.src = a.src;
        a.img.alt = m.state.name;
      }
    });
    q('.bt-end').hidden = true;
    heroImg.src = heroIdleSrc;
    kingImg.src = foeIdle;
    kingImg.alt = foe.name;
    renderAll();
    void play(drainEvents(b));
  }

  // ───────── 그리기 ─────────

  const partsOf = (w: Who) => (disp ? (w === 'hero' ? disp.hero : disp.mates[w] ?? memberOf(b, w).parts) : memberOf(b, w).parts);
  const kingParts = (i: number = b.target) => disp?.kings[i] ?? b.pack[i].king.parts;
  const stressOf = (w: Who) => disp?.stress[w] ?? memberOf(b, w).stress;
  /** 고른 사람이 있으면 그 사람을 유지한다. 평소에는 연출이나 차례를 따라간다. */
  const shown = (): Who => {
    if (inspectedMember) return inspectedMember;
    if (presentOf(b).length < 2 && !disp) return 'hero';
    if (acting && acting !== 'king') return acting;
    return actor(b);
  };
  const selInfo = () => (sel ? heroActions(b).find((a) => a.id === sel) ?? null : null);
  const mine = () => isHeroTurn(b) && !busy;

  function bar(p: { hp: number; max: number }, cls = '') {
    const r = Math.max(0, p.hp / p.max);
    const tone = p.hp <= 0 ? 'dead' : r <= 0.5 ? 'low' : '';
    return `<span class="bt-bar ${tone} ${cls}"><i style="width:${(r * 100).toFixed(1)}%"></i></span>`;
  }

  /** 긴장 마름모 10개 (10마다 하나), 100을 넘기면 붉게 */
  const pips = (st: number) =>
    `<span class="bt-pips ${st >= 100 ? 'full' : ''}">${Array.from({ length: 10 }, (_, i) => `<i class="${st >= (i + 1) * 10 ? 'on' : st > i * 10 ? 'half' : ''}"></i>`).join('')}</span>`;

  function heroStatus(w: Who): [string, string, string][] {
    const h = memberOf(b, w);
    const s: [string, string, string][] = [];
    if (w !== 'hero' && mateOf(b, w)?.state.down) s.push(['쓰', 'bad', '쓰러짐']);
    if (h.atDoor) s.push(['문', 'bad', '죽음의 문턱']);
    if (h.resolve === 'steeled') s.push(['악', 'good', '이를 악묾']);
    if (h.resolve === 'shaken') s.push(['흔', 'bad', '무너짐']);
    if (h.guard) s.push(['막', 'info', profileOf(b, w).labels?.guard?.name ?? '칼 세움']);
    if (frostCharging[w]) s.push(['빛', 'info', '손끝이 빛난다']);
    if (flying[w]) s.push(['공', 'good', '공중 — 공격이 닿지 않는다']);
    const armH = w === 'hero' && b.arm ? shownArm ?? b.arm.hunger : 0;
    if (armH >= 100) s.push(['팔', 'bad', '오른팔 멈춤']);
    else if (armH >= 60) s.push(['팔', 'bad', '오른팔이 몸통을 갉아먹는다']);
    if (h.bound > 0) s.push(['묶', 'bad', `묶임 ${h.bound}`]);
    if (h.poison > 0) s.push(['독', 'bad', `독 ${h.poison}차례 — 천으로 짜낸다`]);
    if (h.bleed && h.bleed > 0) s.push(['피', 'bad', `출혈 ${h.bleed}차례 — 천으로 막는다`]);
    if (h.disarmed) s.push(['손', 'bad', '팔 부상 · 힘 약해짐']);
    if (h.gentle) s.push(['조', 'calm', '힘 조절']);
    if (h.stamina <= 0) s.push(['탈', 'bad', '기력 바닥']);
    return s;
  }

  function kingStatus(i: number = b.target): [string, string, string][] {
    const { king: k, foe } = b.pack[i];
    const s: [string, string, string][] = [];
    if (k.tired > 0) s.push(['지', 'calm', '지침 — 먹이 투척 가능']);
    if (k.phase2) s.push(['성', 'bad', '성남 · 두 번 움직임']);
    if (k.enraged > 0) s.push(['날', 'bad', '배가 차 날뜀']);
    if (k.stuck) s.push(['틈', 'good', foe.id === 'forestKing' ? '주먹이 박힘 — 틈' : '빈 데를 쳤다 — 틈']);
    if (k.soft) s.push(['무', 'good', '갑옷이 무름']);
    if (k.stunned > 0) s.push(['휘', 'good', '휘청임']);
    if (k.atDoor) s.push(['문', 'bad', '죽음의 문턱']);
    if (k.bleeding?.length) s.push(['피', 'bad', '출혈']);
    if (k.disarmed) s.push(['무', 'good', '무기 떨어뜨림']);
    if (k.sleep) s.push(['잠', 'good', '수면']);
    if (k.bound) s.push(['묶', 'good', `묶임 ${k.bound}`]);
    if (foe.charges) s.push(['번', k.charges > 0 ? 'bad' : 'good', k.charges > 0 ? `번개 ${k.charges}번 남음` : '번개가 다함']);
    return s;
  }

  const badges = (list: [string, string, string][]) => list.map(([g, tone]) => `<em class="${tone}">${g}</em>`).join('');
  const chips = (list: [string, string, string][]) => list.map(([, tone, text]) => `<em class="${tone}">${esc(text)}</em>`).join('');
  const statsLine = ({ speed, dodge }: { speed: number; dodge: number }) => `속도 ${speed} · 회피 ${dodge}`;
  const partHealth = (p: Part) => `${Math.max(0, p.hp)}/${p.max}`;

  function markMemberInfo() {
    for (const w of presentOf(b)) {
      const fig = w === 'hero' ? heroFig : mateFig(w);
      const selected = inspectedMember === w;
      fig.classList.toggle('inspected', selected);
      fig.querySelector('.bt-body')!.setAttribute('aria-pressed', String(selected));
      q(`[data-member="${w}"]`).setAttribute('aria-pressed', String(shown() === w));
    }
  }

  /** 장면 속 발밑 판: 상태 표시 · 체력 줄 · (주인공·동료) 긴장 마름모 */
  function renderPlates() {
    heroFig.querySelector('.bt-plate')!.innerHTML = `
      <div class="bt-badges">${badges(heroStatus('hero'))}</div>${bar(sumHp(partsOf('hero')), 'hp')}${pips(stressOf('hero'))}`;
    for (const w of presentOf(b)) {
      if (w === 'hero') continue;
      const fig = mateFig(w);
      fig.querySelector('.bt-plate')!.innerHTML = `
      <div class="bt-badges">${badges(heroStatus(w))}</div>${bar(sumHp(partsOf(w)), 'hp')}${pips(stressOf(w))}`;
      fig.classList.toggle('down', !!mateOf(b, w)?.state.down);
    }
    const s = selInfo();
    kingFigs.forEach((fig, i) => {
      const { king: k, foe: f } = b.pack[i];
      // 무리 발밑: 다음 행동은 미리 드러내지 않고, 연출이 끝난 마지막 행동 이름만 짧게 보여 준다
      const last = isPack() && !b.pack[i].out ? shownResults[i] : null;
      fig.querySelector('.bt-plate')!.innerHTML = `
      <div class="bt-badges">${badges(kingStatus(i))}</div>${bar(sumHp(kingParts(i)), 'hp')}
      ${f.hungry ? `<span class="bt-hunger"><i style="width:${Math.min(100, k.hunger)}%"></i></span>` : ''}
      ${last ? `<small class="bt-next">${esc(last.moveName)} <i class="bt-tier t-${last.tier}">${TIER_SHORT[last.tier]}</i></small>` : ''}`;
      fig.classList.toggle('active', acting === 'king' && actingSlot === i);
      fig.classList.toggle('targeted', mine() && b.target === i && !!s?.aim && s.ok);
      fig.classList.toggle('picked', isPack() && b.target === i && !b.over);
      fig.querySelector('.bt-body')!.setAttribute('aria-pressed', String(b.target === i && !b.over));
    });
    stage.dataset.door = String(b.hero.atDoor);
  }

  function renderTop() {
    q('.bt-round').textContent = `${b.round}라운드`;
    q('.bt-order').innerHTML = b.order
      .map((s, i) => {
        const slot = s === 'hero' || s.startsWith('ally') ? -1 : s === 'king' ? 0 : Number(s.slice(4));
        const name = slot >= 0 ? b.pack[slot]?.foe.name ?? foe.name : memberOf(b, s as Who).name;
        return `<b class="${slot >= 0 ? 'king' : s} ${i === 0 ? 'now' : ''}">${esc(name)}</b>`;
      })
      .join('<s>›</s>');
    const sky = skyOf(b.clock);
    stage.dataset.sky = sky;
    const light = daylight(b.clock);
    const lightEl = q('.bt-light');
    lightEl.querySelector('i')!.style.width = `${(light * 100).toFixed(1)}%`;
    lightEl.querySelector('span')!.textContent = `${clockText(b.clock)} · ${sky === 'day' ? '낮' : sky === 'dusk' ? '해 질 녘' : '밤'}`;
    lightEl.classList.toggle('out', light <= 0);
  }

  function renderMe() {
    const w = shown();
    const h = memberOf(b, w);
    const f = profileOf(b, w);
    const st = stressOf(w);
    const all = sumHp(partsOf(w));
    const limbs = w === 'hero' ? b.gear?.limbs ?? [] : [];
    const items = [
      `먹이 ${h.food}`,
      f.items.bracelet ? `팔찌 ${h.bracelet}` : '',
      f.items.wand ? `지팡이 ${h.wand}` : '',
      f.items.nails ? `손톱 ${shownNails[w]}` : '',
      `천 ${h.bandage}`,
    ].filter(Boolean).join(' · ');
    q('.bt-me-content').innerHTML = `
      <div class="bt-who">
        ${w === 'hero' ? portrait : w === 'ally' ? allyPortrait : mateArt(w)?.portrait ?? allyPortrait}
        <div class="bt-id">
          <h3>${esc(h.name)}${b.ally ? `<em class="bt-rank">${rankOf(b, w) + 1}번${w !== 'hero' ? ' · 동료' : ''}</em>` : ''}</h3>
          <small>${f.name !== h.name ? `${esc(f.name)} · ` : ''}${statsLine(f)}</small>
          <small>${items}</small>
          ${f.favored ? `<small>${esc(`잘 잡는 적: ${f.favored.label} (명중 +${f.favored.acc} · 피해 +${f.favored.dmg})`)}</small>` : ''}
          <div class="bt-row"><span>체력</span>${bar(all, 'hp')}<b>${all.hp}/${all.max}</b></div>
          <div class="bt-row"><span>긴장</span>${pips(st)}<b>${st}</b></div>
          <div class="bt-row stamina"><span>기력</span>${bar({ hp: h.stamina, max: h.staminaMax })}<b>${h.stamina}</b></div>
          ${w === 'hero' && b.arm ? (() => {
            const hu = shownArm ?? b.arm.hunger;
            return `<div class="bt-row hunger arm"><span>오른팔</span>${bar({ hp: hu, max: 100 })}<b>${hu}</b></div>`;
          })() : ''}
        </div>
      </div>
      <div class="bt-parts">${PART_KEYS.map((k) => {
        const p = partsOf(w)[k];
        const fitted = limbs.filter((limb) => k === 'legs' ? isLeg(limb) : limb.slot === k);
        const center = fitted.length ? `<div class="bt-limbs">${fitted.map((limb) =>
          `<small>${esc(limb.name)} · ${limb.broken ? '부서짐' : `내구도 ${limb.dur}`}</small>`).join('')}</div>` : bar(p);
        return `<div class="bt-part ${p.hp <= 0 ? 'broken' : ''}"><span>${p.name}</span>${center}
          <b>${partHealth(p)}</b><small>갑옷 ${p.armor}</small></div>`;
      }).join('')}</div>
      <div class="bt-chips">${chips(heroStatus(w))}</div>`;
    markMemberInfo();
  }

  const formatSlots = (slots?: readonly number[]) => {
    if (!slots?.length) return '';
    return slots.length === 1 ? `${slots[0]}번 칸` : `${slots[0]}~${slots[slots.length - 1]}번 칸`;
  };

  function renderFoe() {
    const { king: k, foe } = b.pack[b.target];
    const s = selInfo();
    const all = sumHp(kingParts());
    const moves = foeMoveCatalog(b, b.target);
    const openAttr = typeof window !== 'undefined' && window.innerHeight <= 560 ? '' : 'open';
    q('.bt-foe').innerHTML = `
      <div class="bt-who">
        ${foePortrait()}
        <div class="bt-id">
          <h3>${esc(foe.name)}${isPack() ? `<em class="bt-rank">${foeRank(b, b.target) + 1}번 · 노리는 적</em>` : ''}</h3>
          <small>${esc(foe.sub)} · ${statsLine(foe.stats)}${foe.quick ? ' · 두 번 움직임' : ''}</small>
          <div class="bt-row"><span>체력</span>${bar(all, 'hp')}<b>${all.hp}/${all.max}</b></div>
          ${foe.hungry ? `<div class="bt-row hunger"><span>허기</span>${bar({ hp: Math.min(100, k.hunger), max: 100 })}<b>${k.hunger}</b></div>` : ''}
        </div>
      </div>
      <div class="bt-parts aim">${PART_KEYS.map((key) => {
        const p = kingParts()[key];
        const aimed = s?.targetPart === key;
        const hit = aimed && s?.ok ? `<u>${hitChance(b, s.id, key)}%</u>` : '<u></u>';
        const pm = foePartMoves(b, b.target, key);
        return `<div class="bt-part ${p.hp <= 0 ? 'broken' : ''} ${aimed ? 'aimed' : ''}">
          <span>${p.name}</span>${bar(p)}<b>${partHealth(p)}</b><small>갑옷 ${p.armor}</small>${hit}${pm.length ? `<em class="bt-part-moves">— ${esc(pm.join('·'))}</em>` : ''}</div>`;
      }).join('')}</div>
      <details class="bt-foe-moves" ${openAttr}>
        <summary>가진 기술 (${moves.length})</summary>
        <ul>${moves.map((m) => {
          const meta = [
            m.usesText ? `쓰는 곳 ${m.usesText}` : '',
            formatSlots(m.slots),
            m.aimsText ? `노리는 곳 ${m.aimsText}` : '',
            m.crowd ? `우리 편 ${m.minParty}명+` : '',
          ].filter(Boolean).join(' · ');
          return `<li class="bt-foe-move ${m.usable ? '' : 'off'}"><b>${esc(m.name)}</b> <i class="bt-tier t-${m.tier}">${TIER_SHORT[m.tier]}</i> <small>${esc(meta)}</small></li>`;
        }).join('')}</ul>
      </details>
      <div class="bt-chips">${chips(kingStatus())}</div>
      ${isPack() ? '<p class="bt-pick-hint">다른 적을 누르면 노릴 적을 바꾼다</p>' : ''}`;
  }

  function renderResult() {
    const el = q('.bt-intent');
    if (b.over) {
      el.innerHTML = '';
      return;
    }
    const slot = pickedResultSlot ?? shownLastSlot;
    const r = slot !== null ? shownResults[slot] ?? null : null;
    const labelFoe = pickedResultSlot !== null ? b.pack[pickedResultSlot]?.foe.name : r?.foeName ?? b.pack[b.target].foe.name;
    el.className = `bt-intent bt-result ${r ? '' : 'empty'}`;
    if (!r) {
      el.innerHTML = `<small>${esc(labelFoe)} · 결과</small><span>아직 움직이지 않았다</span>`;
      return;
    }
    const lines = formatFoeResultLines(r);
    el.innerHTML = `<small>${esc(r.foeName)} · 방금 한 행동</small><b>${esc(r.moveName)} <i class="bt-tier t-${r.tier}">${TIER_SHORT[r.tier]}</i></b>${lines
      .map((line) => `<span class="bt-res-line">${esc(line)}</span>`)
      .join('')}`;
  }

  /** 연출이 끝난 적 행동의 결과를 화면 스냅샷에 확정하고 결과 창·발밑을 갱신한다 */
  function revealPendingResult(force = false, remaining: readonly BattleEvent[] = []) {
    if (pendingKingSlot === null) return;
    const slot = pendingKingSlot;
    // 같은 적이 이번 배치에서 한 번 더 행동할 예정이면(2회 행동) 그 연출이 끝날 때까지 최종 lastResult 노출을 미룬다
    if (!force && remaining.some((ev) => ev.t === 'act' && ev.who === 'king' && slotIn(ev) === slot)) return;
    pendingKingSlot = null;
    const r = foeLastResult(b, slot);
    if (!r) return;
    shownResults[slot] = r;
    shownLastSlot = slot;
    pickedResultSlot = null;
    renderResult();
    renderPlates();
  }

  function renderDist() {
    // 2단계(2026-12-18): 양쪽이 1~4번 칸에 그대로 선다 (빈 칸 이동·밀기·당기기 반영)
    const crew = presentOf(b);
    const heroOccupied = new Set<number>();
    for (const w of crew) {
      const slot = rankOf(b, w) + 1;
      (w === 'hero' ? heroFig : mateFig(w)).dataset.slot = String(slot);
      if (w === 'hero' || !mateOf(b, w)?.state.down) heroOccupied.add(slot);
    }
    const frontSlot = minHeroRank(b) + 1;
    kingFig.dataset.heroSlot = String(frontSlot);
    const ranks = new Set<number>();
    if (isPack()) {
      kingFigs.forEach((fig, i) => {
        const out = !!b.pack[i].out;
        if (out) {
          if (!fig.classList.contains('gone')) fig.classList.add('gone');
          fig.hidden = !busy;
          return;
        }
        const r = foeRank(b, i);
        ranks.add(r + 1);
        const x = SLOT_X.foe[r] + 1;
        fig.style.left = `${x}cqw`;
        fig.style.marginLeft = '';
        fig.style.zIndex = String(1 + (3 - r));
        fig.style.setProperty('--bt-lunge', `${SLOT_X.hero[frontSlot - 1] + 12 - x}cqw`);
      });
    } else {
      const r = foeRank(b, 0);
      ranks.add(r + 1);
      if (isBigFoe(b)) ranks.add(r + 2);
      kingFig.style.marginLeft = r > 0 ? `${r * 10}cqw` : '';
    }
    for (const el of root.querySelectorAll<HTMLElement>('.bt-slot')) {
      const n = Number(el.dataset.n);
      el.classList.toggle('on-hero', el.dataset.side === 'hero' && heroOccupied.has(n));
      el.classList.toggle('on-king', el.dataset.side === 'foe' && ranks.has(n));
    }
  }

  const TAB_KEYS: Record<MenuGroup, string> = { attack: 'Q', relic: 'W', act: 'E' };
  const DEFAULT_SKILLS: HeroActId[] = ['slash', 'throwStone', 'gearBow', 'hardenedStrike', 'lunge', 'jetShot', 'bow', 'spear', 'stoneArm', 'wand', 'frost', 'punch', 'advance', 'guard'];

  /** 차례가 바뀌어 새로 고를 때는 공격 칸을 연다. 공격 칸에 쓸 수 있는 기술이 없으면 행동 칸을 연다.
   *  열린 칸의 기술이 아니면 그 칸에서 쓸 수 있는 첫 기술(DEFAULT_SKILLS 우선, 없으면 null)로 맞춘다 */
  function resetTab() {
    const acts = heroActions(b);
    tab = acts.some((a) => a.group === 'attack' && a.ok) ? 'attack' : 'act';
    const cur = sel ? acts.find((a) => a.id === sel) : undefined;
    if (!cur || cur.group !== tab) {
      const inTab = acts.filter((a) => a.group === tab && a.ok);
      sel = DEFAULT_SKILLS.find((id) => inTab.some((a) => a.id === id)) ?? inTab[0]?.id ?? null;
    }
  }

  function renderMenu() {
    const acts = heroActions(b);
    const my = mine();
    const tabs = q('.bt-tabs');
    tabs.innerHTML = MENU_GROUPS.map(([g, name]) => {
      const list = acts.filter((a) => a.group === g);
      const hasOk = list.some((a) => a.ok);
      return `<button type="button" role="tab" data-tab="${g}" aria-selected="${tab === g}" class="bt-tab g-${g} ${tab === g ? 'on' : ''} ${hasOk ? '' : 'empty'}"><kbd>${TAB_KEYS[g]}</kbd>${name}<small>${list.length}</small></button>`;
    }).join('');

    const skills = q('.bt-skills');
    const shownActs = acts.filter((a) => a.group === tab);
    const tileDots = (a: (typeof acts)[number]) => {
      if (!a.foeSlots) return '';
      const mineD = [4, 3, 2, 1].map((n) => `<i class="${a.bestSlots ? (a.bestSlots.includes(n) ? 'best' : a.usableSlots.includes(n) ? 'ok' : '') : a.usableSlots.includes(n) ? 'best' : ''}"></i>`).join('');
      const foeD = [1, 2, 3, 4].map((n) => `<i class="foe ${a.foeSlots!.includes(n) ? 'hit' : ''}"></i>`).join('');
      return `<span class="bt-tile-dots">${mineD}<b>·</b>${foeD}</span>`;
    };
    skills.innerHTML = shownActs
      .map(
        (a, i) => `<button type="button" data-act="${a.id}" class="bt-tile g-${a.group} ${sel === a.id ? 'sel' : ''} ${a.ok ? '' : 'off'} ${a.slotPenalty ? 'pen' : ''} ${
          a.id === 'gentle' && memberOf(b, actor(b)).gentle ? 'lit' : ''
        }">${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}${skillIcon(a.id)}<i class="bt-tier t-${a.tier}">${TIER_SHORT[a.tier]}</i><span>${esc(a.name)}</span>${
          a.targetPart ? `<em class="bt-tile-part">${PART_SHORT[a.targetPart]}</em>` : ''
        }${tileDots(a)}</button>`,
      )
      .join('');

    const s = selInfo();
    const desc = q('.bt-desc');
    if (!s) {
      desc.innerHTML = `<div class="bt-say"><b>기술을 고른다</b></div>${goBtn(false, my ? '고르기' : b.over ? '끝' : `${b.pack[actingSlot]?.foe.name ?? foe.name}의 차례…`)}`;
      return;
    }
    const tier = TIERS[s.tier];
    const damage = s.damage ? `${s.damage[0]}~${s.damage[1]}` : s.tier === 'support' ? '0' : `${tier.pct}% (${tier.dmg[0]}~${tier.dmg[1]})`;
    const power = `<i class="bt-tier t-${s.tier}">${tier.name}</i> 피해 ${damage}`;
    const cost = s.id === 'gentle' ? '차례를 쓰지 않음' : `기력 ${s.stamina} · ${s.mins}분`;
    const target = s.targetPart ? `<em>→ ${esc(s.targetPartName ?? PART_SHORT[s.targetPart])} · 명중 ${hitChance(b, s.id, s.targetPart)}%</em>` : '';
    const fleeOdds = s.id === 'flee' ? `<em>성공률 ${fleeChance(b, actor(b))}%</em>` : '';
    const why = s.ok ? '' : `<em class="bad">${esc(s.why ?? '')}</em>`;
    const slotWarn = s.ok && s.slotNote ? `<em class="bad">${esc(s.slotNote)}</em>` : '';
    const mySlot = rankOf(b, actor(b)) + 1;
    const ourDots = [4, 3, 2, 1].map((n) => {
      const ok = s.usableSlots.includes(n);
      const best = s.bestSlots ? s.bestSlots.includes(n) : ok;
      const cls = `${best ? 'best' : ok ? 'ok' : ''}${n === mySlot ? ' here' : ''}`;
      return `<i class="${cls}" title="${n}번 칸"></i>`;
    }).join('');
    const foeDots = s.foeSlots
      ? `<span class="bt-dots-sep">→</span>${[1, 2, 3, 4].map((n) => `<i class="foe ${s.foeSlots!.includes(n) ? 'hit' : ''}" title="적 ${n}번 칸"></i>`).join('')}`
      : '';
    const slotBar = `<span class="bt-slot-dots" aria-label="칸">${ourDots}${foeDots}</span>`;
    const terms = s.peace ? `<em>${esc([s.peace.detail, `성공률 ${Math.round(s.peace.chance * 100)}%`].filter(Boolean).join(' · '))}</em>` : '';
    const fav = s.aim ? favoredBonus(b, actor(b)) : null;
    const favTag = fav ? `<em>${esc(`잘 잡는 적 (명중 +${fav.acc} · 피해 +${fav.dmg})`)}</em>` : '';
    const uses = s.uses === undefined ? '' : s.id === 'excalibur' || s.id === 'skyLeap'
      ? '<em>전설 유물</em>' : `<em>남은 수 ${s.uses} · 명중 ${hitChance(b, s.id, 'torso')}%</em>`;
    desc.innerHTML = `
      <div class="bt-say"><b>${esc(s.name)}</b>${slotBar}${target}${fleeOdds}${favTag}${terms}${uses}${why}${slotWarn}<small>${esc(cost)}</small><span class="bt-power">${power}</span><p>${esc(s.desc)}</p>
        <div class="bt-stats"><span>명중 <b>${profileOf(b, actor(b)).acc}</b></span><span>치명 <b>${profileOf(b, actor(b)).crit}%</b></span><span>회피 <b>${profileOf(b, actor(b)).dodge}</b></span><span>속도 <b>${profileOf(b, actor(b)).speed}</b></span></div>
      </div>
      ${goBtn(my && s.ok, !my ? (b.over ? '끝' : `${b.pack[actingSlot]?.foe.name ?? foe.name}의 차례…`) : '실행')}`;
  }

  const goBtn = (on: boolean, label: string) => `<button type="button" class="bt-go" ${on ? '' : 'disabled'}>${label}</button>`;

  function renderAll() {
    renderTop();
    renderMe();
    renderFoe();
    renderResult();
    renderDist();
    renderMenu();
    renderPlates();
    if (!disp) q('.bt-line').textContent = b.log[b.log.length - 1] ?? '';
  }

  // ───────── 연출 ─────────

  /** 그 쪽 그림. 적은 칸 번호로 고른다 (생략하면 지금 움직이는 적) */
  const figOf = (who: Side, slot = actingSlot) => (who === 'hero' ? heroFig : who === 'king' ? kingFigs[slot] ?? kingFig : mateFig(who));
  /** 치는 쪽의 맞은편 그림: 적이 치면 주인공, 주인공·동료가 치면 노린 적 */
  const otherFig = (who: Side) => (who === 'king' ? heroFig : kingFigs[braceSlot] ?? kingFig);
  /** 치는 그림: 동료는 공격 그림이 있을 때만 바꾸고, 없으면 대기 그림 그대로 */
  const strikeSrc = (who: Side, slot = actingSlot) =>
    who === 'hero' ? (man && lastSkill && MAN_STRIKE[lastSkill]) || heroAttackSrc : who === 'king' ? attackOf(slot) : who === 'ally' ? allyAttackSrc : mateArt(who)?.attack ?? mateArt(who)?.src ?? null;
  /** 서 있는 그림. 남자 주인공이 떠 있으면 날아오르는 그림 그대로 */
  const idleSrc = (who: Side, slot = actingSlot) =>
    who === 'hero' ? (man && flying.hero ? manJetDash : heroIdleSrc) : who === 'king' ? idleOf(slot) : who === 'ally' ? allySrc : mateArt(who)?.src ?? null;
  /** 맞는 그림. 없으면 null (대기 그림이 흔들리기만 한다) */
  const hitSrc = (who: Side, slot = actingSlot) => (who === 'hero' ? heroHitSrc : who === 'ally' ? allyHitSrc : who === 'king' ? hitOf(slot) : mateArt(who)?.hit ?? null);
  const imgOf = (who: Side, slot = actingSlot) => figOf(who, slot).querySelector('img')!;
  /** 사건에 실린 적 칸 (없으면 1번) */
  const slotIn = (e: BattleEvent) => ('slot' in e && typeof e.slot === 'number' ? e.slot : 0);

  function float(who: Side, text: string, cls: string, fig: HTMLElement = figOf(who)) {
    const host = fig.querySelector('.bt-floats')!;
    const el = document.createElement('span');
    el.className = `bt-float ${cls}`;
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  function callout(text: string, tone: string) {
    if (!text) return;
    const el = document.createElement('div');
    el.className = `bt-call ${tone}`;
    el.textContent = text;
    q('.bt-calls').appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  function restart(el: HTMLElement, cls: string) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  let striker: Side | null = null;
  let strikerSlot = 0;
  async function endStrike() {
    if (!striker) return;
    const who = striker;
    const slot = strikerSlot;
    striker = null;
    figOf(who, slot).classList.remove('lunge');
    otherFig(who).classList.remove('brace');
    stage.classList.remove('cine');
    await wait(200);
    const idle = idleSrc(who, slot);
    if (idle) imgOf(who, slot).src = idle;
    figOf(who, slot).classList.remove('striking');
  }

  async function playOne(e: BattleEvent, remaining: readonly BattleEvent[]) {
    switch (e.t) {
      case 'round':
        await endStrike();
        revealPendingResult(false, remaining);
        renderTop();
        // 라운드 바뀔 때 가운데 팝업은 띄우지 않는다 (위 .bt-round 숫자만 바뀐다, 2026-12-17 사용자 요청)
        await wait(250);
        break;
      case 'turn':
        await endStrike();
        revealPendingResult(false, remaining);
        acting = e.who;
        if (e.who === 'king') actingSlot = slotIn(e);
        renderTop();
        renderPlates();
        break;
      case 'act':
        await endStrike();
        revealPendingResult(false, remaining);
        q('.bt-line').textContent = e.text;
        // 기술 이름 띠(.bt-banner)는 띄우지 않는다. 위 한 줄(.bt-line)에 무엇을 했는지 나온다 (2026-12-17 사용자 요청)
        if (e.who === 'king') {
          actingSlot = slotIn(e);
          pendingKingSlot = actingSlot;
        }
        if (e.strike) {
          striker = e.who;
          strikerSlot = actingSlot;
          const fig = figOf(e.who);
          const src = strikeSrc(e.who);
          if (src) imgOf(e.who).src = src;
          fig.classList.add('striking', 'lunge');
          if (e.glow) fig.classList.add('bt-relic-flash');
          otherFig(e.who).classList.add('brace');
          stage.classList.add('cine');
          await wait(260);
          if (e.glow) fig.classList.remove('bt-relic-flash');
        } else {
          restart(figOf(e.who), 'nudge');
          await wait(420);
        }
        break;
      case 'hit': {
        const hs = e.who === 'king' ? slotIn(e) : 0;
        const host = figOf(e.who, hs);
        if (disp) {
          const parts = e.who === 'king' ? disp.kings[hs] : e.who === 'hero' ? disp.hero : disp.mates[e.who];
          if (parts) parts[e.part].hp = e.hp;
        }
        if (e.dmg < 0) {
          float(e.who, `+${-e.dmg}`, 'heal', host);
          if (e.who !== 'king') renderMe();
          else renderFoe();
          renderPlates();
          await wait(300);
          break;
        }
        await wait(140); // 멈칫
        restart(stage, e.crit || e.dmg >= 7 ? 'shake-big' : 'shake');
        restart(host, 'hurt');
        const part = (e.who === 'king' ? kingParts(hs) : partsOf(e.who))[e.part].name;
        if (e.crit) float(e.who, '치명타!', 'crit-tag', host);
        float(e.who, `${part} ${e.dmg}`, e.crit ? 'crit' : 'dmg', host);
        if (e.who !== 'king') renderMe();
        else renderFoe();
        renderPlates();
        const hurtSrc = striker !== e.who ? hitSrc(e.who, hs) : null;
        if (hurtSrc) imgOf(e.who, hs).src = hurtSrc;
        await wait(e.crit ? 480 : 340);
        if (hurtSrc) {
          await wait(220);
          const idle = idleSrc(e.who, hs);
          if (idle) imgOf(e.who, hs).src = idle;
        }
        break;
      }
      case 'miss': {
        const host = figOf(e.who, e.who === 'king' ? slotIn(e) : 0);
        float(e.who, e.text, 'miss', host);
        restart(host, 'dodge');
        await wait(300);
        break;
      }
      case 'foeOut': {
        // 무리에서 한 마리가 빠진다: 흐려져 사라지고 남은 적이 앞으로 당겨 선다
        await endStrike();
        q('.bt-line').textContent = e.text;
        callout(e.text, e.outcome === 'calm' ? 'info' : 'good');
        kingFigs[e.slot]?.classList.add('gone');
        renderFoe();
        renderPlates();
        await wait(700);
        renderDist();
        await wait(300);
        break;
      }
      case 'pos':
        await endStrike();
        renderDist();
        await wait(240);
        break;
      case 'swap':
        // 자리 바꾸기: 두 사람이 칸을 맞바꾼다 (engine.ts frontOf)
        renderDist();
        renderPlates();
        await wait(320);
        break;
      case 'call':
        callout(e.text, e.tone);
        renderFoe();
        renderPlates();
        await wait(e.tone === 'bad' ? 480 : 360);
        break;
      case 'stress':
        if (disp) disp.stress[e.who] = e.value;
        float(e.who, `긴장 ${e.delta > 0 ? '+' : ''}${e.delta}`, e.delta > 0 ? 'stress-up' : 'stress-down');
        renderMe();
        renderPlates();
        await wait(160);
        break;
      case 'harden':
        if (e.arm) {
          heroFig.dataset.hardenArm = e.arm;
          heroFig.style.setProperty('--bt-harden-color', `rgb(${(b.harden?.color ?? [220, 220, 255]).join(' ')})`);
        } else delete heroFig.dataset.hardenArm;
        break;
      case 'frost':
        frostCharging[e.who] = e.charging;
        shownNails[e.who] = e.nails;
        figOf(e.who).classList.toggle('frost-charging', e.charging);
        renderMe();
        renderPlates();
        break;
      case 'air':
        flying[e.who] = e.on;
        figOf(e.who).classList.toggle('airborne', e.on);
        if (e.who === 'hero' && !striker) heroImg.src = idleSrc('hero')!;
        renderMe();
        renderPlates();
        await wait(e.on ? 380 : 260);
        break;
      case 'arm':
        shownArm = e.hunger;
        renderMe();
        renderPlates();
        break;
      case 'down':
        figOf(e.who).classList.add('down');
        renderPlates();
        await wait(500);
        break;
      case 'log':
        q('.bt-line').textContent = e.text;
        await wait(300);
        break;
      case 'end':
        await endStrike();
        revealPendingResult(true);
        q('.bt-line').textContent = e.text;
        await wait(700);
        showEnd(e.outcome, e.text);
        break;
    }
  }

  async function play(events: BattleEvent[]) {
    busy = true;
    renderMenu();
    renderPlates();
    for (let i = 0; i < events.length; i++) await playOne(events[i], events.slice(i + 1));
    await endStrike();
    revealPendingResult(true);
    disp = null;
    acting = null;
    shownArm = null;
    busy = false;
    if (kingImg.getAttribute('src') === BLANK) kingImg.src = foeIdle;
    for (const fig of kingFigs) if (fig.classList.contains('gone')) fig.hidden = true;
    pickDefault();
    if (!b.over && isHeroTurn(b) && lastSkill !== 'gentle') resetTab();
    renderAll();
  }

  /** 고른 기술을 지금 거리에서 못 쓰면 쓸 만한 것으로 바꿔 둔다 */
  function pickDefault() {
    const acts = heroActions(b);
    if (sel && acts.find((a) => a.id === sel)?.ok) return;
    sel = DEFAULT_SKILLS.find((id) => acts.some((a) => a.id === id && a.ok)) ?? null;
  }

  function snapshot() {
    const copy = (p: Record<PartKey, Part>) =>
      Object.fromEntries(PART_KEYS.map((k) => [k, { ...p[k] }])) as Record<PartKey, Part>;
    disp = {
      hero: copy(b.hero.parts),
      mates: Object.fromEntries(presentOf(b).filter((w) => w !== 'hero').map((w) => [w, copy(memberOf(b, w).parts)])),
      kings: b.pack.map((p) => copy(p.king.parts)),
      stress: { hero: b.hero.stress, ally: b.ally?.stress ?? 0, ally2: b.more[0]?.state.stress ?? 0, ally3: b.more[1]?.state.stress ?? 0 },
    };
  }

  function showEnd(outcome: Outcome, text: string) {
    const el = q('.bt-end');
    const mins = b.clock - opts.clock;
    const { title, note } = battleEndCopy(b, outcome, !!opts.world);
    el.className = `bt-end ${outcome}`;
    el.innerHTML = `
      <div class="bt-end-card">
        <h2>${esc(title)}</h2>
        <p>${esc(text)}</p>
        <p class="note">${esc(note)}</p>
        <dl><dt>라운드</dt><dd>${b.round}</dd><dt>흐른 시간</dt><dd>${mins}분 (${clockText(opts.clock)} → ${clockText(b.clock)})</dd>
        <dt>남은 기력</dt><dd>${b.hero.stamina}</dd><dt>긴장</dt><dd>${b.hero.stress}</dd></dl>
        <div class="bt-end-btns">${opts.world ? '<button type="button" data-end="done">돌아가기</button>' : `
          <button type="button" data-end="same">같은 판 다시</button>
          <button type="button" data-end="new">새 판</button>
          <button type="button" data-end="stamina">${stamina >= 50 ? '지친 몸으로 (기력 25)' : '쉬고 온 몸으로 (기력 70)'}</button>`}
        </div>
      </div>`;
    el.hidden = false;
  }

  // ───────── 입력 ─────────

  function doAct(id: HeroActId) {
    if (busy || !isHeroTurn(b)) return;
    const info = heroActions(b).find((a) => a.id === id);
    if (!info?.ok) return;
    snapshot();
    lastSkill = id;
    braceSlot = b.target;
    shownArm = b.arm?.hunger ?? null;
    act(b, id);
    if (id === 'gentle') {
      disp = null;
      sel = null;
    }
    void play(drainEvents(b));
  }

  function choose(id: HeroActId) {
    sel = id;
    renderMenu();
    renderFoe();
    renderPlates();
  }

  const onClick = (ev: MouseEvent) => {
    const clicked = ev.target as HTMLElement;
    const t = clicked.closest('button');
    const fig = clicked.closest<HTMLElement>('.bt-fig');
    const member = t?.dataset.member ?? (fig === heroFig ? 'hero' : fig?.dataset.who ?? null);
    if (member && (presentOf(b) as string[]).includes(member)) {
      const w = member as Who;
      inspectedMember = inspectedMember === w ? null : w;
      renderMe();
      return;
    }
    if (fig?.dataset.pick !== undefined) {
      const slot = Number(fig.dataset.pick);
      if (!b.pack[slot].out) {
        pickedResultSlot = slot;
        if (mine() && slot !== b.target) {
          setTarget(b, slot);
          pickDefault();
        }
        renderAll();
      }
      return;
    }
    if (!t) return;
    if (t.dataset.tab) {
      tab = t.dataset.tab as MenuGroup;
      renderMenu();
      return;
    }
    if (t.dataset.act) {
      const id = t.dataset.act as HeroActId;
      if (sel === id) doAct(id);
      else choose(id);
      return;
    }
    if (t.classList.contains('bt-go') && sel) {
      doAct(sel);
      return;
    }
    if (t.dataset.end === 'done') {
      opts.world?.onDone(b);
      return;
    }
    if (opts.world) return;
    if (t.dataset.end === 'same') start(seed);
    else if (t.dataset.end === 'new') start((seed * 31 + 7) % 100000);
    else if (t.dataset.end === 'stamina') {
      stamina = stamina >= 50 ? 25 : 70;
      start(seed);
    }
  };
  root.addEventListener('click', onClick);

  // Q/W/E: 공격·유물·행동 칸 전환, 1~9: 지금 열린 칸의 n번째 기술 고르기, Enter: 실행
  const onKey = (ev: KeyboardEvent) => {
    const focused = ev.target instanceof Element ? ev.target.closest<HTMLButtonElement>('button') : null;
    if ((ev.key === 'Enter' || ev.key === ' ') && focused && root.contains(focused)) {
      if (focused.matches('.bt-body, [data-member], .bt-tab, .bt-tile')) {
        ev.preventDefault();
        if (!ev.repeat) focused.click();
        if (opts.world) ev.stopPropagation();
        return;
      }
      if (focused.closest('.bt-end')) {
        if (opts.world) ev.stopPropagation();
        return;
      }
    }
    const k = ev.key.toLowerCase();
    const tabKey: MenuGroup | null =
      k === 'q' || ev.code === 'KeyQ' ? 'attack'
        : k === 'w' || ev.code === 'KeyW' ? 'relic'
          : k === 'e' || ev.code === 'KeyE' ? 'act'
            : null;
    if (tabKey) {
      ev.preventDefault();
      tab = tabKey;
      renderMenu();
    } else if (/^[1-9]$/.test(ev.key)) {
      const n = Number(ev.key);
      const acts = heroActions(b).filter((a) => a.group === tab);
      const pick = acts[n - 1];
      if (pick) choose(pick.id);
    } else if (ev.key === 'Enter' && sel) {
      ev.preventDefault();
      doAct(sel);
    }
    // 마을 위에 얹혔으면 게임이 이 키로 걷거나 창을 열지 않게 여기서 멈춘다
    if (opts.world) ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);

  start(seed);
  // 마을에서 열린 화면은 main.ts의 음악을 공유한다.
  const ARENA_FIGHTER_KEYS = new Set(['guard', 'hunter', 'forestHunter', 'knight']);
  const stopMusic = opts.world ? undefined : setupBackgroundMusic(() => {
    const tense = b.pack.length >= TENSE_ENEMY_COUNT || b.pack.some((p) =>
      isStrongFoe(p.foe.id) || (!!p.foe.person && ARENA_FIGHTER_KEYS.has(p.foe.person.fighter)));
    return tense ? 'threat' : 'battle';
  }, 0.22);
  return {
    destroy() {
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey, true);
      stopMusic?.();
      root.innerHTML = '';
    },
  };
}
