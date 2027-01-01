// 보통 뒤틀린 자의 대열 전투 그림을 만든다: 미드저니 원본(art/combat/twisted/src/)의 흰 배경과 발밑 그림자를 지우고 키를 맞춘다.
//   node scripts/build-twisted-art.mjs [이름]
// 원본은 받은 이름 그대로 두고 작업 번호로 찾는다. 새 그림을 더하면 src/game/battle/twistedArt.ts KNIGHTS에도 이름을 더한다.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const DIR = 'art/combat/twisted';
/** job: 원본 이름 속 작업 번호와 몇째 그림 · hole: 지울 갇힌 흰 틈의 크기(밝은 판이 뚫리면 키운다) · erase: 발밑 그림자를 지울 다각형(원본 좌표) · more: 그 밖의 옵션 */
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
};
const files = readdirSync(`${DIR}/src`);
for (const [name, { job, hole = 0.00003, erase, more = [] }] of Object.entries(KNIGHTS)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const src = files.find((f) => f.includes(job));
  if (!src) throw new Error(`${name}: 원본이 없다 (${job})`);
  execFileSync(process.execPath, ['scripts/cutout-art.mjs', `${DIR}/src/${src}`, `${DIR}/${name}.png`, '--trim', '--height', '900', '--hole', String(hole), ...(erase ? ['--erase', erase] : []), ...more], { stdio: 'inherit' });
}
