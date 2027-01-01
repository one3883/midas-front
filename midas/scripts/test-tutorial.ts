// 새 게임 길잡이 (prologue/tutorial.ts): 여관 게시판 → 지름길 도적 → 품삯. 어디서도 막히지 않고, 옛 저장에는 걸리지 않는다
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import { initVillage } from '../src/game/initVillage';
import { I, OUTDOOR_H, innH, lordH, pass, stairWay, warpIn, warpOut } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { talk } from '../src/game/player/actions';
import { P } from '../src/game/player/player';
import { endPrologue, startChapter6 } from '../src/game/prologue/ch6';
import { STORY } from '../src/game/rules/storySwitch';
import { scholarObjective, scholarOverhears, scholarTurn } from '../src/game/prologue/scholar';
import { guideWay, startTutorial, tutorialOn } from '../src/game/prologue/tutorial';
import { bagGear, putOnGear, takeOffGear, wornGear } from '../src/game/player/gearBag';
import { expLevel } from '../src/game/rules/experience';
import { jobNow } from '../src/game/rules/relicArms';
import { QUEST_SIGN, signFront, signNear } from '../src/game/rules/wayfinding';
import { loadGame, saveGame } from '../src/game/save';
import { dialogOpen } from '../src/game/ui/choice';
import { objectiveJournal } from '../src/game/ui/objective';
import { boardPapers, collectPay, dropQuest, isHunt, questMidnight, questObjective, questWon, takeQuest, todaysPapers, whyNot } from '../src/game/village/questBoard';
import { postFought, postManned, southwestPostsTurn } from '../src/game/village/southwestPosts';

const DAY = 1440, CUT = POSTS.find((p) => p.id === 'shortcut')!;
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
G.gameSeed = 412;
initVillage();
startChapter6();
// 받은 장비는 가방에 먼저 들어간다. 나무 롱소드를 가방에서 끼우면 경험 0의 기사(원작의 성전사)다 (2027-01-01)
assert.deepEqual([wornGear('weapon'), bagGear().map((g) => g.key), P.weaponTier?.longsword], [null, ['gear:longsword'], 0]);
putOnGear(bagGear()[0], false);
assert.deepEqual([jobNow(P), P.gear?.weapon, expLevel(P), bagGear().length], ['knight', 'longsword', 0, 0]);
takeOffGear('weapon', false);
const side = (id: string) => objectiveJournal().side.find((g) => g.id === id);

// 옛 저장(길잡이 필드가 없는 판): 전과 똑같다
assert.equal(P.tutorial, undefined);
assert.ok(!tutorialOn() && !guideWay() && !side('tutorial') && side('cropGoal'));
assert.deepEqual(boardPapers(), todaysPapers());
G.paused = false;
saveGame();
const old = new Map(store);

startTutorial();
assert.ok(dialogOpen(), '나레이션으로 알린다');
G.paused = false;
assert.ok(tutorialOn());
loadGame(); // 길잡이를 켠 판에서 옛 저장을 불러와도 길잡이가 묻어 오지 않는다
assert.equal(P.tutorial, undefined);
startTutorial();
G.paused = false;

// 맡기 전: 게시판에 한 장, 도적은 아직 없고, 다른 일행은 이 자리를 고르지 못한다. 작물 목표는 나중이다
assert.ok(side('tutorial')?.urgent && !side('cropGoal'));
for (let d = 0; d < 30; d++) {
  assert.deepEqual(boardPapers().map((q) => q.id), ['shortcut']);
  assert.ok(isHunt(boardPapers()[0]) && whyNot(boardPapers()[0]) === null);
  assert.ok(!postManned(CUT) && !todaysPapers().some((q) => q.id === 'shortcut'), '토벌대가 먼저 들고 나갈 수 없다');
  G.mins += DAY;
}
G.mins -= 30 * DAY;

// 화살표를 따라가면 집에서 게시판까지 걸린다. 문에서는 문 쪽으로 한 걸음 더 간다
const walk = (stop: () => boolean) => {
  const warps: number[] = [];
  for (let n = 0; n < 3000 && !stop(); n++) {
    const way = guideWay();
    assert.ok(way, `(${P.x}, ${P.y})에서 갈 곳을 안다`);
    const here = I(P.x, P.y), to = warpIn.get(here) ?? warpOut.get(here);
    if (to && way.mark.x === P.x && way.mark.y === P.y) {
      const [dx, dy] = way.dir;
      assert.ok((stairWay.get(here) ?? [warpIn.has(here) ? [0, -1] : [0, 1]]).some(([x, y]) => x === dx && y === dy));
      warps.push(here);
      [P.x, P.y] = to;
      continue;
    }
    // 가리키는 쪽 여섯 칸 앞까지는 길 위의 칸이다. 거기로 옮겨 가며 따라간다
    [P.x, P.y] = [P.x + way.dir[0], P.y + way.dir[1]];
    assert.ok(pass(P.x, P.y) || warpIn.has(I(P.x, P.y)) || warpOut.has(I(P.x, P.y)));
  }
  assert.ok(stop(), '끝까지 닿는다');
  return warps;
};
const doors = walk(() => signNear(P) === QUEST_SIGN && !guideWay());
assert.equal(doors.length, 2, '집을 나서고 여관에 든다');
assert.equal(doors[1], I(...innH.door));

// 토벌대가 곁에 서 있어도 게시판을 보고 [말 걸기]를 누르면 사람이 아니라 게시판이 열린다 (이 판에는 화면이 없어 창을 만들려는 데까지만 본다)
const beside = G.npcs.find((n) => !n.outsider)!, was = [beside.x, beside.y] as const;
[beside.x, beside.y] = [P.x + 1, P.y];
P.facing = [0, -1];
assert.throws(talk, /document/);
[beside.x, beside.y] = was;

// 맡기: 영주 금고가 비어도 막히지 않고 품삯은 20닢 그대로다
const cash = lordH.money;
lordH.money = 5;
assert.ok(takeQuest('shortcut'));
assert.equal(lordH.money, -15);
lordH.money = cash - 20;
assert.ok(!side('tutorial') && side('quest'));
assert.ok(!questObjective()!.next.includes('오늘까지'));
// 놓았다가 다시 맡을 수 있다
assert.ok(dropQuest() && lordH.money === cash && side('tutorial') && takeQuest('shortcut'));

// 자정이 몇 번 지나도, 저장했다 불러와도, 해가 바뀌어도 그대로다
for (let d = 0; d < 5; d++) { G.mins += DAY; questMidnight(); assert.equal(G.questBoard?.taken?.id, 'shortcut'); assert.ok(postManned(CUT)); }
saveGame();
loadGame();
assert.ok(tutorialOn() && G.questBoard?.taken?.id === 'shortcut');
endPrologue();
G.paused = false;
assert.equal(P.story, 'main');
assert.ok(tutorialOn() && postManned(CUT));

// 학자는 길잡이가 끝날 때까지 나타나지 않는다 (성 밖 한낮)
const noon = () => { G.mins = Math.floor(G.mins / DAY) * DAY + 12 * 60; };
noon();
// 화살표: 여관 → 남문 → 지름길. 굴이나 남의 집을 지나지 않는다
const out = walk(() => P.x >= CUT.rect[0] && P.y >= CUT.rect[1] && P.x <= CUT.rect[2] && P.y <= CUT.rect[3]);
assert.equal(out.length, 1, '여관만 나서면 된다');
assert.ok(P.y < OUTDOOR_H);
assert.equal(guideWay(), null, '다 오면 화살표가 꺼진다');
southwestPostsTurn();
assert.equal(G.foes.filter((f) => f.post === 'shortcut').length, 4, '도적 넷이 기다린다');
STORY.scholar = true; // 줄기를 다시 켜도 길잡이 동안은 막힌다
scholarTurn(12 * 60);
scholarOverhears();
assert.equal(G.scholarStage ?? 0, 0);
assert.equal(scholarObjective(), null);
STORY.scholar = false;
scholarTurn(12 * 60);
assert.ok(G.scholarStage === 0 && scholarObjective() === null, '지금 이야기의 학자도 길잡이 동안은 오지 않는다');

// 이기면 어디서든 화살표가 없고 의뢰 목표만 남는다. 게시판에서 품삯을 받으면 끝난다
const mine = G.foes.filter((f) => f.post === 'shortcut');
postFought(mine, true, mine);
questWon('shortcut');
assert.ok(!postManned(CUT) && tutorialOn() && boardPapers()[0].id === 'shortcut');
assert.equal(guideWay(), null, '이긴 자리에서 화살표가 없다');
assert.ok(questObjective()!.next.includes('품삯 20닢'), '돌아갈 곳은 의뢰 목표가 알려 준다');
[P.x, P.y] = [P.x + 20, P.y + 5];
assert.equal(guideWay(), null, '걸어 나와도 없다');
[P.x, P.y] = signFront(QUEST_SIGN)!;
assert.equal(guideWay(), null);
const purse = G.money;
assert.equal(collectPay(), 20);
assert.equal(G.money, purse + 20);
assert.equal(P.tutorial, 'done');
assert.ok(!guideWay() && !side('tutorial') && side('cropGoal'));
assert.deepEqual(boardPapers(), todaysPapers(), '게시판이 원래대로 돌아온다');
assert.ok(!postManned(CUT), '오늘 치운 자리는 비어 있다');
const seen = new Set(Array.from({ length: 40 }, (_, d) => postManned(CUT, Math.floor(G.mins / DAY) + 1 + d)));
assert.equal(seen.size, 2, '그 뒤로는 나온 날과 안 나온 날이 있다');
assert.ok(scholarObjective()?.includes('성 밖'), '길잡이가 끝나면 학자를 만나러 갈 수 있다 (2027-01-01)');
STORY.scholarMeet = false;
assert.equal(scholarObjective(), null, '만남을 끄면 열리지 않는다');
STORY.scholarMeet = true;
saveGame();
loadGame();
assert.equal(P.tutorial, 'done');

for (const [k, v] of old) store.set(k, v);
loadGame();
assert.equal(P.tutorial, undefined, '옛 저장은 길잡이 없이 이어진다');
console.log('새 게임 길잡이 통과');
