// Windows에서 사용자가 제공한 압축을 읽기만 한다. 게임 빌드에는 원본이 필요 없다.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { runnerImport } from 'vite';

if (!process.argv[2]) throw Error('node scripts/check-dd.mjs <dd.zip>');
const files = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', String.raw`
  $ErrorActionPreference = 'Stop'
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::OpenRead($env:MIDAS_DD_ZIP)
  $data = @{}
  foreach ($entry in $zip.Entries) {
    if ($entry.Name -notmatch '\.info\.darkest$|^(base|mode)\.effects\.darkest$|^base\.monster_brains\.json$') {continue}
    if ($data.ContainsKey($entry.Name) -or $entry.Length -gt 4MB) {throw $entry.Name}
    $reader = [IO.StreamReader]::new($entry.Open())
    $data[$entry.Name] = $reader.ReadToEnd()
    $reader.Dispose()
  }
  $zip.Dispose()
  $data | ConvertTo-Json -Compress
`], { env: { ...process.env, MIDAS_DD_ZIP: resolve(process.argv[2]) }, maxBuffer: 8 * 1024 ** 2 }));

const load = async name => (await runnerImport('./src/game/battle-dd/' + name + '.ts')).module;
const { HEROES } = await load('roster');
const { grown } = await load('growth');
const { FOES } = await load('monsters');
const brains = JSON.parse(files['base.monster_brains.json']).monster_brains;
const effects = new Map();
for (const file of ['base.effects.darkest', 'mode.effects.darkest']) {
  for (const line of files[file].split(/[\r\n]+/)) {
    const name = line.match(/^effect: .name "([^"]+)"/)?.[1];
    if (name) effects.set(name, line);
  }
}

// roster.ts 기술 순서. 미카의 깨우기와 재우기는 한 기술의 두 상태다.
const names = {
  knight: 'smite stunning_blow battle_heal holy_lance zealous_accusation bulwark_of_faith inspiring_cry',
  scout: 'wicked_slice pistol_shot point_blank_shot duelist_advance grape_shot_blast take_aim opened_vein',
  physician: 'divine_grace gods_comfort dazzling_light judgement mace_bash gods_illumination gods_hand',
  herbalist: 'plague_grenade noxious_blast blinding_gas battlefield_medicine incision emboldening_vapours disorienting_blast',
  guard: 'wicked_hack iron_swan barbaric_yawp if_it_bleeds breakthru adrenaline_rush bleed_out',
  captain: 'crush rampart defender retribution bellow command bolster',
  archer: 'sniper_shot sniper_mark battlefield_bandage suppressing_fire bola blindfire flare',
  hunter: 'collect_bounty target_tag come_hither uppercut flashbang finish_him hook_and_slice',
  keeper: 'hounds_rush hounds_harry whistle howl guard_dog lick_wounds blackjack',
  tailor: 'pick lunge thrown_dagger poison_dart flashing_daggers shadow_fade toxin_trickery',
  innkeeper: 'inspiring_tune battle_ballad slice_off harvest dirk_stab heroic_end solo',
  smith: 'chop hew solemnity withstand revenge focus intimidate',
  frost: 'wyrd_reconstruction bloodlet abyssal_artillery weakening_curse disruptive_curse hands_from_abyss daemons_pull',
  merchant: 'kris_stab festering_vapours fortifying_vapours invigorating_vapours flashpowder cower protect_me',
  mika: 'transform transform manacles vomit absolution rake rage slam',
};
const rows = (key, type) => files[key + '.info.darkest'].split(/[\r\n]+/).filter(x => x.startsWith(type + ':'));
const id = line => line.match(/\.id "?([^" ]+)/)?.[1];
const num = (line, key) => Number(line.match(new RegExp('\\.' + key + '\\s+(-?[\\d.]+)'))?.[1]);
const pair = (line, key) => line.match(new RegExp('\\.' + key + '\\s+(-?\\d+)\\s+(-?\\d+)'))?.slice(1).map(Number);
let errors = 0, heroes = 0, enemies = 0, skills = 0, choices = 0, cooldowns = 0;
function compare(label, actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (value == null || Number.isNaN(value) || String(actual[key]) === String(value)) continue;
    console.error(label, key, actual[key], '!=', value);
    errors++;
  }
}
let bonuses = 0, summons = 0, buffs = 0, counters = 0, guards = 0;
const stats = { attack_rating_add: 'acc', defense_rating_add: 'dodge', crit_chance_add: 'crit',
  speed_rating_add: 'spd', damage_low_multiply: 'dmg', protection_rating_add: 'prot' };
function checkSummon(name, effect, f) {
  summons++;
  const values = field => effect.match(new RegExp('\\.' + field + '\\s+(.+?)(?=\\s+\\.|$)'))?.[1].trim().split(/\s+/) ?? [];
  const weights = values('summon_chances'), limits = values('summon_limits'), ranks = values('summon_ranks');
  const who = values('summon_monsters').map((k, i) => [k, Number(weights[i]), Number(limits[i] ?? 0), ranks[i] ?? '']);
  compare(name, { chance: 100, ...f, roll: !!f?.roll, swap: !!f?.swap, who: JSON.stringify(f?.who) }, {
    n: num(effect, 'summon_count'), chance: num(effect, 'chance'), who: JSON.stringify(who),
    roll: num(effect, 'summon_does_roll_initiatives') === 1, swap: effect.includes('.summon_rank_is_previous_monster_class true'),
  });
}
function checkSkill(label, skill, line, hero) {
  if (!line) throw Error(label + ' ' + skill.id);
  skills++;
  const name = label + '/' + skill.id;
  const flags = {
    sees: /\.ignore_stealth true/i.test(line), noCrit: /\.is_crit_valid false/i.test(line),
    noBack: /\.can_be_riposted false/i.test(line), ask: /\.is_user_selected_targets true/i.test(line),
    notSelf: /\.self_target_valid false/i.test(line), free: /\.is_continue_turn true/i.test(line),
    all: /\.target +@?~/.test(line), random: /\.target +\?/.test(line),
  };
  if (skill.side === 'enemy') flags.ranged = /\.type "ranged"/.test(line);
  for (const [key, value] of Object.entries(flags)) compare(name, { [key]: !!skill[key] }, { [key]: value });
  compare(name, { limit: skill.limit ?? 0 }, { limit: num(line, 'per_battle_limit') || 0 });
  const [back, forward] = pair(line, 'move') ?? [0, 0];
  const ranks = key => [...(line.match(new RegExp('\\.' + key + ' +[~@?]*([1-4]+)'))?.[1] ?? '')].sort().map(Number);
  compare(name, { step: 0, range: [0, 0], ...skill }, {
    launch: ranks('launch'), ranks: ranks('target'),
    acc: num(line, 'atk'), crit: num(line, 'crit'), step: back - forward,
    dmg: hero ? num(line, 'dmg') : undefined, range: hero ? undefined : pair(line, 'dmg'),
    heal: pair(line, 'heal'),
  });
  const refs = line.match(/\.effect\s+("[^"]+"\s*)+/)?.[0].match(/"[^"]+"/g) ?? [];
  const pending = [...skill.fx];
  const calls = pending.filter(f => f.do === 'summon');
  for (const ref of refs) {
    const effect = effects.get(ref.slice(1, -1));
    if (!effect) continue;
    if (num(effect, 'summon_count')) checkSummon(name, effect, calls.shift());
    if (num(effect, 'guard')) {
      guards++;
      const kind = effect.includes('.swap_source_and_target true') ? 'guarded' : 'guard';
      compare(name, pending.find(x => x.do === kind) ?? {}, { do: kind, turns: num(effect, 'duration') });
    }
    if (num(effect, 'riposte') && hero) {
      counters++;
      const [base] = rows(hero.base, 'riposte_skill');
      compare(name, hero.riposte, { acc: num(base, 'atk'), dmg: num(base, 'dmg') + num(effect, 'damage_low_multiply'),
        crit: num(base, 'crit') + num(effect, 'crit_chance_add') });
    }
    if (num(effect, 'combat_stat_buff') && !/\.(keyStatus|monsterType)/.test(effect)) {
      const to = effect.includes('.target "performer"') ? 'me' : 'it';
      for (const [field, stat] of Object.entries(stats)) {
        const value = num(effect, field);
        if (!value) continue;
        buffs++;
        const f = pending.find(x => x.to === to && x.buff?.[stat] === value);
        compare(name, f?.buff ?? {}, { [stat]: value });
        compare(name, { chance: 100, turns: 3, ...f }, { chance: num(effect, 'chance'),
          turns: effect.includes('.buff_duration_type combat_end') ? 99 : num(effect, 'duration') });
        if (skill.side === 'enemy') compare(name, { always: !!f?.always }, { always: /\.on_miss true/i.test(effect) });
      }
    }
    for (const [field, type] of [['dotBleed', 'bleed'], ['dotPoison', 'blight'], ['stun', 'stun'], ['dotStress', 'dread'],
      ['stress', 'stress'], ['healstress', 'calm'], ['heal', 'heal'], ['unstealth', 'unhide'], ['tag', 'mark']]) {
      const n = num(effect, field);
      if (!(n > 0)) continue;
      // 한 기술이 서로 다른 확률로 같은 효과를 두 번 거는 경우도 있다.
      const at = pending.findIndex(x => x.do === type);
      const f = at < 0 ? undefined : pending.splice(at, 1)[0];
      const dot = ['bleed', 'blight', 'dread'].includes(type);
      compare(name, { chance: 100, turns: 3, ...f }, { do: type, chance: num(effect, 'chance'),
        n: dot || ['stress', 'calm', 'heal'].includes(type) ? n : undefined, turns: dot ? num(effect, 'duration') : undefined });
      if (skill.side === 'enemy') compare(name, { always: !!f?.always }, { always: /\.on_miss true/i.test(effect) });
    }
  }
}
for (const h of HEROES) {
  const key = h.base;
  const [res] = rows(key, 'resistances');
  for (const k of Object.keys(h.res)) compare(key, h.res, { [k]: num(res, k === 'blight' ? 'poison' : k) });
  for (let i = 0; i < 5; i++) {
    const p = grown(h, { level: 6, armor: i, weapon: i, skill: i });
    const a = rows(key, 'armour')[i], w = rows(key, 'weapon')[i];
    compare(key + i, p, { hp: num(a, 'hp'), dodge: num(a, 'def'), spd: num(w, 'spd'), dmg: pair(w, 'dmg'), crit: num(w, 'crit') });
    const moves = rows(key, 'combat_skill').filter(x => num(x, 'level') === i);
    const order = names[h.key].split(' ');
    p.skills.forEach((s, j) => checkSkill(key + i, s, moves.find(x => id(x) === order[j]), p));
    heroes++;
  }
}
for (const file of Object.keys(files).filter(x => x.endsWith('.info.darkest'))) {
  const key = file.split('.')[0];
  if (HEROES.some(h => h.base === key) || key.startsWith('corpse_')) continue;
  const p = FOES[key];
  const corpse = rows(key, 'death_class')[0]?.match(/\.monster_class_id (corpse\w+)/)?.[1];
  if (corpse) {
    const [stats] = rows(corpse, 'stats');
    compare(key, p.foe, { corpse: [num(stats, 'hp'), num(stats, 'def')] });
  }
  const [s] = rows(key, 'stats');
  compare(key, p, { hp: num(s, 'hp'), dodge: num(s, 'def'), prot: Math.round(num(s, 'prot') * 100), spd: num(s, 'spd') });
  for (const k of Object.keys(p.res)) compare(key, p.res, { [k]: num(s, (k === 'blight' ? 'poison' : k) + '_resist') });
  const moves = rows(key, 'skill');
  for (const move of moves) {
    // 별도 퇴장 처리와 원작 던전의 방 이동은 대열 기술이 아니다.
    if (['kill_self', 'cell_teleport'].includes(id(move))) continue;
    compare(key, { skill: p.skills.find(x => x.id === id(move))?.id }, { skill: id(move) });
  }
  for (const skill of p.skills) checkSkill(key, skill, moves.find(x => id(x) === skill.id), false);
  const brain = brains.find(b => b.id === id(rows(key, 'monster_brain')[0] ?? ''));
  const [back] = rows(key, 'riposte_skill');
  if (back) {
    counters++;
    compare(key, p.foe, { back: [num(back, 'atk'), ...pair(back, 'dmg'), num(back, 'crit')] });
  }
  compare(key, { turns: p.foe.turns ?? 1 }, { turns: num(rows(key, 'initiative')[0] ?? '', 'number_of_turns_per_round') });
  const extra = brain?.bonus_initiative_desires.filter(d => d.type !== 'death') ?? [];
  compare(key, { extra: p.foe.brain.extra?.length ?? 0 }, { extra: extra.length });
  for (const [i, { type, data: d }] of extra.entries()) {
    bonuses++;
    compare(key + '/extra' + i, p.foe.brain.extra?.[i] ?? {}, {
      k: type, at: d.is_round_start ? 'start' : d.is_round_in_progress ? 'turn' : 'end',
      s: d.combat_skill_id_override || undefined, last: d.last_combat_skill_id, sizeMax: d.monsters_size_limit,
      ally: d.ally_base_class_id, allyMin: d.ally_count_min, allyMax: d.ally_count_max, nMin: d.monsters_min, nMax: d.monsters_max,
      hp: d.health_ratio_threshold, heroMin: d.heroes_min, heroMax: d.heroes_max, fit: d.ignore_if_stun ? 1 : undefined,
      cool: d.is_cooldown_enabled ? 1 : undefined,
    });
  }
  const spawn = effects.get(rows(key, 'spawn')[0]?.split('.effects ')[1]?.trim());
  if (spawn?.includes('.stealth 1')) compare(key, { hide: p.foe.spawn?.find(f => f.do === 'hide')?.turns }, { hide: num(spawn, 'duration') });
  for (const cd of brain?.skill_cooldowns ?? []) {
    compare(key + '/' + cd.combat_skill_id, { cd: p.foe.brain.cd?.[cd.combat_skill_id] }, { cd: cd.amount });
    cooldowns++;
  }
  // 선호 기술 미지정, 원작 방 이동, 시체를 쓰지 않는 모드 전용 줄은 제외한다.
  const picks = brain?.skill_selection_desires.filter(d => d.type !== 'preferred_skill'
    && d.data.combat_skill_id !== 'cell_teleport' && d.data.is_valid_when_corpse_enabled !== false);
  if (picks) compare(key, p.foe.brain.pick, { length: picks.length });
  for (const [i, { type, data: d }] of (picks ?? []).entries()) {
    choices++;
    compare(key + '/pick' + i, { sizeMin: 0, ...p.foe.brain.pick[i] }, {
      k: type, w: d.base_chance, s: d.combat_skill_id, turn: d.performing_turn, turnMin: d.performing_turn_min,
      markedMax: d.marked_heroes_max, guardedMax: d.guarded_monsters_max, charmMax: d.control_count_max,
      unmarkedMin: d.non_marked_heroes_min, freshMin: d.non_stunned_heroes_min, safeMin: d.non_deaths_door_heroes_min,
      heroMin: d.heroes_min, nMin: d.monsters_min, nMax: d.monsters_max, sizeMin: d.monsters_size_min,
      sizeMax: d.monsters_size_max, goodMax: d.virtued_heroes_max, perRound: d.per_round_chance, hp: d.hp_ratio_threshold,
      ally: d.ally_base_class_id, first: d.first_initiative_only ? 1 : undefined,
    });
  }
  for (const { type, data } of brain?.target_selection_desires ?? []) {
    const match = p.foe.brain.aim.some(d => d.k === type && d.w === data.base_chance
      && (d.s ?? '') === (data.specific_combat_skill_id ?? '') && !!d.skipStunned === (data.can_target_stunned === false)
      && !!d.skipGuard === (data.is_guarding === false && data.is_guarded === false)
      && !!d.skipDoor === (type === 'random_target' && data.can_target_deaths_door === false)
      && (data.resistance_type_id !== 'disease' || d.res === 'diseaseRes'));
    compare(key + '/' + type, { match }, { match: true });
  }
  enemies++;
}
console.log({ heroes, enemies, skills, choices, cooldowns, bonuses, summons, buffs, counters, guards, errors });
if (errors || heroes !== 75 || enemies !== 246) process.exitCode = 1;
