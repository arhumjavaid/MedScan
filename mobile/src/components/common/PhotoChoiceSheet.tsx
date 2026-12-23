import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, tint } from '@/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import type { IconName } from './Icon';

export interface SheetAction { label: string; icon: IconName; run: (includePhoto: boolean) => Promise<void> }

/** Save, download and share all ask one thing first: should the original photo go along? */
export function PhotoChoiceSheet({ visible, title, body, photoLabel, hasPhoto, actions, onClose }: {
  visible: boolean; title: string; body: string; photoLabel: string; hasPhoto: boolean; actions: SheetAction[]; onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [includePhoto, setIncludePhoto] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const close = () => { if (!busy) { setIncludePhoto(false); onClose(); } };
  const run = async (a: SheetAction) => {
    setBusy(a.label);
    try { await a.run(hasPhoto && includePhoto); } finally { setBusy(null); setIncludePhoto(false); onClose(); }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" accessibilityRole="button" />
      <View style={[styles.sheet, { paddingBottom: bottom + space.m }]} accessibilityViewIsModal>
        <AppText variant="title" color="textOnLight" accessibilityRole="header">{title}</AppText>
        <AppText color="textOnLightMuted">{body}</AppText>
        {hasPhoto && (
          <View style={styles.row}>
            <AppText variant="bodyStrong" color="textOnLight" style={{ flex: 1 }}>{photoLabel}</AppText>
            <Switch accessibilityLabel={photoLabel} value={includePhoto} onValueChange={setIncludePhoto} disabled={!!busy}
              trackColor={{ true: colors.success, false: colors.borderOnLight }} thumbColor={colors.ivory} ios_backgroundColor={colors.borderOnLight} />
          </View>
        )}
        {actions.map((a, i) => (
          <Button key={a.label} label={a.label} icon={a.icon} surface="light" kind={i === 0 ? 'primary' : 'outline'} loading={busy === a.label} disabled={!!busy} onPress={() => run(a)} />
        ))}
        <Button label="Cancel" kind="quiet" surface="light" onPress={close} disabled={!!busy} />
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: tint('background', 0.6) },
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: space.l, gap: 12, marginTop: -radius.sheet },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.m, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderOnLight },
});
