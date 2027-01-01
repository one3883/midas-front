// 효과음 후보를 귀로 비교하는 페이지를 만든다: npm run sfx:pick
// 나온 것은 sfx-packs/sfx-pick.html 한 장이다. 산 소리가 통째로 들어 있어 깃에 없고(.gitignore) 어디에도 올리지 않는다.
// 첫 줄은 늘 지금 게임의 소리(ui/sfxFiles.ts)이고, 나머지가 아래 표의 후보다. 게임과 똑같이 바꿔(sfx-source.mjs) 같은 크기로 튼다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertAll } from './sfx-source.mjs';
import { SFX_FILES } from '../src/game/ui/sfxFiles.ts';

/** 이름 뒤에 번호를 붙인 여러 벌 */
const n = (name, ...ids) => ids.map((id) => name + id);
const c = (label, from, more = {}) => ({ label, from, ...more });
/** [묶음, 열쇠, 이름, 지금 쓰는 소리의 열쇠, 후보들]. 열쇠가 지금 표에 없으면 새로 나눌 소리다 */
const ROWS = [
  ['걷기', 'step_grass', '풀밭 발소리', 'step_grass', [
    c('처음 것 (높게 깎음)', n('F:Step_grass_', 1, 2, 3), { tone: 'highpass=f=1500' }),
    c('손대지 않은 원본', n('F:Step_grass_', 1, 2, 3)),
    c('풀에 내려서는 소리', n('F:Land_on_grass_', 1, 2)),
    c('RPG 팩 풀', ['R:03_Step_grass_03'])]],
  ['걷기', 'step_dirt', '흙길 발소리', 'step_dirt', [
    c('처음 것 (낮게 깎음)', n('F:Step_dirt_', 1, 2, 3), { tone: 'lowpass=f=800,lowpass=f=1600' }),
    c('손대지 않은 원본', n('F:Step_dirt_', 1, 2, 3)),
    c('내려서는 소리', n('F:Land_', 1, 2))]],
  ['걷기', 'step_stone', '돌바닥 발소리', 'step_stone', [
    c('처음 것 (RPG 팩, 딱딱하게)', ['R:08_Step_rock_02'], { tone: 'highpass=f=350,equalizer=f=2200:t=q:w=1:g=7' }),
    c('RPG 팩 원본', ['R:08_Step_rock_02']),
    c('지금 것을 낮게', n('F:Step_stone_', 1, 2, 3), { tone: 'lowpass=f=3000' })]],
  ['걷기', 'step_wood', '나무 바닥 발소리', 'step_wood', [
    c('처음 것 (통통 튀게)', ['R:12_Step_wood_03'], { tone: 'highpass=f=300,highpass=f=300,equalizer=f=500:t=q:w=1:g=10' }),
    c('나무 두드리는 소리', n('M:ui_use_wood_0', 1, 2), { cut: 0.25 }),
    c('내려서는 소리를 낮게', n('F:Land_', 1, 2), { tone: 'lowpass=f=1500' }),
    c('RPG 팩 착지', ['R:45_Landing_01'])]],
  ['전투', 'blade', '칼 휘두르기', 'blade', [
    c('처음 것 (칼 부딪침)', n('M:blade_hit_ring_0', 1, 2, 3, 4), { cut: 0.9 }),
    c('묵직하게', n('M:blade_whoosh_heavy_0', 1, 2, 3)),
    c('중간', n('M:blade_whoosh_med_0', 2, 3, 4)),
    c('가볍게', n('M:blade_whoosh_light_0', 1, 2, 3))]],
  ['전투', 'hit_slash', '칼에 베임', 'hit_slash', [
    c('칼이 박힘', ['M:sword_hit']),
    c('휘둘러 벰', n('M:sword_whoosh_hit_0', 1, 2)),
    c('도끼로 찍음', ['M:axe_hit']),
    c('살점 튀는 소리', n('M:hit_blood_flesh_gore_0', 1, 2), { cut: 0.5 })]],
  ['전투', 'hit_metal', '갑옷에 칼이 닿음', 'hit_metal', [
    c('중간', n('M:blade_med_hit_0', 1, 2, 3, 4, 5)),
    c('묵직하게', n('M:blade_heavy_hit_0', 1, 2, 3, 4)),
    c('길게 울림', n('M:blade_hit_ring_0', 1, 2, 3, 4), { cut: 0.9 }),
    c('쇠 방패', ['M:shield_metal_deflect'])]],
  ['전투', 'hit_blunt', '둔한 타격', 'hit_blunt', [
    c('몸을 때림', ['R:15_Impact_flesh_02']),
    c('짧게 퍽', ['R:61_Hit_03']),
    c('도끼 자루로', ['M:axe_hit'], { tone: 'lowpass=f=1800' }),
    c('살점 튀는 소리를 낮게', n('M:hit_blood_flesh_gore_0', 1, 2), { cut: 0.4, tone: 'lowpass=f=1500' })]],
  ['전투', 'hit_bite', '물어뜯기', 'hit_bite', [
    c('처음 것 (길고 늦음)', n('M:bone_flesh_crunch_0', 1, 2, 3)),
    c('RPG 팩 물기', ['R:08_Bite_04']),
    c('물기와 씹기 섞어서', ['R:08_Bite_04', ...n('M:bone_flesh_crunch_0', 1, 3)], { cut: 0.4 })]],
  ['전투', 'hit_claw', '할퀴기', 'hit_claw', [
    c('발톱만', ['R:03_Claw_03']),
    c('베는 소리로', n('M:blade_slash_hit_0', 1, 2, 3)),
    c('살을 긁음', n('M:blade_scrape_flesh_0', 2, 4, 5), { cut: 0.6, skip: 0.08 })]],
  ['전투', 'bow', '활 쏘기', 'bow', [
    c('처음 것 (늦게 커짐)', ['M:arrow_whoosh']),
    c('바람 소리로', n('M:blade_whoosh_light_0', 1, 2, 3)),
    c('도끼 던지기', ['M:axe_throw'], { cut: 0.5 })]],
  ['전투', 'block', '막기', 'block', [
    c('쇠 방패', ['M:shield_metal_deflect']),
    c('RPG 팩 막기', ['R:39_Block_03']),
    c('칼로 받아 냄', n('M:blade_hit_bind_0', 1, 2, 3, 4), { cut: 0.6 })]],
  ['화면', 'click', '버튼 누르기', 'click', [
    c('또렷한 클릭', n('M:ui_select_click_0', 1, 2, 3, 4, 5), { cut: 0.15 }),
    c('나무를 들어 올림', n('M:ui_use_wood_up_0', 1, 2), { cut: 0.3 }),
    c('아주 가볍게', ['R:001_Hover_01']),
    c('펜으로 적기', ['M:ui_note_write'])]],
  ['화면', 'panel_open', '창 열기', 'panel_open', [
    c('책장 넘기기', n('M:magicbook_page_flip_0', 1, 2, 3)),
    c('책 펼치기', ['M:magicbook_open_close_02']),
    c('종이 한 장 넘기기', ['M:ui_page_next']),
    c('나무 상자 열기', n('M:chest_open_0', 1, 2), { cut: 0.5 })]],
  ['화면', 'panel_close', '창 닫기 (지금은 여는 소리와 같다)', 'panel_open', [
    c('나무를 내려놓음', n('M:ui_use_wood_0', 1, 2)),
    c('책장 하나 넘기기', ['M:magicbook_page_flip_08']),
    c('낮은 종이 소리', n('M:ui_page_flipping_0', 1, 2), { tone: 'lowpass=f=1800' }),
    c('RPG 팩 닫기', ['R:098_Unpause_04'])]],
  ['화면', 'equip', '장비 끼우기', 'equip', [
    c('쇠붙이', n('M:ui_equip_metal_0', 1, 3, 4)),
    c('장비 꾸러미', ['M:ui_equip_gear']),
    c('나무', ['M:ui_equip_wood']),
    c('RPG 팩 장비', ['R:070_Equip_10'])]],
  ['화면', 'buy', '사고팔기', 'buy', [
    c('거래', n('M:ui_purchase_0', 1, 2, 3, 4)),
    c('RPG 팩 거래', ['R:079_Buy_sell_01']),
    c('동전 여러 닢', n('M:coins_pickup_shake_0', 2, 7), { cut: 0.6 })]],
  ['생활', 'door', '문 열기', 'door', [
    c('문 닫히는 소리', n('M:door_wood_close_0', 1, 2, 3)),
    c('헛간 문', ['F:Barn_Door_Open']),
    c('쇠문', n('M:door_metal_open_0', 3, 4))]],
  ['생활', 'hoe', '괭이질', 'hoe', [
    c('삽으로 파기', n('F:Dig_', 1, 2)),
    c('쇠스랑', ['F:Pitchfork']),
    c('괭이와 삽 섞어서', ['F:Hoe_1', 'F:Hoe_2', 'F:Dig_1', 'F:Dig_2'])]],
  ['생활', 'harvest', '거두기', 'harvest', [
    c('제작 팩 수확', ['C:Harvest_1']),
    c('건초 만지기', ['F:Handling_Hay_1_short']),
    c('짧게 바스락', n('F:Step_grass_', 1, 2, 3))]],
  ['몸 바꾸기', 'transform', '몸 바꾸기', 'transform', [
    c('방패 마법', n('M:magic_spell_shield_0', 1, 2), { cut: 1.5 }),
    c('쏘는 마법', n('M:magic_spell_shot_0', 3, 4), { cut: 1.2 }),
    c('어두운 마법', n('M:magic_spell_black_0', 1, 3), { cut: 1.2 }),
    c('유물 쓰는 소리', ['M:magic_spell_light_02'], { cut: 1.5 })]],
  ['몸 바꾸기', 'twist_roar', '뒤틀림', 'twist_roar', [
    c('큰 짐승 B', n('M:monster_large_B_voice_0', 3, 4)),
    c('거대한 울음', n('M:monster_huge_voice_0', 1, 3)),
    c('지옥 같은 울음', n('M:monster_infernal_voice_0', 1, 2, 3, 4))]],
  ['몸 바꾸기', 'twisted', '뒤틀린 자의 울음', 'twisted', [
    c('뼈 괴물', n('M:monster_skeleton_voice_0', 1, 2, 3)),
    c('지옥 같은 울음', n('M:monster_infernal_voice_0', 1, 2, 3, 4)),
    c('중간 괴물 B', n('M:monster_medium_B_0', 1, 2, 3, 4))]],
];

const jobs = [];
const rows = ROWS.map(([group, id, name, now, more]) => {
  const { vol, from, cut, tone, skip } = SFX_FILES[now];
  const options = [{ label: id === now ? '지금 게임' : '지금 게임 (따로 없음)', from, cut, tone, skip }, ...more].map((o) => ({
    label: o.label, from: o.from, cut: o.cut, tone: o.tone, skip: o.skip,
    clips: o.from.map((src) => jobs.push({ src, cut: o.cut, tone: o.tone, skip: o.skip }) - 1),
  }));
  return { group, id, name, vol, options };
});
// 같은 소리를 같은 손질로 두 번 담지 않는다
const seen = new Map(), uniq = [];
const at = jobs.map((j) => {
  const key = JSON.stringify(j);
  if (!seen.has(key)) seen.set(key, uniq.push(j) - 1);
  return seen.get(key);
});
for (const r of rows) for (const o of r.options) o.clips = o.clips.map((k) => at[k]);
const clips = (await convertAll(uniq)).map((b) => b.toString('base64'));

const dir = join(import.meta.dirname, '..', 'sfx-packs');
const data = JSON.stringify({ rows, clips }).replaceAll('<', '\\u003c');
const page = readFileSync(join(import.meta.dirname, 'sfx-pick.html'), 'utf8').replace('/*DATA*/null', () => data);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'sfx-pick.html'), page);
console.log(`[sfx] 고를 소리 ${rows.length}가지, 파일 ${clips.length}개 → midas/sfx-packs/sfx-pick.html (${Math.round(page.length / 1024)}KB)`);
