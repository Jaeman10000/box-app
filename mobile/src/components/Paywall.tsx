// 페이월 모달 — 네온 Y2K (ShareCard 와 같은 무드: 배경 #160A22, 시안 테두리).
// 무료 3회 초과 시 home 에서 띄움. 상품 등록 전이라 가격은 placeholder 폴백.
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CARD } from '@/lib/palette';
import {
  PRODUCT_ANNUAL,
  PRODUCT_WEEKLY,
  getPackages,
  purchase,
  restore,
} from '@/lib/subscription';

type Props = { visible: boolean; onClose: () => void };

type Plan = {
  // RevenueCat 패키지 (상품 등록 후 채워짐). null 이면 placeholder 만 표시.
  pkg: import('react-native-purchases').PurchasesPackage | null;
  priceLabel: string;
};

const BENEFITS = ['무제한 평가', '아이템별 상세 분석', '내 핏 기록 · 진척 추적'];

export default function Paywall({ visible, onClose }: Props) {
  const [weekly, setWeekly] = useState<Plan>({ pkg: null, priceLabel: '₩6,900 / 주' });
  const [annual, setAnnual] = useState<Plan>({ pkg: null, priceLabel: '₩39,000 / 년' });
  const [busy, setBusy] = useState<null | 'weekly' | 'annual' | 'restore'>(null);

  // 모달 열릴 때 오퍼링 로드 → 실제 가격/패키지 매핑 (있으면)
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    (async () => {
      const pkgs = await getPackages();
      if (!alive) return;
      for (const p of pkgs) {
        const id = p.product.identifier;
        if (id === PRODUCT_WEEKLY) {
          setWeekly({ pkg: p, priceLabel: `${p.product.priceString} / 주` });
        } else if (id === PRODUCT_ANNUAL) {
          setAnnual({ pkg: p, priceLabel: `${p.product.priceString} / 년` });
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [visible]);

  async function buy(plan: Plan, key: 'weekly' | 'annual') {
    if (!plan.pkg) {
      Alert.alert('준비 중', '아직 상품이 등록되지 않았어요. 잠시 후 다시 시도해주세요.');
      return;
    }
    try {
      setBusy(key);
      const ok = await purchase(plan.pkg);
      if (ok) {
        Alert.alert('구독 완료', '이제 무제한으로 판정받을 수 있어요!');
        onClose();
      }
    } catch (e: any) {
      Alert.alert('결제 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    try {
      setBusy('restore');
      const ok = await restore();
      if (ok) {
        Alert.alert('복원 완료', '구독이 복원됐어요.');
        onClose();
      } else {
        Alert.alert('복원할 구독 없음', '이 계정에 활성 구독이 없어요.');
      }
    } catch (e: any) {
      Alert.alert('복원 실패', e?.message ?? '잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>더 많은 판정을{'\n'}원하세요?</Text>

          {/* ── 혜택 3줄 ── */}
          <View style={styles.benefits}>
            {BENEFITS.map((b) => (
              <View key={b} style={styles.benefitRow}>
                <Text style={styles.check}>✓</Text>
                <Text style={styles.benefitText}>{b}</Text>
              </View>
            ))}
          </View>

          {/* ── 주간 (핑크 네온) — 추천 ── */}
          <Pressable
            style={[styles.planBtn, styles.weeklyBtn]}
            onPress={() => buy(weekly, 'weekly')}
            disabled={!!busy}
          >
            {busy === 'weekly' ? (
              <ActivityIndicator color={CARD.pink} />
            ) : (
              <>
                <View style={styles.trialChip}>
                  <Text style={styles.trialChipText}>3일 무료체험</Text>
                </View>
                <Text style={[styles.planPrice, { color: CARD.pink }]}>{weekly.priceLabel}</Text>
                <Text style={styles.planSub}>체험 후 자동 결제 · 언제든 해지</Text>
              </>
            )}
          </Pressable>

          {/* ── 연간 (시안 네온) — 앵커 ── */}
          <Pressable
            style={[styles.planBtn, styles.annualBtn]}
            onPress={() => buy(annual, 'annual')}
            disabled={!!busy}
          >
            {busy === 'annual' ? (
              <ActivityIndicator color={CARD.cyan} />
            ) : (
              <>
                <Text style={[styles.planPrice, { color: CARD.cyan }]}>{annual.priceLabel}</Text>
                <Text style={styles.planSub}>가장 알뜰하게</Text>
              </>
            )}
          </Pressable>

          {/* ── 복원 ── */}
          <Pressable onPress={onRestore} disabled={!!busy} hitSlop={8} style={styles.restore}>
            {busy === 'restore' ? (
              <ActivityIndicator color={CARD.text} />
            ) : (
              <Text style={styles.restoreText}>구매 복원</Text>
            )}
          </Pressable>

          {/* ── 나중에 ── */}
          <Pressable onPress={onClose} disabled={!!busy} hitSlop={8} style={styles.later}>
            <Text style={styles.laterText}>나중에</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  card: {
    backgroundColor: CARD.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1.5,
    borderColor: CARD.cyan,
    paddingHorizontal: 26,
    paddingTop: 30,
    paddingBottom: 34,
    // 네온 글로우 (iOS)
    shadowColor: CARD.cyan,
    shadowOpacity: 0.6,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
  title: {
    color: CARD.text,
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  benefits: { marginTop: 22, marginBottom: 8, gap: 12 },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  check: {
    color: CARD.lime,
    fontSize: 17,
    fontWeight: '900',
  },
  benefitText: { color: CARD.text, fontSize: 16, fontWeight: '600' },

  planBtn: {
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 76,
    marginTop: 16,
  },
  weeklyBtn: {
    borderColor: CARD.pink,
    backgroundColor: 'rgba(255,43,176,0.10)',
    shadowColor: CARD.pink,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  annualBtn: {
    borderColor: CARD.cyan,
    backgroundColor: 'rgba(24,224,255,0.08)',
  },
  trialChip: {
    backgroundColor: CARD.pink,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 3,
    marginBottom: 7,
  },
  trialChipText: { color: '#160A22', fontSize: 12, fontWeight: '900', letterSpacing: 0.3 },
  planPrice: { fontSize: 20, fontWeight: '900' },
  planSub: { color: CARD.text, opacity: 0.6, fontSize: 12.5, marginTop: 4 },

  restore: { alignItems: 'center', marginTop: 20, paddingVertical: 6 },
  restoreText: { color: CARD.cyan, fontSize: 14, fontWeight: '700' },
  later: { alignItems: 'center', marginTop: 4, paddingVertical: 6 },
  laterText: { color: CARD.text, opacity: 0.5, fontSize: 15 },
});
