// 폰에서 Mana Seed 시험판을 열어 속도를 재는 서버: npm run phone
// 배포와 같은 빌드를 따로 만들어, 같은 와이파이에서만 보여 준다. 인터넷에는 올리지 않는다.
// 무료팩 그림은 재배포할 수 없어 빌드에 넣지 않고 midas/mana-seed/의 PNG만 바로 내준다.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'node_modules', '.phone-test'); // 깃에 안 올라가고 dist와 섞이지 않는다
const ART = join(ROOT, 'mana-seed');
const PORT = 5210;
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'phone', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
}

const home = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;
const nets = Object.entries(networkInterfaces()).flatMap(([name, list]) => list.filter((a) => a.family === 'IPv4' && home.test(a.address)).map((a) => ({ name, ip: a.address })));
const net = nets.find((n) => /wi-?fi|wlan/i.test(n.name)) ?? nets[0];
if (!net) throw new Error('와이파이 주소를 찾지 못했다');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
createServer((req, res) => {
  const no = (code) => { res.writeHead(code).end(); };
  let url;
  try { url = new URL(req.url, 'http://x'); url.path = decodeURIComponent(url.pathname); } catch { return no(400); }
  if (req.method !== 'GET' && req.method !== 'HEAD') return no(405);
  if (url.path === '/' && !url.search) { res.writeHead(302, { Location: '/?mana' }).end(); return; } // 주소를 짧게 치도록
  const art = url.path.startsWith('/mana-seed/');
  const base = art ? ART : OUT;
  const file = resolve(base, '.' + (art ? url.path.slice('/mana-seed'.length) : url.path === '/' ? '/index.html' : url.path));
  if (!file.startsWith(base + sep) || (art && extname(file) !== '.png') || !existsSync(file) || !statSync(file).isFile()) return no(404);
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Length': statSync(file).size, 'Cache-Control': 'no-cache' });
  if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
}).listen(PORT, net.ip, () => console.log(`폰 시험판: http://${net.ip}:${PORT} (${net.name})`));
