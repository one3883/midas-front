// 전투 출연진 그림을 만든다: art/combat/idle/의 미드저니 대기 그림 → art/combat/cast/<id>.png
// 무엇이 누구인지는 src/game/battle/cast.json(번호·직업·성별·뒤집기·키 비율)이 정한다.
// 흰 배경을 지우고, 둘레를 잘라 발이 그림 바닥에 닿게 하고, 왼쪽을 보는 그림은 뒤집고, 키 900px로 줄인다.
//
//   node scripts/build-cast.mjs            모두 다시 만든다
//   node scripts/build-cast.mjs knight-f-01 hunter-m-02   몇 장만
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const cast = JSON.parse(readFileSync(join(HERE, 'src/game/battle/cast.json'), 'utf8'));
const only = process.argv.slice(2);
const OUT = join(HERE, 'art/combat/cast');
mkdirSync(OUT, { recursive: true });

let n = 0;
for (const c of cast) {
  if (only.length && !only.includes(c.id)) continue;
  const args = [join(HERE, 'scripts/cutout-art.mjs'), join(HERE, 'art/combat/idle', c.src), join(OUT, `${c.id}.png`), '--height', '900', '--trim'];
  if (c.flip) args.push('--flip');
  execFileSync(process.execPath, args, { stdio: 'pipe' });
  n++;
}
console.log(`출연진 그림 ${n}장 → art/combat/cast/`);
