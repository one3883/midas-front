// 산 효과음 팩에서 쓰는 소리만 골라 한 파일로 묶는다: npm run sfx
// 표는 src/game/ui/sfxFiles.ts, 나온 것은 public/assets/minifantasy/sfx/pack.bin (깃에 없다. 배포는 npm run deploy:assets).
// 필요한 것: midas/ 또는 midas/sfx-packs/에 둔 팩 zip 넷(깃에 없다)과 ffmpeg.
// 하는 일: 앞의 빈틈을 자르고(도끼 소리는 0.37초 뒤에야 난다), 크기를 모두 같게 맞추고, 끝을 줄여 mp3로 바꾼다.
// 묶음 꼴: [머리글 길이 4바이트(리틀 엔디언)][머리글 JSON { 이름: [[시작, 길이], …] }][mp3들]. 읽는 곳은 ui/sfx.ts.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { SFX_FILES, SFX_PACK } from '../src/game/ui/sfxFiles.ts';

const root = join(import.meta.dirname, '..');
const ZIPS = {
  F: 'Farm_SFX_Pack_Minifantasy_Compatible.zip',
  C: 'Minifantasy_CraftingAndProfessions_SFX.zip',
  R: 'RPG_Essentials_Free.zip',
  M: 'Medieval Fantasy Game Sound Effects.zip',
};
const RATE = 44100;
const LOUD = 0.14; // 가장 큰 0.05초의 크기(RMS)를 여기로 맞춘다
const PEAK = 0.89;

/** zip에서 wav 하나를 꺼내는 함수. 전투 팩이 커서(380MB) 통째로 읽지 않고 목록과 쓸 파일만 읽는다 */
function openZip(name) {
  const file = [join(root, name), join(root, 'sfx-packs', name)].find(existsSync);
  if (!file) throw new Error(`[sfx] 팩이 없다: ${name} (midas/ 또는 midas/sfx-packs/에 둔다)`);
  const fd = openSync(file, 'r');
  const read = (at, size) => { const b = Buffer.alloc(size); readSync(fd, b, 0, size, at); return b; };
  const size = fstatSync(fd).size;
  const tail = read(Math.max(0, size - 66000), Math.min(size, 66000));
  const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error(`[sfx] zip이 온전하지 않다: ${name}`);
  const list = read(tail.readUInt32LE(end + 16), tail.readUInt32LE(end + 12));
  const at = new Map();
  for (let p = 0; p + 46 <= list.length && list.readUInt32LE(p) === 0x02014b50;) {
    const len = list.readUInt16LE(p + 28);
    const path = list.toString('utf8', p + 46, p + 46 + len);
    if (path.endsWith('.wav') && !path.startsWith('__MACOSX')) {
      at.set(path.split('/').pop().slice(0, -4), { method: list.readUInt16LE(p + 10), size: list.readUInt32LE(p + 20), head: list.readUInt32LE(p + 42) });
    }
    p += 46 + len + list.readUInt16LE(p + 30) + list.readUInt16LE(p + 32);
  }
  return {
    wav(id) {
      const e = at.get(id);
      if (!e) throw new Error(`[sfx] ${name}에 없는 소리: ${id}`);
      const h = read(e.head, 30);
      const raw = read(e.head + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), e.size);
      return e.method === 8 ? inflateRawSync(raw) : raw;
    },
    close: () => closeSync(fd),
  };
}
const ffmpeg = (args, input) => new Promise((resolve, reject) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', ...args, 'pipe:1']);
  const out = [];
  let err = '';
  p.stdout.on('data', (d) => out.push(d));
  p.stderr.on('data', (d) => { err += d; });
  p.stdin.on('error', () => {});
  p.on('error', () => reject(new Error('[sfx] ffmpeg를 찾지 못했다')));
  p.on('close', (code) => (code ? reject(new Error(err)) : resolve(Buffer.concat(out))));
  p.stdin.end(input);
});

async function convert(wav, cut, tone) {
  const raw = await ffmpeg([...(tone ? ['-af', tone] : []), '-ac', '1', '-ar', String(RATE), '-f', 'f32le'], wav);
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  const peak = all.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!peak) throw new Error('[sfx] 소리가 비었다');
  const loud = (v) => Math.abs(v) > peak * 0.03;
  const from = Math.max(0, all.findIndex(loud) - Math.round(RATE * 0.004));
  const to = Math.min(all.findLastIndex(loud) + Math.round(RATE * 0.03), from + Math.round(RATE * cut), all.length);
  const x = all.slice(from, to);
  // 가장 큰 0.05초
  const win = Math.min(Math.round(RATE * 0.05), x.length);
  let sum = 0, best = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i] ** 2 - (i >= win ? x[i - win] ** 2 : 0);
    best = Math.max(best, sum);
  }
  const gain = Math.min(LOUD / Math.sqrt(best / win), PEAK / peak);
  const fade = Math.min(Math.round(RATE * (to - from >= RATE * cut - 1 ? 0.35 : 0.03)), x.length);
  for (let i = 0; i < x.length; i++) x[i] *= gain * Math.min(1, (x.length - i) / fade);
  return ffmpegRaw(x);
}
const ffmpegRaw = (x) => new Promise((resolve, reject) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', '-f', 'mp3', 'pipe:1']);
  const out = [];
  p.stdout.on('data', (d) => out.push(d));
  p.stderr.on('data', (d) => process.stderr.write(d));
  p.on('error', reject);
  p.on('close', (code) => (code ? reject(new Error('[sfx] mp3로 바꾸지 못했다')) : resolve(Buffer.concat(out))));
  p.stdin.end(Buffer.from(x.buffer, x.byteOffset, x.byteLength));
});

const zips = Object.fromEntries(Object.entries(ZIPS).map(([k, name]) => [k, openZip(name)]));
const jobs = Object.entries(SFX_FILES).flatMap(([id, s]) => s.from.map((src, i) => ({ id, i, src, cut: s.cut ?? 2, tone: s.tone })));
const done = new Array(jobs.length);
let next = 0;
await Promise.all(Array.from({ length: Math.min(6, cpus().length) }, async () => {
  while (next < jobs.length) {
    const k = next++;
    const { src, cut, tone } = jobs[k];
    done[k] = await convert(zips[src[0]].wav(src.slice(2)), cut, tone);
  }
}));
Object.values(zips).forEach((z) => z.close());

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
