import { StyleSheet, View } from 'react-native';
import { colors, radius, space, tint, type ColorName } from '@/theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export function Notice({ children, tone = 'warning', icon = 'warning', surface = 'light' }: {
  children: string; tone?: Extract<ColorName, 'warning' | 'error' | 'info' | 'success'>; icon?: IconName; surface?: 'dark' | 'light';
}) {
  return (
    <View style={[styles.box, { backgroundColor: tint(tone, surface === 'dark' ? 0.22 : 0.13), borderColor: tint(tone, 0.4) }]}>
      <Icon name={icon} size={19} color={surface === 'dark' ? 'champagne' : tone} />
      <AppText variant="label" color={surface === 'dark' ? 'textOnDark' : 'textOnLight'} style={styles.text}>{children}</AppText>
    </View>
  );
}
const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth, backgroundColor: colors.ivory },
  text: { flex: 1, marginRight: space.xs },
});
