// 가벼운 전역 스토어 (외부 의존성 없이 useSyncExternalStore).
// 베이스 전신사진은 AsyncStorage 에 영속(온보딩 한 번 → 매번 재촬영 X).
// 아이템은 '오늘 고민 중인 옷'이라 세션 메모리에만 둡니다.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Judgement } from './evaluate';

export type ImageAsset = { uri: string; base64: string; mediaType: string };

type State = {
  hydrated: boolean;
  basePhoto: ImageAsset | null;
  items: ImageAsset[];
  lastResult: Judgement | null;
};

let state: State = { hydrated: false, basePhoto: null, items: [], lastResult: null };

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

const BASE_KEY = 'box.basePhoto.v1';

export async function hydrate() {
  try {
    const raw = await AsyncStorage.getItem(BASE_KEY);
    set({ basePhoto: raw ? (JSON.parse(raw) as ImageAsset) : null, hydrated: true });
  } catch {
    set({ hydrated: true });
  }
}

export function setBasePhoto(photo: ImageAsset) {
  set({ basePhoto: photo });
  AsyncStorage.setItem(BASE_KEY, JSON.stringify(photo)).catch(() => {});
}

export function addItem(item: ImageAsset) {
  set({ items: [...state.items, item] });
}

export function removeItem(index: number) {
  set({ items: state.items.filter((_, i) => i !== index) });
}

export function clearItems() {
  set({ items: [] });
}

export function setLastResult(r: Judgement | null) {
  set({ lastResult: r });
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
