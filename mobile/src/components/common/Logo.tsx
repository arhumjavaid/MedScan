import Svg, { Path } from 'react-native-svg';
import { LOGO_CROSS, LOGO_LEAF, LOGO_VIEWBOX } from '@/constants/logo';
import { colors } from '@/theme/tokens';

export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={LOGO_VIEWBOX} accessible={false}>
      <Path d={LOGO_CROSS} fill={colors.sage} />
      <Path d={LOGO_LEAF} fill={colors.champagne} />
    </Svg>
  );
}
