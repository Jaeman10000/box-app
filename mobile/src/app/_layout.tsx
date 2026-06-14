import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { hydrate } from '@/lib/store';
import { initSubscription } from '@/lib/subscription';

export default function RootLayout() {
  useEffect(() => {
    hydrate();
    initSubscription(); // RevenueCat 구성 + 구독/무료횟수 상태 로드
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0B0B0F' },
          animation: 'fade',
        }}
      />
    </>
  );
}
