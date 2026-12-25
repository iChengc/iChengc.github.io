export const game = {
  seconds: 900, fallPenalty: 6, drop: 13,
  step: 1/120, gravity: 24, speed: 8.4, jump: 10.45,
  groundAccel: 46, brake: 58, airAccel: 16, coyote: .14, buffer: .18,
  hookRange: 26, hookHeight: 10, reelSpeed: 16, swingSpeed: 20, releaseStart: -5.8, releaseEnd: 2.7,
  fov: 58, chase: 6.6, shoulder: 1.1, turn: .0032, minView: -.5, maxView: 1.01,
  fogNear: 16, fogFar: 240, maxDpr: 1.6, minDpr: .72,
  sealRounds:[2,3,3,4,5], dialSpeed:[1.42,1.58,1.72,1.86,2], dialTolerance:[.74,.68,.61,.56,.51],
  chapters: ['初醒之庭','金风回廊','霜白天阶','落樱群峰','守望圣域']
}
export type Kind = 'start'|'garden'|'ruin'|'shrine'|'small'
