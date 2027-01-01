// 적마다 우리 이름과 그림, 기술 이름. 수치는 monsterRows.ts(원작 자료에서 만든 것)에 있다.
// 한 줄: 자료 이름|화면 이름|그림|기술=이름, …   그림 뒤 ~숫자는 같은 그림을 나눠 쓰는 적을 가려 보려고 색을 돌린 각도.
// 그림이 모자라 대부분 빌려 쓴다.
export const BEASTS = `
brigand_cutthroat|도적|hunter-m-03|double_slice=몰아 베기,uppercut_slice=걷어차기,bandit_stabby=쑤시기,bandit_stabby_weak=달려들기
brigand_fusilier|활잡이 도적|scout-m-02|blunderbuss_shot=화살 퍼붓기,rushed_shot=허둥지둥 쏘기
brigand_blood|도적 두목|stoneKeeper-m-01|whip_party=사슬 휘두르기,whip_single=사슬로 후려치기,point_blank_shot=코앞에서 내려치기
brigand_cannon|화약 통발|sixleg~20|cannon_boom=화약 터뜨리기,cannon_misfire=불발,cannon_summon=패거리 부르기
brigand_fuseman|불붙이는 도적|scout-m-03|light_fuse=심지에 불붙이기,hot_shot=불씨 던지기
brigand_hunter|길잡이 도적|forestHunter-m-01|blunderbuss_shot=화살 퍼붓기,rushed_shot=허둥지둥 쏘기
brigand_raider|습격꾼|hunter-m-01|double_slice=몰아 베기,uppercut_slice=걷어차기,bandit_stabby=쑤시기,bandit_stabby_weak=달려들기
brigand_sapper|화약 두목|stoneKeeper-m-02|sapper_throw=화약 던져 두기,sapper_detonate=한꺼번에 터뜨리기,sapper_summon=화약통 굴려 오기,sapper_guard=부하 감싸기,sapper_stress=비웃기
brigand_barrel|화약통|sixleg~330|
rabid_dog|들개|dog|rabid_rush=달려들어 물기
madman|실성한 교단원|elder-m-01|accusation=손가락질,doomsay=끝을 외치기
cultist_brawler|교단 싸움꾼|riverWorker-m-01|brawler_claw=갈고리로 찢기,brawler_claw_weak=허우적대며 치기
cultist_witch|교단 지팡이꾼|wandMage-m-01|cultist_pull=번개로 끌기,cultist_push=번개로 밀기,cultist_incantation=겁주는 속삭임
cultist_warlord|교단 돌격대장|knight-m-01|brawler_claw_D=갈고리로 찢기,brawler_claw_weak=허우적대며 치기
cultist_harpy|교단 밤의 지팡이꾼|wandMage-f-01|cultist_pull_D=번개로 끌기,cultist_push_D=번개로 밀기,cultist_incantation_D=겁주는 속삭임
cultist_orgiastic|교단 간병인|frostMage-f-01|orgiastic_heal=상처 핥아 주기,orgiastic_guard=몸 던져 막기
cultist_shrouded|두건 쓴 교단원|teacherKnight-m-01|shrouded_melee=그늘에서 베기,shrouded_ranged=그늘에서 던지기
spider_webber|휘감는 뱀|snake|spider_web=휘감기,spider_bite=물기
spider_spitter|독사|snake~60|spider_spit=독 뱉기,spider_bite=물기
maggot|꿈틀이|snake~320|grave_nibble=갉아먹기
carrion_eater|썩은 고기 먹는 짐승|sixleg|munch=씹기
carrion_eater_big|썩은 고기 먹는 큰 짐승|sixleg~340|weaken_prey=먹이 무르게 하기,tentacle_devour=삼키기
ghoul|무덤 뒤지는 거인|twisted/basalt|rend=찢기,skull_toss=머리뼈 던지기,howl=울부짖기
gargoyle|돌 짐승|twisted/basalt~200|claw_flurry=마구 할퀴기,tail_whip=꼬리로 후려치기
collector|머리 모으는 자|physician-f-01|show_collection=모은 것 보여 주기,collect_call=머리들 불러내기,life_steal=목숨 빨기,collect_call_battle=싸우는 머리 부르기
collector_battle|싸우는 머리|twisted/steel~180|head_chomp=물어뜯기
collector_protect|막아서는 머리|twisted/steel~90|head_guard=감싸기,head_crush=들이받기
collector_shaman|중얼대는 머리|twisted/crystal~120|head_heal=되살리는 중얼거림,head_buff=부추기는 중얼거림,head_stress=소름 끼치는 중얼거림
skeleton_common|굳은 막일꾼|twisted/clay|cudgel=몽둥이질,cudgel_weak=비틀대며 치기
skeleton_militia|굳은 병사|twisted/steel|sword_strike=칼팔로 베기,sword_strike_weak=비틀대며 베기
skeleton_defender|굳은 방패병|twisted/steel~40|axe_strike=도끼팔로 찍기,shield_bash=방패팔로 밀치기,axe_strike_weak=비틀대며 찍기,shield_defend=막아서기
skeleton_courtier|굳은 술꾼|twisted/crystal|tempting_goblet=썩은 술 끼얹기,dagger_jab=가시로 찌르기
skeleton_arbalist|굳은 활잡이|twisted/crystal~290|crossbow_shot=가시 쏘기,bayonet_jab=가시로 밀치기
skeleton_spear|굳은 창병|twisted/steel~290|spear_thrust=창팔로 꿰기,impale=깊이 꿰기
skeleton_captain|굳은 대장|twisted/basalt~40|crushing_blow=짓이기기,ground_pound=땅 내려치기
skeleton_bearer|굳은 깃발잡이|twisted/clay~60|into_the_ranks=깃대로 휘두르기,wicked_surge=북돋우기,unholy_rally=쓰러진 자 일으키기
necromancer|주검을 부리는 자|elder-m-01~260|unholy_smite=앞줄 할퀴기,unholy_judgement=뒷줄 할퀴기,unholy_curse=저주 외우기
prophet|무너짐을 외치는 자|elder-f-01|prophet_mark=무너질 자리 가리키기,prophet_attack=무너뜨리기,eye_on_you=노려보기,fulminate=침 튀기며 외치기
pew_small|낮은 돌더미|forest-king~40|
pew_medium|돌더미|forest-king~20|
pew_large|높은 돌더미|forest-king~350|
swine_slasher|갈고리 돼지 거죽|riverWorker-m-01~330|hook_where_it_hurts=아픈 데 걸기
swine_wretch|게우는 돼지 거죽|farmer-m-02~60|vomit=게우기
swine_drummer|북 치는 돼지 거죽|farmer-m-01~330|drum_fear=겁주는 북소리,drum_debuff=맥 빠지는 북소리
swine_reaver|칼 든 돼지 거죽|earthWorker-m-01~330|butcher_cut=토막 내기,ball_and_chain=쇠공 휘두르기
swine_skiver|꼬챙이 돼지 거죽|innkeeper-f-01~330|spit_to_roast=꼬챙이에 꿰기,cripple_them=다리 꺾기,goring_flight=들이받고 물러나기
swinetaur|네발 돼지 거죽|moose|pig_spear=창 휘두르기,bull_rush=들이받기,trot_retreat=물러나기,backhand=손등으로 치기
swine_prince|돼지 거죽 우두머리|bear|obliterate_marked_one=점찍은 놈 뭉개기,obliterate_marked_two=점찍은 앞줄 뭉개기,obliterate_enraged=성나서 다 뭉개기,obliterate_blind=아무 데나 뭉개기
swine_piglet|깃발 든 새끼|dog~330|squeal=다 같이 듣는 비명,wilbur_mark_1=한 놈 점찍기,wilbur_mark_2=앞줄 점찍기,squeal_single=찢어지는 비명
formless_melee|살덩이 이빨|bear~320|formless_melee_attack=물어뜯기
formless_guard|살덩이 뼈|sixleg~300|formless_guard_attack=들이받기
formless_weak|살덩이 심줄|frogfolk~300|formless_weak_heal=살 이어 붙이기
formless_ranged|살덩이 목구멍|snake~290|formless_ranged_attack=신물 뱉기
fungal_bloat|버섯에 먹힌 자|twisted/clay~40|groping_swipe=더듬어 할퀴기,fierce_swipe=세차게 할퀴기,groping_swipe_weak=비틀대며 할퀴기
fungal_artillery|홀씨 뿌리는 자|twisted/clay~100|artillery_tag=홀씨 묻히기,artillery_blight=독 홀씨 뿌리기,escape_cloud=홀씨 속에 숨기
unclean_giant|버섯 거인|forest-king|club_smack=통나무로 치기,confusion_spores=어지러운 홀씨,poison_spores=독 홀씨
crone|숲의 노파|elder-f-01~60|curse_vulnerability=약해지는 저주,fetid_censer=썩은 향,embrace_the_dark=어둠 끌어안기
ectoplasm|물컹이|frogfolk~40|slime=끈적이 끼얹기,summon_slime=둘로 갈라지기,summon_big_slime=크게 부풀기
ectoplasm_large|큰 물컹이|frogfolk~70|slime_lg=끈적이 덮치기,slime_stun=온몸으로 덮기,summon_little_slime=새끼 떼어 내기
hag|솥 젓는 노파|elder-f-01~300|hag_grab=솥에 던져 넣기,hag_tenderize=두들겨 무르게 하기,hag_season=양념 뿌리기,hag_taste=맛보기
cauldron_empty|빈 솥|sixleg~200|
cauldron_full|끓는 솥|sixleg~310|
crow|까마귀 떼 어미|dolphin~200|peck=쪼기,caw=우짖기,flutter=날개로 덮치기,distract=눈앞에서 퍼덕이기,escape=날아가기
nest|훔친 것 둥지|sixleg~30|
virago_hateful|버섯 키우는 여자|earthWorker-f-01~60|ruinous_hex=시들게 하는 눈길,putrefying_breath=썩은 숨,from_death_comes_life=주검에서 버섯 피우기
virago_shroom|시체 버섯|twisted/clay~150|
fishman_harpoon|작살 든 물짐승|frogfolk|fish_cutlass=휘둘러 베기,fish_harpoon=작살로 꿰기
fishman_shaman|주문 외는 물짐승|frogfolk~180|fish_stresscast=머릿속 휘젓기,call_of_the_deep=깊은 물 부르기,shaman_stab=찌르기,shaman_heal=바닷물 끼얹기
fishman_crabby|집게 물짐승|shark|the_pinch=집기,pincer_smack=집게로 후려치기
snail_urchin|가시 달팽이|sixleg~180|snail_slime=끈적이 뱉기
jellyfish|쏘는 해파리|tentacle~180|jellyfish_sting=쏘기,jellyfish_rend=찢기
octotank|껍데기 쓴 문어|kraken|octo_cestus=껍데기로 치기,octo_guard=껍데기로 막기
bloated_corpse|물에 불은 자|twisted/clay~200|bloated_swipe=퉁퉁 부은 손,explode=터지기
drowned_pirate|물에 빠져 죽은 악사|riverWorker-f-01~180|maddening_shanty=미쳐 가는 뱃노래,offkilter_jig=비틀대는 춤
drowned_captain|가라앉은 배의 선장|kraken~200|all_hands=모두 나와라,gaffer_hook=갈고리질,captain_shout=호통,captain_shout_debuff=기 꺾는 호통
drowned_anchor|닻을 든 선원|riverWorker-m-01~180|anchor_grapple=닻으로 붙들기
drowned_anchored|붙들고 늘어진 선원|riverWorker-m-01~200|
siren|노래하는 물짐승|shark~200|siren_song=홀리는 노래,conch_summon=소라로 부르기,conch_horror=소라 비명,conch_celldisrupt=살 찢는 울림
shambler|불빛 밖의 것|kraken~280|shamble_fwd=다가오기,shamble_back=물러나며 뿜기,shambler_howl=어둠 속 울음
shambler_tentacle|불빛 밖의 다리|tentacle|tentacle_slap=후려치기
shuffler|뒤섞는 것|kraken~40|shuffler_eat=씹어 넘기기,shuffler_howl=부르는 울음,shuffler_shuffle=뒤섞기
totem_attack|뿔 달린 살기둥|tentacle~320|totem_maul=찍어 누르기,totem_stun=얼빠지게 하기
totem_guard|눈 달린 살기둥|tentacle~120|totem_guard=감싸기,totem_bolster=북돋우기,totem_heal=살 채우기,totem_stressblast=노려보기
templar_melee|살이 뒤집힌 기사|twisted/basalt~300|templar_pinch=집어 뜯기,templar_sting=침 꽂기,templar_slam=내려찍기
templar_ranged|침 쏘는 기사|twisted/crystal~200|templar_pinch=집어 뜯기,templar_snipe=침 쏘기,templar_aoe=침 뿌리기
templar_melee_mb|살이 뒤집힌 기사장|twisted/basalt~330|templar_pinch=집어 뜯기,templar_sting=침 꽂기,templar_slam=내려찍기,darkest_eye=끝을 보여 주기
templar_ranged_mb|침 쏘는 기사장|twisted/crystal~230|templar_pinch=집어 뜯기,templar_snipe=침 쏘기,templar_aoe=침 뿌리기,darkest_eye=끝을 보여 주기
errant_flesh_dog|떨어져 나온 살 짐승|dog~280|errant_bite=물기,errant_nip=할퀴어 물기,errant_pull=물고 끌기
errant_flesh_bat|떠다니는 살 조각|fox~290|errant_spit=뱉기,errant_cough=기침하기,errant_push=밀쳐 내기
cyst|부푼 살주머니|frogfolk~330|beholder_gaze=들여다보기,beholder_burn=녹이는 눈길,beholder_healself=저를 아물리기,beholder_summon=흰 살알 떼어 내기
cell_white|흰 살알|frogfolk~210|cell_reconstruct=살 고쳐 주기,cell_shuffle=자리 비틀기
cell_battle|이빨 난 살알|fox~320|battlecell_bam=부딪쳐 물기
ancestor_small|어둠 속 그림자|hunter-m-02~200|summon_perfect=말끔한 그림자 부르기,summon_mixed=그림자 섞어 부르기,summon_flawed=흠 있는 그림자 부르기,ancestor_aoe_heal=그림자 아물리기
ancestor_perfect|말끔한 그림자|knight-m-01~200|perfect_bloodsteal=피 앗기,perfect_reveal=민낯 보여 주기
ancestor_flawed|흠 있는 그림자|guard-f-01~200|flawed_mark=손가락으로 가리키기,flawed_reveal=흠 보여 주기
ancestor_big|커진 그림자|forest-king~200|ancestor_fuse_two=둘을 삼켜 찢기,ancestor_fuse_all=모두를 삼켜 찢기,ancestor_contemplate=없던 일로 만들기
ancestor_nebula|일렁이는 어둠|tentacle~230|
ancestor_pod|부푸는 어둠|kraken~310|pod_emit=독김 뿜기,pod_die=벌어지기
ancestor_heart|뛰는 어둠|kraken~330|kill_pill=하나를 내놓아라,heart_stress=마음 짓누르기,heart_pierce=꿰뚫기,heart_stun=숨 막히게 하기
crystalline_aberration|떨어진 깃|twisted/wing-shard|unstable_resonance=터져 박히기,explosive_undoing=산산이 터지기
thing_from_the_stars|수정 날개|twisted/blade-wing|vorpal_strike=날개로 베기,phase_gnaw=파고들어 물기,paralysing_shard=굳히는 깃,weakening_shard=무르게 하는 깃,transfixing_shard=꿰뚫는 깃,return_to_the_stars=깃 떨구기
`;
