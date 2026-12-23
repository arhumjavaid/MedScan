import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ColorName } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export function Header({ title, onBack = () => router.back(), icon = 'back', color = 'textOnDark' }: { title?: string; onBack?: () => void; icon?: 'back' | 'close'; color?: ColorName }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.row, { paddingTop: top + 4 }]}>
      <IconButton icon={icon} label={icon === 'back' ? 'Go back' : 'Close'} onPress={onBack} color={color} />
      {title && (
        <>
          <AppText variant="heading" color={color} style={styles.title} accessibilityRole="header" numberOfLines={1}>{title}</AppText>
          <View style={styles.side} />
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 4 },
  title: { flex: 1, textAlign: 'center' }, side: { width: 48 },
});
