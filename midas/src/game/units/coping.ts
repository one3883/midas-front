// 트라우마를 버티는 법과 무너지는 모양 (드워프 포트리스·림월드식).
//
// 누구나 무너질 수 있다. 다만 어떻게 버티고 언제 터지는지는 성향이 정한다.
//
//   트라우마   분노형                 그 밖의 사람
//   50~74     날카로워짐·다툼         자기 버티는 법(틀어박힘·술·털어놓음·일에 몰두)
//   75~94     여관 난동               버티는 법이 심해짐. 난동은 낮은 확률로만. 슬픔·두려움이 크면 넋을 놓고 틀어박힘
//   95 이상    우발 뒤틀림             누구나 난동(60%)이나 뒤틀림(40%)
//
// 버티는 법대로 지낸 날은 트라우마가 조금 삭는다(copingReliefToday). 분노형은 난동으로만 삭는다.
//
// 확률은 Math.random이 아니라 hash01(사람, 날짜)로 정한다.
// 같은 날 같은 사람은 늘 같은 결과가 나와서, 저장했다 불러와도 결과가 바뀌지 않는다.
// 이 파일은 상태를 바꾸지 않는 판정만 한다. 화면·로그도 부르지 않는다.

import { hash01 } from '../core/random';
import { lot01 } from '../core/lot';
import type { GriefCause, Npc } from '../core/types';
import copingData from '../../../data/dialogue/coping.json';
import { fill, J } from '../core/korean';
import { dayOf } from '../core/time';
import { distressOf, dominantPain } from './thoughts';

/** 버티는 법 */
export type Coping = '분노' | '일에 몰두' | '술' | '틀어박힘' | '털어놓음';

/** 인물 기록에 보이는 설명 */
export const COPING_TEXT: Record<Coping, string> = {
  분노: '괴로우면 화로 터뜨린다',
  '일에 몰두': '괴로우면 일에 파묻힌다',
  술: '괴로우면 여관에서 술로 달랜다',
  틀어박힘: '괴로우면 집에 틀어박힌다',
  털어놓음: '괴로우면 누군가에게 털어놓는다',
};

/**
 * 이 사람의 버티는 법. 성향에서 바로 계산하므로 저장하지 않는다.
 * 여러 조건에 맞으면 위에서부터 처음 맞는 것을 쓴다. 아무것에도 맞지 않으면 털어놓음.
 */
export function copingOf(n: Npc): Coping {
  const t = n.tr;
  if (t.인정 < 35 && t.자기보호 < 40) return '분노';
  if (t.야망 >= 65) return '일에 몰두';
  if (t.사교성 >= 60 || (t.자기보호 < 40 && t.의리 < 40)) return '술'; // 뒤쪽은 방탕형(leisure.ts isRecklessTavernGoer)과 같은 조건
  if (t.사교성 < 40 && t.자기보호 >= 50) return '틀어박힘';
  return '털어놓음';
}

/** 트라우마 구간: 0 (50 미만) · 1 (50~74) · 2 (75~94) · 3 (95 이상) */
export function traumaBand(n: Npc): 0 | 1 | 2 | 3 {
  const v = n.trauma ?? 0;
  return v >= 95 ? 3 : v >= 75 ? 2 : v >= 50 ? 1 : 0;
}

/** 마음이 얼마나 버티고 있나를 짧은 말로 (인물 기록, 게시판의 파티 모집) */
export const mindWord = (v = 0) => (v >= 95 ? '무너지기 직전' : v >= 75 ? '격분 임계' : v >= 50 ? '버티는 중' : v >= 40 ? '불안 누적' : '안정');

/** 틀어박힘이 적용되지 않는 사람 (일과가 따로 정해진 사람) */
function exemptFromWithdraw(n: Npc): boolean {
  return n.job === '현자' || !!n.outsider || !!n.home.visitor;
}

/**
 * 오늘 집에 틀어박혀 일을 안 나가는지.
 * 50~74는 날마다 반반(hash01), 75 이상은 하루 종일.
 */
export function withdrawnToday(n: Npc, d: number): boolean {
  if (exemptFromWithdraw(n)) return false;
  // 버티는 법과 상관없이, 깊이 다친 사람이 요즘 슬픔·두려움에 잠겨 있으면 넋을 놓고 집에 틀어박힌다 (다음 단계 7)
  if (copingOf(n) !== '틀어박힘') return dazedToday(n, d);
  const band = traumaBand(n);
  if (band >= 2) return true;
  if (band === 1) return lot01(n.id, d, 31) < 0.5;
  return false;
}

/** 슬픔·두려움으로 무너지는 사람: 난동 대신 넋을 놓고 틀어박힌다 (다음 단계 7 무너짐 갈래) */
export function dazedToday(n: Npc, d: number): boolean {
  if (traumaBand(n) < 2 || copingOf(n) === '분노') return false;
  if (distressOf(n.thoughts, d) < BREAK_DISTRESS) return false;
  const pain = dominantPain(n.thoughts, d);
  return pain === 'sorrow' || pain === 'fear';
}

/** 버티는 법대로 하루를 보내면 이만큼 삭는다 (림월드의 '한바탕 쏟아낸 뒤 개운함'처럼) */
export const COPING_RELIEF = 8;

/**
 * 오늘 버티는 법대로 지냈다면 21시에 트라우마가 조금 삭는다 (tradeEconomy.ts stepCopingRelief).
 * 버티는 법은 대가가 있다: 틀어박히면 품삯을 잃고, 일에 파묻히면 식구가 서운해하고, 술은 돈이 든다.
 * 술은 여관에서 잔을 들 때 바로 삭는다(stepTavernVisit). 분노는 난동으로 터뜨릴 때(-18)만 삭는다.
 * 이 밸브가 없으면 겨울 보온석 체납(+10/일) 같은 압박에 아무도 버티지 못하고 줄줄이 뒤틀린다.
 */
export function copingReliefToday(n: Npc, d: number): number {
  if (traumaBand(n) < 1) return 0;
  // 넋을 놓고 틀어박힌 날도 틀어박힘형처럼 조금 삭는다. 삭지 않으면 집에 갇힌 채 95를 넘어 터지거나 뒤틀렸다 (다음 단계 7, 12시드 60일 비교)
  if (copingOf(n) !== '틀어박힘' && dazedToday(n, d)) return COPING_RELIEF;
  switch (copingOf(n)) {
    case '틀어박힘':
      return withdrawnToday(n, d) || n.key === 'withdraw' ? COPING_RELIEF : 0;
    case '일에 몰두':
      return n.otDay === d ? COPING_RELIEF : 0;
    case '털어놓음': {
      // 오늘 친구(친밀 25 이상)와 이야기를 나눴다 (lifeStories.ts stepNpcSocial이 lastDay를 남긴다)
      const rels = n.life?.rels;
      const talked = !!rels && Object.values(rels).some((r) => r.targetId >= 0 && r.score >= 25 && r.lastDay === d);
      return talked ? COPING_RELIEF : 0;
    }
    default:
      return 0;
  }
}

/** 무너지려면 짧은 층 괴로움이 이만큼은 있어야 한다 */
export const BREAK_DISTRESS = 20;
/** 21시: 짧은 층이 이 이상이면 트라우마가 쌓이고, 이 미만이면 삭는다 */
export const DISTRESS_HIGH = 40;
export const DISTRESS_QUIET = 10;
export const DISTRESS_RISE = 3;
export const QUIET_RELIEF = 2;
/** 요즘 괴로운 일(짧은 층)만으로는 트라우마가 여기까지만 오른다. 95 이상(누구나 터짐)은 실제 사건(addTrauma)으로만 닿는다 (다음 단계 7) */
export const DRIFT_CEIL = 90;

/**
 * 21시: 짧은 층이 긴 층을 움직이는 양 (감정 넓히기 2차). 괴로운 일이 겹친 날은 쌓이고, 큰 일 없이 지낸 날은 삭는다.
 * 상태를 바꾸지 않고 양만 돌려준다 (village/tradeEconomy.ts stepCopingRelief가 addTrauma로 적용)
 */
export function distressDrift(n: Npc, d: number): number {
  const short = distressOf(n.thoughts, d);
  if (short >= DISTRESS_HIGH) return Math.max(0, Math.min(DISTRESS_RISE, DRIFT_CEIL - (n.trauma ?? 0)));
  if (short < DISTRESS_QUIET && (n.trauma ?? 0) > 0) return -QUIET_RELIEF;
  return 0;
}

/** 무너지는 모양 */
export type Breakdown = 'none' | 'tantrum' | 'twist';

/**
 * 오늘 이 사람이 무너지는지, 무너지면 난동인지 뒤틀림인지.
 * 여관에 갔을 때(tradeEconomy.ts stepTavernVisit)와, 여관에 안 간 날 21시 집에서(stepHomeBreakdowns) 본다.
 */
export function breakdownOf(n: Npc, d: number): Breakdown {
  const band = traumaBand(n);
  if (band < 2) return 'none';
  // 긴 층(트라우마)만 높고 요즘 괴로운 일(짧은 층)이 없으면 무너지지 않는다 (감정 넓히기 2차, units/thoughts.ts distressOf)
  if (distressOf(n.thoughts, d) < BREAK_DISTRESS) return 'none';
  // 슬픔·두려움으로 무너진 사람은 75~94에서는 난동 대신 틀어박힌다(dazedToday). 95 이상은 누구나 터진다
  if (traumaBand(n) === 2 && dazedToday(n, d)) return 'none';
  const roll = lot01(n.id, d, 41);
  // 심판 전(재질 '아직 모름')에는 몸을 바꿀 수 없으므로 뒤틀리지 않는다. 무너지면 난동으로 터진다 (세계관 핵심 규칙 3·18)
  if (n.mat.startsWith('아직')) return band === 3 || copingOf(n) === '분노' || roll < 0.06 ? 'tantrum' : 'none';
  if (copingOf(n) === '분노') {
    if (band === 3) return roll < 0.5 ? 'twist' : 'tantrum';
    if ((n.trauma ?? 0) >= 85) return roll < 0.2 ? 'twist' : 'tantrum';
    return 'tantrum';
  }
  if (band === 3) return roll < 0.2 ? 'twist' : 'tantrum';
  return roll < 0.06 ? 'tantrum' : 'none';
}

/** 가장 크게 아픈 일을 그 사람 입으로 (대사·인물 기록용) */
export function griefText(n: Npc): string | null {
  const g = n.grief;
  if (!g) return null;
  const lines = COPING.grief[g.cause];
  if (!lines?.length) return null;
  // 같은 날에는 같은 말을 한다 (대사와 인물 기록이 어긋나지 않게). 날이 바뀌면 다른 줄을 고른다
  const pick = lines[Math.floor(hash01(n.id, g.day, dayOf()) * lines.length)];
  return fill(pick, { who: g.name ?? '' });
}

/** 트라우마 대사 (data/dialogue/coping.json). 대화(dialogue.ts copingLine)와 위로(village/comfort.ts)도 쓴다 */
export const COPING = copingData as unknown as {
  talk: Record<Coping | '틀어박힘_집안', string[]>;
  grief: Record<GriefCause, string[]>;
  comfort: {
    listen: { matched: string[]; plain: string[]; worse: string[] };
    food: { matched: string[]; plain: string[] };
    drink: { matched: string[]; plain: string[] };
    work: { matched: string[]; plain: string[] };
  };
};

/** 인물 기록에 쓰는 짧은 원인 */
export function griefLabel(n: Npc): string | null {
  const g = n.grief;
  if (!g) return null;
  const who = g.name ?? '';
  const labels: Record<GriefCause, string> = {
    death: `식구 ${who}의 죽음`,
    friendDeath: `가까운 ${who}의 죽음`,
    corpse: '버려진 시신을 봄',
    tavern: `${who}의 여관 탕진`,
    hunger: '굶주림',
    cold: '보온석 없는 겨울밤',
    brawl: `${who}의 여관 난동`,
    twisted: `식구 ${who}의 뒤틀림`,
    twistSeen: `${J(who, '이', '가')} 뒤틀리는 것을 봄`,
  };
  return labels[g.cause];
}
