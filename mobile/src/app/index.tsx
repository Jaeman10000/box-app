import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useStore } from '@/lib/store';

export default function Index() {
  const { hydrated, basePhoto } = useStore();

  if (!hydrated) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#0B0B0F' }}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  return <Redirect href={basePhoto ? '/home' : '/onboarding'} />;
}
