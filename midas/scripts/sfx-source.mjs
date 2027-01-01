// 산 효과음 팩(zip)에서 소리를 꺼내 게임에서 트는 꼴로 바꾼다. 묶음(pack-sfx.mjs)과 청음 페이지(sfx-pick.mjs)가 함께 쓴다.
// 필요한 것: midas/ 또는 midas/sfx-packs/에 둔 팩 zip 넷(깃에 없다)과 ffmpeg.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, fstatSync, openSync, readSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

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

/** wav 하나를 게임에서 트는 꼴의 mp3로 바꾼다. skip은 앞에서 더 잘라낼 초 */
export async function convert(wav, { cut = 2, tone, skip = 0 } = {}) {
  const raw = await ffmpeg([...(tone ? ['-af', tone] : []), '-ac', '1', '-ar', String(RATE), '-f', 'f32le'], wav);
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  const peak = all.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!peak) throw new Error('[sfx] 소리가 비었다');
  const loud = (v) => Math.abs(v) > peak * 0.03;
  const from = Math.max(0, all.findIndex(loud) - Math.round(RATE * 0.004)) + Math.round(RATE * skip);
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
  const rise = skip ? Math.round(RATE * 0.005) : 0; // 소리 한가운데를 자르면 '틱' 하므로 짧게 올린다
  for (let i = 0; i < x.length; i++) x[i] *= gain * Math.min(1, (x.length - i) / fade, rise ? i / rise : 1);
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

/** 팩 넷을 모두 연다. wav('M:이름')으로 꺼내고 다 쓰면 close() */
export function openPacks() {
  const zips = Object.fromEntries(Object.entries(ZIPS).map(([k, name]) => [k, openZip(name)]));
  return { wav: (src) => zips[src[0]].wav(src.slice(2)), close: () => Object.values(zips).forEach((z) => z.close()) };
}
/** 여러 소리를 여섯씩 나란히 바꾼다. 차례는 jobs 그대로다 */
export async function convertAll(jobs) {
  const packs = openPacks();
  const done = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, cpus().length) }, async () => {
    while (next < jobs.length) {
      const k = next++;
      done[k] = await convert(packs.wav(jobs[k].src), jobs[k]);
    }
  }));
  packs.close();
  return done;
}
