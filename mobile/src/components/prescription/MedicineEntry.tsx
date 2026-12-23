import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/common/AppText';
import { Icon } from '@/components/common/Icon';
import { displayField, FIELD_LABELS } from '@/features/prescriptions/model';
import { colors, radius, space, tint } from '@/theme/tokens';
import type { EditableField, Prescription } from '@/types';

function Corrected() {
  return <View style={[styles.tag, { backgroundColor: tint('info', 0.2) }]}><AppText variant="small" color="textOnLight">Corrected by you</AppText></View>;
}

function Row({ p, index, field, detailed }: { p: Prescription; index: number; field: EditableField; detailed: boolean }) {
  const f = displayField(p, index, field);
  const written = f.asWritten && f.asWritten !== f.text ? f.asWritten : null;
  return (
    <View style={styles.row} accessible>
      <AppText variant="label" color="textOnLightMuted" style={styles.rowLabel}>{FIELD_LABELS[field]}</AppText>
      <View style={styles.rowValue}>
        {f.state === 'unclear' ? (
          <View style={styles.inline}>
            <Icon name="unclear" size={18} color="warning" />
            <AppText variant="bodyStrong" color="textOnLight" style={{ flex: 1 }}>{f.asWritten ? `Unclear, looks like “${f.asWritten}”` : 'Unclear'}</AppText>
          </View>
        ) : f.text ? (
          <AppText variant="bodyStrong" color="textOnLight">{f.text}</AppText>
        ) : (
          <AppText color="textOnLightMuted">{f.state === 'not_applicable' ? 'Does not apply' : 'Not written'}</AppText>
        )}
        {f.state === 'corrected' && <View style={styles.inline}><Corrected /></View>}
        {f.state === 'corrected' && <AppText variant="small" color="textOnLightMuted">Scan read: {f.asWritten ?? 'nothing'}</AppText>}
        {detailed && f.state === 'recognized' && written && <AppText variant="small" color="textOnLightMuted">Written as {written}</AppText>}
      </View>
    </View>
  );
}

function Detail({ label, children }: { label: string; children: string }) {
  return (
    <View style={styles.row} accessible>
      <AppText variant="label" color="textOnLightMuted" style={styles.rowLabel}>{label}</AppText>
      <AppText color="textOnLight" style={styles.rowValue}>{children}</AppText>
    </View>
  );
}

export function MedicineEntry({ p, index }: { p: Prescription; index: number }) {
  const [open, setOpen] = useState(false);
  const m = p.result.medicines[index]!;
  const name = displayField(p, index, 'written_name');
  const renamed = name.state === 'corrected';
  const form = m.dosage_form;
  const matchText = renamed ? 'Not checked against the medicine list since you changed the name'
    : m.match.status === 'exact' ? `${m.match.matched_brand ?? m.match.generic_name} is in the medicine list${m.match.is_demo ? ' (sample record)' : ''}`
    : m.match.status === 'possible' ? 'No exact match in the medicine list' : 'Not found in the medicine list';

  return (
    <View style={styles.entry}>
      <View style={styles.nameRow}>
        {name.state === 'unclear' && <Icon name="unclear" size={22} color="warning" />}
        <AppText variant="medicine" color="textOnLight" style={{ flexShrink: 1 }} accessibilityRole="header">
          {name.text ?? (name.asWritten ? `“${name.asWritten}”` : 'Name not readable')}
        </AppText>
      </View>
      {name.state === 'unclear' && <AppText variant="label" color="textOnLightMuted">The name could not be read clearly</AppText>}
      {renamed && <View style={styles.inline}><Corrected /></View>}
      {renamed && <AppText variant="small" color="textOnLightMuted">Scan read: {name.asWritten ?? 'nothing'}</AppText>}
      {m.match.generic_name && !renamed && <AppText variant="label" color="textOnLightMuted">Possible generic name: {m.match.generic_name}</AppText>}

      <View style={styles.rows}>
        {(['strength', 'dosage', 'frequency', 'duration'] as const).map((f) => <Row key={f} p={p} index={index} field={f} detailed={open} />)}
        {displayField(p, index, 'notes').text && <Row p={p} index={index} field="notes" detailed={open} />}
      </View>

      {m.requires_review && (
        <View style={styles.review}>
          <AppText variant="label" color="textOnLight">Check with a pharmacist</AppText>
          {m.review_reasons.map((r) => <AppText key={r} variant="label" color="textOnLight" style={styles.reason}>{r}</AppText>)}
        </View>
      )}

      {open && (
        <View style={styles.rows}>
          <Detail label="Form">{form.value ?? (form.status === 'unclear' ? `Unclear${form.as_written ? `, looks like “${form.as_written}”` : ''}` : 'Not written')}</Detail>
          <Detail label="Medicine list">{matchText}</Detail>
          {!renamed && m.match.candidates.length > 0 && (
            <Detail label="Similar names">{m.match.candidates.map((c) => (c.generic_name ? `${c.brand_name} (${c.generic_name})` : c.brand_name)).join('\n')}</Detail>
          )}
          {!renamed && m.match.known_strengths.length > 0 && <Detail label="Listed strengths">{m.match.known_strengths.join(', ')}</Detail>}
        </View>
      )}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.6 }]}>
        <AppText variant="label" color="textOnLight">{open ? 'Show less' : 'Show details'}</AppText>
        <View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="chevronDown" size={18} color="textOnLight" /></View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { paddingTop: space.l, paddingBottom: space.s, borderTopWidth: 1, borderColor: colors.borderOnLight, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rows: { marginTop: space.s, gap: 10 },
  row: { flexDirection: 'row', gap: space.m },
  rowLabel: { width: 104, lineHeight: 24 }, rowValue: { flex: 1 },
  tag: { borderRadius: 8, paddingHorizontal: space.s, paddingVertical: 1, marginVertical: 3 },
  review: { marginTop: 12, padding: 14, borderRadius: radius.control, backgroundColor: tint('warning', 0.13), borderWidth: StyleSheet.hairlineWidth, borderColor: tint('warning', 0.45), gap: 4 },
  reason: { fontFamily: 'Inter_400Regular' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, alignSelf: 'flex-start', paddingRight: space.m },
});
