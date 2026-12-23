/**
 * Expands standard prescription shorthand with a fixed table, so the wording a patient reads
 * is never invented by a model. Anything not in the table is shown exactly as written.
 */
const FREQUENCY: Record<string, string> = {
  od: 'Once daily', qd: 'Once daily', bd: 'Twice daily', bid: 'Twice daily', bds: 'Twice daily',
  tds: 'Three times daily', tid: 'Three times daily', qid: 'Four times daily', qds: 'Four times daily',
  hs: 'At bedtime', nocte: 'At night', mane: 'In the morning', om: 'In the morning', on: 'At night',
  sos: 'When needed', prn: 'When needed', stat: 'Immediately, once', qod: 'Every other day', eod: 'Every other day',
};
const FORM: Record<string, string> = {
  tab: 'Tablet', tabs: 'Tablet', tablet: 'Tablet', cap: 'Capsule', caps: 'Capsule', capsule: 'Capsule',
  syp: 'Syrup', syr: 'Syrup', syrup: 'Syrup', susp: 'Suspension', inj: 'Injection', oint: 'Ointment',
  crm: 'Cream', cream: 'Cream', drops: 'Drops', gtt: 'Drops', inh: 'Inhaler', supp: 'Suppository',
};
const UNIT: Record<string, [string, string]> = {
  tab: ['tablet', 'tablets'], tabs: ['tablet', 'tablets'], t: ['tablet', 'tablets'],
  cap: ['capsule', 'capsules'], caps: ['capsule', 'capsules'], tsf: ['teaspoon', 'teaspoons'], tsp: ['teaspoon', 'teaspoons'],
};

const key = (s: string) => s.toLowerCase().replace(/[.\s]/g, '');
const plural = (n: string, one: string, many: string) => `${n} ${Number(n) === 1 ? one : many}`;

export function expandForm(raw: string): string {
  return FORM[key(raw)] ?? raw;
}

export function expandFrequency(raw: string, form: string | null): { value: string; ambiguous: boolean } {
  const k = key(raw);
  // "OD" also means right eye, so it is not safe to expand for drops, ointments or an unknown form.
  if (k === 'od' && !/^(tablet|capsule|syrup|suspension|injection|inhaler)$/i.test(form ?? '')) {
    return { value: raw, ambiguous: true };
  }
  if (FREQUENCY[k]) return { value: FREQUENCY[k], ambiguous: false };
  const slots = raw.trim().match(/^([0-9½]+)\s*[-+]\s*([0-9½]+)\s*[-+]\s*([0-9½]+)$/);
  if (slots) return { value: `${slots[1]} morning, ${slots[2]} afternoon, ${slots[3]} night`, ambiguous: false };
  const hourly = k.match(/^q(\d{1,2})h$/);
  if (hourly) return { value: `Every ${plural(hourly[1]!, 'hour', 'hours')}`, ambiguous: false };
  return { value: raw, ambiguous: false };
}

export function expandDuration(raw: string): string {
  const s = raw.toLowerCase().replace(/^[x×]\s*/, '').trim();
  const fraction = s.match(/^(\d{1,2})\/(7|52|12)$/);
  if (fraction) {
    const [one, many] = { 7: ['day', 'days'], 52: ['week', 'weeks'], 12: ['month', 'months'] }[fraction[2] as '7' | '52' | '12'] as [string, string];
    return plural(fraction[1]!, one, many);
  }
  const words = s.match(/^(\d{1,3})\s*(d|days?|w|wks?|weeks?|months?)$/);
  if (words) {
    const unit = words[2]![0] === 'd' ? 'day' : words[2]![0] === 'w' ? 'week' : 'month';
    return plural(words[1]!, unit, `${unit}s`);
  }
  return raw;
}

export function expandDosage(raw: string): string {
  const m = raw.trim().match(/^(\d+(?:\.\d+)?)\s*([a-z]+)\.?$/i);
  const unit = m && UNIT[m[2]!.toLowerCase()];
  return m && unit ? plural(m[1]!, unit[0], unit[1]) : raw;
}

export const normaliseStrength = (s: string) =>
  s.toLowerCase().replace(/\s+/g, '').replace(/milligrams?|mgs?\b/g, 'mg').replace(/(\d),(\d{3})/g, '$1$2');
