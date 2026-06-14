// 점수(0~10) → 티어 라벨. phase0/evaluate.py 의 TIER_LADDER 와 동일.
export const SCALE = 10;

const TIER_LADDER: [number, string][] = [
  [9, '런웨이 직행'],
  [8, '거리의 셀럽'],
  [7, '감각 합격'],
  [6, '무난 통과'],
  [5, '분발 요망'],
  [4, '옷장 점검 필요'],
  [3, '스타일 응급실'],
  [0, '긴급 구조 요청'],
];

export function tierFor(score: number): string {
  for (const [threshold, label] of TIER_LADDER) {
    if (score >= threshold) return label;
  }
  return TIER_LADDER[TIER_LADDER.length - 1][1];
}
