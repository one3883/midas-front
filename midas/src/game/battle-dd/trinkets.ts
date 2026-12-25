// 대열 전투 시험판의 장신구 490개. 효과와 숫자는 다키스트 던전 1의 trinkets/ 자료 그대로이고, 이름은 우리 것이다([임시]).
// 한 줄: 원작 번호 | 이름 | 등급 | 이 사람만 (비면 누구나) | 한 편성에 들고 갈 수 있는 수(0은 마음껏) | 효과
// 효과: 능력치±숫자@조건. 조건은 gear.ts가 읽는다.
export const TRINKET_ROWS = `
crow_wingfeather|검은 새의 날개깃|crow||1|dodge+10 diseaseRes+33@light<75 moveRes+33@light<50 stressTaken+15
crow_tailfeather|검은 새의 꽁지깃|crow||1|spd+4 diseaseRes+33@light<75 stunRes+33@light<50 stressTaken+15
crow_talon|검은 새의 발톱|crow||1|crit+7 diseaseRes+33@light<75 bleedCh+33@light<50 stressTaken+15
crow_eye|검은 새의 눈알|crow||1|acc+10 diseaseRes+33@light<75 scout+15@light<50 stressTaken+15
ancestors_coat|옛 주인의 외투|ancestral||1|dodge+15 stressTaken+10
ancestors_musket_ball|옛 주인의 납알|ancestral||1|crit+8@ranged dmg+10@ranged stressTaken+10
ancestors_pistol|옛 주인의 손쇠뇌|ancestral||1|acc+15@ranged spd+3 stressTaken+10
ancestors_pen|옛 주인의 깃펜|ancestral||1|crit+8@melee dmg+10@melee stressTaken+10
ancestors_portrait|옛 주인의 초상|ancestral||1|xp+50 stressTaken+10
ancestors_lantern|옛 주인의 손등불|ancestral||1|surpriseUs-20 surpriseFoe+20 stressTaken+10
ancestors_handkerchief|옛 주인의 손수건|ancestral||1|bleedRes+50 diseaseRes+50 stressTaken+10
ancestors_moustache_cream|옛 주인의 수염 기름|ancestral||1|blightRes+50 debuffRes+50 stressTaken+10
ancestors_signet_ring|옛 주인의 도장 반지|ancestral||1|acc+10 prot+10 stressTaken+10
ancestors_map|옛 주인의 지도|ancestral_shambler||1|trapRes+25 scout+25 stressTaken+10
ancestors_candle|옛 주인의 초|ancestral_shambler||1|dmg+15@light>50 spd+2@light>50 dodge+5@light>50 stressTaken+10
ancestors_tentacle_idol|옛 주인의 이상한 조각상|ancestral_shambler||1|virtue+20 deathRes+8
ancestors_bottle|옛 주인의 술병|ancestral_shambler||1|maxHp+25 food+50 stressTaken+10
ancestors_scroll|옛 주인의 두루마리|ancestral_shambler||1|healDone+25 calmDone+25 stressTaken+10
sacred_scroll|큰 치료 비방|very_rare|physician|0|stressTaken-10 healDone+33 stunCh-10 dmg-33
legendary_bracer|이름난 장사의 팔찌|very_rare||0|dmg+20 spd-1 stressTaken+10
focus_ring|숨 모으는 반지|very_rare||0|acc+10 crit+5 dodge-8
tough_ring|두꺼운 쇠반지|very_rare||0|prot+10 maxHp+15 dmg-15 stressTaken+10
cleansing_crystal|맑은 물 구슬|very_rare||0|blightRes+40 bleedRes+40 debuffRes+40 blightCh-15 bleedCh-15 debuffCh-15
spiked_collar|쇠못 박은 개목걸이|very_rare|keeper|0|dmg+20 bleedCh+30 healTaken-20 healDone-50
poisoning_buckle|사수의 뿔 버클|very_rare|scout|0|dmg+20@ranged acc+15@ranged dmg-10@melee crit-5@melee
wrathful_bandana|성난 사냥꾼의 머리띠|very_rare|archer|0|dmg+25@rank=4 debuffCh+30 healDone-50
blasphemous_vial|금지된 약병|very_rare|herbalist|0|acc+10@ranged stunCh+20 blightCh+20 stressTaken+25
book_of_holiness|마음 다스리는 책|uncommon||0|stressTaken-20 deathRes-10
demons_cauldron|얼어붙은 솥|very_rare|frost|0|stunCh+30 debuffCh+40 crit+3 virtue-10 stressTaken+15
berserk_mask|날뛰는 쇠 탈|very_rare|smith|0|crit+8 spd+3 virtue-10 healTaken-33
raiders_talisman|빈집털이의 부적|very_rare|tailor|0|crit+5 trapRes+30 spd+2 scout+15 maxHp-10
heros_ring|꺾이지 않는 반지|very_rare||0|virtue+25
holy_orders|기사단장의 임명장|very_rare|knight|0|virtue+15 stressTaken-20 deathRes+12 blightRes-20 bleedRes-20
hells_hairpin|밤 경비의 비녀|very_rare|guard|0|crit+10@light<25 acc+15@light<25 debuffRes-10 bleedRes-10
guardians_shield|뒷줄 지킴이의 방패|very_rare|captain|0|prot+10@rank=4 healTaken+50@rank=4 dodge+10@rank=4
dark_tambourine|어둠 속의 탬버린|very_rare|innkeeper|0|deathRes+12 stressTaken-25@light<26 virtue+10@light<26
agile_talon|날랜 발톱|common|hunter|0|spd+1 dodge+4
martyrs_seal|마지막 숨의 인장|very_rare||0|dmg+60@door crit+14@door deathRes+12 maxHp+15
sun_ring|한낮의 반지|rare||0|dmg+10@light>75 acc+5@light>75 stressTaken+10
sun_cloak|한낮의 망토|rare||0|prot+5@light>75 dodge+10@light>75 stressTaken+10
berserk_charm|피 끓는 부적|rare||0|spd+3 dmg+15 stressTaken+15 acc-5 virtue-10
moon_ring|한밤의 반지|rare||0|dmg+15@light<25 acc+10@light<25 stressTaken+10
camouflage_cloak|풀빛 망토|uncommon||0|dodge+15@light>75 stunRes-20
feather_crystal|깃털 든 수정|rare||0|spd+2 dodge+8 stunRes-20 moveRes-20
brawlers_gloves|앞줄 싸움꾼의 장갑|rare||0|dmg+25@rank=1 crit-5 spd-1
life_crystal|굵은 숨 수정|uncommon||0|maxHp+20 spd-1
moon_cloak|한밤의 망토|rare||0|prot+15@light<26 dodge+10@light<26 stressTaken+10
quick_draw_charm|먼저 뽑는 부적|rare||0|spd+8@first crit+12@first spd-3@later
commanders_orders|기사단의 명령서|rare|knight|0|calmTaken+15 healDone+33 dmg-10
lucky_talisman|행운의 골무|rare|tailor|0|dodge+12 acc+10@ranged stressTaken+10
snipers_ring|맨 뒷줄의 반지|rare||0|acc+15@rank=4 spd-2 crit+4@rank=4
rampart_shield|밀어붙이는 방패|rare|captain|0|moveCh+40 stunCh+30 dmg-15
bulls_eye_bandana|한가운데 머리띠|rare|archer|0|acc+8 crit+5 dodge-4
protective_collar|두툼한 개목걸이|rare|keeper|0|dodge+12 dmg-15
recovery_charm|새살 부적|rare||0|healTaken+40
bright_tambourine|환한 날의 탬버린|rare|innkeeper|0|stressTaken-25@light>75 stressTaken+15@light<51 calmDone+20
immunity_mask|막아 주는 쇠 탈|rare|smith|0|stunRes+40 blightRes+30 bleedRes+30 maxHp-10
book_of_sanity|제정신을 지키는 책|very_rare||0|stressTaken-20
sharpening_sheath|날 세우는 칼집|rare|scout|0|crit+7@melee bleedCh+40 spd-1
witchs_vial|쓴 풀 약병|common|herbalist|0|stunCh+15
heavens_hairpin|낮 경비의 비녀|rare|guard|0|stressTaken-25@light>75 acc+10@light>75
sacrificial_cauldron|손톱을 태우는 솥|rare|frost|0|dmg+20 stressTaken+10
hunters_talon|큰 사냥꾼의 발톱|rare|hunter|0|crit+6 acc+10 food+50
fasting_seal|굶는 이의 인장|rare||0|food-100 starve-100 dodge+5 starveStress-100 campStress-100
profane_scroll|앞에 서는 의원의 비방|rare|physician|0|dmg+15 prot+10@rank=2 healDone+33@rank=2 stressTaken+15
book_of_holy_healing|낡은 치료 책|rare|physician|0|healDone+25 maxHp-15
shimmering_cloak|아른거리는 망토|uncommon||0|dodge+8 healTaken-33
haste_chalice|서두르는 이의 잔|uncommon|physician|0|spd+8@first spd+2@later stunCh-25
double_edged_pendant|양날 목걸이|uncommon|guard|0|maxHp+15 stunRes-20
stun_amulet|울리는 목걸이|uncommon||0|stunCh+10 stunRes+20 dodge-4
solar_bracer|햇볕 팔찌|uncommon||0|crit+4@light>75 dodge+5@light>75 crit-5@light<50 dodge-6@light<51
bleed_amulet|붉은 목걸이|uncommon||0|bleedCh+20 bleedRes+20 blightRes-20
paralyzers_crest|멍하게 하는 휘장|uncommon|knight|0|stunCh+20 dodge-2
fortunate_armlet|운 좋은 팔띠|uncommon|smith|0|acc+8 crit+3 stressTaken+10
book_of_relaxation|느긋해지는 책|uncommon||0|stressTaken-10 acc+4 dodge-4
diseased_herb|곰팡이 핀 약초|common|herbalist|0|diseaseRes+40
dodgy_sheath|비켜서는 칼집|uncommon|scout|0|dodge+8 spd+1 acc-10@ranged
steady_bracer|흔들림 없는 팔찌|uncommon||0|acc+10@ranged dodge-2
heavy_boots|무거운 장화|uncommon||0|moveRes+40 prot+20 spd-2
calming_crystal|고요한 수정|uncommon||0|stressTaken-15 spd-1
longevity_eyepatch|오래 산 이의 안대|uncommon|captain|0|maxHp+15 spd-2
cursed_incense|불길한 향|uncommon|frost|0|debuffCh+40 moveCh+20 maxHp-10
seer_stone|먼저 보는 돌|uncommon||0|scout+15 spd-1
cudgel_weight|몽둥이 추|uncommon|keeper|0|stunCh+25 spd-1
critical_dice|급소 주사위|uncommon|innkeeper|0|crit+7
seers_satchel|독풀 주머니|uncommon|tailor|0|blightCh+25 spd+1 dodge-4
swift_cloak|가벼운 망토|uncommon||0|spd+2 moveRes-20
gamblers_charm|노름꾼의 부적|uncommon||0|maxHp+15 deathRes-10
worrystone|만지작거리는 돌|uncommon||0|virtue+10 stressTaken-10 spd-1
book_of_constitution|튼튼해지는 책|uncommon||0|blightRes+30 diseaseRes+30 spd-1
blight_amulet|푸른 독 목걸이|uncommon||0|blightCh+20 blightRes+20 bleedRes-20
dark_bracer|그늘 팔찌|uncommon||0|crit+8@light<26 dodge+5@light<51 dmg-10@light>51
debuff_amulet|힘 빼는 목걸이|uncommon||0|debuffCh+30 debuffRes+30 dodge-4
surgical_glove|째는 이의 장갑|uncommon||0|crit+8@melee acc+5@melee moveRes-20 debuffRes-10
campers_helmet|노숙하는 이의 투구|uncommon|hunter|0|calmTaken+20@camp scout+10
tenacity_ring|끈질긴 반지|uncommon||0|deathRes+10 dodge+5 crit-5
medics_greaves|약초꾼의 각반|uncommon|archer|0|healDone+33
solar_crown|햇볕 관|rare||0|stressTaken-20@light>75
move_amulet|떠미는 목걸이|uncommon||0|moveCh+20 moveRes+30 debuffRes-20
book_of_rage|성난 이의 책|uncommon||0|dmg+20@hp<33 crit+8@hp<33 bleedRes-10 blightRes-10
dark_crown|그늘 관|rare||0|stressTaken-25@light<26 virtue+15@light<26
damage_stone|센 돌|common||0|dmg+10 dodge-4
knights_crest|기사 휘장|common|knight|0|maxHp+10
swordsmans_crest|칼잡이 휘장|common|knight|0|dmg+10@melee healDone-50
youth_chalice|생기 도는 잔|uncommon|physician|0|maxHp+20 dmg-10
survival_guide|길눈 책|common||0|scout+10 trapRes+10 spd-1
slippery_boots|미끄러운 장화|common||0|dodge+4 moveRes-20
wounding_helmet|들이받는 투구|very_rare|hunter|0|dmg+25@melee moveCh-25 stunCh-20
bloodthirst_ring|배고픔 잊는 반지|uncommon||0|food-100 maxHp+10 healTaken-25
warriors_bracer|싸움꾼의 팔찌|common||0|dmg+10@melee dodge-4
book_of_intuition|눈치 책|common||0|surpriseUs-20 spd-1
agility_whistle|날랜 호루라기|common|keeper|0|dodge+4 spd+1 debuffRes-20
defenders_seal|막는 이의 인장|common|knight|0|prot+5 crit-3
archers_ring|활잡이 반지|common||0|acc+5@ranged spd-1
deteriorating_bracer|닳아 가는 팔찌|common||0|dodge+10@hp>75 dodge-6@hp<50
flashfire_gunpowder|빠른 불심지|common|scout|0|dmg+10@ranged stunRes-20
recovery_chalice|기운 차리는 잔|common|physician|0|virtue+10 maxHp-5
drifters_buckle|떠돌이의 버클|common|scout|0|trapRes+10 dodge+4 calmTaken-5
sly_eyepatch|능청스러운 안대|common|captain|0|dodge+4 stunRes-10 moveRes-10
bleeding_pendant|피 맺힌 목걸이|common|guard|0|bleedCh+15
reckless_charm|앞만 보는 부적|common||0|acc+5 dodge-2
lucky_dice|행운 주사위|common|innkeeper|0|acc+4 dodge+4
poisoned_herb|독 밴 약초|uncommon|herbalist|0|blightCh+40 maxHp-15
selfish_armlet|혼자 나서는 팔띠|common|smith|0|dmg+15@rank=1 virtue-3
unholy_slayers_ring|산송장 사냥 반지|rare||0|dmg+25@vs=unholy dodge-8
bloodied_fetish|피 묻은 인형|common||0|blightRes+20 bleedRes+20 diseaseRes-20
snake_oil|만병통치 기름|common||0|stressTaken-10
warriors_cap|싸움꾼의 모자|common||0|acc+5@melee
stunning_satchel|독침 주머니|common|tailor|0|dmg+20@vsBlight
dazzling_charm|눈부신 부적|common||0|stunCh+10
speed_stone|빠른 돌|common||0|spd+1
cursed_buckle|재수 없는 버클|common|scout|0|crit+5 stressTaken+5 virtue-3
healing_armlet|아무는 팔띠|common|smith|0|healTaken+20
evasion_incense|흐릿한 향|common|frost|0|dodge+8 spd-1
blood_charm|피 멎는 부적|uncommon||0|bleedRes+30
rotgut_censer|독한 술 향로|common|herbalist|0|acc+8 maxHp-5
eldritch_killing_incense|기괴한 것 쫓는 향|common|frost|0|crit+6@vs=eldritch dmg+15@vs=eldritch
scouting_whistle|길 찾는 호루라기|common|keeper|0|scout+20@light<51 trapRes+20
cleansing_eyepatch|깨끗한 안대|common|captain|0|blightRes+30 diseaseRes+20 dodge-2
selfish_pendant|저만 아는 목걸이|common|guard|0|stressTaken-15
caution_cloak|조심스러운 망토|common||0|scout+10 spd-10@first
bloody_dice|피 묻은 주사위|common|innkeeper|0|bleedCh+30 bleedRes-10
man_slayers_ring|사람 사냥 반지|rare||0|dmg+25@vs=man dodge-8
sturdy_greaves|버티는 각반|common|archer|0|moveRes+30 moveCh+30 spd-1
beast_slayers_ring|짐승 사냥 반지|rare||0|dmg+25@vs=beast dodge-8
chirurgeons_charm|약손 부적|uncommon||0|healDone+15
quickening_satchel|가벼운 주머니|common|tailor|0|spd+2
vengeful_greaves|앙갚음 각반|common|archer|0|crit+3
bloody_herb|피 먹은 약초|rare|herbalist|0|acc+10@melee bleedCh+30 dmg+20@melee
unmovable_helmet|꿈쩍 않는 투구|common|hunter|0|moveRes+30 moveCh+20
eldritch_slayers_ring|기괴한 것 사냥 반지|rare||0|dmg+25@vs=eldritch dodge-8
accuracy_stone|겨눔 조약돌|very_common||0|acc+4 spd-1
health_stone|튼튼 조약돌|very_common||0|maxHp+10 spd-1
protection_stone|단단 조약돌|very_common||0|prot+5 spd-1
dodge_stone|비킴 조약돌|very_common||0|dodge+4 spd-1
critical_stone|급소 조약돌|very_common||0|crit+3 spd-1
bleed_stone|핏빛 조약돌|very_common||0|bleedCh+15 spd-1
bleed_charm|지혈 매듭|very_common||0|bleedRes+20 dodge-2
stun_stone|멍한 조약돌|very_common||0|stunCh+10 spd-1
blight_stone|독 조약돌|very_common||0|blightCh+15 spd-1
stun_charm|정신 드는 매듭|very_common||0|stunRes+20 dodge-2
debuff_stone|힘 빼는 조약돌|very_common||0|debuffCh+15 spd-1
debuff_charm|기운 매듭|very_common||0|debuffRes+20 dodge-2
blight_charm|해독 매듭|very_common||0|blightRes+20 dodge-2
move_charm|발 붙이는 매듭|very_common||0|moveRes+20 spd-1
move_stone|떠미는 조약돌|very_common||0|moveCh+15 spd-1
disease_charm|병 막는 매듭|very_common||0|diseaseRes+20 dodge-2
padlock_1|점토 자물쇠|common|mika|0|virtue+10
padlock_2|녹슨 자물쇠|uncommon|mika|0|stunCh+20 blightCh+20
padlock_3|두꺼운 자물쇠|uncommon|mika|0|prot+15 spd-1
padlock_4|헐거운 자물쇠|rare|mika|0|dmg+10 spd+3 maxHp-10
padlock_5|조용한 자물쇠|very_rare|mika|0|armStress-40@arm modeStress-40
antiq_1|연기 배는 천|common|merchant|0|dodge+10
antiq_2|단골의 선물|uncommon|merchant|0|healTaken+33
antiq_3|무거운 장부|uncommon|merchant|0|prot+25
antiq_4|재빠른 저울|rare|merchant|0|spd+4 debuffCh+20
antiq_5|향 피우는 그릇|very_rare|merchant|0|healDone+50 maxHp+15
madman_1|중얼거리는 돌|madman||1|stressTaken-25
madman_2|끈으로 묶은 갑옷 조각|madman||1|maxHp+15 dodge+8 acc-2
madman_3|거꾸로 신은 신|madman||1|spd+2 dmg+15 stressTaken+10
collector_1|수집꾼의 첫째 표본|collector||1|dmg+25 maxHp-10 stressTaken+20
collector_2|수집꾼의 둘째 표본|collector||1|prot+25 stressTaken+20
collector_3|수집꾼의 셋째 표본|collector||1|healDone+30 stressTaken+20
dd_trinket|마주 보지 않는 부적|darkest_dungeon||3|stressTaken-100@gaze dmgTaken-100@gaze
crest_of_1100|천백 사람의 휘장|kickstarter||1|virtue+25 stressTaken-15
boss_necromancer|무덤지기의 목깃|trophy||1|dmg+20@vs=unholy crit+8@vs=unholy
boss_hag|늪 노파의 국자|trophy||1|blightCh+30 blightRes+40 diseaseRes+40
boss_wilbur|새끼 돼지의 깃발|trophy||1|stunRes+50 dodge+10
boss_siren|물속 노래의 소라|trophy||1|debuffRes+50 stressTaken-20
boss_cannon|큰 쇠뇌의 심지|trophy||1|spd+2 dmg+10@ranged crit+6@ranged
boss_prophet|헛소리꾼의 눈|trophy||1|acc+15@rank=4 spd+3@rank=4 stressTaken-15@rank=4
boss_flesh|엉긴 살의 심장|trophy||1|bleedRes+50 maxHp+15
boss_crew|가라앉은 배의 닻|trophy||1|moveRes+50 healTaken+20
boss_tassle|두목의 술 장식|trophy||1|dmg+20@vsMark acc+10@vsMark crit+5@vsBig
fortifying_garlic|묵은 마늘|very_rare||1|blightRes+33 bleedRes+33 diseaseRes+33
ethereal_crucifix|비치는 막대 부적|very_rare||1|dmg+25@vs=eldritch bleedRes+30 maxHp-20
tempting_goblet|붉은 술잔|courtier||1|maxHp+20 spd+3 dodge+8 stressTaken+25 virtue-10
aurora_pendant|또렷한 단추|kickstarter||1|acc+6@ranged virtue+10@light>75 virtue-8@light<26
boots_of_much_kicking|단단한 열쇠|kickstarter||1|dmg+10 crit+4 prot+6 moveRes-10@camp trapRes-10@camp xp-16@camp
cloak_of_the_heavens|날랜 숟가락|kickstarter||1|stressTaken-15@light<26 spd+6@light>75 moveRes-10@light<26 crit-4@light>75
stone_of_hearth|차분한 방울|kickstarter||1|stressTaken-15 healDone-13
the_bloodied_shroud|비켜 가는 리본|kickstarter||1|dmg+13@hp<25 dodge+8@hp<25 healTaken-13
howling_devil|센 동전|kickstarter||1|crit+5@rank=1 stressTaken-10 dmg+13@light<26 surpriseFoe-8 scout-4@light>75 surpriseFoe-8@light>75
crucifix_for_the_lord|잘 아무는 나무 인형|kickstarter||1|prot+3 healTaken+7 dmg+5 xp-16
skullyfm|차분한 머리빗|kickstarter||1|dmg+10 stressTaken-10 healTaken-13@rank=4 healDone-13@rank=4
libro_tenedo|숨죽인 골무|kickstarter||1|surpriseFoe+10@foes=eldritch crit+5@vs=eldritch trapRes-10
diadem_of_the_arcane|단단한 실패|kickstarter||1|prot+12@vs=eldritch scout-4
the_tome_of_magrus|약손 유리구슬|kickstarter||1|prot+8@door dodge+8@rank=1 healDone+17@rank=4 stressTaken+10@door healTaken-13@rank=1 stressTaken+10@rank=4
gryphons_ring|차분한 조개껍데기|kickstarter||1|stressTaken-15@rank=1 debuffRes+15@rank=1 moveRes-10@light<26 crit-4@light<26
light_repetition|날랜 굽은 못|kickstarter||1|spd+5@light>75 crit+5@light>75 acc+6@light>75 diseaseRes-10@later prot-6@later deathRes-6@later
bogis_bulwark|단단한 종이새|kickstarter||1|prot+6 maxHp+10 healDone-13@hp>75
truth|또렷한 뼛조각|kickstarter||1|acc+7 stressTaken+10@foes=eldritch
tome_of_the_dawn|약손 씨앗 주머니|kickstarter||1|prot+11@light<26 healDone+23@light<26 debuffRes-10@rank=4 virtue-8@rank=4 surpriseFoe-8@rank=4
the_spade_of_aces|잘 아무는 촛대|kickstarter||1|deathRes+6 crit+5@door healTaken+17@door stunRes-10@first debuffRes-10@hp>75 virtue-8@rank=4
fools_bane|센 잉크병|kickstarter||1|crit+4 acc+5 dmg+10 prot-6 starve+50 bleedRes-10
ingrown_toe_nail|약손 거울 조각|kickstarter||1|bleedRes+5 surpriseFoe+6@light>75 healDone+10@hp>75 crit-4
squittens_survival_guide|정신 맑은 손칼|kickstarter||1|maxHp+10 stunRes+13@hp<25 surpriseFoe-8@first
forlorn_memento|단단한 가죽끈|kickstarter||1|prot+6@light<26 dmg+10@light<26 stressTaken-10@light<26 moveRes-10 deathRes-6
amulet_of_superior_asphyxiation|비켜 가는 허리띠|kickstarter||1|maxHp+5 dodge+3 dmg+5 healTaken-13@first
bloodbrine|약손 귀걸이|kickstarter||1|healDone+30@rank=4 food+50@camp maxHp-10
hound_crest|날랜 털양말|kickstarter||1|spd+4 dmg+10 acc+5 crit-12@camp
sanguinary_talons|센 모자|kickstarter||1|dmg+8@melee crit+2 dmg+5 healTaken-13
pet_rock|차분한 장갑 한 짝|kickstarter||1|dmg+5 stressTaken-5 crit+2 food+50@hp<25
beloveds_ring|날랜 호두|kickstarter||1|acc+5 dmg+10 spd+4 bleedRes-10 blightRes-10 diseaseRes-10
aakeskiol|단단한 말굽|kickstarter||1|virtue+4 deathRes+3 prot+3 spd-4@rank=4
the_scarecrows_brain|약손 편지|kickstarter||1|healDone+39 acc-15
highbornes_praise|단단한 피리|kickstarter||1|acc+5 moveRes+10 prot+6 crit-4@rank=4 surpriseFoe-8@rank=4 healDone-13@rank=4
keljores_lost_valor|차분한 그림 조각|kickstarter||1|prot+6 deathRes+6 stressTaken-13@light<26 dodge-6@light>75 spd-4@hp<25 food+50@light>75
vanders_signet|차분한 놀이 말|kickstarter||1|stressTaken-13@rank=4 acc+6@light>75 starve+50@camp
druidic_herb|약손 병마개|kickstarter||1|healDone+13 blightRes+10 spd-4
the_holy_grail|굳센 부채|kickstarter||1|deathRes+6 virtue+10@rank=1 dodge-6@hp>75
eye_for_the_feisty|차분한 손잡이|kickstarter||1|maxHp+5 virtue+4 stressTaken-5 stunRes-10@light<26
the_man_that_hides_a_demon|센 목도리|kickstarter||1|acc+6@light<26 dmg+13@light<26 stressTaken+10
thoons_guide|잘 아무는 헝겊 인형|kickstarter||1|acc+6@later crit+5@rank=1 healTaken+13 trapRes-10@camp moveRes-10@light<26 surpriseFoe-8@camp
the_red_hand|날랜 도장|kickstarter||1|crit+5@ranged spd+5@first dmg-10@melee
ajs_growling_tome_of_madness|잘 아무는 북채|kickstarter||1|dmg+10 healTaken+13 spd-4@first
the_harbinger|단단한 낚싯바늘|kickstarter||1|dmg+5 prot+6 starve+50@camp
emblem_of_trista|차분한 바늘꽂이|kickstarter||1|healTaken+13 stressTaken-13@foes=unholy crit+5@rank=1 virtue-8@light<26 acc-5@rank=4 acc-5@ranged
claws_of_the_cat|센 안경|kickstarter||1|crit+3 dmg+10@light<26 acc+5@light<26 stressTaken+10@light>75 moveRes-10@hp>75
philosophers_wisdom|또렷한 가위|kickstarter||1|virtue+8 acc+6@rank=4 stressTaken+10
scales_of_justice|단단한 단추|kickstarter||1|dmg+10 acc+5 prot+6 crit-4 dodge-6 spd-4
da_powar|또렷한 열쇠|kickstarter||1|acc+10 dmg+10 trapRes-30@camp
winstons_revenge|단단한 숟가락|kickstarter||1|stressTaken-10 prot+6 surpriseFoe+8 food+50 starve+100
the_eidolons_will|단단한 방울|kickstarter||1|stressTaken-10 maxHp+10 prot+6 healTaken-13 virtue-8 deathRes-6
stay_frosty_cloak|날랜 리본|kickstarter||1|spd+4 dodge+6 dodge+8@door dmg-10@first prot-6@door healTaken-13@door
violets_pet|날랜 동전|kickstarter||1|spd+3 crit+4@melee acc+5@melee starve+50 food+50
lumihiutale|약손 나무 인형|kickstarter||1|healDone+20 virtue+14@light<26 dmg-10@vs=man healTaken-13@light>75 scout-4@light<26
harpy_talon|날랜 머리빗|kickstarter||1|spd+4 dodge+8@light>75 crit-4
de_vermis_mysteriis|차분한 골무|kickstarter||1|stressTaken-20@foes=eldritch dodge-6@vs=eldritch
decusian_prayerbook|굳센 실패|kickstarter||1|virtue+12 xp-16@light<26
takaras_heart|센 유리구슬|kickstarter||1|dmg+10 deathRes+6 acc+5 dodge-6 prot-6@light<26 healTaken-13@light<26
lahzarels_phylactery|단단한 조개껍데기|kickstarter||1|crit+3@ranged prot+5@hp<25 surpriseFoe+4 maxHp-10
aru|비켜 가는 굽은 못|kickstarter||1|trapRes+5 dodge+3 diseaseRes+5 stressTaken+10@marked
bulk_smash|튼튼한 종이새|kickstarter||1|dmg+5 maxHp+5 crit+2 dmg-10@first
handy_haversack|약손 뼛조각|kickstarter||1|dmg+10@ranged healDone+13@later scout+3 healTaken-13@first dmg-10@melee
nagelring|비켜 가는 씨앗 주머니|kickstarter||1|stressTaken-10@light<26 dodge+6@light>75 virtue+6 maxHp-10 crit-4
dark_night_of_the_soul|단단한 촛대|kickstarter||1|stressTaken-13@light<26 prot+16@light<26 xp-48
full_throttle|날랜 잉크병|kickstarter||1|dmg+5 crit+3@hp<25 spd+2 trapRes-10@vs=unholy
hope_in_hand|차분한 거울 조각|kickstarter||1|acc+6@later stressTaken-13@later food+50@first
silent|날랜 손칼|kickstarter||1|dmg+13@hp>75 acc+6@light>75 spd+4 prot-6@light<26 dodge-6@vs=beast prot-6@door
shroud_of_the_midnight_charmer|튼튼한 가죽끈|kickstarter||1|deathRes+5 maxHp+10@rank=4 virtue+6 dmg-10@light<26 blightRes-10@first
dippys_little_black_book|차분한 허리띠|kickstarter||1|stressTaken-10 maxHp+10 virtue-8@light<26
the_radies|비켜 가는 귀걸이|kickstarter||1|stressTaken-13@door acc+5 dodge+8@light<26 food+50@light>75 prot-6@first moveRes-10@door
deus_da_morte_egito|잘 아무는 털양말|kickstarter||1|healTaken+17@door prot+8@vs=eldritch stressTaken-13@hp<25 stressTaken+10 dodge-6@rank=1 bleedRes-10@rank=4
wrath_of_khan|센 장갑 한 짝|kickstarter||1|crit+4 acc+5 dmg+10 spd-4 healTaken-13 prot-6
drop_of_rain|배우는 호두|kickstarter||1|healDone+13 healTaken+13 xp+20@light>75 stressTaken+10@light<26 stunRes-10@light<26 debuffRes-10@light<26
twilitinox|조심스러운 말굽|kickstarter||1|stressTaken-13@light<26 trapRes+13@light<26 surpriseFoe+10@rank=1 spd-4@rank=1 stunRes-10@hp<25 prot-6@light<26
the_glass_of_milk|단단한 편지|kickstarter||1|maxHp+10 prot+6 stressTaken+20
sacra_fracti|잘 아무는 피리|kickstarter||1|stressTaken-15 healTaken+20 acc-5@light<26 dodge-6@light<26 diseaseRes-10@rank=1
shard_of_rhembrandts_soul|단단한 그림 조각|kickstarter||1|maxHp+8 stressTaken-8 prot+6@vs=eldritch dmg-10@vs=eldritch dodge-6@vs=eldritch
corwyns_cape|센 놀이 말|kickstarter||1|crit+3@ranged dmg+8@ranged acc+4@ranged starve+50@door
edgecomb|잘 아무는 병마개|kickstarter||1|healDone+7 prot+3 healTaken+7 bleedRes-10@camp
eilif|단단한 부채|kickstarter||1|prot+3 maxHp+5 deathRes+5@door healDone-13@camp
grimoire_of_the_grey|차분한 목도리|kickstarter||1|deathRes+8@later stressTaken-13@later virtue-8@later
vial_of_tears|기운찬 헝겊 인형|kickstarter||1|dmg+10 debuffRes+13@light>75 acc+5 surpriseFoe-8 healTaken-13 deathRes-6@light>75
the_rolled_bones|날카로운 도장|kickstarter||1|crit+3@door crit+3@hp<25 crit+3@light<26 acc-5
patch_of_sight|또렷한 북채|kickstarter||1|acc+4@hp>75 crit+3@hp<25 scout+2 dodge-6
dorans_dice|비켜 가는 낚싯바늘|kickstarter||1|deathRes+5@hp<25 dmg+5 dodge+5@rank=1 bleedRes-10@first
blood_of_innocent|센 바늘꽂이|kickstarter||1|prot+6 dmg+13@rank=1 bleedRes+13@rank=1 dodge-6 dmg-10@rank=4 bleedRes-10@rank=4
malazan_book_of_the_fallen|센 가위|kickstarter||1|dmg+13@hp>75 acc+6@hp>75 moveRes+10 scout-4@light<26 debuffRes-10@light<26 deathRes-6@light<26
knohbodis_ring|단단한 리본|kickstarter||1|dodge+5 prot+5 maxHp+8 virtue-8 spd-4
house_bloodrage_signet_ring|센 나무 인형|kickstarter||1|crit+4 dmg+10 scout-4
pepperpot|차분한 실패|kickstarter||1|spd+3@rank=4 stressTaken-16@rank=4 food+50
shinjis_detail_charm|또렷한 유리구슬|kickstarter||1|acc+6@ranged crit+5@ranged stressTaken+10
reapers_hourglass|날랜 조개껍데기|kickstarter||1|spd+5@hp>75 dodge+8@hp>75 crit+5@hp>75 spd-4@hp<25 dodge-6@hp<25 acc-5@hp<25
drifters_bandana|센 굽은 못|kickstarter||1|virtue+8 dmg+13@ranged crit+5@ranged deathRes-6 stressTaken+10@hp<25 dodge-6@hp<25
chortling_pseudopod|날랜 종이새|kickstarter||1|stressTaken-8 virtue+8@light<26 spd+4@rank=1 surpriseFoe-8@foes=eldritch crit-4@first
the_black_swordsmans_guantlet|차분한 뼛조각|kickstarter||1|acc+7@rank=1 stressTaken-15@light<26 spd-4 bleedRes-10
silken_sheath|단단한 씨앗 주머니|kickstarter||1|dmg+10@rank=1 crit+4@rank=1 prot+6@hp>75 spd-4@foes=beast dodge-6@first
checkmate|잘 아무는 잉크병|kickstarter||1|dmg+13@door healTaken+17@hp<25 crit+5@door prot-6@rank=4 surpriseFoe-8@rank=4 healTaken-13@rank=4
brimstone_of_ice|숨죽인 거울 조각|kickstarter||1|stressTaken-5 surpriseFoe+6@hp<25 deathRes+5@light<26 spd-4@light>75
rayners_seal|단단한 손칼|kickstarter||1|virtue+8@rank=1 prot+6@rank=1 dmg+10@rank=1 healTaken-13@hp>75 spd-4@later
bernie_the_rock|차분한 가죽끈|kickstarter||1|stressTaken-15 starve+50@door
dark_irony|차분한 귀걸이|kickstarter||1|stressTaken-15 surpriseFoe-8
avalon|날랜 모자|kickstarter||1|spd+6 crit+6 prot-6@first diseaseRes-10@rank=1 blightRes-10@rank=1
zephyr|날랜 장갑 한 짝|kickstarter||1|healDone+13 spd+4 stressTaken-10 crit-4@first dmg-10@vs=beast acc-5@vs=unholy
black_design|날카로운 호두|kickstarter||1|crit+5@hp>75 deathRes+6 acc+5 food+50 prot-6@light<26 healDone-13@light<26
canis_doctrine|약손 말굽|kickstarter||1|stressTaken-5 healDone+10@camp surpriseFoe+6@rank=1 virtue-8@light<26
cloak_of_the_overwatch|비켜 가는 편지|kickstarter||1|dmg+5 dodge+3 surpriseFoe+4 starve+50@first
oviria|날랜 피리|kickstarter||1|dodge+3 acc+2 spd+2 moveRes-10@door
taersas_perseverance|굳센 그림 조각|kickstarter||1|virtue+12 food+50@light<26
scroll_of_the_divine_healer|약손 놀이 말|kickstarter||1|healDone+13 healDone+17@rank=4 deathRes+6 dmg-10 stressTaken+10@rank=1 prot-6
k_scorpio_necklace|날랜 병마개|kickstarter||1|crit+6@light<26 spd+3@light<26 dodge-6@light>75
negus_visage|또렷한 부채|kickstarter||1|acc+6@vsMark acc+6@rank=1 acc+6@melee healDone-13@hp>75 virtue-8@ranged food+50@light<26
surpisingly_lucky_satchel|또렷한 손잡이|kickstarter||1|virtue+4 acc+4@ranged crit+3@ranged food+50@door
thorwans_blood|단단한 목도리|kickstarter||1|prot+8@rank=4 debuffRes+10 food+50
arbalest_accolade|비켜 가는 헝겊 인형|kickstarter||1|dodge+3 dmg+5 virtue+4 moveRes-10@first
brutal_hairpin|센 도장|kickstarter||1|dmg+15 bleedRes-10@camp
knights_folly|센 북채|kickstarter||1|virtue+6 crit+4@rank=1 dmg+10@rank=1 dodge-6@light<26 prot-6@light<26
the_sopsok|날랜 낚싯바늘|kickstarter||1|diseaseRes+8@light<26 spd+3@light<26 surpriseFoe+6@light<26 acc-5@light<26
scent_of_sarnath|단단한 바늘꽂이|kickstarter||1|prot+9@vs=eldritch dodge+9@light<26 diseaseRes-10@vs=beast surpriseFoe-8@light<26
danger_zone|또렷한 안경|kickstarter||1|crit+6@rank=1 acc+7@rank=1 food+50@light<26 stressTaken+10@rank=4
the_cod_of_wisdom|단단한 가위|kickstarter||1|prot+9 stressTaken+10@light>75
braveheart|단단한 동전|kickstarter||1|prot+6 maxHp+10 virtue+8 dodge-6@rank=1 crit-8@rank=4
eirenes_visage|차분한 나무 인형|kickstarter||1|stressTaken-15 dmg-10@first
papyrus_containing_the_spell|비켜 가는 머리빗|kickstarter||1|dodge+8@vs=beast deathRes+8@vs=beast trapRes-10
invictus|차분한 유리구슬|kickstarter||1|stressTaken-15 trapRes-10@first
trouble|센 조개껍데기|kickstarter||1|dmg+10@melee crit+4@rank=1 virtue+6 dodge-6@rank=4 moveRes-10@rank=4
the_serpents_eye|또렷한 굽은 못|kickstarter||1|dmg+10 acc+6@light<26 food+50@hp<25
dragon_gods_mantle|굳센 종이새|kickstarter||1|virtue+10@foes=unholy dmg+10 stressTaken+10
the_book_of_ruin|질긴 뼛조각|kickstarter||1|deathRes+9 food+50@door
last_roll_a_testament|비켜 가는 촛대|kickstarter||1|acc+5@door dodge+6@door deathRes+6@door maxHp-10 moveRes-10@later
grimalkins_nip|배우는 잉크병|kickstarter||1|stressTaken-10 xp+16 surpriseFoe-8@light<26
aronynnes_bane|센 거울 조각|kickstarter||1|dmg+10 acc+5 surpriseFoe-8@light<26
demons_eye|또렷한 손칼|kickstarter||1|acc+5 acc+6@light<26 crit+5@light<26 stressTaken+10 virtue-8@light<26 stressTaken+10@light<26
agnus_dei|날카로운 가죽끈|kickstarter||1|dmg+8 crit+6 bleedRes-10@first healDone-13@light<26
stones_of_gelati_preziosi|잘 아무는 허리띠|kickstarter||1|healTaken+17@melee maxHp+13@hp>75 crit+5@hp<25 acc-5@light<26 dmg-10@rank=1 dodge-6
dead_mans_will|굳센 귀걸이|kickstarter||1|virtue+8 deathRes+6 deathRes+8@door healDone-13 dmg-10@first healTaken-13@rank=4
the_silver_mountain|차분한 털양말|kickstarter||1|bleedRes+13@rank=4 stressTaken-13@rank=4 crit+5@rank=4 scout-4@camp trapRes-20@rank=1
the_news|잘 아무는 모자|kickstarter||1|acc+6@vsMark healTaken+17@light>75 deathRes+6 spd-4 prot-6@light<26 virtue-8
behelit|센 호두|kickstarter||1|dmg+13@vs=eldritch virtue+8 maxHp-10@foes=eldritch
the_phalanx|단단한 놀이 말|kickstarter||1|prot+6@rank=1 moveRes+10@rank=1 stunRes+10@rank=1 spd-4 dodge-6
steelfists_bulwark|단단한 병마개|kickstarter||1|dmg+5 maxHp+5 prot+5@rank=1 spd-4@rank=4
blood_letter|비켜 가는 부채|kickstarter||1|dodge+8@rank=1 dmg+13@rank=1 crit-4@rank=1
fox_hound|날카로운 손잡이|kickstarter||1|acc+2 crit+4 dodge-6@light<26
spidersilk_cloak|비켜 가는 목도리|kickstarter||1|dodge+6 crit+4 surpriseFoe-8@light<26
le_roi_en_jaune|배우는 헝겊 인형|kickstarter||1|xp+24 stressTaken-15 surpriseFoe-8@rank=4 virtue-8@light<26 acc-5@vs=eldritch
gisklers_hairpin|차분한 도장|kickstarter||1|stressTaken-15@rank=1 acc+7@rank=1 stressTaken+10@rank=4 acc-5@rank=4
thunderflux|차분한 북채|kickstarter||1|crit+3@light<26 virtue+6@light<26 stressTaken-8@light<26 scout-4@light<26
the_black_halo|또렷한 낚싯바늘|kickstarter||1|virtue+14@hp<25 acc+8@rank=1 moveRes-10@first crit-4 trapRes-10@light<26
cloak_of_the_shadow_dancer|센 단추|kickstarter||1|dmg+13@hp<25 crit+4 deathRes+8@door dodge-6@light<26 prot-6@vs=unholy moveRes-10@first
lost_ring_of_the_serpent|독 안 타는 열쇠|kickstarter||1|blightRes+20 virtue-8 deathRes-6@door healTaken-13@camp
bulwark_of_faith|단단한 나무 인형|kickstarter||1|healDone+7 stunRes+8@later prot+5@rank=1 scout-4@light<26
scions_resolve|배우는 머리빗|kickstarter||1|deathRes+6 virtue+8 xp+16 acc-5 spd-4 maxHp-10
hysteresis|약손 골무|kickstarter||1|xp+16 healDone+26 trapRes-10@light<26 deathRes-6@first starve+50@door
wadmalaw|차분한 굽은 못|kickstarter||1|maxHp+10 stressTaken-10 deathRes-6@vs=eldritch debuffRes-10
yogs_thousand_eyes|단단한 뼛조각|kickstarter||1|acc+4 prot+6@vs=eldritch prot+6@vs=unholy stressTaken+10@foes=man blightRes-10@light<26
things_to_remember|차분한 씨앗 주머니|kickstarter||1|stressTaken-10 maxHp+10 healTaken-13@first
tiddlywink|약손 촛대|kickstarter||1|healDone+17@door healTaken+13 deathRes+8@door dodge-6@light>75 acc-5@light<26 spd-4
trials_of_the_trinity_the_relicants|날랜 거울 조각|kickstarter||1|debuffRes+8 spd+4@later stressTaken-8 moveRes-10@first trapRes-10@light>75
cowards_crutch|날랜 가죽끈|kickstarter||1|dodge+8@rank=4 spd+5@rank=4 dodge-6@rank=1
mine|센 허리띠|kickstarter||1|acc+5 dmg+13@light<26 healTaken-13@first
ghost_satchel|또렷한 귀걸이|kickstarter||1|crit+4@light<26 acc+5@light<26 moveRes+8 healTaken-13@light>75 maxHp-10
hope_in_hand_2|차분한 모자|kickstarter||1|stressTaken-15@later acc+5 healDone-13@first moveRes-10
dagnabits_crown|차분한 호두|kickstarter||1|acc+6@melee stressTaken-13@rank=1 healTaken+13 acc-5@rank=4 stressTaken+10@ranged virtue-8@door
aliandre|단단한 손잡이|kickstarter||1|prot+11@rank=1 stressTaken-18@light<26 healDone-13@hp>75 virtue-8@light>75 trapRes-10@vs=beast
kauthriens_stimpack|약손 목도리|kickstarter||1|acc+5 healDone+13 spd-4@first
rough-hewn_heart|배우는 도장|kickstarter||1|maxHp+10 xp+16 prot+6 dodge-6 trapRes-10 surpriseFoe-8
steel_toad|비켜 가는 북채|kickstarter||1|prot+3 dodge+5@rank=1 acc+4@rank=4 crit-4@first
tyruil|날카로운 낚싯바늘|kickstarter||1|crit+10@ranged food+50@first dodge-6@first healTaken-13@first
abyssal_tome|차분한 안경|kickstarter||1|stressTaken-10@light<26 deathRes+6@light<26 virtue+8@light<26 prot-6@light>75 healTaken-13@light>75
split_skullcap_memento|센 열쇠|kickstarter||1|dmg+15@light>75 virtue+8 moveRes-10 stressTaken+10
the_tome_of_stixx|단단한 머리빗|kickstarter||1|prot+12@light<26 virtue-8@camp
scroll_of_grimmr|날랜 골무|kickstarter||1|spd+4 healTaken+17@hp<25 food+50
bugle_horn_ring|단단한 유리구슬|kickstarter||1|prot+8@rank=1 moveRes+13@rank=1 virtue-8@rank=4
palid_mask|튼튼한 조개껍데기|kickstarter||1|maxHp+10 acc+5 dmg+10 dodge-6 prot-6 spd-4
cloak_of_shadows|날랜 뼛조각|kickstarter||1|dodge+5 spd+4@light<26 trapRes+8 maxHp-10 virtue-8@light<26
shigless_requium|비켜 가는 잉크병|kickstarter||1|acc+6@rank=1 crit+5@hp<25 dodge+8@door bleedRes-10@marked diseaseRes-10@light<26 moveRes-10@rank=1
talins_tale|단단한 거울 조각|kickstarter||1|prot+6@rank=1 maxHp+8 virtue+6 dmg-10@rank=4 acc-5@ranged
svallin|단단한 허리띠|kickstarter||1|prot+9@light>75 maxHp+15@light>75 dodge-6@vs=beast spd-4@foes=beast
torchwood|단단한 귀걸이|kickstarter||1|prot+10@rank=1 moveRes+8@rank=1 maxHp-10
starbreaker|날랜 말굽|kickstarter||1|spd+12 healDone-39@first
caretakers_hoodie|약손 피리|kickstarter||1|healDone+13 dodge+6 debuffRes+10 acc-5@first dmg-10@first crit-4@first
oath-breakers_sheathe|날랜 그림 조각|kickstarter||1|spd+6@light<26 acc+7@light<26 virtue-8 prot-6@light>75
lewd_vial|날랜 놀이 말|kickstarter||1|acc+6@camp spd+5@camp stressTaken-13@camp prot-6@camp diseaseRes-10@camp trapRes-10@camp
moonlight_greatsword|튼튼한 병마개|kickstarter||1|dmg+8@melee maxHp+8@rank=1 prot+3 healTaken-13@rank=4
eldritch_chamber_pot|배부른 부채|kickstarter||1|dmg+13@light<26 blightRes+10 food-20 maxHp-10@light>75 stressTaken+10 diseaseRes-10@first
red_pill|비켜 가는 손잡이|kickstarter||1|dodge+9 crit-4@first
old_lucky_rag|단단한 헝겊 인형|kickstarter||1|prot+5@melee dodge+3 stressTaken-5 diseaseRes-10@ranged
brilliant_clasp|센 낚싯바늘|kickstarter||1|crit+4@first dmg+10@first acc+5@first dmg-10@later crit-4@later
shroud_of_living_failures|날랜 바늘꽂이|kickstarter||1|dmg+10@ranged crit+4@ranged spd+4@marked dodge-6@light<26 stressTaken+10@hp<25
bloodstained_bounty_list|센 숟가락|kickstarter||1|crit+5@vsMark dmg+13@vsMark acc-5@vsMark
beneficence|차분한 리본|kickstarter||1|stressTaken-15 healDone-13@light<26
atlas|병 없는 동전|kickstarter||1|stressTaken-5 diseaseRes+8@door scout+3@light>75 virtue-8@light<26
pharmakon|센 머리빗|kickstarter||1|crit+2 dmg+5 acc+2 virtue-8@camp
talisman_of_passion|배우는 골무|kickstarter||1|xp+16 surpriseFoe+12@light<26 food+50 moveRes-10@light>75
purifying_vial|차분한 종이새|kickstarter||1|healTaken+10 crit+4@light>75 stressTaken-10@light>75 moveRes-10@light>75 spd-4
graviers_grimoire|날랜 씨앗 주머니|kickstarter||1|spd+3 prot+5 crit+3 dodge-6 trapRes-10
sieg_stories|차분한 촛대|kickstarter||1|stressTaken-10 acc+5 crit+4 crit-4@first acc-5@first prot-6@first
maleficence|약손 잉크병|kickstarter||1|acc+6@rank=1 healDone+17@light<26 virtue+10@light>75 dodge-6@hp>75 crit-4@light<26 spd-4@first
pamplemousse|비켜 가는 거울 조각|kickstarter||1|dodge+9@light>75 dmg+15@vsMark acc-5@light<26 stressTaken+10
the_face_of_frost|잘 아무는 손칼|kickstarter||1|bleedRes+10@door dodge+6@door healTaken+13@door spd-4 stressTaken+10
last_cinder|단단한 털양말|kickstarter||1|prot+5@light<26 virtue+6@rank=1 acc+4@rank=1 spd-4@door
danos_glory|날랜 편지|kickstarter||1|crit+4 acc+5 spd+4 scout-4@first stunRes-10@first virtue-8@first
kistras_prayer_book|차분한 피리|kickstarter||1|healDone+10 stressTaken-10@light>75 moveRes+10@light>75 dmg-10 stressTaken+10@hp<25
phoenix_tears|잘 아무는 그림 조각|kickstarter||1|maxHp+8 deathRes+5 healTaken+10 healTaken-13@door stressTaken+10@door
cloak_of_the_antedeluvian|날랜 부채|kickstarter||1|dodge+6 spd+4 acc+6@vs=eldritch stressTaken+10@foes=eldritch xp-16 dmg-10@vs=eldritch
moirai_bones|센 손잡이|kickstarter||1|crit+6@first dmg+15@later acc-5@first crit-4@later
jade_maiden_hairpin|날랜 목도리|kickstarter||1|spd+6@first prot+6 bleedRes-10 deathRes-6
brothers_soulstone|단단한 도장|kickstarter||1|stressTaken-5 dodge+3 prot+5@hp<25 acc-5@vs=man
eye_of_sathariel|단단한 북채|kickstarter||1|stressTaken-10 prot+8@vs=eldritch dmg+13@vs=eldritch maxHp-10 dodge-6@vs=eldritch spd-4@foes=eldritch
guise_of_the_harbinger|센 방울|kickstarter||1|dmg+5 acc+2 crit+2 stressTaken+10@door
ravenous_lions_ring|센 리본|kickstarter||1|dmg+15@melee crit+6@melee food+50 starve+50
masque_of_the_red_death|비켜 가는 동전|kickstarter||1|dodge+11 diseaseRes-10 healTaken-13
grandfathers_rose|또렷한 나무 인형|kickstarter||1|acc+6@rank=4 stressTaken-10 virtue+8 bleedRes-10@door surpriseFoe-8@light<26 trapRes-10@light<26
memory_of_true_love|차분한 잉크병|kickstarter||1|virtue+12 stressTaken-15 crit-4@first spd-4@first dmg-10@first
goliath_killer|센 손칼|kickstarter||1|acc+6@rank=1 dmg+13@rank=1 crit+5@rank=1 trapRes-10@rank=4 surpriseFoe-8@rank=4 healDone-13@rank=4
tiny_hatespike|비켜 가는 가죽끈|kickstarter||1|acc+7@melee dodge+9@rank=1 virtue-8@rank=4 crit-4@rank=4
tournament_victors_ribbon|비켜 가는 털양말|kickstarter||1|acc+5 dmg+10 dodge+6 starve+50 spd-4@rank=4 crit-4@rank=4
soul_of_the_neverborn|단단한 모자|kickstarter||1|maxHp+10 crit+5@light<26 prot+6 debuffRes-10@light>75 stressTaken+10@light>75 spd-4@light>75
chew_toy|잘 아무는 장갑 한 짝|kickstarter||1|stressTaken-10 healTaken+17@camp moveRes-10@light<26
arkenhelm|잘 아무는 호두|kickstarter||1|stressTaken-5 healTaken+10@light>75 stressTaken-8@hp>75 diseaseRes-10@hp<25
purity_of_albedo|약손 그림 조각|kickstarter||1|healDone+13 dodge+6 virtue+8 acc-5@camp moveRes-10@camp spd-4@camp
the_exiles_tears|배우는 놀이 말|kickstarter||1|stressTaken-8@hp<25 xp+12@hp<25 prot+5@hp<25 dmg-10@hp<25
zuilong|배우는 병마개|kickstarter||1|prot+6 dodge+8@vs=unholy xp+16 maxHp-10 trapRes-10@light<26 dodge-6@first
carnal_visage|조심스러운 부채|kickstarter||1|trapRes+10 surpriseFoe+8 food+50@door starve+50@first
mothers_love|단단한 안경|kickstarter||1|prot+11@hp<25 prot+11@light<26 acc-5@vs=man dmg-10@vs=man dodge-6@vs=man
the_mantle_of_the_owl|또렷한 숟가락|kickstarter||1|crit+5@hp<25 acc+6@vsMark stressTaken+10@light<26
leaders_crest|차분한 동전|kickstarter||1|prot+5 stressTaken-10@rank=1 dmg+10@rank=1 acc-5@rank=4 dmg-10@rank=4
ralackks_visage|숨죽인 나무 인형|kickstarter||1|acc+2 prot+3 surpriseFoe+6@rank=1 trapRes-10@rank=4
skin-bound_volume|단단한 골무|kickstarter||1|prot+9 dodge+9 blightRes-10@light<26 bleedRes-10@light<26 diseaseRes-10@light<26
bears_breath|정신 맑은 실패|kickstarter||1|maxHp+10 crit+4 stunRes+10 virtue-8@rank=4 xp-16@door acc-5@ranged
loris_lantern|차분한 손칼|kickstarter||1|virtue+6 acc+5@rank=4 stressTaken-10@light>75 acc-5@rank=1 crit-4@rank=1
adamant|단단한 장갑 한 짝|kickstarter||1|prot+6 moveRes+10 dodge-6 spd-4
the_cagoule|비켜 가는 호두|kickstarter||1|dodge+6 crit+4 acc+5 healDone-13@light<26 moveRes-10@rank=1 trapRes-10@light<26
the_tattered_king|날카로운 말굽|kickstarter||1|crit+6@vsMark surpriseFoe+8 deathRes-6@vs=man stressTaken+10
nevra|단단한 굽은 못|kickstarter||1|dmg+18@hp>75 prot+11@hp<25 healTaken-13@door starve+50@camp dodge-6
reliquary_of_the_forgotten_saint|튼튼한 뼛조각|kickstarter||1|maxHp+20@rank=1 deathRes-6@rank=4
mask_of_the_pious|비켜 가는 손칼|kickstarter||1|prot+6 dodge+8@hp<25 virtue+8 food+50@camp spd-4@hp>75 xp-16@hp>75
the_cthonian_texts|차분한 말굽|kickstarter||1|stressTaken-10@light<26 blightRes+10@light<26 healDone+10 stressTaken+10@light>75 blightRes-10@light>75
pavlovs_bell|센 편지|kickstarter||1|dmg+10@first acc+5@first crit+4@first starve+50 food+50
arzacs_tome_of_incantations|날카로운 피리|kickstarter||1|crit+12 dodge-18
amiga|날랜 손잡이|kickstarter||1|prot+6 spd+4 spd+5@hp<25 dmg-10 crit-4 healDone-13@light<26
tome_of_agh_be|튼튼한 목도리|kickstarter||1|maxHp+15 healTaken-13
the_reflectorum|단단한 잉크병|kickstarter||1|prot+6 deathRes+8@door healDone-13@foes=beast
eldritch_trophy|센 가죽끈|kickstarter||1|dmg+8@vs=eldritch virtue+6@light>75 deathRes+3 virtue-8@light<26
bulwark_of_volitok|단단한 호두|kickstarter||1|prot+3 maxHp+5 deathRes+5@light<26 spd-4@first
final_memento|질긴 말굽|kickstarter||1|deathRes+9 virtue-8
golf_gun|센 피리|kickstarter||1|dmg+13@ranged acc+6@ranged spd-4@camp
kalmas_last_chance|비켜 가는 그림 조각|kickstarter||1|acc+8@hp<25 dodge+9 prot-6@light<26 dmg-10@light<26 crit-4@light<26
eyepatch_of_iniative|센 병마개|kickstarter||1|dmg+20@first scout-4@rank=4
the_heart_shroud|센 부채|kickstarter||1|crit+4 dmg+13@melee dodge-6
cthulhus_requiem|센 헝겊 인형|kickstarter||1|dmg+10@rank=4 dmg+8 crit+4@ranged bleedRes-10@vs=man trapRes-10@light<26
wondergoths_special_blend|낡은 단단한 도장|kickstarter||1|prot+9@rank=4 stressTaken-15@rank=4 virtue-8@rank=1 blightRes-10@rank=1
pendant_of_the_lost_sister|날랜 북채|kickstarter||1|healDone+17@light>75 stunRes+13@light<26 spd+4 stressTaken+10@light<26 prot-6@vs=beast debuffRes-10@later
tear_of_nhays|날랜 안경|kickstarter||1|spd+3 dodge+5 healTaken+13@door stressTaken+10 stressTaken+10@door
nictybenmas|날카로운 가위|kickstarter||1|crit+6 moveRes-10@first
bones_of_zuh|피 안 나는 단추|kickstarter||1|virtue+6@door deathRes+5@hp<25 bleedRes+8@hp<25 stressTaken+10@light>75
burritopia|굶주림 참는 열쇠|kickstarter||1|food-20 starve-50@later healDone+13 moveRes-10@light<26 blightRes-10@later dodge-6
moonleafs_torture|뿌리박은 숟가락|kickstarter||1|moveRes+15@rank=1 dmg+15@melee bleedRes-10 stressTaken+10@rank=4
frontal_lobe_protector|약손 방울|kickstarter||1|prot+5 healDone+13@hp<25 dodge+5 diseaseRes-10@light<26 bleedRes-10@door
nicholas_shield_of_honour|튼튼한 리본|kickstarter||1|dmg+10 crit+5@hp<25 maxHp+13@light<26 spd-4 healDone-13@light>75 stressTaken+10@foes=eldritch
cadogans_shield|뿌리박은 동전|kickstarter||1|prot+3 virtue+6@rank=1 moveRes+8@hp>75 spd-4@rank=4
grythepinnen|낡은 단단한 나무 인형|kickstarter||1|crit+4 prot+8@rank=1 stressTaken-13@melee acc-5@hp<25 blightRes-10@door moveRes-10@ranged
the_voice_of_the_founder|약손 머리빗|kickstarter||1|healDone+26 diseaseRes+10 dodge-6 dmg-10 crit-4
hysterical_visage|비켜 가는 골무|kickstarter||1|dmg+10 crit+5@melee dodge+6 stressTaken+10@light>75 virtue-8 blightRes-10@door
kucorus_regard|잘 아무는 실패|kickstarter||1|acc+5@rank=1 dmg+10@rank=1 healTaken+13@hp<25 stressTaken+10@hp<25 stunRes-10@rank=1
the_winning_smile|배우는 유리구슬|kickstarter||1|xp+16 crit+5@melee dmg+13@light>75 moveRes-10 stressTaken+10@light<26 spd-4@hp<25
svalinn|잘 아무는 조개껍데기|kickstarter||1|prot+6 stressTaken-10 healTaken+13 dodge-6@light<26 healTaken-13@rank=4 debuffRes-10@light<26
winter_veil|잘 아무는 굽은 못|kickstarter||1|bleedRes+8 healTaken+13@hp<25 prot+6@ranged food+50@rank=1 starve+50@rank=1
forgotten_family_ring|잘 아무는 종이새|kickstarter||1|stressTaken-10 deathRes+8@door healTaken+13 surpriseFoe-8@light>75 spd-4@light>75 prot-6@first
amulet_of_yeti_fur|굶주림 참는 뼛조각|kickstarter||1|stressTaken-8@later trapRes+8@light<26 starve-30@hp<25 spd-4@light<26
false_grin|비켜 가는 모자|kickstarter||1|crit+2 surpriseFoe+6@hp>75 dodge+5@hp>75 virtue-8@light>75
beneath_the_dark|배우는 장갑 한 짝|kickstarter||1|stressTaken-13@light<26 xp+16 dodge-6@first
brace_of_thorns|잘 아무는 말굽|kickstarter||1|healTaken+26@hp<25 maxHp-10
hunlumb|잘 아무는 편지|kickstarter||1|maxHp+10 healTaken+17@hp<25 stunRes+13@rank=1 crit-4 surpriseFoe-8@light<26 moveRes-10@rank=4
huichis_bracelet|날카로운 그림 조각|kickstarter||1|acc+4 crit+6 stressTaken+10@hp<25 food+50@hp<25
the_ravens_brain|굶주림 참는 놀이 말|kickstarter||1|xp+20@rank=4 starve-50@camp blightRes+10 surpriseFoe-8@first maxHp-10@hp<25 food+50
des_chanceux|날랜 헝겊 인형|kickstarter||1|acc+4@light>75 crit+3@light>75 spd+3@light>75 xp-16@light<26
dad_jokes|약손 도장|kickstarter||1|healDone+23 stunRes-10@first dodge-6@melee
morgauzes_locket|차분한 낚싯바늘|kickstarter||1|prot+6 stressTaken-13@light<26 scout-4@light<26
mizirs_unfinished_bestiary|센 골무|kickstarter||1|dmg+15@vs=eldritch dmg+15@vs=unholy stressTaken+10 spd-4
thraximundars_rage|튼튼한 실패|kickstarter||1|dmg+10 maxHp+10 crit+4 bleedRes-10@first diseaseRes-10@first healDone-13@first
tetsuo|센 종이새|kickstarter||1|crit+2 dmg+5 acc+2 stressTaken+10@rank=4
numinis|낡은 단단한 뼛조각|kickstarter||1|dmg+10 prot+6 maxHp+10 dmg-10@hp<25 prot-6@hp<25 crit-4@hp<25
monorailpigs_seal|낡은 단단한 씨앗 주머니|kickstarter||1|dmg+5 prot+3 deathRes+5@door food+50@camp
morris_family_crest|또렷한 촛대|kickstarter||1|acc+10@melee acc-5@light<26
sansibas_cuppa|센 귀걸이|kickstarter||1|stressTaken-10 dmg+13@light<26 deathRes-6@first
loincloth|센 털양말|kickstarter||1|acc+4 crit+4@light<26 dmg+10@light<26 stunRes-10@rank=1 spd-4@hp<25
portrait_of_the_beloved|또렷한 모자|kickstarter||1|stressTaken-5 crit+3@ranged acc+4@ranged food+50@hp<25
headhunters_herbs|센 말굽|kickstarter||1|acc+6@vsMark dmg+13@vsMark crit+5@vsMark maxHp-10 healTaken-13 stunRes-10
necronomicon|약손 부채|kickstarter||1|healDone+26 spd+4 xp-48
concealed_dagger|날랜 가위|kickstarter||1|spd+3@first crit+3@first dmg+5 prot-6
claw_of_the_bellwether_beast|뿌리박은 단추|kickstarter||1|crit+6@light<26 moveRes+15@rank=1 stressTaken+10@light>75 food+50
bowmens_end|또렷한 방울|kickstarter||1|dmg+8 acc+5@ranged crit+4@vs=man healDone-13@hp>75 spd-4@hp<25
trenche_fist|비켜 가는 나무 인형|kickstarter||1|dodge+6 dmg+10 maxHp+10 acc-5@light<26 dmg-10@light<26 deathRes-6@light<26
edge_comb|약손 실패|kickstarter||1|healDone+17@rank=4 dodge+8@rank=4 blightRes+13@rank=4 dodge-6@rank=1 healDone-13@rank=1 blightRes-10@rank=1
the_true_knot|병 없는 유리구슬|kickstarter||1|diseaseRes+15 deathRes-6@later
helmet_of_the_mad_warrior|낡은 단단한 조개껍데기|kickstarter||1|prot+6 crit+4 maxHp+10 acc-5@rank=4 scout-4@rank=4 dodge-6@rank=4
t_doh_teddy_bear|차분한 편지|kickstarter||1|stressTaken-15 trapRes-10@later
`;
