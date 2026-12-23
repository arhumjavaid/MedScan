# MediScan

Photograph a handwritten prescription, get back clear, structured text. No account needed.

- `mobile/` is the Expo app (SDK 58, TypeScript, Expo Router).
- `backend/` is the API: Vercel serverless functions, Supabase Postgres and private storage.
- `docs/` covers [architecture and privacy](docs/architecture.md), [choosing an AI provider](docs/providers.md) and [measuring accuracy](docs/evaluation.md).

MediScan transcribes. It does not prescribe, and its accuracy on real handwriting has not been measured yet.

## Try it in demo mode (no keys, no backend)

You need Node 22.13 or newer.

```bash
cd mobile && npm install && npm start
```

Install **Expo Go** on your phone, put the phone on the same Wi-Fi as your computer, and scan the QR code (Android: from inside Expo Go; iPhone: with the Camera app). Every scan returns the same invented sample, labelled as such on the result, in history and in the PDF.

Expo Go must support SDK 58. If the store version is older, get the matching one from <https://expo.dev/go>.

## Run it with the local backend

```bash
cd backend && npm install && npm run dev
```

This needs no accounts. It runs the real migrations in an embedded Postgres, keeps photos in memory, and uses the mock provider. It prints an address such as `http://192.168.1.20:3000`. Put that in `mobile/.env`:

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
```

Then restart `npm start`. Use the network address, not `localhost`, or a phone cannot reach it.

## Connect real services

1. **AI provider.** Read [docs/providers.md](docs/providers.md) first. The terms matter as much as the key. Copy `backend/.env.example` to `backend/.env`, then set `RECOGNITION_PROVIDER` and the matching key.
2. **Supabase.** Create a project used only by MediScan, because the migration locks down every function in the `public` schema. In the SQL editor run, in order:
   - `backend/supabase/migrations/20261222000001_core.sql`
   - `backend/supabase/migrations/20261222000002_storage.sql`
   - `backend/supabase/migrations/20261223000001_medicine_identity.sql`
   - `backend/supabase/migrations/20261223000002_missing_medicines.sql`
   - `backend/supabase/migrations/20261223000003_search_link.sql`
   - `backend/supabase/seed/demo_medicines.sql` (optional, invented records only)

   Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (the `sb_secret_...` key).
3. **Vercel.** Import the repository with `backend` as the root directory. Add the same environment variables plus `CRON_SECRET` (16 or more random characters). Pick a function region next to your Supabase region. Check `https://<your-app>.vercel.app/api/health`.
4. **App.** Set `EXPO_PUBLIC_API_URL` to the Vercel address.

If a provider key is missing, the API returns an error. It never falls back to demo results.

## Medicine catalogue

The app ships with ten invented records and no real ones. To load a verified list, for example a DRAP register export you are permitted to use:

```bash
cd backend && npm run import:medicines -- list.csv --source "DRAP register export" --verified 2026-12-01
```

A raw DRAP register export must be converted first: `npm run convert:drap -- register.csv` writes `data/medicines.csv`, and puts likely veterinary products in `data/likely-veterinary.csv`.

To refresh from DRAP's public price index, about once a month, run these from `backend/`:

```bash
npm run fetch:prices
```
```bash
npm run convert:prices -- data/price-list.csv
```
```bash
npm run import:medicines -- data/price-index.csv --source "DRAP price index e.dra.gov.pk" --verified <today, YYYY-MM-DD>
```

The conversion skips products already in `data/medicines.csv`. DRAP marks both lists as its own, so get written permission before a public launch.

That is a dry run. Add `--commit` to write. Columns: `brand_name` (required), `generic_name`, `strength`, `dosage_form`, `manufacturer`, `registration_number`, `alternative_names` (separated by `;`). The database refuses real records with no verification date. Remove the demo rows with `delete from medicines where is_demo;`.

## Reviewing missing medicines

When a clearly read name is not in the list, the backend adds the name to `missing_medicines`. In Supabase, open Table Editor, `missing_medicines`:

1. Open `search_link`, a ready-made web search for the name, and check it against a trusted source. It may be a misreading, so reject it if you cannot find it.
2. Fill in `ingredient` and `source_link`, and `strength`, `dosage_form` and `manufacturer` if known.
3. Set `status` to `approved` or `rejected`.

Approving adds the medicine to the list straight away. Changing the row later updates it, and moving it off `approved` removes it.

## Tests

```bash
cd backend && npm test && npm run typecheck
```

```bash
cd mobile && npm test && npm run typecheck
```

On a phone, also check: camera permission denied and then allowed, flashlight, a dark or blurred photo (expect a warning), airplane mode during a scan (expect a clear error and Try again), save with and without the photo, reopen after restarting the app, download and share a PDF, clear history.

## Build an Android APK

You need a free Expo account.

```bash
npm install -g eas-cli
```

```bash
cd mobile && eas login && eas init
```

The project is linked to an Expo account in `app.config.ts` (`owner` and `projectId`). To build under another account, remove both, run `eas init`, and add the project ID it prints. Builds do not read your local `.env`, so store the backend address with EAS:

```bash
cd mobile && eas env:set --environment preview --name EXPO_PUBLIC_API_URL --value https://<your-app>.vercel.app --visibility plaintext
```

```bash
cd mobile && eas build --platform android --profile preview
```

Open the link it prints on the phone to install the APK. The address must be `https`, because Android blocks plain `http` in standalone builds. Change `com.mediscan.app` in `app.config.ts` to an ID you own before sharing widely.
# MedScan
