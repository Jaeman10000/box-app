import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C } from '@/lib/palette';
import { pickFromCamera, pickFromLibrary } from '@/lib/pickImage';
import { setBasePhoto, useStore } from '@/lib/store';

export default function Onboarding() {
  const { basePhoto } = useStore();
  const [busy, setBusy] = useState(false);

  async function pick(source: 'camera' | 'library') {
    try {
      setBusy(true);
      const asset = source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
      if (asset) setBasePhoto(asset);
    } catch (e: any) {
      Alert.alert('잠깐', e?.message ?? '사진을 불러오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.kicker}>BOX</Text>
        <Text style={styles.title}>먼저, 전신사진 한 장</Text>
        <Text style={styles.sub}>
          이 사진이 내 베이스가 돼요. 매번 다시 찍지 않고{'\n'}옷만 바꿔가며 평가받습니다.
        </Text>
      </View>

      <View style={styles.preview}>
        {basePhoto ? (
          <Image source={{ uri: basePhoto.uri }} style={styles.previewImg} resizeMode="cover" />
        ) : (
          <Text style={styles.previewPlaceholder}>전신이 다 나오게{'\n'}찍거나 골라주세요</Text>
        )}
      </View>

      <View style={styles.actions}>
        {busy ? (
          <ActivityIndicator color={C.accent} />
        ) : basePhoto ? (
          <>
            <Pressable style={styles.primary} onPress={() => router.replace('/home')}>
              <Text style={styles.primaryText}>이 사진으로 시작</Text>
            </Pressable>
            <Pressable style={styles.ghost} onPress={() => pick('library')}>
              <Text style={styles.ghostText}>다른 사진으로</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable style={styles.primary} onPress={() => pick('library')}>
              <Text style={styles.primaryText}>카메라롤에서 고르기</Text>
            </Pressable>
            <Pressable style={styles.ghost} onPress={() => pick('camera')}>
              <Text style={styles.ghostText}>지금 촬영하기</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24 },
  header: { paddingTop: 12 },
  kicker: { color: C.accent, fontWeight: '800', letterSpacing: 4, fontSize: 13 },
  title: { color: C.text, fontSize: 28, fontWeight: '800', marginTop: 10 },
  sub: { color: C.textDim, fontSize: 15, lineHeight: 22, marginTop: 10 },
  preview: {
    flex: 1,
    marginVertical: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImg: { width: '100%', height: '100%' },
  previewPlaceholder: { color: C.textDim, textAlign: 'center', fontSize: 15, lineHeight: 22 },
  actions: { gap: 12, paddingBottom: 12 },
  primary: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  primaryText: { color: '#111', fontWeight: '800', fontSize: 16 },
  ghost: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: C.cardBorder },
  ghostText: { color: C.text, fontWeight: '600', fontSize: 15 },
});
