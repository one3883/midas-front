// 유료 에셋 복사본(public/assets/minifantasy)과 묶은 Mana Seed 그림(mana-seed/people·place)을 별도 Vercel 에셋 프로젝트에 올린다.
// 게임 본체는 GitHub main에서 자동 배포되지만, 에셋은 깃에 없어서 이 스크립트로 직접 올려야 한다.
// 지도에 새 타일셋을 쓰거나 assets.json을 바꾸거나 npm run mana를 다시 돌렸으면 main에 합치기 전에 먼저 실행한다.
//
//   npm run deploy:assets   (Vercel CLI 로그인 필요: npx vercel login)
//
// 순서: 원본에서 복사 → 로컬 검사 → 업로드(production) → 배포 주소 검사
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'public', 'assets', 'minifantasy');
// midas-game-assets-one3883 프로젝트. ID는 비밀이 아니다(로그인한 계정만 배포할 수 있다)
const project = { VERCEL_ORG_ID: 'team_d9jO67ywEbXv1GOlxeAQILeo', VERCEL_PROJECT_ID: 'prj_gcUapa2LS3T27bLQrLGlDrFQPb4O' };

function run(command, args, env = {}) {
  const r = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(`[deploy:assets] 실패: ${command} ${args.join(' ')}`);
    process.exit(r.status || 1);
  }
}

run('node', ['scripts/copy-assets.mjs']);
// 게임이 쓰는 묶음만 올린다. 팩 원본(mana-seed/packs·zip)은 올리지 않는다
for (const part of ['people', 'place', 'relics']) {
  const from = join(root, 'mana-seed', part);
  if (part === 'relics' && !existsSync(from)) continue;
  const to = join(dir, 'mana-seed', part);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true, filter: (f) => !/\.[^.\\/]+$/.test(f.slice(root.length)) || f.endsWith('.png') });
}
run('node', ['scripts/check-plaza-assets.mjs']);
run('npx', ['--yes', 'vercel@latest', 'deploy', `"${dir}"`, '--prod', '--yes'], project);
run('node', ['scripts/check-plaza-assets.mjs', '--remote']);
