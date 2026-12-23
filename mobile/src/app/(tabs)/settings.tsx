import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { appVersion, feedbackEmail, isDemoMode } from '@/config';
import { clearHistory, usePrescriptions } from '@/features/prescriptions/store';
import { colors, space } from '@/theme/tokens';

function Row({ icon, label, detail, onPress, end }: { icon: IconName; label: string; detail?: string; onPress?: () => void; end?: ReactNode }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : 'text'} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color="sage" />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{label}</AppText>
        {detail && <AppText variant="small" color="textOnDarkMuted">{detail}</AppText>}
      </View>
      {end ?? (onPress && <Icon name="chevronRight" size={20} color="textOnDarkMuted" />)}
    </Pressable>
  );
}

export default function Settings() {
  const { top } = useSafeAreaInsets();
  const { items, unreadable } = usePrescriptions();
  const count = items.filter((p) => p.saved).length;
  const hasHistory = count + unreadable > 0;

  const confirmClear = () => Alert.alert('Clear all history?', 'Every saved scan and photo will be deleted from this phone. This cannot be undone.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Clear history', style: 'destructive', onPress: () => clearHistory().catch(() => Alert.alert('History was not cleared', 'Close MediScan, open it again, then retry.')) },
  ]);
  const feedback = () => Linking.openURL(`mailto:${feedbackEmail}?subject=${encodeURIComponent(`MediScan ${appVersion} feedback`)}`)
    .catch(() => Alert.alert('No email app found', `Write to ${feedbackEmail}.`));

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: top + space.l }]}>
      <AppText variant="title" accessibilityRole="header" style={{ marginBottom: space.s }}>Settings</AppText>
      <Row icon="shield" label="Privacy" detail="What happens to your photos and results" onPress={() => router.push('/privacy')} />
      <Row icon="trash" label="Clear history" detail={hasHistory ? `${count} saved ${count === 1 ? 'scan' : 'scans'} on this phone` : 'Nothing is saved on this phone'} onPress={hasHistory ? confirmClear : undefined} />
      <Row icon="info" label="About MediScan" detail="What it does, and what it does not" onPress={() => router.push('/about')} />
      {feedbackEmail
        ? <Row icon="mail" label="Send feedback" detail={feedbackEmail} onPress={feedback} />
        : <Row icon="mail" label="Feedback" detail="A contact address has not been set up yet" />}
      <Row icon="document" label="Version" end={<AppText color="textOnDarkMuted">{appVersion}{isDemoMode ? ', demo mode' : ''}</AppText>} />
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, paddingBottom: space.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 68, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.borderOnDark },
});
