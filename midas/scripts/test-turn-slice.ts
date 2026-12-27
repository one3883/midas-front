// 턴 나눠 돌기 (core/turn.ts): 여러 장면에 나눠 돈 세계가 한 번에 돈 세계와 똑같은지 하루(720턴)를 견준다.
// 같은 방법으로, 관전 모드(ui/watchMode.ts)의 카메라가 어디를 비추든 마을의 일이 같은지도 견준다.
// 마을 만들기 난수(core/random.ts rnd)는 프로그램이 켜질 때 정해지므로, 같은 마을을 두 번 얻으려고 자기 자신을 두 번 띄운다.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { continueTurn } from '../src/game/core/turn';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { cam } from '../src/game/render/screen';
import { followed, leaveClose, openRoom, panEye, toggleFollow } from '../src/game/ui/watchMode';
import { chronicleIdOf, newsRows, noticeNews, openNews } from '../src/game/ui/watchNews';
import { causeLines, chronicleLines, involvedLines } from '../src/game/village/chronicle';
import { closeRecord, openRecord } from '../src/game/ui/recordPanel';
import { B } from '../src/game/map/map';
import { startSlicedTurn, stepWorld } from '../src/game/world';

const TURNS = 720;

/** 한 턴마다 세계 상태를 지문 하나로 줄여 적는다 */
function play(sliced: boolean, watched = false) {
  seedEvents(777);
  initVillage();
  P.gone = true;
  if (watched) P.spectator = true;
  const standing = B.filter((b) => !b.gone); // 없앤 집은 번호만 남아 열어 볼 방이 없다
  let slices = 0;
  const marks: string[] = [];
  for (let i = 0; i < TURNS; i++) {
    if (watched) Object.assign(cam, { camX: (i * 7) % 190, camY: (i * 3) % 150, cols: 130, rows: 90 }); // 넓은 화면으로 온 마을을 훑는다
    if (watched) { // 주민을 고르고, 정보를 열고, 따라가고, 집 안을 본다
      const n = G.npcs[(i * 5) % G.npcs.length], b = standing[i % standing.length];
      G.sel = n;
      if (i % 4 === 0) { openRecord(n); closeRecord(); }
      if (i % 4 === 1 && followed() !== n) toggleFollow(n);
      if (i % 4 === 2) { panEye(3, 2); openRoom(b.warp?.exit ?? b.floors[0]); }
      if (i % 4 === 3) { leaveClose(); G.sel = null; }
      noticeNews(); // 큰일 알림을 받고, 눌러 비추고, 연대기와 원인을 읽는다
      for (const e of newsRows()) { openNews(e); causeLines(e); }
      chronicleLines();
      const told = chronicleIdOf(n);
      if (told !== undefined) involvedLines(told);
    }
    if (sliced) {
      assert.ok(startSlicedTurn(() => {}), `${i}번째 턴이 시작된다`);
      while (!continueTurn(() => false)) slices++;
    } else stepWorld();
    const state = [
      G.mins, G.tick, G.nextId, G.nextChronicleId, G.rumorFeed, G.animals, G.items,
      G.npcs.map((n) => [n.id, n.name, n.x, n.y, n.key, n.label, n.path, n.body, n.thoughts, n.home?.money, n.home?.hunger]),
      G.foes.map((f) => [f.kind, f.x, f.y, f.hp]),
    ];
    marks.push(createHash('sha1').update(JSON.stringify(state)).digest('hex'));
  }
  return { marks, next: eventRandom(), people: G.npcs.length, slices };
}

const mode = process.argv[2];
if (mode) {
  const out = play(mode === 'sliced', mode === 'watched');
  process.stdout.write(`\n@@${JSON.stringify(out)}`);
} else {
  const run = (kind: string) => new Promise<ReturnType<typeof play>>((resolve, reject) => {
    const child = spawn(process.execPath, [process.argv[1], kind], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('error', reject);
    child.on('close', (code) => (code ? reject(Error(`${kind} 실패 ${code}`)) : resolve(JSON.parse(text.slice(text.lastIndexOf('@@') + 2)))));
  });
  const [whole, sliced, watched] = await Promise.all([run('whole'), run('sliced'), run('watched')]);
  assert.ok(whole.people > 40 && sliced.slices > TURNS * 40, '한 턴을 사람마다 끊어 돈다');
  whole.marks.forEach((mark, i) => assert.equal(sliced.marks[i], mark, `${i}번째 턴이 같다`));
  assert.equal(sliced.next, whole.next, '난수를 뽑은 횟수도 같다');
  whole.marks.forEach((mark, i) => assert.equal(watched.marks[i], mark, `${i}번째 턴: 관전 카메라가 움직여도 마을의 일은 같다`));
  assert.equal(watched.next, whole.next, '관전 카메라는 난수를 뽑지 않는다');
  console.log('TURN SLICE PASSED:', { turns: TURNS, people: whole.people, slices: sliced.slices });
}
