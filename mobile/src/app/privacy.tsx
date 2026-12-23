import { Article } from '@/components/common/Article';
import { isDemoMode } from '@/config';

export default function Privacy() {
  return (
    <Article title="Privacy" sections={[
      isDemoMode
        ? { heading: 'Demo mode', body: 'This copy of MediScan is not connected to a scanning service. Your photos are not sent anywhere, and every result is the same sample.' }
        : { heading: 'When you scan', body: 'Your photo is sent over an encrypted connection to private temporary storage, where an AI service reads it. It is deleted as soon as the reading ends, whether or not it worked. If a scan is interrupted before reading starts, the photo is removed in a later cleanup, normally within a day.' },
      { heading: 'What is kept', body: `${isDemoMode ? '' : 'If a medicine name is not in our list, the name alone is kept so we can review it and add it. It is not linked to you, your photo or the rest of the prescription, and a name seen only once is deleted within about a month unless it has been reviewed. '}${isDemoMode ? 'Nothing is kept' : 'Nothing else is kept'} unless you tap Save. Saved scans are encrypted and stay on this phone. The key never leaves this phone, so they cannot be opened anywhere else, even from a backup. Deleting MediScan deletes them from this phone.` },
      { heading: 'Photos', body: 'Saving, downloading and sharing leave the original photo out unless you turn it on. Location and camera details are removed from the photo before it is sent.' },
      { heading: 'What is never collected', body: 'You do not need an account. MediScan does not ask for your name or link anything you scan to you, and it is told to leave patient and doctor details out of the result.' },
      { heading: 'Deleting', body: 'Delete one scan from History, or everything with Clear history in Settings. PDFs you downloaded or shared are separate copies that MediScan cannot delete.' },
    ]} />
  );
}
