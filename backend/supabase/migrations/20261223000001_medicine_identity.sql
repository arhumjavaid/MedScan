-- One name can be registered twice with different ingredients, so the registration number is part of what makes a record unique.
alter table public.medicines drop constraint medicines_identity;
alter table public.medicines add constraint medicines_identity
  unique nulls not distinct (brand_name, strength, dosage_form, manufacturer, registration_number);
