import { Article } from '@/components/common/Article';

export default function About() {
  return (
    <Article title="About MediScan" sections={[
      { heading: 'What it does', body: 'MediScan turns a photo of a handwritten prescription into readable text: each medicine, its strength, and the instructions as written.' },
      { heading: 'What it does not do', body: 'MediScan does not prescribe, recommend treatment or suggest substitutes. If something is missing from the prescription, it stays missing. MediScan will not fill it in.' },
      { heading: 'When something is unclear', body: 'Handwriting can be misread, even when a result looks certain. Compare it with the photo, and confirm every medicine with a pharmacist or the prescribing doctor before taking it.' },
      { heading: 'The medicine list', body: 'Written names are compared with a medicine list. A match means the name exists in that list. It does not confirm that the medicine is right for you.' },
    ]} />
  );
}
