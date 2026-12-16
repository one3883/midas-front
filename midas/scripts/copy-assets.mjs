// assets.json에 적힌 Minifantasy 파일만 public/assets/minifantasy/로 복사한다.
// 원본(../Minifantasy-as)은 읽기만 한다. 복사본 폴더는 .gitignore의 assets/에 걸려 깃에 올라가지 않는다.
// 원본 폴더가 없는 컴퓨터에서는 건너뛴다 (그러면 게임 그림이 비어 보인다).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { PNG } from 'pngjs';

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
for (const [k, img] of Object.entries(cfg.world)) if (!k.startsWith('_') && !img.generated) copy(img.src, img.out);

// Wild West Town Store (잡화점 외형): 투명 배경 레이어들을 80x112 로 합성
{
  const layerDir = join(src, 'Minifantasy_Wild_West_Town_v1.0/Minifantasy_Wild_West_Town_Assets/Premade/Premade_Exterior/Separate_Layers');
  const layerNames = [
    'Premade_Exterior_g-shadows_1.png',
    'Premade_Exterior_l-floor.png',
    'Premade_Exterior_k-walls.png',
    'Premade_Exterior_j-doors_windows.png',
    'Premade_Exterior_i-props.png',
    'Premade_Exterior_h-frame.png',
    'Premade_Exterior_f-porch.png',
    'Premade_Exterior_e-railing.png',
    'Premade_Exterior_d-roof.png',
    'Premade_Exterior_c-facade.png',
    'Premade_Exterior_b-signs.png',
  ];
  const sx = 166, sy = 49, cw = 76, w = 80, h = 112, padX = 2;
  const outPng = new PNG({ width: w, height: h });
  for (const name of layerNames) {
    const p = join(layerDir, name);
    if (!existsSync(p)) continue;
    const im = PNG.sync.read(readFileSync(p));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < cw; x++) {
        const si = ((sy + y) * im.width + (sx + x)) * 4;
        const sa = im.data[si + 3] / 255;
        if (sa <= 0) continue;
        const di = (y * w + (x + padX)) * 4;
        const da = outPng.data[di + 3] / 255;
        const oa = sa + da * (1 - sa);
        if (oa > 0) {
          for (let c = 0; c < 3; c++) {
            outPng.data[di + c] = Math.round((im.data[si + c] * sa + outPng.data[di + c] * da * (1 - sa)) / oa);
          }
          outPng.data[di + 3] = Math.round(oa * 255);
        }
      }
    }
  }
  const dest = join(out, 'world/wild_west_store.png');
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, PNG.sync.write(outPng));
  n++;
}

// Minifantasy Medieval City 2층 중앙 여관 (central_inn.png 176x128) 합성
{
  const mcDir = join(src, 'Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Premade/Premade_Exterior/Separate_Layers');
  const mcLayerNames = [
    'Premade_Exterior_n-fences.png',
    'Premade_Exterior_m-walls_1.png',
    'Premade_Exterior_l-stairs_and_terraces_1.png',
    'Premade_Exterior_k-walls_2.png',
    'Premade_Exterior_j-stairs_and_terraces_2.png',
    'Premade_Exterior_i-props.png',
    'Premade_Exterior_h-roof.png',
    'Premade_Exterior_g-turrets_and_annexes.png',
    'Premade_Exterior_f-chimneys.png',
  ];
  const mcLayers = mcLayerNames.map((name) => {
    const p = join(mcDir, name);
    return existsSync(p) ? PNG.sync.read(readFileSync(p)) : null;
  });
  const W_INN = 176;
  const H_INN = 128;
  const innPng = new PNG({ width: W_INN, height: H_INN });
  const blitMc = (im, sx, sy, dx, dy) => {
    if (!im || sx < 0 || sy < 0 || sx >= im.width || sy >= im.height || dx < 0 || dy < 0 || dx >= W_INN || dy >= H_INN) return;
    const si = (sy * im.width + sx) * 4;
    const sa = im.data[si + 3] / 255;
    if (sa <= 0) return;
    const di = (dy * W_INN + dx) * 4;
    const da = innPng.data[di + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa > 0) {
      for (let c = 0; c < 3; c++) {
        innPng.data[di + c] = Math.round((im.data[si + c] * sa + innPng.data[di + c] * da * (1 - sa)) / oa);
      }
      innPng.data[di + 3] = Math.round(oa * 255);
    }
  };
  const stampMc = (sx0, sy0, sw, sh, dx0, dy0, opts = {}) => {
    const skipIdx = opts.skipIdx || new Set();
    const skipEdgeX = opts.skipEdgeX || new Set();
    mcLayers.forEach((im, idx) => {
      if (!im || skipIdx.has(idx)) return;
      for (let y = 0; y < sh; y++) {
        const sy = sy0 + y;
        if (opts.onlyTurretTop && sy < 200 && idx !== 7) continue;
        for (let x = 0; x < sw; x++) {
          const sx = sx0 + x;
          if (skipEdgeX.has(sx) && (idx === 1 || idx === 3 || idx === 6)) continue;
          blitMc(im, sx, sy, dx0 + x, dy0 + y);
        }
      }
    });
  };
  // 왼쪽·오른쪽 2층 날개 + 가운데 쌍첨탑 본관 (정문 중앙 x=88이 여관 문 [158,130]에 맞음)
  stampMc(528, 208, 8, 96, 4, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(584, 208, 16, 96, 12, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(584, 208, 16, 96, 28, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(584, 208, 16, 96, 44, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(584, 208, 16, 96, 132, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(584, 208, 16, 96, 148, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(600, 208, 8, 96, 164, 32, { skipIdx: new Set([5, 7, 8]) });
  stampMc(528, 176, 80, 128, 56, 0, { onlyTurretTop: true, skipEdgeX: new Set([528, 607]) });
  stampMc(520, 224, 8, 80, 0, 48, { skipIdx: new Set([0, 1, 2, 3, 4, 6, 7, 8]) });
  stampMc(608, 224, 8, 80, 168, 48, { skipIdx: new Set([0, 1, 2, 3, 4, 6, 7, 8]) });
  stampMc(536, 296, 16, 10, 20, 120, { skipIdx: new Set([0, 1, 2, 3, 4, 6, 7, 8]) });
  stampMc(592, 292, 16, 14, 152, 116, { skipIdx: new Set([0, 1, 2, 3, 4, 6, 7, 8]) });
  const innDest = join(out, 'world/central_inn.png');
  mkdirSync(dirname(innDest), { recursive: true });
  writeFileSync(innDest, PNG.sync.write(innPng));
  n++;
}

// Minifantasy Farm 외양간(farm_barn.png 58x54) & 작은 닭장(farm_coop.png 34x44) 합성
{
  const ft = PNG.sync.read(readFileSync(join(src, 'Minifantasy_Farm_v3.0/Minifantasy_Farm_Assets/Tileset/Minifantasy_FarmTileset.png')));
  const blit = (dst, sx, sy, sw, sh, dx, dy) => {
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const si = ((sy + y) * ft.width + (sx + x)) * 4;
        const sa = ft.data[si + 3] / 255;
        if (sa <= 0) continue;
        const tx = dx + x, ty = dy + y;
        if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
        const di = (ty * dst.width + tx) * 4;
        const da = dst.data[di + 3] / 255;
        const oa = sa + da * (1 - sa);
        if (oa > 0) {
          for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round((ft.data[si + c] * sa + dst.data[di + c] * da * (1 - sa)) / oa);
          dst.data[di + 3] = Math.round(oa * 255);
        }
      }
    }
  };
  // 큰 빨간 외양간 (58x54): 뒷벽·창문·문 위에 지붕 얹기
  const barn = new PNG({ width: 58, height: 54 });
  blit(barn, 224, 112, 24, 16, 17, 20); // 박공 윗벽
  blit(barn, 224, 72, 24, 8, 17, 14);
  blit(barn, 160, 112, 16, 16, 5, 36); // 왼쪽 벽
  blit(barn, 168, 112, 16, 16, 37, 36); // 오른쪽 벽
  blit(barn, 256, 104, 32, 24, 13, 28); // 중앙 X자 마굿간 큰 문
  blit(barn, 192, 64, 8, 8, 9, 34); // 왼쪽 창
  blit(barn, 208, 64, 8, 8, 41, 34); // 오른쪽 창
  blit(barn, 227, 12, 58, 38, 0, 0); // 지붕
  writeFileSync(join(out, 'world/farm_barn.png'), PNG.sync.write(barn));
  n++;

  // 작은 닭장 (34x44)
  const coop = new PNG({ width: 34, height: 44 });
  blit(coop, 160, 112, 24, 16, 5, 24);
  blit(coop, 224, 112, 24, 16, 5, 24);
  blit(coop, 163, 12, 34, 40, 0, 0);
  writeFileSync(join(out, 'world/farm_coop.png'), PNG.sync.write(coop));
  n++;
}

// 작물 시트 넓히기: 원본 crops.png(240×88) 아래에 색만 바꾼 작물 줄을 붙인다.
// 한 줄은 원본 한 작물 줄(그룹 너비 80, 높이 16)을 같은 x 자리에 그대로 옮긴 것이라
// crops.json의 growthX·harvestX는 원본 작물과 같은 값을 쓰고 y만 새 줄을 가리킨다.
// 새 줄 y = 88, 104, 120, … (CROP_EXTRA 순서). 줄을 끼워 넣지 말고 끝에만 붙인다.
{
  const sheet = PNG.sync.read(readFileSync(join(out, 'world/crops.png')));
  // from: [그룹 x0, 원본 y], hue: [바꿀 색상 범위 시작°, 끝°] → to°, sat·lit는 채도·밝기 곱
  // headIcon: 다 자란 그림의 윗부분(꽃)을 거둔 것 아이콘 칸에 복사한다
  const CROP_EXTRA = [
    { name: '봄냉이(상추)', from: [80, 64], hue: [60, 200], to: 85, sat: 0.85, lit: 0.82 },
    { name: '들완두(가지)', from: [0, 16], hue: [250, 330], to: 95, sat: 0.9, lit: 1.35 },
    { name: '이슬작약(해바라기)', from: [80, 16], hue: [25, 65], to: 335, sat: 0.95, lit: 1.1, minSat: 0.45, headIcon: [128, 4] },
    { name: '덩굴콩(딸기)', from: [0, 32], hue: [330, 25], to: 280, sat: 0.7, lit: 1.0 },
    // 한 계절 작물(비율 2.0). 원본 호박·토마토·고추·상추 줄은 나중 여름·가을 작물 몫으로 남긴다
    { name: '꿀수박(호박)', from: [0, 0], hue: [10, 50], to: 105, sat: 0.85, lit: 0.85 },
    { name: '백도라지(비트)', from: [0, 48], hue: [300, 20], to: 275, sat: 0.3, lit: 1.7 },
    // 마늘은 흰빛이라 채도가 거의 없다: minSat 0으로 흰 부분까지 잡고 satAdd로 누런 기를 더한다. 잎(초록)은 그대로
    { name: '눈인삼(마늘)', from: [160, 32], hue: [170, 75], to: 38, sat: 1, satAdd: 0.45, lit: 0.95, minSat: 0 },
    // 하룻밤 씨앗 아이콘이 원본 해바라기 씨앗 봉투를 빌려 쓰므로, 금빛해바라기는 따로 진한 금빛 줄을 둔다
    { name: '금빛해바라기(해바라기)', from: [80, 16], hue: [15, 70], to: 36, sat: 1.5, satAdd: 0.2, lit: 0.95, minSat: 0.08 },
    // 원본 시트에 버섯이 없다: 감자 줄에서 씨앗 칸만 빌리고, 자람·거둔 것 칸은 Gloom Hollows 소품의
    // 작은 보라 버섯을 줄여 붙인 뒤 갈색(송이)으로 칠한다. box는 Props.png 안 [x, y, w, h], shrink는 줄이는 배수
    {
      name: '분지송이(버섯 소품)', from: [160, 0], hue: [270, 345], to: 26, sat: 1.1, satAdd: 0.1, lit: 1.05,
      clear: [32, 40, 48, 64],
      paste: [
        { box: [929, 112, 15, 8], shrink: 2, cell: 32 },
        { box: [876, 102, 14, 18], shrink: 2, cell: 40 },
        { box: [853, 97, 16, 23], shrink: 2, cell: 48 },
        { box: [904, 101, 14, 19], shrink: 3, cell: 64 },
      ],
    },
    // 하늘줄기(y 232): 옥수수 줄기를 하늘빛으로. 다 자란 줄기는 게임이 위로 길게 이어 그린다 (render/ground.ts skyStalkImg)
    { name: '하늘줄기(옥수수)', from: [80, 32], hue: [40, 170], to: 185, sat: 0.8, lit: 1.15 },
    // 한몸박(y 248): 호박을 희누런 박 빛으로. 합쳐진 큰 박은 게임이 따로 그린다 (render/ground.ts bigGourdImg)
    { name: '한몸박(호박)', from: [0, 0], hue: [10, 50], to: 50, sat: 0.5, lit: 1.3 },
  ];
  const gloomProps = PNG.sync.read(readFileSync(join(src, 'Minifantasy_Gloom_Hollows_v1.0/Minifantasy_Gloom_Hollows_Assets/Props/Props.png')));
  const H0 = sheet.height;
  const big = new PNG({ width: sheet.width, height: H0 + CROP_EXTRA.length * 16 });
  sheet.data.copy(big.data, 0, 0, sheet.data.length);
  const rgb2hsl = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const hsl2rgb = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r, g, b].map((v) => Math.round((v + m) * 255));
  };
  const inHue = (h, [a, b]) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
  CROP_EXTRA.forEach((e, k) => {
    const [x0, sy] = e.from, dy = H0 + k * 16;
    const px = (x, y) => (y * big.width + x) * 4;
    for (let y = 0; y < 16; y++) for (let x = x0; x < x0 + 80; x++) big.data.copy(big.data, px(x, dy + y), px(x, sy + y), px(x, sy + y) + 4);
    // clear: 빌려 온 줄에서 쓰지 않을 칸(그룹 안 x)을 투명하게 비운다
    for (const cx of e.clear ?? []) for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) big.data.fill(0, px(x0 + cx + x, dy + y), px(x0 + cx + x, dy + y) + 4);
    // paste: 다른 시트의 그림을 shrink배 줄여 칸 아래·가운데에 붙인다.
    // 줄일 때 shrink×shrink 칸에서 가장 많이 나온 불투명 색을 골라 원래 팔레트를 지킨다
    for (const p of e.paste ?? []) {
      const [bx, by, bw, bh] = p.box, k = p.shrink;
      const w = Math.ceil(bw / k), h = Math.ceil(bh / k);
      const ox = x0 + p.cell + Math.floor((8 - w) / 2), oy = dy + 16 - h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const votes = new Map();
        for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) {
          const sx = bx + x * k + xx, sy2 = by + y * k + yy;
          if (sx >= bx + bw || sy2 >= by + bh) continue;
          const si = (sy2 * gloomProps.width + sx) * 4;
          if (gloomProps.data[si + 3] < 128) continue;
          const key = gloomProps.data.readUInt32BE(si);
          votes.set(key, (votes.get(key) ?? 0) + 1);
        }
        if (!votes.size) continue;
        const best = [...votes].sort((a, b) => b[1] - a[1])[0][0];
        big.data.writeUInt32BE(best, px(ox + x, oy + y));
      }
    }
    if (e.headIcon) {
      // 거둔 것 칸(x0+64)의 아래 8줄을 비우고, 다 자란 그림 윗부분 8줄을 넣는다
      const [hx, hy] = e.headIcon;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const d = px(x0 + 64 + x, dy + 8 + y);
        big.data.copy(big.data, d, px(hx + x, dy + hy + y), px(hx + x, dy + hy + y) + 4);
      }
    }
    for (let y = 0; y < 16; y++) for (let x = x0; x < x0 + 80; x++) {
      const i = px(x, dy + y);
      if (!big.data[i + 3]) continue;
      const [h, s, l] = rgb2hsl(big.data[i], big.data[i + 1], big.data[i + 2]);
      if (s < (e.minSat ?? 0.2) || !inHue(h, e.hue)) continue;
      const [r, g, b] = hsl2rgb(e.to, Math.min(1, s * e.sat + (e.satAdd ?? 0)), Math.min(0.92, l * e.lit));
      big.data[i] = r; big.data[i + 1] = g; big.data[i + 2] = b;
    }
  });
  writeFileSync(join(out, 'world/crops.png'), PNG.sync.write(big));
  n++;
}

// Tiled 마을이 참조하는 시트만 게임 자산으로 복사한다.
const townDir = join(root, '..', '등잔주-Tiled');
const townXml = readFileSync(join(townDir, '등잔주-광장마을.tmx'), 'utf8');
for (const [, image] of townXml.matchAll(/<image\b[^>]*\bsource="([^"]+)"/g)) {
  const file = relative(src, resolve(townDir, image.replaceAll('&amp;', '&')));
  if (file.startsWith('..' + sep)) throw new Error('마을 타일셋 경로 확인: ' + file);
  copy(file, join('plaza', file));
  // 계절마다 따로 그린 아틀라스(-spring/-summer/-winter)는 tmx가 가을 원본만 가리키므로 짝 파일도 함께 복사한다
  for (const suf of ['-spring', '-summer', '-winter']) {
    const sib = file.replace(/\.png$/, suf + '.png');
    if (existsSync(join(src, sib))) copy(sib, join('plaza', sib));
  }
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

// 직업별 전용 NPC (A Myriad of NPCs Premade_NPCs) + 갑옷 경비·전사 (True Heroes)
const premadeRoles = ['Alchemist', 'Blacksmith', 'Butcher', 'Carpenter', 'Cooker', 'Dyer', 'Furrier', 'Jeweller', 'Tailor'];
for (const r of premadeRoles) {
  const dir = `Minifantasy_AMyriadOfNPCs_v.1.0/Minifantasy_NPCs_Assets/Premade_NPCs/${r}`;
  for (const a of ['Idle', 'Walk', 'Die']) {
    copy(`${dir}/Minifantasy_NPCs${r}${a}.png`, `npc_roles/${r.toLowerCase()}_${a.toLowerCase()}.png`);
  }
}
const heroRoles = {
  guardian: {
    idle: 'Minifantasy_True_Heroes_V_v1.0/Minifantasy_True_Heroes_V_Assets/Guardian/General_Animations/1_Shield/Idle_1_Shield.png',
    walk: 'Minifantasy_True_Heroes_V_v1.0/Minifantasy_True_Heroes_V_Assets/Guardian/General_Animations/1_Shield/Walk_1_Shield.png',
    die: 'Minifantasy_True_Heroes_V_v1.0/Minifantasy_True_Heroes_V_Assets/Guardian/General_Animations/1_Shield/Die_1_Shield.png',
  },
  paladin: {
    idle: 'Minifantasy_True_Heroes_II_v1.0/Minifantasy_True_Heroes_II_Assets/Paladin/General_Animations/PaladinIdle.png',
    walk: 'Minifantasy_True_Heroes_II_v1.0/Minifantasy_True_Heroes_II_Assets/Paladin/General_Animations/PaladinWalk.png',
    die: 'Minifantasy_True_Heroes_II_v1.0/Minifantasy_True_Heroes_II_Assets/Paladin/General_Animations/PaladinDie.png',
  },
  fighter: {
    idle: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Fighter/General_Animations/Figther_Idle.png',
    walk: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Fighter/General_Animations/Figther_walk.png',
    die: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Fighter/General_Animations/Figther_Die.png',
  },
  ranger: {
    idle: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Ranger/General_Animations/Ranger_Idle.png',
    walk: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Ranger/General_Animations/Ranger_walk.png',
    die: 'Minifantasy_True_Heroes_III_v1.1/Minifantasy_True_Heroes_III_Assets/Ranger/General_Animations/Ranger_Die.png',
  },
};
for (const [k, files] of Object.entries(heroRoles)) {
  copy(files.idle, `npc_roles/${k}_idle.png`);
  copy(files.walk, `npc_roles/${k}_walk.png`);
  copy(files.die, `npc_roles/${k}_die.png`);
}

console.log(`[assets] ${n}개 복사 → ${cfg.outRoot}`);
