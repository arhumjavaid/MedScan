import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, type LayoutRectangle, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Notice } from '@/components/common/Notice';
import { CropOverlay, FULL_BOX, type CropBox } from '@/components/scanner/CropOverlay';
import { isDemoMode } from '@/config';
import { checkQuality, cropPhoto, rotatePhoto, type QualityIssue } from '@/features/scanning/image';
import { setPhoto, usePhoto } from '@/features/scanning/session';
import { colors, space } from '@/theme/tokens';
import type { Photo } from '@/types';

const ISSUES: Record<QualityIssue, string> = {
  small: 'This photo is small, so the handwriting may be hard to read. Move closer and take it again if you can.',
  blurry: 'This photo looks blurred, dark or mostly blank. Take it again in better light if you can.',
};

export default function Review() {
  const photo = usePhoto();
  const { bottom } = useSafeAreaInsets();
  const [area, setArea] = useState<LayoutRectangle | null>(null);
  const [cropping, setCropping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<{ uri: string; issue: QualityIssue | null } | null>(null);
  const box = useSharedValue<CropBox>(FULL_BOX);

  useEffect(() => {
    if (!photo) return;
    let current = true;
    const finish = (issue: QualityIssue | null) => { if (current) setChecked({ uri: photo.uri, issue }); };
    checkQuality(photo).then(finish, () => finish(null));
    // The check only advises, so a slow phone must not hold up Continue. A late warning still shows.
    const timer = setTimeout(() => finish(null), 2000);
    return () => { current = false; clearTimeout(timer); };
  }, [photo]);

  if (!photo) return <Redirect href="/" />;
  const checking = checked?.uri !== photo.uri;
  const issue = checking ? null : checked!.issue;
  const scale = area ? Math.min(area.width / photo.width, area.height / photo.height) : 0;
  const shown = { width: photo.width * scale, height: photo.height * scale };

  const apply = async (edit: (p: Photo) => Promise<Photo>) => {
    setBusy(true);
    try { const next = await edit(photo); setPhoto(next); setCropping(false); }
    catch { Alert.alert('Photo not changed', 'Try again, or take a new photo.'); }
    finally { setBusy(false); }
  };
  const applyCrop = () => apply((p) => {
    const b = box.value;
    const originX = Math.round(b.l * p.width), originY = Math.round(b.t * p.height);
    return cropPhoto(p, { originX, originY, width: Math.min(Math.round((b.r - b.l) * p.width), p.width - originX), height: Math.min(Math.round((b.b - b.t) * p.height), p.height - originY) });
  });

  return (
    <View style={{ flex: 1 }}>
      <Header title={cropping ? 'Crop photo' : 'Check your photo'} onBack={cropping ? () => setCropping(false) : undefined} />
      <View style={styles.stage} onLayout={(e) => setArea(e.nativeEvent.layout)}>
        {scale > 0 && (
          <View style={shown}>
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="fill" cachePolicy="none" accessibilityLabel="Your prescription photo" />
            {cropping && <CropOverlay box={box} width={shown.width} height={shown.height} />}
          </View>
        )}
      </View>
      <View style={[styles.panel, { paddingBottom: bottom + space.m }]}>
        {cropping ? (
          <>
            <AppText variant="label" color="textOnDarkMuted" center>Drag the corners to fit the prescription</AppText>
            <Button label="Apply crop" icon="check" onPress={applyCrop} loading={busy} />
          </>
        ) : (
          <>
            {issue ? <Notice surface="dark">{ISSUES[issue]}</Notice>
              : <AppText variant="label" color="textOnDarkMuted" center>{isDemoMode ? 'Demo mode: this photo stays on your phone and is not read.' : 'Can you read every line? The photo is deleted from our service after reading.'}</AppText>}
            <View style={styles.tools}>
              <Button label="Retake" icon="scan" kind="outline" onPress={() => router.dismissTo('/scanner')} disabled={busy} style={styles.tool} />
              <Button label="Rotate" icon="rotate" kind="outline" onPress={() => apply(rotatePhoto)} disabled={busy} style={styles.tool} />
              <Button label="Crop" icon="crop" kind="outline" onPress={() => { box.value = FULL_BOX; setCropping(true); }} disabled={busy} style={styles.tool} />
            </View>
            <Button label={issue ? 'Continue anyway' : 'Continue'} loading={busy || checking} onPress={() => router.replace('/scanner/processing')} />
          </>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  stage: { flex: 1, margin: space.m, alignItems: 'center', justifyContent: 'center' },
  panel: { padding: space.m, gap: 12, borderTopWidth: 1, borderColor: colors.borderOnDark, backgroundColor: colors.backgroundRaised },
  tools: { flexDirection: 'row', gap: space.s }, tool: { flex: 1, flexDirection: 'column', gap: 2, paddingHorizontal: 4 },
});
