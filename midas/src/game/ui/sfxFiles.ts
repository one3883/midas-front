// 효과음마다 쓰는 소리 파일과 크기 (순수 자료). 묶는 곳은 scripts/pack-sfx.mjs(npm run sfx), 트는 곳은 ui/sfx.ts.
// 앞 글자는 팩: F 농장, C 제작·직업, R RPG Essentials(이상 Leohpaz), M 중세 판타지(Magic Sound Effects).
// 뒤는 팩 안의 wav 이름(확장자 없이)이다.
// 파일이 여럿이면 틀 때마다 하나를 고른다. 묶을 때 소리 크기를 모두 같게 맞추므로 vol만 고치면 크기가 바뀐다.

export interface SfxFile {
  from: readonly string[];
  /** 크기 0~1. 배경음악은 마을 0.31, 전투 0.33이다 (ui/music.ts) */
  vol: number;
  /** 이 초에서 자르고 끝을 줄인다 (없으면 2초) */
  cut?: number;
  /** 묶을 때 거는 음색 손질 (ffmpeg -af) */
  tone?: string;
}
const f = (vol: number, from: readonly string[], cut?: number, tone?: string): SfxFile => ({ vol, from, cut, tone });
/** 이름 뒤에 번호를 붙인 여러 벌 */
const n = (name: string, ...ids: (string | number)[]) => ids.map((id) => name + id);

export const SFX_FILES = {
  // ── 화면 ──
  // 나무를 톡 두드리는 소리. 팩의 ui_select_click은 금속음이 길게 남아 기계처럼 들려서 쓰지 않는다
  click: f(0.25, n('M:ui_use_wood_0', 1, 2), 0.3, 'highpass=f=180'),
  panel_open: f(0.25, n('M:ui_page_flipping_0', 1, 2)),
  coin: f(0.4, n('M:coins_pickup_shake_', '01', '05', '08')),
  // ── 걷기 ──
  // 농장 팩의 풀·흙·돌은 셋 다 높은 "사각" 소리라 귀로 갈리지 않는다. 그래서 음색을 벌려 둔다:
  // 풀 = 높게 바스락, 흙 = 낮고 뭉툭하게, 돌 = 딱딱하게 또각, 나무 = 낮게 통통
  step_grass: f(0.18, n('F:Step_grass_', 1, 2, 3), undefined, 'highpass=f=1500'),
  step_dirt: f(0.3, n('F:Step_dirt_', 1, 2, 3), undefined, 'lowpass=f=800,lowpass=f=1600'),
  step_stone: f(0.24, ['R:08_Step_rock_02'], undefined, 'highpass=f=350,equalizer=f=2200:t=q:w=1:g=7'),
  step_wood: f(0.32, ['R:12_Step_wood_03'], undefined, 'highpass=f=300,highpass=f=300,equalizer=f=500:t=q:w=1:g=10'),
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
  // ── 싸움: 휘두르기와 맞는 소리 ── (전투 곡에 묻히지 않게 생활 소리의 두 배쯤 크게 둔다)
  blade: f(0.7, n('M:blade_hit_ring_0', 1, 2, 3, 4), 0.9),
  swing: f(0.7, n('M:combat_whoosh_0', 1, 2, 3, 4)),
  miss: f(0.6, n('M:blade_whoosh_light_0', 1, 2, 3)),
  bow: f(0.85, ['M:arrow_whoosh']),
  hit_blunt: f(1, ['R:15_Impact_flesh_02', 'R:61_Hit_03']),
  hit_slash: f(0.95, n('M:blade_slash_hit_0', 1, 2, 3)),
  hit_metal: f(0.85, n('M:blade_light_hit_0', 1, 2, 3, 4, 5)),
  hit_bite: f(0.95, n('M:bone_flesh_crunch_0', 1, 2, 3)),
  hit_claw: f(0.95, ['R:03_Claw_03', 'R:22_Slash_04']),
  hit_heavy: f(0.9, n('M:hit_blood_flesh_gore_0', 1, 2, 3, 4)),
  block: f(0.85, ['M:shield_wood_deflect']),
  hurt: f(0.8, ['R:77_flesh_02']),
  death: f(0.9, ['R:69_Enemy_death_01']),
  ice: f(0.85, ['R:13_Ice_explosion_01']),
  bolt: f(0.85, ['M:magic_spell_electro_04']),
  poison: f(0.85, ['R:46_Poison_01']),
  // ── 몸 바꾸기: 능력을 쓰는 순간 ── (0.26초 뒤에 맞는 소리가 이어지므로 바로 터지는 것만 고른다)
  transform: f(0.8, n('M:magic_spell_light_0', 1, 3, 4), 1.5),
  cast_ice: f(0.8, n('M:magic_spell_ice_0', 6, 7, 8), 1.3),
  cast_bolt: f(0.8, ['M:magic_spell_electro_03'], 1.1),
  cast_earth: f(0.85, n('M:magic_spell_earth_0', 1, 2, 8), 1.3),
  cast_burst: f(0.85, n('M:magic_spell_fire_0', 7, 8), 1.2),
  // ── 싸움: 사건 ──
  heal: f(0.65, ['R:02_Heal_02']),
  good: f(0.6, ['R:16_Atk_buff_04']),
  bad: f(0.65, ['R:21_Debuff_01']),
  dread: f(1, ['M:heartbeat_constant_60bpm'], 1.9),
  relic_use: f(0.35, ['M:magic_spell_light_02'], 1.6),
  // ── 짐승과 뒤틀린 자의 목소리 ──
  beast: f(0.75, n('M:monster_medium_A_0', 1, 2, 3, 4)),
  snake: f(0.75, n('M:monster_spider_voice_0', 2, 3)),
  deep: f(0.75, n('M:monster_swamp_voice_0', 1, 2)),
  giant: f(0.9, n('M:monster_huge_voice_0', 1, 3)),
  // 주인공의 오른팔(클라라)이 깨어날 때의 포효. 낮은 소리라 작은 스피커에서도 들리게 가운데 음을 올린다
  arm_roar: f(1, n('M:monster_huge_voice_0', 2, 4), 1.9, 'highpass=f=80,equalizer=f=900:t=q:w=0.8:g=6'),
  twisted: f(0.8, n('M:monster_zombie_voice_0', 1, 2, 3)),
  twist_roar: f(0.9, n('M:monster_large_A_voice_0', 2, 4)),
} as const satisfies Record<string, SfxFile>;

export type SfxFileId = keyof typeof SFX_FILES;
/** 묶음 주소. 유료 소리라 깃에 없고, 배포판은 에셋 프로젝트에서 받는다 (vercel.json /assets/minifantasy) */
export const SFX_PACK = 'sfx/pack.bin';
