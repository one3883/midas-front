// 주민 재질표: 한 명씩 직접 정한 재질 (사용자 결정 2026-12-28, 원본 표는 docs/residents.md).
// 자료만 두고 아무것도 import하지 않는다. 이름은 새 게임마다 같다(씨앗 412).
// 여기 없는 사람: 점술사·토벌대 네 사람(people.ts가 따로 정한다), 클라라(프롤로그를 따른다), 나중에 오는 이주민·외지인.

export interface ResidentMat {
  mat: string; // 재질 이름 (단계는 붙이지 않는다)
  stage: 1 | 2 | 3; // 학생은 심판을 받은 뒤의 단계
  /** 2단계를 배우면 값을 하겠다는 계산: 선다(true) / 안 선다(false) / 해당 없음·심판 뒤에 정함(undefined) */
  plan?: boolean;
}
const one = (mat: string, plan = false): ResidentMat => ({ mat, stage: 1, plan });
const trained = (mat: string, stage: 2 | 3): ResidentMat => ({ mat, stage });
const student = (mat: string): ResidentMat => ({ mat, stage: 1 });

export const RESIDENT_MATS: Readonly<Record<string, ResidentMat>> = {
  // 과수원지기 집
  베른: one('화강암'),
  마리아: one('썩지 않는 나무'), 모이라: one('바람을 가두는 수정'), 비비안: one('벌레가 꺼리는 연기'), 마리우스: student('이끼 낀 돌'),
  // 주인공 집
  리아: one('석회석'), 솔로몬: one('기름'),
  // 농가
  시몬: one('모래'), 릴리: one('뼈'),
  레온: one('물을 끌어당기는 모래'), 랜들: one('빛을 모으는 유리'), 니나: one('잿가루'),
  // 남문 농가
  한나: one('석회석'), 노아: one('기름'),
  보두앵: one('뼈'), 브로디: one('진흙'), 리디아: one('모래'), 루도빅: student('기름'),
  // 강둑집
  토마스: one('점토'), 로사: one('잿가루'), 이반: one('근육'),
  로렌스: one('뼈'), 이사벨: one('꺼지지 않는 잿가루', true), 브루노: trained('무게를 바꾸는 돌', 2), 샤를로트: student('뻗어 나가는 강철'),
  // 방앗간
  모나: one('석회석'),
  라라: one('화강암'), 아리안: one('불에 터지는 밀가루', true), 마틴: student('모래'),
  // 빵집
  코린: one('소금'), 패트릭: one('허기를 달래는 꿀'), 오델리아: one('열'), 토빈: student('진흙'),
  // 수레 공방
  도로시: one('이끼 낀 돌'), 아르덴: one('짝을 부르는 자석쇠'), 라이아: one('연기'), 모티머: student('소리를 가두는 조개껍데기'),
  // 대장간
  엘사: one('잿가루'),
  미리암: one('식지 않는 쇠'), 도라: one('이끼 낀 돌'), 디트릭: one('화강암'), 안톤: student('석회석'),
  // 직물점
  카일: one('이끼 낀 돌'),
  미레나: one('냄새를 지우는 이끼'), 아르노: one('거미줄'), 노라: one('단단한 것을 녹이는 식초', true), 에밀리: student('점토'),
  // 의원
  에단: one('기름'),
  미라: one('피를 멎게 하는 이끼'), 마르코: one('진흙'), 칼라: student('잿가루'),
  // 창고지기의 집
  오스카: one('모래'), '창고지기네 테레사': one('소금'), 에릭: one('이끼 낀 돌'), 밀라: one('연기'),
  브리아: one('화강암'), 리암: one('근육'), 다나: student('금'),
  // 골목 동쪽 집
  아델: one('소금'), 루카: one('진흙'),
  사무엘: one('화강암'), 사이러스: one('졸음이 오는 가시'), 갈리아: one('모래'), 롤란: student('연기'),
  // 마을 회관
  도리안: trained('불', 3), 조세핀: one('지워지지 않는 먹'), 데릭: student('금'), 셀린: one('거울 유리'),
  // 철의 기사 집 (철의 기사는 마을이 아는 단계를 적는다: docs/residents.md)
  '철의 기사': trained('쇠', 2), 칼렙: trained('불', 2), 유디트: one('근육'), 마리안: student('불이 붙지 않는 솜'),
  // 경비 초소
  올리버: trained('빛', 2), 오필리아: trained('전기', 2), 엘라: one('물에 뜨는 돌'), 멜라니: student('폭약'),
  // 잡화점
  제롬: one('뼈'), 시빌: one('점토'), 세베린: one('진흙'),
  // 약초꾼의 집 (재질은 임시)
  네리사: one('이끼 낀 돌'), 오르벤: one('진흙'), 이졸라: one('소금'), 펜윅: one('연기'),
  // 낚시꾼의 집
  소피아: one('연기'), 닐: one('점토'),
  시릴: one('물에 젖지 않는 비늘'), 마야: one('석회석'),
  // 마법사 저택
  레이프: trained('전기', 3), 레아: trained('빛을 휘는 유리', 3), 벨라: trained('냉기', 2), 멜키오르: trained('허물', 3),
  // 의수상점
  빌렘: one('모양을 기억하는 점토'), 세실리아: one('잿가루'), 타린: one('떨림을 전하는 구리', true),
  // 목수의 집
  모건: one('참나무'), 카밀라: one('소금'), 엘로이즈: one('떨어지지 않는 아교', true),
};

/** 표에 있는 사람 (이름이 'constructor' 같은 것이어도 헛짚지 않게 hasOwn으로 본다) */
export const residentMat = (name: string): ResidentMat | undefined => (Object.hasOwn(RESIDENT_MATS, name) ? RESIDENT_MATS[name] : undefined);

/** Npc.mat에 적는 글: 1단계는 재질만, 2·3단계는 '불 (2단계)'처럼 */
export const matLabel = ({ mat, stage }: ResidentMat): string => (stage > 1 ? `${mat} (${stage}단계)` : mat);
