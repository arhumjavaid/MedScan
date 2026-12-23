import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { addResult } from '@/features/prescriptions/store';
import { recognize, STAGES, type Stage } from '@/features/recognition/recognize';
import { getPhoto, setPhoto, usePhoto } from '@/features/scanning/session';
import { ScanError } from '@/services/api/client';
import { colors, radius, space } from '@/theme/tokens';

const LABELS: Record<Stage, string> = {
  preparing: 'Preparing image', uploading: 'Uploading', reading: 'Reading handwriting', matching: 'Matching medicines', finishing: 'Preparing results',
};
interface Failure { title: string; message: string; canRetry: boolean }

function Sweep({ height }: { height: number }) {
  const still = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => { if (!still) y.value = withRepeat(withTiming(1, { duration: 2200 }), -1, true); }, [still, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] }));
  return still ? null : <Animated.View style={[styles.sweep, style]} />;
}

export default function Processing() {
  const photo = usePhoto();
  const { top, bottom } = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<Stage>('preparing');
  const [slow, setSlow] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    const source = getPhoto();
    if (!source) return;
    const c = new AbortController();
    const timer = setTimeout(() => setSlow(true), 12_000);
    recognize(source, (s) => { if (!c.signal.aborted) setStage(s); }, c.signal).then(({ result, photo: prepared }) => {
      if (c.signal.aborted) return;
      if (result.status === 'not_a_prescription') return setFailure({ title: 'No prescription found', message: 'This photo does not look like a prescription. Take a photo of the whole page.', canRetry: false });
      if (result.status === 'unreadable') return setFailure({ title: 'The handwriting could not be read', message: 'Take a closer photo in brighter, even light. If it still does not work, ask a pharmacist to read it with you.', canRetry: false });
      const id = addResult(result, prepared);
      router.replace({ pathname: '/prescription/[id]', params: { id, fresh: '1' } });
      setPhoto(null);
    }).catch((e: unknown) => {
      if (c.signal.aborted) return;
      setFailure({ title: 'The scan did not finish', message: e instanceof ScanError ? e.message : 'Something went wrong. Try again.', canRetry: true });
    }).finally(() => clearTimeout(timer));
    return () => { c.abort(); clearTimeout(timer); };
  }, [attempt]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { router.replace('/scanner/review'); return true; });
    return () => sub.remove();
  }, []);

  const [hadPhoto] = useState(() => photo !== null);
  if (!hadPhoto) return <Redirect href="/" />;
  const current = STAGES.indexOf(stage);

  return (
    <View style={[styles.page, { paddingTop: top + space.l, paddingBottom: bottom + space.m }]}>
      <View style={styles.preview}>
        {photo && <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="none" accessible={false} />}
        {!failure && <Sweep height={218} />}
      </View>
      {failure ? (
        <View style={styles.body} accessibilityLiveRegion="polite">
          <AppText variant="title" accessibilityRole="header">{failure.title}</AppText>
          <AppText color="textOnDarkMuted">{failure.message}</AppText>
          <View style={{ flex: 1 }} />
          {failure.canRetry && <Button label="Try again" onPress={() => { setFailure(null); setSlow(false); setStage('preparing'); setAttempt(attempt + 1); }} />}
          <Button label="Take a new photo" icon="scan" kind={failure.canRetry ? 'outline' : 'primary'} onPress={() => router.dismissTo('/scanner')} />
          <Button label="Back to home" kind="quiet" onPress={() => router.dismissTo('/')} />
        </View>
      ) : (
        <View style={styles.body}>
          <AppText variant="title" accessibilityRole="header">Reading your prescription</AppText>
          <View style={styles.steps} accessible accessibilityLiveRegion="polite" accessibilityLabel={LABELS[stage]}>
            {STAGES.map((s, i) => (
              <View key={s} style={styles.step}>
                <View style={styles.mark}>
                  {i < current ? <Icon name="check" size={18} color="sage" /> : i === current ? <ActivityIndicator size="small" color={colors.champagne} /> : <View style={styles.dot} />}
                </View>
                <AppText variant={i === current ? 'bodyStrong' : 'body'} color={i === current ? 'textOnDark' : 'textOnDarkMuted'}>{LABELS[s]}</AppText>
              </View>
            ))}
          </View>
          {slow && <AppText variant="label" color="textOnDarkMuted">This is taking longer than usual. Difficult handwriting can need more time.</AppText>}
          <View style={{ flex: 1 }} />
          <Button label="Cancel" kind="outline" onPress={() => router.replace('/scanner/review')} />
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.l, gap: space.l, width: '100%', maxWidth: 560, alignSelf: 'center' },
  preview: { height: 220, borderRadius: radius.panel, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderOnDark, backgroundColor: colors.backgroundRaised },
  sweep: { position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: colors.champagne },
  body: { flex: 1, gap: 12 }, steps: { gap: 14, marginTop: space.s },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 }, mark: { width: 24, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderOnDark },
});
