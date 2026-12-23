import { Alert } from 'react-native';
import { PhotoChoiceSheet, type SheetAction } from '@/components/common/PhotoChoiceSheet';
import { downloadPdf, sharePdf } from '@/services/pdf/export';
import type { Prescription } from '@/types';

export type ExportMode = 'download' | 'share' | 'both';

export function ExportSheet({ prescription: p, mode, onClose }: { prescription: Prescription | null; mode: ExportMode | null; onClose: () => void }) {
  if (!p) return null;
  const guard = (label: string, run: (photo: boolean) => Promise<void>) => async (photo: boolean) => {
    try { await run(photo); } catch { Alert.alert(`${label} did not work`, 'The PDF could not be created. Free up some storage, then try again.'); }
  };
  const download: SheetAction = {
    label: 'Download PDF', icon: 'download',
    run: guard('Download', async (photo) => { if (await downloadPdf(p, photo)) Alert.alert('PDF downloaded', 'It is in the folder you chose.'); }),
  };
  const share: SheetAction = { label: 'Share PDF', icon: 'share', run: guard('Share', (photo) => sharePdf(p, photo)) };
  return (
    <PhotoChoiceSheet
      visible={mode !== null} onClose={onClose}
      title={mode === 'download' ? 'Download PDF' : mode === 'share' ? 'Share PDF' : 'Export PDF'}
      body="The PDF lists each medicine, marks anything unclear or corrected, and says it is not a prescription."
      photoLabel="Include the prescription photo" hasPhoto={!!(p.photoUri || p.thumbnail)}
      actions={mode === 'download' ? [download] : mode === 'share' ? [share] : [share, download]}
    />
  );
}
