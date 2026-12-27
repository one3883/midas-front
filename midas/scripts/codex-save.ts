// 도감 화면이 고친 항목을 data/codex/*.json에 써 준다. 개발 서버에서만 돈다(vite.config.ts, apply: 'serve').
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { BOOKS, bookText, entryFault, swapEntry, type Book, type Entry } from '../src/game/codex/entry.ts';

/** 보낸 글을 검사해 파일에 쓴다. 틀리면 까닭을 던진다 */
export function saveEntry(dir: string, body: string): void {
  const { book, entry } = JSON.parse(body) as { book: Book; entry: Entry };
  if (!BOOKS.includes(book)) throw Error('없는 도감이다');
  const fault = entryFault(book, entry);
  if (fault) throw Error(fault);
  const file = join(dir, `${book}.json`);
  const next = swapEntry(JSON.parse(readFileSync(file, 'utf8')) as Entry[], entry);
  if (!next) throw Error('없는 항목이다');
  writeFileSync(file, bookText(next));
}

export function codexSave(dir: string): Plugin {
  return {
    name: 'codex-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__codex/save', (req, res) => {
        const end = (code: number, text: string) => { res.statusCode = code; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end(text); };
        // 다른 사이트가 열린 채로 이 파일을 고치지 못하게 한다
        const { origin, host } = req.headers;
        if (req.method !== 'POST' || !origin || new URL(origin).host !== host) return end(403, '이 화면에서만 저장한다');
        const parts: Buffer[] = [];
        let size = 0;
        req.on('data', (b: Buffer) => { size += b.length; if (size > 100_000) req.destroy(); else parts.push(b); });
        req.on('end', () => {
          try { saveEntry(dir, Buffer.concat(parts).toString('utf8')); end(200, '저장했다'); } catch (e) { end(400, (e as Error).message); }
        });
      });
    },
  };
}
