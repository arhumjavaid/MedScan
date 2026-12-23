# Measuring accuracy

No accuracy claim should be made until this has been run on real handwriting with expert-checked answers.

1. Put pairs in `backend/eval/data/` (ignored by git): `001.jpg` and `001.json`.

   ```json
   { "medicines": [ { "written_name": "...", "strength": "500 mg", "dosage": "1 tab", "frequency": "BD", "duration": null, "illegible": ["strength"] } ] }
   ```

   `null` means not written. List a field under `illegible` when the experts could not read it either.
2. Run `npm run eval` in `backend/` with a real provider configured. It calls the provider once per image, so it costs money.

It reports, for each field: correct, **wrong or invented**, unclear, and missed, plus median and 95th percentile response time. Wrong or invented matters most: those are errors the user is not warned about. Prefer a provider that says "unclear" over one that guesses.

To check the pipeline itself, `python3 eval/generate_synthetic.py 50` (needs `pillow`) draws samples with invented medicines and deliberately missing values. They use computer fonts, so scores on them say nothing about doctors' handwriting.

For real data, aim for 50 to 100 prescriptions, each transcribed by two pharmacists who settle differences. The BHCP-DOC handwritten prescription dataset is a candidate, subject to its licence, which has not been checked.
