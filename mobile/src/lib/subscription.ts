// 구독 + 무료 횟수 게이트.
// - RevenueCat(react-native-purchases)으로 구독 상태/결제/복원.
// - 무료 풀 평가 3회(AsyncStorage 카운트). 구독 중이면 무제한.
//
// ⚠️ react-native-purchases 는 네이티브 모듈이라 Expo Go 에서는 없습니다.
//    require 를 try/catch 로 감싸 Expo Go 에서도 크래시 없이 "비구독" 폴백.
//    실제 결제 테스트는 EAS Dev Build 필요.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { REVENUECAT_ANDROID_API_KEY, REVENUECAT_IOS_API_KEY } from './config';

// ─── 상수 ──────────────────────────────────────────────────────
export const FREE_LIMIT = 3; // 무료 풀 평가 횟수
export const ENTITLEMENT_ID = 'pro'; // RevenueCat Entitlement 식별자
export const PRODUCT_WEEKLY = 'box_weekly'; // placeholder — 콘솔에서 등록
export const PRODUCT_ANNUAL = 'box_annual';

const COUNT_KEY = 'box.evaluationCount.v1';

// ─── react-native-purchases 동적 로드 (Expo Go 안전) ──────────────
type PurchasesModule = typeof import('react-native-purchases').default;
type Offering = import('react-native-purchases').PurchasesOffering;
type Package = import('react-native-purchases').PurchasesPackage;
type CustomerInfo = import('react-native-purchases').CustomerInfo;

let Purchases: PurchasesModule | null = null;
let LOG_LEVEL: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('react-native-purchases');
  Purchases = mod.default;
  LOG_LEVEL = mod.LOG_LEVEL;
} catch {
  Purchases = null; // Expo Go — 네이티브 모듈 없음
}

export const purchasesAvailable = Purchases != null;

// ─── 스토어 (store.ts 와 동일한 useSyncExternalStore 패턴) ─────────
type SubState = {
  ready: boolean; // 구성 + 첫 CustomerInfo 조회 완료
  isPro: boolean;
  evaluationCount: number;
};

let state: SubState = { ready: false, isPro: false, evaluationCount: 0 };

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function set(patch: Partial<SubState>) {
  state = { ...state, ...patch };
  emit();
}

function entitlementActive(info: CustomerInfo | null): boolean {
  if (!info) return false;
  return info.entitlements.active[ENTITLEMENT_ID] != null;
}

// ─── 초기화 (앱 시작 시 1회) ──────────────────────────────────────
export async function initSubscription(): Promise<void> {
  // 1) 저장된 무료 횟수 복원
  let count = 0;
  try {
    const raw = await AsyncStorage.getItem(COUNT_KEY);
    count = raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    count = 0;
  }

  // 2) RevenueCat 구성 (Expo Go 면 건너뜀)
  if (!Purchases) {
    set({ ready: true, isPro: false, evaluationCount: count });
    return;
  }

  try {
    const apiKey = Platform.OS === 'ios' ? REVENUECAT_IOS_API_KEY : REVENUECAT_ANDROID_API_KEY;
    if (__DEV__ && LOG_LEVEL) Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    Purchases.configure({ apiKey });

    // 구독 상태 실시간 갱신 — 다른 기기/복원 반영
    Purchases.addCustomerInfoUpdateListener((info) => {
      set({ isPro: entitlementActive(info) });
    });

    const info = await Purchases.getCustomerInfo();
    set({ ready: true, isPro: entitlementActive(info), evaluationCount: count });
  } catch {
    // 구성 실패해도 앱은 계속 — 무료 카운트로만 동작
    set({ ready: true, isPro: false, evaluationCount: count });
  }
}

// ─── 무료 횟수 게이트 ─────────────────────────────────────────────
/** 평가를 시작할 수 있는가? (구독 중이거나 무료 횟수가 남았으면 true) */
export function canEvaluate(): boolean {
  return state.isPro || state.evaluationCount < FREE_LIMIT;
}

/** 남은 무료 횟수 (구독 중이면 Infinity). */
export function remainingFree(): number {
  if (state.isPro) return Infinity;
  return Math.max(0, FREE_LIMIT - state.evaluationCount);
}

/** 풀 평가 1회 소진 기록. 구독 중이면 카운트하지 않음. */
export async function recordEvaluation(): Promise<void> {
  if (state.isPro) return;
  const next = state.evaluationCount + 1;
  set({ evaluationCount: next });
  try {
    await AsyncStorage.setItem(COUNT_KEY, String(next));
  } catch {
    // 영속 실패는 무시 (다음 평가 때 재시도)
  }
}

// ─── 결제 / 복원 ──────────────────────────────────────────────────
/** 현재 오퍼링의 패키지 목록 ([] = 사용 불가/Expo Go). */
export async function getPackages(): Promise<Package[]> {
  if (!Purchases) return [];
  try {
    const offerings = await Purchases.getOfferings();
    const current: Offering | null = offerings.current;
    return current?.availablePackages ?? [];
  } catch {
    return [];
  }
}

/** 패키지 구매 → 성공 시 isPro 갱신. 사용자가 취소하면 false. */
export async function purchase(pkg: Package): Promise<boolean> {
  if (!Purchases) throw new Error('이 빌드에서는 결제를 사용할 수 없어요. (Dev Build 필요)');
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const pro = entitlementActive(customerInfo);
    set({ isPro: pro });
    return pro;
  } catch (e: any) {
    if (e?.userCancelled) return false; // 사용자가 결제 취소 — 에러 아님
    throw e;
  }
}

/** 구매 복원 → isPro 갱신. 활성 구독 있으면 true. */
export async function restore(): Promise<boolean> {
  if (!Purchases) throw new Error('이 빌드에서는 복원을 사용할 수 없어요. (Dev Build 필요)');
  const info = await Purchases.restorePurchases();
  const pro = entitlementActive(info);
  set({ isPro: pro });
  return pro;
}

// ─── 훅 ────────────────────────────────────────────────────────────
export function useSubscription(): SubState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
