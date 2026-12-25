import { execFileSync } from 'node:child_process';

// A plugin option such as cameraPermission: false removes the permission from the whole app, not just from that plugin.
test('the built app may ask for the camera, and not for the microphone', () => {
  const config = JSON.parse(execFileSync('npx', ['expo', 'config', '--type', 'introspect', '--json'], { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }));
  const results = config._internal.modResults;
  const permissions = results.android.manifest.manifest['uses-permission'].map((p: any) => p.$);
  const asks = (name: string) => permissions.some((p: any) => p['android:name'] === `android.permission.${name}` && p['tools:node'] !== 'remove');
  expect(asks('CAMERA')).toBe(true);
  expect(asks('RECORD_AUDIO')).toBe(false);
  expect(results.ios.infoPlist.NSCameraUsageDescription).toMatch(/photograph your prescription/);
  expect(results.ios.infoPlist.NSMicrophoneUsageDescription).toBeUndefined();
}, 60_000);
