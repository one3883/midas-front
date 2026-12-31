// 장인 변환 충동(기분 이상) → 직업별 맞춤 전설 유물 제작 상태 머신.
//   - 대장장이(대장간 smithyH) → 엑스칼리버 (excalibur). 이제 저절로 생기지 않는다(2026-12-31 사용자 결정, MOOD_JOBS). 옛 저장의 성검은 그대로 쓴다
//   - 재봉사(직물점 tailorShopH) → 하늘을 나는 옷 (skyCloak)
//
// 4단계 흐름:
//   1) 매일 09:00 발동 판정 (야망 ≥ 65 또는 트라우마 ≥ 35, 10~14일 쿨다운)
//   2) 공방(대장간/직물점) 내부에 들어가 문을 지킨 채 사냥 전리품 + MIDAS 특수 재료(뒤틀린 자의 굳은 몸 또는 재질 조각) 요구 (48시간 제한)
//   3) 재료 납품 후 6시간 crafting 동안 공방 주변으로 재료 재질 고유 형광빛(glowers) 간헐 발산 → 완료 시 유물 탄생
//   4) 기한 내 실패 시 슬퍼하며 하던 일로 돌아간다 (2026-12-29. 옛 저장의 반쯤 뒤틀린 장인은 먹이·사흘 이슬로 아직 구할 수 있다)

import { noteLimbLoss } from '../units/limbStory';
import { J } from '../core/korean';
import { awareOf } from './awareness';
import { chance, hash01, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf } from '../core/time';
import type { ArtisanMood, Building, Foe, LimbName, Npc } from '../core/types';
import { B, smithyH, tailorShopH } from '../map/map';
import { countItem, removeItem } from '../player/inventory';
import { placeRelicQuietly } from '../player/relics';
import { P } from '../player/player';
import { isPrecious, plainMat } from '../rules/materials';
import { log } from '../ui/log';
import { MAT_COLOR, addTrauma, family } from '../units/people';
import { addBond } from '../units/relations';
import { rememberAlone } from '../units/thoughts';
import { addChronicle, chainOf, findPersonalCause } from './chronicle';
import { spareBody } from './relicTrade';
import { rumor } from './rumor';
import { OUTER_ZONES, outerZoneOfMat } from './outerZones';
import { ITEM_NAMES } from '../player/inventory';
import { receive } from '../player/pickup';

const MOOD_COOLDOWN_DAYS = 10;
const MOOD_FORCE_DAYS = 14;
const NEED_HOURS = 48;
const CRAFT_HOURS = 6;

const ARTISAN_JOBS = ['대장장이', '재봉사'] as const;

export function artisanOfMood(mood: ArtisanMood | null = G.artisanMood): Npc | undefined {
  return mood ? G.npcs.find((n) => n.id === mood.npcId) : undefined;
}

export function moodBuilding(mood: ArtisanMood | null = G.artisanMood): Building | undefined {
  return mood ? B[mood.buildingIdx] : undefined;
}

export function moodBlockedDoor(b: Building | undefined): Npc | undefined {
  if (!b || !G.artisanMood) return undefined;
  if (B.indexOf(b) !== G.artisanMood.buildingIdx) return undefined;
  return artisanOfMood(G.artisanMood);
}

/** 영감이 저절로 찾아오는 장인. 대장장이는 뺐다 (2026-12-31 사용자 결정) */
export const MOOD_JOBS: readonly string[] = ['재봉사'];

/** 09:00 장인 충동 발동 판정 */
export function stepArtisanMoodMorning(d: number) {
  if (G.artisanMood || d < 3) return;
  const elapsed = d - G.lastMoodDay;
  if (elapsed < MOOD_COOLDOWN_DAYS) return;

  const eligible = G.npcs.filter(
    (n) =>
      MOOD_JOBS.includes(n.job) &&
      !n.fugitive &&
      !n.leaving &&
      !n.leavingWest &&
      !(n.jailedUntil && G.mins < n.jailedUntil) &&
      !n.transforming &&
      n.body.몸통.hp > 6,
  );
  if (!eligible.length) return;

  const driven = eligible.filter((n) => n.tr.야망 >= 65 || (n.trauma ?? 0) >= 35);
  const pool = driven.length ? driven : elapsed >= MOOD_FORCE_DAYS ? eligible : [];
  if (!pool.length) return;
  if (elapsed < MOOD_FORCE_DAYS && !chance(0.4)) return;

  const chosen = rpick(pool);
  startArtisanMood(chosen, d);
}

/** 특정 장인에게 즉시 충동 사건을 시작한다 (테스트 및 아침 발동 공용) */
export function startArtisanMood(
  artisan: Npc,
  d = dayOf(),
  forceSpecial?: 'knot' | 'matPart',
): ArtisanMood {
  const isSmith = artisan.job === '대장장이';
  const workB = isSmith ? smithyH : tailorShopH;
  const relicId = isSmith ? 'excalibur' : 'skyCloak';
  const relicName = isSmith ? `${artisan.name}의 엑스칼리버` : `${artisan.name}의 하늘을 나는 옷`;
  const trophyId: 'meat' | 'hide' = isSmith ? 'hide' : chance(0.5) ? 'hide' : 'meat';

  const donors = G.npcs.filter(
    (o) => o !== artisan && o.job !== '학생' && !o.outsider && o.mat && !o.mat.startsWith('아직'),
  );
  const specialType: 'knot' | 'matPart' = forceSpecial ?? (donors.length && chance(0.55) ? 'matPart' : 'knot');
  const specialMat = specialType === 'matPart' && donors.length ? rpick(donors).mat : artisan.mat;
  // 가죽·고기 대신 받아 주는 바깥 지대 재료: 대장장이는 쇠·돌·비늘, 재봉사는 진·비늘 쪽을 떠올린다 (해시라 사건 난수를 건드리지 않는다)
  const rarePool = OUTER_ZONES.filter((z) => (isSmith ? z.mat !== 'mapleResin' : z.mat !== 'fortIron'));
  const rareId = rarePool[Math.floor(hash01(d, artisan.id, 5) * rarePool.length)].mat;

  const mood: ArtisanMood = {
    npcId: artisan.id,
    job: artisan.job as '대장장이' | '재봉사',
    buildingIdx: B.indexOf(workB),
    phase: 'need',
    relicId,
    relicName,
    trophyId,
    trophyQty: 2,
    specialType,
    specialMat,
    trophyDone: false,
    specialDone: false,
    rareId,
    deadline: G.mins + NEED_HOURS * 60,
  };
  G.artisanMood = mood;
  G.lastMoodDay = d;
  artisan.path = [];
  artisan.key = 'mood';
  artisan.label = `${relicId === 'excalibur' ? '성검' : '비상의 옷'} 구상에 사로잡혀 작업장을 지킨다`;

  const reqText = `${trophyId === 'hide' ? '가죽 2장' : '고기 2덩이'}(또는 ${outerZoneOfMat(rareId)?.zone ?? '바깥'}의 ${ITEM_NAMES[rareId] ?? rareId} 1개)과 ${specialType === 'knot' ? '굳은 몸 1구' : `${specialMat} 재질 조각`}`;
  if (artisan.home === P.home || awareOf(...workB.door, 'sight')) {
    log(`${workB.name} 안으로 ${J(artisan.name, '이', '가')} 틀어박혔다. 영감에 사로잡혀 ${reqText}을(를) 찾고 있다.`);
  }
  rumor(`${artisan.name}이(가) ${workB.name}에 틀어박혀 아무도 못 들어오게 한대. ${reqText}만 구해 오면 전설을 빚겠대.`);
  return mood;
}

/** 플레이어가 장인에게 요구 재료를 건넨다 */
export function submitMoodMaterials(artisan: Npc): { submitted: string[]; startedCrafting: boolean } {
  const mood = G.artisanMood;
  if (!mood || mood.npcId !== artisan.id || mood.phase !== 'need') {
    return { submitted: [], startedCrafting: false };
  }
  const submitted: string[] = [];

  if (!mood.trophyDone) {
    const label = mood.trophyId === 'hide' ? '가죽' : '고기';
    if (countItem(P.inv, mood.trophyId) >= mood.trophyQty && removeItem(P.inv, mood.trophyId, mood.trophyQty)) {
      mood.trophyDone = true;
      submitted.push(`${label} ${mood.trophyQty}${mood.trophyId === 'hide' ? '장' : '덩이'}`);
    } else if (mood.rareId && countItem(P.inv, mood.rareId) > 0 && removeItem(P.inv, mood.rareId, 1)) {
      mood.trophyDone = true;
      submitted.push(`${ITEM_NAMES[mood.rareId] ?? mood.rareId} 1개`);
    }
  }

  if (!mood.specialDone) {
    const body = mood.specialType === 'knot' && !G.pknots ? spareBody() : undefined;
    if (mood.specialType === 'knot' && (G.pknots > 0 || body)) {
      // 예전에 모아 둔 핵이 있으면 그것부터 쓴다
      if (body) body.use();
      else G.pknots -= 1;
      mood.specialDone = true;
      submitted.push(body ? body.name : '뒤틀림 핵 1개');
    } else if (mood.specialType === 'matPart') {
      const idx = (P.matParts ?? []).indexOf(mood.specialMat);
      if (idx >= 0) {
        P.matParts!.splice(idx, 1);
        removeItem(P.inv, 'matPart', 1);
        mood.specialDone = true;
        submitted.push(`${mood.specialMat} 재질 조각`);
      }
    }
  }

  if (submitted.length) {
    addBond(artisan, 12);
    log(`${J(artisan.name, '에게', '에게')} ${J(submitted.join(', '), '을', '를')} 공방 문 너머로 건넸다.`);
  }

  if (startCraftingIfReady(mood, artisan)) return { submitted, startedCrafting: true };
  return { submitted, startedCrafting: false };
}

/** 두 재료가 다 모였으면 제작을 시작한다 */
function startCraftingIfReady(mood: ArtisanMood, artisan: Npc): boolean {
  if (mood.trophyDone && mood.specialDone) {
    mood.phase = 'crafting';
    mood.craftUntil = G.mins + CRAFT_HOURS * 60;
    artisan.label = `${mood.relicName} 제작에 몰두하고 있다`;
    log(`${J(artisan.name, '이', '가')} 재료를 받아 들자 공방 화덕과 작업대에서 영롱한 빛이 새어 나오기 시작한다! (6시간 소요)`);
    rumor(`${moodBuilding(mood)?.name ?? '공방'} 창문에서 ${mood.specialMat} 빛깔 광채가 새어 나온대.`);
    return true;
  }
  return false;
}

/**
 * 원정대가 장인이 떠올린 바깥 지대 재료를 가져왔을 때 (village/expedition.ts).
 * 가죽·고기 몫을 채웠으면 true
 */
export function deliverRareToMood(mat: string, from: string): boolean {
  const mood = G.artisanMood;
  const artisan = artisanOfMood(mood);
  if (!mood || !artisan || mood.phase !== 'need' || mood.trophyDone || mood.rareId !== mat) return false;
  mood.trophyDone = true;
  log(`${from} ${J(artisan.name, '에게', '에게')} ${ITEM_NAMES[mat] ?? mat}를 공방 문 너머로 건넸다.`);
  startCraftingIfReady(mood, artisan);
  return true;
}

const LIMB_NAMES: LimbName[] = ['왼팔', '오른팔', '왼다리', '오른다리'];

/** 아직 온전해 떼어 낼 수 있는 팔다리 목록 */
export function intactLimbsOf(n: Npc): LimbName[] {
  return LIMB_NAMES.filter((l) => n.body[l].hp > 0 && !n.body.trans?.[l]); // 강꾼 돌손은 일하는 손이라 내주지 않는다
}

/** 재질 희귀도에 따른 팔다리/파편 매입가 (금·귀금속·특수 재질 600닢, 화강암 등 일반 재질 300닢) */
export function matPartPrice(mat: string): number {
  return isPrecious(mat) || ['강철', '제트점토', '심판관도 몰랐다는 무언가'].includes(plainMat(mat)) ? 600 : 300;
}

/** 주민에게서 무작위 팔다리 1곳을 떼어 변환 재질 조각을 돈(300/600닢)이나 인연으로 받아낸다 */
export function takeMatPartFromNpc(donor: Npc, paySilver: number): LimbName | null {
  const limbs = intactLimbsOf(donor);
  if (!limbs.length) return null;
  if (paySilver > 0) {
    if (G.money < paySilver) return null;
    G.money -= paySilver;
    donor.home.money += paySilver;
    donor.home.dailyEarned = (donor.home.dailyEarned ?? 0) + paySilver;
  } else {
    addBond(donor, -12);
  }
  const severed = rpick(limbs);
  donor.body[severed].hp = 0;
  noteLimbLoss(donor.body, severed, { how: 'given', foe: P.name });
  P.matParts ??= [];
  P.matParts.push(donor.mat);
  receive('matPart', 1);
  addTrauma(donor, paySilver > 0 ? 15 : 10);
  if (donor.life) {
    donor.life.events.push({
      day: dayOf(),
      text: `${P.name}의 부탁으로 ${J(severed, '을', '를')} 떼어 내어 ${donor.mat} 조각을 건넸다.`,
      tag: 'moodPart',
    });
  }
  log(`${J(donor.name, '이', '가')} 굳힌 ${severed}(${donor.mat})을 떼어 건넸다.${paySilver > 0 ? ` (-${paySilver}닢)` : ' (인연으로 수락)'}`);
  rumor(`${J(donor.name, '이', '가')} ${J(P.name, '에게', '에게')} 자기 ${J(severed, '을', '를')} 떼어 줬대…`);
  return severed;
}

/** 매 세계 턴마다 공방 형광 연출 · 제작 완료 · 기한 초과 폭주를 확인한다 */
export function stepArtisanMoodTick() {
  const mood = G.artisanMood;
  if (!mood) return;
  const artisan = artisanOfMood(mood);
  if (!artisan) {
    G.artisanMood = null;
    return;
  }

  if (mood.phase === 'crafting') {
    if (G.tick % 4 === 0) {
      const col = MAT_COLOR[plainMat(mood.specialMat)] || MAT_COLOR[plainMat(artisan.mat)] || [235, 215, 130];
      glowers.push({ n: artisan, c: col, until: G.mins + 6 });
    }
    if (mood.craftUntil !== undefined && G.mins >= mood.craftUntil) {
      completeArtisanMood(artisan, mood);
    }
    return;
  }

  if (G.mins >= mood.deadline) {
    failArtisanMood(artisan, mood);
  }
}

function completeArtisanMood(artisan: Npc, mood: ArtisanMood) {
  const story =
    mood.relicId === 'excalibur'
      ? `${artisan.name}이(가) ${mood.specialMat}과 야수의 가죽을 두드려 벼린 성검.`
      : `${artisan.name}이(가) ${mood.specialMat}의 기운과 바람을 엮어 지은 비상의 외투.`;
  const homeIdx = B.indexOf(artisan.home);
  const causeId = findPersonalCause(artisan.id, homeIdx)?.id;
  const made = addChronicle({
    kind: 'relic',
    tpl: 'relic',
    roles: { actor: artisan.id },
    vars: { relic: mood.relicName, relicObj: J(mood.relicName, '을', '를').slice(mood.relicName.length) },
    text: `${J(artisan.name, '이', '가')} 전설 유물 [${mood.relicName}]${J(mood.relicName, '을', '를').slice(mood.relicName.length)} 빚었다.`,
    who: [artisan.id],
    houses: [homeIdx],
    causeId,
  });
  G.craftedRelics[mood.relicId] = {
    id: mood.relicId,
    name: mood.relicName,
    maker: artisan.name,
    story,
    mat: mood.specialMat,
    history: chainOf(made).slice(0, -1).map((c) => c.text), // 이 유물에 이르기까지 마을에 있었던 일
  };
  if (mood.relicId === 'excalibur') P.excalibur = 1;
  else P.skyCloak = 1;
  placeRelicQuietly(mood.relicId); // 아이템 줄 빈 칸에 끼운다 (빈 칸이 없으면 소지품에만 남는다)
  addBond(artisan, 25);
  addTrauma(artisan, -30);
  artisan.key = null;
  artisan.path = [];
  G.artisanMood = null;

  log(`${moodBuilding(mood)?.name ?? '공방'}의 빛이 잦아들며 전설 유물 [${mood.relicName}]이(가) 완성되었다! ${J(artisan.name, '이', '가')} 감사의 뜻으로 네 손에 쥐여 주었다.`);
  rumor(`글쎄 ${J(artisan.name, '이', '가')} 끝내 [${mood.relicName}]을 빚어내서 ${J(P.name, '에게', '에게')} 맡겼대! 저녁 여관이 그 얘기로 떠들썩해.`, undefined, made.id);
}

/** 재료를 못 구하면 뒤틀리지 않고 슬퍼할 뿐이다 (2026-12-29 사용자 결정). 다음 날부터 하던 일로 돌아간다 */
function failArtisanMood(artisan: Npc, mood: ArtisanMood) {
  const d = dayOf();
  const text = `${J(artisan.name, '이', '가')} 재료를 구하지 못해 [${mood.relicName}]${J(mood.relicName, '을', '를').slice(mood.relicName.length)} 빚지 못했다.`;
  const entry = addChronicle({ kind: 'moodFailed', text, who: [artisan.id], houses: [B.indexOf(artisan.home)] });
  rememberAlone(artisan, 'failed', d, entry.id);
  artisan.key = null;
  artisan.path = [];
  G.artisanMood = null;
  if (artisan.home === P.home || awareOf(artisan.x, artisan.y, 'sight') === 'seen') log(text);
  else rumor(text, B.indexOf(artisan.home), entry.id);
}

/** 반쯤 뒤틀려 폭주한 장인(f.rescueNpc)을 진정시켜 원래 인간 NPC로 되돌린다 */
export function rescueHalfTwisted(f: Foe): Npc | null {
  const snap = f.rescueNpc;
  if (!snap) return null;
  G.foes = G.foes.filter((o) => o !== f);
  if (G.sel === f) G.sel = null;
  const home = B[snap.homeIdx] ?? f.originHome ?? B[0];
  const restored: Npc = {
    id: snap.id,
    name: snap.name,
    job: snap.job,
    home,
    age: snap.age,
    mat: snap.mat,
    tr: { ...snap.tr },
    x: f.x,
    y: f.y,
    body: snap.body,
    knots: snap.knots,
    met: true,
    bond: Math.min(100, (snap.bond ?? 0) + 30),
    key: null,
    path: [],
    wait: 0,
    anchor: null,
    glow: false,
    gender: snap.gender,
    portraitSeed: snap.portraitSeed,
    life: snap.life,
    hair: snap.hair,
    skin: snap.skin,
    cloth: snap.cloth,
    trauma: 25,
  };
  if (restored.life) {
    restored.life.events.push({
      day: dayOf(),
      text: `${P.name}의 도움으로 폭주가 가라앉아 완전히 뒤틀리기 직전에 인간 모습으로 되돌아왔다.`,
      tag: 'rescue',
    });
  }
  for (const m of family(home)) addBond(m, 20);
  G.npcs.push(restored);
  log(`${J(restored.name, '을', '를')} 감싸던 갑옷 껍질이 갈라지며 원래 인간 모습으로 되돌아왔다! 구출에 성공했다!`);
  rumor(`${J(P.name, '이', '가')} 공방에서 뒤틀리던 ${J(restored.name, '을', '를')} 진정시켜 사람으로 되돌렸대!`);
  return restored;
}

export { ARTISAN_JOBS };
