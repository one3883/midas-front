// 직업이 자라는 표. 숫자는 다키스트 던전 1의 heroes/·effects/ 자료 그대로다(기계로 옮겼다). 첫 값은 roster.ts의 값과 같다.
// 경험 단계(0~6, 원작의 의지)가 저항과 강화 한도를 정하고, 무기·갑옷·기술은 그 한도 안에서 다섯 등급(0~4)이 있다.
import type { Profile } from './roster';

export interface Tier { level: number; weapon: number; armor: number; skill: number; /** 이 자리에 든 것이 유물이다: 경험 단계와 상관없이 제 등급의 힘을 모두 낸다 (2027-01-01 사용자 결정) */ relic?: { weapon?: boolean; armor?: boolean } }
export type Forge = Exclude<keyof Tier, 'level' | 'relic'>;
export const TOP_LEVEL = 6;
/** 의지 단계마다 올릴 수 있는 등급. 원작 upgrades/heroes/의 조건(1·2·3·5단계)이다 */
const CAP = [0, 1, 2, 3, 3, 4, 4];
/** 의지 단계마다 오르는 저항 %. 원작 실행 파일 안의 규칙이라 자료로 확인하지는 못했다. 문턱에서 버티는 확률은 오르지 않는다 */
const RES_STEP = 10;
export const capOf = (level: number) => CAP[level];
/** 그 단계에서 할 수 있는 강화를 모두 한 상태 */
export const fullTier = (level: number): Tier => ({ level, weapon: CAP[level], armor: CAP[level], skill: CAP[level] });
/** 그 등급 가운데 실제로 힘을 내는 만큼. 유물이 아니면 경험 단계가 막는다 */
const rankIn = (t: Tier, part: Forge) => (part !== 'skill' && t.relic?.[part] ? t[part] : Math.min(t[part], capOf(t.level)));
/** 곳의 단계(1·3·5·6)에 맞는 의지 단계. 1단계는 갓 나선 사람이다 */
export const levelFor = (place: number) => (place === 1 ? 0 : place);

// 한 줄: 사람|무기·갑옷·기술|자리=등급 다섯의 값
export const GROWTH_ROWS = `
knight|weapon|dmg.0=6,7,8,9,10 dmg.1=12,14,16,17,19 crit=3,4,5,6,7 spd=1,1,2,2,3
knight|armor|hp=33,40,47,54,61 dodge=5,10,15,20,25
knight|slash|acc=85,90,95,100,105 crit=0,1,2,3,4 vsKind.dmg=15,20,25,30,35
knight|bash|acc=90,95,100,105,110 crit=0,1,2,3,4 fx.0.chance=100,110,120,130,140
knight|tend|heal.0=2,3,3,4,5 heal.1=3,3,4,5,6
knight|lance|acc=85,90,95,100,105 crit=6.5,7.5,8.5,9.5,10.5 vsKind.dmg=15,20,25,30,35
knight|sweep|acc=85,90,95,100,105 crit=-4,-3,-2,-1,0
knight|brace|fx.0.buff.prot=20,22,25,28,30
knight|cheer|heal.0=1,1,1,1,2 heal.1=1,1,2,2,2 fx.0.n=5,5,6,7,8
scout|weapon|dmg.0=5,6,7,8,9 dmg.1=10,12,13,15,16 crit=5,6,7,8,9 spd=5,5,6,6,7
scout|armor|hp=23,28,33,38,43 dodge=10,15,20,25,30
scout|slice|acc=85,90,95,100,105 crit=5,6,7,8,9
scout|shot|acc=85,90,95,100,105 crit=7.5,8.5,9.5,10.5,11.5 vs.dmg=25,30,35,40,50
scout|close|acc=95,100,105,110,115 crit=5,6,7,8,9 fx.0.chance=100,110,120,130,140
scout|duel|acc=90,95,100,105,110 crit=5,6,7,8,9 riposte.dmg=-40,-33,-25,-20,-15 riposte.crit=5,7,8,9,10
scout|spray|acc=75,80,85,90,95 crit=-9,-8,-7,-6,-5 fx.0.buff.critTaken=4,5,6,7,8 fx.0.chance=100,110,120,130,140
scout|aim|acc=95,100,105,110,115 crit=0,0,0.5,0.5,1 fx.0.buff.acc=6,7,8,9,10 fx.0.buff.dmg=12,14,16,18,20 fx.0.buff.crit=4,5,6,7,8
scout|vein|acc=95,100,105,110,115 crit=0,1,2,3,4 fx.0.n=2,2,3,3,4 fx.0.chance=100,110,120,130,140 fx.1.buff.bleedRes=-20,-23,-26,-30,-33 fx.1.chance=100,110,120,130,140 fx.2.buff.spd=-1,-1,-2,-2,-3 fx.2.chance=100,110,120,130,140
physician|weapon|dmg.0=4,5,6,6,7 dmg.1=8,10,11,13,14 crit=1,2,3,4,5 spd=4,4,5,5,6
physician|armor|hp=24,29,34,39,44 dodge=0,5,10,15,20
physician|mend|heal.0=4,5,6,7,8 heal.1=5,6,7,8,9
physician|mendAll|heal.0=1,2,3,3,4 heal.1=3,3,3,4,5
physician|glare|acc=90,95,100,105,110 crit=5,6,7,8,9 fx.0.chance=100,110,120,130,140
physician|vial|acc=85,90,95,100,105 crit=5,6,7,8,9 fx.0.n=3,3,4,4,5
physician|cane|acc=85,90,95,100,105 crit=0,1,2,3,4 vsKind.dmg=15,20,25,30,35
physician|expose|acc=90,95,100,105,110 fx.0.buff.dodge=-20,-23,-25,-27,-30 fx.0.chance=100,110,120,130,140
physician|resolve|acc=85,90,95,100,105 crit=1,2,3,4,5 fx.0.buff.acc=6,7,8,9,10 fx.0.buff.dmg=25,27,30,33,35 vsKind.dmg=15,20,25,30,35
herbalist|weapon|dmg.0=4,5,6,6,7 dmg.1=7,8,10,11,13 crit=2,3,4,5,6 spd=7,7,8,8,9
herbalist|armor|hp=22,26,30,34,38 dodge=0,5,10,15,20
herbalist|jar|acc=95,100,105,110,115 crit=0,1,2,3,4 fx.0.n=4,4,5,5,6 fx.0.chance=100,110,120,130,140
herbalist|spit|acc=95,100,105,110,115 crit=5,6,7,8,9 fx.0.n=5,5,6,6,7 fx.0.chance=100,110,120,130,140 fx.1.buff.acc=-5,-5,-6,-6,-7 fx.1.chance=100,110,120,130,140
herbalist|fog|acc=95,100,105,110,115 fx.0.chance=100,110,120,130,140
herbalist|purge|heal.0=1,1,2,2,3 heal.1=1,2,2,3,3
herbalist|scalpel|acc=85,90,95,100,105 crit=5,6,7,8,9 fx.0.n=2,2,3,3,4 fx.0.chance=100,110,120,130,140
herbalist|tonic|fx.0.buff.dmg=20,21,22,23,25 fx.0.buff.spd=3,3,4,4,5
herbalist|burst|acc=95,100,105,110,115 fx.0.chance=100,110,120,130,140 fx.2.chance=100,110,120,130,140
guard|weapon|dmg.0=6,7,8,9,10 dmg.1=12,14,16,17,19 crit=5,6,7,8,9 spd=4,4,5,5,6
guard|armor|hp=26,31,36,41,46 dodge=10,15,20,25,30
guard|thrust|acc=85,90,95,100,105 crit=4,5,6,7,8
guard|far|acc=85,90,95,100,105 crit=5,6,7,8,9
guard|shout|acc=95,100,105,110,115 fx.0.chance=110,120,130,140,150
guard|gash|acc=85,90,95,100,105 crit=0,1,2,3,4 fx.0.n=2,2,3,3,4 fx.0.chance=100,110,120,130,140
guard|break|acc=85,90,95,100,105 crit=-1,0,1,2,3
guard|fire|fx.1.buff.acc=5,6,7,8,10 fx.1.buff.dmg=20,22,24,26,30 fx.2.n=1,2,2,3,4
guard|rend|acc=85,90,95,100,105 crit=6,7,8,9,10 fx.0.n=3,3,4,4,5 fx.0.chance=100,110,120,130,140
captain|weapon|dmg.0=5,6,7,7,8 dmg.1=9,10,12,13,14 crit=2,3,4,5,6 spd=3,3,4,4,5
captain|armor|hp=31,37,43,49,55 dodge=5,10,15,20,25
captain|crush|acc=85,90,95,100,105 crit=5,6,7,8,9
captain|ram|acc=90,95,100,105,110 crit=5,6,7,8,9 fx.0.chance=100,110,120,130,140 fx.1.chance=100,110,120,130,140
captain|guard|fx.1.buff.prot=15,18,22,26,30
captain|counter|acc=85,90,95,100,105 crit=2.5,3.5,4.5,5.5,6.5 riposte.dmg=-40,-35,-30,-25,-20 riposte.crit=0,1,2,3,4
captain|roar|acc=90,95,100,105,110 fx.0.buff.dodge=-5,-6,-7,-8,-10 fx.0.buff.spd=-5,-5,-6,-6,-7 fx.0.chance=100,110,120,130,140 fx.1.chance=100,110,120,130,140
captain|order|fx.0.buff.acc=5,6,7,8,10 fx.0.buff.crit=4,5,6,7,8 fx.0.buff.dmgGuarded=15,17,20,22,25
captain|ready|fx.0.buff.dodge=5,6,7,8,10 fx.0.buff.stressTaken=-10,-10,-15,-15,-20
archer|weapon|dmg.0=4,5,6,6,7 dmg.1=8,10,11,13,14 crit=6,7,8,9,10 spd=3,3,4,4,5
archer|armor|hp=27,32,37,42,47 dodge=0,5,10,15,20
archer|snipe|acc=95,100,105,110,115 crit=5,6,7,8,9 vs.dmg=50,60,70,80,100 vs.crit=9,10,11,12,13
archer|tag|acc=100,105,110,115,120 fx.1.buff.dodge=-20,-22,-25,-27,-30 fx.1.chance=100,110,120,130,140
archer|wrap|heal.0=2,3,3,4,4 heal.1=3,3,4,4,5 fx.0.buff.healTaken=20,24,28,33,38
archer|pin|acc=95,100,105,110,115 crit=-10,-9,-8,-7,-6 fx.0.buff.acc=-15,-16,-17,-18,-20 fx.0.buff.crit=-15,-16,-17,-18,-19 fx.0.chance=100,110,120,130,140
archer|bola|acc=95,100,105,110,115 crit=2,3,4,5,6 fx.0.chance=75,85,95,105,105
archer|blind|acc=75,80,85,90,95 crit=0,1,2,3,4 fx.0.buff.spd=3,3,4,4,5
archer|flare|acc=95,100,105,110,115 fx.3.n=1,2,2,3,3 fx.3.chance=60,60,67,60,67
hunter|weapon|dmg.0=5,6,7,7,8 dmg.1=10,12,13,15,16 crit=4,5,6,7,8 spd=5,5,6,6,7
hunter|armor|hp=25,30,35,40,45 dodge=5,10,15,20,25
hunter|collect|acc=85,90,95,100,105 crit=7,8,9,10,11 vsKind.dmg=15,20,25,30,35
hunter|prey|acc=100,105,110,115,120 fx.1.buff.prot=-10,-12.5,-15,-17.5,-20 fx.1.chance=100,110,120,130,140 fx.2.buff.spd=3,3,4,4,5
hunter|chain|acc=90,95,100,105,110 crit=0,1,2,3,4 fx.0.chance=100,110,120,130,140
hunter|upper|acc=90,95,100,105,110 crit=0,1,2,3,4 fx.0.chance=100,110,120,130,140 fx.1.chance=100,110,120,130,140
hunter|bomb|acc=95,100,105,110,115 fx.0.chance=110,120,130,140,150 fx.1.chance=100,110,120,130,140
hunter|finish|acc=85,90,95,100,105 crit=5,6,7,8,9 vs.dmg=25,33,40,50,60
hunter|caltrop|acc=90,95,100,105,110 crit=5,6,7,8,9 fx.0.n=2,2,3,3,4 fx.0.chance=100,110,120,130,140 fx.1.buff.spd=-4,-5,-6,-7,-8 fx.1.chance=100,110,120,130,140 fx.2.buff.dmgTaken=10,12,15,18,20 fx.2.chance=100,110,120,130,140
keeper|weapon|dmg.0=4,5,6,6,7 dmg.1=7,8,10,11,13 crit=4,5,6,7,8 spd=5,5,6,6,7
keeper|armor|hp=21,25,29,33,37 dodge=10,15,20,25,30
keeper|rush|acc=85,90,95,100,105 crit=5,6,7,8,9 vsKind.dmg=15,20,25,30,35 vs.dmg=60,70,80,90,100 fx.0.n=1,1,1,2,2 fx.0.chance=100,110,120,130,140
keeper|harry|acc=85,90,95,100,105 crit=-5,-4,-3,-2,-1 fx.0.n=1,1,2,2,3 fx.0.chance=110,120,130,140,150
keeper|whistle|acc=100,105,110,115,120 fx.1.buff.prot=-20,-22,-25,-27,-30 fx.1.chance=130,140,150,160,170
keeper|howl|fx.0.n=2,3,4,5,6 fx.0.chance=66,68,70,72,74
keeper|guardDog|fx.1.buff.dodge=10,12,14,17,20
keeper|lick|fx.0.n=4,5,6,7,8
keeper|club|acc=95,100,105,110,115 crit=5,6,7,8,9 fx.0.chance=110,120,130,140,150
tailor|weapon|dmg.0=4,5,6,6,7 dmg.1=8,10,11,13,14 crit=6,7,8,9,10 spd=8,8,9,9,10
tailor|armor|hp=20,24,28,32,36 dodge=10,15,20,25,30
tailor|awl|acc=90,95,100,105,110 crit=1,2,3,4,5
tailor|lunge|acc=95,100,105,110,115 crit=8,9,10,11,12 vs.dmg=20,23,26,29,33
tailor|needle|acc=90,95,100,105,110 crit=8,9,10,11,12 fx.0.buff.acc=5,6,7,8,10 vs.dmg=25,28,32,36,40 also.dmg=20,23,26,29,33
tailor|dye|acc=95,100,105,110,115 crit=7.5,8.5,9.5,10.5,11.5 fx.0.n=2,3,3,3,4 fx.0.chance=100,110,120,130,140 fx.1.buff.blightRes=-20,-23,-26,-30,-33 fx.1.chance=100,110,120,130,140
tailor|fan|acc=90,95,100,105,110 crit=-5,-4,-3,-2,-1 fx.0.buff.bleedRes=-20,-23,-26,-30,-33 fx.0.chance=100,110,120,130,140
tailor|fade|acc=95,100,105,110,115 fx.1.buff.dmg=80,85,90,95,100 fx.1.buff.crit=4,5,6,7,8 fx.2.buff.dodge=10,11,12,13,15
tailor|trick|fx.1.buff.dodge=9,10,11,12,13 fx.1.buff.spd=2,2,3,3,4
innkeeper|weapon|dmg.0=4,5,6,6,7 dmg.1=7,8,10,11,13 crit=4,5,6,7,8 spd=7,7,8,8,9
innkeeper|armor|hp=19,23,27,31,35 dodge=15,20,25,30,35
innkeeper|tune|fx.0.n=8,9,10,11,12 fx.1.buff.stressTaken=-10,-12.5,-15,-17.5,-20
innkeeper|ballad|fx.0.buff.acc=5,6,7,8,10 fx.0.buff.spd=2,2,3,3,4 fx.0.buff.crit=2,3,4,5,6
innkeeper|cut|acc=95,100,105,110,115 crit=8,9,10,11,12 fx.0.n=3,3,4,4,5 fx.0.chance=100,110,120,130,140
innkeeper|reap|acc=90,95,100,105,110 crit=0,1,2,3,4 fx.0.n=2,2,3,3,4 fx.0.chance=100,110,120,130,140
innkeeper|stab|acc=85,90,95,100,105 crit=5,6,7,8,9
innkeeper|finale|acc=140,145,150,155,160 crit=5,6,7,8,9
innkeeper|solo|acc=125,130,135,140,145 fx.1.buff.dodge=20,22,25,27,30
smith|weapon|dmg.0=8,9,10,12,13 dmg.1=16,18,21,23,26 crit=1,2,3,4,5 spd=2,2,3,3,4
smith|armor|hp=35,42,49,56,63 dodge=0,5,10,15,20
smith|hammer|acc=75,80,85,90,95 crit=3,4,5,6,7
smith|swing|acc=75,80,85,90,95 crit=-4,-3,-2,-1,0
smith|breathe|fx.0.n=6,7,8,9,10 fx.1.n=5,5,6,6,7
smith|steel|fx.0.buff.prot=20,22,25,27,30
smith|rage|fx.0.buff.acc=10,11,12,13,15 fx.0.buff.dmg=25,27,30,32,35 fx.0.buff.crit=7,8,9,10,11
smith|shoveOff|acc=85,90,95,100,105 crit=0,1,2,3,4 fx.0.chance=100,110,120,130,140
smith|scowl|acc=95,100,105,110,115 dmg=-85,-85,-85,-80,-80 fx.0.buff.dmg=-20,-23,-26,-29,-33 fx.0.buff.spd=-3,-3,-4,-4,-5 fx.0.chance=100,110,120,130,140 fx.3.buff.spd=2,2,3,3,4
frost|weapon|dmg.0=4,5,6,6,7 dmg.1=7,8,10,11,13 crit=6,7,8,9,10 spd=6,6,7,7,8
frost|armor|hp=19,23,27,31,35 dodge=10,15,20,25,30
frost|freeze|heal.1=13,15,17,19,22 fx.0.n=1,1,2,2,3 fx.0.chance=60,70,70,80,85
frost|shard|acc=80,85,90,95,100 crit=9,10,11,12,13 vsKind.dmg=15,20,25,30,35
frost|hail|acc=85,90,95,100,105 crit=0,1,2,3,4 vsKind.dmg=15,17,20,22,25
frost|chill|acc=95,100,105,110,115 crit=5,6,7,8,9 fx.0.buff.dmg=-10,-12,-15,-17,-20 fx.0.chance=100,110,120,130,140 fx.1.buff.prot=-10,-13,-15,-17,-20 fx.1.chance=100,110,120,130,140
frost|rime|acc=95,100,105,110,115 crit=5,6,7,8,9 fx.0.buff.dodge=-15,-16,-17,-18,-20 fx.0.chance=100,110,120,130,140
frost|grip|acc=90,95,100,105,110 crit=9,10,11,12,13 fx.0.chance=110,120,130,140,150
frost|drag|acc=90,95,100,105,110 crit=5,6,7,8,9 fx.0.chance=100,110,120,130,140
merchant|weapon|dmg.0=3,4,4,5,5 dmg.1=5,6,7,8,9 crit=1,2,3,4,5 spd=5,5,6,6,7
merchant|armor|hp=17,20,23,26,29 dodge=10,15,20,25,30
merchant|knife|acc=85,90,95,100,105 crit=3,4,5,6,7
merchant|fumes|acc=95,100,105,110,115 crit=0,1,2,3,4 fx.0.n=1,2,2,3,4 fx.0.chance=100,110,120,130,140 fx.1.buff.blightRes=-20,-24,-28,-32,-36 fx.1.chance=100,110,120,130,140
merchant|scent|heal.0=1,1,2,2,3 heal.1=1,2,2,3,3 fx.0.buff.bleedRes=10,11,12,14,15 fx.0.buff.blightRes=10,11,12,14,15
merchant|smoke|fx.0.buff.dodge=3,5,7,9,10
merchant|flash|acc=95,100,105,110,115 fx.0.buff.acc=-10,-11,-12,-14,-15 fx.0.chance=100,110,120,130,140
merchant|cower|fx.0.buff.dodge=15,18,20,22,25 fx.0.buff.spd=1,2,3,4,5 fx.1.buff.blightCh=10,11,12,13,15
merchant|protect|fx.0.buff.dodge=4,5,6,7,8 fx.0.buff.prot=10,13,15,18,20
mika|weapon|dmg.0=6,7,8,10,11 dmg.1=11,13,15,18,20 crit=2,3,4,5,6 spd=7,7,8,8,9
mika|armor|hp=26,31,36,41,46 dodge=7.5,12.5,17.5,22.5,27.5
mika|wake|fx.2.buff.spd=1,2,3,4,5 fx.2.buff.blightRes=20,22,25,27,30 fx.3.buff.dmg=10,14,17,21,25 fx.4.n=5,6,7,8,10
mika|sleep|fx.2.buff.spd=-4,-3,-2,-1,0
mika|bind|acc=95,100,105,110,115 crit=1,2,3,4,5 fx.0.chance=90,100,110,120,130
mika|spew|acc=95,100,105,110,115 crit=2,3,4,5,6 fx.0.n=2,3,3,4,5 fx.0.chance=100,110,120,130,140 fx.1.buff.blightRes=-20,-23,-26,-30,-33 fx.1.chance=100,110,120,130,140
mika|hold|fx.0.n=7,8,8,9,10 fx.1.n=3,3,4,4,5
mika|rake|acc=90,95,100,105,110 crit=-3,-2,-1,0,1 fx.0.n=2,3,3,4,5 fx.0.chance=100,110,120,130,140 fx.1.buff.acc=-5,-5,-6,-6,-7 fx.1.chance=100,110,120,130,140
mika|back|fx.0.buff.dodge=15,18,20,22,25 fx.0.buff.spd=1,2,3,4,5
mika|claw|acc=140,145,150,155,160 crit=5,6,7,8,9
mika|smash|acc=85,90,95,100,105 crit=7.5,8.5,9.5,10.5,11.5 fx.0.chance=100,110,120,130,140
mika|dash|acc=80,85,90,95,100 crit=1,2,3,4,5 fx.0.chance=100,110,120,130,140 fx.1.buff.dodge=-10,-12,-15,-17,-20 fx.1.buff.spd=-2,-3,-4,-5,-6 fx.1.chance=100,110,120,130,140
`;
interface Growth { who: string; part: string; steps: { path: string[]; values: number[] }[] }
export const GROWTH: Growth[] = GROWTH_ROWS.trim().split('\n').map((row) => {
  const [who, part, steps] = row.split('|');
  return { who, part, steps: steps.split(' ').map((x) => { const [path, values] = x.split('='); return { path: path.split('.'), values: values.split(',').map(Number) }; }) };
});

/** 그 단계와 강화로 자란 사람. 본디 자료는 건드리지 않는다 */
/** 화면에 적는 무기·갑옷 단계 (1부터) */
export const forgeOf = (t: Tier): [number, number] => [rankIn(t, 'weapon') + 1, rankIn(t, 'armor') + 1];
export function grown(p: Profile, tier: Tier): Profile {
  const q = structuredClone(p);
  for (const g of GROWTH) {
    if (g.who !== p.key) continue;
    const gear = g.part === 'weapon' || g.part === 'armor';
    const rank = rankIn(tier, gear ? (g.part as Forge) : 'skill');
    for (const { path, values } of g.steps) {
      let at = (gear || path[0] === 'riposte' ? q : q.skills.find((s) => s.id === g.part)) as unknown as Record<string, unknown>;
      for (const k of path.slice(0, -1)) at = at[k] as Record<string, unknown>;
      at[path[path.length - 1]] = values[rank];
    }
  }
  for (const k of Object.keys(q.res) as (keyof Profile['res'])[]) q.res[k] += RES_STEP * tier.level;
  return q;
}
