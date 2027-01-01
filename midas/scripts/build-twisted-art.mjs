// 보통 뒤틀린 자의 대열 전투 그림을 만든다: 미드저니 원본(art/combat/twisted/src/)의 흰 배경과 발밑 그림자를 지우고 키를 맞춘다.
//   node scripts/build-twisted-art.mjs [이름]
// 원본은 받은 이름 그대로 두고 작업 번호로 찾는다. 새 그림을 더하면 src/game/battle/twistedArt.ts KNIGHTS에도 이름을 더한다.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const DIR = 'art/combat/twisted';
/** job: 원본 이름 속 작업 번호와 몇째 그림 · hole: 지울 갇힌 흰 틈의 크기(밝은 판이 뚫리면 키운다) · erase: 발밑 그림자를 지울 다각형(원본 좌표) · float: 떠 있는 적의 [몸 높이, 바닥에서 뜬 높이] (그림 전체는 900) · more: 그 밖의 옵션 */
const KNIGHTS = {
  iron: { job: 'b4f98c0d-d34c-4ab2-8376-85057df1bd4e_0', erase: '484,932 562,932 562,950 484,950|398,961 425,952 484,942 484,960 425,968 398,968|877,938 945,938 966,984 967,1000 868,1000 877,990|963,938 1015,938 1015,990 974,984 972,976' },
  bone: { job: 'a0b6f08e-7bb2-444a-b8d5-94db73b0f13a_2', more: ['--noseed', '0,0,911,3'] }, // 뿔이 그림 위 끝에 닿아 있다
  'chest-head': { job: 'dc937c44-c46c-4a8c-a6a0-5a5784cbf55d_1', erase: '54,961 130,948 130,988 36,988 42,974|774,970 870,970 870,996 756,996 757,989 772,984|630,974 653,972 655,984 630,984|441,948 460,948 460,964 441,964' },
  'belly-maw': { job: '8ad50a7d-7b8f-4dd3-8779-c74972cca3f4_2', hole: 0.0002 },
  'many-hands': { job: 'c55fe04e-cad2-4248-a1c4-187461704a80_1', hole: 0.00015 },
  'bloom-helm': { job: 'af820a0b-08c9-4ca8-a86d-dda0facab58c_2', hole: 0.0001, erase: '580,980 655,980 655,1010 571,1010 574,996' },
  'face-crown': { job: '68ce4c83-77f4-4ad7-8c06-1f56424874b4_0', erase: '328,946 380,946 380,962 328,962|380,973 433,973 424,990 422,1000 380,1000|516,972 556,972 535,991 533,999 516,999|848,972 912,972 912,998 830,998 830,990' },
  'own-helm': { job: '4d28093e-61cc-4fde-8ccd-e86ff2bcd8ad_0', erase: '325,980 357,981 357,993 325,993|515,971 555,971 555,982 515,979|731,996 768,996 768,1010 727,1010' },
  // 등과 어깨에서 포식 기관이 돋은 기사 여덟
  'back-claws': { job: 'f9d132b0-f70a-4496-a474-1280e08b472e_1', hole: 0.0001 },
  'blade-wing': { job: '46fefd9f-8469-40ca-b8a3-9ec28f7093f6_1' },
  'tail-blade': { job: 'df47bfd0-33cc-44b3-a1bc-ab3b195c1cbb_1' },
  'shoulder-drill': { job: '6f43733e-d2c4-4dbe-be25-285e6ee77cf3_1' },
  centipede: { job: '8fe4317f-e200-4679-999d-a8f96b1da9c4_3', hole: 0.0001 },
  'twin-wings': { job: '46fefd9f-8469-40ca-b8a3-9ec28f7093f6_0' },
  'owl-grin': { job: '13160ee0-23b3-4655-a31c-75fae8c5d8db_1', hole: 0.0001 },
  'half-eaten': { job: 'd169bc18-84bc-44b0-8eba-4c8ab6f97ca8_1', hole: 0.0001 },
  // 보스 여섯과 대장이 부르는 쫄병 (2027-01-01 사용자가 뽑음). 보통 뒤틀린 자가 돌려 쓰는 KNIGHTS에는 넣지 않는다
  'grave-caller': { job: 'b9fe5dfd-d4e1-47ba-b585-14b71ad1c21d_3', hole: 0.0001 },
  'siege-bow': { job: 'f729ebdf-a99e-4e5c-a085-7024c81abf2d_1', hole: 0.0001 },
  'verdict-hand': { job: 'df3f989f-4365-42bb-a97b-755de8ddfc52_1', hole: 0.0001 },
  'eye-prophet': { job: '2c5b2e17-ca2d-4230-90a7-fd4424d64b94_1', hole: 0.0001, erase: '965,0 1023,0 1023,58 965,58' },
  'siren-throat': { job: 'c6cf56b5-4aad-435e-ae22-2d01862a3cc3_2', hole: 0.00001, more: ['--keep', '318,280 348,280 348,302 318,302'] },
  captain: { job: '9e95f129-2697-40f2-9875-e87bb3b252b7_2', hole: 0.0001, erase: '0,1000 60,1000 60,1023 0,1023|320,979 509,974 509,955 560,950 692,965 692,990 700,1014 700,1023 320,1023|722,1012 736,996 736,975 1023,985 1023,1023 734,1023' },
  'foot-soldier': { job: '7ab6845f-5200-41a6-8ed9-e17c0b189c51_1', hole: 0.0001, erase: '553,962 595,962 595,985 553,985' },
  // 보스 곁에 서는 적 다섯. 빈 갑옷 셋은 떠 있다
  'empty-armor-low': { job: '65074bec-547e-4dd5-8383-9821eb57d27f_0', hole: 0.0001, float: [600, 70], more: ['--keep', '398,198 440,198 440,234 398,234'] },
  'empty-armor-mid': { job: 'f9a17279-c8b9-4fa4-a570-79ed0d3b7222_2', hole: 0.0001, float: [740, 50] },
  'empty-armor-tall': { job: '0fa06b3e-ae72-4705-906e-69188076aa55_2', hole: 0.0001, float: [860, 40], more: ['--keep', '548,165 572,134 600,130 640,110 640,165 560,205', '--punch', '457,838;462,836;455,842'] },
  'banner-squire': { job: 'bbee0de7-0056-43a3-ade0-3a24de047843_0', hole: 0.00002 },
  'obsidian-hound': { job: '2d224545-b38b-44c8-8623-96d7970caad1_1', hole: 0.0001, erase: '0,765 66,765 66,800 0,800|198,770 300,770 300,800 198,800|804,790 840,790 840,812 804,812|980,840 1092,840 1092,880 980,880|1216,842 1270,842 1270,876 1216,876|672,846 700,846 700,862 672,862' },
};
const files = readdirSync(`${DIR}/src`);
for (const [name, { job, hole = 0.00003, erase, float, more = [] }] of Object.entries(KNIGHTS)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const src = files.find((f) => f.includes(job));
  if (!src) throw new Error(`${name}: 원본이 없다 (${job})`);
  execFileSync(process.execPath, ['scripts/cutout-art.mjs', `${DIR}/src/${src}`, `${DIR}/${name}.png`, '--trim', '--height', String(float?.[0] ?? 900), '--hole', String(hole), ...(erase ? ['--erase', erase] : []), ...more], { stdio: 'inherit' });
  if (float) { // 발밑과 머리 위에 빈자리를 넣어 바닥에서 띄운다
    const art = PNG.sync.read(readFileSync(`${DIR}/${name}.png`)), out = new PNG({ width: art.width, height: 900 });
    PNG.bitblt(art, out, 0, 0, art.width, art.height, 0, 900 - float[1] - art.height);
    writeFileSync(`${DIR}/${name}.png`, PNG.sync.write(out));
  }
}
