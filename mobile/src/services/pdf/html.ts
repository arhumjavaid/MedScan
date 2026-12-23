import { PDF_DISCLAIMER } from '@/config';
import { LOGO_CROSS, LOGO_LEAF, LOGO_VIEWBOX } from '@/constants/logo';
import { displayField, FIELD_LABELS, hasEdits } from '@/features/prescriptions/model';
import { colors, tint } from '@/theme/tokens';
import type { EditableField, Prescription } from '@/types';
import { formatDateTime } from '@/utils/format';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ROWS: EditableField[] = ['strength', 'dosage', 'frequency', 'duration', 'notes'];

function cell(p: Prescription, i: number, field: EditableField): string {
  const f = displayField(p, i, field);
  if (f.state === 'corrected') {
    return `${esc(f.text!)} <span class="tag edited">Corrected by user</span><div class="was">Scan read: ${f.asWritten ? esc(f.asWritten) : 'nothing'}</div>`;
  }
  if (f.state === 'unclear') return `<span class="tag unclear">Unclear</span>${f.asWritten ? ` Partly read as “${esc(f.asWritten)}”` : ''}`;
  if (f.state === 'not_applicable') return '<span class="muted">Does not apply</span>';
  if (!f.text) return '<span class="muted">Not written on the prescription</span>';
  return `${esc(f.text)}${f.asWritten && f.asWritten !== f.text ? `<div class="was">Written as ${esc(f.asWritten)}</div>` : ''}`;
}

export function buildPdfHtml(p: Prescription, photoDataUri: string | null): string {
  const r = p.result;
  const medicines = r.medicines.map((m, i) => {
    const rows = ROWS.filter((f) => f !== 'notes' || displayField(p, i, f).text)
      .map((f) => `<tr><th>${FIELD_LABELS[f]}</th><td>${cell(p, i, f)}</td></tr>`).join('');
    return `<section><h2>${cell(p, i, 'written_name')}</h2>
      ${m.match.generic_name && p.edits[i]?.written_name === undefined ? `<p class="muted">Generic name in the medicine list: ${esc(m.match.generic_name)}</p>` : ''}
      <table>${rows}</table>
      ${m.review_reasons.length ? `<div class="check"><b>Check with a pharmacist</b><br>${m.review_reasons.map(esc).join('<br>')}</div>` : ''}</section>`;
  }).join('');
  const date = r.prescription_date;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 44px; } * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font: 13px/1.5 -apple-system, Roboto, sans-serif; color: ${colors.textOnLight}; margin: 0; }
    header { background: ${colors.background}; color: ${colors.textOnDark}; padding: 22px 26px; border-radius: 14px; display: flex; align-items: center; }
    header svg { width: 46px; height: 46px; margin-right: 16px; } h1 { font: 600 23px/1.2 Georgia, serif; margin: 0; }
    header p { margin: 3px 0 0; color: ${colors.textOnDarkMuted}; }
    .meta { margin: 18px 2px 4px; } .muted, .was { color: ${colors.textOnLightMuted}; } .was { font-size: 11px; }
    section { border-top: 1px solid ${colors.borderOnLight}; padding: 16px 2px; page-break-inside: avoid; }
    h2 { font-size: 17px; margin: 0 0 4px; } section p { margin: 0 0 6px; } table { width: 100%; border-collapse: collapse; }
    th { text-align: left; width: 130px; font-weight: 500; color: ${colors.textOnLightMuted}; vertical-align: top; padding: 4px 0; } td { padding: 4px 0; }
    .tag { font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 8px; } .unclear { background: ${tint('warning', 0.2)}; } .edited { background: ${tint('info', 0.22)}; }
    .check { background: ${tint('warning', 0.12)}; border-radius: 10px; padding: 9px 13px; margin-top: 8px; font-size: 12px; }
    .demo { background: ${tint('error', 0.14)}; border-radius: 10px; padding: 11px 14px; margin-top: 14px; font-weight: 600; }
    .disclaimer { border: 1px solid ${colors.champagne}; border-radius: 10px; padding: 13px 16px; margin-top: 12px; page-break-inside: avoid; }
    figure { margin: 18px 0 0; page-break-inside: avoid; } figure img { max-width: 320px; max-height: 380px; border-radius: 8px; border: 1px solid ${colors.borderOnLight}; }
  </style></head><body>
    <header><svg viewBox="${LOGO_VIEWBOX}"><path fill="${colors.sage}" d="${LOGO_CROSS}"/><path fill="${colors.champagne}" d="${LOGO_LEAF}"/></svg>
      <div><h1>Prescription transcription</h1><p>MediScan. This is not a prescription.</p></div></header>
    ${r.is_demo ? '<div class="demo">Sample from demo mode. These medicines are invented and were not read from a photo.</div>' : ''}
    <p class="meta">Date on prescription: ${date.value ? esc(date.value) : date.status === 'unclear' ? `Unclear${date.as_written ? `, partly read as “${esc(date.as_written)}”` : ''}` : 'not written'}<br>
      Scanned: ${esc(formatDateTime(p.scannedAt))}${hasEdits(p) ? '<br>Includes corrections made by the user. The prescribing doctor has not verified them.' : ''}</p>
    ${medicines}
    ${r.general_instructions ? `<section><h2>General instructions</h2>${esc(r.general_instructions)}</section>` : ''}
    <div class="disclaimer">${esc(PDF_DISCLAIMER)}</div>
    ${photoDataUri ? `<figure><img src="${photoDataUri}"><figcaption class="muted">Original prescription</figcaption></figure>` : ''}
  </body></html>`;
}
