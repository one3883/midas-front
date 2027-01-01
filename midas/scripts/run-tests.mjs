import { build } from 'vite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

// 테스트 파일마다 새 프로세스에서 돌린다. 한 번에 LIMIT개까지만 돌고, 하나가 끝나면 다음 것이 들어간다. 이름을 주면 그것만 돈다: npm run test -- test-hardship
const ALL = ['test-no-kids', 'test-knight-school', 'test-knight-trip', 'test-venture', 'test-captain-rescue', 'test-family-devotion', 'test-family-arms', 'test-relic-trade', 'test-body-haul', 'test-game-relics', 'test-new-relics', 'test-door-chase', 'test-traces', 'test-wants', 'test-lot', 'test-hunter', 'test-aces', 'test-town-cycle', 'test-story-beat', 'test-household-growth', 'test-manor', 'test-gameplay', 'test-hardship', 'test-battle-dd', 'test-arm-hair', 'test-elements', 'test-row-duel', 'test-turn-slice', 'test-town-plan', 'test-southwest', 'test-southwest-road', 'test-quest-board', 'test-quest-party', 'test-quest-battle', 'test-quest-watch', 'test-crew-watch', 'test-eternal', 'test-codex', 'test-limb-story', 'test-lore', 'test-resident-mats', 'test-sage-words'];
/** 모두 한꺼번에 묶으면 파일을 너무 많이 열어 EMFILE로 멈춘다 */
const LIMIT = 10;
const wanted = process.argv.slice(2);
ALL.push('test-dd-type', 'test-village-look', 'test-room-lamps', 'test-seats', 'test-field-row', 'test-field-join', 'test-tutorial', 'test-schoolmate', 'test-schoolmate-fight', 'test-mate-twist', 'test-body-sale', 'test-story-cut', 'test-row-skills', 'test-experience', 'test-gear-wear', 'test-gear-stages', 'test-armorer', 'test-gear-bag', 'test-town-roles', 'test-lord-daughter', 'test-manor-master', 'test-scholar-meet', 'test-recruit', 'test-homebound', 'test-vacancies');
ALL.push('test-retreat', 'test-give-up-trip', 'test-party-gear');
for (const name of wanted) if (!ALL.includes(name)) throw Error(`없는 테스트: ${name}`);

async function run(name) {
  const dir = await mkdtemp(join(tmpdir(), 'midas-test-'));
  try {
    await build({
      configFile: false,
      publicDir: false,
      logLevel: 'error',
      build: {
        ssr: `scripts/${name}.ts`,
        outDir: dir,
        minify: false,
        rolldownOptions: { output: { entryFileNames: `${name}.mjs` } },
      },
    });
    return await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [join(dir, `${name}.mjs`)], { stdio: 'inherit' });
      child.on('error', reject);
      child.on('exit', (code) => resolve(code ?? 1));
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const queue = [...(wanted.length ? wanted : ALL)];
const codes = [];
async function worker() {
  for (let name = queue.shift(); name; name = queue.shift()) codes.push(await run(name));
}
await Promise.all(Array.from({ length: LIMIT }, worker));
if (codes.some((code) => code !== 0)) process.exit(1);
