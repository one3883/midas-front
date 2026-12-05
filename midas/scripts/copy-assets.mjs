// assets.json에 적힌 Minifantasy 파일만 public/assets/minifantasy/로 복사한다.
// 원본(../Minifantasy-as)은 읽기만 한다. 복사본 폴더는 .gitignore의 assets/에 걸려 깃에 올라가지 않는다.
// 원본 폴더가 없는 컴퓨터에서는 건너뛴다 (그러면 게임 그림이 비어 보인다).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = join(import.meta.dirname, '..');
const cfg = JSON.parse(readFileSync(join(root, 'assets.json'), 'utf8'));
const src = join(root, cfg.sourceRoot);
const out = join(root, cfg.outRoot);

if (!existsSync(src)) {
  console.warn(`[assets] 원본 폴더가 없다: ${src} — 복사를 건너뛴다`);
  process.exit(0);
}

let n = 0;
function copy(from, to) {
  const a = join(src, from);
  const b = join(out, to);
  if (!existsSync(a)) throw new Error(`[assets] 원본 파일이 없다: ${from}`);
  mkdirSync(dirname(b), { recursive: true });
  copyFileSync(a, b);
  n++;
}

// UI 시트
for (const img of Object.values(cfg.images)) copy(img.src, img.out);

// 초상화 조각: assets.json의 목록을 조합한 파일만
const p = cfg.portraits;
const files = [];
for (const s of p.skins) {
  files.push(`human/human_${s}_base.png`, `human/human_${s}_ears_normal.png`);
  for (const k of p.noses) files.push(`human/human_${s}_nose_${k}.png`);
  for (const k of p.mouths) files.push(`human/human_${s}_mouth_${k}.png`);
  for (const k of p.eyes) files.push(`human/human_eyes/human_eyes_${s}_${k}_1.png`);
}
for (const c of p.hairColors) {
  for (const k of p.hairStyles) if (k !== 'bald') files.push(`common/common_hair_${c}_${k}.png`);
  for (const k of p.brows) files.push(`common/common_brows_${c}_${k}.png`);
  for (const k of p.beards) files.push(`common/common_beard_${c}_${k}.png`);
  for (const k of p.moustaches) files.push(`common/common_moustache_${c}_${k}.png`);
}
for (const k of p.clothes) files.push(`common/common_clothes_${k}.png`);
for (const k of p.hats) files.push(`common/common_hat_${k}.png`);
for (const k of p.bgs) files.push(`common/common_bg_${k}.png`);
for (const f of files) copy(join(p.srcDir, f), join(p.out, f.split('/').pop()));

// 지도 그림
for (const [k, img] of Object.entries(cfg.world)) if (!k.startsWith('_')) copy(img.src, img.out);

// Tiled 마을이 참조하는 시트만 게임 자산으로 복사한다.
const townDir = join(root, '..', '등잔주-Tiled');
const townXml = readFileSync(join(townDir, '등잔주-광장마을.tmx'), 'utf8');
for (const [, image] of townXml.matchAll(/<image\b[^>]*\bsource="([^"]+)"/g)) {
  const file = relative(src, resolve(townDir, image.replaceAll('&amp;', '&')));
  if (file.startsWith('..' + sep)) throw new Error('마을 타일셋 경로 확인: ' + file);
  copy(file, join('plaza', file));
}

// 적 그림: creatures/<이름>_<idle|walk|die>.png
for (const [k, c] of Object.entries(cfg.creatures)) {
  if (k.startsWith('_')) continue;
  for (const a of ['idle', 'walk', 'attack', 'die']) if (c[a]) copy(c[a], `creatures/${k}_${a}.png`);
}

// 사람 조각: Idle·Walk 폴더의 사람(Human) 몸과 모든 옷·머리 조각. 엘프·오크 몸은 뺀다
const npcSrc = join(src, cfg.npc.srcDir);
function walk(dir, fn) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, fn);
    else if (e.name.endsWith('.png')) fn(p, e.name);
  }
}
for (const anim of cfg.npc.anims) {
  walk(join(npcSrc, anim), (p, name) => {
    if (/_(Elf|Orc)_/.test(name)) return;
    copy(relative(src, p), join(cfg.npc.out, anim, name.replace(/ /g, '')));
  });
}

console.log(`[assets] ${n}개 복사 → ${cfg.outRoot}`);
