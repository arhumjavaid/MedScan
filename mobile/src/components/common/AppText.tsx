import { Text, type TextProps } from 'react-native';
import { colors, type, type ColorName, type TextVariant } from '@/theme/tokens';

export function AppText({ variant = 'body', color = 'textOnDark', center, style, ...rest }: TextProps & { variant?: TextVariant; color?: ColorName; center?: boolean }) {
  return <Text {...rest} style={[type[variant], { color: colors[color] }, center && { textAlign: 'center' }, style]} />;
}
