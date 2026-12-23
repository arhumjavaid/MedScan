import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Notice } from '@/components/common/Notice';
import { HistoryRow } from '@/components/history/HistoryRow';
import { ExportSheet } from '@/components/prescription/ExportSheet';
import { deletePrescription, usePrescriptions } from '@/features/prescriptions/store';
import { space } from '@/theme/tokens';
import type { Prescription } from '@/types';

export default function History() {
  const { top } = useSafeAreaInsets();
  const { items, loaded, unreadable } = usePrescriptions();
  const [exporting, setExporting] = useState<Prescription | null>(null);
  const saved = items.filter((p) => p.saved);

  const confirmDelete = (p: Prescription) => Alert.alert('Delete this scan?', 'It will be removed from this phone. This cannot be undone.', [
    { text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deletePrescription(p.id) },
  ]);

  return (
    <View style={{ flex: 1, paddingTop: top + space.l }}>
      <FlatList
        data={saved} keyExtractor={(p) => p.id} contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.head}>
            <AppText variant="title" accessibilityRole="header">History</AppText>
            {unreadable > 0 && <Notice surface="dark">{`${unreadable} saved ${unreadable === 1 ? 'scan' : 'scans'} could not be opened on this phone. Clear history in Settings to remove ${unreadable === 1 ? 'it' : 'them'}.`}</Notice>}
          </View>
        }
        renderItem={({ item }) => <HistoryRow p={item} onExport={() => setExporting(item)} onDelete={() => confirmDelete(item)} />}
        ListEmptyComponent={loaded ? (
          <View style={styles.empty}>
            <AppText variant="heading">No saved scans</AppText>
            <AppText color="textOnDarkMuted">After a scan, tap Save to keep it here. Saved scans are encrypted and stay on this phone.</AppText>
            <Button label="Scan prescription" icon="scan" onPress={() => router.push('/scanner')} style={{ marginTop: space.m, alignSelf: 'flex-start', paddingHorizontal: space.l }} />
          </View>
        ) : undefined}
      />
      <ExportSheet prescription={exporting} mode={exporting ? 'both' : null} onClose={() => setExporting(null)} />
    </View>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, paddingBottom: space.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { gap: space.m, marginBottom: space.s }, empty: { paddingTop: space.l, gap: space.s },
});
