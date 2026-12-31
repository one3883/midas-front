// 화면 그리기 (320×180). main.ts의 반복이 매 프레임 부른다. 다른 곳에서 불러도 된다.
// 순서: 땅·흔적 → 세운 것(작물·나무·가구) → 어둠·빛 → 물건 → 사람·적·플레이어(위에 선 것부터) → 아이콘
//       → 선택 테두리 → 지도 위 정보(HUD) → 창(메뉴 등) → 대화창 → 엔딩
// 그림은 Minifantasy 에셋 (render/ground.ts, render/sprites.ts). 한 칸 = 8픽셀 × cam.zoom

import { outOfSight } from '../map/cellars';
import { familyAtHome, inFamilyHouse } from '../village/plazaFamily';
import { homeOrderLot } from '../village/homeWorks';
import { G } from '../core/state';
import { isDowned } from '../units/body';
import { dayOf, hourOf, isWet, seasonOf, skylight } from '../core/time';
import { hash01 } from '../core/random';
import { bossReach } from './bossArt';
import { brawlPose } from './brawl';
import type { CarryBundle, FarmAnimal, Foe, Npc } from '../core/types';
import { caveRoomAt } from '../map/caves';
import { eternalAt } from '../map/eternal';
import { ETERNAL_DARK } from './eternal';
import { CAVE_DARK } from './caves';
import { B, BASE_B_COUNT, BERRY_NODES, BIG_TREES, BOULDERS, FIBER_NODES, GRASS_NODES, FLOWER_NODES, HERB_NODES, LOGGING_TREES, ORE_NODES, H, I, OUTDOOR_H, W, tile, bidA, homeWell, villageWells, INN_CHAIRS, innH, roomSight } from '../map/map';
import { F_BED, F_BIGBED, F_CHEST, F_COT, furn } from '../map/furniture';
import { DOOR, FIELD, GRAVE, LAKE, STONE, HOME_FIELD, WELL, fieldDebris } from '../map/tiles';
import { TILLED, WATERED, decals, farmSoil } from '../map/traces';
import { PLAYER_CARRIER, corpseById, rotOf } from '../map/corpses';
import { farmTarget, ownFarmCell } from '../rules/farming';
import { P, facingUnit, pMonster } from '../player/player';
import { fishing, fishingActive } from '../player/fishingMini';
import { CB } from '../combat/combat';
import { attackPose, combatPose, drawBursts, drawCombatEffects, fieldHitOf, fieldSwingOf } from '../combat/effects';
import { drawFarmAction, drawFarmTool, farmPose } from './farmAction';
import { drawDrift, skyTint, sunShadow } from './seasonLook';
import { drawFall, drawLeaves, drawSplashes, drawSummonedBolt } from './weather';
import { drawFoal, drawHorse, idleShot, rideShot } from './manaHorse';
import { tellerReady } from '../village/fortune';
import { fallenInFight } from '../units/questFight';
import { bodyWith, inArms } from '../village/bodyHaul';
import { isSpent } from '../village/questCarry';
import { flashNear, skyFlash } from '../village/questTrip';
import { watchFoes } from '../village/southwestPosts';
import { circleMage, summonedBolt } from '../units/lightningMage';
import { drawLakeLife } from './lakeLook';
import { drawSchoolHens } from './schoolHens';
import { hensOut } from '../rules/schoolCoop';
import { drawBlackCat, syncBlackCat } from './blackCat';
import { drawLakePic, rowOf, strokeFrame } from './manaLake';
import { FOAL_AT, riding, stabled } from '../village/horses';
import { MAGIC_CIRCLE } from '../map/townProps';
import { windyMill } from './watermill';
import { BIG_STUMP, BIG_STUMP_SCALE, LOG_TREE_ART, STUMP_ART, bigTreeSheet, fiberRect, flowerRect, herbRect, loggingTreeImg, oreRect, stumpImg } from './loggingTrees';
import { isDepleted, herbsWithered } from '../rules/gathering';
import { gatherFx } from '../player/gathering';
import { heldItemId } from '../player/inventory';
import { machineBusy, placedChestAt } from '../player/placeables';
import { drawAwareness, drawCombatOverlay } from '../combat/combatView';
import { dialogOpen, drawDialog } from '../ui/choice';
import { drawEnding, endingOpen } from '../ui/endings';
import { clearHits } from '../ui/hits';
import { drawHud } from '../ui/hud';
import { drawDisturbanceAlerts, spectateFocus } from '../ui/disturbanceAlert';
import { drawGuideArrow } from '../ui/guideArrow';
import { drawPanels, lifeOpen, panelOpen } from '../ui/panels';
import { moveMark } from '../ui/moveMark';
import { mapCorners } from '../ui/assets';
import { INK, lineH, text, textWidth } from '../ui/text';
import { sleepRunLabel, sleepRunning } from '../player/sleepRun';
import { bigPlantOf, plantKind } from '../map/crops';
import { boulderImg, decalImg, fieldInset, grassImg, isFieldTile, isSkyStalk, propImg, groundImg } from './ground';
import { drawMana, inManaArea, manaArt, mulTint, manaBarn, manaBuilding, manaPlaced, manaCarry, manaBedShift, manaBerry, manaChestShift, manaCrop, MANA_DARK, manaBigTree, manaDebris, manaFarmCrop, manaFiber, manaFlower, manaFurniture, manaGrass, manaHerb, manaOn, manaOre, manaRock, manaRoomAt, manaRoomView, manaShadows, manaSoil, manaTree, manaWell, wornHome } from './mana';
import { deedPose, fightPose, manaEmoji, overheadSpot, type Pose, tendPose, trimOf, workPose } from './manaPeople';
import { type Moment, momentBoard } from './moments';
import { chatTurn, EMOJI_SIZE, emojiAt, emojiOf, type Feeling, feelingOf, feelingPose, habitPose, isUrgent, listenPose, seatPose } from './feelings';
import { musicOf } from './musicians';
import { deedOf } from '../village/fieldDeeds';
import { drawFestivalProps } from './festivalProps';
import { actorGlow, actorTint, computeLight, cornerTint, drawLightMap, light, litBids, overheadTintOf, windowGlow } from './light';
import { stage, type StandShadow } from './stage';
import { BASE_H, BASE_W, cam, ctx, resetView } from './screen';
import { eyeOrigin, followed, watchCell, watching, watchPace } from '../ui/watchMode';
import { glowStep } from '../ui/itemIcons';
import { type Anim, type BubbleContent, EMOTION_COORDS, ICONS, carriedImg, corpseImg, devotedBodyImg, drawUnit, emotionFallbackImg, fishRippleImg, foeBubbleOf, foeSprite, livestockSprite, furnImg, groundItemImg, machineImg, npcBubbleOf, npcMoodOf, personSprite, playerMonsterSprite, playerSwimSprite, SIT_CUT, twistedCorpseImg } from './sprites';
import { isSeated, playerSeat, seatOf } from '../units/seats';
import { dishCarriedBy, dishHeldBy, INN_MENU } from '../village/dishes';
import { placeOf, supperCarriedBy, supperOf, tableOf } from '../village/supper';
import { playerRemarkFacing } from '../units/speech';
import { brawlFoe, chatPartner } from '../units/chat';
import { SHEET } from './world';
import { BLOW_SIZE, blowPic } from './blowArt';
import { CHIMNEYS, puffs, smoking } from './chimneys';
import { drawFightMark } from './fightMark'; // 맨 뒤에 둔다: 앞에 두면 파일을 부르는 순서가 바뀌어 게임이 안 뜬다
import { carriedBody, lyingBodies } from '../player/bodyCarry';


/** 소품을 칸 아래 가운데에 맞춰 세운다 (칸보다 크면 위·양옆으로 넘친다) */
function standProp(img: HTMLCanvasElement, X: number, Y: number, S: number, z: number, depth?: number) {
  if (depth !== undefined) stage.setDepth(depth);
  stage.image(img, Math.round(X + (S - img.width * z) / 2), Y + S - img.height * z, img.width * z, img.height * z);
}

/**
 * 밭 칸(i, 화면 X·Y) 위 작물·씨앗 그림을 밭 바닥 밖으로 넘치지 않게 잘라 세운다.
 * 왼·오른 이웃이 밭이 아니면 그 칸 옆 경계에서, 위로는 이어진 밭 칸이 끝나는 곳에서 자른다.
 * 그림 픽셀 단위로 잘라 stage.image의 원본 범위(sx, sy, sw, sh)로 넘긴다 (그림 자체는 건드리지 않는다)
 */
/** 두 물들임 색을 겹친다 */
function standFieldProp(img: HTMLCanvasElement, i: number, X: number, Y: number, S: number, z: number, depth: number) {
  stage.setDepth(depth);
  const x = i % W;
  const y = (i / W) | 0;
  const w = img.width * z;
  const h = img.height * z;
  const left = Math.round(X + (S - w) / 2);
  const top = Y + S - h;
  // 위로 몇 칸까지 밭이 이어지는지 (그림 높이만큼만 본다)
  let up = 0;
  while (up * S < h - S && y - up - 1 >= 0 && isFieldTile(tile[i - (up + 1) * W])) up++;
  // 가장자리 칸은 흙이 칸 안쪽까지만 칠해져 있다: 흙 테두리에서 자른다 (바깥 풀 위로 싹이 삐져나오지 않게)
  const px = S / 8;
  const [il, , ir, ib] = fieldInset(i);
  const it = fieldInset(i - up * W)[1];
  const minX = x > 0 && isFieldTile(tile[i - 1]) ? -Infinity : X + il * px;
  const maxX = x + 1 < W && isFieldTile(tile[i + 1]) ? Infinity : X + S - ir * px;
  const minY = Y - up * S + it * px;
  const maxY = y + 1 < H && isFieldTile(tile[i + W]) ? Infinity : Y + S - ib * px;
  const sx = Math.max(0, Math.ceil((minX - left) / z));
  const sy = Math.max(0, Math.ceil((minY - top) / z));
  const ex = Math.min(img.width, Math.floor((maxX - left) / z));
  const ey = Math.min(img.height, Math.floor((maxY - top) / z));
  if (ex <= sx || ey <= sy) return;
  stage.image(img, left + sx * z, top + sy * z, (ex - sx) * z, (ey - sy) * z, sx, sy, ex - sx, ey - sy);
}

// ───────── 걷는지, 어느 쪽을 보는지, 지금 어디에 그릴지 ─────────
// 위치(x, y)는 칸 단위로 뚝뚝 바뀐다. 그대로 그리면 사람도 화면도 한 칸씩 끊겨 보인다.
// 그래서 칸이 바뀌면 "지금 그려진 자리(px, py)"에서 새 칸까지 dur 밀리초 동안 미끄러지듯 옮겨 그린다.
// dur은 그 유닛이 걷는 박자에 맞춘다 (주인공은 0.17초마다, NPC는 0.25초마다 한 칸).
type Motion = { x: number; y: number; px: number; py: number; at: number; dur: number; dir?: number; row: number; fx: number; fy: number };
const motion = new WeakMap<object, Motion>();
const SNAP = 6; // 이보다 멀리 뛰면(잠, 문 워프, 오래 걸리는 일) 미끄러지지 않고 바로 옮긴다
/**
 * 주민·짐승이 한 칸을 미끄러지는 가장 짧은 시간(ms). 한 번에 여러 턴이 지나 몇 칸이 밀렸어도 이보다 빨리 그리지 않는다.
 * 평소 걸음(주민 250, 동료 170)은 걸리지 않는다. [기다리기]를 누르고 있는 동안(빨리 감기)만 더 빠르다
 */
const SLIDE_MS = 150;
const SLIDE_MS_FAST = 70; // 누르고 있을 때 한 턴이 도는 간격과 같다 (ui/input.ts WAIT_HOLD_GAP)
export const fastForward = { on: false };
const hints = new WeakMap<object, { start: number; end: number }>();
/**
 * 방금 한 걸음이 start에 출발해 end에 도착하도록 미끄러지게 한다 (performance.now 기준 ms).
 * 걸음 박자를 정하는 쪽이 알려 준다: 주인공 player/actions.ts move, NPC main.ts movementView.step.
 * start가 지금보다 조금 앞이면(타이머가 늦게 깨었다) 그만큼 이미 간 것으로 그려서, 칸마다 멈칫하지 않는다.
 * 알려 주지 않은 이동(적 등)은 지난 걸음과의 간격으로 짐작한다
 */
export function moveHint(u: object, start: number, end: number) {
  hints.set(u, { start, end });
}

export function snapMotion(u: object) {
  motion.delete(u);
  hints.delete(u);
}

/** 그려진 자리 (칸 단위, 소수) */
function drawnOf(m: Motion, now: number) {
  const t = Math.max(0, Math.min(1, (now - m.at) / m.dur));
  return { x: m.px + (m.x - m.px) * t, y: m.py + (m.y - m.py) * t };
}

/** 유닛의 움직임 기록을 최신으로 (칸이 바뀌었으면 미끄러지기 시작) */
function track(u: { x: number; y: number }, now: number): Motion {
  let m = motion.get(u);
  if (!m) motion.set(u, (m = { x: u.x, y: u.y, px: u.x, py: u.y, at: 0, dur: 1, row: 0, fx: 0, fy: 0 }));
  if (u.x !== m.x || u.y !== m.y) {
    const hint = hints.get(u);
    hints.delete(u);
    // 출발 시각: 알려 준 시각(지금보다 앞설 수 있다), 없으면 지금
    const at = hint ? Math.min(now, hint.start) : now;
    // 출발한 자리 = 그 시각에 그려져 있던 자리 (미끄러지는 도중이었으면 거기서 이어 간다)
    // 밀린 거리는 그려진 자리에서 잰다. 여러 턴이 한꺼번에 지나면 칸은 하나씩 바뀌어도 그림은 멀리 뒤처져 있다
    const seen = drawnOf(m, at);
    const gap = Math.hypot(u.x - seen.x, u.y - seen.y);
    const from = gap > SNAP ? { x: u.x, y: u.y } : seen;
    m.fx = Math.sign(u.x - m.x);
    m.fy = Math.sign(u.y - m.y);
    m.dur = hint ? Math.max(16, hint.end - at) : Math.max(90, Math.min(250, now - m.at)); // 없으면 지난 걸음과의 간격 = 걷는 박자
    // 주인공은 제 걸음 박자가 따로 있고(망토·제작자 모드), 전투는 전투의 박자를 따른다
    if (u !== P && !CB) m.dur = fastForward.on ? Math.max(16, gap * SLIDE_MS_FAST) : Math.max(m.dur, (gap * SLIDE_MS) / watchPace());
    m.px = from.x;
    m.py = from.y;
    m.x = u.x;
    m.y = u.y;
    m.at = at;
  }
  return m;
}

/** 이 유닛을 지금 그릴 자리 (칸 단위, 소수). 체력바처럼 유닛을 따라다니는 것도 이 자리를 쓴다 */
export function drawnPos(u: { x: number; y: number }, now = performance.now()) {
  const m = track(u, now);
  const pos = drawnOf(m, now);
  return CB ? combatPose(u, pos, now) : pos;
}

// 4방향 그림은 좌우가 없으면 이전 좌우를, 위아래가 없으면 앞모습을 쓴다.
function facingRow(fx: number, fy: number, previous: number): number {
  const left = fx < 0 || (fx === 0 && (previous & 1) === 1);
  return (fy < 0 ? 2 : 0) + (left ? 1 : 0);
}

function poseOf(u: { x: number; y: number; facing?: [number, number] | number[] }, now: number): { row: number; moving: boolean; dir: number } {
  const m = track(u, now);
  let [fx, fy] = u.facing ?? [0, 0];
  if (now - m.at < 260) {
    fx = m.fx || fx;
    fy = m.fy || fy;
  }
  m.row = facingRow(fx, fy, m.row);
  // 네 방향 그림: 걷는 중에는 걸은 쪽만 본다 (위 fx·fy는 걷지 않은 축에 전에 보던 쪽이 섞인다)
  const [dx, dy] = now - m.at < 260 && (m.fx || m.fy) ? [m.fx, m.fy] : u.facing ?? [0, 0];
  if (dx || dy) m.dir = dx ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0;
  return { row: m.row, moving: now - m.at < 260, dir: m.dir ?? 0 };
}
const dirOf = (dx: number, dy: number, was: number) => (dx ? (dx < 0 ? 2 : 3) : dy ? (dy < 0 ? 1 : 0) : was);
/** 물가에 선 낚시꾼이 바라볼 물 쪽 */
const waterDir = (u: { x: number; y: number }, was: number) => {
  const wet = (k: number, dx: number, dy: number) => tile[I(u.x + dx * k, u.y + dy * k)] === LAKE;
  // 찌는 한 칸 반쯤 앞에 뜬다. 물이 두 칸 넘게 이어진 쪽을 먼저 고른다
  for (const far of [2, 1]) for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (wet(1, dx, dy) && wet(far, dx, dy)) return dirOf(dx, dy, was);
  return -1;
};
const pickMoments = momentBoard();
/** Mana Seed 시험판 사람이 지금 할 동작 (render/manaPeople.ts). 읽기만 한다 */
function dollPose(u: { x: number; y: number; id?: number | string; key?: string | null; carry?: Npc['carry'] }, pose: { moving: boolean; dir: number }, bearing: boolean, farm: ReturnType<typeof farmPose>, blow: ReturnType<typeof brawlPose> | undefined, now: number, feeling: Feeling | null): Pose | undefined {
  const { moving, dir } = pose;
  if (u === P) {
    if (farm) {
      const act = farm.work === 'wateringCan' || farm.work === 'refill' ? 'water' : farm.work;
      return { act, dir: dirOf(farm.dx, farm.dy, dir), phase: farm.phase };
    }
    if (!CB && (fishingActive() || now < fishing.catchFlashUntil)) {
      const at = dirOf(fishing.water[0] - P.x, fishing.water[1] - P.y, dir);
      return { act: fishing.phase === 'none' ? 'catch' : fishing.phase === 'reel' ? 'bite' : fishing.phase, dir: at };
    }
  } else if ('body' in u && isDowned((u as Npc).body)) return { act: 'lie', dir: 0 };
  if ('partyRole' in u && isSpent(u as Npc) && (u as Npc).key === 'questBack') return { act: 'lie', dir: 0 }; // 한 방을 쏘고 쓰러진 폭발
  if (u !== P && 'body' in u && fallenInFight(u as Npc)) return { act: 'lie', dir: 0 };
  if (CB) return;
  const seat = u === P && !moving && !blow ? playerSeat() : undefined;
  if (seat) return seatPose(null, dirOf(...seat.face, dir), now, 7, seat);
  // 칼을 쓰는 사람은 칼을 휘두르고, 나머지는 주먹질한다
  const job = 'kind' in u && (u.kind === 'bandit' || u.kind === 'wandbandit') || (u as Partial<Npc>).loner ? '도적' : (u as Partial<Npc>).job; // 라그나도 칼을 쓴다
  if (blow) return blow.hurt || blow.push < -0.13 && blow.phase === undefined ? { act: 'hurt', dir } : fightPose(job, dir, blow.phase);
  const swing = fieldSwingOf(u, now);
  if (swing) return fightPose(job, dirOf(swing.dx, swing.dy, dir), swing.phase);
  if ((fieldHitOf(u, now) ?? 1) < 0.6) return { act: 'hurt', dir };
  const did = moving || u === P ? undefined : deedOf(u); // 방금 한 밭일 (village/fieldDeeds.ts)
  const deed = deedPose(did, did?.face ? dirOf(...did.face, dir) : dir, now);
  if (deed) return deed;
  if (bearing || loadOf(u)) return { act: moving ? 'carry' : 'hold', dir };
  if (moving || u === P) return;
  if (u.key === 'bolt' && u === circleMage()) return { act: summonedBolt(now)?.raise ? 'guard' : 'idle', dir: 1 }; // 마법진 한가운데를 보고 선다
  const i = I(u.x, u.y);
  if (u.key === 'sleep' || u.key === 'cvs' || u.key === 'hurt') return furn[i] === F_BED || furn[i] === F_BIGBED || furn[i] === F_COT || (u as Partial<Npc>).home?.beds?.some(([x, y]) => x === u.x && y === u.y) || manaBedShift(u.x, u.y) !== undefined ? { act: 'sleep', dir: 0, quilted: manaBedShift(u.x, u.y) !== undefined } : { act: 'floor', dir };
  const seed = seedOf(u);
  if ('plan' in u && isSeated(u as Npc)) return seatPose(feeling, dir, now, seed, seatOf(u as Npc), chatTurn(u as Npc, now));
  const told = feelingPose(feeling, dir, now, seed, true); // 놀람·다툼·이야기처럼 하던 일을 멈추는 감정
  if (told) return told;
  if (!('plan' in u) || chatPartner(u as Npc)) return; // 적은 몸짓을 하지 않는다. 듣는 사람은 상대를 보고 선다
  if (tellerReady(u as Npc) || ((u as Npc).job === '무역주 상인' && u.key === 'cvt')) return { act: 'idle', dir: 0, craft: true }; // 구슬 보기, 양탄자에 앉아서 팔기
  if (u.key === 'f1' || u.key === 'f2') return tile[i] === FIELD ? tendPose(plantKind[i] > 0, dir, now, seed) ?? undefined : undefined;
  const music = musicOf(u as Npc, now); // 서서 쉬는 사람은 연주하거나 가까운 연주를 듣는다
  if (music && 'turn' in music) return { act: 'idle', dir: dirOf(Math.sign(P.x - u.x), Math.sign(P.y - u.y), dir) }; // 말을 걸면 멈추고 돌아본다
  if (music) return 'play' in music ? { act: music.play, dir: 0 } : listenPose(dirOf(Math.sign(music.hear.x - u.x), Math.sign(music.hear.y - u.y), dir), now, seed);
  const face = u.key === 'fish1' || u.key === 'fish2' ? waterDir(u, dir) : dir;
  return (face < 0 ? null : workPose(u.key, face, now, seed)) ?? feelingPose(feeling, dir, now, seed, false) ?? (isUrgent(feeling) ? null : habitPose(u.key, dir, now, seed)) ?? undefined;
}
/** 폭발이 터진 빛의 세기 0~1: 확 밝았다가 1.4초에 걸쳐 스러진다 */
const skyFlashAt = (now: number) => { const t = (now - skyFlash.at) / 1400; return t >= 0 && t < 1 ? (1 - t) ** 2 : 0; };
/** 두 팔에 든 것: 나르는 짐, 또는 손님에게 가져가는 음식 */
function loadOf(u: { id?: number | string; carry?: Npc['carry'] }): Pick<CarryBundle, 'cropId' | 'goodId' | 'cash'> | undefined {
  const dish = !u.carry && typeof u.id === 'number' ? dishCarriedBy(u.id)?.item ?? supperCarriedBy(u.id) : undefined;
  return u.carry ?? (dish ? { cropId: '', goodId: dish } : undefined);
}
/** 여관 말 우리의 말과 망아지, 주인공이 세워 둔 말 (village/horses.ts) */
function drawParkedHorses(now: number, camX: number, camY: number, S: number, vis: (x: number, y: number) => boolean) {
  const sheet = manaArt('horses');
  const put = (v: number, x: number, y: number, dir: 2 | 3) => {
    if (!vis(x, y)) return;
    const shot = idleShot(dir, now, v), X = (x - camX) * S, Y = (y - camY) * S;
    stage.setDepth(0.1 + (y + 0.45) * 0.001);
    stage.tint = actorTint(I(x, y));
    for (const part of ['shade', 'bottom', 'top'] as const) drawHorse(stage, sheet, part, v, shot, X, Y, S);
  };
  for (const h of stabled()) put(h.v, ...h.at, h.dir);
  if (vis(...FOAL_AT)) {
    stage.setDepth(0.1 + (FOAL_AT[1] + 0.45) * 0.001);
    stage.tint = actorTint(I(...FOAL_AT));
    drawFoal(stage, sheet, (FOAL_AT[0] - camX) * S, (FOAL_AT[1] - camY) * S, S, now);
  }
  if (P.horse && !riding()) put(P.horse.v, P.horse.x, P.horse.y, 3);
}
const seedOf = (u: { id?: number | string }) => (typeof u.id === 'number' ? u.id : 7);

/**
 * (옛 그림용. 새 그림은 render/weather.ts) 비·폭풍·눈 오는 날 바깥 화면에 빗줄기와 눈송이를 그린다. 날씨는 위 글씨와 어둑함만으로는 잘 안 보여서,
 * 비 오는 날 괭이로 간 흙이 벌써 젖어 있는 이유(rules/farming.ts tillSoilCell)가 눈에 보이게 한다.
 * 자리는 hash01과 시각으로만 정한다 (세계 난수를 쓰지 않는다)
 */
function drawWeather(now: number) {
  const w = G.weather;
  if (!isWet(w) && w !== '눈') return;
  const snow = w === '눈';
  const storm = w === '폭풍';
  const n = storm ? 150 : snow ? 110 : 95;
  const slant = storm ? 0.45 : snow ? 0 : 0.18;
  const span = BASE_W + 60;
  ctx.fillStyle = storm ? 'rgba(190,205,235,.5)' : 'rgba(180,200,235,.42)';
  for (let k = 0; k < n; k++) {
    const speed = snow ? 0.018 + hash01(k, 3, 911) * 0.014 : (storm ? 0.3 : 0.22) + hash01(k, 1, 911) * 0.08;
    const y = ((hash01(k, 11, 911) * BASE_H + now * speed) % (BASE_H + 20)) - 10;
    const drift = snow ? Math.sin(now / 700 + k) * 3 : 0;
    const x = ((((hash01(k, 7, 911) * span - y * slant + drift) % span) + span) % span) - 30;
    if (snow) {
      // 눈밭 위에서도 보이게 흰 눈송이 오른쪽 아래에 푸른 그늘을 붙인다. 셋에 하나는 가까운 큰 눈송이다
      const size = k % 3 === 0 ? 2 : 1;
      const fx = Math.round(x), fy = Math.round(y);
      ctx.fillStyle = 'rgba(52,74,116,.8)';
      ctx.fillRect(fx + 1, fy + 1, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx, fy, size, size);
      continue;
    }
    // 짧게 비스듬한 빗줄기: 1px 점을 몇 개 이어 찍는다
    const len = storm ? 7 : 5;
    for (let s = 0; s < len; s++) ctx.fillRect(Math.round(x - s * slant), Math.round(y - s), 1, 1);
  }
}

/** 타일이 아니라 그림으로 세우는 나무와 축사의 그림자 자리 (칸). 나무는 밑동 둘레에 둥글게, 축사는 네모로 진다 */
function standingShadows(camX: number, camY: number, cols: number, rows: number): StandShadow[] {
  const out: StandShadow[] = [];
  const near = (x: number, y: number, r: number) => x > camX - r && y > camY - r && x < camX + cols + r && y < camY + rows + r;
  const tree = (cx: number, footY: number, w: number) => out.push({ x: cx - w / 2, y: footY - 0.6 - w / 4, w, h: w / 2, round: true });
  for (const t of LOGGING_TREES) if (near(t.x, t.y, 8) && !isDepleted(I(t.x, t.y)) && !inManaArea(t.x, t.y)) tree(t.x + 0.5, t.y + 1, (LOG_TREE_ART[t.kind].rect[2] / 8) * 0.9);
  for (const t of manaOn ? [] : BIG_TREES) { // 새 나무 그림에는 그림자가 함께 그려져 있다
    const x = t.base ? t.base.x + t.base.w / 2 : (t.px + t.w / 2) / 8, y = t.base ? t.base.y + t.base.h : (t.py + t.h) / 8;
    if (!near(x, y, 14) || (t.base && isDepleted(I(t.base.x, t.base.y)))) continue;
    tree(x, y - 0.9, (t.w / 8) * 0.8); // 큰 나무 그림은 밑동이 칸 바닥보다 위에서 끝난다
  }
  // 큰 건물은 너비가 쉰 칸도 넘는다. 왼쪽 위 귀퉁이가 아니라 네모가 화면에 걸치는지로 봐야 걷는 동안 그림자가 켜졌다 꺼지지 않는다
  const seen = (s: StandShadow) => s.x < camX + cols + 5 && s.y < camY + rows + 5 && s.x + s.w > camX - 5 && s.y + s.h > camY - 5;
  for (const s of manaShadows()) if (seen(s)) out.push(s);
  for (const b of G.barns) { const s = { x: b.x, y: b.y, w: b.w, h: b.h, round: false }; if (seen(s)) out.push(s); }
  return out;
}

export function render() {
  if (!stage) return;
  const now = performance.now();
  const { cols, rows } = cam;
  const h = hourOf();
  light.DL = skylight();

  // 방 안이면 그 방에 카메라를 묶는다 (map.ts roomSight). 관전 모드에는 주인공이 없으므로
  // 따라가는 주민이 선 칸이나 들여다보는 방의 칸으로 고르고, 둘 다 없으면 바깥이다 (ui/watchMode.ts)
  const watch = watching();
  const spot = watch ? watchCell() : [P.x, P.y];
  const { bid: inside, rect: warpRoom } = spot ? roomSight(spot[0], spot[1]) : { bid: -1, rect: undefined };
  light.room = warpRoom;
  computeLight(drawnPos(P, now), now);
  const view = warpRoom && manaRoomView(warpRoom); // 새 그림 방은 벽이 두 줄 더 높다
  const focus = (!CB && spectateFocus(now)) || drawnPos(CB && CB.turn ? CB.turn.ref : P, now);
  const S = cam.cell;
  const follow = (n: number, size: number, f: number) => (n >= size ? -Math.floor((n - size) / 2) : Math.max(0, Math.min(size - n, f + 0.5 - n / 2)));
  const lead = followed();
  const eye = watch ? eyeOrigin(view, lead && drawnPos(lead, now)) : null;
  const fx = eye ? eye[0] : view ? view.x + follow(cols, view.w, focus.x - view.x) : follow(cols, W, focus.x);
  const fy = eye ? eye[1] : view ? view.y + follow(rows, view.h, focus.y - view.y) : follow(rows, OUTDOOR_H, focus.y);
  const camPxX = Math.round(fx * S);
  const camPxY = Math.round(fy * S);
  cam.camX = Math.floor(camPxX / S);
  cam.camY = Math.floor(camPxY / S);
  cam.ox = camPxX - cam.camX * S;
  cam.oy = camPxY - cam.camY * S;
  const { camX, camY } = cam;

  stage.begin();
  resetView();
  ctx.imageSmoothingEnabled = false; // 픽셀 그림이 흐려지지 않게
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, BASE_W, BASE_H);
  clearHits(); // 누를 수 있는 곳은 매 화면 새로 등록한다
  resetView(-cam.ox, -cam.oy); // 지도 그리기 시작: 칸 사이에 걸친 만큼 밀어 그린다
  const z = cam.zoom;
  // 화면 밖 한 칸까지 그린다 (큰 소품이 화면 가장자리에서 잘리지 않게)
  const each = (fn: (x: number, y: number, i: number, X: number, Y: number) => void) => {
    for (let sy = -1; sy <= rows + 1; sy++) {
      for (let sx = -1; sx <= cols; sx++) {
        const x = camX + sx;
        const y = camY + sy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (warpRoom && (x < warpRoom.x || x >= warpRoom.x + warpRoom.w || y < warpRoom.y || y >= warpRoom.y + warpRoom.h)) continue;
        fn(x, y, I(x, y), sx * S, sy * S);
      }
    }
  };

  stage.setDepth(0.01);
  // ── 1) 땅과 바닥에 붙은 흔적 ──
  const season = seasonOf(dayOf());
  drawMana(stage, camX, camY, cols, rows, S, season, !!warpRoom, cornerTint, litBids, windowGlow(), windyMill(G.weather));
  if (!warpRoom) drawFightMark(stage, camX, camY, cols, rows, S, now);
  stage.setDepth(0.01);
  each((x, y, i, X, Y) => {
    const t = tile[i];
    const seeded = inManaArea(x, y) && (t === HOME_FIELD || t === FIELD || !!fieldDebris[t]);
    if (seeded) {
      const soil = manaSoil(i, farmSoil[i] === WATERED ? 2 : farmSoil[i] >= TILLED ? 1 : 0, season);
      if (soil) stage.image(soil, X, Y, S, S);
    }
    const dynB = bidA[i] >= BASE_B_COUNT && (B[bidA[i]]?.barnFor === undefined || (bidA[i] === inside && !B[bidA[i]].warp)); // 축사는 안에 들어갔을 때만 바닥을 그린다
    if (!seeded && ((inside >= 0 && bidA[i] === inside && !warpRoom) || dynB || t === HOME_FIELD || t === FIELD || fieldDebris[t])) {
      stage.image(groundImg(i), X, Y, S, S);
    }
    const dc = decals.get(i);
    if (dc) {
      const d = decalImg(dc.k, i);
      if (d.frame) stage.image(d.img, X + S / 2 - 16 * z, Y + S - 20 * z, 32 * z, 32 * z);
      else stage.image(d.img, X, Y, S, S);
    }
  });
  // ── 1⅛) 축제 날 광장의 천막·심사대 (render/festivalProps.ts) ──
  if (inside < 0) drawFestivalProps();
  const look = inside < 0 && !warpRoom; // 바깥 빛과 색 (render/seasonLook.ts)
  if (look) {
    const sun = sunShadow(h);
    const bolt = manaOn ? summonedBolt(now)?.strike : null;
    if (bolt) drawSummonedBolt(stage, MAGIC_CIRCLE, bolt, { camX, camY, cols, rows, S });
    const burst = flashNear() || P.spectator ? skyFlashAt(now) : 0;
    if (burst) stage.glow(0xffc870, 0.9 * burst, (skyFlash.x - camX) * S, (skyFlash.y - camY) * S, S * 26);
    if (manaOn && !sleepRunning()) drawSplashes(stage, G.weather, now, { camX, camY, cols, rows, S });
    stage.castShadows(camX, camY, cols, rows, S, sun.dx, sun.dy, sun.alpha * (isWet(G.weather) || G.weather === '눈' ? 0.35 : 1), standingShadows(camX, camY, cols, rows));
  }
  // ── 1½) 쓰러져 있는 시체 (map/corpses.ts). 땅에 붙어 있으니 어둠보다 먼저 그린다 ──
  /** 굳은 몸 둘레의 빛. 어두운 곳에서도 몸이 빛나 보인다. (x, y)는 몸의 가운데 (땅에 놓였든 머리 위에 들었든 같다) */
  const bodyGlow = (x: number, y: number) => stage.glow(0xffd890, 0.22 + 0.1 * glowStep(), x, y, S * 4.5);
  for (const c of G.corpses) {
    if (c.carrier === PLAYER_CARRIER) continue;
    if (c.x < camX - 1 || c.y < camY - 1 || c.x > camX + cols || c.y > camY + rows + 1) continue;
    const im = c.kind === 'twisted' ? twistedCorpseImg() : corpseImg(c.look, rotOf(c));
    if (!im) continue;
    const X = (c.x - camX) * S;
    const Y = (c.y - camY) * S;
    if (c.kind === 'twisted') bodyGlow(X + S / 2, Y + S * 0.4); // 몸 뒤에 깔아야 얼굴과 몸의 선이 하얗게 날아가지 않는다
    stage.image(im, X + S / 2 - 16 * z, Y + S - 22 * z, 32 * z, 32 * z);
  }
  // 땅에 놓인 굳은 몸: 온몸을 바꾼 이의 몸과, 옮기던 주민이 싸우거나 누워서 발치에 내려놓은 몸 (village/bodyHaul.ts)
  const laid: { x: number; y: number; kind: 'devoted' | 'twisted' }[] = [];
  for (const r of G.familyRelics) if (r.state.kind === 'body' && !G.npcs.some((n) => n.haul?.held && n.haul.relic === r.origin.id)) laid.push({ x: r.state.x, y: r.state.y, kind: 'devoted' });
  for (const b of lyingBodies()) laid.push({ x: b.x, y: b.y, kind: 'origin' in b.r ? 'devoted' : 'twisted' }); // 주인공이 두고 온 몸 (player/bodyCarry.ts)
  for (const n of G.npcs) {
    const kind = bodyWith(n);
    if (kind && !inArms(n)) laid.push({ x: n.x, y: n.y, kind });
  }
  for (const body of laid) {
    if (body.x < camX - 1 || body.y < camY - 1 || body.x > camX + cols || body.y > camY + rows + 1) continue;
    const room = roomSight(body.x, body.y);
    if (room.bid !== inside || room.rect !== warpRoom) continue;
    const im = body.kind === 'devoted' ? devotedBodyImg() : twistedCorpseImg();
    if (!im) continue;
    const X = (body.x - camX) * S, Y = (body.y - camY) * S;
    if (body.kind === 'twisted') bodyGlow(X + S / 2, Y + S * 0.4);
    stage.image(im, X + S / 2 - 16 * z, Y + S - 22 * z, 32 * z, 32 * z);
    if (body.kind === 'devoted') bodyGlow(X + S / 2, Y + S * 0.4);
  }
  // ── 1¾) 목수가 짓는 외양간. 새 그림은 다 지은 집이 아래에서부터 올라온다 (mana.ts manaBuilding) ──
  if (inside < 0 && SHEET.buildersBuilding) {
    /** 터의 왼쪽 아래에 맞춰 세운다. 새 그림이 없으면 false */
    const raise = (im: HTMLCanvasElement | null, site: { x: number; y: number; w: number; h: number }, left = 0) => {
      if (!im) return false;
      const w = (im.width / 16) * S, h = (im.height / 16) * S;
      stage.setDepth(0.1 + (site.y + site.h - 1) * 0.001);
      stage.image(im, (site.x + left - camX) * S, (site.y + site.h - camY) * S - h, w, h).setTint(overheadTintOf(I(site.x + (site.w >> 1), site.y + site.h - 1)));
      return true;
    };
    const BUILD_RECTS: readonly [number, number, number, number][] = [
      [96, 34, 32, 30],
      [160, 28, 32, 36],
      [224, 25, 32, 39],
    ];
    // 목수에게 맡긴 주인공 외양간 (village/homeWorks.ts): 그 축사 터에 같은 건설 그림을 진행도대로 세운다
    const order = G.homeOrder;
    const lot = homeOrderLot();
    if (order && lot && !(lot.x + lot.w < camX - 2 || lot.y + lot.h < camY - 2 || lot.x > camX + cols + 2 || lot.y > camY + rows + 8)) {
      const pct = Math.max(0, Math.min(1, (G.mins - order.startedAt) / Math.max(1, order.finishAt - order.startedAt)));
      const [rx, ry, rw, rh] = BUILD_RECTS[pct < 0.34 ? 0 : pct < 0.68 ? 1 : 2];
      const dw = lot.w * S;
      const dh = Math.round((rh / rw) * dw);
      stage.setDepth(0.1 + (lot.y + lot.h - 1) * 0.001);
      const rising = manaBuilding({ barn: lot.w }, pct, season);
      if (!raise(rising, lot, rising ? (lot.w - rising.width / 16) / 2 : 0)) stage.image(SHEET.buildersBuilding, (lot.x - camX) * S, (lot.y + lot.h - camY) * S - dh, dw, dh, rx, ry, rw, rh).setTint(overheadTintOf(I(lot.x + (lot.w >> 1), lot.y + lot.h - 1)));
    }
  }
  // ── 1⅞) 벌목 나무 (render/loggingTrees.ts). 계절마다 잎 색이 바뀐다. 밑동 칸 아래쪽 줄을 기준으로 앞뒤를 가린다.
  //    벤 나무는 그루터기만 남고(rules/logging.ts isStump), 방금 도끼에 찍힌 나무는 0.3초 좌우로 흔들린다 ──
  /** Mana Seed 그림 한 장을 칸 아래 가운데에 세운다. shake = 옆으로 흔들리는 점 */
  const standSeed = (im: HTMLCanvasElement, x: number, y: number, depth: number, tint: number, shake = 0) => {
    const w = (im.width / 16) * S, h = (im.height / 16) * S;
    stage.setDepth(depth);
    stage.image(im, (x + 0.5 - camX) * S - w / 2 + shake * z, (y + 1 - camY) * S - h, w, h).setTint(tint);
  };
  /** 방금 맞은 것은 ms 동안 좌우로 흔들린다 */
  const hitShake = (cell: number, ms: number) => {
    const since = performance.now() - gatherFx.at;
    return gatherFx.cell === cell && since < ms ? Math.round(Math.sin(since / 30) * (1 - since / ms) * 1.5) : 0;
  };
  if (inside < 0) {
    const now = performance.now();
    for (const t of LOGGING_TREES) {
      if (t.x < camX - 4 || t.y < camY - 1 || t.x > camX + cols + 4 || t.y > camY + rows + 6) continue;
      const cell = I(t.x, t.y);
      const stump = isDepleted(cell);
      const seed = inManaArea(t.x, t.y) ? manaTree(t.kind, stump, season) : null;
      if (seed) {
        standSeed(seed, t.x, t.y, 0.1 + t.y * 0.001, overheadTintOf(cell), stump ? 0 : hitShake(cell, 300));
        continue;
      }
      const im = stump ? stumpImg(t.kind) : loggingTreeImg(t.kind, season);
      if (!im) continue;
      const since = now - gatherFx.at;
      const shake = !stump && gatherFx.cell === cell && since < 300 ? Math.round(Math.sin(since / 30) * (1 - since / 300) * 1.5) : 0;
      const X = (t.x - camX) * S + (4 - (stump ? STUMP_ART : LOG_TREE_ART)[t.kind].anchor + shake) * z;
      const Y = (t.y + 1 - camY) * S - im.height * z;
      stage.setDepth(0.1 + t.y * 0.001);
      stage.image(im, X, Y, im.width * z, im.height * z).setTint(overheadTintOf(I(t.x, t.y)));
    }
    // 광맥 (Mining 바위 한 칸). 다 캐면 빈 바위, 방금 맞았으면 살짝 흔들린다
    if (SHEET.craftMining) {
      for (const o of ORE_NODES) {
        if (o.y > OUTDOOR_H) continue; // 굴 속 광맥은 render/caves.ts가 그린다
        if (o.x < camX - 1 || o.y < camY - 1 || o.x > camX + cols + 1 || o.y > camY + rows + 1) continue;
        const key = I(o.x, o.y);
        if (manaOn) {
          standSeed(manaOre(o.ore, isDepleted(key), season), o.x, o.y, 0.1 + o.y * 0.001, overheadTintOf(key), hitShake(key, 250));
          continue;
        }
        const since = now - gatherFx.at;
        const shake = gatherFx.cell === key && since < 250 ? Math.round(Math.sin(since / 25) * (1 - since / 250)) : 0;
        stage.setDepth(0.1 + o.y * 0.001);
        if (o.ore === 'stone') {
          const im = boulderImg(isDepleted(key)); // 한 칸만 막지만 그림은 15픽셀이라 칸 가운데에 맞춘다 (둘레 한 칸은 생성기가 비워 둔다)
          if (im) stage.image(im, (o.x - camX) * S + (4 - Math.round(im.width / 2) + shake) * z, (o.y + 1 - camY) * S - im.height * z, im.width * z, im.height * z).setTint(overheadTintOf(key));
          continue;
        }
        const [sx, sy, sw, sh] = oreRect(o.ore, isDepleted(key));
        stage.image(SHEET.craftMining, (o.x - camX) * S + shake * z, (o.y + 1 - camY) * S - sh * z, sw * z, sh * z, sx, sy, sw, sh).setTint(overheadTintOf(key));
      }
    }
    // 우물 펌프 (Farm 소품 펌프와 물동이 둘). 주인공 집 앞 우물과 마을 밭 우물 칸(map.ts homeWell·villageWells)에 세운다.
    // 칸은 예전처럼 우물 한 칸만 막는다. 펌프는 칸 가운데·바닥에 맞추고 물동이는 오른쪽 아래에 둔다. 남문 밖 버려진 우물은 옛 돌 우물 그대로
    if (SHEET.farmProps) {
      for (const [wx, wy] of [homeWell, ...villageWells]) {
        if (wx < camX - 2 || wy < camY - 1 || wx > camX + cols + 2 || wy > camY + rows + 2) continue;
        const tint = overheadTintOf(I(wx, wy));
        if (inManaArea(wx, wy)) {
          standSeed(manaWell(), wx, wy, 0.1 + wy * 0.001, tint);
          continue;
        }
        const X = (wx - camX) * S;
        const Y = (wy - camY) * S;
        const px = X + 4 * z - 6 * z;
        const py = Y + S - 13 * z;
        stage.setDepth(0.1 + wy * 0.001);
        if (SHEET.farmPropsShadow) stage.image(SHEET.farmPropsShadow, px, py, 16 * z, 16 * z, 98, 50, 16, 16).setTint(tint);
        stage.image(SHEET.farmProps, px, py, 13 * z, 13 * z, 98, 50, 13, 13).setTint(tint);
        if (SHEET.farmPropsShadow) {
          stage.image(SHEET.farmPropsShadow, X + 9 * z, Y + 2 * z, 8 * z, 8 * z, 121, 57, 8, 8).setTint(tint);
          stage.image(SHEET.farmPropsShadow, X + 12 * z, Y + 6 * z, 8 * z, 8 * z, 129, 57, 8, 8).setTint(tint);
        }
        stage.image(SHEET.farmProps, X + 9 * z, Y + 2 * z, 6 * z, 6 * z, 121, 57, 6, 6).setTint(tint);
        stage.image(SHEET.farmProps, X + 12 * z, Y + 6 * z, 6 * z, 6 * z, 129, 57, 6, 6).setTint(tint);
      }
    }
    // 약초 (Potion Herbs 한 칸). 뜯긴 자리·겨울에는 줄기만 남는다. 칸을 막지 않으므로 그 칸에 선 사람보다 먼저(아래에) 그린다
    if (SHEET.craftHerbs) {
      const withered = herbsWithered();
      for (const h of HERB_NODES) {
        if (h.x < camX - 1 || h.y < camY - 1 || h.x > camX + cols + 1 || h.y > camY + rows + 1) continue;
        const key = I(h.x, h.y);
        if (inManaArea(h.x, h.y)) {
          standSeed(manaHerb(h.herb, withered || isDepleted(key), season, key), h.x, h.y, 0.1 + (h.y - 0.5) * 0.001, overheadTintOf(key));
          continue;
        }
        const [sx, sy, sw, sh] = herbRect(h.herb, withered || isDepleted(key));
        stage.setDepth(0.1 + (h.y - 0.5) * 0.001);
        stage.image(SHEET.craftHerbs, (h.x - camX) * S, (h.y + 1 - camY) * S - sh * z, sw * z, sh * z, sx, sy, sw, sh).setTint(overheadTintOf(key));
      }
    }
    // 섬유 식물 (Fibres Plants 한 칸). 약초처럼 뜯긴 자리·겨울에는 줄기만, 그 칸에 선 사람보다 먼저 그린다
    if (SHEET.craftFibres) {
      const withered = herbsWithered();
      for (const f of FIBER_NODES) {
        if (f.x < camX - 1 || f.y < camY - 1 || f.x > camX + cols + 1 || f.y > camY + rows + 1) continue;
        const key = I(f.x, f.y);
        if (manaOn) {
          standSeed(manaFiber(f.fiber, withered || isDepleted(key), season), f.x, f.y, 0.1 + (f.y - 0.5) * 0.001, overheadTintOf(key));
          continue;
        }
        const [sx, sy, sw, sh] = fiberRect(f.fiber, withered || isDepleted(key));
        stage.setDepth(0.1 + (f.y - 0.5) * 0.001);
        stage.image(SHEET.craftFibres, (f.x - camX) * S, (f.y + 1 - camY) * S - sh * z, sw * z, sh * z, sx, sy, sw, sh).setTint(overheadTintOf(key));
      }
    }
    // 주인공 집 아래 큰 바위: 두 칸 가운데에 그린다. 깨면 돌무더기, 방금 맞았으면 살짝 흔들린다
    for (const b of BOULDERS) {
      if (b.x < camX - 2 || b.y < camY - 2 || b.x > camX + cols + 1 || b.y > camY + rows + 1) continue;
      const key = I(b.x, b.y);
      if (inManaArea(b.x, b.y)) {
        standSeed(manaRock(isDepleted(key), season), b.x + 0.5, b.y, 0.1 + b.y * 0.001, overheadTintOf(key), hitShake(key, 250));
        continue;
      }
      const im = boulderImg(isDepleted(key));
      if (!im) continue;
      const since = now - gatherFx.at;
      const shake = gatherFx.cell === key && since < 250 ? Math.round(Math.sin(since / 25) * (1 - since / 250)) : 0;
      stage.setDepth(0.1 + b.y * 0.001);
      stage.image(im, (b.x + 1 - camX) * S - Math.round(im.width / 2) * z + shake * z, (b.y + 1 - camY) * S - im.height * z, im.width * z, im.height * z).setTint(overheadTintOf(key));
    }
    // 주인공 집 아래 풀: 칸을 막지 않으므로 그 칸에 선 사람보다 먼저 그린다. 뜯긴 자리는 작은 싹
    // 산딸기 덤불: 따 가거나 겨울이면 열매 없는 덤불이다. 옛 그림에는 없다
    if (manaOn) for (const b of BERRY_NODES) {
      if (b.x < camX - 2 || b.y < camY - 1 || b.x > camX + cols + 1 || b.y > camY + rows + 1) continue;
      const key = I(b.x, b.y);
      standSeed(manaBerry(isDepleted(key), season), b.x, b.y, 0.1 + (b.y - 0.5) * 0.001, overheadTintOf(key));
    }
    for (const g of GRASS_NODES) {
      if (g.x < camX - 1 || g.y < camY - 1 || g.x > camX + cols + 1 || g.y > camY + rows + 1) continue;
      const key = I(g.x, g.y);
      if (inManaArea(g.x, g.y)) {
        standSeed(manaGrass(isDepleted(key), key, season), g.x, g.y, 0.1 + (g.y - 0.5) * 0.001, overheadTintOf(key));
        continue;
      }
      const im = grassImg(isDepleted(key));
      if (!im) continue;
      stage.setDepth(0.1 + (g.y - 0.5) * 0.001);
      stage.image(im, (g.x - camX) * S + Math.round((8 - im.width) / 2) * z, (g.y + 1 - camY) * S - im.height * z, im.width * z, im.height * z).setTint(overheadTintOf(key));
    }
    // 꽃 덤불 (Green_Forest 한 칸). 꺾였거나 겨울이면 꽃 없는 덤불. 약초처럼 그 칸에 선 사람보다 먼저 그린다
    if (SHEET.flowerBushes) {
      const withered = herbsWithered();
      for (const f of FLOWER_NODES) {
        if (f.x < camX - 1 || f.y < camY - 1 || f.x > camX + cols + 1 || f.y > camY + rows + 1) continue;
        const key = I(f.x, f.y);
        if (inManaArea(f.x, f.y)) {
          standSeed(manaFlower(f.flower, withered || isDepleted(key), season), f.x, f.y, 0.1 + (f.y - 0.5) * 0.001, overheadTintOf(key));
          continue;
        }
        const [sx, sy, sw, sh] = flowerRect(f.flower, withered || isDepleted(key));
        stage.setDepth(0.1 + (f.y - 0.5) * 0.001);
        stage.image(SHEET.flowerBushes, (f.x - camX) * S, (f.y + 1 - camY) * S - sh * z, sw * z, sh * z, sx, sy, sw, sh).setTint(overheadTintOf(key));
      }
    }
    // 벨 수 있는 큰 나무 (남서 단풍나무·남동 고목): 생성기가 계절마다 그린 시트에서 잘라 그린다. 벤 나무는 종류별 배율 그루터기(단풍 1배·고목 2배)
    const sheet = bigTreeSheet(season);
    for (const t of BIG_TREES) {
      // 밑동 맨 아래 줄 = 앞뒤 기준 (밑동이 없는 가는 나무는 그림 맨 아래 줄)
      const base = t.base ?? { x: Math.floor((t.px + t.w / 2) / 8), y: Math.floor((t.py + t.h - 1) / 8), w: 1, h: 1 };
      const bx = base.x, by = base.y + base.h - 1;
      if (t.px / 8 + t.w / 8 < camX - 1 || t.px / 8 > camX + cols + 1 || t.py / 8 > camY + rows + 1 || by < camY - 1) continue;
      const key = I(bx, base.y);
      stage.setDepth(0.1 + by * 0.001);
      const tint = overheadTintOf(I(bx + (base.w >> 1), by));
      if (manaOn) {
        for (const { im, x } of manaBigTree(t, !!t.base && isDepleted(key), season)) standSeed(im, bx + x, by, 0.1 + by * 0.001 + bx * 1e-7, tint, isDepleted(key) ? 0 : hitShake(key, 300));
        continue;
      }
      if (t.base && isDepleted(key)) {
        const im = stumpImg(BIG_STUMP[t.kind]);
        if (!im) continue;
        const cx = (bx + base.w / 2) * 8;
        const sc = BIG_STUMP_SCALE[t.kind];
        const w = im.width * sc, h = im.height * sc;
        stage.image(im, (cx / 8 - camX) * S - (w / 2) * z, (by + 1 - camY) * S - h * z, w * z, h * z).setTint(tint);
        continue;
      }
      if (!sheet) continue;
      const since = now - gatherFx.at;
      const shake = gatherFx.cell === key && since < 300 ? Math.round(Math.sin(since / 30) * (1 - since / 300) * 2) : 0;
      stage.image(sheet, (t.px / 8 - camX) * S + shake * z, (t.py / 8 - camY) * S, t.w * z, t.h * z, t.sx, 0, t.w, t.h).setTint(tint);
    }
  }
  // 워프 실내 방 바깥 여백은 검게 가려 옆 방이 보이지 않게 한다
  if (view) {
    const dark = view !== warpRoom ? MANA_DARK : eternalAt(view.x, view.y) ? ETERNAL_DARK : caveRoomAt(view.x, view.y) ? CAVE_DARK : 0x000000;
    stage.setDepth(0.95);
    for (let sy = -1; sy <= rows + 1; sy++) {
      for (let sx = -1; sx <= cols; sx++) {
        const x = camX + sx, y = camY + sy;
        if (x < view.x || x >= view.x + view.w || y < view.y || y >= warpRoom!.y + warpRoom!.h) {
          stage.shade(dark, 1, sx * S, sy * S, S);
        }
      }
    }
  }
  const drawCentralInn = false;
  // ── 1⁹) 가축 축사 (Minifantasy Farm). 밖에서는 빨간 축사 건물, 안에 들어가면 짚 깔린 바닥과 가축 ──
  for (const barn of G.barns) {
    if (barn.x + barn.w < camX - 4 || barn.y + barn.h < camY - 4 || barn.x > camX + cols + 4 || barn.y > camY + rows + 8) continue; // 마구간 지붕은 터보다 여섯 줄 높다
    if (barn.bid !== undefined && barn.bid === inside) {
      if (B[barn.bid]?.warp || !SHEET.farmProps) continue; // 헛간 방으로 이은 축사 안은 Farm 헛간 그림 방이다

      stage.setDepth(0.015);
      // 안쪽: 구석마다 짚더미, 문 옆에 여물통
      const fx = barn.x + 1;
      const fy = barn.y + 1;
      const iw = barn.w - 2;
      const ih = barn.h - 2;
      for (const [cx, cy] of [[fx, fy], [fx + iw - 2, fy], [fx, fy + ih - 1]]) {
        stage.image(SHEET.farmProps, Math.round((cx + 0.1 - camX) * S), Math.round((cy + 0.3 - camY) * S), 14 * z, 6 * z, 121, 17, 14, 6);
      }
      stage.image(SHEET.farmProps, Math.round((fx + iw - 1 - camX) * S), Math.round((fy + ih - 1 - camY) * S), 8 * z, 7 * z, 56, 49, 8, 7);
    } else if (inside < 0 && SHEET.farmBarn) {
      const seed = inManaArea(barn.x, barn.y) ? manaBarn(barn.w, season) : null;
      if (seed) { // 닭장·마구간 견본 (render/manaTown.ts BARN_ART). 터 너비의 한가운데에 세운다
        stage.setDepth(0.1 + (barn.y + barn.h - 1) * 0.001 + 0.0002);
        stage.image(seed, (barn.x + (barn.w - seed.width / 16) / 2 - camX) * S, (barn.y + barn.h - camY) * S - (seed.height / 16) * S, (seed.width / 16) * S, (seed.height / 16) * S).setTint(overheadTintOf(I(barn.x + (barn.w >> 1), barn.y + barn.h - 1)));
        continue;
      }
      // 밖: 축사 그림 한 장을 터 전체에 맞춰 세운다 (아래 벽 가운데가 문)
      const dw = Math.round(barn.w * S * (58 / 56));
      const dh = Math.round((54 / 58) * dw);
      stage.setDepth(0.1 + (barn.y + barn.h - 1) * 0.001 + 0.0002);
      stage.image(SHEET.farmBarn, Math.round((barn.x + (barn.w >> 1) + 0.5 - camX) * S - dw / 2), Math.round((barn.y + barn.h - camY) * S - dh), dw, dh)
        .setTint(overheadTintOf(I(barn.x + (barn.w >> 1), barn.y + barn.h - 1)));
    }
  }
  // ── 2) 세워 두는 것: 작물, 나무, 비석, 좌판, 가구 (위 줄부터 그려야 아래 것이 앞에 온다) ──
  each((x, py, i, X, Y) => {
    const t = tile[i];
    // 바닥에 덮는 어둠(3)보다 위에 서는 것이라 밤빛을 따로 입힌다. 밭 작물은 그 아래라 그대로 둔다
    const p = t === FIELD || t === HOME_FIELD || t === GRAVE || t === STONE || fieldDebris[t] ? propImg(i) : null;
    const seeded = inManaArea(x, py);
    const junk = seeded ? manaDebris(i, season) : null;
    const crop = seeded && t === HOME_FIELD ? manaCrop(i) : null;
    const farmed = seeded ? manaFarmCrop(i) : null;
    if (junk) standSeed(junk, x, py, 0.1 + py * 0.001 + x * 1e-7, overheadTintOf(i));
    else if (crop) standSeed(crop.im, x, py, 0.1 + (py - 0.5) * 0.001 + x * 1e-7, mulTint(overheadTintOf(i), crop.tint)); // 그 칸에 선 사람보다 먼저
    else if (farmed) standSeed(farmed, x, py, 0.1 + (py - 0.5) * 0.001 + x * 1e-7, overheadTintOf(i));
    else if (p) {
      // 잡초·돌 그림은 칸보다 넓어 옆 칸과 겹친다. 깊이가 같으면 그림 재사용 순서로 위아래가 정해져
      // 화면이 한 칸 밀릴 때마다 겹친 순서가 바뀌므로(잡초가 자리를 바꾸는 것처럼 보임) 칸 x로 순서를 못 박는다
      const onField = t === FIELD || t === HOME_FIELD;
      stage.tint = onField ? 0xffffff : overheadTintOf(i);
      const propDepth = (onField ? 0.02 : 0.1 + py * 0.001) + x * 1e-7;
      const wide = onField && bigPlantOf(i) >= 0; // 큰 한몸박은 두 칸 가운데에 선다
      // 밭 위 작물·씨앗은 밭 바닥 밖으로 넘치지 않게 자른다. 다 자란 하늘줄기만 구름까지 뻗는다
      if (onField && !isSkyStalk(i) && !wide) standFieldProp(p, i, X, Y, S, z, propDepth);
      else standProp(p, wide ? X + S / 2 : X, Y, S, z, propDepth);
    }
    stage.tint = overheadTintOf(i);
    // 주인공이 놓은 나무 상자 (player/placeables.ts). 바깥이면 바깥을 볼 때, 방 안이면 그 방을 볼 때만
    if ((inside < 0 ? bidA[i] < 0 : bidA[i] === inside) && placedChestAt(i)) {
      if (manaOn) standSeed(manaPlaced('chest'), x, py, 0.1 + py * 0.001, stage.tint);
      else standProp(furnImg(F_CHEST, i), X, Y, S, z, 0.1 + py * 0.001);
    }
    // 주인공이 놓은 작업대·용광로: 가운데 칸에서 한 번 그린다. 녹이는 중인 용광로는 불이 8프레임으로 흔들린다 (읽기만 한다)
    if (G.placedMachines.length && (inside < 0 ? bidA[i] < 0 : bidA[i] === inside)) {
      const m = G.placedMachines.find((pm) => pm.i === i);
      if (m && manaOn) standSeed(manaPlaced(m.kind), x, py, 0.1 + py * 0.001, stage.tint);
      else if (m) {
        standProp(machineImg(m.kind, machineBusy(m), Math.floor(performance.now() / 120)), X, Y, S, z, 0.1 + py * 0.001);
      }
    }
    const fu = furn[i];
    if (!fu || inside < 0 || bidA[i] !== inside) return;
    const seedRoom = manaRoomAt(x, py), seedFurn = seedRoom ? manaFurniture(fu, wornHome(seedRoom.name)) : null; // 새 그림 방의 곳간 자루와 금고 (다른 가구는 drawMana가 그린다)
    // 두 칸짜리 궤짝은 벽에 붙은 칸이면 반 칸 안으로 들인다
    if (seedRoom && seedFurn) { standSeed(seedFurn, x + (seedFurn.width <= 16 ? 0 : manaChestShift(seedRoom, x, py)), py, 0.1 + py * 0.001, overheadTintOf(i)); return; }
    // 침대 두 칸이 나란히 있으면 왼쪽 칸에서 가로 침대 하나를 두 칸 가운데에 그린다
    const isBed = fu === F_BED || fu === F_BIGBED;
    if (isBed && x > 0 && furn[i - 1] === fu) return;
    if (isBed && x < W - 1 && furn[i + 1] === fu) standProp(furnImg(fu, i, true), X + S / 2, Y, S, z, 0.1 + py * 0.001);
    else standProp(furnImg(fu, i), X, Y, S, z, 0.1 + py * 0.001);
  });
  stage.tint = 0xffffff;
  // ── 3) 어둠·빛 ──
  stage.setDepth(0.05);
  drawLightMap(camX, camY, cols, rows, S);

  // ── 4) 물건, 사람, 적, 플레이어 (위에 선 것부터 그려 아래에 선 것이 앞에 온다) ──
  stage.setDepth(0.06);
  const vis = (x: number, y: number) => x >= camX - 1 && y >= camY - 1 && x <= camX + cols && y <= camY + rows;
  const cellXY = (x: number, y: number) => [(x - camX) * S, (y - camY) * S];
  /** 집 저녁상, 여관 손님 앞에 놓인 음식, 여관 선반에 남은 재고. 그리기만 하고 자료(G.suppers·G.dishes·innH.goods)는 바꾸지 않는다 */
  const drawFood = () => {
    const put = (item: string, x: number, y: number, row: number) => {
      const im = carriedImg({ cropId: '', goodId: item });
      if (!im) return;
      stage.setDepth(0.1 + row * 0.001 + 0.00001); // 탁자 바로 위
      stage.image(im, Math.round((x - camX) * S), Math.round((y - camY) * S), S, S).setTint(overheadTintOf(I(Math.floor(x), Math.floor(y))));
    };
    // 집 저녁상: 식구마다 제 자리 앞에 한 그릇 (village/supper.ts)
    const home = inside >= 0 ? B[inside] : undefined, supper = home && supperOf(home), table = supper?.stage === 'table' && G.mins < (supper.until ?? 0) ? tableOf(home!) : null;
    if (table) for (const p of supper!.plates) {
      const n = G.npcs.find((o) => o.id === p.npcId), at = n && placeOf(n)?.plate;
      if (at) put(p.item, table.origin[0] + at[0], table.origin[1] + at[1], table.row);
    }
    const room = innH.warp;
    if (room && inside === B.indexOf(innH)) {
    // 둥근 탁자는 의자 줄에 서고, 긴 탁자는 의자 줄 하나 아래가 맨 앞줄이다 (roomPlan.ts INN_SEATS)
    for (const d of G.dishes) if (d.cell) {
      const [x, y] = d.cell, long = INN_CHAIRS.some(([a, b, dx, gap]) => gap > 3 && room.x + a + dx === x && room.y + b === y);
      put(d.item, x, y - (long ? 0.3 : 0.9), long ? y + 1 : Math.ceil(y)); // 탁자 뒤 의자와 술청의 음식은 소수 칸에 놓인다 (units/seats.ts plate)
    }
    if (manaOn) INN_MENU.forEach((id, k) => { if ((innH.goods?.[id] ?? 0) > 0) put(id, room.x + 8.4 + k, room.y + 1.3, room.y + 2); }); // 벽난로 옆 서랍 탁자
    }
    stage.setDepth(0.06);
  };
  for (const it of G.items) {
    if (!vis(it.x, it.y)) continue;
    const [X, Y] = cellXY(it.x, it.y);
    stage.image(groundItemImg(it), X, Y, S, S);
  }
  drawFood();
  // 새 그림에서는 낚싯줄 끝에 찌가 함께 그려진다 (render/manaCells.ts)
  if (!manaOn && (fishing.phase === 'wait' || fishing.phase === 'bite' || fishing.phase === 'reel') && vis(fishing.water[0], fishing.water[1])) {
    const rip = fishRippleImg(Math.floor(now / (fishing.phase === 'bite' ? 90 : 180)));
    if (rip) {
      const [X, Y] = cellXY(fishing.water[0], fishing.water[1]);
      stage.image(rip, X, Y, S, S);
    }
  }
  type Drawn =
    | { kind: 'unit'; u: { x: number; y: number; id?: number | string; facing?: number[]; key?: string | null; carry?: Npc['carry'] }; a: Anim | null; still?: boolean; y: number; bubble?: { kind: 'npc'; ref: Npc } | { kind: 'foe'; ref: Foe } }
    | { kind: 'animal'; animal: FarmAnimal; y: number }
    | { kind: 'cat'; cat: NonNullable<ReturnType<typeof syncBlackCat>>; y: number };
  const units: Drawn[] = [];
  if (spot && inFamilyHouse(spot[0], spot[1])) {
    for (const member of familyAtHome()) units.push({ kind: 'unit', u: member, a: personSprite({ ...member, job: '가족' }), y: member.y });
  }
  // 업혀 가는 쓰러진 사람은 따로 그리지 않고 업은 사람 등에 그린다 (village/downedHelp.ts)
  for (const n of G.npcs) if (n.carriedBy === undefined) units.push({ kind: 'unit', u: n, a: personSprite(n), y: n.y, bubble: { kind: 'npc', ref: n } });
  const catState = manaOn ? syncBlackCat(now) : null;
  if (catState && (!warpRoom || (catState.x >= warpRoom.x && catState.x < warpRoom.x + warpRoom.w && catState.y >= warpRoom.y && catState.y < warpRoom.y + warpRoom.h))) {
    units.push({ kind: 'cat', cat: catState, y: catState.dy });
  }
  for (const f of [...G.foes, ...watchFoes()]) units.push({ kind: 'unit', u: f, a: foeSprite(f), still: !!f.sleep, y: f.y, bubble: { kind: 'foe', ref: f } });
  if (!G.dead && !P.gone) units.push({ kind: 'unit', u: P, a: pMonster() ? playerMonsterSprite() : tile[I(P.x, P.y)] === LAKE && !manaOn ? (playerSwimSprite() ?? personSprite(P, true)) : personSprite(P, true), y: P.y }); // 물에서는 헤엄치는 그림
  if (inside >= 0 && B[inside]?.barnFor !== undefined) {
    // 가축은 축사 안에 있으므로 그 축사에 들어갔을 때만 보인다
    for (const animal of G.animals) if (B[inside].barnFor === animal.homeIdx) units.push({ kind: 'animal', animal, y: animal.y });
  }
  units.sort((a, b) => a.y - b.y);
  if (manaOn && inside < 0) {
    drawParkedHorses(now, camX, camY, S, vis);
    drawLakeLife(stage, manaArt('lake'), now, season, camX, camY, cols, rows, S, actorTint);
    drawSchoolHens(stage, manaArt('hens'), now, hensOut((G.mins % 1440) / 60, G.weather), camX, camY, cols, rows, S, actorTint);
  }
  const work = !CB ? farmPose(P, now) : undefined;
  const queuedBubbles: { x: number; y: number; ref: Npc | Foe; content: BubbleContent }[] = [];
  const onScreen: { n: Npc; busy: boolean; x: number; y: number }[] = [];
  for (const item of units) {
    if (item.kind === 'cat') {
      if (vis(item.cat.x, item.cat.y)) drawBlackCat(stage, item.cat, now, camX, camY, S, actorTint(item.cat.cell));
      continue;
    }
    if (item.kind === 'animal') {
      const animal = item.animal;
      if (!vis(animal.x, animal.y)) continue;
      const m = track(animal, now);
      const d = drawnPos(animal, now);
      const X = Math.round(d.x * S) - camX * S;
      const Y = Math.round(d.y * S) - camY * S;
      const ad = 0.1 + (d.y + 0.5) * 0.001;
      stage.setDepth(ad);
      stage.tint = actorTint(I(animal.x, animal.y));
      const moving = now - m.at < 260;
      if (manaOn) { // 16점 가축과, 거둘 것이 있으면 곁에 놓인 달걀·우유·양털
        const pic = livestockSprite(animal.kind);
        drawUnit(pic, X, Y, S, 0, moving, animal.id, false, undefined, 0, false, animal.facing > 0 ? 3 : 2);
        stage.setDepth(ad + 0.00002);
        if (animal.hasProduct && animal.kind === 'chicken') drawUnit(livestockSprite('egg'), X - animal.facing * S * 0.7, Y, S, 0, false, 0); // 꽁무니 쪽 바닥
        else if (animal.hasProduct && Math.max(Math.abs(animal.x - P.x), Math.abs(animal.y - P.y)) <= 5) { // 등 위에 떠서 살짝 오르내린다
          const gift = manaCarry(animal.kind === 'cow' ? 'milk' : 'wool'), top = (pic.foot - pic.top + 1) / 16;
          if (gift) stage.image(gift, X, Math.round(Y + S * (0.95 - top) - S + Math.sin(now / 350 + animal.id) * z), S, S);
        }
        stage.setDepth(ad + 0.00005);
        actorGlow(I(animal.x, animal.y), X, Y, S);
        continue;
      }
      const row = animal.facing > 0 ? 0 : 1;
      if (animal.kind === 'chicken') {
        const sheet = moving ? SHEET.henWalk : SHEET.henIdle;
        const colsHen = moving ? 2 : 19;
        const f = Math.floor((now + animal.id * 97) / (moving ? 140 : 190)) % colsHen;
        if (sheet) stage.image(sheet, X, Y, 8 * z, 8 * z, f * 8, row * 8, 8, 8);
        if (animal.hasProduct) {
          ctx.fillStyle = '#3b2416';
          ctx.fillRect(X + 6 * z - 1, Y + 4 * z - 1, 3 * z + 1, 4 * z + 1);
          ctx.fillStyle = '#fff3d1';
          ctx.fillRect(X + 6 * z, Y + 4 * z, Math.max(2, 2 * z), Math.max(3, 3 * z));
        }
      } else {
        const isCow = animal.kind === 'cow';
        const sheet = isCow ? (moving ? SHEET.cowWalk : SHEET.cowIdle) : (moving ? SHEET.sheepWalk : SHEET.sheepIdle);
        const colsAnim = moving ? 4 : 12;
        const f = Math.floor((now + animal.id * 113) / (moving ? 150 : 180)) % colsAnim;
        if (sheet) {
          stage.image(sheet, Math.round(X + S / 2 - 16 * z), Math.round(Y + S - 20 * z), 32 * z, 32 * z, f * 32, row * 32, 32, 32);
        }
        if (animal.hasProduct && Math.max(Math.abs(animal.x - P.x), Math.abs(animal.y - P.y)) <= 5) {
          const bx = Math.round(X + S / 2 - 2);
          const by = Math.round(Y - 6);
          ctx.fillStyle = '#2d1c10';
          ctx.fillRect(bx - 1, by - 1, 5, 5);
          ctx.fillStyle = isCow ? '#ffffff' : '#f7e5b4';
          ctx.fillRect(bx, by, 3, 3);
        }
      }
      stage.setDepth(ad + 0.00005);
      actorGlow(I(animal.x, animal.y), X, Y, S);
      continue;
    }
    const { u, a, still, bubble } = item;
    const reach = a?.boss && bossReach(a.boss); // 큰 보스는 발이 화면 밖이어도 몸이 보인다
    if (reach ? u.x < camX - reach.side || u.x > camX + cols + reach.side || u.y < camY - 1 || u.y > camY + rows + reach.up : !vis(u.x, u.y)) continue;
    const room = bidA[I(u.x, u.y)];
    if (room >= 0 && room !== inside && tile[I(u.x,u.y)] !== DOOR) continue;
    const pose = poseOf(u as never, now);
    if (!a) continue;
    // 느끼는 것(content)은 몸짓이 되고, 그 가운데 눈에 띌 일만 말풍선으로 뜬다
    const content = bubble?.kind === 'npc' ? npcMoodOf(bubble.ref, G.mins, now) : bubble ? foeBubbleOf(bubble.ref, G.mins) : null;
    if (!CB && bubble?.kind === 'npc' && content?.kind === 'emotion' && content.emotion === 'dots') {
      const look = playerRemarkFacing(bubble.ref, P, G.mins);
      if (look && (look[0] || look[1])) pose.row = facingRow(...look, pose.row);
    }
    // 칸 사이를 미끄러지는 중이면 그 사이 자리에 그린다
    const d = drawnPos(u, now);
    const ud = 0.1 + (d.y + 0.5) * 0.001;
    const X = Math.round(d.x * S) - camX * S;
    const Y = Math.round(d.y * S) - camY * S;
    const farm = u === P ? work : undefined;
    const lean = farm && !a.doll ? Math.sin(Math.PI * farm.phase) * S * 0.18 : 0;
    // 바로 옆에서 주먹다짐하는 두 사람은 치고받는 자세로 그린다 (render/brawl.ts)
    const fighter = !CB && !pose.moving && bubble?.kind === 'npc' ? bubble.ref : undefined;
    const rival = fighter && brawlFoe(fighter);
    const side = rival && rival.y === u.y && Math.abs(rival.x - u.x) === 1 ? rival.x - u.x : 0;
    const blow = fighter && rival && side ? brawlPose(fighter.id, rival.id, now) : undefined;
    const smack = CB ? undefined : fieldHitOf(u, now); // 지도 위 싸움에서 방금 맞았다 (units/questFight.ts)
    const shove = blow ? Math.round(blow.push * side * S) : 0;
    const carriedCorpseObj = u === P && P.carryCorpse !== undefined ? corpseById(P.carryCorpse) : undefined;
    const carriedPerson = !carriedCorpseObj ? G.npcs.find((o) => o.carriedBy !== undefined && o.carriedBy === (u === P ? -1 : (u as Npc).id) && (u === P || (u as Npc).rescueId === o.id)) : undefined;
    const mine = u === P ? carriedBody() : undefined;
    const hauled = mine ? ('origin' in mine ? 'devoted' : 'twisted') : bubble?.kind === 'npc' && inArms(bubble.ref) ? bodyWith(bubble.ref) : undefined;
    const glowing = hauled ?? (carriedCorpseObj?.kind === 'twisted' ? 'twisted' : undefined); // 굳은 몸은 들려 가는 동안에도 네 밝기를 오가며 빛난다
    const hardBody = glowing === 'devoted' ? devotedBodyImg : twistedCorpseImg;
    const carryBodyImg = glowing ? hardBody() : carriedCorpseObj
      ? corpseImg(carriedCorpseObj.look, rotOf(carriedCorpseObj))
      : carriedPerson
        ? corpseImg(carriedPerson, 0)
        : null;
    // 말을 탄 주인공: 그림자 → 말 몸통 → 사람 → 말 머리 순으로 겹친다 (render/manaHorse.ts)
    const steed = u === P && a.doll && riding() ? rideShot(pose.dir, pose.moving, now) : undefined;
    const act: Pose | undefined = steed ? { act: steed.leap ? 'gallop' : 'ride', dir: pose.dir, shift: steed.seat } : a.doll ? dollPose(u, pose, !!carryBodyImg, farm, blow, now, feelingOf(content, bubble?.kind === 'npc' ? bubble.ref : undefined, G.mins)) : undefined;
    const load = loadOf(u);
    const carry = load && (!act || act.act === 'carry' || act.act === 'hold') ? carriedImg(load) : null; // 밭일하는 동안에는 짐을 그리지 않는다
    const bob = pose.moving ? Math.sin(now / 90) * z * 0.45 : 0;
    const carryX = Math.round(X + S * (pose.row & 1 ? 0.34 : 0.66) - 4 * z);
    const carryY = Math.round(Y + S * (pose.row < 2 ? 0.46 : 0.32) + bob - 4 * z);
    const overhead = !!act && (act.act === 'carry' || act.act === 'hold'); // 새 그림은 짐을 머리 위로 든다
    stage.setDepth(ud - 0.00002);
    if (a.boss) {
      const [w, h] = a.boss.shade.map((v) => (v / 16) * S);
      stage.footShade(X + (S - w) / 2, Y + S - h * 0.8, w, h);
    } else if (look && !act?.shift && !a.beast && tile[I(u.x, u.y)] !== LAKE) stage.footShade(X + shove - z, Y + S - 3 * z, 10 * z, 4 * z);
    stage.tint = actorTint(I(u.x, u.y));
    if (carry && pose.row >= 2 && !overhead) stage.image(carry, carryX, carryY, 8 * z, 8 * z);
    if (carryBodyImg && !a.doll && pose.row >= 2) stage.image(carryBodyImg, Math.round(X + S / 2 - 8 * z), Math.round(Y - 8 * z + bob), 16 * z, 16 * z);
    if (steed) {
      drawHorse(stage, manaArt('horses'), 'shade', P.horse!.v, steed, X, Y, S);
      drawHorse(stage, manaArt('horses'), 'bottom', P.horse!.v, steed, X, Y, S);
    }
    stage.setDepth(ud);
    const fishSheetInfo =
      u === P && !CB && !a.doll && (fishingActive() || now < fishing.catchFlashUntil)
        ? fishing.phase === 'cast'
          ? { sheet: SHEET.fishingCast, cols: 10, ms: 90 }
          : fishing.phase === 'wait'
            ? { sheet: SHEET.fishingIdle, cols: 16, ms: 140 }
            : fishing.phase === 'bite'
              ? { sheet: SHEET.fishingBite, cols: 8, ms: 100 }
              : fishing.phase === 'reel'
                ? { sheet: SHEET.fishingPull, cols: 6, ms: 95 }
                : { sheet: SHEET.fishingCatch, cols: 5, ms: 140 }
        : null;
    if (fishSheetInfo?.sheet) {
      const f = Math.floor(now / fishSheetInfo.ms) % fishSheetInfo.cols;
      const r = Math.min(pose.row, 3);
      stage.image(fishSheetInfo.sheet, Math.round(X + S / 2 - 16 * z), Math.round(Y + S - 19 * z), 32 * z, 32 * z, f * 32, r * 32, 32, 32);
    } else if (!CB && !blow && !pose.moving && !a.doll && u.key === 'build' && SHEET.buildersHammer) {
      const f = Math.floor((now + seedOf(u) * 137) / 130) % 6;
      const r = Math.min(pose.row, 3);
      stage.image(SHEET.buildersHammer, Math.round(X + S / 2 - 16 * z), Math.round(Y + S - 19 * z), 32 * z, 32 * z, f * 32, r * 32, 32, 32);
    } else {
      const sit = !CB && !blow && !pose.moving && (u === P ? !!playerSeat() : isSeated(u as Npc)) ? SIT_CUT : 0; // 여관 의자에 앉은 손님 (units/seats.ts)
      // 다른 주민이나 주인공과 마주보고 이야기하는 동안은 고개를 돌려 둘러보지 않는다 (sprites.ts calmFrames)
      const talking = !CB && bubble?.kind === 'npc' && (!!chatPartner(bubble.ref) || !!playerRemarkFacing(bubble.ref, P, G.mins));
      if (blow?.hurt || (smack ?? 1) < 0.5) stage.tint = 0xff7a6a;
      const pillow = act?.act === 'sleep' ? (manaBedShift(u.x, u.y) ?? 0) * S : 0;
      // 호수의 상어: 물 밑 몸 그림자와 물 위 등지느러미 (render/manaLake.ts)
      if (manaOn && bubble?.kind === 'foe' && bubble.ref.kind === 'shark') drawLakePic(stage, manaArt('lake'), 'shark', rowOf(...(bubble.ref.facing as [number, number])), strokeFrame(now, 200), X + S / 2, Y + S / 2, S);
      else drawUnit(a, X + shove + pillow + lean * (farm?.dx ?? 0), Y + lean * (farm?.dy ?? 0), S, pose.row, pose.moving && !still, seedOf(u), still, attackPose(u, now, !a.doll), sit, talking, pose.dir, act, !!a.doll && tile[I(u.x, u.y)] === LAKE);
    }
    if (steed) {
      stage.setDepth(ud + 0.00001);
      drawHorse(stage, manaArt('horses'), 'top', P.horse!.v, steed, X, Y, S);
    }
    const burst = blow?.fx ?? (smack === undefined ? undefined : { frame: Math.min(3, Math.floor(smack * 4)), heavy: false });
    if (burst) {
      const size = (BLOW_SIZE / 16) * S; // 그림 한 점이 화면의 S/16이다
      stage.setDepth(ud + 0.0011); // 바로 앞줄 사람에게는 가리지 않고, 싸우는 두 사람보다는 앞에
      stage.tint = 0xffffff;
      stage.image(blowPic(burst.frame, burst.heavy), Math.round(X + S / 2 + (blow ? shove + side * S * 0.25 : 0) - size / 2), Math.round(Y + S * 0.15 - size / 2), size, size);
    }
    stage.setDepth(ud + 0.00002);
    if (carryBodyImg && a.doll) { // 두 팔로 머리 위에 받쳐 든다
      const cut = trimOf((glowing && hardBody(2)) || carryBodyImg); // 밝기 칸이 바뀌어도 든 자리가 흔들리지 않게 한 칸의 크기로 자른다
      const [bx, by, bw, bh] = overheadSpot(cut, X, Y, S);
      const tint = stage.tint;
      if (glowing) stage.tint = 0xffffff; // 스스로 빛나는 몸이라 밤에도 어두워지지 않는다
      if (glowing === 'twisted') bodyGlow(bx + bw / 2, by + bh / 2);
      stage.image(carryBodyImg, bx, by, bw, bh, ...cut);
      if (glowing === 'devoted') bodyGlow(bx + bw / 2, by + bh / 2);
      stage.tint = tint;
    } else if (carryBodyImg && pose.row < 2) stage.image(carryBodyImg, Math.round(X + S / 2 - 8 * z), Math.round(Y - 7 * z + bob), 16 * z, 16 * z);
    if (carry && overhead) stage.image(carry, Math.round(X + S / 2 - 4 * z), Math.round(Y + S - 22 * z), 8 * z, 8 * z);
    else if (carry && pose.row < 2) stage.image(carry, carryX, carryY, 8 * z, 8 * z);
    const meal = typeof u.id === 'number' && !pose.moving ? dishHeldBy(u.id) : undefined; // 의자가 없어 서서 먹는 손님
    const mealImg = meal && carriedImg({ cropId: '', goodId: meal.item });
    if (mealImg) stage.image(mealImg, Math.round(X + S / 2 - 3 * z), Math.round(Y + S - 11 * z), 6 * z, 6 * z);
    if (farm && !a.doll) drawFarmTool(farm.work, farm.phase, farm.dx, farm.dy, X, Y, S);
    if (!CB && !blow && !pose.moving && !u.carry && !a.doll && (u.key === 'f1' || u.key === 'f2') && tile[I(u.x, u.y)] === FIELD) {
      const phase = ((now + seedOf(u) * 217) % 1800) / 600;
      if (phase < 1) drawFarmTool('hoe', phase, pose.row & 1 ? -1 : 1, pose.row < 2 ? 1 : -1, X, Y, S);
    }
    stage.setDepth(ud + 0.00005);
    actorGlow(I(u.x, u.y), X, Y, S);
    const lift = (act?.shift ?? [0, 0]).map((v) => v / 16); // 벤치 위로 당겨 그린 사람은 말풍선도 함께 옮긴다
    const shown = bubble?.kind === 'npc' ? npcBubbleOf(bubble.ref, G.mins, now) : content;
    if (bubble?.kind === 'npc') onScreen.push({ n: bubble.ref, busy: !!shown, x: d.x + lift[0], y: d.y - lift[1] });
    if (bubble && shown) queuedBubbles.push({ x: d.x + lift[0], y: d.y - lift[1], ref: bubble.ref, content: shown });
  }
  stage.tint = 0xffffff;
  if (look) stage.skyWash(skyTint(h, seasonOf(dayOf())));
  // ── 4½) 나무 우듬지·건물 지붕·장터 천막 Y-정렬 전경 ──
  stage.drawOverhead(camX, camY, cols, rows, S, inside, cornerTint, litBids, windowGlow(), drawCentralInn ? innH.id : -1);
  // 머리 위 감정·행동 말풍선: 실제로 화면에 그려진 사람/적에게만, 전할 내용이 있을 때만 표시
  const imgOk = (im?: HTMLImageElement) => !!im && im.complete && im.naturalWidth > 0;
  const drawBubble = (ux: number, uy: number, ref: Npc | Foe, b: BubbleContent, moment?: Moment) => {
    const feeling = manaOn ? moment?.feeling ?? feelingOf(b, 'plan' in ref ? ref : undefined, G.mins) : null;
    const useEmotionSheet = b.kind === 'emotion' && imgOk(SHEET.emotions);
    const fallbackEmotion = b.kind === 'emotion' && !useEmotionSheet ? emotionFallbackImg(b.emotion) : null;
    const iconCanvas = b.kind === 'icon' ? ICONS[b.icon] : null;
    if (!feeling && !useEmotionSheet && !fallbackEmotion && !iconCanvas) return;

    const bw = feeling ? EMOJI_SIZE : 14;
    const bh = EMOJI_SIZE;
    const bx = Math.max(2, Math.round(ux * S) - camX * S + Math.round(S / 2) - bw);
    const by = Math.max(2, Math.round(uy * S) - camY * S - bh - 6);
    if (feeling) {
      // Mana Seed 이모티콘은 말풍선까지 한 그림이고, 꼬리가 오른쪽 아래(캐릭터 머리)를 향한다
      const [ex, ey] = emojiAt(emojiOf(feeling, now, 'id' in ref ? ref.id : 0));
      ctx.drawImage(manaEmoji(), ex, ey, EMOJI_SIZE, EMOJI_SIZE, bx, by, bw, bh);
    } else if (imgOk(SHEET.bubble)) {
      // 캐릭터 왼쪽에 띄우므로 말풍선 꼬리가 오른쪽 아래(캐릭터 머리)를 향하게 좌우 반전한다
      ctx.save();
      ctx.translate(bx + bw, by);
      ctx.scale(-1, 1);
      ctx.drawImage(SHEET.bubble, 30, 6, 12, 15, 0, 0, bw, bh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 4);
      ctx.fillRect(bx + bw - 5, by + bh - 3, 2, 2);
      ctx.strokeStyle = '#1c1009';
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 3);
    }
    const ix = bx + 2;
    const iy = by + 2;
    if (feeling) { /* 얼굴까지 그렸다 */ } else if (useEmotionSheet && b.kind === 'emotion') {
      const [row, col] = EMOTION_COORDS[b.emotion];
      ctx.drawImage(SHEET.emotions, 8 + col * 16, 8 + row * 16, 8, 8, ix + 1, iy + 1, 8, 8);
    } else if (fallbackEmotion) {
      ctx.drawImage(fallbackEmotion, ix + 1, iy + 1, 8, 8);
    } else if (iconCanvas) {
      ctx.drawImage(iconCanvas, ix + 1, iy + 1, 8, 8);
    }
    if ('kind' in ref && b.tag && (G.sel === ref || (Math.hypot(ref.x - P.x, ref.y - P.y) <= 5 && z >= 2))) {
      const tw = textWidth(b.tag, 7);
      const fitsLeft = bx - tw - 3 >= 2;
      const tx = fitsLeft ? bx - tw - 3 : Math.max(2, Math.min(BASE_W - tw - 4, bx));
      const ty = fitsLeft ? Math.max(2, by + 1) : Math.max(2, by - lineH(7) - 2);
      ctx.fillStyle = 'rgba(20,14,10,.78)';
      ctx.fillRect(tx - 2, ty - 1, tw + 4, lineH(7) + 1);
      text(b.tag, tx, ty, 7, INK);
    }
  };
  for (const qb of queuedBubbles) drawBubble(qb.x, qb.y, qb.ref, qb.content);
  const fresh = CB ? undefined : pickMoments(onScreen, G.mins, now); // 방금 생긴 일은 잠깐만, 한 화면에 몇 개까지만
  if (fresh?.size) for (const { n, x, y } of onScreen) {
    const moment = fresh.get(n);
    if (moment) drawBubble(x, y, n, { kind: 'emotion', emotion: moment.emotion }, moment);
  }
  if (work && !manaOn) drawFarmAction(work, (P.x - camX) * S, (P.y - camY) * S, S);
  // 굴뚝 연기 (render/chimneys.ts): 밤에는 옅은 연기도 어둡게 물든다
  for (const c of CHIMNEYS) {
    if (!vis(Math.floor(c.x), Math.floor(c.y)) || !smoking(c)) continue;
    const px = S / 9, day = 0.35 + 0.65 * light.DL, rgb = c.dark ? '48,45,48' : [226, 224, 218].map((v) => Math.round(v * day)).join(','); // px = 연기 덩이의 한 눈금
    for (const p of puffs(c, now, windyMill(G.weather))) {
      const x = (c.x - camX) * S + p.dx * px, y = (c.y - camY) * S + p.dy * px, w = p.w * px;
      ctx.fillStyle = `rgba(${rgb},${p.a.toFixed(2)})`;
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - w / 2 + px), Math.round(w), Math.round(w - 2 * px));
      ctx.fillRect(Math.round(x - w / 2 + px), Math.round(y - w / 2), Math.round(w - 2 * px), Math.round(w));
    }
  }

  // ── 고른 유닛의 시야, 전투 표시 ──
  drawAwareness();
  drawCombatOverlay();
  drawCombatEffects(ctx, camX, camY, S, now, SHEET.bowArrow);
  drawBursts(ctx, camX, camY, S, now, ({ x, y }) => {
    if (P.gone || x < camX || y < camY || x > camX + cols || y > camY + rows) return false;
    const room = roomSight(x, y);
    return room.bid === inside && room.rect === warpRoom;
  });

  // ── 클릭 이동 표시 (ui/moveMark.ts): 누른 칸이 갈 수 있으면 녹색, 갈 수 없으면 붉은색 ──
  if (!CB && !G.dead && !P.gone && !G.paused && !dialogOpen() && !panelOpen() && !endingOpen()) {
    const paint = (x: number, y: number, ok: boolean, alpha: number) => {
      if (!vis(x, y) || alpha <= 0) return;
      const X = (x - camX) * S, Y = (y - camY) * S;
      ctx.fillStyle = ok ? `rgba(80,230,110,${0.3 * alpha})` : `rgba(240,70,60,${0.3 * alpha})`;
      ctx.fillRect(X, Y, S, S);
      ctx.strokeStyle = ok ? `rgba(120,255,140,${0.9 * alpha})` : `rgba(255,100,90,${0.9 * alpha})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(X + 0.5, Y + 0.5, S - 1, S - 1);
    };
    // 누른 칸: 걷는 동안은 녹색 불이 은은하게 깜빡이며 켜져 있고, 멈춘 뒤(또는 갈 수 없으면) 0.6초에 걸쳐 꺼진다
    const since = now - moveMark.at;
    const glow = moveMark.walking ? 0.75 + 0.25 * Math.sin(now / 150) : 1 - since / 600;
    if (moveMark.x >= 0 && (moveMark.walking || since < 600)) paint(moveMark.x, moveMark.y, moveMark.ok, glow);
  }

  // ── 선택 테두리 ──
  const target = farmTarget(P);
  const tool = heldItemId(P); // 유물을 들었거나 빈 칸이면 없다
  const usable = fieldDebris[tile[target]] || ownFarmCell(P, target) || (tool === 'wateringCan' && tile[target] === WELL);
  const farmTool = tool === 'hoe' || tool === 'wateringCan' || tool === 'seed' || tool === 'sickle'
    || (!!tool && fieldDebris[tile[target]]?.tool === tool); // 도끼·곡괭이는 그 연장으로 치울 잔해 앞에서만
  if (target >= 0 && !CB && !G.dead && !P.gone && !pMonster() && (usable || farmTool)) {
    // 주인공 그림은 칸 사이를 미끄러지며 그려지므로(drawnPos), 테두리도 그려진 주인공 바로 앞 한 칸에 붙인다.
    // 도착한 칸(P.x) 기준으로 그리면 걷는 동안 두 칸 앞에 떠 보인다
    const me = drawnPos(P, now);
    const [x, y] = cellXY(me.x + (target % W) - P.x, me.y + Math.floor(target / W) - P.y).map(Math.round);
    // 농사 도구를 들었으면 바라보는 칸을 흰색으로 칠한다: [땅 갈기]·[물 주기] 버튼이 이 칸에 쓰인다 (쓸 수 없는 칸은 옅게)
    if (farmTool) {
      ctx.fillStyle = usable ? 'rgba(255,255,255,.32)' : 'rgba(255,255,255,.12)';
      ctx.fillRect(x, y, S, S);
    }
    mapCorners('White', x, y, S, S);
  }
  // 바라보는 바로 앞 칸에 사람이 서 있으면 흰 테두리: [말 걸기]가 그 사람에게 간다 (player/actions.ts talk)
  if (!CB && !G.dead && !P.gone && !G.sel) {
    const faced = facingUnit(G.npcs) ?? facingUnit(G.foes.filter((f) => !outOfSight(f)));
    if (faced && vis(faced.x, faced.y)) {
      const d = drawnPos(faced, now); // 그려진 자리에 붙인다 (걷는 중에 앞서 떠 보이지 않게)
      mapCorners('White', Math.round((d.x - camX) * S), Math.round((d.y - camY) * S), S, S);
    }
  }
  const sel = G.sel;
  if (sel && vis(sel.x, sel.y) && !CB) {
    const d = drawnPos(sel, now);
    mapCorners('White', Math.round((d.x - camX) * S), Math.round((d.y - camY) * S), S, S);
  }
  resetView(); // 지도 그리기 끝: 여기부터 화면에 붙는 것 (HUD, 창)
  if (look && !sleepRunning()) { // 바깥이면 빗줄기·눈송이·번개
    if (manaOn) drawFall(stage, G.weather, now, { camX, camY, cols, rows, S });
    else drawWeather(now);
  }
  const flash = look && !sleepRunning() && flashNear() ? skyFlashAt(now) : 0; // 폭발의 한 방: 가까이 있을 때만 화면이 한 번 번쩍인다
  if (flash) { ctx.fillStyle = `rgba(255,232,180,${0.55 * flash})`; ctx.fillRect(0, 0, BASE_W, BASE_H); }
  const leaves = look && manaOn && !sleepRunning() && !isWet(G.weather) && drawLeaves(stage, seasonOf(dayOf()), now, { camX, camY, cols, rows, S }, windyMill(G.weather), light.DL);
  if (look && !sleepRunning() && !isWet(G.weather) && !leaves) drawDrift(ctx, seasonOf(dayOf()), now, BASE_W, BASE_H, camPxX, camPxY, windyMill(G.weather), light.DL);

  // 자는 동안(player/sleepRun.ts): 지도를 어둡게 덮고 가운데에 'Z'를 띄운다. 위 HUD 시계는 밤이 흐르는 대로 돈다
  if (sleepRunning()) {
    ctx.fillStyle = 'rgba(6,8,20,.82)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);
    const dots = '.'.repeat(1 + (Math.floor(performance.now() / 400) % 3));
    const msg = `${sleepRunLabel()}${dots}`;
    text(msg, Math.round((BASE_W - textWidth(`${sleepRunLabel()}...`)) / 2), Math.round(BASE_H / 2) - 4, 9, '#c8cce8');
  }

  // ── 지도 위 정보와 창들 (나중에 그린 것이 위에 온다) ──
  if (!CB && !sleepRunning() && !G.dead) drawGuideArrow(drawnPos(P, now), now);
  if (!CB && !sleepRunning()) drawDisturbanceAlerts();
  drawHud();
  drawPanels();
  drawDialog();
  if (!lifeOpen()) drawEnding(); // 엔딩에서 연 인생 연대기는 엔딩 창 대신 보인다
  stage.finish();
}
