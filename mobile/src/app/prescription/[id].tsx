import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Header } from '@/components/common/Header';
import { Icon, type IconName } from '@/components/common/Icon';
import { Notice } from '@/components/common/Notice';
import { PhotoChoiceSheet } from '@/components/common/PhotoChoiceSheet';
import { ExportSheet, type ExportMode } from '@/components/prescription/ExportSheet';
import { MedicineEntry } from '@/components/prescription/MedicineEntry';
import { PhotoViewer } from '@/components/prescription/PhotoViewer';
import { hasEdits } from '@/features/prescriptions/model';
import { closePhoto, deletePrescription, discardUnsaved, openPhoto, savePrescription, usePrescription } from '@/features/prescriptions/store';
import { colors, radius, space, tint } from '@/theme/tokens';
import { formatDateTime } from '@/utils/format';

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.55 }]}>
      <Icon name={icon} color="textOnLight" />
      <AppText variant="label" color="textOnLight" numberOfLines={1}>{label}</AppText>
    </Pressable>
  );
}

export default function Result() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const p = usePrescription(id);
  const { bottom } = useSafeAreaInsets();
  const [viewing, setViewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<ExportMode | null>(null);

  useEffect(() => { openPhoto(id).catch(() => {}); return () => closePhoto(id); }, [id]);

  const saved = p?.saved ?? true;
  const canPop = saved && !fresh; // right after a scan, the screen underneath is the camera
  const leave = useCallback(() => {
    const go = () => { if (canPop && router.canGoBack()) router.back(); else router.dismissTo('/'); };
    if (saved) return go();
    Alert.alert('Leave without saving?', 'This result and its photo will be deleted.', [
      { text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => { go(); discardUnsaved(id); } },
    ]);
  }, [id, saved, canPop]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!router.canGoBack() || !canPop) { leave(); return true; } return false; });
    return () => sub.remove();
  }, [leave, canPop]);

  if (!p) return <View style={{ flex: 1 }}><Header onBack={() => router.dismissTo('/')} /></View>;
  const r = p.result;
  const date = r.prescription_date;
  const removeSaved = () => Alert.alert('Remove from history?', 'This scan will be deleted from this phone. This cannot be undone.', [
    { text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => { router.dismissTo('/'); deletePrescription(id); } },
  ]);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ gestureEnabled: canPop }} />
      <Header onBack={leave} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        {p.photoUri && (
          <Pressable accessibilityRole="button" accessibilityLabel="Compare with the original photo" onPress={() => setViewing(true)} style={styles.photo}>
            <Image source={{ uri: p.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="none" />
            <View style={styles.compare}><Icon name="expand" size={17} /><AppText variant="label">Compare with photo</AppText></View>
          </Pressable>
        )}
        <View style={styles.sheet}>
          <View style={styles.column}>
            <AppText variant="title" color="textOnLight" accessibilityRole="header">Prescription result</AppText>
            <AppText variant="label" color="textOnLightMuted">
              {date.value ? `Dated ${date.value}` : date.status === 'unclear' ? `Date unclear${date.as_written ? `, looks like “${date.as_written}”` : ''}` : 'No date written'}
              {`\nScanned ${formatDateTime(p.scannedAt)}`}
            </AppText>
            <View style={styles.notices}>
              {r.is_demo && <Notice tone="info" icon="info">Sample result. These medicines are invented and were not read from your photo.</Notice>}
              {r.warnings.map((w) => <Notice key={w}>{w}</Notice>)}
              {hasEdits(p) && <Notice tone="info" icon="edit">Includes your corrections. The prescribing doctor has not verified them.</Notice>}
            </View>
            {r.medicines.map((_, i) => <MedicineEntry key={i} p={p} index={i} />)}
            {r.general_instructions && (
              <View style={styles.general}>
                <AppText variant="heading" color="textOnLight">General instructions</AppText>
                <AppText color="textOnLight">{r.general_instructions}</AppText>
              </View>
            )}
            <AppText variant="small" color="textOnLightMuted" style={styles.disclaimer}>
              This is an AI-assisted transcription, not a prescription. Handwriting can be misread, so confirm every medicine with a pharmacist or the prescribing doctor.
            </AppText>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: Math.max(bottom, space.s) }]}>
        <Action icon="edit" label="Edit" onPress={() => router.push({ pathname: '/prescription/edit/[id]', params: { id } })} />
        <Action icon="download" label="Download" onPress={() => setExporting('download')} />
        <Action icon="share" label="Share" onPress={() => setExporting('share')} />
        <Action icon={p.saved ? 'saved' : 'save'} label={p.saved ? 'Saved' : 'Save'} onPress={p.saved ? removeSaved : () => setSaving(true)} />
      </View>

      {p.photoUri && <PhotoViewer uri={p.photoUri} visible={viewing} onClose={() => setViewing(false)} />}
      <ExportSheet prescription={p} mode={exporting} onClose={() => setExporting(null)} />
      <PhotoChoiceSheet
        visible={saving} onClose={() => setSaving(false)} hasPhoto={!!p.photoUri}
        title="Save to this phone" body="The result is encrypted and kept in History on this phone only." photoLabel="Keep the prescription photo too"
        actions={[{ label: 'Save', icon: 'save', run: (photo) => savePrescription(id, photo).catch(() => Alert.alert('Not saved', 'Free up some storage on this phone, then try again.')) }]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  photo: { height: 210, marginBottom: -radius.sheet },
  compare: { position: 'absolute', right: space.m, bottom: radius.sheet + 14, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: tint('background', 0.82), paddingHorizontal: 14, paddingVertical: 9, borderRadius: 22 },
  sheet: { flexGrow: 1, backgroundColor: colors.ivory, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: space.l },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 4 },
  notices: { gap: space.s, marginVertical: space.m },
  general: { borderTopWidth: 1, borderColor: colors.borderOnLight, paddingVertical: space.l, gap: 4 },
  disclaimer: { borderTopWidth: 1, borderColor: colors.borderOnLight, paddingTop: space.m },
  actions: { flexDirection: 'row', backgroundColor: colors.ivory, borderTopWidth: 1, borderColor: colors.borderOnLight, paddingTop: space.s, paddingHorizontal: space.s },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 56 },
});
