import { Image } from 'expo-image';
import { Modal, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { IconButton } from '@/components/common/IconButton';
import { colors, space, tint } from '@/theme/tokens';

export function PhotoViewer({ uri, visible, onClose }: { uri: string; visible: boolean; onClose: () => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const scale = useSharedValue(1), x = useSharedValue(0), y = useSharedValue(0);
  const start = useSharedValue({ scale: 1, x: 0, y: 0 });
  const reset = () => { 'worklet'; scale.value = withTiming(1); x.value = withTiming(0); y.value = withTiming(0); };
  const begin = () => { 'worklet'; start.value = { scale: scale.value, x: x.value, y: y.value }; };

  const pinch = Gesture.Pinch().onStart(begin)
    .onUpdate((e) => { scale.value = Math.min(6, Math.max(1, start.value.scale * e.scale)); })
    .onEnd(() => { if (scale.value < 1.05) reset(); });
  const pan = Gesture.Pan().onStart(begin)
    .onUpdate((e) => { if (scale.value > 1) { x.value = start.value.x + e.translationX; y.value = start.value.y + e.translationY; } });
  const doubleTap = Gesture.Tap().numberOfTaps(2).onEnd(() => { if (scale.value > 1) reset(); else scale.value = withTiming(2.5); });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.fill}>
        <GestureDetector gesture={Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan))}>
          <Animated.View style={[StyleSheet.absoluteFill, style]}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="none" accessibilityLabel="Original prescription photo" />
          </Animated.View>
        </GestureDetector>
        <View style={[styles.close, { top: top + space.s }]}><IconButton icon="close" label="Close photo" onPress={onClose} filled /></View>
        <View style={[styles.hint, { paddingBottom: bottom + space.m }]} pointerEvents="none">
          <AppText variant="label" center style={styles.hintText}>Pinch or double-tap to zoom</AppText>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background }, close: { position: 'absolute', left: space.s },
  hint: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  hintText: { backgroundColor: tint('background', 0.82), paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, overflow: 'hidden' },
});
