// 이야기 삽화: 대화창 위에 크게 띄우는 그림 (art/story/*.webp).
// 대화창(ui/choice.ts)의 say·choose에 그림 이름을 넘기면 그 말이 떠 있는 동안 대화창 위에 보인다.
// 원본은 미드저니 PNG(1456×816)이고, 휴대폰에서 가볍게 ffmpeg로 webp(품질 85)로 줄여 올린다.

const urls = import.meta.glob('../../../art/story/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

/** 그림 이름 (파일 이름에서 .webp를 뺀 것) */
export type StoryArt =
  | 'iron-hand-flesh' // 철의 기사의 사람 손 (검지를 세움)
  | 'iron-hand-iron' // 같은 자세 그대로 굳은 쇠 손 (1단계)
  | 'iron-hand-blade' // 손끝을 칼날로 빚은 쇠 손 (3단계 조종)
  | 'iron-hand-revert' // 쇠 껍질이 떨어지며 살로 돌아오는 손 (2단계 되돌리기)
  // 프롤로그 4장(코드 ch5) 첫머리: 클라라가 뒤틀리고 미카의 오른팔에 묶인다 (art/story/prompts.md)
  | 'clara-twist-glow' // 손바닥을 그인 클라라가 하늘빛으로 갈라지는 순간
  | 'clara-twist-beast' // 빛이 꺼진 뒤 점토 갑옷 짐승이 된 클라라
  | 'clara-bind-chains' // 철의 기사가 쇠사슬을 녹여 늘여 클라라를 잘린 오른팔 자리에 감는다
  | 'clara-bind-arm' // 묶인 오른팔을 내려다보는 미카
  // 새 5장(코드 6장) 첫날: 도적에게 진 주인공 앞으로 머리카락을 굳히며 끼어드는 클라라의 반 친구 (prologue/ambush.ts)
  | 'classmate-rescue'
  // 게임을 켜면 나오는 오프닝 (ui/opening.ts)
  | 'intro-river' | 'intro-bead' | 'intro-market' | 'intro-judgment' | 'intro-axe' | 'intro-cheer'
  | 'intro-flight' | 'intro-cup' | 'intro-beast' | 'intro-chains' | 'intro-arm' | 'intro-house';

/** 원본 그림의 가로:세로 (그림이 아직 안 읽혔을 때 자리를 잡는 데 쓴다) */
export const STORY_ART_ASPECT = 1456 / 816;

export function storyArtUrl(id: StoryArt): string | undefined {
  return Object.entries(urls).find(([path]) => path.endsWith(`/${id}.webp`))?.[1];
}
