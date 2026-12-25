import type { ExpoConfig } from 'expo/config';

const CAMERA_REASON = 'MediScan uses the camera to photograph your prescription.';
const FOREST = '#10231D'; // theme/tokens.ts: background

const config: ExpoConfig = {
  name: 'MediScan',
  slug: 'mediscan',
  owner: 'arham_javaid',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'mediscan',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: FOREST,
  ios: {
    bundleIdentifier: process.env.APP_ID ?? 'com.mediscan.app',
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: process.env.APP_ID ?? 'com.mediscan.app',
    allowBackup: false, // saved prescriptions must not leave the phone through cloud backup
    adaptiveIcon: {
      backgroundColor: FOREST,
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
  },
  web: { favicon: './assets/images/favicon.png' },
  plugins: [
    // Both camera plugins need the text: cameraPermission: false on either one removes the camera from the whole app.
    'expo-router',
    ['expo-splash-screen', { backgroundColor: FOREST, image: './assets/images/splash-icon.png', imageWidth: 120 }],
    ['expo-camera', { cameraPermission: CAMERA_REASON, microphonePermission: false, recordAudioAndroid: false, barcodeScannerEnabled: false }],
    ['expo-image-picker', { photosPermission: 'MediScan opens the prescription photo you choose.', cameraPermission: CAMERA_REASON, microphonePermission: false }],
    'expo-secure-store',
    'expo-sharing',
  ],
  extra: { eas: { projectId: 'e9aeb84c-e1a5-407d-a3c2-6b8f547f4367' } },
  experiments: { typedRoutes: true, reactCompiler: true },
};
export default config;
