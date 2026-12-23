import { Pressable, StyleSheet } from 'react-native';
import { tint, type ColorName } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';

export function IconButton({ icon, label, onPress, color = 'textOnDark', filled, selected, disabled }: {
  icon: IconName; label: string; onPress: () => void; color?: ColorName; filled?: boolean; selected?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.base, filled && { backgroundColor: tint('background', 0.72) }, (pressed || disabled) && { opacity: 0.5 }]}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}
const styles = StyleSheet.create({ base: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' } });
