import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme/tokens';

/** The two quiet hill shapes from the approved Deep Forest Serenity board. */
export function Backdrop() {
  const { width, height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 390 844" preserveAspectRatio="none">
        <Path d="M250 0C262 92 330 118 390 176V0Z" fill={colors.backgroundRaised} opacity={0.55} />
        <Path d="M0 742C96 726 148 668 204 604C262 538 316 512 390 506V844H0Z" fill={colors.backgroundRaised} opacity={0.6} />
      </Svg>
    </View>
  );
}
