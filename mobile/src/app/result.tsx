import { router } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import ShareCard from '@/components/ShareCard';
import { evaluate } from '@/lib/evaluate';
import { C, CARD } from '@/lib/palette';
import { setLastResult, useStore } from '@/lib/store';

type Busy = null | 'save' | 'share' | 'tone';

const T_ENTER = 700;
const T_PAUSE = 400;
const T_SETTLE = 480;
const CARD_TOP_PAD = 12;

export default function Result() {
  const { lastResult, basePhoto, items } = useStore();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const captureCardRef = useRef<View>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [ready, setReady] = useState(false);

  const fullW = Math.round(width * 0.85);
  const previewW = Math.round(width * 0.5);
  const previewH = Math.round((previewW * 16) / 9);

  const scaleBig = (width * 0.8) / previewW;
  const cardCenterY = insets.top + CARD_TOP_PAD + previewH / 2;
  const centerOffset = height / 2 - cardCenterY;

  // RN built-in Animated values (work in Expo Go — no native modules required)
  const scaleAnim = useRef(new Animated.Value(scaleBig * 0.45)).current;
  const translateYAnim = useRef(new Animated.Value(centerOffset)).current;
  const rotateYAnim = useRef(new Animated.Value(0)).current;
  const cardOpacityAnim = useRef(new Animated.Value(0)).current;
  const contentOpacityAnim = useRef(new Animated.Value(0)).current;

  const rotateYStr = rotateYAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '720deg'],
  });

  useEffect(() => {
    Animated.sequence([
      // (a) 중앙에서 작게→크게 + Y축 720도 스핀 + 페이드인
      Animated.parallel([
        Animated.timing(cardOpacityAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: scaleBig,
          duration: T_ENTER,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rotateYAnim, {
          toValue: 1,
          duration: T_ENTER,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // (b) 점수 확인 구간 — 중앙에서 멈춤
      Animated.delay(T_PAUSE),
      // (c) 미리보기 슬롯으로 안착 + 아래 콘텐츠 페이드인
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: T_SETTLE,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateYAnim, {
          toValue: 0,
          duration: T_SETTLE,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(contentOpacityAnim, {
          toValue: 1,
          duration: T_SETTLE,
          useNativeDriver: true,
        }),
      ]),
    ]).start(({ finished }) => {
      if (finished) setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  async function captureCard(): Promise<string> {
    await captureRef(captureCardRef, { format: 'png', quality: 1 });
    return captureRef(captureCardRef, { format: 'png', quality: 1 });
  }

  async function onSave() {
    try {
      setBusy('save');
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('권한 필요', '카드를 저장하려면 사진 접근 권한을 허용해주세요.');
        return;
      }
      const uri = await captureCard();
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('저장 완료', '카메라롤에 카드를 저장했어요.');
    } catch (e: any) {
      Alert.alert('저장 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(null);
    }
  }

  async function onShare() {
    try {
      setBusy('share');
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('공유 불가', '이 기기에서는 공유를 사용할 수 없어요.');
        return;
      }
      const uri = await captureCard();
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Box 판정 카드 공유' });
    } catch (e: any) {
      Alert.alert('공유 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(null);
    }
  }

  async function getOtherTone() {
    if (!basePhoto) return;
    try {
      setBusy('tone');
      const result = await evaluate(otherTone, basePhoto, items);
      setLastResult(result);
    } catch (e: any) {
      Alert.alert('평가 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* 캡처 전용 풀사이즈 카드 — 화면 밖 고정, 애니메이션과 무관 */}
      <View style={{ position: 'absolute', top: 0, left: -(fullW + 50) }} pointerEvents="none">
        <ShareCard ref={captureCardRef} result={r} cardWidth={fullW} />
      </View>

      {/* 화면용 미리보기 카드 — 등장 애니메이션 적용 */}
      <View style={styles.cardSlot}>
        <Animated.View
          style={{
            opacity: cardOpacityAnim,
            transform: [
              { perspective: 1000 },
              { translateY: translateYAnim },
              { rotateY: rotateYStr },
              { scale: scaleAnim },
            ],
          }}
        >
          <ShareCard result={r} cardWidth={previewW} />
        </Animated.View>
      </View>

      {/* 카드 아래 콘텐츠 — 애니메이션 끝나며 페이드인, ready 전엔 터치 차단 */}
      <Animated.View
        style={[styles.below, { opacity: contentOpacityAnim }]}
        pointerEvents={ready ? 'auto' : 'none'}
      >
        <View style={styles.shareRow}>
          <Pressable style={[styles.shareBtn, styles.saveBtn]} onPress={onSave} disabled={!!busy}>
            {busy === 'save' ? (
              <ActivityIndicator color="#111" />
            ) : (
              <Text style={styles.saveText}>카메라롤 저장</Text>
            )}
          </Pressable>
          <Pressable style={[styles.shareBtn, styles.shareCta]} onPress={onShare} disabled={!!busy}>
            {busy === 'share' ? (
              <ActivityIndicator color={C.text} />
            ) : (
              <Text style={styles.shareText}>공유하기</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.altBox}>
            <View style={styles.altHeader}>
              <View style={styles.altChip}>
                <Text style={styles.altChipArrow}>→</Text>
              </View>
              <Text style={styles.altLabel}>이렇게 바꿔보세요</Text>
            </View>
            <Text style={styles.altText}>{r.alternative}</Text>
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

          <Pressable
            style={[styles.otherTone, { borderColor: otherTone === 'spicy' ? C.spicy : C.mild }]}
            onPress={getOtherTone}
            disabled={!!busy}
          >
            {busy === 'tone' ? (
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
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  cardSlot: { alignItems: 'center', paddingTop: CARD_TOP_PAD, zIndex: 10 },

  below: { flex: 1 },

  shareRow: { flexDirection: 'row', gap: 12, marginTop: 12, marginHorizontal: 24 },
  shareBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  saveBtn: { backgroundColor: C.accent },
  saveText: { color: '#111', fontWeight: '800', fontSize: 15 },
  shareCta: { borderWidth: 1.5, borderColor: C.accent },
  shareText: { color: C.accent, fontWeight: '800', fontSize: 15 },

  scroll: { flex: 1, marginTop: 14 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 24 },

  altBox: {
    borderWidth: 1.5,
    borderColor: CARD.cyan,
    backgroundColor: 'rgba(24,224,255,0.08)',
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    shadowColor: CARD.cyan,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  altHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  altChip: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: CARD.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  altChipArrow: { color: CARD.cyan, fontSize: 14, fontWeight: '900', marginTop: -1 },
  altLabel: { color: CARD.cyan, fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  altText: { color: C.text, fontSize: 15, lineHeight: 23 },

  sectionTitle: {
    color: C.textDim,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  itemRow: { borderBottomWidth: 1, borderBottomColor: C.cardBorder, paddingVertical: 12 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemName: { color: C.text, fontSize: 16, fontWeight: '700', flex: 1, paddingRight: 10 },
  itemScore: { fontSize: 18, fontWeight: '800' },
  itemComment: { color: C.textDim, fontSize: 14, lineHeight: 20, marginTop: 4 },

  otherTone: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  otherToneText: { color: C.text, fontSize: 16, fontWeight: '700' },

  ghost: { paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  ghostText: { color: C.textDim, fontSize: 15 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 24 },
  emptyText: { color: C.textDim, fontSize: 16 },
  primary: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32 },
  primaryText: { color: '#111', fontWeight: '800', fontSize: 16 },
});
