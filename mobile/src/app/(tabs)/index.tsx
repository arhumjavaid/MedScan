import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Backdrop } from '@/components/common/Backdrop';
import { Button } from '@/components/common/Button';
import { Logo } from '@/components/common/Logo';
import { Notice } from '@/components/common/Notice';
import { HistoryRow } from '@/components/history/HistoryRow';
import { isDemoMode } from '@/config';
import { usePrescriptions } from '@/features/prescriptions/store';
import { pickFromGallery } from '@/features/scanning/pick';
import { setPhoto } from '@/features/scanning/session';
import { space } from '@/theme/tokens';

export default function Home() {
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { items, loaded } = usePrescriptions();
  const recent = items.filter((p) => p.saved).slice(0, 3);

  useFocusEffect(useCallback(() => setPhoto(null), [])); // an abandoned scan ends here

  const upload = async () => {
    try { if (await pickFromGallery()) router.push('/scanner/review'); }
    catch { Alert.alert('Photo did not open', 'Choose a different photo, or scan with the camera.'); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: top + (height < 700 ? space.m : space.xl) }]}>
        <View style={styles.brand}>
          <Logo size={height < 700 ? 60 : 84} />
          <AppText variant="heading">MediScan</AppText>
        </View>
        <AppText variant="display" center accessibilityRole="header" style={styles.headline}>Understand your prescription.</AppText>
        <AppText color="textOnDarkMuted" center style={styles.lead}>Photograph a handwritten prescription and get it back as clear, readable text.</AppText>
        <View style={styles.actions}>
          <Button label="Scan prescription" icon="scan" size="large" onPress={() => router.push('/scanner')} />
          <Button label="Upload from gallery" icon="gallery" kind="outline" onPress={upload} />
        </View>
        {isDemoMode && <Notice surface="dark" tone="info" icon="info">Demo mode. Every scan returns the same sample, not a reading of your photo.</Notice>}
        <View>
          <View style={styles.recentHead}>
            <AppText variant="heading" accessibilityRole="header">Recent scans</AppText>
            {recent.length > 0 && (
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/history')} hitSlop={12}><AppText variant="label" color="champagne">See all</AppText></Pressable>
            )}
          </View>
          {recent.map((p) => <HistoryRow key={p.id} p={p} />)}
          {loaded && !recent.length && <AppText color="textOnDarkMuted">Scans you save will appear here. They stay on this phone.</AppText>}
        </View>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, paddingBottom: space.xl, gap: space.l, width: '100%', maxWidth: 560, alignSelf: 'center' },
  brand: { alignItems: 'center', gap: 10 }, headline: { maxWidth: 320, alignSelf: 'center' }, lead: { maxWidth: 320, alignSelf: 'center', marginTop: -space.s },
  actions: { gap: 12 }, recentHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
});
