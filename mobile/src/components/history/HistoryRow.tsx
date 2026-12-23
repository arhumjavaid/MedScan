import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/common/AppText';
import { Icon } from '@/components/common/Icon';
import { IconButton } from '@/components/common/IconButton';
import { medicineTitle } from '@/features/prescriptions/model';
import { colors, space } from '@/theme/tokens';
import type { Prescription } from '@/types';
import { formatDateTime } from '@/utils/format';

export function HistoryRow({ p, onExport, onDelete }: { p: Prescription; onExport?: () => void; onDelete?: () => void }) {
  const names = p.result.medicines.map((_, i) => medicineTitle(p, i)).join(', ');
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${names}, scanned ${formatDateTime(p.scannedAt)}`}
        onPress={() => router.push({ pathname: '/prescription/[id]', params: { id: p.id } })} style={({ pressed }) => [styles.main, pressed && { opacity: 0.65 }]}>
        {p.thumbnail ? <Image source={{ uri: p.thumbnail }} style={styles.thumb} contentFit="cover" cachePolicy="none" />
          : <View style={[styles.thumb, styles.blank]}><Icon name="document" color="sage" /></View>}
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" numberOfLines={2}>{names}</AppText>
          <AppText variant="small" color="textOnDarkMuted">{formatDateTime(p.scannedAt)}{p.result.is_demo ? ', sample' : ''}</AppText>
        </View>
      </Pressable>
      {onExport && <IconButton icon="share" label={`Export ${names}`} onPress={onExport} color="textOnDarkMuted" />}
      {onDelete && <IconButton icon="trash" label={`Delete ${names}`} onPress={onDelete} color="textOnDarkMuted" />}
      {!onExport && <Icon name="chevronRight" color="textOnDarkMuted" size={20} />}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.borderOnDark },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  thumb: { width: 48, height: 60, borderRadius: 8, backgroundColor: colors.surface },
  blank: { alignItems: 'center', justifyContent: 'center', marginRight: space.xs - 4 },
});
