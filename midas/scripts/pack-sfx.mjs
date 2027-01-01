// 산 효과음 팩에서 쓰는 소리만 골라 한 파일로 묶는다: npm run sfx
// 표는 src/game/ui/sfxFiles.ts, 나온 것은 public/assets/minifantasy/sfx/pack.bin (깃에 없다. 배포는 npm run deploy:assets).
// 필요한 것: midas/ 또는 midas/sfx-packs/에 둔 팩 zip 넷(깃에 없다)과 ffmpeg.
// 하는 일: 앞의 빈틈을 자르고(도끼 소리는 0.37초 뒤에야 난다), 크기를 모두 같게 맞추고, 끝을 줄여 mp3로 바꾼다.
// 묶음 꼴: [머리글 길이 4바이트(리틀 엔디언)][머리글 JSON { 이름: [[시작, 길이], …] }][mp3들]. 읽는 곳은 ui/sfx.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { convertAll } from './sfx-source.mjs';
import { SFX_FILES, SFX_PACK } from '../src/game/ui/sfxFiles.ts';

const root = join(import.meta.dirname, '..');
const jobs = Object.entries(SFX_FILES).flatMap(([id, s]) => s.from.map((src) => ({ id, src, cut: s.cut, tone: s.tone, skip: s.skip })));
const done = await convertAll(jobs);

const index = {};
let at = 0;
jobs.forEach((j, k) => { (index[j.id] ??= []).push([at, done[k].length]); at += done[k].length; });
const head = Buffer.from(JSON.stringify(index));
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
const file = join(root, 'public', 'assets', 'minifantasy', SFX_PACK);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, Buffer.concat([size, head, ...done]));
console.log(`[sfx] ${Object.keys(index).length}종 ${jobs.length}개 → ${SFX_PACK} (${Math.round((at + head.length) / 1024)}KB)`);
