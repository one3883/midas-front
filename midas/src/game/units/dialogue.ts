// 말 걸기 대사.
// 그 사람의 형편(굶주림, 다침, 기둥 사건, 소문)이 먼저 말이 되고, 없으면 직업 대사를 한다.

import linesData from '../../../data/dialogue/lines.json';
import talkData from '../../../data/dialogue/talk.json';
import { fill } from '../core/korean';
import { chance, hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf, seasonOf, type Season, type Weather } from '../core/time';
import type { Npc, ThoughtKind, TraitName } from '../core/types';
import { IRON_KNIGHT } from '../prologue/appearance';
import { P } from '../player/player';
import { plainMat } from '../rules/materials';
import { notePlayerHeard, rumorForNpc } from '../village/rumor';
import { hasBandage, isDowned, isInjured, lostParts } from './body';
import { bondLabel } from './relations';
import { COPING, copingOf, griefText, traumaBand } from './coping';
import { takeCallbackLine } from '../village/callbacks';
import { secretLaterLine } from '../village/innerLayers';
import { quirkLine } from '../village/quirks';
import { villageLine } from '../village/recent';
import { lonerLine } from '../village/loner';
import { MANOR_MASTER, manorMaster } from '../village/manorMaster';
import { isOliver } from './people';
import { partyTalkLine } from '../village/questParty';
import { speakableThought } from './mood';
import { feelOf, NO_TARGET, PLAYER_ID } from './thoughts';

// ───────── 대사 데이터 (Gemini 작성, docs/gemini-dialogue-handoff.md 7장) ─────────
// lines.json = 직업별 평소 대사, talk.json = 성향·계절·날씨·때·사이·죽음·함께 겪은 일·연애.
// 문장 속 {player} {name} {mat} {job} {who}는 say()가 fill()로 채운다.

/** 직업·상황별 대사. 키는 직업 이름(학생은 학생심판전/후), noon·hurt·hungry·가족·nameless */
export const LINES = linesData as unknown as Record<string, string[]>;

type Pm = '+' | '-';
interface TalkLines {
  injured: string[];
  injuredKin: string[];
  trait: Record<`${TraitName}${Pm}`, string[]>;
  season: Record<Season, string[]>;
  weather: Record<Weather, string[]>;
  time: Record<'새벽' | '아침' | '낮' | '저녁' | '밤', string[]>;
  bond: Record<'처음' | '아는 사이' | '친한 사이' | '가까운 사람' | '껄끄러운 사이', string[]>;
  dead: string[];
  sharedTag: Record<string, string[]>;
  romance: Record<'playerLover' | 'playerCrush' | 'otherLover' | 'otherCrush', string[]>;
}
const TALK = talkData as unknown as TalkLines;

/** 틀 하나를 골라 말하는 사람(n) 기준으로 빈칸을 채운다. who는 이야기 속 다른 사람 */
/** 올리버의 순찰 길 대사 (사용자가 쓴 말, 2026-12-29) */
const OLIVER_PATROL = '도둑놈 하나 잡자고 몸을 빛으로 바꿀 순 없지. 뛰어가면 그만인 일이다.';
function say(n: Npc, lines: readonly string[], who?: string): string {
  return fill(rpick(lines), { player: P.name, name: n.name, mat: plainMat(n.mat), job: n.job, who });
}

/** 프롤로그의 담임 (prologue/ch4.ts setupPrologue가 이 이름으로 고정한다) */
export { IRON_KNIGHT };

/** 철의 기사의 말. 배신(5장) 전에는 담임, 그 뒤로는 오른팔을 노리는 사람 */
function knightLine(): string {
  const before = P.story === 'ch3' || P.story === 'ch4' || P.story === 'ch4chase';
  return rpick(
    before
      ? [
          '다리 하나 없다고 수업이 쉬워지진 않는다.',
          '심판 날 빛나는 건 머리카락 한 올이다. 너희 인생 전부가 아니야.',
          '쓸모없다고 찍혀도 죽지는 않는다. 아무도 쳐다보지 않을 뿐이지.',
          '나는 기사였다. 지금은 너희 담임이고. 둘 다 연방이 정한 자리다.',
        ]
      : [
          '벽 하나 무너졌다고 끝난 줄 아느냐.',
          '그 팔은 잠깐 맡겨 둔 것뿐이다.',
          '도망은 길어질수록 값이 붙는다.',
          '배고픈 것을 달고 다니면 언젠가 먹이가 모자란다.',
        ],
  );
}

/** 같이 겪은 과거 사건(양면 사연)이 있을 때 비치는 말 */
function sharedTagLine(n: Npc): string | null {
  const tag = n.life?.sharedTag;
  const partner = n.life?.sharedPartner;
  const lines = tag && TALK.sharedTag[tag];
  if (!lines || !partner) return null;
  return say(n, lines, partner);
}

/** 연애 감정·연인 관계일 때 나오는 대사. 상대가 주인공이면 주인공에게, 아니면 그 사람 이야기를 한다 */
function romanceLine(n: Npc): string | null {
  const rom = n.life?.romance;
  if (!rom || rom.stage === '없음' || rom.stage === '결별' || !rom.partnerName) return null;
  const lover = rom.stage === '연인';
  if (rom.partnerId === -1) return say(n, TALK.romance[lover ? 'playerLover' : 'playerCrush']);
  return say(n, TALK.romance[lover ? 'otherLover' : 'otherCrush'], rom.partnerName);
}

/** 지금 시각의 때 (새벽 4~6, 아침 6~11, 낮 11~17, 저녁 17~21, 밤 21~4) */
function timeBand(): keyof TalkLines['time'] {
  const h = hourOf();
  return h >= 4 && h < 6 ? '새벽' : h >= 6 && h < 11 ? '아침' : h >= 11 && h < 17 ? '낮' : h >= 17 && h < 21 ? '저녁' : '밤';
}

/**
 * 계절·날씨·때·사이 가운데 하나를 골라 하는 말. 직업 대사만 되풀이되지 않게 가끔 섞는다.
 * 사이 말은 주인공과 쌓인 인연(bondLabel)이 '아는 사이' 이상일 때만 후보에 든다.
 */
function ambientLine(n: Npc): string {
  const pools: string[][] = [TALK.season[seasonOf(dayOf())], TALK.weather[G.weather as Weather] ?? TALK.weather['맑음'], TALK.time[timeBand()]];
  const label = bondLabel(n.bond);
  if (label === '아는 사이' || label === '친한 사이' || label === '가까운 사람') pools.push(TALK.bond[label]);
  return say(n, rpick(pools));
}



/**
 * 트라우마 50 이상일 때 버티는 법이 묻어나는 말 (units/coping.ts). 없으면 null.
 * 털어놓는 사람은 늘 속을 꺼내고, 다른 사람은 반쯤만 드러낸다.
 */
function copingLine(n: Npc): string | null {
  if (traumaBand(n) < 1) return null;
  const grief = griefText(n);
  const T = COPING.talk;
  switch (copingOf(n)) {
    case '털어놓음':
      // 털어놓는 사람은 괴로운 일을 직접 말하거나, 들어 달라고 한다
      return grief && chance(0.6) ? grief : rpick(T.털어놓음);
    case '틀어박힘':
      if (n.key === 'withdraw') return rpick(T.틀어박힘_집안);
      return chance(0.5) ? rpick(T.틀어박힘) : null;
    case '술':
      if (!chance(0.7)) return null;
      return grief && chance(0.5) ? `${grief} …한 잔 하면 좀 잊혀.` : rpick(T.술);
    case '일에 몰두':
      if (!chance(0.7)) return null;
      return rpick(T['일에 몰두']);
    case '분노':
      if (!chance(0.7)) return null;
      return rpick(T.분노);
  }
}

// ───────── 제가 겪은 일 (6단계 보이게 하기) ─────────
// 그날 처음 말을 걸면, 드러내도 되는 가장 큰 기억(units/mood.ts speakableThought)을 제 일로 꺼낸다.
// 남과 얽힌 일이면 그 연대기 줄을 주인공이 들은 일로 남긴다. 주인공과 얽힌 일이면 인사가 차가워지거나 누그러진다.
// 문장은 docs/text-todo.md에서 채웠다. 판단에 난수를 쓰지 않는다.

/** 기억 종류 → [남 이야기({name}), 주인공에게 하는 말] */
const MEMORY_TALK: Record<ThoughtKind, readonly [other: string, player: string]> = {
  brawl: ['{name}과 주먹다짐한 일, 아직도 분이 안 풀려.', '너랑은 길게 할 말 없어.'],
  injury: ['{name}에게 맞은 데가 아직도 쑤셔.', '네게 맞은 데가 아직 쑤신다. 그만 가 봐.'],
  kinBrawl: ['우리 식구가 {name}과 붙은 뒤로 집안이 뒤숭숭해.', '네가 우리 식구한테 손댄 거, 잊지 않았어.'],
  apology: ['{name}이 먼저 와서 고개를 숙이더라. 그래서 좀 풀렸어.', '네 사과는 받았어. 그거면 됐어.'],
  reconcile: ['{name}과 묵은 걸 풀었어. 한결 가볍다.', '너랑 앙금 털고 나니 속이 편하네.'],
  revengeDone: ['{name}에게 받을 건 받아 냈어.', '너한테 갚을 건 갚았어. 이걸로 끝이야.'],
  fear: ['{name}에게 당한 날 생각하면 아직 등골이 서늘해.', '그날 일이 자꾸 떠올라서. 가까이 오지 마.'],
  oldGrudge: ['{name}에게는 아직 묵은 게 남았어.', '너하고는 아직 풀린 게 아니야.'],
  remorse: ['{name}에게 몹쓸 짓 한 게 자꾸 마음에 걸려.', '너한테 몹쓸 짓 한 게 마음에 걸려.'],
  apologyRejected: ['{name}이 내 사과를 뿌리쳤어. 씁쓸하더라.', '내 사과를 뿌리친 거, 씁쓸했어.'],
  helped: ['{name}에게 큰 신세를 졌어. 언젠가 갚아야지.', '너한테 신세 진 거 잊지 않았어. 꼭 갚을게.'],
  robbed: ['{name}에게 털린 거 생각하면 아직도 분해.', '우리 집 턴 게 너라는 거, 다 알아.'],
  refused: ['굶던 날 {name}이 등 돌린 거, 잊지 않았어.', '굶던 날 네가 등 돌린 거, 잊지 않았어.'],
  blame: ['{name}만 아니었어도. 밤마다 그 생각뿐이야.', '너만 아니었어도. 밤마다 그 생각뿐이야.'],
  // 상대 없는 기억: 이름 없이 제 일만 말한다 (주인공에게 하는 말도 같다)
  hunger: ['요 며칠 끼니를 걸렀더니 기운이 없어.', '요 며칠 끼니를 걸렀더니 기운이 없어.'],
  grief: ['가까운 사람을 잃고 나니 아무것도 손에 안 잡혀.', '가까운 사람을 잃고 나니 아무것도 손에 안 잡혀.'],
  cold: ['보온석 없이 밤을 났더니 뼈마디가 시려.', '보온석 없이 밤을 났더니 뼈마디가 시려.'],
  festive: ['잔치에서 상을 탔어. 아직도 얼떨떨해.', '잔치에서 상을 탔어. 아직도 얼떨떨해.'],
  shaken: ['그걸 본 뒤로 눈만 감으면 떠올라.', '그걸 본 뒤로 눈만 감으면 떠올라.'],
  failed: ['꼭 빚고 싶은 물건이 있었어. 재료를 못 구했지. 손은 아직도 그 모양을 기억해.', '꼭 빚고 싶은 물건이 있었어. 재료를 못 구했지. 손은 아직도 그 모양을 기억해.'],
};

const PAIR: Record<string, string> = { 과: '과/와', 와: '과/와', 이: '이/가', 가: '이/가', 을: '을/를', 를: '을/를', 은: '은/는', 는: '은/는' };

/** 오늘 처음 말을 걸었을 때만 제 기억을 꺼낸다 (같은 날 다시 말을 걸면 평소 말). 새 저장 필드 없이 P.bondTalk를 읽는다 */
export function memoryLine(n: Npc): string | undefined {
  if (P.bondTalk[n.id] === dayOf()) return;
  const picked = speakableThought(n, dayOf());
  if (!picked) return;
  const { thought, entry } = picked;
  // 겁 많은 사람이 맞거나 털린 일은 분함이 아니라 두려움으로 말한다 (units/thoughts.ts feelOf)
  const [other, toPlayer] = MEMORY_TALK[feelOf(thought) === 'fear' ? 'fear' : thought.kind];
  if (thought.targetId === PLAYER_ID) return toPlayer;
  if (thought.targetId === NO_TARGET) {
    if (entry) notePlayerHeard({ text: other, chronicle: entry }, n);
    return other;
  }
  const target = G.npcs.find((m) => m.id === thought.targetId);
  if (!target) return;
  // 문장 채우기 도구(scripts/temp-text.mjs)가 {name} 꼴만 빈칸으로 보므로, 문장은 "{name}과"로 두고 조사는 여기서 맞춘다
  const line = fill(other.replace(/\{name\}(과|와|이|가|을|를|은|는)/g, (_m, p: string) => `{name:${PAIR[p]}}`), { name: target.name });
  // 제 입으로 겪은 일을 말했으니 그 일은 들은 일이 된다 (기록창 "소문 · ○○에게서")
  if (entry) notePlayerHeard({ text: line, chronicle: entry }, n);
  return line;
}

/** 일손은 다시 잡았지만 아직 붕대를 감은 사람이 제 붕대를 두고 하는 말 (units/body.ts hasBandage) */
const BANDAGE_TALK = [
  '붕대는 며칠 더 감고 있으래.',
  '일은 하는데 머리가 아직 욱신거려.',
  '다 나았어. 붕대만 남았지.',
] as const;

/** 붕대를 감은 사람의 말. 날마다 반쯤은 다른 말을 하도록 hash01로 고른다 */
export function bandageLine(n: Npc): string | undefined {
  if (!hasBandage(n, G.mins) || isInjured(n, G.mins)) return;
  const d = dayOf();
  if (hash01(n.id, d, 1319) >= 0.6) return;
  return BANDAGE_TALK[Math.floor(hash01(n.id, d, 1321) * BANDAGE_TALK.length)];
}

const HELPED_LINE = '그날 도와줘서 정말 고마웠어. 덕분에 급한 불을 껐어.';
function injuryLine(n: Npc): string | undefined {
  const d = dayOf();
  if (isInjured(n, G.mins)) return TALK.injured[Math.floor(hash01(n.id, d, 1297) * TALK.injured.length)];
  if (n.home.visitor || hash01(n.id, d, 1301) >= 0.5) return;
  const kin = G.npcs.find((m) => m !== n && m.home === n.home && isInjured(m, G.mins));
  if (!kin) return;
  const line = TALK.injuredKin[Math.floor(hash01(n.id, d, 1307) * TALK.injuredKin.length)];
  return fill(line, { who: kin.name });
}

/** 토벌대 네 사람: 들은 소문이나 고마움을 가끔 말하고, 나머지는 제 말투의 대사. 고르기는 해시만 쓴다 */
function partyLine(n: Npc): string | null {
  const d = dayOf(), h = Math.floor(hourOf());
  const heard = hash01(n.id, d * 24 + h, 1231) < 0.35 ? rumorForNpc(n, d) : null;
  if (heard?.text) {
    notePlayerHeard(heard, n);
    return heard.text;
  }
  if (n.life?.rels?.[-1]?.helped && hash01(n.id, d * 24 + h, 1237) < 0.3) return HELPED_LINE;
  return partyTalkLine(n);
}

/** 벨라가 당주를 두고 하는 말 (사용자가 쓴 대사) */
export const BELLA_ASKS = '당주님은 재작년에 심판을 받으셨다면서, 왜 어른들보다 더 옛날 이야기를 아시죠?';

/**
 * 이 사람이 지금 할 말. null이면 말을 못 하는 상태 (잠, 변환 중).
 * 위에서부터 차례로 검사해서 처음 맞는 것을 말한다 → 순서가 곧 우선순위다.
 */
export function talkLine(n: Npc): string | null {
  if (n.key === 'sleep' || isDowned(n.body)) return null;
  if (n.name === IRON_KNIGHT) return knightLine(); // 철의 기사는 마을 사람 대사(다침·소문·성향)를 하지 않는다

  if (n.job === MANOR_MASTER) return say(n, LINES[MANOR_MASTER]); // 당주도 마찬가지다

  if (n.key === 'transform' && n.glow) return null;
  if (n.fugitive) return '…아무한테도 말하지 마.';
  if (n.key === 'jail') return '배가 고팠어. 그게 다야.';
  const memory = takeCallbackLine(n); // 며칠 전 주인공이 도와준 일을 먼저 꺼낸다 (village/callbacks.ts)
  if (memory) return memory;
  const secretLine = secretLaterLine(n); // 지켜 준 비밀을 둘만 있을 때 은근히 건드린다
  if (secretLine) return secretLine;
  const injury = injuryLine(n);
  if (injury) return injury;
  const coping = copingLine(n);
  if (coping) return coping;
  const quirk = quirkLine(n); // 겉과 속이 다른 결 (village/quirks.ts)
  if (quirk) return quirk;
  const ownMemory = memoryLine(n); // 제가 겪은 일 (오늘 첫 말 걸기만)
  if (ownMemory) return ownMemory;
  const bandage = bandageLine(n); // 다친 일이 며칠 남는 흔적
  if (bandage) return bandage;
  if (n.key === 'hurt' || (lostParts(n.body).length && n.job !== '강꾼' && chance(0.5))) return say(n, LINES.hurt);
  if (n.home && n.home.hunger >= 2 && chance(0.6)) return say(n, LINES.hungry);
  if (n.partyRole) return partyLine(n);
  if (n.loner) return lonerLine(n);
  const family = n.home === P.home;
  if (family && chance(0.5)) return say(n, LINES['가족']);
  // 처음 말을 섞는 사람의 첫마디, 주인공과 사이가 틀어진 사람의 퉁명한 말 (같은 반 친구와 식구는 이미 아는 사이)
  if (!n.met && !family && n.job !== '학생' && chance(0.7)) return say(n, TALK.bond['처음']);
  if (bondLabel(n.bond) === '원수' && chance(0.5)) return say(n, TALK.bond['껄끄러운 사이']);
  if (G.clues.includes('erased') && (n.job === '경비대장' || chance(0.15))) return n.job === '경비대장' ? '마법사는 병으로 죽었다. 장부에 그렇게 적혀 있다. 다른 말은 하지 마라.' : '그 마법사는 병으로 죽었대. …그렇다니까 그런 거지.';
  if (n.job === '기사' && P.matKind === 'war' && P.stage < 2) return '너, 전쟁 재질이라지. 중앙주로 와라. 기사단은 늘 사람이 모자라.';
  if (n.job === '기사' || n.job === '징세관' || n.job === '경비대장') return say(n, isOliver(n) ? [...LINES[n.job], OLIVER_PATROL] : LINES[n.job]);
  if (n.job === '흙꾼' && (G.pillarSkip || G.pillarDead)) return say(n, LINES['흙꾼실직']);
  // 마을에 난 일 (공급 위기, 최근 며칠의 사건, 심판 앞뒤, 새해, 기둥 살해·떠나는 집)
  if (chance(0.35)) {
    const v = villageLine(n);
    if (v) return v;
  }
  // 최근 이틀 안의 목격·전파 소문 (없으면 전역 소문)
  const heard = rumorForNpc(n, dayOf());
  if (heard?.text && chance(0.45)) {
    notePlayerHeard(heard, n);
    return heard.text;
  }
  if (G.lastDeadName && chance(0.3)) return say(n, TALK.dead, G.lastDeadName);
  if (n.key === 'noon' && chance(0.6)) return say(n, LINES.noon);
  // 플레이어에게 실제 도움을 받은 적이 있을 때만 고마움을 말한다
  if (n.life?.rels?.[-1]?.helped && chance(0.45)) {
    return HELPED_LINE;
  }
  // 연애·함께 겪은 사건이 담긴 말
  const rom = romanceLine(n);
  if (rom && chance(0.5)) return rom;
  const shared = sharedTagLine(n);
  if (shared && chance(0.35)) return shared;
  // 계절·날씨·때·사이 이야기
  if (chance(0.25)) return ambientLine(n);
  // 성향이 드러나는 말 (가장 먼저 걸리는 성향 하나)
  if (!['학생', '현자 가문', '상단 호위', '무역주 상인'].includes(n.job) && chance(0.3)) {
    for (const k of ['연방신뢰', '인정', '자기보호', '야망', '의리', '사교성'] as TraitName[]) {
      const v = n.tr[k];
      if (v > 75) return say(n, TALK.trait[`${k}+`]);
      if (v < 25) return say(n, TALK.trait[`${k}-`]);
    }
  }
  if (n.name === '벨라' && manorMaster() && hash01(n.id, G.mins, 1301) < 0.5) return BELLA_ASKS;
  // 직업 대사
  const key = n.job === '학생' ? (n.mat.startsWith('아직') ? '학생심판전' : '학생심판후') : n.job;
  return say(n, LINES[key] || LINES['농부']);
}
