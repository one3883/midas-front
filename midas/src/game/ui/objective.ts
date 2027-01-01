import { CB } from '../combat/combat';
import { outingObjective } from '../combat/outing';
import { J } from '../core/korean';
import { G } from '../core/state';
import { JDAY, SEASONS, dayOf } from '../core/time';
import { FALLEN_HOUSE } from '../rules/shownNames';
import { artisanShortages } from '../player/gathering';
import { ARM_LOW_FULL } from '../player/limbLoss';
import { fullBand } from '../player/hunger';
import { P, pMonster } from '../player/player';
import { debtCreditor } from '../player/debt';
import { cropGoalEntry } from '../prologue/cropGoal';
import { firstArmEntry } from '../prologue/firstArm';
import { firstStepsEntry } from '../prologue/firstSteps';
import { tutorialEntry } from '../prologue/tutorial';
import { ch3CardTutActive } from '../prologue/ch3';
import { SCHOLAR_HOUSE, heistObjective, scholarObjective } from '../prologue/scholar';
import { currentOrder, filledSlots, restoreLines, restoreOpen } from '../prologue/restore';
import { MATERIAL_GROUP_NAME, type MaterialGroup } from '../rules/gathering';
import { dailyMealsOf, pantryMealsOf } from '../village/farmEconomy';
import { mysteryObjective } from '../village/mystery';
import { questObjective } from '../village/questBoard';
import { schoolObjective } from '../village/knightSchool';
import { foodInfoOf } from '../village/storage';

export interface JournalGoal {
  id: string;
  title: string;
  next: string;
  detail?: string;
  /** 자세히 볼 때 줄마다 따로 보이는 목록 (클라라 되돌리기 네 칸 등) */
  lines?: string[];
  urgent?: boolean;
}

const MYSTERY_END_LABELS: Record<string, string> = {
  told: '진범을 경비대장에게 고발해 초소에 구금했다',
  revenge: '범인을 경비대가 아닌 사람에게 알렸다',
  silent: '진범이 잿빛 하류로 도주하도록 눈감아 주었다',
  blackmail: '약점 거래로 이웃 주 밀정 배후 단서를 손에 넣었다',
  gone: '범인이 먼저 사라져 진실이 묻혔다',
};

const DELIVERY_STEPS: Record<MaterialGroup, string> = {
  tool: '성 밖 바위에서 철·구리·주석 광석을 캐 대장장이에게 판다.',
  forging: '동쪽 숲의 바위에서 석탄을 캐 대장장이에게 판다.',
  carpentry: '나무나 돌을 모아 목수에게 판다.',
  clinic: '성 밖에서 약초를 뜯어 의원에게 말을 걸고 [약초를 판다]를 고른다.',
  cloth: '성 밖에서 섬유를 모아 재봉사에게 판다.',
};

function materialAdvice(): string | undefined {
  if (P.registered || P.matKind === 'gold') return '등갑을 지켰다. 집에서 내림을 뿌리며 거둘 날과 2단계를 대비하라.';
  if (P.matKind === 'war') return '수련을 쌓고 철의 기사에게 2단계를 배워라.';
  if (P.matKind === 'unknown' && !P.revealed) return '집이나 학교에서 몸 바꾸기 수련을 6 이상 쌓아 진짜 재질을 밝혀라.';
  if (P.revealed || P.matKind === 'rare') return '수련을 이어 가고 철의 기사에게 2단계를 물어보라.';
  if (P.matKind === 'sell') return '농사·일·장터 납품으로 밑천을 모아 2단계 수련을 노려보라.';
  if (P.mat) return '밭일과 장터 거래로 집에 내림을 뿌리고 2단계를 배울 돈을 모아라.';
}

/** 화면 5장부터 본편까지 이어지는 하나의 큰 목표: 오른팔의 친구를 사람으로 되돌린다 (docs/clara-restore.md) */
const restoreTitle = (name: string) => `${J(name, '을', '를')} 사람으로 되돌리기`;
const seekWay = (name: string) => `오른팔의 ${J(name, '을', '를')} 먹이며 사람으로 되돌릴 길을 찾는다`;

function mainGoal(): JournalGoal {
  let title: string;
  let next: string;
  let detail: string | undefined;
  let lines: string[] | undefined;
  if (P.gone) {
    title = '마을 지켜보기';
    next = '세계가 어떻게 흘러가는지 지켜본다';
  } else if (P.nameless) {
    title = '오늘을 버티기';
    next = P.feeder ? `${J(P.feeder.name, '이', '가')} 가져다주는 먹이로 오늘을 버텨라` : '무리 곁에서 오늘을 버텨라';
  } else if (P.pilgrim && pMonster()) {
    title = '모습을 숨기기';
    next = '아무에게도 들키지 마라. 모습을 바꿔 사람 틈에 섞여라';
  } else if (P.story === 'ch1') {
    title = '맞은편 군대 물리치기';
    next = '노란 장군으로 맞은편 군대를 쓸어버려라';
  } else if (P.story === 'ch2') {
    title = '친구 구하기';
    next = '사내들에게서 친구를 떼어내라';
  } else if (P.story === 'ch3') {
    if (ch3CardTutActive()) {
      title = '반 친구 인물 카드 보기';
      next = '교실 안 반 친구를 누른 뒤 왼쪽 위 [정보]를 누른다';
      detail = '바로 둘째 시간을 들으려면 철의 기사에게 말을 건다.';
    } else {
      title = '수업 이어 가기';
      next = '철의 기사(교실 앞)에게 말을 걸어 수업을 이어 가라';
    }
  } else if (P.story === 'ch4chase') {
    title = '담임 집으로 피하기';
    next = '철의 기사(담임)의 집으로 달아나라. 학교 앞 공터 바로 옆이다';
  } else if (P.story === 'ch6') {
    // 십자회 명령은 서브 목표로 간다 (sideGoals)
    const name = P.arm?.name ?? '친구';
    title = restoreTitle(name);
    next = scholarObjective() ?? seekWay(name);
  } else if (P.story === 'main' && restoreOpen()) {
    // 본편의 큰 목표: 오른팔의 친구를 사람으로 되돌린다 (prologue/restore.ts)
    const order = currentOrder();
    const name = P.arm?.name ?? '친구';
    title = restoreTitle(name);
    const late = G.restore?.late ? ` (밀린 계절 ${G.restore.late})` : '';
    next = G.restore?.done
      ? '재료는 다 모였다. 약이 다 자라기를 기다린다'
      : order
        ? `떠돌이 학자의 ${SEASONS[G.restore!.order]} 주문 ${filledSlots()}/${order.length}칸. 모으면 ${SCHOLAR_HOUSE}으로 가져간다. 계절이 끝날 때 다 모였는지 본다${late}`
        : `${SCHOLAR_HOUSE}에 가서 약 재료를 묻는다`;
    lines = restoreLines();
  } else if (P.story === 'main' && P.arm) {
    // 아직 계절 주문이 열리기 전: 프롤로그에서 못 마친 학자 이야기를 이어 간다
    title = restoreTitle(P.arm.name);
    next = scholarObjective() ?? seekWay(P.arm.name);
  } else if (P.story === 'main') {
    title = '엠버리에서 살아가기';
    next = '엠버리에서 살아남아라';
  } else if (P.story === 'ch4' && P.registered) {
    if (P.ch4RumorTut === 'active') {
      title = '기록창에서 소문 확인하기';
      next = '메뉴의 [기록]에서 [소문]을 눌러 방금 들은 소문을 본다';
    } else {
      title = '집으로 돌아가기';
      next = '저녁 7시, 집으로 돌아간다';
    }
  } else if (P.fugitive) {
    title = '엠버리에서 달아나기';
    next = '동쪽 강둑길 남쪽 끝까지 달아나라';
  } else {
    const day = dayOf();
    if (!P.mat && day <= JDAY) {
      title = '심판 받기';
      next = day < JDAY || G.mins - day * 1440 < 10 * 60 + 40
        ? '10시 40분까지 학교 앞에서 심판을 받아라'
        : '심판을 받는다';
    } else {
      title = '엠버리에서 살아가기';
      next = P.hiddenMat && !P.revealed ? '집이나 학교에서 수련해 진짜 재질을 찾아라'
        : P.mat && P.stage < 2 ? '2단계를 배울 길을 찾아라 (철의 기사에게 묻기)'
        : '엠버리에서 살아남아라';
      detail = materialAdvice();
    }
  }
  return { id: 'main', title, next, detail, lines };
}

function combatInstruction(): string {
  const goal = CB?.script?.goal;
  if (goal?.kind === 'survive') return `${goal.rounds}라운드를 버텨라 (지금 ${CB?.round}라운드)`;
  if (goal?.kind === 'reach') return '초록 칸(출구)까지 달아나라';
  return '살아남아라';
}

export function hungryArm() {
  if (G.dead || P.gone || P.nameless || (P.story !== 'ch6' && P.story !== 'main')) return null;
  return P.arm && P.full <= ARM_LOW_FULL ? P.arm : null;
}

function sideGoals(): JournalGoal[] {
  if (P.gone) return [];
  const goals: JournalGoal[] = [];
  if (CB) goals.push({ id: 'combat', title: '전투에서 살아남기', next: combatInstruction(), urgent: true });
  const outing = outingObjective();
  if (outing) goals.push({ id: 'outing', urgent: true, ...outing });
  const arm = hungryArm();
  if (arm) {
    goals.push({
      id: 'arm', title: '먹을 것 구하기', urgent: true,
      next: '배부름이 바닥나기 전에 오른팔과 나눌 끼니를 구한다',
      detail: '메뉴에서 [먹을 것]을 열고 먹을 음식을 고른다',
    });
  }
  if (P.nameless || (P.pilgrim && pMonster())) return goals;
  const townLife = P.story === 'free' || P.story === 'main' || P.story === 'ch6' || P.story === undefined;
  if (!townLife) return goals;
  const guide = tutorialEntry();
  if (guide) goals.push(guide);
  const firstArm = firstArmEntry();
  if (firstArm) goals.push(firstArm);
  const quest = questObjective();
  if (quest) goals.push({ id: 'quest', ...quest }); // 여관 게시판에서 맡은 의뢰
  const lessons = schoolObjective();
  if (lessons) goals.push({ id: 'school', ...lessons });
  if (!P.fugitive && (P.wantedLevel ?? 0) > 0) {
    goals.push({
      id: 'wanted', title: '지명수배 피하기', urgent: true,
      next: (P.wantedLevel ?? 0) >= 2 ? '동쪽 강둑길 너머로 달아나라' : '경비대의 눈을 피해 벌금을 마련하거나 자수하라',
    });
  }
  if (P.jailedUntil > G.mins) goals.push({ id: 'jail', title: '초소에서 밤 보내기', next: '초소에서 석방될 때까지 기다린다', urgent: true });
  if (P.hunger >= 1 || P.home.hunger >= 1) {
    goals.push({ id: 'hunger', title: '먹을 것 마련하기', next: '장터 상인에게 먹을 것을 구하거나 저녁에 집으로 돌아간다', urgent: true });
  }
  if (P.debt && P.debt.amount > 0) {
    const creditor = debtCreditor()?.name ?? '의수 장인';
    goals.push({
      id: 'debt',
      title: '의족 빚 갚기',
      next: `${creditor}에게 남은 ${P.debt.amount}닢을 갚는다`,
    });
  }
  const heist = heistObjective();
  if (heist) goals.push({ id: 'heist', title: '십자회의 첫 명령', next: heist });
  const crops = cropGoalEntry();
  if (crops) goals.push(crops);
  const steps = firstStepsEntry();
  if (steps) goals.push(steps);
  const mystery = mysteryObjective();
  if (mystery) goals.push({ id: 'mystery', title: `${FALLEN_HOUSE} 사건 조사하기`, next: mystery });
  const known = P.knownArtisanShortages;
  if (known) {
    for (const npc of G.npcs) {
      const heard = known[npc.id];
      if (!heard) continue;
      for (const { group } of artisanShortages(npc)) {
        if (!heard.includes(group)) continue;
        goals.push({
          id: `supply-${npc.id}-${group}`, title: `${MATERIAL_GROUP_NAME[group]} 납품하기`,
          next: DELIVERY_STEPS[group], detail: `${npc.name}에게 재료가 부족하다는 말을 들었다.`,
        });
      }
    }
  }
  return goals;
}

function personalStatus(): string[] {
  if (P.gone) return [];
  const homeMeals = pantryMealsOf(P.home);
  const homeNeed = dailyMealsOf(P.home);
  const bagFoods = P.inv.filter((s) => s.n > 0 && foodInfoOf(s.id)).reduce((sum, s) => sum + s.n, 0);
  const food = homeNeed > 0 ? `집 식량 ${homeMeals}끼 (${Math.floor((homeMeals / homeNeed) * 10) / 10}일분)` : `곳간 ${homeMeals}끼`;
  const material = P.mat && !(P.hiddenMat && !P.revealed) ? `재질 ${P.mat} · ` : '';
  const notes = P.notes?.length ? ` · 수첩 ${P.notes.length}줄` : '';
  const debt = P.debt && P.debt.amount > 0 ? ` · 빚 ${P.debt.amount}닢` : '';
  return [
    `${material}소지금 ${G.money}닢${debt} · 배부름 ${Math.ceil(P.full)}(${fullBand()})${notes}`,
    `${food} · 가방 먹을 것 ${bagFoods}개${P.home.hunger > 0 ? ` · ${P.home.hunger}일째 끼니 부족` : ''}`,
  ];
}

function knownNews(): string[] {
  const lines = G.chronicle.filter((e) => e.playerHeard).slice(-1).map((e) => e.text);
  lines.push(...G.rumorFeed.filter((r) => r.playerHeard).slice(-2).reverse().map((r) => r.t));
  if (G.mysteryEnd && (G.clues.includes('start') || G.mystery?.nearNoticed)) {
    lines.unshift(`${FALLEN_HOUSE}: ${MYSTERY_END_LABELS[G.mysteryEnd] ?? '사건이 마무리되었다'}`);
  }
  return lines;
}

export function objectiveJournal() {
  return { main: mainGoal(), side: sideGoals(), personal: personalStatus(), news: knownNews() };
}
