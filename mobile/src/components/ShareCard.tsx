// 9:16 공유 카드 — box-card-reference.svg 의 네온/Y2K 글리치 디자인을 RN 으로 구현.
// 이 컴포넌트가 곧 공유 콘텐츠(=광고). react-native-view-shot 으로 ref 를 캡처한다.
import { forwardRef } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { Judgement } from '@/lib/evaluate';
import { CARD, scoreColor } from '@/lib/palette';

const REF_W = 205; // 레퍼런스 SVG 폭. 모든 치수를 이 기준으로 스케일.

// cardWidth: 명시하면 그 값 사용 (캡처용 풀사이즈 / 화면용 소형 미리보기 모두 지원)
type Props = { result: Judgement; cardWidth?: number };

// 글리치 RGB 분리: accentColor(기준)가 아닌 나머지 두 채널
function glitchOffsets(accent: string): [string, string] {
  if (accent === CARD.lime) return [CARD.pink, CARD.cyan];
  if (accent === CARD.cyan) return [CARD.pink, CARD.lime];
  return [CARD.cyan, CARD.lime]; // pink base (0-4점)
}

const ShareCard = forwardRef<View, Props>(({ result, cardWidth }, ref) => {
  const { width } = useWindowDimensions();
  const W = cardWidth ?? Math.round(width * 0.85);
  const H = Math.round((W * 16) / 9);
  const s = W / REF_W;
  const px = (n: number) => n * s;

  const isSpicy = result.tone === 'spicy';
  const toneColor = isSpicy ? CARD.pink : CARD.cyan;
  const toneLabel = isSpicy ? '매운맛' : '순한맛'; // 이모지 없음

  // 점수대 강조색: 0~4 핑크 / 5~7 시안 / 8~10 라임
  const accentColor = scoreColor(result.score);
  const [glitch1, glitch2] = glitchOffsets(accentColor);

  // 두 자리(10점)는 폭이 넘쳐서 폰트를 줄인다.
  const scoreFont = px(result.score >= 10 ? 82 : 120);
  // 5pt 고정 — 스케일 독립, iOS/Android 둘 다 육안으로 명확히 보이는 최소값
  const GLITCH = 5;

  // 카드엔 미니 점수만(코멘트는 본문). 최대 4개까지만 노출해 9:16 안에 안전하게.
  const items = result.items.slice(0, 4);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[
        styles.card,
        { width: W, height: H, padding: px(16), borderWidth: Math.max(1, px(1)) },
      ]}
    >
      {/* ── 상단: 로고 + 톤 (이모지 없음) ── */}
      <View style={styles.topRow}>
        <Text style={[styles.logo, { fontSize: px(15), letterSpacing: px(1) }]}>Box</Text>
        <Text style={[styles.tone, { fontSize: px(13), color: toneColor }]}>{toneLabel}</Text>
      </View>

      {/* 고정 갭 — 이전 flex:1 을 고정으로 교체해 "위쪽 허전함" 제거 */}
      <View style={{ height: px(22) }} />

      {/* ── 점수 블록: 글리치 3겹 + /10 ── */}
      {/* alignItems:'flex-end' → /10 와 점수 숫자 하단 정렬,
          marginBottom:px(14) → /10 을 baseline 바로 위로 소폭 올림 */}
      <View style={styles.scoreRow}>
        {/* overflow:'visible' 필수 — transform 으로 밀려나온 부분이 iOS 에서 clip 안 되게 */}
        <View style={[styles.glitchWrap, { overflow: 'visible' }]}>
          {/* 레이어 1 (glitch1): 오른쪽-아래 +5pt — 베이스와 다른 색, opacity 0.6 */}
          <Text
            style={[
              styles.glitchLayer,
              {
                color: glitch1,
                fontSize: scoreFont,
                lineHeight: scoreFont,
                opacity: 0.6,
                transform: [{ translateX: GLITCH }, { translateY: GLITCH }],
              },
            ]}
          >
            {result.score}
          </Text>
          {/* 레이어 2 (glitch2): 왼쪽-위 −5pt — 베이스와 다른 색, opacity 0.6 */}
          <Text
            style={[
              styles.glitchLayer,
              {
                color: glitch2,
                fontSize: scoreFont,
                lineHeight: scoreFont,
                opacity: 0.6,
                transform: [{ translateX: -GLITCH }, { translateY: -GLITCH }],
              },
            ]}
          >
            {result.score}
          </Text>
          {/* 레이어 3 (base): 점수대 강조색, opacity 1.0 — 최상단에 렌더 */}
          <Text
            style={[
              styles.glitchBase,
              { color: accentColor, fontSize: scoreFont, lineHeight: scoreFont, opacity: 1 },
            ]}
          >
            {result.score}
          </Text>
        </View>
        <Text
          style={[
            styles.outOf,
            { fontSize: px(22), marginBottom: px(14), marginLeft: px(5) },
          ]}
        >
          /10
        </Text>
      </View>

      {/* ── 티어 (점수대 강조색, 점수 바로 아래 — 간격 최소화) ── */}
      <Text
        style={[styles.tier, { color: accentColor, fontSize: px(15), marginTop: px(2) }]}
      >
        {result.tier}
      </Text>

      {/* ── 한줄평 ── */}
      <Text
        style={[
          styles.oneLiner,
          { fontSize: px(12.5), lineHeight: px(17.5), marginTop: px(8) },
        ]}
        numberOfLines={3}
      >
        {result.one_liner}
      </Text>

      {/* ── 구분선 ── */}
      <View
        style={[
          styles.divider,
          {
            marginTop: px(12),
            marginBottom: px(8),
            height: Math.max(StyleSheet.hairlineWidth, px(0.5)),
          },
        ]}
      />

      {/* ── 아이템별 미니 점수 ── */}
      {items.map((it, i) => (
        <View key={i} style={[styles.itemRow, { marginBottom: px(5) }]}>
          <Text style={[styles.itemName, { fontSize: px(11.5) }]} numberOfLines={1}>
            {it.name}
          </Text>
          <Text
            style={[
              styles.itemScore,
              { fontSize: px(11.5), color: scoreColor(it.score) },
            ]}
          >
            {it.score}
          </Text>
        </View>
      ))}

      {/* 남은 공간 흡수 → 워터마크를 항상 하단에 고정 */}
      <View style={{ flex: 1 }} />

      {/* ── 워터마크 영역 (네온 라인 + 텍스트) ── */}
      <View style={styles.wmArea}>
        <View
          style={[
            styles.wmLine,
            { height: Math.max(1, px(0.8)), marginBottom: px(7) },
          ]}
        />
        <Text
          style={[
            styles.watermark,
            { fontSize: px(12), letterSpacing: px(2.5) },
          ]}
        >
          @box
        </Text>
      </View>
    </View>
  );
});

ShareCard.displayName = 'ShareCard';
export default ShareCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: CARD.bg,
    borderColor: CARD.border,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: { color: CARD.cyan, fontWeight: '900' },
  tone: { fontWeight: '900' },
  // alignItems:'flex-end' → 점수 숫자와 /10 하단 정렬
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end' },
  glitchWrap: { alignSelf: 'flex-start' },
  glitchLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    fontWeight: '900',
    includeFontPadding: false,
  },
  glitchBase: { fontWeight: '900', includeFontPadding: false },
  outOf: { color: CARD.text, fontWeight: '900' },
  tier: { fontWeight: '900' },
  oneLiner: { color: CARD.text, fontWeight: '400' },
  divider: { backgroundColor: CARD.cyan, opacity: 0.5, width: '100%' },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemName: { color: CARD.cyan, flex: 1, paddingRight: 8 },
  itemScore: { fontWeight: '900' },
  wmArea: { alignItems: 'center', width: '100%' },
  wmLine: { width: '100%', backgroundColor: CARD.cyan, opacity: 0.7 },
  watermark: { color: CARD.cyan, textAlign: 'center', opacity: 1, fontWeight: '700' },
});
