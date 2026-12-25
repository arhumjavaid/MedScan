import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { IconButton } from '@/components/common/IconButton';
import { FrameGuide } from '@/components/scanner/FrameGuide';
import { pickFromGallery } from '@/features/scanning/pick';
import { setPhoto } from '@/features/scanning/session';
import { colors, space, tint } from '@/theme/tokens';

export default function Scanner() {
  const { top, bottom } = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission, checkPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [torch, setTorch] = useState(false);
  const [broken, setBroken] = useState(false);

  // Unmount the camera while another screen is on top, so it is not left running.
  useFocusEffect(useCallback(() => { setFocused(true); setBusy(false); return () => { setFocused(false); setReady(false); setTorch(false); }; }, []));

  // Coming back from phone settings: notice that the camera was turned on there.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') checkPermission(); });
    return () => listener.remove();
  }, [checkPermission]);

  const upload = async () => {
    try { if (await pickFromGallery()) router.push('/scanner/review'); }
    catch { Alert.alert('Photo did not open', 'Choose a different photo.'); }
  };
  const capture = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.95, exif: false });
      if (!shot) throw new Error('no photo');
      setPhoto({ uri: shot.uri, width: shot.width, height: shot.height });
      router.push('/scanner/review');
    } catch {
      setBusy(false);
      Alert.alert('Photo not taken', 'Hold the phone still and try again.');
    }
  };

  if (!permission) return <View style={styles.fill} />;
  if (!permission.granted || broken) {
    return (
      <View style={styles.fill}>
        <Header icon="close" />
        <View style={styles.blocked}>
          <AppText variant="title">{broken ? 'The camera is not available' : 'Allow camera access'}</AppText>
          <AppText color="textOnDarkMuted" style={{ marginBottom: space.m }}>
            {broken ? 'Another app may be using it, or this device has no camera. You can upload a photo instead.'
              : permission.canAskAgain ? 'MediScan needs the camera to photograph your prescription. You can also upload a photo you already have.'
              : 'Camera access is turned off for MediScan. Turn it on in your phone settings, or upload a photo you already have.'}
          </AppText>
          {broken ? <Button label="Try the camera again" onPress={() => setBroken(false)} />
            : permission.canAskAgain ? <Button label="Allow camera" onPress={requestPermission} />
            : <Button label="Open phone settings" onPress={() => Linking.openSettings()} />}
          <Button label="Upload from gallery" icon="gallery" kind="outline" onPress={upload} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      {focused && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} onCameraReady={() => setReady(true)} onMountError={() => setBroken(true)} />}
      <View style={[styles.bar, { paddingTop: top + space.s }]}>
        <IconButton icon="close" label="Close scanner" onPress={() => router.back()} filled />
        <IconButton icon={torch ? 'flash' : 'flashOff'} label={torch ? 'Turn flashlight off' : 'Turn flashlight on'} selected={torch} onPress={() => setTorch(!torch)} color={torch ? 'champagne' : 'textOnDark'} filled />
      </View>
      <FrameGuide />
      <View style={[styles.controls, { paddingBottom: bottom + space.l }]}>
        <AppText variant="label" center>Fit the whole prescription in the frame.{'\n'}Lay it flat in even light, without shadows.</AppText>
        <View style={styles.buttons}>
          <IconButton icon="gallery" label="Upload from gallery" onPress={upload} />
          <Pressable accessibilityRole="button" accessibilityLabel="Take photo" accessibilityState={{ disabled: !ready || busy }} disabled={!ready || busy} onPress={capture}
            style={({ pressed }) => [styles.shutter, (pressed || !ready) && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator color={colors.background} /> : null}
          </Pressable>
          <View style={{ width: 48 }} />
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.m },
  controls: { backgroundColor: tint('background', 0.86), paddingTop: space.m, gap: space.m },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.l },
  shutter: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.ivory, borderWidth: 5, borderColor: colors.sage, alignItems: 'center', justifyContent: 'center' },
  blocked: { flex: 1, justifyContent: 'center', padding: space.l, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
});
