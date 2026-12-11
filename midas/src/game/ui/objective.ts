// 현재 목표: 지금 상태에서 플레이어가 무엇을 하면 좋을지 한 줄(objective)과
// [목표] 대화창용 3갈래 동적 요약(objectiveSummary / openObjectiveDialog)을 만든다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { JDAY, dayOf } from '../core/time';
import { CB } from '../combat/combat';
import { pillarH } from '../map/map';
import { fullBand } from '../player/hunger';
import { P, pMonster } from '../player/player';
import {
  crisisLabel,
  formatShortageSummary,
  neighborDistressCounts,
  recentChronicleLines,
  recentRumorLines,
  recentRumors,
} from '../village/briefing';
import { dailyMealsOf, pantryMealsOf } from '../village/farmEconomy';
import { mysteryObjective } from '../village/mystery';
import { notePlayerHeard } from '../village/rumor';
import { foodInfoOf } from '../village/storage';
import { say } from './choice';
import { heistObjective, scholarObjective } from '../prologue/scholar';

export interface ObjectiveSummary {
  village: string;
  personal: string;
  mystery: string;
  text: string;
}

const MYSTERY_END_LABELS: Record<string, string> = {
  told: '진범을 경비대장에게 고발해 초소에 구금했다',
  revenge: '범인을 현자 손자에게 알렸다',
  silent: '진범이 잿빛 하류로 도주하도록 눈감아 주었다',
  blackmail: '약점 거래로 이웃 주 밀정 배후 단서를 손에 넣었다',
  gone: '범인이 먼저 사라져 진실이 묻혔다',
};

export function objective(): string {
  if (G.dead) return '';
  if (P.gone) return '세계가 어떻게 흘러가는지 지켜본다';
  if (CB) {
    const g = CB.script?.goal;
    if (g?.kind === 'survive') return `${g.rounds}라운드를 버텨라 (지금 ${CB.round}라운드)`;
    if (g?.kind === 'reach') return '초록 칸(출구)까지 달아나라';
    return '살아남아라';
  }
  if (P.nameless) return P.feeder ? `${J(P.feeder.name, '이', '가')} 가져다주는 먹이로 오늘을 버텨라` : '무리 곁에서 오늘을 버텨라';
  if (P.pilgrim && pMonster()) return '아무에게도 들키지 마라. 모습을 바꿔 사람 틈에 섞여라';
  // 프롤로그 (prologue/ch1.ts, ch3.ts, ch4.ts)
  if (P.story === 'ch1') return '노란 장군으로 맞은편 군대를 쓸어버려라';
  if (P.story === 'ch2') return '사내들에게서 친구를 떼어내라';
  if (P.story === 'ch3') return '철의 기사(교실 앞)에게 말을 걸어 수업을 이어 가라';
  if (P.story === 'ch4chase') return '철의 기사(담임)의 집으로 달아나라. 학교 앞 공터 바로 옆이다';
  if (P.story === 'main' && P.arm && P.arm.hunger >= 60) return `오른팔의 ${P.arm.name}에게 먹을 것을 줘라 (메뉴 → 먹을 것)`;
  if (P.story === 'main') return heistObjective() ?? '스무 살이 되었다. 오른팔의 친구를 먹이며 살아남아라';
  if (P.story === 'ch6') {
    if (P.arm && P.arm.hunger >= 60) return `오른팔의 ${P.arm.name}에게 먹을 것을 줘라 (메뉴 → 먹을 것)`;
    return scholarObjective() ?? '집 앞 버려진 밭을 일궈 버텨라. 해가 바뀌면 스무 살이다';
  }
  if (P.story === 'ch4' && P.registered) return '저녁 7시, 집으로 돌아간다';
  if (P.fugitive) return '동쪽 강둑길 남쪽 끝까지 달아나라';
  if ((P.wantedLevel ?? 0) >= 2) return '동쪽 강둑길 너머로 달아나라 (중범죄 지명수배)';
  if ((P.wantedLevel ?? 0) === 1) return '경비대의 눈을 피해 벌금을 마련하거나 자수하라';
  if (P.jailedUntil > G.mins) return '초소에서 밤을 보낸다';
  const d = dayOf();
  const t = G.mins - d * 1440;
  if (!P.mat && d <= JDAY) return t < 10 * 60 + 40 || d < JDAY ? '10시 40분까지 학교 앞에서 심판을 받아라' : '심판을 받는다';
  if (P.hunger >= 1 || P.home.hunger >= 1) return '먹을 것을 구하라 (장터 상인, 저녁엔 집)';
  const mo = mysteryObjective();
  if (mo) return mo;
  if (P.hiddenMat && !P.revealed) return '집이나 학교에서 수련해 진짜 재질을 찾아라';
  if (P.mat && P.stage < 2) return '2단계를 배울 길을 찾아라 (경비대장에게 묻기)';
  return '등잔주에서 살아남아라';
}

function personalSituationLine(): string {
  if (CB) return `전투: ${objective()}`;
  if (P.gone) return '관찰 중: 주인공 없이 마을이 스스로 굴러가는 모습을 지켜본다.';
  if (P.nameless || (P.pilgrim && pMonster()) || (P.wantedLevel ?? 0) >= 1 || P.jailedUntil > G.mins) {
    return `당장 할 일: ${objective()}`;
  }
  if (P.story === 'ch1' || P.story === 'ch2' || P.story === 'ch3' || P.story === 'ch4chase') {
    return `${objective()}${P.notes?.length ? ` (수첩 ${P.notes.length}줄)` : ''}`;
  }
  if (P.story === 'ch6') {
    const urgent = P.arm && P.arm.hunger >= 60 ? `오른팔의 ${P.arm.name}에게 먹을 것부터 줘라. ` : '';
    const story = scholarObjective();
    return `6장 은신 생존: ${urgent}${story ? `${story}. ` : ''}집 앞 버려진 밭을 일궈 작물을 모으고, 해가 바뀌어 스무 살이 될 때까지 버텨라.`;
  }
  if (P.story === 'main') {
    const urgent = P.arm && P.arm.hunger >= 60 ? `오른팔의 ${P.arm.name}에게 먹을 것부터 줘라. ` : '';
    const heist = heistObjective();
    return `본편 생존: ${urgent}${heist ? `${heist}. ` : ''}스무 살이 되었다. 오른팔을 먹이면서 등잔주에서 살아갈 길을 찾아라.`;
  }
  if (P.fugitive) return `도주 중: ${objective()}`;
  if (!P.mat) return `심판 전: ${objective()}${P.notes?.length ? ` (수첩 ${P.notes.length}줄)` : ''}`;

  if (P.registered || P.matKind === 'gold') {
    return `금광인(${P.mat}): 연방이 지킨다. 집에서 살림을 꾸리며 거두는 날과 2단계를 대비하라.`;
  }
  if (P.matKind === 'war') {
    return `전쟁 재질(${P.mat}): 수련을 쌓고 경비대장이나 연방 기관을 통해 2단계를 배울 길을 찾아라.`;
  }
  if (P.matKind === 'unknown' && !P.revealed) {
    return '알 수 없음 판정: 심판관이 못 알아봤을 뿐이다. 집이나 학교에서 몸 바꾸기 수련(6 이상)으로 진짜 재질을 밝혀라.';
  }
  if (P.revealed || P.matKind === 'rare') {
    return `숨겨진 재질(${P.mat}): 진짜 힘을 찾았다. 수련을 이어 가고 경비대장에게 2단계를 물어보라.`;
  }
  if (P.matKind === 'sell') {
    return `거래 재질(${P.mat}): 농사·품일·장터 납품으로 밑천을 모아 2단계 수련을 노려보라.`;
  }
  return `생활 재질(${P.mat}): 밭일·품일·장터 거래로 집 살림을 꾸리고, 뜻이 있으면 2단계 배울 돈을 모아라.`;
}

/** 현재 세계 상태를 ① 지금 마을의 일 / ② 내 앞가림 / ③ 마을의 의문과 소문 3갈래로 동적 요약한다 */
export function objectiveSummary(rumorLines = recentRumorLines(2)): ObjectiveSummary {
  // ① 지금 마을의 일
  const crisisTxt = G.crisis
    ? `${crisisLabel(G.crisis.kind)}: ${G.crisis.reason}`
    : '진행 중인 큰 공급 위기는 없다.';
  const shortageTxt = formatShortageSummary(4);
  const shortageLine = shortageTxt ? `품귀·급구: ${shortageTxt}` : '품귀·급구 품목 없이 장터 시세가 고르다.';
  const { hungry, noStone } = neighborDistressCounts();
  const neighborLine =
    hungry > 0 || noStone > 0
      ? `이웃 가구: 굶는 집 ${hungry}가구 · 보온석 부족 ${noStone}가구`
      : '이웃 가구: 굶거나 보온석이 모자란 집은 아직 없다.';
  const village = [crisisTxt, shortageLine, neighborLine].join('\n');

  // ② 내 앞가림
  const sit = personalSituationLine();
  const homeMeals = P.home ? pantryMealsOf(P.home) : 0;
  const homeNeed = P.home ? dailyMealsOf(P.home) : 0;
  const bagFoods = P.inv.filter((s) => s.n > 0 && foodInfoOf(s.id)).reduce((sum, s) => sum + s.n, 0);
  const foodPart =
    homeNeed > 0
      ? `집 식량 ${homeMeals}끼(약 ${Math.floor((homeMeals / homeNeed) * 10) / 10}일분)${P.home.hunger > 0 ? ` · ${P.home.hunger}일째 끼니 부족` : ''}`
      : `곳간 ${homeMeals}끼 · 가방 먹을 것 ${bagFoods}개`;
  const notePart = P.notes?.length ? ` · 수첩 ${P.notes.length}줄` : '';
  const statusLine = `소지금 ${G.money}닢 · 배부름 ${Math.ceil(P.full)}(${fullBand()}) · ${foodPart}${notePart}`;
  const personal = `${sit}\n${statusLine}`;

  // ③ 마을의 의문과 소문
  const mo = mysteryObjective();
  let mysteryLine: string;
  if (G.mysteryEnd) {
    const endDesc = MYSTERY_END_LABELS[G.mysteryEnd] ?? '사건이 마무리되었다';
    const extra = G.mystery?.foreignPlotClue ? ' · [배후 추적: 이웃 주 밀정 단서 확보]' : '';
    mysteryLine = `${pillarH.name}: ${endDesc}${G.clues.includes('erased') ? ' (중앙주가 병사로 지웠다)' : ''}${extra}`;
  } else if (mo) {
    mysteryLine = `${pillarH.name} 사건(${mo})`;
  } else {
    mysteryLine = `${pillarH.name}: 0단계 — ${pillarH.name} 문 앞을 지나가거나 경비대장에게 말을 걸어 보라.`;
  }
  const latestChronicle = recentChronicleLines(1);
  const chronicleLine = latestChronicle.length
    ? `최근 연대기: ${latestChronicle[0]}`
    : '최근 연대기: 아직 크게 기록된 사건이 없다.';
  const rumorLine = rumorLines.length
    ? `여관·마을 소문: ${rumorLines.map((l) => `“${l}”`).join(' / ')}`
    : '여관·마을 소문: 아직 떠도는 소문이 없다.';
  const mystery = [mysteryLine, chronicleLine, rumorLine].join('\n');

  const text = `① [지금 마을의 일]\n${village}\n\n② [내 앞가림]\n${personal}\n\n③ [마을의 의문과 소문]\n${mystery}`;
  return { village, personal, mystery, text };
}

/** 미니맵 아래 [목표] 버튼 클릭 시 3갈래 동적 요약을 대화창으로 차례로 보여 준다 */
export function openObjectiveDialog() {
  if (!objective()) return;
  const heard = recentRumors(2);
  const s = objectiveSummary(heard.map((r) => r.text));
  say('① 지금 마을의 일', s.village);
  say('② 내 앞가림', s.personal);
  say('③ 마을의 의문과 소문', s.mystery, () => {
    for (const r of heard) notePlayerHeard(r);
  });
}
