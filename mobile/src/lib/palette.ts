// Box 비주얼 팔레트 — 고대비·에디토리얼 (FYP 인지용 무드의 베이스)
export const C = {
  bg: '#0B0B0F',
  card: '#16161D',
  cardBorder: '#26262F',
  text: '#F5F5F7',
  textDim: '#9A9AA6',
  accent: '#E8FF3A', // 시그니처 라임
  spicy: '#FF5A3C',
  mild: '#4FA3FF',
  good: '#3DDC8C',
};

// 9:16 공유 카드 전용 네온/Y2K 팔레트 (box-card-reference.svg 기준)
export const CARD = {
  bg: '#160A22',
  border: '#18E0FF', // 시안 테두리
  cyan: '#18E0FF',
  pink: '#FF2BB0', // 마젠타 강조
  lime: '#C6FF2E', // 라임 강조
  text: '#F5F5F5',
};

// 점수대별 강조색: 0~4 핑크(응급) / 5~7 시안(중간) / 8~10 라임(최고)
export function scoreColor(score: number): string {
  if (score <= 4) return CARD.pink;
  if (score <= 7) return CARD.cyan;
  return CARD.lime;
}
