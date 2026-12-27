// 광장마을 Tiled 지도가 참조하는 타일셋 PNG, Mana Seed 묶음 PNG, 효과음 묶음(npm run sfx)이 모두 있는지 검사한다. 하나라도 없으면 실패한다.
//
//   node scripts/check-plaza-assets.mjs            로컬 복사본 public/assets/minifantasy/plaza/
//   node scripts/check-plaza-assets.mjs --remote   배포된 에셋 호스트 (주소는 ../vercel.json의 rewrite에서 읽는다)
//
// 유료 에셋은 깃에 없으므로 Vercel 빌드 서버에는 원본이 없다. 게임은 /assets/minifantasy/*를
// 별도 에셋 프로젝트로 넘겨 받아 온다(vercel.json rewrites). 그래서 배포 빌드는 --remote로
// 에셋 호스트에 파일이 실제로 올라가 있는지 확인한다.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PEOPLE_FILES } from '../src/game/render/manaCells.ts';
import { PLACE_FILES } from '../src/game/render/manaTown.ts';
import { SFX_PACK } from '../src/game/ui/sfxFiles.ts';

const root = join(import.meta.dirname, '..');
const tmx = readFileSync(join(root, '..', '등잔주-Tiled', '등잔주-광장마을.tmx'), 'utf8');
const files = [...tmx.matchAll(/<image\b[^>]*\bsource="([^"]+)"/g)].map(([, source]) => {
  const path = source.replaceAll('&amp;', '&');
  if (!path.startsWith('../Minifantasy-as/')) throw new Error('[plaza] 타일셋 경로 확인: ' + path);
  return 'plaza/' + path.slice('../Minifantasy-as/'.length);
});
if (!files.length) throw new Error('[plaza] 지도에서 타일셋을 찾지 못했다');
// 계절 타일셋(이름이 '계절 '로 시작)은 가을 원본 옆의 -spring/-summer/-winter 짝 파일도 있어야 한다 (render/stage.ts)
for (const [, attrs, source] of tmx.matchAll(/<tileset\b([^>]*)>\s*<image\b[^>]*\bsource="([^"]+)"/g)) {
  if (!/\bname="계절 /.test(attrs)) continue;
  const file = 'plaza/' + source.replaceAll('&amp;', '&').slice('../Minifantasy-as/'.length);
  for (const suf of ['-spring', '-summer', '-winter']) files.push(file.replace(/\.png$/, suf + '.png'));
}
const mana = [...PEOPLE_FILES.map((n) => `mana-seed/people/${n}.png`), ...PLACE_FILES.map((n) => `mana-seed/place/${n}.png`)];

files.push(SFX_PACK);

let missing;
let where;
if (process.argv.includes('--remote')) {
  const vercel = JSON.parse(readFileSync(join(root, '..', 'vercel.json'), 'utf8'));
  const rule = vercel.rewrites?.find((r) => r.source === '/assets/minifantasy/:path*');
  if (!rule) throw new Error('[plaza] vercel.json에 /assets/minifantasy rewrite가 없다');
  const host = rule.destination.replace(/\/:path\*$/, '');
  where = host;
  if (!vercel.rewrites.some((r) => r.source === '/mana-seed/:path*' && r.destination === `${host}/mana-seed/:path*`)) throw new Error('[plaza] vercel.json에 /mana-seed rewrite가 없다');
  const results = await Promise.all([...files, ...mana].map(async (file) => {
    const url = host + '/' + file.split('/').map(encodeURIComponent).join('/');
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const type = res.headers.get('content-type') || '';
      return res.ok && (file === SFX_PACK ? !type.startsWith('text/') : type.startsWith('image/png')) ? null : `${file} (${res.status} ${type})`;
    } catch (error) {
      return `${file} (${error.message})`;
    }
  }));
  missing = results.filter(Boolean);
} else {
  const dir = join(root, 'public', 'assets', 'minifantasy');
  where = dir;
  missing = [...files.filter((file) => !existsSync(join(dir, file))), ...mana.filter((file) => !existsSync(join(root, file)))];
}

if (missing.length) {
  console.error(`[plaza] 타일셋·소리 ${files.length}개와 Mana Seed ${mana.length}개 중 ${missing.length}개가 없다: ${where}`);
  for (const file of missing) console.error('  - ' + file);
  process.exit(1);
}
console.log(`[plaza] 타일셋·소리 ${files.length}개와 Mana Seed ${mana.length}개 모두 있음: ${where}`);
