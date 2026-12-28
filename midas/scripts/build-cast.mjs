// 전투 출연진 그림을 만든다: art/combat/idle/의 미드저니 대기 그림 → art/combat/cast/<id>.png
// 무엇이 누구인지는 src/game/battle/cast.json(번호·직업·성별·뒤집기·키 비율)이 정한다.
// 흰 배경을 지우고, 둘레를 잘라 발이 그림 바닥에 닿게 하고, 왼쪽을 보는 그림은 뒤집고, 키 900px로 줄인다.
// 공격·피격 그림 원본이 art/combat/attack/<id>-attack.png·<id>-hit.png(왼쪽을 보면 이름 끝에 _L)에 있으면
// art/combat/cast-attack/<id>.png·cast-hit/<id>.png도 만든다. 대기 그림과 같은 배율로 줄여 사람 키가 같고, 높이 900 그림 바닥에 발을 둔다
// (칼을 머리 위로 든 그림처럼 900을 넘으면 그만큼만 더 줄인다). 공격 원본 폴더는 대기 원본처럼 git에 넣지 않는다.
//
//   node scripts/build-cast.mjs            모두 다시 만든다
//   node scripts/build-cast.mjs knight-f-01 hunter-m-02   몇 장만
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const cast = JSON.parse(readFileSync(join(HERE, 'src/game/battle/cast.json'), 'utf8'));
const only = process.argv.slice(2);
const OUT = join(HERE, 'art/combat/cast');
const ATTACK_SRC = join(HERE, 'art/combat/attack');
/** 동작 이름 → 결과 폴더 */
const POSES = [['attack', join(HERE, 'art/combat/cast-attack')], ['hit', join(HERE, 'art/combat/cast-hit')]];
mkdirSync(OUT, { recursive: true });
for (const [, dir] of POSES) mkdirSync(dir, { recursive: true });
const CUT = join(HERE, 'scripts/cutout-art.mjs');
const HEIGHT = 900;

let n = 0;
const SKILL = join(HERE, 'art/combat/cast-skill');
mkdirSync(SKILL, { recursive: true });
const made = { attack: 0, hit: 0, skill: 0 };
/** 원본 파일 (제 것, 없으면 null). 왼쪽을 보면 _L */
const poseSrc = (id, pose) => {
  const right = join(ATTACK_SRC, `${id}-${pose}.png`);
  const left = join(ATTACK_SRC, `${id}-${pose}_L.png`);
  return existsSync(right) ? { file: right, flip: false } : existsSync(left) ? { file: left, flip: true } : null;
};
const cutPose = (name, dir, src, scale, hole, punch) => {
  const a = [CUT, src.file, join(dir, `${name}.png`), '--trim', '--scale', String(scale), '--canvas', String(HEIGHT)];
  if (src.flip) a.push('--flip');
  if (hole) a.push('--hole', String(hole));
  if (punch) a.push('--punch', punch);
  execFileSync(process.execPath, a, { stdio: 'pipe' });
};
for (const c of cast) {
  if (only.length && !only.includes(c.id)) continue;
  const args = [CUT, join(HERE, 'art/combat/idle', c.src), join(OUT, `${c.id}.png`), '--height', String(HEIGHT), '--trim', '--report'];
  if (c.flip) args.push('--flip');
  if (c.hole) args.push('--hole', String(c.hole)); // 흰 머리 같은 넓은 흰 부분을 구멍으로 지우지 않게 (cast.ts CastEntry.hole)
  const out = execFileSync(process.execPath, args, { encoding: 'utf8' });
  n++;
  // 대기 그림을 자른 키로 배율을 정한다 (공격 그림 원본도 같은 미드저니 틀이라 같은 배율이면 사람 키가 같다)
  const idleH = JSON.parse(out.split('\n')[0]).h;
  const scale = Math.min(1, HEIGHT / idleH);
  for (const [pose, dir] of POSES) {
    const src = poseSrc(c.id, pose);
    if (!src) continue;
    cutPose(c.id, dir, src, scale * (c.attackScale ?? 1), c.hole);
    made[pose]++;
  }
  // 기술마다 따로 그린 그림 (cast.ts CastEntry.skillArt)
  for (const [name, o] of Object.entries(c.skillArt ?? {})) {
    const src = poseSrc(c.id, name);
    if (!src) continue;
    cutPose(`${c.id}-${name}`, SKILL, src, scale * (o.scale ?? c.attackScale ?? 1), o.hole ?? c.hole, o.punch);
    made.skill++;
  }
}
// 제 원본이 없는 사람은 따로 오리지 않는다. 게임이 같은 직업·성별(또는 poseFrom) 그림을 함께 쓴다 (battle/cast.ts poseIds)
console.log(`출연진 그림 ${n}장 → art/combat/cast/, 공격 그림 ${made.attack}장 → cast-attack/, 피격 그림 ${made.hit}장 → cast-hit/, 기술 그림 ${made.skill}장 → cast-skill/`);
