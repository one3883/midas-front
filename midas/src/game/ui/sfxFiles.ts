// 효과음마다 쓰는 소리 파일과 크기 (순수 자료). 묶는 곳은 scripts/pack-sfx.mjs(npm run sfx), 트는 곳은 ui/sfx.ts.
// 앞 글자는 팩: F 농장, C 제작·직업, R RPG Essentials(이상 Leohpaz), M 중세 판타지(Magic Sound Effects).
// 뒤는 팩 안의 wav 이름(확장자 없이)이다.
// 파일이 여럿이면 틀 때마다 하나를 고른다. 묶을 때 소리 크기를 모두 같게 맞추므로 vol만 고치면 크기가 바뀐다.

export interface SfxFile {
  from: readonly string[];
  /** 크기 0~1. 배경음악은 0.44다 (ui/music.ts) */
  vol: number;
  /** 이 초에서 자르고 끝을 줄인다 (없으면 2초) */
  cut?: number;
}
const f = (vol: number, from: readonly string[], cut?: number): SfxFile => ({ vol, from, cut });
/** 이름 뒤에 번호를 붙인 여러 벌 */
const n = (name: string, ...ids: (string | number)[]) => ids.map((id) => name + id);

export const SFX_FILES = {
  // ── 화면 ──
  click: f(0.3, ['M:ui_select_click_04']),
  panel_open: f(0.25, n('M:ui_page_flipping_0', 1, 2)),
  coin: f(0.4, n('M:coins_pickup_shake_', '01', '05', '08')),
  // ── 걷기 ──
  step_grass: f(0.22, n('F:Step_grass_', 1, 2, 3)),
  step_dirt: f(0.22, n('F:Step_dirt_', 1, 2, 3)),
  step_stone: f(0.22, n('F:Step_stone_', 1, 2, 3)),
  step_wood: f(0.2, ['R:12_Step_wood_03']),
  step_water: f(0.25, ['R:14_Step_water_02']),
  door: f(0.4, n('M:door_wood_open_0', 1, 2, 3)),
  // ── 밭과 채집 ──
  hoe: f(0.5, n('F:Hoe_', 1, 2)),
  water: f(0.45, n('F:Watering_', 1, 2)),
  seed: f(0.45, n('F:Seeds_', 1, 2, 3, 4)),
  sickle: f(0.45, n('F:Scythe_', 1, 2)),
  harvest: f(0.45, n('F:Harvest_', 1, 2)),
  chop: f(0.5, ['C:01_Logging_Axe_Hit_1', 'C:02_Logging_Axe_Hit_2']),
  tree_fall: f(0.5, ['C:04_Logging_Tree_Falling']),
  mine: f(0.45, ['C:01_Mining_Pickaxe_Hit_1', 'C:02_Mining_Pickaxe_Hit_2', 'C:03_Mining_Pickaxe_Hit_3']),
  stone_break: f(0.5, ['C:04_Mining_Stone_Breaking_1', 'C:05_Mining_Stone_Breaking_2']),
  anvil: f(0.45, ['C:01_Smith_Anvil_Hit_01', 'C:02_Smith_Anvil_Hit_02', 'C:03_Smith_Anvil_Hit_03']),
  cow: f(0.4, n('F:Cow_Moo_', 1, 2)),
  sheep: f(0.4, n('F:Sheep_', 1, 2, 3)),
  // ── 싸움: 휘두르기와 맞는 소리 ──
  swing: f(0.35, n('M:combat_whoosh_0', 1, 2, 3, 4)),
  miss: f(0.3, n('M:blade_whoosh_light_0', 1, 2, 3)),
  bow: f(0.45, ['M:arrow_whoosh']),
  hit_blunt: f(0.55, ['R:15_Impact_flesh_02', 'R:61_Hit_03']),
  hit_slash: f(0.5, n('M:blade_slash_hit_0', 1, 2, 3)),
  hit_metal: f(0.45, n('M:blade_light_hit_0', 1, 2, 3, 4, 5)),
  hit_bite: f(0.5, n('M:bone_flesh_crunch_0', 1, 2, 3)),
  hit_claw: f(0.5, ['R:03_Claw_03', 'R:22_Slash_04']),
  hit_heavy: f(0.6, n('M:hit_blood_flesh_gore_0', 1, 2, 3, 4)),
  block: f(0.45, ['M:shield_wood_deflect']),
  hurt: f(0.45, ['R:77_flesh_02']),
  death: f(0.5, ['R:69_Enemy_death_01']),
  ice: f(0.45, ['R:13_Ice_explosion_01']),
  bolt: f(0.45, ['M:magic_spell_electro_04']),
  poison: f(0.45, ['R:46_Poison_01']),
  // ── 싸움: 사건 ──
  heal: f(0.35, ['R:02_Heal_02']),
  good: f(0.35, ['R:16_Atk_buff_04']),
  bad: f(0.35, ['R:21_Debuff_01']),
  dread: f(0.6, ['M:heartbeat_constant_60bpm'], 1.9),
  relic_use: f(0.35, ['M:magic_spell_light_02'], 1.6),
  // ── 짐승과 뒤틀린 자의 목소리 ──
  beast: f(0.35, n('M:monster_medium_A_0', 1, 2, 3, 4)),
  snake: f(0.35, n('M:monster_spider_voice_0', 2, 3)),
  deep: f(0.35, n('M:monster_swamp_voice_0', 1, 2)),
  giant: f(0.45, n('M:monster_huge_voice_0', 1, 2, 3)),
  twisted: f(0.4, n('M:monster_zombie_voice_0', 1, 2, 3)),
  twist_roar: f(0.5, n('M:monster_large_A_voice_0', 2, 4)),
} as const satisfies Record<string, SfxFile>;

export type SfxFileId = keyof typeof SFX_FILES;
/** 묶음 주소. 유료 소리라 깃에 없고, 배포판은 에셋 프로젝트에서 받는다 (vercel.json /assets/minifantasy) */
export const SFX_PACK = 'sfx/pack.bin';
