-- SYNTHETIC DEMONSTRATION RECORDS. None of these medicines exist.
-- Replace with a verified catalogue via `npm run import:medicines` before any real use.
insert into public.medicines
  (brand_name, generic_name, strength, dosage_form, manufacturer, alternative_names, source, is_demo)
values
  ('Samplol',     'demo-acetamol',    '500 mg',      'Tablet',  'Demo Labs',     '{Samplol Plain}', 'synthetic', true),
  ('Samplol',     'demo-acetamol',    '120 mg/5 ml', 'Syrup',   'Demo Labs',     '{}',              'synthetic', true),
  ('Demoxil',     'demo-cillin',      '250 mg',      'Capsule', 'Demo Labs',     '{}',              'synthetic', true),
  ('Demoxil',     'demo-cillin',      '500 mg',      'Capsule', 'Demo Labs',     '{}',              'synthetic', true),
  ('Demoxal',     'demo-oxaline',     '20 mg',       'Tablet',  'Example Pharma','{}',              'synthetic', true),
  ('Testazole',   'demo-prazole',     '20 mg',       'Capsule', 'Example Pharma','{}',              'synthetic', true),
  ('Mockirizine', 'demo-tirizine',    '10 mg',       'Tablet',  'Example Pharma','{}',              'synthetic', true),
  ('Placebrex',   'demo-coxib',       '200 mg',      'Capsule', 'Sample Health', '{}',              'synthetic', true),
  ('Examplin',    'demo-formin',      '500 mg',      'Tablet',  'Sample Health', '{Examplin XR}',   'synthetic', true),
  ('Fictivent',   'demo-butamol',     '100 mcg',     'Inhaler', 'Sample Health', '{}',              'synthetic', true)
on conflict on constraint medicines_identity do nothing;
