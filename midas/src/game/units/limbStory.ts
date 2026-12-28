// 잃은 팔다리의 까닭 (드워프 포트리스의 상처 기록처럼).
// 잃는 순간에 자료(언제·어디서·누구와·무슨 공격)만 몸에 적어 두고, 문장은 볼 때 조합한다.
// 판정을 바꾸지 않고 난수도 쓰지 않는다. 기록이 없는 옛 저장은 모른다고 적는다.

import { J } from '../core/korean';
import { dayLabel, dayOf, hourOf } from '../core/time';
import type { Body, Foe, LimbLoss, LimbName, PartName } from '../core/types';
import { district, insideTownWalls, OUTDOOR_H } from '../map/map';
import { lostParts } from './body';

const ZONES = ['바이킹 영지', '요정의 심연', '가을빛 구릉', '고대 단풍 숲'];

/** 싸운 곳의 이름. 실내와 굴은 이름을 적지 않는다 */
function placeWord(x: number, y: number): string | undefined {
  if (y >= OUTDOOR_H) return undefined;
  if (insideTownWalls(x, y)) return '성 안';
  return ZONES.find((z) => {
    const d = district(z);
    return d && x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h;
  }) ?? '성 밖 길';
}

/** 적을 부르는 말: 뒤틀린 자는 재질이나 옛 이름까지 적는다 */
export const foeWord = (f: Foe) =>
  f.kind !== 'tw' ? f.name : f.origin ? `뒤틀린 ${f.origin}` : f.mat && !f.nameless ? `${J(f.mat, '으로', '로')} 뒤틀린 자` : f.name;

/** 팔다리를 잃은 까닭을 몸에 적는다. 머리·몸통은 적지 않는다 */
export function noteLimbLoss(body: Body, part: PartName, why: Omit<LimbLoss, 'day' | 'hour'>) {
  if (part === '머리' || part === '몸통') return;
  (body.lostBy ??= {})[part] = { day: dayOf(), hour: Math.floor(hourOf()), ...why };
}

/** 싸우다 잃었다. foe = 지도의 적이거나 사람 이름, blow = 공격 이름 (없으면 적의 종류로 짐작한다) */
export function noteFightLoss(body: Body, part: PartName, at: { x: number; y: number }, foe: Foe | string, blow?: string) {
  const f = typeof foe === 'string' ? null : foe;
  noteLimbLoss(body, part, { how: 'fight', where: placeWord(at.x, at.y), foe: f ? foeWord(f) : foe as string, kind: f?.kind, mat: f?.mat, twisted: f?.twistedPart, blow });
}

/** 종류마다 기본 공격 (지도 위 싸움에는 공격 이름이 없다) */
const KIND_BLOW: Partial<Record<Foe['kind'], string>> = {
  bear: '앞발 후려치기', moose: '뿔 들이받기', beast: '들이받기', squirrel: '할퀴기', bandit: '베기', wandbandit: '베기', tentacle: '다리 후려치기', kraken: '휘감아 조이기', dolphin: '들이받기', tw: '후려치기',
};

/** 뒤틀린 부위마다 [무엇에 어떻게, 끝말] */
const TWISTED_BLOW: Record<string, readonly [string, string]> = {
  팔: ['부풀어 오른 {mat} 팔에 맞아', '으스러졌다'],
  등: ['등에서 뻗어 나온 {mat} 줄기에 휘감겨', '뜯겨 나갔다'],
  다리: ['{mat} 다리에 짓밟혀', '뭉개졌다'],
  머리: ['{mat} 머리에 들이받혀', '으스러졌다'],
  갈비: ['바깥으로 뻗은 {mat} 갈비뼈에 꿰여', '찢겨 나갔다'],
};

/** 공격 이름 → [무엇에 어떻게, 끝말]. 위에서부터 처음 맞는 것 */
const BLOWS: readonly (readonly [RegExp, string, string])[] = [
  [/갑옷 조각/, '날아온 갑옷 조각에 맞아', '끊어졌다'],
  [/물어뜯기|물기/, '이빨에 물려', '뜯겨 나갔다'],
  [/할퀴기/, '발톱에 할퀴여', '찢겨 나갔다'],
  [/앞발/, '앞발에 맞아', '찢겨 나갔다'],
  [/뿔/, '뿔에 받혀', '으스러졌다'],
  [/들이받기/, '들이받혀', '으스러졌다'],
  [/휘감아/, '감긴 채 조여져', '뜯겨 나갔다'],
  [/번개/, '번개에 맞아', '타서 떨어져 나갔다'],
  [/활/, '화살에 꿰뚫려', '떨어져 나갔다'],
  [/돌/, '날아온 돌에 맞아', '으스러졌다'],
  [/방패/, '방패에 찍혀', '으스러졌다'],
  [/창/, '창에 찔려', '떨어져 나갔다'],
  [/찌르기|단검/, '단검에 찔려', '떨어져 나갔다'],
  [/칼날 팔/, '칼날로 변한 팔에 베여', '잘려 나갔다'],
  [/베기|엑스칼리버/, '칼에 베여', '잘려 나갔다'],
  [/주먹/, '주먹에 맞아', '부서졌다'],
  [/팔/, '팔에 얻어맞아', '으스러졌다'],
  [/내려찍기|내리치기/, '내려찍는 일격에', '으스러졌다'],
  [/후려치기/, '후려치는 일격에', '으스러졌다'],
];

function blowWords(l: LimbLoss): readonly [string, string] {
  const n = l.blow ?? KIND_BLOW[l.kind ?? 'tw'] ?? '물어뜯기';
  const own = l.kind === 'tw' && n === '후려치기' && l.mat ? TWISTED_BLOW[l.twisted ?? ''] : undefined;
  if (own) return [own[0].replace('{mat}', l.mat!), own[1]];
  const hit = BLOWS.find(([re]) => re.test(n));
  return hit ? [hit[1], hit[2]] : [`‘${n}’에 당해`, '떨어져 나갔다'];
}

const timeWord = (h: number) => (h < 6 ? '새벽' : h < 11 ? '아침' : h < 17 ? '낮' : h < 20 ? '저녁' : '밤');

/** "가을 3일 밤 가을빛 구릉에서 소금으로 뒤틀린 자와 싸우다가 소금 다리에 짓밟혀 왼팔이 뭉개졌다." */
export function lossLine(part: LimbName, l: LimbLoss): string {
  const when = `${dayLabel(l.day)} ${timeWord(l.hour)}`, it = J(part, '이', '가'), what = J(part, '을', '를');
  switch (l.how) {
    case 'fight': {
      const [by, end] = blowWords(l);
      return `${when}${l.where ? ` ${l.where}에서` : ''} ${J(l.foe ?? '누군가', '과', '와')} 싸우다가 ${by} ${it} ${end}.`;
    }
    case 'bleed': return `${when}${l.where ? ` ${l.where}에서` : ''} 싸우다 입은 상처의 피가 멎지 않아 ${what} 잃었다.`;
    case 'freed': return `[임시] ${when} 계약에서 풀려나려고 ${what} 스스로 버렸다.`;
    case 'hungrySale': return `${when} 식구를 먹이려고 ${l.mat ? `${J(l.mat, '으로', '로')} 굳힌 ` : ''}${what} 잘라 팔았다.`;
    case 'sale': return `${when} ${l.mat ? `${J(l.mat, '으로', '로')} 굳은 ` : ''}${what} 잘라 팔았다.`;
    case 'given': return `${when} ${l.foe ?? '누군가'}의 부탁으로 ${what} 떼어 건넸다.`;
    case 'punished': return `${when} ${l.foe ?? '누군가'}에게 벌로 ${what} 잘렸다.`;
    case 'hunt': return `${when} 사냥하다가 ${what} 잃었다.`;
  }
}

/** 지금 잃은 팔다리마다 한 줄. arrived = 마을에 올 때부터 없던 부위 */
export function limbLossLines(body: Body, arrived: readonly PartName[] = []): string[] {
  return lostParts(body).filter((p): p is LimbName => p !== '머리' && p !== '몸통').map((p) => {
    const l = body.lostBy?.[p];
    return l ? lossLine(p, l) : arrived.includes(p) ? `${J(p, '은', '는')} 마을에 오기 전부터 없었다.` : `${J(p, '을', '를')} 어쩌다 잃었는지는 남은 기록이 없다.`;
  });
}

/** 사람이 아닌 것과 싸우다 잃었나 (연대기에서 엉뚱한 다툼을 원인으로 잇지 않으려고 본다) */
export const lostToFoe = (l?: LimbLoss) => l?.how === 'fight' && l.kind !== undefined;
