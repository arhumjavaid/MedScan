import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Notice } from '@/components/common/Notice';
import { applyEdits, EDITABLE_FIELDS, FIELD_LABELS, medicineTitle, originalText } from '@/features/prescriptions/model';
import { updateEdits, usePrescription } from '@/features/prescriptions/store';
import { colors, radius, space, tint, type } from '@/theme/tokens';
import type { EditableField, Edits, Prescription } from '@/types';

function Field({ p, index, field, value, onChange }: { p: Prescription; index: number; field: EditableField; value: string; onChange: (v: string) => void }) {
  const [focused, setFocused] = useState(false);
  const original = originalText(p, index, field);
  const m = p.result.medicines[index]!;
  const written = field === 'notes' ? m.notes : m[field].as_written;
  const status = field === 'notes' ? null : m[field].status;
  const changed = value.trim() !== '' && value.trim() !== (original ?? '');
  const scan = status === 'unclear' ? `Scan was unsure${written ? `: “${written}”` : ''}` : original ? `Scan read: ${original}${written && written !== original ? ` (written as ${written})` : ''}` : 'Scan found nothing written';
  return (
    <View style={{ gap: 4 }}>
      <AppText variant="label" color="textOnLight">{FIELD_LABELS[field]}</AppText>
      <TextInput
        accessibilityLabel={`${FIELD_LABELS[field]}, medicine ${index + 1}`} accessibilityHint={scan} value={value} onChangeText={onChange}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} multiline={field === 'notes'} maxLength={field === 'notes' ? 400 : 120}
        autoCorrect={false} autoCapitalize={field === 'written_name' ? 'words' : 'none'} selectionColor={colors.success} style={[styles.input, focused && { borderColor: colors.success }]}
      />
      <AppText variant="small" color="textOnLightMuted">{changed ? `Changed by you. ${scan}` : scan}</AppText>
    </View>
  );
}

export default function EditResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePrescription(id);
  const { bottom } = useSafeAreaInsets();
  const [draft, setDraft] = useState<Edits>(() => Object.fromEntries((p?.result.medicines ?? []).map((_, i) =>
    [i, Object.fromEntries(EDITABLE_FIELDS.map((f) => [f, p!.edits[i]?.[f] ?? originalText(p!, i, f) ?? '']))])));
  const [saving, setSaving] = useState(false);
  const dirty = !!p && JSON.stringify(applyEdits(p, draft)) !== JSON.stringify(applyEdits(p, p.edits));
  const back = () => {
    if (!dirty) return router.back();
    Alert.alert('Discard your changes?', undefined, [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => router.back() }]);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });
  const save = async () => {
    setSaving(true);
    try { await updateEdits(id, draft); router.back(); }
    catch { setSaving(false); Alert.alert('Changes not saved', 'Free up some storage on this phone, then try again.'); }
  };

  if (!p) return <View style={{ flex: 1 }}><Header /></View>;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      <Header title="Edit result" icon="close" onBack={back} />
      <ScrollView style={styles.sheet} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={false}>
        <Notice tone="info" icon="info">Your changes are marked as corrections. The original reading is always kept. Clear a field to go back to it.</Notice>
        {p.result.medicines.map((_, i) => (
          <View key={i} style={styles.group}>
            <AppText variant="heading" color="textOnLight" accessibilityRole="header">{medicineTitle(p, i)}</AppText>
            {EDITABLE_FIELDS.map((f) => (
              <Field key={f} p={p} index={i} field={f} value={draft[i]?.[f] ?? ''} onChange={(v) => setDraft((d) => ({ ...d, [i]: { ...d[i], [f]: v } }))} />
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(bottom, space.m) }]}>
        <Button label="Save changes" onPress={save} disabled={!dirty} loading={saving} surface="light" />
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  content: { padding: space.l, gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center' },
  group: { gap: space.m, borderTopWidth: 1, borderColor: colors.borderOnLight, paddingTop: space.l },
  input: { ...type.body, lineHeight: undefined, color: colors.textOnLight, borderWidth: 1, borderColor: tint('textOnLightMuted', 0.8), borderRadius: radius.control, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50 },
  footer: { backgroundColor: colors.ivory, borderTopWidth: 1, borderColor: colors.borderOnLight, padding: space.m },
});
