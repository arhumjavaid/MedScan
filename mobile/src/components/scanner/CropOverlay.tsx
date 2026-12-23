import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { colors, tint } from '@/theme/tokens';

/** Edges of the crop as fractions of the photo, 0 to 1. */
export interface CropBox { l: number; t: number; r: number; b: number }
export const FULL_BOX: CropBox = { l: 0.04, t: 0.04, r: 0.96, b: 0.96 };
const MIN = 0.15;
const clamp = (v: number, lo: number, hi: number) => { 'worklet'; return Math.min(hi, Math.max(lo, v)); };

function Handle({ box, width, height, right, bottom }: { box: SharedValue<CropBox>; width: number; height: number; right: boolean; bottom: boolean }) {
  const pan = Gesture.Pan().hitSlop(8).onChange((e) => {
    const b = { ...box.value };
    if (right) b.r = clamp(b.r + e.changeX / width, b.l + MIN, 1); else b.l = clamp(b.l + e.changeX / width, 0, b.r - MIN);
    if (bottom) b.b = clamp(b.b + e.changeY / height, b.t + MIN, 1); else b.t = clamp(b.t + e.changeY / height, 0, b.b - MIN);
    box.value = b;
  });
  const style = useAnimatedStyle(() => ({ left: (right ? box.value.r : box.value.l) * width - 24, top: (bottom ? box.value.b : box.value.t) * height - 24 }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.touch, style]} accessibilityLabel={`${bottom ? 'Bottom' : 'Top'} ${right ? 'right' : 'left'} crop corner`}><View style={styles.dot} /></Animated.View>
    </GestureDetector>
  );
}

export function CropOverlay({ box, width, height }: { box: SharedValue<CropBox>; width: number; height: number }) {
  const frame = useAnimatedStyle(() => ({ left: box.value.l * width, top: box.value.t * height, width: (box.value.r - box.value.l) * width, height: (box.value.b - box.value.t) * height }));
  const top = useAnimatedStyle(() => ({ left: 0, right: 0, top: 0, height: box.value.t * height }));
  const bottom = useAnimatedStyle(() => ({ left: 0, right: 0, bottom: 0, height: (1 - box.value.b) * height }));
  const left = useAnimatedStyle(() => ({ left: 0, top: box.value.t * height, width: box.value.l * width, height: (box.value.b - box.value.t) * height }));
  const right = useAnimatedStyle(() => ({ right: 0, top: box.value.t * height, width: (1 - box.value.r) * width, height: (box.value.b - box.value.t) * height }));
  return (
    <View style={StyleSheet.absoluteFill}>
      {[top, bottom, left, right].map((s, i) => <Animated.View key={i} style={[styles.shade, s]} pointerEvents="none" />)}
      <Animated.View style={[styles.frame, frame]} pointerEvents="none" />
      {[[false, false], [true, false], [false, true], [true, true]].map(([r, b]) => <Handle key={`${r}${b}`} box={box} width={width} height={height} right={r!} bottom={b!} />)}
    </View>
  );
}
const styles = StyleSheet.create({
  shade: { position: 'absolute', backgroundColor: tint('background', 0.65) },
  frame: { position: 'absolute', borderWidth: 1.5, borderColor: colors.champagne },
  touch: { position: 'absolute', width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.champagne, borderWidth: 2, borderColor: colors.background },
});
