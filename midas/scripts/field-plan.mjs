// 도감 전용. 현장 반영 전에는 세계 상태·출현·저장과 연결하지 않는다.
// 이름은 검토용 설명이다. 게임의 대사·이름 자료로 읽지 않는다.
export const zones = {
  road: '성문 밖 · 서쪽 교역로', hill: '가을빛 구릉', wood: '고대 단풍 숲', mine: '동쪽 광산',
  north: '바이킹 영지', lake: '호수 · 잔교', deep: '요정의 심연', reserve: '배치 보류',
};
export const roster = [];
// 1단계부터 확인되는 주된 전술. 이름 대신 실제 전투 자료의 기술로 분류한다.
const roles = {
  gargoyle:'기절과 연타', swine_slasher:'빠른 근접 공격', swine_reaver:'출혈과 밀치기',
  fungal_artillery:'후열 표식과 중독', skeleton_militia:'전열 베기', skeleton_defender:'방패 기절과 밀치기',
  formless_melee:'전열 출혈', unclean_giant:'강타와 대열 붕괴', fungal_bloat:'표식 집중 공격',
  necromancer:'부하 소환과 긴장', fishman_harpoon:'전후열 공격', drowned_pirate:'긴장과 불안',
  swinetaur:'돌진과 기절', crow:'출혈과 이탈', rabid_dog:'돌진과 출혈', jellyfish:'기절과 출혈',
  skeleton_arbalist:'후열 사격', cultist_witch:'자리 이동과 긴장', ectoplasm:'분열과 증식',
  maggot:'기절과 긴장', spider_webber:'기절과 표식', spider_spitter:'중독', octotank:'보호와 출혈',
  snail_urchin:'높은 방어와 약화', carrion_eater:'근접 중독', swine_wretch:'긴장 공격',
  fishman_crabby:'출혈과 기절', madman:'긴장과 불안', crone:'표식과 약화',
  skeleton_common:'전열 타격', cultist_brawler:'출혈과 약화', shambler:'소환과 대열 붕괴',
  ghoul:'출혈과 불안', carrion_eater_big:'표식과 삼키기', shambler_tentacle:'누적 강화',
};
function add(sheet, name, zone, base, group = '짐승', slot = 0, strip) {
  if (base && !roles[base]) throw Error(base);
  roster.push({ sheet, name, zone, base, group, role: roles[base], slot, strip });
}
function grid(sheet, rows) {
  rows.forEach(([name, zone, base, group], i) => add(sheet, name, zone, base, group, i));
}
const M = '괴물', T = '뒤틀린 자', H = '외형 보류';
const single = (prefix, list) => list.forEach(([k, ...args]) => add(prefix + k, ...args));

single('tf/monster_', [
  ['bird1','금빛 맹금','hill','gargoyle'], ['bird2','잿빛 맹금','north','gargoyle'], ['bird3','붉은 볏 맹금','wood','swine_slasher'],
  ['boar','멧돼지','wood','swine_reaver'], ['cacto','가시풀','hill','fungal_artillery',M],
  ['dknight1','붉은 갑옷','mine','skeleton_militia',T], ['dknight2','푸른 갑옷','north','skeleton_defender',T],
  ['elk','가지뿔 사슴','hill','formless_melee'], ['golem1','돌 거인','mine','unclean_giant',T],
  ['golem2','이끼 낀 거인','wood','fungal_bloat',T], ['lich','두건 쓴 뼈 형상','deep','necromancer',T],
  ['lizardman1','비늘 전사','lake','fishman_harpoon',M], ['lizardman2','붉은 비늘 전사','lake','drowned_pirate',M],
  ['minotaur','황소 머리 거인','mine','swinetaur',M], ['phoenix','불새','deep','crow',M],
  ['raptor1','초록 발톱 짐승','wood','rabid_dog'], ['raptor2','붉은 발톱 짐승','hill','swine_slasher'],
  ['treant','나무 거인','wood','unclean_giant',T], ['wolf1','흰 늑대','north','rabid_dog'], ['wolf2','회색 늑대','wood','rabid_dog'],
]);
grid('tf/elemental', [['물기둥','lake','jellyfish',T],['불길','mine','skeleton_arbalist',T],['바람 형상','deep','cultist_witch',T],['흙 형상','mine','fungal_bloat',T]]);
grid('tf/monster1', [
  ['초록 점액','road','ectoplasm',M],['들쥐','road','maggot'],['작은 거미','road','spider_webber'],['전갈','mine','spider_spitter'],
  ['분홍 벌레','hill','maggot'],['풀뱀','hill','spider_spitter'],['독침벌','wood','spider_spitter'],['동굴박쥐','mine','gargoyle'],
]);
grid('tf/monster2', [
  ['붉은 게','lake','octotank'],['등껍질 짐승','lake','snail_urchin'],['푸른 문어','lake','jellyfish'],['초록 도마뱀','road','carrion_eater'],
  ['늪 개구리','lake','swine_wretch'],['물방울 짐승','lake','ectoplasm',M],['등버섯 짐승','wood','fungal_bloat',M],['갑옷 짐승','mine','fishman_crabby'],
]);
grid('tf/monster3', [
  ['보라 버섯','wood','fungal_artillery',M],['붉은 버섯','wood','fungal_bloat',M],['가시 덩굴','wood','spider_webber',M],['잎사귀 짐승','hill','maggot',M],
  ['푸른 불씨','deep','cultist_witch',T],['붉은 불씨','mine','skeleton_arbalist',T],['닫힌 궤짝','reserve',null,H],['이빨 달린 궤짝','mine','carrion_eater_big',M],
]);
grid('tf/monster4', [
  ['흰 부유체','deep','madman',T],['회색 부유체','deep','crone',T],['감긴 몸','mine','skeleton_common',T],['뼈 갑옷','mine','skeleton_militia',T],
  ['붉은 뿔','deep','cultist_brawler',T],['흰 뿔','deep','cultist_witch',T],['보라 날개','deep','gargoyle',T],['붉은 날개','deep','shambler',T],
]);
// 인간형 무리는 별도 종족을 도입하지 않고 복장별 검토 자료로 둔다.
for (let n = 1; n <= 2; n++) for (let i = 0; i < 8; i++)
  add('tf/orc' + n, '인간형 복장 ' + ((n-1)*8+i+1), 'reserve', null, H, i);
for (let i = 0; i < 4; i++) add('tf/wizard','두건 복장 ' + (i+1),'reserve',null,H,i);
for (const [key, name] of Object.entries({black:'검은 늑대',brown:'갈색 늑대',gray:'잿빛 늑대'}))
  add('wolf/wolf_'+key+'_tf', name, key === 'black' ? 'north' : 'wood', 'rabid_dog','짐승',0,[32,32,1,6]);

const neutral = (sheet, names) => names.split(' ').forEach((n,i)=>add(sheet,n,'reserve',null,'비전투',i));
neutral('a1/animals1','회색개 갈색개 누렁이 얼룩개 갈색고양이 회색고양이 치즈고양이 흰고양이');
neutral('a1/animals2','족제비 다람쥐 들토끼 흰토끼 고슴도치 너구리 수달 여우');
neutral('a1/animals3','젖소 송아지 황소 누렁송아지 돼지 새끼돼지 흰염소 검은염소');
neutral('a1/animals4','흰양 갈색양 회색양 검은양 흰새끼양 갈색새끼양 회색새끼양 검은새끼양');
neutral('a1/birds1','수탉 암탉 병아리 알 집오리 청둥오리 백조 홍학');
neutral('a1/birds2','갈색새 흰새 갈매기 까마귀');
neutral('a1/horse1','갈색말 검은말 적갈색말 흰말 안장갈색말 안장검은말 안장적갈색말 안장흰말');
grid('a1/animals5',[
  ['새끼 사슴','reserve',null,'비전투'],['암사슴','reserve',null,'비전투'],['숫사슴','hill','formless_melee'],['순록','north','formless_melee'],
  ['어린 갈색곰','reserve',null,'비전투'],['갈색곰','wood','ghoul'],['어린 흑곰','reserve',null,'비전투'],['흑곰','north','ghoul'],
]);
neutral('a2/birds_8sheet','올빼미 독수리 앵무새 큰부리새 비행올빼미 비행독수리 비행앵무새 비행큰부리새');
neutral('a2/bugs_8sheet','노랑나비 파랑나비 분홍나비 보라나비 날벌레 반딧불이 무당벌레 작은거미');
neutral('a2/fish_8sheet','큰그림자 금붕어 갈색물고기 청어 작은그림자 노란물고기 은어 초록물고기');
neutral('a2/monkey_8sheet','갈색원숭이 회색원숭이 검은원숭이 붉은원숭이 갈색긴팔 회색긴팔 검은긴팔 붉은긴팔');
single('a2/',[
  ['bee','벌','hill','spider_spitter'],['bison','들소','north','swine_reaver'],['buffalo','물소','lake','swine_reaver'],
  ['crab','갯게','lake','octotank'],['crocodile','악어','lake','carrion_eater_big'],['gorilla','고릴라','reserve','ghoul'],
  ['hippo','하마','reserve','fishman_crabby'],['horseshoe_crab','투구게','lake','snail_urchin'],
  ['lion','사자','reserve','ghoul'],['lioness','암사자','reserve','swine_reaver'],['mammoth','매머드','north','unclean_giant'],
  ['panther','표범','wood','swine_slasher'],['pufferfish_big','부푼 복어','lake','spider_spitter'],['ray','가오리','lake','jellyfish'],
  ['rhinoceros','코뿔소','reserve','swinetaur'],['sabretooth','검치호','north','swinetaur'],
  ['shark_full_blue_1','청상어','lake','fishman_crabby'],['shark_full_brown_1','갈색 상어','lake','fishman_crabby'],
  ['swordfish','황새치','lake','fishman_harpoon'],['tiger','호랑이','wood','ghoul'],['walrus','바다코끼리','reserve','fishman_crabby'],
  ['vulture_fly','대머리수리','hill','gargoyle'],
]);
for (const key of 'camel_a camel_b elephant elephant_baby frog kangaroo lion_cub lizard owl_fly panther_cub parrot_fly penguin penguin_baby pufferfish_small seal seaturtle tiger_cub toucan_fly turtle zebra'.split(' '))
  add('a2/'+key, key.replaceAll('_',' '), 'reserve', null, '비전투');

single('mini/',[
  ['bear','곰','wood','ghoul'],['fox','여우','road','rabid_dog'],['frogfolk','개구리 짐승','lake','fishman_harpoon'],
  ['giant','숲의 왕','wood','unclean_giant',M],['hyena','하이에나','hill','rabid_dog'],['kraken','큰문어','lake','octotank'],
  ['lobster','여섯다리 짐승','wood','carrion_eater'],['moose','큰사슴','hill','formless_melee'],['observer','촉수형','deep','skeleton_arbalist',T],
  ['shark','상어','lake','fishman_crabby'],['shifted','변이체','mine','ghoul',T],['snake','독사','wood','spider_spitter'],
  ['spider','큰거미','mine','spider_webber'],['stalker','잠복형','deep','fungal_bloat',T],['tentacle','큰문어 다리','lake','shambler_tentacle'],
  ['waterTw','물 재질','lake','fungal_bloat',T],['wolf','들개','road','rabid_dog'],
]);
for (const [key,name] of Object.entries({otter:'수달',badger:'오소리',squirrel:'다람쥐',dolphin:'돌고래'})) add('mini/'+key,name,'reserve',null,'비전투');
for(const [key,name,zone,base,size,n,row=0] of [
  ['bashful bat','보라 박쥐','mine','gargoyle',32,4],['cranky crab A','주황 집게','lake','octotank',64,4],
  ['delicate dear','사슴','reserve',null,64,8],['fiendish flower','식인 꽃','wood','fungal_artillery',32,4],
  ['greedy gremlin (base)','작은 뿔짐승','mine','cultist_brawler',64,8],['harrowing hawk A','매','hill','gargoyle',32,4],
  ['malevolent mimic A','발 달린 궤짝','mine','carrion_eater_big',64,4],['moody mushroom A','황금 버섯','wood','fungal_bloat',32,8],
  ['slippery slime','물방울 점액','road','ectoplasm',64,5],['wayward wasp','말벌','wood','spider_spitter',32,4],
]) add('mana/'+key,name,zone,base,!base?'비전투':/bat|crab|hawk|wasp/.test(key)?'짐승':M,0,[size,size,row,n]);

export const packs = [
  // 지역, 단계(1·3·5), 권장 인원, 검토용 설명, 앞줄부터 시트 키(#은 0부터 세는 개체 번호)
  ['road',1,1,'길목의 들쥐','tf/monster1#1'],
  ['road',1,1,'외톨이 들개','mini/wolf'],
  ['road',1,1,'풀숲의 도마뱀','tf/monster2#3'],
  ['road',1,2,'습지의 점액','mana/slippery slime'],
  ['hill',1,1,'쏘는 벌','a2/bee'],
  ['hill',1,2,'구릉의 한 쌍','mini/hyena','mini/hyena'],
  ['hill',3,2,'가시풀 군락','tf/monster_raptor2','tf/monster_cacto'],
  ['hill',3,2,'가지뿔 사슴','a1/animals5#2'],
  ['wood',1,2,'멧돼지','tf/monster_boar'],
  ['wood',1,2,'갈색 늑대 무리','wolf/wolf_brown_tf','tf/monster_wolf2'],
  ['wood',3,3,'버섯 군락','mana/moody mushroom A','tf/monster3#1','tf/monster3'],
  ['wood',3,3,'곰의 영역','a1/animals5#5'],
  ['wood',3,4,'숲의 왕','mini/giant'],
  ['mine',1,2,'거미와 전갈','mini/spider','tf/monster1#3'],
  ['mine',3,2,'광산의 궤짝','mana/malevolent mimic A'],
  ['mine',3,3,'굳은 갑옷','tf/monster_dknight1','mini/shifted','tf/elemental#1'],
  ['mine',5,4,'돌 거인과 뼈 갑옷','tf/monster_golem1','tf/monster4#3','tf/elemental#1'],
  ['lake',1,2,'얕은 물','mini/frogfolk','a2/ray'],
  ['lake',3,3,'큰문어와 다리','mini/kraken','mini/tentacle','mini/tentacle'],
  ['lake',3,3,'상어','a2/shark_full_blue_1'],
  ['lake',5,4,'깊은 물','a2/crocodile','tf/monster_lizardman1','a2/pufferfish_big'],
  ['north',3,2,'검은 늑대와 흰 늑대','wolf/wolf_black_tf','tf/monster_wolf1'],
  ['north',3,3,'검치호','a2/sabretooth'],
  ['north',5,4,'매머드와 들소','a2/mammoth','a2/bison'],
  ['deep',3,3,'잠복형과 촉수형','mini/stalker','mini/observer'],
  ['deep',5,4,'바람과 잿빛 형상','mini/stalker','mini/observer','tf/elemental#2','tf/monster4#1'],
  ['deep',5,4,'뼈 형상과 호위','tf/monster4#4','tf/monster_lich'],
  ['deep',5,4,'붉은 날개','tf/monster4#7'],
];
