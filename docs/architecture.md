# Architecture and privacy

## One scan

1. The app shrinks the photo to at most 2000 px, which also strips location data.
2. `POST /api/scans/create-upload` checks limits and returns a random scan ID and a signed upload address.
3. The app uploads straight to the private bucket, so large photos never hit Vercel's 4.5 MB request limit.
4. `POST /api/scans/analyze` claims the scan atomically (double taps cannot run the model twice), makes **one** model call, matches all names in **one** database query, deletes the photo, and responds.
5. While waiting, the app polls `GET /api/scans/status` to show the stage the server is really at.

`backend/src/contract.ts` defines every request and response. The mobile app imports its types, and a pharmacy web client can do the same.

## Who decides what

| Step | Decided by |
|---|---|
| What is on the paper | The vision model. It copies and never expands, corrects or fills in. |
| "BD" means "Twice daily" | A fixed table, `services/instructions.ts`. Unknown shorthand is shown as written. |
| Whether a name is in the catalogue | Postgres and `decideMatch`. A similar name is offered, never chosen. |
| Whether a person must check | Rules in `prescription.service.ts`: anything unclear, unmatched, look-alike, or with an unlisted strength. |

No confidence percentages are shown, because none have been validated.

## Differences from the brief

- **PDFs are made on the phone**, not by an API route, so results never need to be sent back to a server.
- **There is no controllers folder.** Files in `api/` are the controllers.
- **The app code is in `mobile/src/`**, Expo's current default.

## Where data lives

| Data | Where | How long |
|---|---|---|
| Photo in transit | Private bucket | Deleted when reading ends, whether or not it worked |
| Photo from an interrupted scan | Private bucket | Removed once over 3 hours old, by the next scan or the daily cleanup. On an idle service that can be just over a day |
| Scan job | Postgres | ID, stage and time only, no content. Same cleanup |
| Hashed IP address | Postgres, for rate limits | 2 days, removed by cleanup |
| Medicine names not in the list | Postgres `missing_medicines`, the name and a count only, with no link to a scan | Reviewed names: kept. Seen once and never reviewed: 30 days |
| Results | Not stored on the server | |
| Saved scans | Phone, AES-256-GCM, key in Keychain or Keystore | Until deleted |

Signed upload addresses last 2 hours, which Supabase fixes. Hobby plans on Vercel allow one scheduled run a day. On Pro, change the schedule in `vercel.json` to hourly.

Logs hold route names, error codes and timings. They never hold text, images or provider responses.

## Known limits

- With no accounts, anyone who finds the API address can use it. Per-address and daily limits cap the cost. Device attestation would be the next step.
- Rate limits use fixed hourly windows, so a burst across the boundary can reach twice the limit.
- The blur warning is a heuristic, tuned on synthetic images only.
- The AI provider receives the full photo, including any names on it. The model is told not to return them, but it does see them.
