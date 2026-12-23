import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme/tokens';

export function FrameGuide() {
  return (
    <View style={styles.frame} pointerEvents="none">
      <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 18 }]} />
      <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 18 }]} />
      <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 18 }]} />
      <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 18 }]} />
    </View>
  );
}
const styles = StyleSheet.create({ frame: { flex: 1, margin: 24 }, corner: { position: 'absolute', width: 44, height: 44, borderColor: colors.champagne } });
