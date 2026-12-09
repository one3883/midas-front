import { G } from '../core/state';
import type { Pos } from '../core/types';
import { bidA, familyHouse, I } from '../map/map';

interface Profile {
  name: string;
  age: number;
  role: string;
  layers: string[];
  spot: Pos; // 집 문을 기준으로 각자 쓰는 세 칸
  lines: [string, string, string];
}

const profiles: Profile[] = [
  { name: '아빠', age: 58, role: '아버지', spot: [-4,-7],
    layers: ['Shirt_white','Doublet_grey','HumanHair_Short_black','FacialHair_Goatee_black'],
    lines: ['의자 다리가 또 흔들리네. 잠깐 여기 좀 잡아 줄래?', '이제 앉아 봐. 아까처럼 덜컥 소리 안 나지?', '다들 앉을 자리는 됐고, 이 공구만 제자리에 놓으면 되겠다.'] },
  { name: '엄마', age: 56, role: '어머니', spot: [1,-7],
    layers: ['Shirt_white','Doublet_blue','HumanHair_Bubble_blonde'],
    lines: ['국이 끓으려면 아직 좀 걸려. 와서 한 숟갈 간 좀 봐 줄래?', '여섯 그릇. 자꾸 하나를 덜 꺼내서 이젠 소리 내서 세게 돼.', '남은 국은 작은 냄비에 옮겨 뒀어. 늦게 배고프면 데워 먹어.'] },
  { name: '김효주', age: 21, role: '누나', spot: [-4,-4],
    layers: ['Shirt_white','HumanHair_Long_brown'],
    lines: ['창가 빛이 좋을 때 자수를 놓으려고. 이 잎은 무슨 색이 어울릴까?', '나연이가 그려 준 꽃이야. 실로 옮기니 또 다르지?', '마지막 한 땀만 더. 내일 아침엔 식탁에 깔아 보자.'] },
  { name: '나', age: 21, role: '효주의 동생', spot: [1,-4],
    layers: ['Shirt_white','Doublet_black','HumanHair_Mane_black'],
    lines: ['어제 읽던 데를 못 찾겠어. 분명 여기에 쪽지를 끼워 뒀는데.', '이 장은 태완이가 좋아할 것 같아서 접어 뒀어. 잠깐 읽어 볼래?', '책을 꽂기 전에 오늘 마음에 든 문장 하나만 베껴 쓰려고.'] },
  { name: '김태완', age: 18, role: '남동생', spot: [-4,-1],
    layers: ['Shirt_grey','Jacket_brownleather','HumanHair_Short_brown'],
    lines: ['나무 팽이를 깎는 중이야. 한쪽만 무거우면 금방 쓰러져.', '봐, 이번에는 안 흔들리지? 아빠가 축을 조금 옮겨 보래.', '내일 나연이랑 시합할 거야. 지금은 굴러가지 않게 넣어 둬야지.'] },
  { name: '김나연', age: 15, role: '여동생', spot: [1,-1],
    layers: ['Shirt_grey','Jacket_black','HumanHair_PonyTail_black'],
    lines: ['창밖에 앉은 새가 고개를 돌리기 전에 그려야 해. 잠깐만!', '언니한테 줄 꽃무늬를 그렸어. 이 작은 꽃도 수놓을 수 있을까?', '오늘 그린 걸 날짜대로 모으고 있어. 내일은 저 팽이를 그려 볼래.'] },
];

export const familyMembers = profiles.map(profile => ({
  ...profile, id: 'plaza-family-' + profile.name, x: 0, y: 0, facing: [0, 1] as Pos,
  speaker: profile.name + ' · ' + profile.age + '세',
}));
export type FamilyMember = typeof familyMembers[number];
export const inFamilyHouse = (x: number, y: number) => bidA[I(x,y)] === familyHouse.id;

// 게임 시각에서 자리를 재현해 시간 건너뛰기와 불러오기 뒤에도 집 안에서 일과를 이어간다.
export function familyAtHome() {
  const minute = G.mins % 1440;
  const asleep = minute < 360 || minute >= 1320;
  const floors = familyHouse.floors;
  familyMembers.forEach((member, i) => {
    const beat = (Math.floor(minute / 2) + 7 * i) % 34;
    if (familyHouse.warp && floors.length) {
      const idx = Math.min(floors.length - 1, Math.floor((floors.length * (i + 0.5)) / familyMembers.length));
      const base = floors[idx] ?? familyHouse.warp.exit;
      const step = asleep ? 0 : beat % 3 === 0 ? 1 : 0;
      const alt = floors.find(([fx, fy]) => fy === base[1] && fx === base[0] + step) ?? base;
      member.x = alt[0];
      member.y = alt[1];
      member.facing = [step ? 1 : -1, beat < 25 ? -1 : 1];
      return;
    }
    const dx = asleep ? 0 : beat < 13 ? 1 : beat === 13 || beat === 33 ? 2 : 3;
    member.x = familyHouse.door[0] + member.spot[0] + dx;
    member.y = familyHouse.door[1] + member.spot[1];
    member.facing = [dx === 3 ? -1 : 1, beat < 25 ? -1 : 1];
  });
  return familyMembers;
}

export function familyLine(member: FamilyMember) {
  const hour = G.mins % 1440 / 60;
  if (hour < 6 || hour >= 22) return '작은 숨소리가 들린다. ' + member.name + '의 잠을 깨우지 않고 돌아선다.';
  return member.lines[hour < 11 ? 0 : hour < 17 ? 1 : 2];
}
