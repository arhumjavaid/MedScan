import { ActivityIndicator, Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { colors, radius, space, tint } from '@/theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'outline' | 'quiet';
  surface?: 'dark' | 'light';
  size?: 'regular' | 'large';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function Button({ label, onPress, icon, kind = 'primary', surface = 'dark', size = 'regular', disabled, loading, style }: Props) {
  const ink = kind === 'primary' ? 'background' : surface === 'dark' ? 'textOnDark' : 'textOnLight';
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off} onPress={onPress}
      android_ripple={{ color: tint(ink, 0.12) }}
      style={({ pressed }) => [
        styles.base, size === 'large' && styles.large,
        kind === 'primary' && { backgroundColor: colors.sage },
        kind === 'outline' && { borderWidth: 1, borderColor: surface === 'dark' ? colors.borderOnDark : colors.borderOnLight },
        pressed && styles.pressed, disabled && styles.disabled, style,
      ]}>
      {loading ? <ActivityIndicator color={colors[ink]} /> : icon ? <Icon name={icon} color={ink} size={size === 'large' ? 26 : 20} /> : null}
      <AppText variant={size === 'large' ? 'heading' : 'bodyStrong'} color={ink} style={styles.label}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.control, paddingHorizontal: space.m, paddingVertical: space.s, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' },
  large: { minHeight: 68, borderRadius: radius.panel },
  label: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
});
