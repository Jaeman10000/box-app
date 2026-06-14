import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { evaluate } from '@/lib/evaluate';
import { C } from '@/lib/palette';
import { setLastResult, useStore } from '@/lib/store';
import { SCALE } from '@/lib/tiers';

export default function Result() {
  const { lastResult, basePhoto, items } = useStore();
  const [reloading, setReloading] = useState(false);

  if (!lastResult) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>아직 판정이 없어요.</Text>
          <Pressable style={styles.primary} onPress={() => router.replace('/home')}>
            <Text style={styles.primaryText}>홈으로</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const r = lastResult;
  const isSpicy = r.tone === 'spicy';
  const toneColor = isSpicy ? C.spicy : C.mild;
  const otherTone = isSpicy ? 'mild' : 'spicy';

  async function getOtherTone() {
    if (!basePhoto) return;
    try {
      setReloading(true);
      const result = await evaluate(otherTone, basePhoto, items);
      setLastResult(result);
    } catch (e: any) {
      Alert.alert('평가 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setReloading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* 판정 카드 (9:16 공유 카드는 Phase 2) */}
        <View style={[styles.card, { borderColor: toneColor }]}>
          <Text style={[styles.toneTag, { color: toneColor }]}>
            {isSpicy ? '🌶️ 매운맛' : '🍼 순한맛'} · 디렉터 박스
          </Text>

          <View style={styles.scoreRow}>
            <Text style={[styles.score, { color: toneColor }]}>{r.score}</Text>
            <Text style={styles.scoreMax}>/ {SCALE}</Text>
          </View>
          <Text style={styles.tier}>{r.tier}</Text>

          <Text style={styles.oneLiner}>“{r.one_liner}”</Text>
        </View>

        <Text style={styles.sectionTitle}>아이템별</Text>
        {r.items.map((it, i) => (
          <View key={i} style={styles.itemRow}>
            <View style={styles.itemHead}>
              <Text style={styles.itemName}>{it.name}</Text>
              <Text style={[styles.itemScore, { color: toneColor }]}>{it.score}</Text>
            </View>
            <Text style={styles.itemComment}>{it.comment}</Text>
          </View>
        ))}

        <View style={styles.altBox}>
          <Text style={styles.altLabel}>💡 이렇게 바꿔보세요</Text>
          <Text style={styles.altText}>{r.alternative}</Text>
        </View>

        <Pressable
          style={[styles.otherTone, { borderColor: otherTone === 'spicy' ? C.spicy : C.mild }]}
          onPress={getOtherTone}
          disabled={reloading}
        >
          {reloading ? (
            <ActivityIndicator color={C.text} />
          ) : (
            <Text style={styles.otherToneText}>
              {otherTone === 'spicy' ? '🌶️ 매운맛으로도 받기' : '🍼 순한맛으로도 받기'}
            </Text>
          )}
        </Pressable>

        <Pressable style={styles.ghost} onPress={() => router.replace('/home')}>
          <Text style={styles.ghostText}>홈으로</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 24, paddingVertical: 16 },
  card: {
    backgroundColor: C.card,
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 24,
    alignItems: 'center',
  },
  toneTag: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 14 },
  score: { fontSize: 84, fontWeight: '900', lineHeight: 88 },
  scoreMax: { color: C.textDim, fontSize: 22, fontWeight: '700', marginBottom: 14, marginLeft: 4 },
  tier: { color: C.text, fontSize: 20, fontWeight: '800', marginTop: 2 },
  oneLiner: { color: C.text, fontSize: 17, lineHeight: 26, textAlign: 'center', marginTop: 16 },
  sectionTitle: { color: C.textDim, fontSize: 13, fontWeight: '700', letterSpacing: 1, marginTop: 28, marginBottom: 8 },
  itemRow: { borderBottomWidth: 1, borderBottomColor: C.cardBorder, paddingVertical: 12 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemName: { color: C.text, fontSize: 16, fontWeight: '700', flex: 1, paddingRight: 10 },
  itemScore: { fontSize: 18, fontWeight: '800' },
  itemComment: { color: C.textDim, fontSize: 14, lineHeight: 20, marginTop: 4 },
  altBox: { backgroundColor: C.card, borderRadius: 16, padding: 18, marginTop: 24, borderWidth: 1, borderColor: C.cardBorder },
  altLabel: { color: C.accent, fontSize: 14, fontWeight: '800', marginBottom: 8 },
  altText: { color: C.text, fontSize: 15, lineHeight: 23 },
  otherTone: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 28 },
  otherToneText: { color: C.text, fontSize: 16, fontWeight: '700' },
  ghost: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  ghostText: { color: C.textDim, fontSize: 15 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 24 },
  emptyText: { color: C.textDim, fontSize: 16 },
  primary: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32 },
  primaryText: { color: '#111', fontWeight: '800', fontSize: 16 },
});
