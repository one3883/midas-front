// 밭일 한 번에 드는 시간. 괭이로 흙을 뒤집을 때, 곡괭이·도끼로 밭의 돌·그루터기를 치울 때, 낫으로 풀을 벨 때,
// 수확할 때, 물을 줄 때 모두 이만큼 손이 묶인다 (그동안 걷지도, 다른 손일을 하지도 못한다).
// 실제 결과(흙이 갈리고 풀이 베어지고 작물이 손에 들어오는 것)는 이 시간이 다 지난 뒤에 생긴다: player/farming.ts farmWorkTick
// 다른 모듈을 import하지 않는다 (player/actions.ts의 걸음 박자도 이것을 본다)

/** 밭일 한 번의 길이 (ms) */
export const FARM_WORK_MS = 500;

/** until = 손이 풀리는 시각 (performance.now 기준) */
export const farmWork = { until: 0 };

/** 지금 밭일 중이라 손발이 묶여 있는가 */
export const farmBusy = () => performance.now() < farmWork.until;
