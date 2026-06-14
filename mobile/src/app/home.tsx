import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Paywall from '@/components/Paywall';
import { evaluate } from '@/lib/evaluate';
import { C } from '@/lib/palette';
import { pickFromCamera, pickFromLibrary } from '@/lib/pickImage';
import { addItem, removeItem, setLastResult, useStore } from '@/lib/store';
import {
  canEvaluate,
  recordEvaluation,
  remainingFree,
  useSubscription,
} from '@/lib/subscription';
import type { Tone } from '@/lib/prompts';

export default function Home() {
  const { basePhoto, items } = useStore();
  const { isPro } = useSubscription(); // 구독/카운트 변경 시 리렌더 → remainingFree() 최신값
  const [toneOpen, setToneOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [loadingTone, setLoadingTone] = useState<Tone | null>(null);

  const left = remainingFree();

  function onEvaluatePress() {
    if (canEvaluate()) {
      setToneOpen(true);
    } else {
      setPaywallOpen(true);
    }
  }

  function addItemFlow() {
    Alert.alert('아이템 담기', '옷 사진을 어떻게 추가할까요?', [
      { text: '카메라롤', onPress: () => grab(pickFromLibrary) },
      { text: '촬영', onPress: () => grab(pickFromCamera) },
      { text: '취소', style: 'cancel' },
    ]);
  }

  async function grab(fn: () => Promise<any>) {
    try {
      const asset = await fn();
      if (asset) addItem(asset);
    } catch (e: any) {
      Alert.alert('잠깐', e?.message ?? '사진을 불러오지 못했어요.');
    }
  }

  async function runEval(tone: Tone) {
    if (!basePhoto) return;
    try {
      setLoadingTone(tone);
      const result = await evaluate(tone, basePhoto, items);
      await recordEvaluation(); // 풀 평가 1회 소진 (구독 중이면 무시됨)
      setLastResult(result);
      setToneOpen(false);
      router.push('/result');
    } catch (e: any) {
      Alert.alert('평가 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setLoadingTone(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topbar}>
        <Text style={styles.kicker}>BOX</Text>
        <Pressable onPress={() => router.push('/onboarding')} hitSlop={10}>
          <Text style={styles.changeBase}>베이스 변경</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.canvas}>
          {basePhoto && (
            <Image source={{ uri: basePhoto.uri }} style={styles.canvasImg} resizeMode="cover" />
          )}
        </View>

        <View style={styles.itemsHeader}>
          <Text style={styles.sectionTitle}>오늘의 Box</Text>
          <Text style={styles.sectionSub}>{items.length}개 담음</Text>
        </View>

        <View style={styles.itemsGrid}>
          {items.map((it, i) => (
            <Pressable
              key={`${it.uri}-${i}`}
              style={styles.itemCell}
              onLongPress={() =>
                Alert.alert('아이템 뺄까요?', '', [
                  { text: '빼기', style: 'destructive', onPress: () => removeItem(i) },
                  { text: '취소', style: 'cancel' },
                ])
              }
            >
              <Image source={{ uri: it.uri }} style={styles.itemImg} resizeMode="cover" />
            </Pressable>
          ))}
          <Pressable style={[styles.itemCell, styles.addCell]} onPress={addItemFlow}>
            <Text style={styles.addPlus}>＋</Text>
          </Pressable>
        </View>
        <Text style={styles.hint}>꾹 눌러서 빼기 · 옷만 바꿔가며 매일 평가</Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.cta} onPress={onEvaluatePress}>
          <Text style={styles.ctaText}>평가받기</Text>
        </Pressable>
        {!isPro && (
          <Text style={styles.freeLeft}>
            {left > 0 ? `무료 평가 ${left}회 남음` : '무료 평가 모두 사용 · 구독하면 무제한'}
          </Text>
        )}
      </View>

      <Modal visible={toneOpen} transparent animationType="fade" onRequestClose={() => setToneOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => !loadingTone && setToneOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>어떤 맛으로 받을래요?</Text>
            <View style={styles.toneRow}>
              <Pressable
                style={[styles.toneBtn, { borderColor: C.spicy }]}
                disabled={!!loadingTone}
                onPress={() => runEval('spicy')}
              >
                {loadingTone === 'spicy' ? (
                  <ActivityIndicator color={C.spicy} />
                ) : (
                  <>
                    <Text style={styles.toneEmoji}>🌶️</Text>
                    <Text style={[styles.toneLabel, { color: C.spicy }]}>매운맛</Text>
                    <Text style={styles.toneDesc}>칼 같은 솔직함</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                style={[styles.toneBtn, { borderColor: C.mild }]}
                disabled={!!loadingTone}
                onPress={() => runEval('mild')}
              >
                {loadingTone === 'mild' ? (
                  <ActivityIndicator color={C.mild} />
                ) : (
                  <>
                    <Text style={styles.toneEmoji}>🍼</Text>
                    <Text style={[styles.toneLabel, { color: C.mild }]}>순한맛</Text>
                    <Text style={styles.toneDesc}>응원하는 코칭</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>

      <Paywall visible={paywallOpen} onClose={() => setPaywallOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  topbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  kicker: { color: C.accent, fontWeight: '800', letterSpacing: 4, fontSize: 13 },
  changeBase: { color: C.textDim, fontSize: 13 },
  scroll: { paddingHorizontal: 24, paddingBottom: 16 },
  canvas: {
    height: 380,
    borderRadius: 20,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.cardBorder,
    overflow: 'hidden',
    marginTop: 12,
  },
  canvasImg: { width: '100%', height: '100%' },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 22,
  },
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  sectionSub: { color: C.textDim, fontSize: 13 },
  itemsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  itemCell: {
    width: 88,
    height: 88,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  itemImg: { width: '100%', height: '100%' },
  addCell: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' },
  addPlus: { color: C.textDim, fontSize: 32, fontWeight: '300', marginTop: -2 },
  hint: { color: C.textDim, fontSize: 12, marginTop: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, borderTopWidth: 1, borderTopColor: C.cardBorder },
  cta: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  ctaText: { color: '#111', fontWeight: '800', fontSize: 17 },
  freeLeft: { color: C.textDim, fontSize: 12.5, textAlign: 'center', marginTop: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  sheetTitle: { color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 18 },
  toneRow: { flexDirection: 'row', gap: 14 },
  toneBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 18,
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 128,
    backgroundColor: C.bg,
  },
  toneEmoji: { fontSize: 34 },
  toneLabel: { fontSize: 18, fontWeight: '800', marginTop: 8 },
  toneDesc: { color: C.textDim, fontSize: 12, marginTop: 4 },
});
